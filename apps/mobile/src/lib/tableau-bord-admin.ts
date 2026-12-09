// ---------------------------------------------------------------------------
// Tableau de bord réseau admin (0.8.0, D34) — helpers purs
// ---------------------------------------------------------------------------
// Fonctions pures, testables sans React : elles ne font qu'agréger les
// données EXEMPLE déjà calculées par data/admin.ts (performanceBoutique,
// ventes14jPour, creditTotalBoutique) et les commandes fusionnées.
// Aucune donnée nouvelle, aucun chiffre inventé : les filtres par quartier
// ne font que découper les mêmes données, et les totaux réseau sont la
// somme des valeurs par boutique.
// Vues : donut « Ventes par type de produit », barres « Commandes par
// statut », classement « Top boutiques », cartes de pilotage (tournée du
// jour, crédit clients).
// ---------------------------------------------------------------------------

import type { Boutique, Commande, StatutCommande } from '../data/seed';
import { PRODUITS } from '../data/seed';
import type { Tournee } from '../data/seed';
import {
  creditTotalBoutique,
  performanceBoutique,
  ventes14jPour,
} from '../data/admin';
import type { ContextePerformance } from '../data/admin';
import { estVisible } from './catalogue';

// --- Donut : ventes 14 jours par type de produit ---------------------------

export interface LigneVentesCategorie {
  categorie: string;
  /** Unités vendues au détail sur 14 jours, boutiques filtrées (EXEMPLE). */
  unites: number;
  /** Valeur estimée (FCFA, EXEMPLE). */
  valeurFcfa: number;
}

export interface VentesParCategorie {
  /** Lignes triées par valeur décroissante (plus grosses ventes en haut). */
  lignes: LigneVentesCategorie[];
  totalUnites: number;
  totalValeurFcfa: number;
}

/** Couleurs du donut par type de produit (langage D30 étendu).
 *  0.9.4 : 7 teintes distinctes — plus deux oranges côte à côte, et le
 *  rouge est réservé aux alertes (Conserves n'est plus rouge). */
export const COULEURS_CATEGORIES: Record<string, string> = {
  'Céréales': '#14532d',
  'Huiles': '#b45309',
  'Sucre': '#2563eb',
  'Laitiers': '#7c3aed',
  'Conserves': '#0e7490',
  'Boissons': '#db2777',
  'Hygiène': '#059669',
};

export function couleurCategorie(categorie: string): string {
  return COULEURS_CATEGORIES[categorie] ?? '#525252';
}

/** Ventes détail 14 jours par type de produit, pour les boutiques données
 *  (tout le réseau par défaut, ou un quartier filtré). */
export function ventesParCategorie(
  boutiques: Boutique[],
  _ctx: ContextePerformance,
): VentesParCategorie {
  const parCategorie = new Map<string, { unites: number; valeurFcfa: number }>();
  for (const p of PRODUITS) {
    if (!boutiques.some((b) => estVisible(p, b.id))) continue;
    let unites = 0;
    for (const b of boutiques) {
      if (!estVisible(p, b.id)) continue;
      unites += ventes14jPour(b.id, p);
    }
    if (unites === 0) continue;
    const entree = parCategorie.get(p.categorie) ?? { unites: 0, valeurFcfa: 0 };
    entree.unites += unites;
    entree.valeurFcfa += unites * p.prixVente;
    parCategorie.set(p.categorie, entree);
  }
  const lignes: LigneVentesCategorie[] = [...parCategorie.entries()]
    .map(([categorie, v]) => ({ categorie, unites: v.unites, valeurFcfa: v.valeurFcfa }))
    .sort((a, b) => b.valeurFcfa - a.valeurFcfa);
  return {
    lignes,
    totalUnites: lignes.reduce((s, l) => s + l.unites, 0),
    totalValeurFcfa: lignes.reduce((s, l) => s + l.valeurFcfa, 0),
  };
}

// --- Barres : commandes par statut ------------------------------------------

export const ORDRE_STATUTS: StatutCommande[] = [
  'en_attente',
  'confirmee',
  'preparee',
  'assignee',
  'acceptee',
  'en_route',
  'livree',
  'livree_partielle',
  'echec_livraison',
  'receptionnee',
  'refusee',
];

/** Couleurs des segments par statut (langage D30 étendu, v0.9.0 : statuts du circuit).
 *  0.9.4 : 11 teintes distinctes — chaque statut a sa couleur dans la
 *  barre empilée et sa légende (confirmée ≠ assignée, préparée ≠
 *  acceptée ; refusée ≠ échec de livraison). */
