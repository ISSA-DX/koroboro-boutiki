// ---------------------------------------------------------------------------
// Logique métier partagée — commandes, réceptions, encaissements
// (utilisée par les endpoints REST et par le répartiteur de synchro)
// ---------------------------------------------------------------------------

import { produitVisible } from './catalogue.js';
import type { PrismaClient } from '@prisma/client';
import { adaptateurPour, estPaye, libelleStatutPaiement } from './payments.js';
import {
  chargerPromotions,
  remisePromotionServeur,
  promotionApplicableServeur,
} from './promotions.js';
import { enregistrerTransaction } from './transactions.js';
import { ID_MAX, MONTANT_MAX_FCFA, QUANTITE_MAX } from './securite.js';

/** Commande minimale EXEMPLE (à confirmer par Issa) — voir DECISIONS.md D2. */
export const COMMANDE_MINIMALE_FCFA = 20000;

export interface LigneDemandee {
  produitId: string;
  quantite: number;
}

export interface ErreurMetier extends Error {
  statutHttp: number;
  total?: number;
  minimum?: number;
}

export function erreurMetier(statutHttp: number, message: string, extra?: { total?: number; minimum?: number }): ErreurMetier {
  const e = new Error(message) as ErreurMetier;
  e.statutHttp = statutHttp;
  if (extra) {
    e.total = extra.total;
    e.minimum = extra.minimum;
  }
  return e;
}

export interface DonneesCommande {
  id?: string;
  idempotenceKey?: string;
  boutiqueId: string;
  lignes: LigneDemandee[];
  paiement: 'ESPECES' | 'ORANGE_MONEY' | 'MOOV_MONEY' | 'WAVE' | 'CARTE_BANCAIRE';
}

/**
 * Crée une commande : prix figés depuis la liste datée en vigueur,
 * rupture -> 409, total sous le minimum -> 422. Idempotente : si une
 * commande avec le même `id` ou la même `idempotenceKey` existe déjà,
 * elle est renvoyée telle quelle (aucun doublon, aucun second débit).
 * Crée aussi la fiche Paiement liée (EN_ATTENTE pour les espèces,
 * SIMULATION_PAYE pour le mobile money simulé).
 */
