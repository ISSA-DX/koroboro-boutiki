// ---------------------------------------------------------------------------
// Données et logique propres à l'admin central — Koroboro Boutiki (phase 2)
// ---------------------------------------------------------------------------
// AUCUNE donnée réelle : tout est EXEMPLE, repris du prototype corrigé
// d'Issa (prototype-issa-v2-corrige.html, logique validée 243/243) et de
// l'inventaire des écrans (A01–A19). Les commandes graine admin vivent ici
// (et non dans seed.ts) pour ne pas apparaître dans la vue du boutiquier,
// qui ne doit jamais voir les autres boutiques (règle D7).
// Règle de confidentialité (prototype, D8) : l'admin ne voit JAMAIS le prix
// de vente au détail du boutiquier, ni sa marge de revente, ni son cahier
// de crédit. Les stocks sont affichés en quantités seulement.
// ---------------------------------------------------------------------------

import type { Commande, Produit, StatutCommande } from './seed';
import { PRODUITS, REGLES } from './seed';

/** Prélèvement État de 1 % sur les retraits en espèces (EXEMPLE — prototype). */
export const PRELEVEMENT_ETAT_TAUX = 0.01;

/** Seuils des 5 critères d'arrêt J+90 (EXEMPLE — prototype corrigé). */
export const SEUILS_J90 = {
  commandesTerminees: 5,
  recommandes: 3,
  tauxRuptureMaxPct: 10,
};

// --- Livreurs et grossistes (EXEMPLE — listes modifiables, prototype) -----
export const LIVREURS_EXEMPLE = ['Livreur Exemple', 'Livreur Exemple 2', 'Livreur Exemple 3'];
export const GROSSISTES_EXEMPLE = ['Grossiste Exemple', 'Grossiste Exemple 2', 'Grossiste Exemple 3'];
export const JOURS_LIVRAISON_EXEMPLE = ['Samedi 12 déc. 2026', 'Samedi 19 déc. 2026'];

// --- Fournisseurs / grossistes (EXEMPLE — A12) -----------------------------
// Le réseau n'a pas de stock propre : aucun entrepôt, aucun inventaire du
// réseau (CDC §3). Les grossistes ci-dessous sont des exemples.
export interface Fournisseur {
  id: string;
  nom: string;
  zone: string;
  specialite: string;
  telephone: string;
}

export const FOURNISSEURS_EXEMPLE: Fournisseur[] = [
  { id: 'F1', nom: 'Grossiste Exemple', zone: 'Bamako (EXEMPLE)', specialite: 'Céréales & huiles', telephone: '00 00 00 00 (exemple)' },
  { id: 'F2', nom: 'Grossiste Exemple 2', zone: 'Bamako (EXEMPLE)', specialite: 'Conserves & boissons', telephone: '00 00 00 00 (exemple)' },
  { id: 'F3', nom: 'Grossiste Exemple 3', zone: 'Bamako (EXEMPLE)', specialite: 'Hygiène & entretien', telephone: '00 00 00 00 (exemple)' },
];

// --- Coûts du pilote (EXEMPLE — prototype, A11) ----------------------------
export interface Cout {
  id: string;
  label: string;
  montant: number;
}

export const COUTS_EXEMPLE: Cout[] = [
  { id: 'COUT-1', label: 'Transport — tournée (EXEMPLE)', montant: 15000 },
  { id: 'COUT-2', label: 'Animation terrain (EXEMPLE)', montant: 10000 },
];

// --- Journal des publications de listes de prix (A05) ----------------------
export interface PublicationPrix {
  id: string;
  semaine: string;
  publieLe: string;
  note: string;
}

export const JOURNAL_PRIX_GRAINE: PublicationPrix[] = [
  { id: 'PUB-1', semaine: '28 nov. → 05 déc. 2026', publieLe: '28 nov. 2026', note: 'Liste précédente — 6 références (EXEMPLE)' },
];

