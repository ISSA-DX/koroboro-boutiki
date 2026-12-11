// ---------------------------------------------------------------------------
// Répartiteur de synchronisation — Koroboro Boutiki (phase 2)
// ---------------------------------------------------------------------------
// Le mobile envoie sa file d'actions hors ligne UNE PAR UNE (FIFO) sur
// POST /api/sync. Chaque action porte une `idempotenceKey` unique :
//   - premier envoi : l'action s'exécute, le résultat est stocké ;
//   - nouvel envoi de la même clé : AUCUNE ré-exécution, le résultat
//     stocké est renvoyé tel quel (reprise sur échec sans doublon).
// Le protocole complet est documenté dans docs/SYNC.md.
// ---------------------------------------------------------------------------

import type { PrismaClient } from '@prisma/client';
import {
  accepterCommande,
  assignerCommande,
  confirmerReception,
  creerCommande,
  creerMessageLivraison,
  erreurMetier,
  replanifierCommande,
  retirerCommande,
  refuserLivraison,
  signalerEchecLivraison,
  statutApresLivraison,
  type ErreurMetier,
} from './commandes.js';
import { calculerStock, calculerStocks, jourCourant } from './stock.js';
import { creerProduit, modifierProduit, retirerProduit } from './catalogue.js';
import {
  creerPromotionServeur,
  desactiverPromotionServeur,
  prixVentePublieServeur,
  type TypePromotionServeur,
} from './promotions.js';
import { validerChargeMoyen } from './moyens.js';
import {
  creerBoutiqueAvecDefaut,
  creerDemandeChangement,
  definirMoyenDefautBoutique,
  traiterDemandeChangement,
} from './moyen-defaut.js';
import { enregistrerTransaction } from './transactions.js';
import { CREDIT_MAX_FCFA, MONTANT_MAX_FCFA, QUANTITE_MAX, TEXTE_COURT_MAX, TEXTE_LONG_MAX } from './securite.js';

export type TypeActionSync =
  | 'commande'
  | 'credit'
  | 'remboursement'
  | 'stock'
  | 'reception'
  | 'signalement'
  | 'diagnostic'
  | 'livraison'
  | 'visite'
  | 'allocation'
  | 'daily_sale'
  | 'stock_count'
  | 'stock_adjust'
  | 'produit'
  | 'produit_modif'
  | 'produit_retrait'
  | 'moyen_paiement'
  | 'moyen_paiement_retrait'
  /// v0.9.1 (D41) : moyen de paiement par défaut du boutiquier —
  /// création de compte, définition du défaut, demande à l'admin et
  /// traitement de la demande.
  | 'boutiquier_cree'
  | 'moyen_defaut'
  | 'demande_changement_moyen'
  | 'demande_changement_moyen_traitee'
  /// v0.9.0 (circuit livreur, D39) : transitions du circuit commande →
  /// livraison et fil de discussion des livraisons.
  | 'commande_validee'
  | 'commande_preparee'
  | 'commande_assignee'
  | 'commande_acceptee'
  | 'commande_refusee_livreur'
  | 'commande_retiree'
  | 'echec_livraison'
  | 'commande_replanifiee'
  | 'message_livraison';

/**
 * Motifs de signalement du livreur (v0.9.0, D37) — liste fermée, miroir
 * de MOTIFS_SIGNALEMENT côté mobile (apps/mobile/src/data/seed.ts).
 * Un type hors liste est rejeté (400), côté REST comme côté synchro.
 */
export const MOTIFS_SIGNALEMENT = [
  'Boutique fermée',
  'Client absent',
  'Retard',
  'Colis endommagé',
  'Produit manquant',
  'Refus partiel',
  'Route impraticable',
  'Autre',
] as const;

/**
 * Codes historiques de signalement (anciennes versions / tests) vers le
 * libellé canonique : `CLIENT_ABSENT` -> « Client absent », etc.
 * Renvoie null si le motif est inconnu (rejet 400 par l'appelant).
 */
export function normaliserMotifSignalement(type: string): (typeof MOTIFS_SIGNALEMENT)[number] | null {
  if ((MOTIFS_SIGNALEMENT as readonly string[]).includes(type)) {
    return type as (typeof MOTIFS_SIGNALEMENT)[number];
  }
  const historiques: Record<string, (typeof MOTIFS_SIGNALEMENT)[number]> = {
    BOUTIQUE_FERMEE: 'Boutique fermée',
    CLIENT_ABSENT: 'Client absent',
    RETARD: 'Retard',
    COLIS_ABIME: 'Colis endommagé',
    PRODUIT_MANQUANT: 'Produit manquant',
    REFUS_PARTIEL: 'Refus partiel',
    ROUTE_IMPRATICABLE: 'Route impraticable',
    AUTRE: 'Autre',
  };
  return historiques[type] ?? null;
}

export interface ActionSyncRecue {
  /** Clé unique générée par le mobile (ex. `A-xxxx` + horodatage). */
  idempotenceKey: string;
  type: TypeActionSync;
  /** Charge utile, selon le type (voir docs/SYNC.md §3). */
  payload: Record<string, unknown>;
}

export interface ContexteSync {
  role: string;
  boutiqueId?: string;
  quartier?: string;
  nom?: string;
  /** Identifiant de session (téléphone ou e-mail) — repli si besoin. */
  telephone?: string;
  email?: string;
}

export interface ResultatAction {
  idempotenceKey: string;
  type: string;
  statut: 'ok' | 'erreur';
  dejaExistante?: boolean;
  message: string;
  donnees?: unknown;
}

function validerCharge(payload: Record<string, unknown>, champs: string[]): void {
  for (const c of champs) {
    if (payload[c] === undefined || payload[c] === null || payload[c] === '') {
      throw erreurMetier(400, `Champ requis manquant dans l'action : ${c}.`);
    }
  }
}

/**
 * Accès à une boutique pour les actions d'inventaire (v0.4.0) :
 * l'admin peut agir sur n'importe quelle boutique ; le boutiquier
 * uniquement sur la sienne ; les autres rôles ne modifient jamais le
 * stock d'une boutique (livreur, animateur → 403).
 */
function verifierAccesBoutique(ctx: ContexteSync, boutiqueId: string): void {
  if (ctx.role === 'ADMIN') return;
  if (ctx.role === 'BOUTIQUIER') {
    if (ctx.boutiqueId && ctx.boutiqueId === boutiqueId) return;
    throw erreurMetier(403, 'Vous ne pouvez modifier le stock que de votre propre boutique.');
  }
  throw erreurMetier(403, 'Ce rôle ne peut pas modifier le stock d’une boutique.');
}

/**
 * Boutique visée par une action de boutiquier (v0.5.0). Le boutiquier
 * n'écrit QUE dans sa boutique : la boutique de la charge, si elle est
 * donnée, doit être la sienne (403 sinon) ; absente, c'est la sienne.
 * Les autres rôles autorisés gardent la boutique de la charge.
 */