export async function creerCommande(prisma: PrismaClient, donnees: DonneesCommande) {
  if (!donnees.boutiqueId || typeof donnees.boutiqueId !== 'string' || !Array.isArray(donnees.lignes) || donnees.lignes.length === 0) {
    throw erreurMetier(400, 'Boutique et au moins une ligne requises.');
  }
  // v0.9.0 (D37) : on ne fait jamais confiance aux lignes du client —
  // chaque ligne est validée (produit, quantité entière bornée, sans
  // doublon) et le moyen de paiement vient d'une liste fermée. Le total
  // est recalculé côté serveur depuis la liste de prix en vigueur.
  if (!['ESPECES', 'ORANGE_MONEY', 'MOOV_MONEY', 'WAVE'].includes(donnees.paiement)) {
    throw erreurMetier(400, `Moyen de paiement invalide : ${donnees.paiement}.`);
  }
  if (donnees.id !== undefined && (typeof donnees.id !== 'string' || donnees.id === '' || donnees.id.length > ID_MAX)) {
    throw erreurMetier(400, 'Identifiant de commande invalide.');
  }
  if (
    donnees.idempotenceKey !== undefined &&
    (typeof donnees.idempotenceKey !== 'string' || donnees.idempotenceKey === '' || donnees.idempotenceKey.length > ID_MAX)
  ) {
    throw erreurMetier(400, 'Clé d’idempotence invalide.');
  }
  const vus = new Set<string>();
  for (const l of donnees.lignes) {
    if (!l || typeof l.produitId !== 'string' || l.produitId === '') {
      throw erreurMetier(400, 'Chaque ligne doit porter un produitId.');
    }
    if (!Number.isInteger(l.quantite) || l.quantite <= 0 || l.quantite > QUANTITE_MAX) {
      throw erreurMetier(400, `Quantité invalide pour ${l.produitId} (entier entre 1 et ${QUANTITE_MAX}).`);
    }
    if (vus.has(l.produitId)) {
      throw erreurMetier(400, `Produit en double dans la commande : ${l.produitId}.`);
    }
    vus.add(l.produitId);
  }
  // Idempotence : commande déjà créée avec cet id ou cette clé. La
  // commande renvoyée doit appartenir à la boutique qui commande —
  // sinon un boutiquier lirait la commande d'une autre boutique en
  // devinant son identifiant (v0.9.0, D37).
  if (donnees.id) {
    const existante = await prisma.commande.findUnique({
      where: { id: donnees.id },
      include: { lignes: true, paiementDetail: true },
    });
    if (existante) {
      if (existante.boutiqueId !== donnees.boutiqueId) {
        throw erreurMetier(403, 'Cette commande appartient à une autre boutique.');
      }
      return { commande: existante, dejaExistante: true };
    }
  }
  if (donnees.idempotenceKey) {
    const existante = await prisma.commande.findFirst({
      where: { idempotenceKey: donnees.idempotenceKey },
      include: { lignes: true, paiementDetail: true },
    });
    if (existante) {
      if (existante.boutiqueId !== donnees.boutiqueId) {
        throw erreurMetier(403, 'Cette commande appartient à une autre boutique.');
      }
      return { commande: existante, dejaExistante: true };
    }
  }

  const boutique = await prisma.boutique.findUnique({ where: { id: donnees.boutiqueId } });
  if (!boutique) throw erreurMetier(404, 'Boutique introuvable.');

  const liste = await prisma.listePrix.findFirst({ orderBy: { valideDu: 'desc' } });
  if (!liste) throw erreurMetier(409, 'Aucune liste de prix publiée.');

  // v0.9.0 : promotions actives — le serveur recalcule la remise (source
  // de vérité) ; le total à payer est le total après remise.
  const promotions = await chargerPromotions(prisma);

  let total = 0;
  let sousTotal = 0;
  let remiseTotale = 0;
  const promotionsAppliquees: { promotionId: string; produitId: string; remise: number }[] = [];
  const lignesCreees: { produitId: string; quantite: number; prix: number; prixAvantPromotion?: number; promotionId?: string }[] = [];
  for (const l of donnees.lignes) {
    const p = await prisma.prix.findUnique({
      where: { produitId_listeId: { produitId: l.produitId, listeId: liste.id } },
    });
    if (!p || !p.enStock) {
      throw erreurMetier(409, `Produit ${l.produitId} indisponible ou en rupture dans la liste en vigueur.`);
    }
    // v0.5.0 : un produit réservé à certaines boutiques ne se commande que par elles.
    const produit = await prisma.produit.findUnique({ where: { id: l.produitId } });
    if (produit && !produit.actif) {
      throw erreurMetier(409, `Produit ${l.produitId} retiré du catalogue.`);
    }
    if (produit && !produitVisible(produit, 'BOUTIQUIER', donnees.boutiqueId)) {
      throw erreurMetier(403, `Produit ${l.produitId} non proposé à cette boutique.`);
    }
    if (!Number.isInteger(l.quantite) || l.quantite <= 0 || l.quantite > QUANTITE_MAX) {
      throw erreurMetier(400, 'Quantité invalide.');
    }
    const promo = promotionApplicableServeur(promotions, l.produitId, p.prixVente);
    const remiseUnitaire = promo ? remisePromotionServeur(p.prixVente, promo) : 0;
    const prixFinal = Math.max(0, p.prixVente - remiseUnitaire);
    const remiseLigne = remiseUnitaire * l.quantite;
    sousTotal += p.prixVente * l.quantite;
    total += prixFinal * l.quantite;
    remiseTotale += remiseLigne;
    if (promo && remiseLigne > 0) {
      promotionsAppliquees.push({ promotionId: promo.id, produitId: l.produitId, remise: remiseLigne });
    }
    lignesCreees.push({
      produitId: l.produitId,
      quantite: l.quantite,
      prix: prixFinal,
      ...(promo ? { prixAvantPromotion: p.prixVente, promotionId: promo.id } : {}),
    });
  }
  if (total > MONTANT_MAX_FCFA) {
    throw erreurMetier(422, `Commande trop importante (plafond : ${MONTANT_MAX_FCFA} FCFA).`);
  }
  if (total < COMMANDE_MINIMALE_FCFA) {
    throw erreurMetier(
      422,
      `Commande minimale : ${COMMANDE_MINIMALE_FCFA} FCFA (EXEMPLE — à confirmer). Total : ${total} FCFA.`,
      { total, minimum: COMMANDE_MINIMALE_FCFA },
    );
  }

  const commande = await prisma.commande.create({
    data: {
      id: donnees.id ?? `KB-2026-${String(Math.floor(1000 + Math.random() * 9000))}`,
      idempotenceKey: donnees.idempotenceKey ?? null,
      boutiqueId: donnees.boutiqueId,
      quartier: boutique.quartier,
      total,
      sousTotal,
      remise: remiseTotale,
      promotionsAppliquees: promotionsAppliquees.length > 0 ? JSON.stringify(promotionsAppliquees) : null,
      paiement: donnees.paiement,
      // v0.5.0 : l'admin prend acte ensuite (POST /api/commandes/:id/prise-en-compte).
      statut: 'EN_ATTENTE',
      grossiste: 'Grossiste Exemple',
      lignes: { create: lignesCreees },
    },
    include: { lignes: true },
  });

  // Fiche paiement liée : le statut de paiement vit ici, pas dans la commande.
  const adaptateur = adaptateurPour(donnees.paiement);
  const tentative = await adaptateur.initier(commande.id, total);
  const paiement = await prisma.paiement.create({
    data: {
      commandeId: commande.id,
      moyen: donnees.paiement,
      montant: total,
      statut: tentative.statut,
      simulation: tentative.simulation,
      reference: tentative.reference,
    },
  });

  // v0.9.0 : la commande entre dans le registre des transactions.
  await enregistrerTransaction(prisma, {
    reference: `TRX-${commande.id}`,
    type: 'paiement_commande',
    commandeId: commande.id,
    boutiqueId: commande.boutiqueId,
    moyen: donnees.paiement,
    montant: total,
    statut: tentative.statut,
    simulation: tentative.simulation,
    evenement: `Paiement initié — ${donnees.paiement}${remiseTotale > 0 ? ` (remise promotions : ${remiseTotale} FCFA)` : ''} — ${tentative.message}`,
  });

  return { commande: { ...commande, paiementDetail: paiement }, dejaExistante: false };
}