// --- Commandes graine visibles par l'admin seul (EXEMPLE) ------------------
// Numéros réservés KB-2026-0201 à 0203 : la graine du magasin va jusqu'à
// KB-2026-0149 et la séquence des nouvelles commandes démarre à 150 —
// ces numéros ne peuvent donc pas entrer en collision avec une commande
// créée par un boutiquier.
// KB-2026-0201 : livrée, avec un écart d'encaissement EXEMPLE (attendu
// 45 800 FCFA, encaissé 43 300 FCFA, écart 2 500 FCFA, motif « Produit
// manquant » — cas du parcours (b) de la spec v2 §4.2).
// KB-2026-0202 / KB-2026-0203 : en attente de validation (validation en masse).
export const COMMANDES_ADMIN_GRAINE: Commande[] = [
  {
    id: 'KB-2026-0201',
    boutiqueId: 'B109',
    boutiqueNom: 'Boutique Exemple #109',
    quartier: 'Sébénikoro',
    lignes: [
      { produitId: 'P01', nom: 'Riz Gambiaka 50 kg', quantite: 1, prix: 22500 },
      { produitId: 'P02', nom: 'Huile Dinor 20 L', quantite: 1, prix: 18500 },
      { produitId: 'P06', nom: 'Thé Achoura (carton 20)', quantite: 1, prix: 4800 },
    ],
    total: 45800,
    paiement: 'especes',
    statut: 'livree',
    grossiste: 'Grossiste Exemple',
    livreur: 'Livreur Exemple',
    creeLe: '04 déc. 2026, 16:40',
    montantEncaisse: 43300,
    motifEcart: 'Produit manquant (EXEMPLE)',
  },
  {
    id: 'KB-2026-0202',
    boutiqueId: 'B109',
    boutiqueNom: 'Boutique Exemple #109',
    quartier: 'Sébénikoro',
    lignes: [
      { produitId: 'P03', nom: 'Sucre Sukala 50 kg', quantite: 1, prix: 26000 },
      { produitId: 'P08', nom: 'Riz parfumé 25 kg', quantite: 1, prix: 16500 },
    ],
    total: 42500,
    paiement: 'orange_money',
    statut: 'en_attente',
    grossiste: 'Grossiste Exemple',
    livreur: 'Livreur Exemple',
    creeLe: '05 déc. 2026, 10:02',
  },
  {
    id: 'KB-2026-0203',
    boutiqueId: 'B112',
    boutiqueNom: 'Boutique Exemple #112',
    quartier: 'Badalabougou',
    lignes: [
      { produitId: 'P01', nom: 'Riz Gambiaka 50 kg', quantite: 2, prix: 22500 },
      { produitId: 'P14', nom: 'Savon de ménage (carton 48)', quantite: 1, prix: 5800 },
    ],
    total: 50800,
    paiement: 'especes',
    statut: 'en_attente',
    grossiste: 'Grossiste Exemple',
    livreur: 'Livreur Exemple',
    creeLe: '05 déc. 2026, 10:20',
  },
];

// --- Registre des litiges (A12) — issus des réceptions (B26 / A19) ---------
export type TypeLitige = 'manquant' | 'abime';
export type StatutLitige = 'signale' | 'remplace' | 'avoir' | 'cloture';

export interface Litige {
  id: string;
  commandeId: string;
  boutiqueId: string;
  boutiqueNom: string;
  quartier: string;
  produit: string;
  type: TypeLitige;
  attendu: number;
  recu: number;
  abime: number;
  manquant: number;
  statut: StatutLitige;
  date: string;
}

export const LITIGES_GRAINE: Litige[] = [
  {
    id: 'LIT-01', commandeId: 'KB-2026-0147', boutiqueId: 'B104',
    boutiqueNom: 'Boutique Exemple #104', quartier: 'Kalaban Coura',
    produit: 'Sucre Sukala 50 kg', type: 'manquant',
    attendu: 2, recu: 1, abime: 0, manquant: 1,
    statut: 'signale', date: '05 déc. 2026',
  },
  {
    id: 'LIT-02', commandeId: 'KB-2026-0201', boutiqueId: 'B109',
    boutiqueNom: 'Boutique Exemple #109', quartier: 'Sébénikoro',
    produit: 'Huile Dinor 20 L', type: 'abime',
    attendu: 1, recu: 0, abime: 1, manquant: 0,
    statut: 'remplace', date: '04 déc. 2026',
  },
];