function boutiqueCible(ctx: ContexteSync, demandee: unknown, roles: string[], quoi: string): string {
  if (!roles.includes(ctx.role)) {
    throw erreurMetier(403, `Ce rôle ne peut pas enregistrer ${quoi}.`);
  }
  const voulue = demandee === undefined || demandee === null || demandee === '' ? '' : String(demandee);
  if (ctx.role === 'BOUTIQUIER') {
    if (!ctx.boutiqueId) throw erreurMetier(403, 'Compte boutiquier sans boutique rattachée.');
    if (voulue && voulue !== ctx.boutiqueId) {
      throw erreurMetier(403, 'Vous ne pouvez agir que sur votre propre boutique.');
    }
    return ctx.boutiqueId;
  }
  if (!voulue) throw erreurMetier(400, `Boutique manquante pour ${quoi}.`);
  return voulue;
}

/** Jour « YYYY-MM-DD » (400 sinon). */
function validerJour(jour: unknown): string {
  const j = String(jour ?? '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(j)) {
    throw erreurMetier(400, 'Jour invalide (format attendu : AAAA-MM-JJ).');
  }
  return j;
}

// --- Remise sur la fiche produit (v0.9.1, D44) --------------------------------
// La remise voyage dans la charge des actions 'produit' / 'produit_modif' :
// elle est créée avec le produit (ou avec sa modification), dans la même
// action — pas de course entre la création du produit et celle de la
// promotion, et ça fonctionne hors ligne. Un refus de la promotion ne
// fait jamais échouer l'action : il est renvoyé en note.

/** Remise jointe à une charge 'produit' : type, valeur, période (+ id
 *  mobile repris tel quel pour l'idempotence). */
function chargePromotionValide(v: unknown): v is {
  id?: unknown;
  type: unknown;
  valeur: unknown;
  debut: unknown;
  fin: unknown;
} {
  return (
    typeof v === 'object' &&
    v !== null &&
    'type' in v &&
    'valeur' in v &&
    'debut' in v &&
    'fin' in v
  );
}

/** Crée la promotion d'un produit qui vient d'être créé (charge
 *  'produit') — le prix de vente est celui de la charge, déjà publié
 *  dans la liste par creerProduit. Renvoie une note en cas de refus. */
async function appliquerPromotionCreation(
  prisma: PrismaClient,
  produitId: string,
  prixVente: number,
  charge: unknown,
  creePar?: string,
): Promise<string | undefined> {
  if (!chargePromotionValide(charge)) return undefined;
  const resultat = await creerPromotionServeur(
    prisma,
    {
      id: typeof charge.id === 'string' ? charge.id : undefined,
      produitId,
      type: charge.type as TypePromotionServeur,
      valeur: Number(charge.valeur),
      debut: String(charge.debut),
      fin: String(charge.fin),
      creePar,
    },
    prixVente,
  );
  if ('erreur' in resultat) return `Produit créé, mais la promotion a été refusée : ${resultat.erreur}`;
  return undefined;
}

/** Applique le changement de remise d'une charge 'produit_modif' :
 *  { mode: 'creer', promotion, desactiverId? } ou { mode: 'desactiver',
 *  promotionId }. Renvoie une note en cas de refus. */
async function appliquerPromotionModification(
  prisma: PrismaClient,
  produitId: string,
  action: unknown,
  creePar?: string,
): Promise<string | undefined> {
  if (typeof action !== 'object' || action === null) return undefined;
  const a = action as Record<string, unknown>;
  if (a.mode === 'desactiver' && typeof a.promotionId === 'string') {
    await desactiverPromotionServeur(prisma, a.promotionId, produitId);
    return undefined;
  }
  if (a.mode === 'creer' && chargePromotionValide(a.promotion)) {
    if (typeof a.desactiverId === 'string') {
      await desactiverPromotionServeur(prisma, a.desactiverId, produitId);
    }
    const prixVente = await prixVentePublieServeur(prisma, produitId);
    const resultat = await creerPromotionServeur(
      prisma,
      {
        id: typeof a.promotion.id === 'string' ? (a.promotion.id as string) : undefined,
        produitId,
        type: a.promotion.type as TypePromotionServeur,
        valeur: Number(a.promotion.valeur),
        debut: String(a.promotion.debut),
        fin: String(a.promotion.fin),
        creePar,
      },
      prixVente,
    );
    if ('erreur' in resultat) return `Fiche modifiée, mais la promotion a été refusée : ${resultat.erreur}`;
  }
  return undefined;
}