/**
 * Montant que le livreur doit encaisser pour une commande.
 * RÈGLE DE COHÉRENCE : 0 si le paiement est PAYE ou SIMULATION_PAYE
 * (mobile money déjà réglé) — la commande ne doit jamais apparaître
 * « À encaisser » dans ce cas. Sinon, le total de la commande.
 */
export function montantAEncaisser(
  total: number,
  paiement?: { statut: string; simulation: boolean } | null,
): number {
  if (paiement && estPaye(paiement.statut as 'PAYE' | 'SIMULATION_PAYE' | 'EN_ATTENTE' | 'ECHEC')) return 0;
  return total;
}

/** Sérialisation d'une commande avec son état de paiement lisible partout. */
export function avecPaiement<T extends { total: number; promotionsAppliquees?: string | null; paiementDetail?: { statut: string; simulation: boolean; moyen: string; reference: string | null } | null }>(
  commande: T,
) {
  const p = commande.paiementDetail ?? null;
  // v0.9.0 : les promotions appliquées sont stockées en JSON (chaîne) ;
  // on les renvoie en tableau pour le mobile.
  let promotionsAppliquees: { promotionId: string; produitId: string; remise: number }[] | undefined;
  if (typeof commande.promotionsAppliquees === 'string' && commande.promotionsAppliquees !== '') {
    try {
      promotionsAppliquees = JSON.parse(commande.promotionsAppliquees) as { promotionId: string; produitId: string; remise: number }[];
    } catch {
      promotionsAppliquees = undefined;
    }
  }
  return {
    ...commande,
    promotionsAppliquees,
    statutPaiement: p ? p.statut : 'EN_ATTENTE',
    paiementSimulation: p ? p.simulation : false,
    paiementLibelle: p
      ? libelleStatutPaiement(p.statut as 'PAYE' | 'SIMULATION_PAYE' | 'EN_ATTENTE' | 'ECHEC', p.simulation)
      : 'À encaisser à la livraison',
    montantAEncaisser: montantAEncaisser(commande.total, p),
  };
}