export const LITIGE_TYPE_LABEL: Record<TypeLitige, string> = {
  manquant: 'Colis manquant',
  abime: 'Colis abîmé',
};

export const LITIGE_STATUT_LABEL: Record<StatutLitige, string> = {
  signale: 'Signalé',
  remplace: 'Remplacé',
  avoir: 'Avoir accordé',
  cloture: 'Clôturé',
};

// --- Diagnostics remontés du terrain (N04 → A09) ---------------------------
export interface Diagnostic {
  id: string;
  boutiqueId: string;
  boutiqueNom: string;
  quartier: string;
  manques: string[];
  note: string;
  date: string;
  animateur: string;
}

export const DIAGNOSTICS_GRAINE: Diagnostic[] = [
  {
    id: 'D1', boutiqueId: 'B104', boutiqueNom: 'Boutique Exemple #104',
    quartier: 'Kalaban Coura',
    manques: [
      'Rayonnage : à améliorer — ajouter une étagère',
      'Riz Gambiaka : manque — à commander',
    ],
    note: 'Première visite de suivi (EXEMPLE).',
    date: '04 déc. 2026', animateur: 'Animateur Exemple',
  },
  {
    id: 'D2', boutiqueId: 'B109', boutiqueNom: 'Boutique Exemple #109',
    quartier: 'Sébénikoro',
    manques: ['Éclairage faible dans la réserve'],
    note: 'Visite de suivi (EXEMPLE).',
    date: '03 déc. 2026', animateur: 'Animateur Exemple',
  },
];

// --- Stocks déclarés par boutique (EXEMPLE — prototype, A16/A17) -----------
// B104 = stock suivi dans PRODUITS (stockB104). B109/B112 = valeurs
// d'exemple avec date de dernière mise à jour ; plus de 7 jours sans mise
// à jour = « À vérifier ».
export interface StockDeclare {
  maj: string;
  joursDepuisMaj: number;
  quantites: Record<string, number>;
}

export const STOCKS_DECLARES: Record<string, StockDeclare> = {
  B109: {
    maj: 'il y a 2 jours',
    joursDepuisMaj: 2,
    quantites: { P01: 5, P02: 3, P03: 4, P04: 2, P05: 6, P06: 0, P07: 7, P08: 4, P09: 3, P10: 9, P11: 5, P12: 6, P13: 7, P14: 10, P15: 6, P16: 3 },
  },
  B112: {
    maj: 'il y a 8 jours',
    joursDepuisMaj: 8,
    quantites: { P01: 2, P02: 1, P03: 3, P04: 1, P05: 4, P06: 0, P07: 3, P08: 2, P09: 2, P10: 5, P11: 3, P12: 4, P13: 5, P14: 8, P15: 4, P16: 2 },
  },
};

/** Stock déclaré d'un produit pour une boutique (B104 : stock suivi).
 *  Renvoie null quand la boutique n'a déclaré aucun stock (aucune donnée
 *  — jamais inventée, jamais traitée comme une rupture). */
export function stockDeclare(boutiqueId: string, produit: Produit): number | null {
  if (boutiqueId === 'B104') return produit.stockB104;
  const declare = STOCKS_DECLARES[boutiqueId]?.quantites[produit.id];
  return declare ?? null;
}

/** Jours de stock restants estimés pour un stock déclaré (même logique que
 *  joursDeStock dans seed.ts, mais pour n'importe quelle boutique). */
export function joursRestants(produit: Produit, stock: number): number {
  const conso = produit.ventes14j / REGLES.fenetreConsommationJours;
  if (conso <= 0) return Infinity;
  return stock / conso;
}