export const COULEURS_STATUTS: Record<StatutCommande, string> = {
  en_attente: '#b45309',
  confirmee: '#2563eb',
  preparee: '#0f766e',
  assignee: '#6d28d9',
  acceptee: '#be185d',
  en_route: '#ea580c',
  livree: '#15803d',
  livree_partielle: '#a16207',
  echec_livraison: '#b91c1c',
  receptionnee: '#4d7c0f',
  refusee: '#44403c',
};

export interface CommandesParStatut {
  /** Nombre de commandes par statut, dans l'ordre du parcours. */
  parStatut: { statut: StatutCommande; nombre: number }[];
  total: number;
}

/** Nombre de commandes par statut (commandes fusionnées, éventuellement
 *  filtrées par quartier). */
export function commandesParStatut(commandes: Commande[]): CommandesParStatut {
  const comptes = new Map<StatutCommande, number>();
  for (const c of commandes) comptes.set(c.statut, (comptes.get(c.statut) ?? 0) + 1);
  return {
    parStatut: ORDRE_STATUTS.map((statut) => ({ statut, nombre: comptes.get(statut) ?? 0 })),
    total: commandes.length,
  };
}

// --- Classement : top boutiques (ventes 14 jours) ---------------------------

export interface LigneClassementBoutique {
  rang: number;
  boutiqueId: string;
  nom: string;
  quartier: string;
  valeurFcfa: number;
  unites: number;
}

/** Boutiques classées par ventes détail 14 jours (valeur FCFA décroissante).
 *  Le total réseau reste la somme des lignes, jamais un chiffre seul. */
export function classementBoutiques(
  boutiques: Boutique[],
  ctx: ContextePerformance,
): LigneClassementBoutique[] {
  const lignes = boutiques.map((b) => {
    const perf = performanceBoutique(b.id, ctx);
    return {
      boutiqueId: b.id,
      nom: b.nom,
      quartier: b.quartier,
      valeurFcfa: perf.ventes14jValeurFcfa,
      unites: perf.ventes14jUnites,
    };
  });
  lignes.sort((a, b) => b.valeurFcfa - a.valeurFcfa);
  return lignes.map((l, i) => ({ rang: i + 1, ...l }));
}

// --- Carte de pilotage : tournée du jour ------------------------------------

export interface ResumeTournee {
  id: string;
  jour: string;
  arretsTotal: number;
  arretsLivres: number;
  /** Montant total des arrêts (FCFA, EXEMPLE). */
  montantTotal: number;
  /** Montant des arrêts livrés ou réceptionnés (FCFA, EXEMPLE). */
  montantLivre: number;
}

/** Avancement de la tournée du jour, depuis les statuts des commandes. */
export function resumeTournee(
  tournee: Tournee,
  commandes: Commande[],
): ResumeTournee {
  let arretsLivres = 0;
  let montantLivre = 0;
  let montantTotal = 0;
  for (const arret of tournee.arrets) {
    montantTotal += arret.montant;
    const commande = commandes.find((c) => c.id === arret.commandeId);
    if (commande && (commande.statut === 'livree' || commande.statut === 'receptionnee')) {
      arretsLivres += 1;
      montantLivre += arret.montant;
    }
  }
  return {
    id: tournee.id,
    jour: tournee.jour,
    arretsTotal: tournee.arrets.length,
    arretsLivres,
    montantTotal,
    montantLivre,
  };
}

// --- Carte de pilotage : crédit clients --------------------------------------

export interface LigneCreditBoutique {
  boutiqueId: string;
  nom: string;
  totalDu: number;
  nbClients: number;
}

export interface ResumeCredit {
  lignes: LigneCreditBoutique[];
  /** Total dû du réseau, somme des boutiques (jamais un chiffre seul). */
  totalDu: number;
  nbClients: number;
  /** Boutique la plus débitrice (null si aucune dette). */
  plusDebiteur: LigneCreditBoutique | null;
}

/** Crédit clients par boutique et total réseau (données EXEMPLE).
 *  B104 lit les crédits vivants du magasin ; les autres boutiques lisent
 *  CREDITS_PAR_BOUTIQUE. */
export function resumeCredit(
  boutiques: Boutique[],
  creditsB104?: { montant: number }[],
): ResumeCredit {
  const lignes = boutiques.map((b) => {
    const credit = creditTotalBoutique(b.id, creditsB104);
    return { boutiqueId: b.id, nom: b.nom, totalDu: credit.totalDu, nbClients: credit.nbClients };
  });
  const totalDu = lignes.reduce((s, l) => s + l.totalDu, 0);
  const nbClients = lignes.reduce((s, l) => s + l.nbClients, 0);
  const plusDebiteur = lignes.reduce<LigneCreditBoutique | null>(
    (max, l) => (l.totalDu > 0 && (!max || l.totalDu > max.totalDu) ? l : max),
    null,
  );
  return { lignes, totalDu, nbClients, plusDebiteur };
}