/**
 * Réception par produit (B26) : le boutiquier confirme les quantités
 * reçues ligne par ligne. Quantité reçue > commandée -> 422.
 * Effets : mouvements de stock RECEPTION (quantités seulement),
 * livraison LIVREE + commande LIVREE.
 */
export async function confirmerReception(
  prisma: PrismaClient,
  commandeId: string,
  boutiqueId: string,
  lignesRecues: { produitId: string; quantiteRecue: number }[],
) {
  const commande = await prisma.commande.findUnique({
    where: { id: commandeId },
    include: { lignes: true, livraison: true },
  });
  if (!commande) throw erreurMetier(404, 'Commande introuvable.');
  if (commande.boutiqueId !== boutiqueId) {
    throw erreurMetier(403, 'Cette commande appartient à une autre boutique.');
  }
  // v0.9.0 : double réception gardée sur le marqueur de réception — la
  // fiche Livraison passe à 'LIVREE' dès la livraison par le livreur, ce
  // qui ne veut pas dire « déjà réceptionnée par le boutiquier ».
  if (commande.livraison?.receptionneeLe) {
    throw erreurMetier(409, 'Commande déjà réceptionnée.');
  }
  if (!Array.isArray(lignesRecues) || lignesRecues.length === 0) {
    throw erreurMetier(400, 'Au moins une ligne reçue requise.');
  }
  for (const lr of lignesRecues) {
    const ligne = commande.lignes.find((l) => l.produitId === lr.produitId);
    if (!ligne) throw erreurMetier(400, `Produit ${lr.produitId} absent de la commande.`);
    if (!Number.isInteger(lr.quantiteRecue) || lr.quantiteRecue < 0 || lr.quantiteRecue > ligne.quantite) {
      throw erreurMetier(422, `Quantité reçue invalide pour ${lr.produitId} (commandé : ${ligne.quantite}).`);
    }
  }

  const manquants = lignesRecues.filter((lr) => {
    const ligne = commande.lignes.find((l) => l.produitId === lr.produitId)!;
    return lr.quantiteRecue < ligne.quantite;
  });

  await prisma.$transaction(async (tx) => {
    for (const lr of lignesRecues) {
      if (lr.quantiteRecue > 0) {
        await tx.mouvementStock.create({
          data: {
            boutiqueId,
            produitId: lr.produitId,
            type: 'RECEPTION',
            quantite: lr.quantiteRecue,
            motif: `Réception commande ${commandeId}`,
          },
        });
      }
    }
    // v0.9.0 : la réception marque la commande LIVREE — sauf une commande
    // livrée partiellement, qui reste LIVREE_PARTIELLE (le reliquat reste
    // visible et suivi). La fiche Livraison passe LIVREE (preuve reçue) et
    // porte désormais le marqueur de réception (garde anti-doublon).
    if (commande.livraison) {
      await tx.livraison.update({
        where: { id: commande.livraison.id },
        data: { statut: 'LIVREE', livreeLe: commande.livraison.livreeLe ?? new Date(), receptionneeLe: new Date() },
      });
    }
    if (commande.statut !== 'LIVREE_PARTIELLE') {
      await tx.commande.update({
        where: { id: commandeId },
        data: { statut: 'LIVREE' },
      });
    }
  });

  const maj = await prisma.commande.findUnique({
    where: { id: commandeId },
    include: { lignes: true, livraison: true, paiementDetail: true },
  });
  return { commande: maj ? avecPaiement(maj) : null, lignesManquantes: manquants };
}

// ---------------------------------------------------------------------------
// Circuit livreur 0.9.0 (D39) — machine à états partagée
// ---------------------------------------------------------------------------
// Chaîne : EN_ATTENTE → CONFIRMEE → PREPAREE → ASSIGNEE → ACCEPTEE →
// EN_ROUTE → LIVREE | LIVREE_PARTIELLE | ECHEC_LIVRAISON → (replanification)
// CONFIRMEE. Le refus de l'admin (REFUSEE mobile) n'existe pas côté serveur
// (la commande refusée disparaît de la file ; le boutiquier est prévenu
// par l'animateur). La réception boutiquier ne change pas le statut serveur
// (LIVREE / LIVREE_PARTIELLE) : le « réceptionnée » est un état local mobile.