/** Quantité recommandée pour couvrir 7 jours (prototype A18) : si le stock
 *  restant est de 3 jours ou moins, on recommande de quoi revenir à 7 jours
 *  de couverture. Zéro sinon (aucune recommandation automatique au MVP —
 *  c'est une quantité suggérée, modifiable par l'admin). */
export function quantiteRecommandee(produit: Produit, stock: number): number {
  if (joursRestants(produit, stock) > REGLES.seuilAmbreJours) return 0;
  const conso = produit.ventes14j / REGLES.fenetreConsommationJours;
  return Math.max(0, Math.ceil(conso * REGLES.couvertureJours - stock));
}

// --- Logique financière (A11 — reprise du prototype corrigé) ---------------
/** Coût d'achat d'une commande (prix d'achat EXEMPLE par référence). */
export function achatCommande(commande: Commande): number {
  return commande.lignes.reduce((somme, ligne) => {
    const produit = PRODUITS.find((p) => p.id === ligne.produitId);
    return somme + (produit ? produit.prixAchat * ligne.quantite : 0);
  }, 0);
}

/** Marge brute d'une commande = total vendu au boutiquier − achat grossiste. */
export function margeCommande(commande: Commande): number {
  return commande.total - achatCommande(commande);
}

/** Montant réellement encaissé pour une commande (espèces ou mobile money).
 *  Sans montant saisi, l'encaissé vaut le total. */
export function encaisseCommande(commande: Commande): number {
  return commande.montantEncaisse ?? commande.total;
}

// --- Alertes rupture par quartier (A01 / A16) -------------------------------
export interface AlerteQuartier {
  quartier: string;
  ruptures: string[];
  aSurveiller: string[];
  /** Boutiques du quartier sans aucun stock déclaré (pas d'alerte inventée). */
  sansDonnees: string[];
}

/** Pour chaque quartier : références en rupture (stock 0) et à surveiller
 *  (3 jours de stock ou moins) dans les boutiques du quartier. Les
 *  boutiques sans stock déclaré sont listées à part, sans alerte. */
export function alertesRuptureParQuartier(
  boutiques: { id: string; nom: string; quartier: string }[],
): AlerteQuartier[] {
  const parQuartier = new Map<string, AlerteQuartier>();
  boutiques.forEach((b) => {
    const entree = parQuartier.get(b.quartier) ?? { quartier: b.quartier, ruptures: [], aSurveiller: [], sansDonnees: [] };
    let aDesDonnees = false;
    PRODUITS.forEach((p) => {
      const stock = stockDeclare(b.id, p);
      if (stock === null) return;
      aDesDonnees = true;
      if (stock <= 0 || !p.enStock) {
        if (!entree.ruptures.includes(p.nom)) entree.ruptures.push(p.nom);
      } else if (joursRestants(p, stock) <= REGLES.seuilAmbreJours) {
        if (!entree.aSurveiller.includes(p.nom)) entree.aSurveiller.push(p.nom);
      }
    });
    if (!aDesDonnees) entree.sansDonnees.push(b.nom);
    parQuartier.set(b.quartier, entree);
  });
  return [...parQuartier.values()];
}

/** Taux de rupture du catalogue (références marquées en rupture / total). */
export function tauxRupture(produits: Produit[]): number {
  if (produits.length === 0) return 0;
  return Math.round((produits.filter((p) => !p.enStock).length / produits.length) * 100);
}

/** Libellé de statut d'une commande (avec repli sur l'identifiant). */
export function statutCommandeLabel(statut: StatutCommande): string {
  const labels: Record<StatutCommande, string> = {
    en_attente: 'En attente de validation',
    confirmee: 'Confirmée',
    preparee: 'Préparée',
    en_route: 'En route',
    livree: 'Livrée',
    receptionnee: 'Réceptionnée',
    refusee: 'Refusée',
  };
  return labels[statut] ?? statut;
}

/** Classe de pastille pour un statut de commande (mot + couleur). */
export function statutCommandeClasse(statut: StatutCommande): string {
  if (statut === 'refusee') return 'pastille-rouge';
  if (statut === 'en_attente') return 'pastille-ambre';
  return 'pastille-ok';
}
