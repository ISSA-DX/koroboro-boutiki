// ---------------------------------------------------------------------------
// Remise sur la fiche produit (v0.9.1, D44)
// ---------------------------------------------------------------------------
// L'admin définit la remise directement sur le produit — à la création
// comme à l'édition — au lieu de passer par la section « Promotions ».
// C'est le MÊME moteur qu'en 0.9.0 : même modèle Promotion, mêmes règles
// (la plus grosse remise gagne, un produit ne devient jamais gratuit),
// mêmes bornes de validation. La promotion créée ici apparaît dans la
// section « Promotions » de l'admin, et inversement.
// La promotion voyage vers le serveur dans la charge des actions de
// synchro 'produit' / 'produit_modif' (création atomique avec le produit,
// sans course) — voir server/src/lib/sync.ts.
// ---------------------------------------------------------------------------

import {
  jourISO,
  libellePromotion,
  prixAvecPromotion,
  promotionApplicable,
  validerPromotion,
  type Promotion,
  type TypePromotion,
} from '../data/seed';
import { formaterDate } from './format';

/** Saisie de remise d'une fiche produit (création ou édition). */
export interface SaisieRemise {
  mode: 'aucune' | 'pourcentage' | 'montant_fixe';
  /** Valeur saisie (% ou FCFA), en texte comme dans les formulaires. */
  valeur: string;
  /** Période de validité, « AAAA-MM-JJ ». */
  debut: string;
  fin: string;
}

/** Dates par défaut d'une remise : aujourd'hui → dans 30 jours. Les
 *  dates sont facultatives sur la fiche : si l'admin ne les touche pas,
 *  la remise vaut 30 jours. */
export function datesRemiseParDefaut(): { debut: string; fin: string } {
  const debut = jourISO();
  const finDate = new Date();
  finDate.setDate(finDate.getDate() + 30);
  return { debut, fin: jourISO(finDate) };
}

/** Saisie initiale d'une fiche : sans remise, dates par défaut. */
export function saisieRemiseVide(): SaisieRemise {
  const { debut, fin } = datesRemiseParDefaut();
  return { mode: 'aucune', valeur: '10', debut, fin };
}

/** Saisie initiale à partir d'une remise en vigueur (édition) : la
 *  remise existante est pré-remplie ; sans remise, saisie vide. */
export function saisieDepuisPromotion(promo: Promotion | null): SaisieRemise {
  const base = saisieRemiseVide();
  if (!promo) return base;
  return { mode: promo.type, valeur: String(promo.valeur), debut: promo.debut, fin: promo.fin };
}

/** Remise en vigueur d'un produit (la plus grosse des actives), ou null. */
export function remiseEnVigueur(
  promotions: Promotion[],
  produitId: string,
  prixVente: number,
  date = jourISO(),
): Promotion | null {
  return promotionApplicable(promotions, produitId, prixVente, date);
}

/** Construit la Promotion locale d'une saisie (ou null si « Sans remise »).
 *  Renvoie l'erreur de validation (bornes : % 1–99, fixe 1 FCFA au moins
 *  et inférieur au prix) au lieu de créer une promotion invalide. */
export function promotionDepuisSaisie(
  saisie: SaisieRemise,
  produitId: string,
  prixVente: number,
): { promotion: Promotion | null } | { erreur: string } {
  if (saisie.mode === 'aucune') return { promotion: null };
  const valeur = parseInt(saisie.valeur, 10);
  const erreur = validerPromotion(
    { produitId, type: saisie.mode, valeur, debut: saisie.debut, fin: saisie.fin },
    prixVente,
  );
  if (erreur) return { erreur };
  return {
    promotion: {
      id: 'PR-' + Date.now().toString(36).toUpperCase(),
      produitId,
      type: saisie.mode as TypePromotion,
      valeur,
      debut: saisie.debut,
      fin: saisie.fin,
      actif: true,
      creeLe: formaterDate(new Date()),
      creePar: 'Admin central',
    },
  };
}

/** La saisie diffère-t-elle de la remise en vigueur ? (édition : rien
 *  à synchroniser si l'admin n'a rien changé.) */
export function saisieRemiseModifiee(saisie: SaisieRemise, actuelle: Promotion | null): boolean {
  if (saisie.mode === 'aucune') return actuelle !== null;
  if (!actuelle) return true;
  return (
    actuelle.type !== saisie.mode ||
    actuelle.valeur !== parseInt(saisie.valeur, 10) ||
    actuelle.debut !== saisie.debut ||
    actuelle.fin !== saisie.fin
  );
}

/** Charge de synchro d'une promotion créée sur une fiche produit
 *  (actions 'produit' / 'produit_modif', docs/SYNC.md). */
export function chargePromotion(promo: Promotion): {
  id: string;
  type: TypePromotion;
  valeur: number;
  debut: string;
  fin: string;
} {
  return { id: promo.id, type: promo.type, valeur: promo.valeur, debut: promo.debut, fin: promo.fin };
}

/** Changement de remise joint à une action 'produit_modif' : création
 *  (avec désactivation de l'ancienne, le cas échéant) ou suppression. */
export type ActionPromotionFiche =
  | { mode: 'creer'; promotion: ReturnType<typeof chargePromotion>; desactiverId?: string }
  | { mode: 'desactiver'; promotionId: string };

/** Aperçu « prix barré → prix remisé » d'une saisie sur un prix de vente
 *  (null si la saisie est invalide ou sans remise). */
export function apercuRemise(
  saisie: SaisieRemise,
  produitId: string,
  prixVente: number,
): { prixFinal: number; remise: number; libelle: string } | null {
  if (saisie.mode === 'aucune' || !Number.isFinite(prixVente) || prixVente <= 0) return null;
  const construit = promotionDepuisSaisie(saisie, produitId, prixVente);
  if ('erreur' in construit || !construit.promotion) return null;
  const { prixFinal, remise } = prixAvecPromotion(prixVente, construit.promotion);
  return { prixFinal, remise, libelle: libellePromotion(construit.promotion) };
}
