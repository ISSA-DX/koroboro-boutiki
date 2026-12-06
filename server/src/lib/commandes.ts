// ---------------------------------------------------------------------------
// Logique métier partagée — commandes, réceptions, encaissements
// (utilisée par les endpoints REST et par le répartiteur de synchro)
// ---------------------------------------------------------------------------

import { produitVisible } from './catalogue.js';
import type { PrismaClient } from '@prisma/client';
import { adaptateurPour, estPaye, libelleStatutPaiement } from './payments.js';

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
  paiement: 'ESPECES' | 'ORANGE_MONEY' | 'MOOV_MONEY' | 'WAVE';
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
  if (!donnees.boutiqueId || !Array.isArray(donnees.lignes) || donnees.lignes.length === 0) {
    throw erreurMetier(400, 'Boutique et au moins une ligne requises.');
  }
  // Idempotence : commande déjà créée avec cet id ou cette clé.
  if (donnees.id) {
    const existante = await prisma.commande.findUnique({
      where: { id: donnees.id },
      include: { lignes: true, paiementDetail: true },
    });
    if (existante) return { commande: existante, dejaExistante: true };
  }
  if (donnees.idempotenceKey) {
    const existante = await prisma.commande.findFirst({
      where: { idempotenceKey: donnees.idempotenceKey },
      include: { lignes: true, paiementDetail: true },
    });
    if (existante) return { commande: existante, dejaExistante: true };
  }

  const boutique = await prisma.boutique.findUnique({ where: { id: donnees.boutiqueId } });
  if (!boutique) throw erreurMetier(404, 'Boutique introuvable.');

  const liste = await prisma.listePrix.findFirst({ orderBy: { valideDu: 'desc' } });
  if (!liste) throw erreurMetier(409, 'Aucune liste de prix publiée.');

  let total = 0;
  const lignesCreees: { produitId: string; quantite: number; prix: number }[] = [];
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
    if (!Number.isInteger(l.quantite) || l.quantite <= 0) {
      throw erreurMetier(400, 'Quantité invalide.');
    }
    total += p.prixVente * l.quantite;
    lignesCreees.push({ produitId: l.produitId, quantite: l.quantite, prix: p.prixVente });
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
export function avecPaiement<T extends { total: number; paiementDetail?: { statut: string; simulation: boolean; moyen: string; reference: string | null } | null }>(
  commande: T,
) {
  const p = commande.paiementDetail ?? null;
  return {
    ...commande,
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
  if (commande.statut === 'LIVREE') {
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
    await tx.commande.update({ where: { id: commandeId }, data: { statut: 'LIVREE' } });
    if (commande.livraison) {
      await tx.livraison.update({
        where: { id: commande.livraison.id },
        data: { statut: 'LIVREE', livreeLe: new Date() },
      });
    }
  });

  const maj = await prisma.commande.findUnique({
    where: { id: commandeId },
    include: { lignes: true, livraison: true, paiementDetail: true },
  });
  return { commande: maj ? avecPaiement(maj) : null, lignesManquantes: manquants };
}
