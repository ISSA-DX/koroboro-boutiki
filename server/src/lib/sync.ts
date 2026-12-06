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
import { confirmerReception, creerCommande, erreurMetier, type ErreurMetier } from './commandes.js';
import { calculerStock, calculerStocks, jourCourant } from './stock.js';
import { creerProduit, modifierProduit, retirerProduit } from './catalogue.js';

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
  | 'produit_retrait';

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
      if (!Number.isInteger(montant) || montant <= 0) throw erreurMetier(400, 'Montant de crédit invalide.');
      const signe = action.type === 'credit' ? 1 : -1;
      const compte = await prisma.compteClient.upsert({
        where: { boutiqueId_client: { boutiqueId, client: String(p.client) } },
        create: { boutiqueId, client: String(p.client), telephone: typeof p.telephone === 'string' ? p.telephone : null },
        update: {},
      });
      const tx = await prisma.transactionCredit.create({
        data: { compteId: compte.id, montant: signe * montant, note: typeof p.note === 'string' ? p.note : null },
      });
      return {
        statut: 'ok',
        message:
          action.type === 'credit'
            ? `Crédit sauvegardé : ${p.client} doit ${montant} FCFA de plus.`
            : `Remboursement sauvegardé : ${p.client} a remboursé ${montant} FCFA.`,
        donnees: { compteId: compte.id, transactionId: tx.id },
      };
    }

    case 'stock': {
      validerCharge(p, ['produitId', 'type', 'quantite']);
      const boutiqueId = boutiqueCible(ctx, p.boutiqueId, ['BOUTIQUIER', 'ADMIN'], 'le mouvement de stock');
      const quantite = Number(p.quantite);
      if (!Number.isInteger(quantite) || quantite <= 0) throw erreurMetier(400, 'Quantité invalide.');
      const types = ['RECEPTION', 'VENTE', 'PERIME', 'CASSE', 'ACHAT_AILLEURS', 'COMPTAGE'];
      if (!types.includes(String(p.type))) throw erreurMetier(400, `Type de mouvement invalide : ${p.type}.`);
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
      const s = await prisma.signalement.create({
        data: {
          commandeId: typeof p.commandeId === 'string' ? p.commandeId : null,
          livreur: String(ctx.nom ?? 'Livreur'),
          type: String(p.type),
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
      validerCharge(p, ['commandeId']);
      const commande = await prisma.commande.findUnique({
        where: { id: String(p.commandeId) },
        include: { livraison: true, paiementDetail: true },
      });
      if (!commande) throw erreurMetier(404, 'Commande introuvable.');
      if (commande.statut === 'LIVREE') {
        return { statut: 'ok', dejaExistante: true, message: `Livraison ${commande.id} déjà confirmée.`, donnees: { commandeId: commande.id } };
      }
      const moyen = typeof p.moyen === 'string' ? p.moyen : commande.paiement;
      const dejaPaye = commande.paiementDetail?.statut === 'PAYE' || commande.paiementDetail?.statut === 'SIMULATION_PAYE';
      // Montant réellement encaissé (espèces seulement, saisi par le
      // livreur) : par défaut le total attendu ; 0 si déjà payé en
      // mobile money. L'écart (attendu − encaissé) et son motif sont
      // conservés pour le rapprochement admin (A11).
      let montantEncaisse = dejaPaye ? 0 : commande.total;
      if (!dejaPaye && typeof p.montantEncaisse === 'number' && Number.isInteger(p.montantEncaisse) && p.montantEncaisse >= 0) {
        montantEncaisse = p.montantEncaisse;
      }
      const motifEcart = typeof p.motifEcart === 'string' && p.motifEcart.trim() !== '' ? p.motifEcart.trim() : null;
      if (!dejaPaye && montantEncaisse !== commande.total && !motifEcart) {
        throw erreurMetier(422, 'Montant encaissé différent du montant attendu : le motif de l’écart est requis.');
      }
      await prisma.$transaction(async (tx) => {
        await tx.commande.update({
          where: { id: commande.id },
          data: { statut: 'LIVREE', montantEncaisse, motifEcart },
        });
        if (commande.livraison) {
          await tx.livraison.update({
            where: { id: commande.livraison.id },
            data: {
              statut: 'LIVREE',
              livreeLe: new Date(),
              montantEncaisse,
              moyenEncaissement: moyen as 'ESPECES' | 'ORANGE_MONEY' | 'MOOV_MONEY' | 'WAVE',
            },
          });
        } else {
          await tx.livraison.create({
            data: {
              commandeId: commande.id,
              statut: 'LIVREE',
              livreeLe: new Date(),
              montantEncaisse,
              moyenEncaissement: moyen as 'ESPECES' | 'ORANGE_MONEY' | 'MOOV_MONEY' | 'WAVE',
            },
          });
        }
      });
      return {
        statut: 'ok',
        message: dejaPaye
          ? `Livraison ${commande.id} confirmée — déjà payée en mobile money, rien à encaisser.`
          : montantEncaisse !== commande.total
            ? `Livraison ${commande.id} confirmée — ${montantEncaisse} FCFA encaissés (attendu ${commande.total} FCFA, écart : ${motifEcart}).`
            : `Livraison ${commande.id} confirmée — ${montantEncaisse} FCFA encaissés.`,
        donnees: { commandeId: commande.id, montantEncaisse, motifEcart },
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
          (ligne.quantite as number) <= 0
        ) {
          throw erreurMetier(400, 'Allocation invalide : chaque ligne doit porter un produitId et une quantité entière > 0.');
        }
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
      return {
        statut: 'ok',
        dejaExistante: dejaExistant || undefined,
        message: `Produit ${produit.id} (${produit.nom}) ${dejaExistant ? 'déjà au catalogue' : 'ajouté au catalogue'}.`,
        donnees: { produitId: produit.id },
      };
    }

    case 'produit_modif': {
      // Phase 2 : l'admin modifie toute la fiche (hors prix, publiés à part).
      validerCharge(p, ['produitId']);
      if (ctx.role !== 'ADMIN') throw erreurMetier(403, 'Seul l’admin peut modifier un produit.');
      const { produitId, ...champs } = p;
      const produit = await modifierProduit(prisma, String(produitId), champs);
      return { statut: 'ok', message: `Fiche ${produit.id} (${produit.nom}) modifiée.`, donnees: { produitId: produit.id } };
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
      const visite = await prisma.visiteAnimateur.findUnique({ where: { id: String(p.visiteId) } });
      if (!visite) throw erreurMetier(404, 'Visite introuvable.');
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
      if (!Number.isInteger(quantite) || quantite <= 0) throw erreurMetier(400, 'Quantité invalide.');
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
          (ligne.quantiteComptee as number) < 0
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
      if (!Number.isInteger(quantite) || quantite <= 0) throw erreurMetier(400, 'Quantité invalide.');
      const motif = typeof p.motif === 'string' ? p.motif.trim() : '';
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