export const TRANSITIONS_CIRCUIT: Record<string, string[]> = {
  EN_ATTENTE: ['CONFIRMEE'],
  CONFIRMEE: ['PREPAREE', 'ASSIGNEE'],
  PREPAREE: ['ASSIGNEE'],
  ASSIGNEE: ['ACCEPTEE', 'CONFIRMEE', 'ECHEC_LIVRAISON'],
  ACCEPTEE: ['EN_ROUTE', 'ECHEC_LIVRAISON'],
  EN_ROUTE: ['LIVREE', 'LIVREE_PARTIELLE', 'ECHEC_LIVRAISON'],
  LIVREE: [],
  LIVREE_PARTIELLE: [],
  ECHEC_LIVRAISON: ['CONFIRMEE'],
};

export function transitionCircuitValide(de: string, vers: string): boolean {
  return (TRANSITIONS_CIRCUIT[de] ?? []).includes(vers);
}

function verifierTransition(statutActuel: string, vers: string, commandeId: string): void {
  if (!transitionCircuitValide(statutActuel, vers)) {
    throw erreurMetier(422, `Transition impossible pour ${commandeId} : ${statutActuel} → ${vers}.`);
  }
}

async function commandeCircuit(prisma: PrismaClient, commandeId: string) {
  const commande = await prisma.commande.findUnique({
    where: { id: commandeId },
    include: { livraison: true, paiementDetail: true },
  });
  if (!commande) throw erreurMetier(404, 'Commande introuvable.');
  return commande;
}

/** Statut après confirmation de livraison : partielle si l'encaissé (valeur
 *  livrée) est inférieur au total — le reliquat reste visible et suivi. */
/** Statut après une livraison : LIVREE_PARTIELLE seulement quand des
 *  produits manquent (livraison partielle, signalée par le livreur).
 *  Un écart d'encaissement seul (ex. remise accordée, A11) ne fait PAS une
 *  livraison partielle : tous les produits sont livrés, la commande reste
 *  LIVREE avec le montant réellement encaissé et le motif d'écart. */
export function statutApresLivraison(partielle: boolean): 'LIVREE' | 'LIVREE_PARTIELLE' {
  return partielle ? 'LIVREE_PARTIELLE' : 'LIVREE';
}

/**
 * Assignation par l'admin (CONFIRMEE ou PREPAREE → ASSIGNEE) : le livreur
 * nommé reçoit la commande dans sa file. La fiche Livraison passe
 * A_LIVRER (réinitialisée en cas de replanification).
 */
export async function assignerCommande(
  prisma: PrismaClient,
  donnees: { commandeId: string; livreur: string; jour?: string },
) {
  const commande = await commandeCircuit(prisma, donnees.commandeId);
  verifierTransition(commande.statut, 'ASSIGNEE', donnees.commandeId);
  const livreur = donnees.livreur.trim();
  if (!livreur) throw erreurMetier(400, 'Nom du livreur requis pour assigner la commande.');
  const maj = await prisma.$transaction(async (tx) => {
    const c = await tx.commande.update({
      where: { id: commande.id },
      data: { statut: 'ASSIGNEE', livreur, motifEchec: null },
      include: { lignes: true, paiementDetail: true },
    });
    if (commande.livraison) {
      await tx.livraison.update({
        where: { id: commande.livraison.id },
        data: { statut: 'A_LIVRER', probleme: null, livreeLe: null },
      });
    } else {
      await tx.livraison.create({ data: { commandeId: commande.id, statut: 'A_LIVRER' } });
    }
    return c;
  });
  return { commande: avecPaiement(maj) };
}

/**
 * Garde-fou d'isolation des livreurs (v0.9.1, D42) : quand le nom du
 * livreur est connu des deux côtés, il doit correspondre à l'assignation
 * — un livreur ne touche jamais aux commandes d'un collègue.
 */
function verifierLivreurAssigne(
  commande: { livreur: string | null },
  nom: string | null | undefined,
  commandeId: string,
): void {
  const n = (nom ?? '').trim();
  if (n && commande.livreur && n !== commande.livreur) {
    throw erreurMetier(403, `Cette commande est assignée à ${commande.livreur}.`);
  }
}

