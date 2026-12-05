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
  | 'allocation';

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

async function executer(
  prisma: PrismaClient,
  action: ActionSyncRecue,
  ctx: ContexteSync,
): Promise<Omit<ResultatAction, 'idempotenceKey' | 'type'>> {
  const p = action.payload;
  switch (action.type) {
    case 'commande': {
      validerCharge(p, ['boutiqueId', 'lignes', 'paiement']);
      const { commande, dejaExistante } = await creerCommande(prisma, {
        id: typeof p.id === 'string' ? p.id : undefined,
        idempotenceKey: action.idempotenceKey,
        boutiqueId: String(p.boutiqueId),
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
      const boutiqueId = String(p.boutiqueId ?? ctx.boutiqueId ?? '');
      if (!boutiqueId) throw erreurMetier(400, 'Boutique manquante pour le crédit.');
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
      const boutiqueId = String(p.boutiqueId ?? ctx.boutiqueId ?? '');
      if (!boutiqueId) throw erreurMetier(400, 'Boutique manquante pour le mouvement de stock.');
      const quantite = Number(p.quantite);
      if (!Number.isInteger(quantite) || quantite <= 0) throw erreurMetier(400, 'Quantité invalide.');
      const types = ['RECEPTION', 'VENTE', 'PERIME', 'ACHAT_AILLEURS', 'COMPTAGE'];
      if (!types.includes(String(p.type))) throw erreurMetier(400, `Type de mouvement invalide : ${p.type}.`);
      const m = await prisma.mouvementStock.create({
        data: {
          boutiqueId,
          produitId: String(p.produitId),
          type: String(p.type) as 'RECEPTION' | 'VENTE' | 'PERIME' | 'ACHAT_AILLEURS' | 'COMPTAGE',
          quantite,
          motif: typeof p.motif === 'string' ? p.motif : null,
        },
      });
      return { statut: 'ok', message: `Mouvement de stock enregistré (${p.type}, ${quantite}).`, donnees: { mouvementId: m.id } };
    }

    case 'reception': {
      validerCharge(p, ['commandeId', 'lignes']);
      const boutiqueId = String(p.boutiqueId ?? ctx.boutiqueId ?? '');
      if (!boutiqueId) throw erreurMetier(400, 'Boutique manquante pour la réception.');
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
