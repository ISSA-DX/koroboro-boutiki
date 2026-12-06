// ---------------------------------------------------------------------------
// Inventaire boutiquier — Koroboro Boutiki (v0.4.0)
// ---------------------------------------------------------------------------
// L'inventaire d'une boutique se calcule depuis le journal MouvementStock
// (source unique, voir server/src/lib/stock.ts) et les VenteJour du jour.
// Valeurs EXEMPLE (DECISIONS.md D2, à confirmer par Issa) :
//   - couverture de stock cible : 7 jours ;
//   - fenêtre de consommation moyenne : 14 jours ;
//   - seuils d'alerte : 3 jours (ambre), 1 jour (rouge).
// ---------------------------------------------------------------------------

import { produitVisible } from './catalogue.js';
import type { PrismaClient } from '@prisma/client';
import { calculerStocks, jourCourant } from './stock.js';

/** Couverture de stock cible, en jours (EXEMPLE — DECISIONS.md D2). */
export const COUVERTURE_CIBLE_JOURS = 7;
/** Fenêtre de consommation moyenne, en jours (EXEMPLE — DECISIONS.md D2). */
export const FENETRE_CONSO_JOURS = 14;
/** Seuil d'alerte ambre, en jours de stock restants (EXEMPLE — D2). */
export const SEUIL_AMBRE_JOURS = 3;
/** Seuil d'alerte rouge, en jours de stock restants (EXEMPLE — D2). */
export const SEUIL_ROUGE_JOURS = 1;

export type AlerteStock = 'vert' | 'ambre' | 'rouge' | 'rupture';

export interface LigneInventaire {
  produitId: string;
  nom: string;
  image: string | null;
  quantite: number;
  /** Jours de stock restants (null : pas de consommation sur 14 jours). */
  joursRestants: number | null;
  /** Quantité à commander pour atteindre la couverture cible (EXEMPLE 7 j). */
  quantiteSuggeree: number;
  alerte: AlerteStock;
}

export interface InventaireBoutique {
  boutiqueId: string;
  jour: string;
  stock: LigneInventaire[];
  ventesJour: { produitId: string; nom: string; quantite: number }[];
  totalVentesJour: number;
  mouvements: {
    id: string;
    produitId: string;
    produitNom: string;
    type: string;
    quantite: number;
    motif: string | null;
    creeLe: Date;
  }[];
}

export function alertePour(quantite: number, joursRestants: number | null): AlerteStock {
  if (quantite === 0) return 'rupture';
  if (joursRestants !== null && joursRestants <= SEUIL_ROUGE_JOURS) return 'rouge';
  if (joursRestants !== null && joursRestants <= SEUIL_AMBRE_JOURS) return 'ambre';
  return 'vert';
}

/**
 * Inventaire complet d'une boutique : stock par produit (dérivé des
 * mouvements), jours restants et quantité suggérée depuis la
 * consommation moyenne des 14 derniers jours, ventes du jour et
 * 20 derniers mouvements.
 */
export async function calculerInventaireBoutique(
  prisma: PrismaClient,
  boutiqueId: string,
): Promise<InventaireBoutique> {
  const jour = jourCourant();
  // v0.5.0 : seulement les produits ouverts à cette boutique.
  const produits = (await prisma.produit.findMany({ where: { actif: true }, orderBy: { nom: 'asc' } })).filter((p) =>
    produitVisible(p, 'BOUTIQUIER', boutiqueId),
  );
  const mouvements = await prisma.mouvementStock.findMany({
    where: { boutiqueId },
    orderBy: [{ creeLe: 'asc' }, { id: 'asc' }],
  });
  const stocks = calculerStocks(mouvements);

  // Consommation moyenne : VENTE du journal sur les 14 derniers jours.
  const debutFenetre = new Date(Date.now() - FENETRE_CONSO_JOURS * 24 * 3600 * 1000);
  const ventes14j = new Map<string, number>();
  for (const m of mouvements) {
    if (m.type === 'VENTE' && m.creeLe >= debutFenetre) {
      ventes14j.set(m.produitId, (ventes14j.get(m.produitId) ?? 0) + m.quantite);
    }
  }

  const stock: LigneInventaire[] = produits.map((p) => {
    const quantite = Math.max(0, stocks.get(p.id) ?? 0);
    const consoMoyenne = (ventes14j.get(p.id) ?? 0) / FENETRE_CONSO_JOURS;
    const joursRestants = consoMoyenne > 0 ? Math.round((quantite / consoMoyenne) * 10) / 10 : null;
    const quantiteSuggeree = Math.max(0, Math.ceil(consoMoyenne * COUVERTURE_CIBLE_JOURS - quantite));
    return {
      produitId: p.id,
      nom: p.nom,
      image: p.image,
      quantite,
      joursRestants,
      quantiteSuggeree,
      alerte: alertePour(quantite, joursRestants),
    };
  });

  const ventesJourBrutes = await prisma.venteJour.findMany({ where: { boutiqueId, jour } });
  const nomProduit = new Map(produits.map((p) => [p.id, p.nom]));
  const parProduit = new Map<string, number>();
  for (const v of ventesJourBrutes) {
    parProduit.set(v.produitId, (parProduit.get(v.produitId) ?? 0) + v.quantite);
  }
  const ventesJour = [...parProduit.entries()]
    .map(([produitId, quantite]) => ({ produitId, nom: nomProduit.get(produitId) ?? produitId, quantite }))
    .sort((a, b) => a.nom.localeCompare(b.nom));
  const totalVentesJour = ventesJour.reduce((s, v) => s + v.quantite, 0);

  const derniers = await prisma.mouvementStock.findMany({
    where: { boutiqueId },
    include: { produit: true },
    orderBy: { creeLe: 'desc' },
    take: 20,
  });
  const mouvementsRecents = derniers.map((m) => ({
    id: m.id,
    produitId: m.produitId,
    produitNom: m.produit.nom,
    type: m.type,
    quantite: m.quantite,
    motif: m.motif,
    creeLe: m.creeLe,
  }));

  return { boutiqueId, jour, stock, ventesJour, totalVentesJour, mouvements: mouvementsRecents };
}