/**
 * Acceptation par le livreur (ASSIGNEE → ACCEPTEE). Quand le nom du
 * livreur est connu des deux côtés, il doit correspondre à l'assignation.
 */
export async function accepterCommande(
  prisma: PrismaClient,
  donnees: { commandeId: string; livreur?: string | null },
) {
  const commande = await commandeCircuit(prisma, donnees.commandeId);
  verifierTransition(commande.statut, 'ACCEPTEE', donnees.commandeId);
  verifierLivreurAssigne(commande, donnees.livreur, donnees.commandeId);
  const maj = await prisma.commande.update({
    where: { id: commande.id },
    data: { statut: 'ACCEPTEE' },
    include: { lignes: true, paiementDetail: true },
  });
  return { commande: avecPaiement(maj) };
}

/**
 * Refus du livreur (ASSIGNEE → CONFIRMEE) : la commande repart chez
 * l'admin pour être réassignée ; le refus est tracé comme signalement.
 */
export async function refuserLivraison(
  prisma: PrismaClient,
  donnees: { commandeId: string; livreur?: string | null; motif: string },
) {
  const commande = await commandeCircuit(prisma, donnees.commandeId);
  verifierTransition(commande.statut, 'CONFIRMEE', donnees.commandeId);
  verifierLivreurAssigne(commande, donnees.livreur, donnees.commandeId);
  const motif = donnees.motif.trim();
  if (!motif) throw erreurMetier(400, 'Motif du refus requis.');
  const nom = (donnees.livreur ?? '').trim() || commande.livreur || 'Livreur';
  const maj = await prisma.$transaction(async (tx) => {
    const c = await tx.commande.update({
      where: { id: commande.id },
      data: { statut: 'CONFIRMEE' },
      include: { lignes: true, paiementDetail: true },
    });
    await tx.signalement.create({
      data: {
        commandeId: commande.id,
        livreur: nom,
        type: 'Refus de prise en charge',
        message: motif,
      },
    });
    return c;
  });
  return { commande: avecPaiement(maj) };
}

/**
 * Retrait des colis au stock central (ACCEPTEE → EN_ROUTE) — jambe 1 du
 * flux Uber Eats : le livreur a récupéré les colis, il roule vers la boutique.
 */
export async function retirerCommande(
  prisma: PrismaClient,
  donnees: { commandeId: string; livreur?: string | null },
) {
  const commande = await commandeCircuit(prisma, donnees.commandeId);
  verifierTransition(commande.statut, 'EN_ROUTE', donnees.commandeId);
  verifierLivreurAssigne(commande, donnees.livreur, donnees.commandeId);
  const maj = await prisma.commande.update({
    where: { id: commande.id },
    data: { statut: 'EN_ROUTE' },
    include: { lignes: true, paiementDetail: true },
  });
  return { commande: avecPaiement(maj) };
}

/**
 * Échec de livraison (ASSIGNEE / ACCEPTEE / EN_ROUTE → ECHEC_LIVRAISON) :
 * motif structuré obligatoire ; la commande repart en replanification.
 */
export async function signalerEchecLivraison(
  prisma: PrismaClient,
  donnees: { commandeId: string; livreur?: string | null; motif: string; note?: string },
) {
  const commande = await commandeCircuit(prisma, donnees.commandeId);
  verifierTransition(commande.statut, 'ECHEC_LIVRAISON', donnees.commandeId);
  verifierLivreurAssigne(commande, donnees.livreur, donnees.commandeId);
  const motif = donnees.motif.trim();
  if (!motif) throw erreurMetier(400, 'Motif de l’échec requis.');
  const nom = (donnees.livreur ?? '').trim() || commande.livreur || 'Livreur';
  const message = donnees.note?.trim() ? `${motif} — ${donnees.note!.trim()}` : motif;
  const maj = await prisma.$transaction(async (tx) => {
    const c = await tx.commande.update({
      where: { id: commande.id },
      data: { statut: 'ECHEC_LIVRAISON', motifEchec: motif },
      include: { lignes: true, paiementDetail: true },
    });
    if (commande.livraison) {
      await tx.livraison.update({
        where: { id: commande.livraison.id },
        data: { statut: 'PROBLEME', probleme: message },
      });
    } else {
      await tx.livraison.create({
        data: { commandeId: commande.id, statut: 'PROBLEME', probleme: message },
      });
    }
    await tx.signalement.create({
      data: { commandeId: commande.id, livreur: nom, type: motif, message },
    });
    return c;
  });
  return { commande: avecPaiement(maj) };
}

