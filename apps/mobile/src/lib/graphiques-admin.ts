// ---------------------------------------------------------------------------
// Graphiques admin « Ventes & stock » (0.5.0, D31) — helpers purs
// ---------------------------------------------------------------------------
// Fonctions pures, testables sans React : elles ne font qu'agréger les
// données EXEMPLE déjà calculées par data/admin.ts (performanceBoutique,
// inventaireBoutique, ventes14jPour). Aucune donnée nouvelle, aucun chiffre
// inventé. Vues : A « Par boutique », E « Par produit », D « Stock par
// boutique » (vue par défaut).
// ---------------------------------------------------------------------------

import type { Boutique, Produit } from '../data/seed';
import type { ContextePerformance, LigneInventaire } from '../data/admin';
import { inventaireBoutique, performanceBoutique, ventes14jPour } from '../data/admin';
import { estVisible } from './catalogue';

// --- Vue A : ventes 14 jours par boutique -----------------------------------

export interface LigneVentesBoutique {
  boutiqueId: string;
  nom: string;
  /** Valeur estimée des ventes détail 14 jours (FCFA, EXEMPLE). */
  valeurFcfa: number;
  /** Unités vendues au détail sur 14 jours (EXEMPLE). */
  unites: number;
}

export interface VentesParBoutique {
  /** Lignes triées par valeur décroissante (plus grosses ventes en haut). */
  lignes: LigneVentesBoutique[];
  totalUnites: number;
  totalValeurFcfa: number;
}

/** Ventes détail 14 jours par boutique, triées, avec le total réseau. */
export function ventesParBoutique(
  boutiques: Boutique[],
  ctx: ContextePerformance,
): VentesParBoutique {
  const lignes = boutiques.map((b) => {
    const perf = performanceBoutique(b.id, ctx);
    return { boutiqueId: b.id, nom: b.nom, valeurFcfa: perf.ventes14jValeurFcfa, unites: perf.ventes14jUnites };
  });
  lignes.sort((a, b) => b.valeurFcfa - a.valeurFcfa);
  return {
    lignes,
    totalUnites: lignes.reduce((s, l) => s + l.unites, 0),
    totalValeurFcfa: lignes.reduce((s, l) => s + l.valeurFcfa, 0),
  };
}

// --- Vue E : ventes 14 jours par produit (réseau) ---------------------------

export interface LigneVentesProduit {
  produit: Produit;
  /** Unités vendues au détail sur 14 jours, tout le réseau (EXEMPLE). */
  unites: number;
  /** Valeur estimée (FCFA, EXEMPLE). */
  valeurFcfa: number;
  /** Détail par boutique (unités), trié par unités décroissantes. */
  parBoutique: { boutiqueId: string; nom: string; unites: number }[];
}

export interface VentesParProduit {
  /** Lignes triées par unités décroissantes (meilleures ventes en haut). */
  lignes: LigneVentesProduit[];
  totalUnites: number;
}

/** Ventes détail 14 jours par produit, avec le détail par boutique. */
export function ventesParProduit(
  produits: Produit[],
  boutiques: Boutique[],
): VentesParProduit {
  const lignes = produits.map((p) => {
    const parBoutique = boutiques
      .filter((b) => estVisible(p, b.id))
      .map((b) => ({ boutiqueId: b.id, nom: b.nom, unites: ventes14jPour(b.id, p) }));
    parBoutique.sort((a, b) => b.unites - a.unites);
    const unites = parBoutique.reduce((s, l) => s + l.unites, 0);
    return { produit: p, unites, valeurFcfa: unites * p.prixVente, parBoutique };
  });
  lignes.sort((a, b) => b.unites - a.unites);
  return { lignes, totalUnites: lignes.reduce((s, l) => s + l.unites, 0) };
}

// --- Vue D : stock par boutique (petits multiples) ---------------------------

/** Jours de stock restants d'une ligne, triés : les plus urgents d'abord
 *  (0 jour = rupture ou « Nouveau », Infinity = pas de vente = en dernier). */
export function trierLignesStock(lignes: LigneInventaire[]): LigneInventaire[] {
  return [...lignes].sort((a, b) => {
    const ja = Number.isFinite(a.joursRestants) ? a.joursRestants : Infinity;
    const jb = Number.isFinite(b.joursRestants) ? b.joursRestants : Infinity;
    return ja - jb;
  });
}

/** Lignes de stock d'une boutique, triées par urgence (jours restants).
 *  Reprend inventaireBoutique : mêmes chiffres que « Mon inventaire » du
 *  boutiquier et que « Stock en temps réel » de l'admin. */
export function stockParBoutique(
  boutiqueId: string,
  stocks: Record<string, number> | null | undefined,
): LigneInventaire[] {
  return trierLignesStock(inventaireBoutique(boutiqueId, stocks).lignes);
}

/** Échelle des barres de jours de stock (vue D) : 0–14 jours → 0–100 %.
 *  Au-delà de 14 jours (ou sans vente) : barre pleine. */
export function joursStockEchelle(jours: number): number {
  if (!Number.isFinite(jours)) return 100;
  return Math.max(0, Math.min(100, (jours / 14) * 100));
}