async function executer(
  prisma: PrismaClient,
  action: ActionSyncRecue,
  ctx: ContexteSync,
): Promise<Omit<ResultatAction, 'idempotenceKey' | 'type'>> {
  const p = action.payload;
  switch (action.type) {
    case 'commande': {
      validerCharge(p, ['boutiqueId', 'lignes', 'paiement']);
      const boutiqueCommande = boutiqueCible(ctx, p.boutiqueId, ['BOUTIQUIER'], 'une commande');
      const { commande, dejaExistante } = await creerCommande(prisma, {
        id: typeof p.id === 'string' ? p.id : undefined,
        idempotenceKey: action.idempotenceKey,
        boutiqueId: boutiqueCommande,
        lignes: p.lignes as { produitId: string; quantite: number }[],
        paiement: p.paiement as 'ESPECES' | 'ORANGE_MONEY' | 'MOOV_MONEY' | 'WAVE',
      });
      return {
        statut: 'ok',
        dejaExistante,
        message: dejaExistante
          ? `Commande ${commande.id} déjà enregistrée — doublon évité.`
          : `Commande ${commande.id} créée (${commande.total} FCFA).`,
        donnees: { commandeId: commande.id, total: commande.total },
      };
    }

    case 'credit':
    case 'remboursement': {
      // Cahier de crédit : sauvegarde serveur seulement (CDC §7.2) —
      // visible uniquement par le boutiquier propriétaire, jamais par
      // le réseau, jamais recouvré par le réseau.
      validerCharge(p, ['client', 'montant']);
      // Le cahier appartient au boutiquier : lui seul l'écrit (D8).
      const boutiqueId = boutiqueCible(ctx, p.boutiqueId, ['BOUTIQUIER'], 'le crédit');
      const montant = Number(p.montant);
      if (!Number.isInteger(montant) || montant <= 0 || montant > CREDIT_MAX_FCFA) {
        throw erreurMetier(400, 'Montant de crédit invalide.');
      }
      const client = String(p.client).trim();
      if (client === '' || client.length > TEXTE_COURT_MAX) {
        throw erreurMetier(400, 'Nom de client invalide.');
      }
      const telephoneClient = typeof p.telephone === 'string' ? p.telephone.trim() : '';
      if (telephoneClient !== '' && !/^\+?[0-9][0-9 ()-]{6,18}$/.test(telephoneClient)) {
        throw erreurMetier(400, 'Numéro de téléphone du client invalide.');
      }
      if (typeof p.note === 'string' && p.note.length > TEXTE_LONG_MAX) {
        throw erreurMetier(400, 'Note trop longue (500 caractères au plus).');
      }
      const signe = action.type === 'credit' ? 1 : -1;
      const compte = await prisma.compteClient.upsert({
        where: { boutiqueId_client: { boutiqueId, client } },
        create: { boutiqueId, client, telephone: telephoneClient === '' ? null : telephoneClient },
        update: {},
      });
      const tx = await prisma.transactionCredit.create({
        data: { compteId: compte.id, montant: signe * montant, note: typeof p.note === 'string' ? p.note : null },
      });
      // v0.9.0 : le remboursement entre dans le registre des transactions
      // — SANS le nom du client (APDP : le registre ne porte que la
      // boutique et le montant).
      if (action.type === 'remboursement') {
        await enregistrerTransaction(prisma, {
          reference: `TRX-RMB-${tx.id}`,
          type: 'remboursement_credit',
          boutiqueId,
          moyen: 'ESPECES',
          montant,
          statut: 'PAYE',
          simulation: false,
          evenement: `Remboursement de crédit client : ${montant} FCFA.`,
        });
      }
      return {
        statut: 'ok',
        message:
          action.type === 'credit'
            ? `Crédit sauvegardé : ${p.client} doit ${montant} FCFA de plus.`
            : `Remboursement sauvegardé : ${p.client} a remboursé ${montant} FCFA.`,
        donnees: { compteId: compte.id, transactionId: tx.id },
      };
    }

    case 'moyen_paiement': {
      // Enregistrement d'un moyen de paiement par le boutiquier (v0.9.0) :
      // données MASQUÉES uniquement — un numéro complet, un PIN ou un CVV
      // dans la charge est refusé (422).
      const boutiqueId = boutiqueCible(ctx, p.boutiqueId, ['BOUTIQUIER'], 'un moyen de paiement');
      const { moyen, erreur, statutHttp } = validerChargeMoyen(p);
      if (erreur) throw erreurMetier(statutHttp ?? 400, erreur);
      const enregistre = await prisma.moyenEnregistre.create({
        data: {
          boutiqueId,
          type: moyen.type,
          labelMasque: moyen.labelMasque,
          derniersChiffres: moyen.derniersChiffres,
          reseau: moyen.reseau ?? null,
          titulaire: moyen.titulaire ?? null,
        },
      });
      return {
        statut: 'ok',
        message: `Moyen de paiement enregistré : ${moyen.labelMasque}.`,
        donnees: { moyenId: enregistre.id },
      };
    }

    case 'moyen_paiement_retrait': {
      const boutiqueId = boutiqueCible(ctx, p.boutiqueId, ['BOUTIQUIER', 'ADMIN'], 'le retrait d’un moyen de paiement');
      const moyenId = typeof p.moyenId === 'string' ? p.moyenId : '';
      if (!moyenId) throw erreurMetier(400, 'Moyen de paiement requis.');
      const existant = await prisma.moyenEnregistre.findUnique({ where: { id: moyenId } });
      if (!existant) throw erreurMetier(404, 'Moyen de paiement introuvable.');
      if (ctx.role === 'BOUTIQUIER' && existant.boutiqueId !== boutiqueId) {
        throw erreurMetier(403, 'Ce moyen de paiement appartient à une autre boutique.');
      }
      await prisma.moyenEnregistre.update({ where: { id: moyenId }, data: { actif: false } });
      return { statut: 'ok', message: `Moyen de paiement retiré (${existant.labelMasque}).`, donnees: { moyenId } };
    }

    case 'boutiquier_cree': {
      // Création d'un compte boutiquier par l'admin (v0.9.1, D41) :
      // boutique + moyen par défaut (masqué uniquement) + compte de
      // connexion. L'id local du mobile (B113…) est repris tel quel —
      // la clé d'idempotence évite les doublons en cas de renvoi.
      if (ctx.role !== 'ADMIN') throw erreurMetier(403, 'Seul l’admin peut créer un compte boutiquier.');
      const boutiqueCharge = (p.boutique ?? {}) as Record<string, unknown>;
      const moyenDefaut = (p.moyenDefaut ?? {}) as Record<string, unknown>;
      const id = typeof boutiqueCharge.id === 'string' && boutiqueCharge.id.trim() !== '' ? boutiqueCharge.id.trim() : undefined;
      if (id) {
        const deja = await prisma.boutique.findUnique({ where: { id } });
        if (deja) {
          return {
            statut: 'ok',
            dejaExistante: true,
            message: `Compte boutiquier déjà créé : ${deja.nom} (${deja.id}).`,
            donnees: { boutiqueId: deja.id },
          };
        }
      }
      const cree = await creerBoutiqueAvecDefaut(prisma, {
        id,
        nom: String(boutiqueCharge.nom ?? ''),
        gerant: String(boutiqueCharge.gerant ?? ''),
        telephone: String(boutiqueCharge.telephone ?? ''),
        quartier: String(boutiqueCharge.quartier ?? ''),
        adresse: String(boutiqueCharge.adresse ?? ''),
        rccm: typeof boutiqueCharge.rccm === 'string' ? boutiqueCharge.rccm : undefined,
        capacite: typeof boutiqueCharge.capacite === 'string' ? boutiqueCharge.capacite : undefined,
        moyenDefaut,
      });
      return {
        statut: 'ok',
        message: `Compte boutiquier créé : ${String(boutiqueCharge.nom ?? '')} (${cree.boutiqueId}).`,
        donnees: { boutiqueId: cree.boutiqueId },
      };
    }

    case 'moyen_defaut': {
      // Définition du moyen par défaut (v0.9.1, D41) : le boutiquier
      // sur sa boutique, l'admin sur n'importe laquelle. Charge masquée
      // uniquement — une donnée brute est refusée (422).
      const boutiqueId = boutiqueCible(ctx, p.boutiqueId, ['BOUTIQUIER', 'ADMIN'], 'le moyen de paiement par défaut');
      await definirMoyenDefautBoutique(prisma, boutiqueId, p as Record<string, unknown>);
      return {
        statut: 'ok',
        message: `Moyen par défaut de ${boutiqueId} : ${String(p.labelMasque ?? '')}.`,
        donnees: { boutiqueId },
      };
    }

    case 'demande_changement_moyen': {
      // Demande du boutiquier à l'admin (v0.9.1, D41) : nouveau moyen
      // par défaut, masqué uniquement. Une seule demande en attente par
      // boutique (409 sinon — le mobile ne renvoie pas de doublon).
      const boutiqueId = boutiqueCible(ctx, p.boutiqueId, ['BOUTIQUIER'], 'une demande de changement de moyen');
      const demande = await creerDemandeChangement(prisma, boutiqueId, p as Record<string, unknown>);
      return {
        statut: 'ok',
        message: `Demande de changement de moyen envoyée : ${demande.labelMasque}.`,
        donnees: { demandeId: demande.id, boutiqueId },
      };
    }

    case 'demande_changement_moyen_traitee': {
      // Traitement d'une demande par l'admin (v0.9.1, D41) : appliquer
      // change le défaut de la boutique, refuser exige un motif.
      if (ctx.role !== 'ADMIN') throw erreurMetier(403, 'Seul l’admin peut traiter une demande de changement de moyen.');
      const demandeId = typeof p.demandeId === 'string' ? p.demandeId : '';
      if (!demandeId) throw erreurMetier(400, 'Demande requise.');
      const decision = String(p.decision ?? '').toLowerCase() === 'refuser' ? 'REFUSER' : 'APPLIQUER';
      const traitee = await traiterDemandeChangement(
        prisma,
        demandeId,
        decision,
        typeof p.motifRefus === 'string' ? p.motifRefus : undefined,
        ctx.nom ?? undefined,
      );
      return {
        statut: 'ok',
        message:
          decision === 'APPLIQUER'
            ? `Demande appliquée : moyen par défaut → ${traitee.labelMasque}.`
            : `Demande refusée : ${traitee.labelMasque}.`,
        donnees: { demandeId: traitee.id, boutiqueId: traitee.boutiqueId },
      };
    }

    case 'stock': {
      validerCharge(p, ['produitId', 'type', 'quantite']);
      const boutiqueId = boutiqueCible(ctx, p.boutiqueId, ['BOUTIQUIER', 'ADMIN'], 'le mouvement de stock');
      const quantite = Number(p.quantite);
      if (!Number.isInteger(quantite) || quantite <= 0 || quantite > QUANTITE_MAX) {
        throw erreurMetier(400, 'Quantité invalide.');
      }
      const types = ['RECEPTION', 'VENTE', 'PERIME', 'CASSE', 'ACHAT_AILLEURS', 'COMPTAGE'];
      if (!types.includes(String(p.type))) throw erreurMetier(400, `Type de mouvement invalide : ${p.type}.`);
      // v0.9.0 (D37) : le produit doit exister (avant, une clé étrangère
      // inconnue terminait en erreur 500) ; le motif est plafonné.
      const produit = await prisma.produit.findUnique({ where: { id: String(p.produitId) } });
      if (!produit) throw erreurMetier(404, 'Produit introuvable.');
      if (typeof p.motif === 'string' && p.motif.length > TEXTE_LONG_MAX) {
        throw erreurMetier(400, 'Motif trop long (500 caractères au plus).');
      }
      const m = await prisma.mouvementStock.create({
        data: {
          boutiqueId,
          produitId: String(p.produitId),
          type: String(p.type) as 'RECEPTION' | 'VENTE' | 'PERIME' | 'CASSE' | 'ACHAT_AILLEURS' | 'COMPTAGE',
          quantite,
          motif: typeof p.motif === 'string' ? p.motif : null,
        },
      });
      return { statut: 'ok', message: `Mouvement de stock enregistré (${p.type}, ${quantite}).`, donnees: { mouvementId: m.id } };
    }

    case 'reception': {
      validerCharge(p, ['commandeId', 'lignes']);
      const boutiqueId = boutiqueCible(ctx, p.boutiqueId, ['BOUTIQUIER'], 'la réception');
      const { commande, lignesManquantes } = await confirmerReception(
        prisma,
        String(p.commandeId),
        boutiqueId,
        p.lignes as { produitId: string; quantiteRecue: number }[],
      );
      return {
        statut: 'ok',
        message:
          lignesManquantes.length > 0
            ? `Réception enregistrée, ${lignesManquantes.length} ligne(s) incomplète(s).`
            : 'Réception complète enregistrée.',
        donnees: { commandeId: commande?.id, lignesManquantes },
      };
    }

    case 'signalement': {
      validerCharge(p, ['type', 'message']);
      // v0.9.0 (D37) : seul le livreur signale (avant, n'importe quel
      // rôle pouvait le faire via la synchro) ; le motif vient de la
      // liste fermée ; la commande visée doit exister.
      if (ctx.role !== 'LIVREUR') {
        throw erreurMetier(403, 'Seul le livreur peut envoyer un signalement.');
      }
      // Motif normalisé (libellés français, codes historiques acceptés).
      const motif = normaliserMotifSignalement(String(p.type));
      if (!motif) {
        throw erreurMetier(400, `Type de signalement invalide : ${p.type}.`);
      }
      if (typeof p.message !== 'string' || p.message.length > TEXTE_LONG_MAX) {
        throw erreurMetier(400, 'Message trop long (500 caractères au plus).');
      }
      if (typeof p.commandeId === 'string' && p.commandeId !== '') {
        const commande = await prisma.commande.findUnique({ where: { id: p.commandeId } });
        if (!commande) throw erreurMetier(404, 'Commande introuvable.');
      }
      const s = await prisma.signalement.create({
        data: {
          commandeId: typeof p.commandeId === 'string' ? p.commandeId : null,
          livreur: String(ctx.nom ?? 'Livreur'),
          type: motif,
          message: String(p.message),
        },
      });
      return { statut: 'ok', message: 'Signalement enregistré.', donnees: { signalementId: s.id } };
    }

    case 'diagnostic': {
      validerCharge(p, ['boutiqueId', 'produitsManquants']);
      if (ctx.role !== 'ANIMATEUR' && ctx.role !== 'ADMIN') {
        throw erreurMetier(403, 'Seul l’animateur (ou l’admin) peut envoyer un diagnostic.');
      }
      // v0.9.0 (D37) : l'animateur ne diagnostique que son quartier
      // (le contrôle manquait côté synchro, il n'existait que côté REST).
      const boutiqueDiag = await prisma.boutique.findUnique({ where: { id: String(p.boutiqueId) } });
      if (!boutiqueDiag) throw erreurMetier(404, 'Boutique introuvable.');
      if (ctx.role === 'ANIMATEUR' && (!ctx.quartier || boutiqueDiag.quartier !== ctx.quartier)) {
        throw erreurMetier(403, 'Cette boutique n’est pas dans votre quartier.');
      }
      if (!Array.isArray(p.produitsManquants) || p.produitsManquants.length === 0) {
        throw erreurMetier(400, 'Au moins un produit manquant requis.');
      }
      for (const item of p.produitsManquants as Record<string, unknown>[]) {
        if (!item || typeof item !== 'object' || typeof item.produitId !== 'string' || item.produitId === '') {
          throw erreurMetier(400, 'Chaque produit manquant doit porter un produitId.');
        }
        if (item.motif !== undefined && (typeof item.motif !== 'string' || item.motif.length > TEXTE_LONG_MAX)) {
          throw erreurMetier(400, 'Motif trop long (500 caractères au plus).');
        }
      }
      if (typeof p.note === 'string' && p.note.length > TEXTE_LONG_MAX) {
        throw erreurMetier(400, 'Note trop longue (500 caractères au plus).');
      }
      const d = await prisma.diagnostic.create({
        data: {
          boutiqueId: String(p.boutiqueId),
          animateur: String(ctx.nom ?? 'Animateur'),
          produitsManquants: JSON.stringify(p.produitsManquants),
          note: typeof p.note === 'string' ? p.note : null,
        },
      });
      return { statut: 'ok', message: 'Diagnostic enregistré.', donnees: { diagnosticId: d.id } };
    }

    case 'livraison': {
      // Confirmation de livraison par le livreur (montant encaissé = ce
      // qui reste à encaisser : 0 si déjà payé en mobile money).
      // v0.9.0 (D37) : seul le livreur (ou l'admin) confirme une
      // livraison — avant, n'importe quel rôle pouvait le faire via la
      // synchro, y compris le boutiquier pour sa propre commande.
      validerCharge(p, ['commandeId']);
      if (ctx.role !== 'LIVREUR' && ctx.role !== 'ADMIN') {
        throw erreurMetier(403, 'Seul le livreur (ou l’admin) peut confirmer une livraison.');
      }
      const commande = await prisma.commande.findUnique({
        where: { id: String(p.commandeId) },
        include: { livraison: true, paiementDetail: true },
      });
      if (!commande) throw erreurMetier(404, 'Commande introuvable.');
      // v0.9.1 (D42) : un livreur ne confirme que SES livraisons.
      if (ctx.role === 'LIVREUR' && commande.livreur && commande.livreur !== ctx.nom) {
        throw erreurMetier(403, `Cette commande est assignée à ${commande.livreur}.`);
      }
      if (commande.statut === 'LIVREE' || commande.statut === 'LIVREE_PARTIELLE') {
        return { statut: 'ok', dejaExistante: true, message: `Livraison ${commande.id} déjà confirmée.`, donnees: { commandeId: commande.id } };
      }
      const moyens = ['ESPECES', 'ORANGE_MONEY', 'MOOV_MONEY', 'WAVE'];
      const moyen = typeof p.moyen === 'string' ? p.moyen : commande.paiement;
      if (!moyens.includes(moyen)) {
        throw erreurMetier(400, `Moyen d’encaissement invalide : ${moyen}.`);
      }
      const dejaPaye = commande.paiementDetail?.statut === 'PAYE' || commande.paiementDetail?.statut === 'SIMULATION_PAYE';
      // Montant réellement encaissé (espèces seulement, saisi par le
      // livreur) : par défaut le total attendu ; 0 si déjà payé en
      // mobile money. L'écart (attendu − encaissé) et son motif sont
      // conservés pour le rapprochement admin (A11).
      let montantEncaisse = dejaPaye ? 0 : commande.total;
      if (!dejaPaye && typeof p.montantEncaisse === 'number' && Number.isInteger(p.montantEncaisse) && p.montantEncaisse >= 0) {
        if (p.montantEncaisse > MONTANT_MAX_FCFA) {
          throw erreurMetier(400, 'Montant encaissé invalide.');
        }
        montantEncaisse = p.montantEncaisse;
      }
      const motifEcart = typeof p.motifEcart === 'string' && p.motifEcart.trim() !== '' ? p.motifEcart.trim() : null;
      if (motifEcart !== null && motifEcart.length > TEXTE_LONG_MAX) {
        throw erreurMetier(400, 'Motif de l’écart trop long (500 caractères au plus).');
      }
      if (!dejaPaye && montantEncaisse !== commande.total && !motifEcart) {
        throw erreurMetier(422, 'Montant encaissé différent du montant attendu : le motif de l’écart est requis.');
      }
      // v0.9.0 : une commande en échec ne peut pas être livrée telle quelle
      // — elle doit d'abord être replanifiée par l'admin (ECHEC → CONFIRMEE).
      if (commande.statut === 'ECHEC_LIVRAISON') {
        throw erreurMetier(422, `Commande ${commande.id} en échec de livraison — replanification par l’admin requise avant toute livraison.`);
      }
      // v0.9.0 : livraison partielle (produits manquants, signalée par le
      // livreur via le flag `partielle`) → statut LIVREE_PARTIELLE, le
      // reliquat reste visible et suivi. Sans le flag, la livraison est
      // complète (LIVREE), même avec un écart d'encaissement (A11).
      const partielle = p.partielle === true;
      const statutLivraison = statutApresLivraison(partielle);
      await prisma.$transaction(async (tx) => {
        await tx.commande.update({
          where: { id: commande.id },
          data: { statut: statutLivraison, montantEncaisse, motifEcart },
        });
        if (commande.livraison) {
          await tx.livraison.update({
            where: { id: commande.livraison.id },
            data: {
              statut: 'LIVREE',
              livreeLe: new Date(),
              montantEncaisse,
              moyenEncaissement: moyen as 'ESPECES' | 'ORANGE_MONEY' | 'MOOV_MONEY' | 'WAVE' | 'CARTE_BANCAIRE',
            },
          });
        } else {
          await tx.livraison.create({
            data: {
              commandeId: commande.id,
              statut: 'LIVREE',
              livreeLe: new Date(),
              montantEncaisse,
              moyenEncaissement: moyen as 'ESPECES' | 'ORANGE_MONEY' | 'MOOV_MONEY' | 'WAVE' | 'CARTE_BANCAIRE',
            },
          });
        }
      });
      // v0.9.0 : l'encaissement d'espèces entre dans le registre des
      // transactions (rien à enregistrer si déjà payée en mobile money).
      if (!dejaPaye && montantEncaisse > 0) {
        await enregistrerTransaction(prisma, {
          reference: `TRX-LIV-${commande.id}`,
          type: 'encaissement_livraison',
          commandeId: commande.id,
          boutiqueId: commande.boutiqueId,
          moyen: 'ESPECES',
          montant: montantEncaisse,
          statut: 'PAYE',
          simulation: false,
          evenement: `Livraison confirmée — ${montantEncaisse} FCFA encaissés en espèces${montantEncaisse !== commande.total ? ` (attendu ${commande.total} FCFA, écart : ${motifEcart}).` : '.'}`,
        });
      }
      return {
        statut: 'ok',
        message: dejaPaye
          ? `Livraison ${commande.id} confirmée — déjà payée en mobile money, rien à encaisser.`
          : montantEncaisse !== commande.total
            ? `Livraison ${commande.id} confirmée — ${montantEncaisse} FCFA encaissés (attendu ${commande.total} FCFA, écart : ${motifEcart})` +
              (statutLivraison === 'LIVREE_PARTIELLE' ? ' — livraison partielle, reliquat à suivre.' : '.')
            : `Livraison ${commande.id} confirmée — ${montantEncaisse} FCFA encaissés.`,
        donnees: { commandeId: commande.id, montantEncaisse, motifEcart, statut: statutLivraison },
      };
    }

    case 'allocation': {
      // Allocation admin (v0.3.0) : l'admin alloue des produits à une
      // boutique pour une livraison (jour, livreur, grossiste). Le
      // mobile la reçoit ensuite via GET /api/sync/pull.
      validerCharge(p, ['boutiqueId', 'lignes', 'jour', 'livreur']);
      if (ctx.role !== 'ADMIN') {
        throw erreurMetier(403, 'Seul l’admin peut créer une allocation.');
      }
      if (!Array.isArray(p.lignes) || p.lignes.length === 0) {
        throw erreurMetier(400, 'Allocation invalide : au moins une ligne de produit requise.');
      }
      for (const ligne of p.lignes as Record<string, unknown>[]) {
        if (
          !ligne ||
          typeof ligne !== 'object' ||
          typeof ligne.produitId !== 'string' ||
          ligne.produitId === '' ||
          !Number.isInteger(ligne.quantite) ||
          (ligne.quantite as number) <= 0 ||
          (ligne.quantite as number) > QUANTITE_MAX
        ) {
          throw erreurMetier(400, 'Allocation invalide : chaque ligne doit porter un produitId et une quantité entière > 0.');
        }
      }
      if (typeof p.jour !== 'string' || p.jour.length > TEXTE_COURT_MAX) {
        throw erreurMetier(400, 'Jour de livraison invalide.');
      }
      if (typeof p.livreur !== 'string' || p.livreur.trim() === '' || p.livreur.length > TEXTE_COURT_MAX) {
        throw erreurMetier(400, 'Livreur invalide.');
      }
      if (typeof p.grossiste === 'string' && p.grossiste.length > TEXTE_COURT_MAX) {
        throw erreurMetier(400, 'Grossiste trop long (120 caractères au plus).');
      }
      const boutiqueId = String(p.boutiqueId);
      const boutique = await prisma.boutique.findUnique({ where: { id: boutiqueId } });
      if (!boutique) throw erreurMetier(404, 'Boutique introuvable.');
      const lignes = p.lignes as { produitId: string; quantite: number }[];
      const allocation = await prisma.allocation.create({
        data: {
          ...(typeof p.allocationId === 'string' && p.allocationId !== '' ? { id: p.allocationId } : {}),
          boutiqueId,
          lignes: JSON.stringify(lignes),
          jour: String(p.jour),
          livreur: String(p.livreur),
          grossiste: typeof p.grossiste === 'string' ? p.grossiste : null,
          creePar: String(ctx.nom ?? 'Admin'),
        },
      });
      return {
        statut: 'ok',
        message: `Allocation ${allocation.id} créée pour ${boutiqueId} — ${lignes.length} produit(s), livraison ${allocation.jour}.`,
        donnees: { allocationId: allocation.id },
      };
    }

    case 'produit': {
      // v0.5.0 : l'admin ajoute un produit depuis l'interface (sans coder),
      // pour toutes les boutiques ou une sélection.
      if (ctx.role !== 'ADMIN') {
        throw erreurMetier(403, 'Seul l’admin peut ajouter un produit au catalogue.');
      }
      const { produit, dejaExistant } = await creerProduit(prisma, p);
      // v0.9.1 (D44) : remise définie sur la fiche produit — créée avec
      // le produit, dans la même action.
      const notePromotion = await appliquerPromotionCreation(
        prisma,
        produit.id,
        Number(p.prixVente),
        p.promotion,
        ctx.nom,
      );
      return {
        statut: 'ok',
        dejaExistante: dejaExistant || undefined,
        message: `Produit ${produit.id} (${produit.nom}) ${dejaExistant ? 'déjà au catalogue' : 'ajouté au catalogue'}.${notePromotion ? ` ${notePromotion}` : ''}`,
        donnees: { produitId: produit.id },
      };
    }

    case 'produit_modif': {
      // Phase 2 : l'admin modifie toute la fiche (hors prix, publiés à part).
      validerCharge(p, ['produitId']);
      if (ctx.role !== 'ADMIN') throw erreurMetier(403, 'Seul l’admin peut modifier un produit.');
      const { produitId, promotionAction: _promotionAction, ...champs } = p;
      const produit = await modifierProduit(prisma, String(produitId), champs);
      // v0.9.1 (D44) : changement de remise défini sur la fiche produit.
      const notePromotion = await appliquerPromotionModification(
        prisma,
        produit.id,
        p.promotionAction,
        ctx.nom,
      );
      return {
        statut: 'ok',
        message: `Fiche ${produit.id} (${produit.nom}) modifiée.${notePromotion ? ` ${notePromotion}` : ''}`,
        donnees: { produitId: produit.id },
      };
    }

    case 'produit_retrait': {
      // Phase 2 : retrait du catalogue (retire: true) ou remise (retire: false).
      validerCharge(p, ['produitId']);
      if (ctx.role !== 'ADMIN') throw erreurMetier(403, 'Seul l’admin peut retirer un produit.');
      const retire = p.retire !== false;
      const produit = await retirerProduit(prisma, String(p.produitId), retire);
      return {
        statut: 'ok',
        message: `Produit ${produit.id} ${retire ? 'retiré du catalogue' : 'remis au catalogue'}.`,
        donnees: { produitId: produit.id, actif: produit.actif },
      };
    }

    case 'visite': {
      validerCharge(p, ['visiteId']);
      // v0.9.0 (D37) : seul l'animateur (ou l'admin) marque une visite
      // faite, et seulement dans son quartier — avant, n'importe quel
      // rôle pouvait marquer n'importe quelle visite.
      if (ctx.role !== 'ANIMATEUR' && ctx.role !== 'ADMIN') {
        throw erreurMetier(403, 'Seul l’animateur (ou l’admin) peut marquer une visite faite.');
      }
      const visite = await prisma.visiteAnimateur.findUnique({
        where: { id: String(p.visiteId) },
        include: { boutique: true },
      });
      if (!visite) throw erreurMetier(404, 'Visite introuvable.');
      if (ctx.role === 'ANIMATEUR' && (!ctx.quartier || visite.boutique.quartier !== ctx.quartier)) {
        throw erreurMetier(403, 'Cette visite n’est pas dans votre quartier.');
      }
      if (visite.statut === 'FAITE') {
        return { statut: 'ok', dejaExistante: true, message: `Visite ${visite.id} déjà marquée faite.`, donnees: { visiteId: visite.id } };
      }
      await prisma.visiteAnimateur.update({
        where: { id: visite.id },
        data: { statut: 'FAITE', faiteLe: new Date() },
      });
      return { statut: 'ok', message: `Visite ${visite.id} marquée faite.`, donnees: { visiteId: visite.id } };
    }

    case 'daily_sale': {
      // Vente du jour (v0.4.0, inventaire boutiquier) : quantités
      // vendues d'un produit, un jour donné — jamais de montants.
      // Effets : une ligne VenteJour + un MouvementStock VENTE.
      // Stock insuffisant → 409 (rien n'est stocké, action retentable).
      validerCharge(p, ['boutiqueId', 'produitId', 'quantite', 'jour']);
      const boutiqueId = String(p.boutiqueId);
      verifierAccesBoutique(ctx, boutiqueId);
      const quantite = Number(p.quantite);
      if (!Number.isInteger(quantite) || quantite <= 0 || quantite > QUANTITE_MAX) {
        throw erreurMetier(400, 'Quantité invalide.');
      }
      const jour = validerJour(p.jour);
      const boutique = await prisma.boutique.findUnique({ where: { id: boutiqueId } });
      if (!boutique) throw erreurMetier(404, 'Boutique introuvable.');
      const produit = await prisma.produit.findUnique({ where: { id: String(p.produitId) } });
      if (!produit) throw erreurMetier(404, 'Produit introuvable.');
      const mouvements = await prisma.mouvementStock.findMany({
        where: { boutiqueId, produitId: produit.id },
        orderBy: [{ creeLe: 'asc' }, { id: 'asc' }],
      });
      const stockActuel = calculerStock(mouvements, produit.id);
      if (quantite > stockActuel) {
        throw erreurMetier(409, `Stock insuffisant pour ${produit.nom} : ${stockActuel} en stock, ${quantite} vendus.`);
      }
      const cree = await prisma.$transaction(async (tx) => {
        const vente = await tx.venteJour.create({
          data: {
            boutiqueId,
            produitId: produit.id,
            quantite,
            jour,
            idempotenceKey: action.idempotenceKey,
          },
        });
        const mouvement = await tx.mouvementStock.create({
          data: {
            boutiqueId,
            produitId: produit.id,
            type: 'VENTE',
            quantite,
            motif: `Vente du jour ${jour}`,
          },
        });
        return { vente, mouvement };
      });
      return {
        statut: 'ok',
        message: `Vente du jour enregistrée : ${quantite} × ${produit.nom} (${jour}).`,
        donnees: { venteJourId: cree.vente.id, mouvementId: cree.mouvement.id, stockRestant: stockActuel - quantite },
      };
    }

    case 'stock_count': {
      // Comptage de stock (v0.4.0) : le boutiquier (ou l'admin) compte
      // le stock réel, produit par produit. Effets : une ligne
      // Comptage (lignes en JSON, jour, auteur) + un MouvementStock
      // COMPTAGE par ligne dont la variance ≠ 0 — convention
      // « mise à jour » (voir lib/stock.ts) : le mouvement porte la
      // quantité COMPTÉE (le stock est remplacé par cette quantité),
      // avec le motif « comptage : attendu X, compté Y ». Une ligne
      // sans écart ne crée aucun mouvement.
      validerCharge(p, ['boutiqueId', 'lignes']);
      const boutiqueId = String(p.boutiqueId);
      verifierAccesBoutique(ctx, boutiqueId);
      if (!Array.isArray(p.lignes) || p.lignes.length === 0) {
        throw erreurMetier(400, 'Comptage invalide : au moins une ligne de produit requise.');
      }
      const lignes = p.lignes as { produitId: string; quantiteComptee: number }[];
      for (const ligne of lignes) {
        if (
          !ligne ||
          typeof ligne !== 'object' ||
          typeof ligne.produitId !== 'string' ||
          ligne.produitId === '' ||
          !Number.isInteger(ligne.quantiteComptee) ||
          (ligne.quantiteComptee as number) < 0 ||
          (ligne.quantiteComptee as number) > QUANTITE_MAX
        ) {
          throw erreurMetier(400, 'Comptage invalide : chaque ligne doit porter un produitId et une quantité comptée entière ≥ 0.');
        }
      }
      const jour = p.jour === undefined || p.jour === null || p.jour === '' ? jourCourant() : validerJour(p.jour);
      const boutique = await prisma.boutique.findUnique({ where: { id: boutiqueId } });
      if (!boutique) throw erreurMetier(404, 'Boutique introuvable.');
      for (const ligne of lignes) {
        const produit = await prisma.produit.findUnique({ where: { id: ligne.produitId } });
        if (!produit) throw erreurMetier(404, `Produit introuvable : ${ligne.produitId}.`);
      }
      const mouvements = await prisma.mouvementStock.findMany({
        where: { boutiqueId },
        orderBy: [{ creeLe: 'asc' }, { id: 'asc' }],
      });
      const stocks = calculerStocks(mouvements);
      const cree = await prisma.$transaction(async (tx) => {
        const comptage = await tx.comptage.create({
          data: {
            boutiqueId,
            lignes: JSON.stringify(lignes),
            jour,
            creePar: String(ctx.nom ?? 'Boutiquier'),
          },
        });
        const mouvementIds: string[] = [];
        for (const ligne of lignes) {
          const attendu = stocks.get(ligne.produitId) ?? 0;
          if (ligne.quantiteComptee !== attendu) {
            const m = await tx.mouvementStock.create({
              data: {
                boutiqueId,
                produitId: ligne.produitId,
                type: 'COMPTAGE',
                quantite: ligne.quantiteComptee,
                motif: `comptage : attendu ${attendu}, compté ${ligne.quantiteComptee}`,
              },
            });
            mouvementIds.push(m.id);
          }
        }
        return { comptage, mouvementIds };
      });
      return {
        statut: 'ok',
        message: `Comptage enregistré (${lignes.length} ligne(s), ${cree.mouvementIds.length} écart(s)).`,
        donnees: { comptageId: cree.comptage.id, mouvementIds: cree.mouvementIds },
      };
    }

    case 'stock_adjust': {
      // Ajustement de stock (v0.4.0) : casse, périmé, réception ou
      // achat ailleurs — un seul MouvementStock du type indiqué.
      // Casse ou périmé sans motif → 422 (même règle que
      // l'écart d'encaissement sans motif, action `livraison`).
      validerCharge(p, ['boutiqueId', 'produitId', 'type', 'quantite']);
      const boutiqueId = String(p.boutiqueId);
      verifierAccesBoutique(ctx, boutiqueId);
      const types = ['CASSE', 'PERIME', 'RECEPTION', 'ACHAT_AILLEURS'];
      const type = String(p.type);
      if (!types.includes(type)) throw erreurMetier(400, `Type d'ajustement invalide : ${type}.`);
      const quantite = Number(p.quantite);
      if (!Number.isInteger(quantite) || quantite <= 0 || quantite > QUANTITE_MAX) {
        throw erreurMetier(400, 'Quantité invalide.');
      }
      const motif = typeof p.motif === 'string' ? p.motif.trim() : '';
      if (motif.length > TEXTE_LONG_MAX) {
        throw erreurMetier(400, 'Motif trop long (500 caractères au plus).');
      }
      if ((type === 'CASSE' || type === 'PERIME') && motif === '') {
        throw erreurMetier(422, `Motif requis pour un ajustement ${type} (casse ou périmé sans motif : que s'est-il passé ?).`);
      }
      const boutique = await prisma.boutique.findUnique({ where: { id: boutiqueId } });
      if (!boutique) throw erreurMetier(404, 'Boutique introuvable.');
      const produit = await prisma.produit.findUnique({ where: { id: String(p.produitId) } });
      if (!produit) throw erreurMetier(404, 'Produit introuvable.');
      const m = await prisma.mouvementStock.create({
        data: {
          boutiqueId,
          produitId: produit.id,
          type: type as 'CASSE' | 'PERIME' | 'RECEPTION' | 'ACHAT_AILLEURS',
          quantite,
          motif: motif === '' ? null : motif,
        },
      });
      return {
        statut: 'ok',
        message: `Ajustement de stock enregistré (${type}, ${quantite} × ${produit.nom}).`,
        donnees: { mouvementId: m.id },
      };
    }

    // --- Circuit livreur 0.9.0 (D39) ----------------------------------------
    case 'commande_validee': {
      // Prise en compte par l'admin (EN_ATTENTE → CONFIRMEE). Idempotente :
      // une commande déjà confirmée n'est pas modifiée.
      if (ctx.role !== 'ADMIN') throw erreurMetier(403, 'Seul l’admin peut valider une commande.');
      validerCharge(p, ['commandeId']);
      const commande = await prisma.commande.findUnique({ where: { id: String(p.commandeId) } });
      if (!commande) throw erreurMetier(404, 'Commande introuvable.');
      if (commande.statut !== 'EN_ATTENTE') {
        return { statut: 'ok', dejaExistante: true, message: `Commande ${commande.id} déjà prise en compte.`, donnees: { commandeId: commande.id, statut: commande.statut } };
      }
      await prisma.commande.update({ where: { id: commande.id }, data: { statut: 'CONFIRMEE' } });
      return { statut: 'ok', message: `Commande ${commande.id} validée par l’admin.`, donnees: { commandeId: commande.id, statut: 'CONFIRMEE' } };
    }

    case 'commande_preparee': {
      // Préparation des colis (CONFIRMEE → PREPAREE).
      if (ctx.role !== 'ADMIN') throw erreurMetier(403, 'Seul l’admin peut préparer une commande.');
      validerCharge(p, ['commandeId']);
      const commande = await prisma.commande.findUnique({ where: { id: String(p.commandeId) } });
      if (!commande) throw erreurMetier(404, 'Commande introuvable.');
      if (commande.statut !== 'CONFIRMEE') {
        return { statut: 'ok', dejaExistante: true, message: `Commande ${commande.id} déjà préparée ou au-delà.`, donnees: { commandeId: commande.id, statut: commande.statut } };
      }
      await prisma.commande.update({ where: { id: commande.id }, data: { statut: 'PREPAREE' } });
      return { statut: 'ok', message: `Commande ${commande.id} préparée — colis prêts au stock central.`, donnees: { commandeId: commande.id, statut: 'PREPAREE' } };
    }

    case 'commande_assignee': {
      if (ctx.role !== 'ADMIN') throw erreurMetier(403, 'Seul l’admin peut assigner une commande.');
      validerCharge(p, ['commandeId', 'livreur']);
      const { commande } = await assignerCommande(prisma, {
        commandeId: String(p.commandeId),
        livreur: String(p.livreur),
        jour: typeof p.jour === 'string' ? p.jour : undefined,
      });
      return { statut: 'ok', message: `Commande ${commande.id} assignée à ${commande.livreur}.`, donnees: { commandeId: commande.id, statut: commande.statut, livreur: commande.livreur } };
    }

    case 'commande_acceptee': {
      if (ctx.role !== 'LIVREUR') throw erreurMetier(403, 'Seul le livreur peut accepter une commande.');
      validerCharge(p, ['commandeId']);
      const { commande } = await accepterCommande(prisma, {
        commandeId: String(p.commandeId),
        livreur: ctx.nom ?? null,
      });
      return { statut: 'ok', message: `Commande ${commande.id} acceptée par le livreur.`, donnees: { commandeId: commande.id, statut: commande.statut } };
    }

    case 'commande_refusee_livreur': {
      if (ctx.role !== 'LIVREUR') throw erreurMetier(403, 'Seul le livreur peut refuser une commande.');
      validerCharge(p, ['commandeId', 'motif']);
      const { commande } = await refuserLivraison(prisma, {
        commandeId: String(p.commandeId),
        livreur: ctx.nom ?? null,
        motif: String(p.motif),
      });
      return { statut: 'ok', message: `Commande ${commande.id} refusée par le livreur — retour à l’admin pour réassignation.`, donnees: { commandeId: commande.id, statut: commande.statut } };
    }

    case 'commande_retiree': {
      if (ctx.role !== 'LIVREUR') throw erreurMetier(403, 'Seul le livreur peut retirer les colis.');
      validerCharge(p, ['commandeId']);
      const { commande } = await retirerCommande(prisma, {
        commandeId: String(p.commandeId),
        livreur: ctx.nom ?? null,
      });
      return { statut: 'ok', message: `Colis de ${commande.id} retirés — le livreur est en route.`, donnees: { commandeId: commande.id, statut: commande.statut } };
    }

    case 'echec_livraison': {
      if (ctx.role !== 'LIVREUR') throw erreurMetier(403, 'Seul le livreur peut signaler un échec de livraison.');
      validerCharge(p, ['commandeId', 'motif']);
      const { commande } = await signalerEchecLivraison(prisma, {
        commandeId: String(p.commandeId),
        livreur: ctx.nom ?? null,
        motif: String(p.motif),
        note: typeof p.note === 'string' ? p.note : undefined,
      });
      return { statut: 'ok', message: `Échec de livraison ${commande.id} — ${commande.motifEchec}, à replanifier.`, donnees: { commandeId: commande.id, statut: commande.statut, motifEchec: commande.motifEchec } };
    }

    case 'commande_replanifiee': {
      if (ctx.role !== 'ADMIN') throw erreurMetier(403, 'Seul l’admin peut replanifier une commande.');
      validerCharge(p, ['commandeId']);
      const { commande } = await replanifierCommande(prisma, String(p.commandeId));
      return { statut: 'ok', message: `Commande ${commande.id} replanifiée — retour en validation.`, donnees: { commandeId: commande.id, statut: commande.statut } };
    }

    case 'message_livraison': {
      if (!['BOUTIQUIER', 'ADMIN', 'LIVREUR'].includes(ctx.role)) {
        throw erreurMetier(403, 'Rôle non autorisé à écrire dans ce fil.');
      }
      validerCharge(p, ['commandeId', 'texte']);
      const commande = await prisma.commande.findUnique({ where: { id: String(p.commandeId) } });
      if (!commande) throw erreurMetier(404, 'Commande introuvable.');
      if (ctx.role === 'BOUTIQUIER' && ctx.boutiqueId !== commande.boutiqueId) {
        throw erreurMetier(403, 'Ce fil appartient à une autre boutique.');
      }
      // v0.9.1 (D42) : un livreur n'écrit que dans les fils de SES commandes.
      if (ctx.role === 'LIVREUR' && commande.livreur !== ctx.nom) {
        throw erreurMetier(403, 'Ce fil appartient à un autre livreur.');
      }
      const { message, dejaExistant } = await creerMessageLivraison(prisma, {
        commandeId: String(p.commandeId),
        auteurRole: ctx.role,
        auteurNom: String(ctx.nom ?? (ctx.role === 'ADMIN' ? 'Admin' : ctx.role === 'LIVREUR' ? 'Livreur' : 'Boutiquier')),
        texte: String(p.texte),
        // v0.9.0 : l'idempotence porte sur le messageId du mobile (id local
        // du message) — pas sur la clé de l'action, qui change à chaque
        // renvoi de la file. Sans messageId, repli sur la clé d'action.
        idempotenceKey:
          typeof p.messageId === 'string' && p.messageId.trim() !== '' ? p.messageId : action.idempotenceKey,
      });
      return {
        statut: 'ok',
        dejaExistante: dejaExistant,
        message: dejaExistant ? 'Message déjà envoyé — doublon évité.' : 'Message envoyé.',
        donnees: { messageId: message.id, commandeId: message.commandeId },
      };
    }

    default:
      throw erreurMetier(400, `Type d'action inconnu : ${action.type}.`);
  }
}