/** Replanification par l'admin (ECHEC_LIVRAISON → CONFIRMEE). */
export async function replanifierCommande(prisma: PrismaClient, commandeId: string) {
  const commande = await commandeCircuit(prisma, commandeId);
  verifierTransition(commande.statut, 'CONFIRMEE', commandeId);
  const maj = await prisma.$transaction(async (tx) => {
    const c = await tx.commande.update({
      where: { id: commande.id },
      data: { statut: 'CONFIRMEE', motifEchec: null },
      include: { lignes: true, paiementDetail: true },
    });
    if (commande.livraison) {
      await tx.livraison.update({
        where: { id: commande.livraison.id },
        data: { statut: 'A_LIVRER', probleme: null, livreeLe: null },
      });
    }
    return c;
  });
  return { commande: avecPaiement(maj) };
}

// --- Messagerie liée aux livraisons (D39) -----------------------------------

export const ROLES_MESSAGE = ['BOUTIQUIER', 'ADMIN', 'LIVREUR'] as const;

/**
 * Crée un message du fil d'une livraison. Idempotent : un second envoi
 * avec la même clé renvoie le message existant, sans doublon.
 */
export async function creerMessageLivraison(
  prisma: PrismaClient,
  donnees: {
    commandeId: string;
    auteurRole: string;
    auteurNom: string;
    texte: string;
    idempotenceKey?: string;
  },
) {
  const texte = donnees.texte.trim();
  if (!texte) throw erreurMetier(400, 'Message vide.');
  if (texte.length > 500) throw erreurMetier(400, 'Message trop long (500 caractères maximum).');
  if (!ROLES_MESSAGE.includes(donnees.auteurRole as (typeof ROLES_MESSAGE)[number])) {
    throw erreurMetier(403, 'Rôle non autorisé à écrire dans ce fil.');
  }
  const nom = donnees.auteurNom.trim();
  if (!nom) throw erreurMetier(400, 'Nom de l’auteur requis.');
  if (donnees.idempotenceKey) {
    const existant = await prisma.messageLivraison.findUnique({
      where: { idempotenceKey: donnees.idempotenceKey },
    });
    if (existant) return { message: existant, dejaExistant: true };
  }
  const commande = await prisma.commande.findUnique({ where: { id: donnees.commandeId } });
  if (!commande) throw erreurMetier(404, 'Commande introuvable.');
  const message = await prisma.messageLivraison.create({
    data: {
      commandeId: donnees.commandeId,
      auteurRole: donnees.auteurRole,
      auteurNom: nom,
      texte,
      idempotenceKey: donnees.idempotenceKey ?? null,
    },
  });
  return { message, dejaExistant: false };
}

/**
 * Fil de discussion d'une livraison, filtré par rôle : le boutiquier ne
 * lit que les fils de ses propres commandes ; le livreur et l'admin lisent
 * les fils des commandes qu'ils voient.
 */
export async function listerMessages(
  prisma: PrismaClient,
  donnees: { commandeId: string; role: string; boutiqueId?: string | null; livreurNom?: string | null },
) {
  const commande = await prisma.commande.findUnique({ where: { id: donnees.commandeId } });
  if (!commande) throw erreurMetier(404, 'Commande introuvable.');
  if (donnees.role === 'BOUTIQUIER' && donnees.boutiqueId !== commande.boutiqueId) {
    throw erreurMetier(403, 'Ce fil appartient à une autre boutique.');
  }
  // v0.9.1 (D42) : un livreur ne lit que les fils de SES commandes.
  if (donnees.role === 'LIVREUR') {
    const nom = (donnees.livreurNom ?? '').trim();
    if (!nom || commande.livreur !== nom) {
      throw erreurMetier(403, 'Ce fil appartient à un autre livreur.');
    }
  }
  return prisma.messageLivraison.findMany({
    where: { commandeId: donnees.commandeId },
    orderBy: { creeLe: 'asc' },
  });
}
