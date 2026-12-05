// ---------------------------------------------------------------------------
// Stock dérivé des mouvements — Koroboro Boutiki (v0.4.0)
// ---------------------------------------------------------------------------
// Le stock n'est JAMAIS stocké : il se dérive du journal MouvementStock
// (les mouvements sont un journal — jamais écrasés, docs/SYNC.md §5).
// Convention reprise du mobile (apps/mobile/src/lib/store.ts,
// `enregistrerMouvement` et `typeMouvementVersServeur`) :
//   - RECEPTION, ACHAT_AILLEURS : entrée (+quantite) ;
//   - VENTE, PERIME, CASSE : sortie (−quantite) ;
//   - COMPTAGE : « mise à jour » — le mouvement porte la quantité
//     COMPTÉE (pas l'écart) et le stock du produit est REMPLACÉ par
//     cette quantité à ce moment du journal ; le motif précise
//     « comptage : attendu X, compté Y » (voir l'action `stock_count`
//     dans server/src/lib/sync.ts).
// Les mouvements sont traités dans l'ordre chronologique (creeLe puis
// id) : un COMPTAGE plus récent écrase donc les mouvements antérieurs.
// ---------------------------------------------------------------------------

import type { TypeMouvementStock } from '@prisma/client';

export interface MouvementPourStock {
  produitId: string;
  type: TypeMouvementStock;
  quantite: number;
  creeLe: Date;
  /** Départage les mouvements créés la même milliseconde (cuid croissant). */
  id?: string;
}

/** Stock par produit, dérivé d'un journal de mouvements. */
export function calculerStocks(mouvements: MouvementPourStock[]): Map<string, number> {
  const stocks = new Map<string, number>();
  const tries = [...mouvements].sort((a, b) => {
    const d = a.creeLe.getTime() - b.creeLe.getTime();
    if (d !== 0) return d;
    return (a.id ?? '').localeCompare(b.id ?? '');
  });
  for (const m of tries) {
    const actuel = stocks.get(m.produitId) ?? 0;
    switch (m.type) {
      case 'RECEPTION':
      case 'ACHAT_AILLEURS':
        stocks.set(m.produitId, actuel + m.quantite);
        break;
      case 'VENTE':
      case 'PERIME':
      case 'CASSE':
        stocks.set(m.produitId, actuel - m.quantite);
        break;
      case 'COMPTAGE':
        // « Mise à jour » : la quantité comptée REMPLACE le stock.
        stocks.set(m.produitId, m.quantite);
        break;
    }
  }
  return stocks;
}

/** Stock d'un seul produit, dérivé d'un journal de mouvements. */
export function calculerStock(mouvements: MouvementPourStock[], produitId: string): number {
  return calculerStocks(mouvements).get(produitId) ?? 0;
}

/** Jour courant au format « YYYY-MM-DD » (UTC, comme partout côté serveur). */
export function jourCourant(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}