/**
 * Traite UNE action de la file, avec idempotence. En cas d'erreur
 * métier, l'erreur est renvoyée comme résultat (statut 'erreur') et
 * NON stockée comme reçue : le mobile pourra renvoyer la même action
 * après correction, sans doublon.
 */
export async function traiterAction(
  prisma: PrismaClient,
  action: ActionSyncRecue,
  ctx: ContexteSync,
): Promise<ResultatAction> {
  if (!action.idempotenceKey || !action.type) {
    return {
      idempotenceKey: String(action.idempotenceKey ?? ''),
      type: String(action.type ?? ''),
      statut: 'erreur',
      message: 'Action invalide : idempotenceKey et type requis.',
    };
  }
  const recue = await prisma.actionSync.findUnique({ where: { idempotenceKey: action.idempotenceKey } });
  if (recue) {
    const precedent = JSON.parse(recue.resultat) as Omit<ResultatAction, 'idempotenceKey' | 'type'>;
    return { idempotenceKey: action.idempotenceKey, type: action.type, ...precedent, dejaExistante: true };
  }
  try {
    const resultat = await executer(prisma, action, ctx);
    await prisma.actionSync.create({
      data: {
        idempotenceKey: action.idempotenceKey,
        type: action.type,
        statut: resultat.statut,
        resultat: JSON.stringify(resultat),
      },
    });
    return { idempotenceKey: action.idempotenceKey, type: action.type, ...resultat };
  } catch (e) {
    const err = e as ErreurMetier;
    return {
      idempotenceKey: action.idempotenceKey,
      type: action.type,
      statut: 'erreur',
      message: err.message ?? 'Erreur serveur lors de la synchronisation.',
    };
  }
}
