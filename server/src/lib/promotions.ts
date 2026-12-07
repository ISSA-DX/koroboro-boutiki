// ---------------------------------------------------------------------------
// Promotions — Koroboro Boutiki (v0.9.0)
// ---------------------------------------------------------------------------
// Une promotion : un produit, une remise en % (1–90) ou en montant fixe,
// une période de validité. Le serveur recalcule la remise à la création
// de la commande (source de vérité) ; le mobile n'affiche qu'un aperçu.
// Une promotion expirée ou désactivée entre l'affichage et l'envoi ne
// s'applique pas. Fonctions pures (testables sans base) + chargement.
// ---------------------------------------------------------------------------

import type { PrismaClient } from '@prisma/client';

export type TypePromotionServeur = 'POURCENTAGE' | 'MONTANT_FIXE';

export interface PromotionActive {
  id: string;
  produitId: string;
  type: TypePromotionServeur;
  valeur: number;
  debut: Date;
  fin: Date;
  actif: boolean;
}

/** Remise en FCFA d'une promotion sur un prix unitaire. */
export function remisePromotionServeur(prix: number, promo: PromotionActive): number {
  if (promo.type === 'POURCENTAGE') return Math.round((prix * promo.valeur) / 100);
  // Montant fixe : jamais plus que le prix moins 1 FCFA (le produit ne
  // devient jamais gratuit).
  return Math.min(promo.valeur, Math.max(0, prix - 1));
}

/** Promotion applicable à un produit à une date : active, en période,
 *  et — s'il y en a plusieurs — celle qui remet le plus. */
export function promotionApplicableServeur(
  promotions: PromotionActive[],
  produitId: string,
  prix: number,
  date = new Date(),
): PromotionActive | null {
  const actives = promotions.filter(
    (p) => p.actif && p.produitId === produitId && p.debut <= date && date <= p.fin,
  );
  if (actives.length === 0) return null;
  let meilleure = actives[0];
  let meilleureRemise = remisePromotionServeur(prix, meilleure);
  for (const p of actives.slice(1)) {
    const r = remisePromotionServeur(prix, p);
    if (r > meilleureRemise) {
      meilleure = p;
      meilleureRemise = r;
    }
  }
  return meilleure;
}

export interface LigneAvecPrix {
  produitId: string;
  quantite: number;
  prix: number;
}

export interface LigneRemisee extends LigneAvecPrix {
  prixAvantPromotion?: number;
  promotionId?: string;
}

export interface TotalRemise {
  lignes: LigneRemisee[];
  sousTotal: number;
  remise: number;
  total: number;
  promotionsAppliquees: { promotionId: string; produitId: string; remise: number }[];
}

/** Applique les promotions à des lignes (prix unitaires bruts) : prix
 *  remisés ligne par ligne, sous-total, remise totale, total à payer. */
export function appliquerPromotionsServeur(
  lignes: LigneAvecPrix[],
  promotions: PromotionActive[],
  date = new Date(),
): TotalRemise {
  let sousTotal = 0;
  let total = 0;
  let remise = 0;
  const promotionsAppliquees: TotalRemise['promotionsAppliquees'] = [];
  const lignesRemisees: LigneRemisee[] = lignes.map((l) => {
    const promo = promotionApplicableServeur(promotions, l.produitId, l.prix, date);
    const remiseUnitaire = promo ? remisePromotionServeur(l.prix, promo) : 0;
    const prixFinal = Math.max(0, l.prix - remiseUnitaire);
    const remiseLigne = remiseUnitaire * l.quantite;
    sousTotal += l.prix * l.quantite;
    total += prixFinal * l.quantite;
    remise += remiseLigne;
    if (promo && remiseLigne > 0) {
      promotionsAppliquees.push({ promotionId: promo.id, produitId: l.produitId, remise: remiseLigne });
    }
    return {
      ...l,
      prix: prixFinal,
      ...(promo ? { prixAvantPromotion: l.prix, promotionId: promo.id } : {}),
    };
  });
  return { lignes: lignesRemisees, sousTotal, remise, total, promotionsAppliquees };
}

/** Validation d'une promotion à créer : renvoie le message d'erreur, ou
 *  undefined si tout va bien. Le prix de vente sert à borner le montant
 *  fixe (toujours inférieur au prix). */
export function validerPromotionServeur(
  saisie: { produitId?: unknown; type?: unknown; valeur?: unknown; debut?: unknown; fin?: unknown },
  prixVente: number,
): string | undefined {
  const produitId = typeof saisie.produitId === 'string' ? saisie.produitId.trim() : '';
  if (!produitId) return 'Produit requis pour la promotion.';
  if (saisie.type !== 'POURCENTAGE' && saisie.type !== 'MONTANT_FIXE') {
    return 'Type de promotion invalide (POURCENTAGE ou MONTANT_FIXE).';
  }
  const valeur = typeof saisie.valeur === 'number' ? saisie.valeur : NaN;
  if (saisie.type === 'POURCENTAGE') {
    if (!Number.isInteger(valeur) || valeur < 1 || valeur > 90) {
      return 'La remise en % doit être un nombre entier entre 1 et 90.';
    }
  } else if (!Number.isInteger(valeur) || valeur < 100 || valeur >= prixVente) {
    return `La remise fixe doit être d'au moins 100 FCFA et inférieure au prix (${prixVente} FCFA).`;
  }
  const debut = typeof saisie.debut === 'string' ? saisie.debut : '';
  const fin = typeof saisie.fin === 'string' ? saisie.fin : '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(debut) || !/^\d{4}-\d{2}-\d{2}$/.test(fin)) {
    return 'Choisissez une date de début et une date de fin (AAAA-MM-JJ).';
  }
  if (fin < debut) return 'La date de fin doit être après la date de début.';
  return undefined;
}

/** Charge les promotions (toutes — le filtre par date se fait en mémoire,
 *  à l'échelle du pilote). */
export async function chargerPromotions(prisma: PrismaClient): Promise<PromotionActive[]> {
  const toutes = await prisma.promotion.findMany({ orderBy: { creeLe: 'desc' } });
  return toutes.map((p) => ({
    id: p.id,
    produitId: p.produitId,
    type: p.type as TypePromotionServeur,
    valeur: p.valeur,
    debut: p.debut,
    fin: p.fin,
    actif: p.actif,
  }));
}
