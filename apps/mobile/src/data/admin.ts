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

import type { Commande, Produit, StatutCommande, VenteJourLocal } from './seed';
import { PRODUITS, REGLES, jourISO } from './seed';
import { estVisible } from '../lib/catalogue';
import { libelleStatut, tonStatut } from '../lib/circuit';

/** Prélèvement État de 1 % sur les retraits en espèces (EXEMPLE — prototype). */
export const PRELEVEMENT_ETAT_TAUX = 0.01;

/** Seuils des 5 critères d'arrêt J+90 (EXEMPLE — prototype corrigé). */
export const SEUILS_J90 = {
  commandesTerminees: 5,
  recommandes: 3,
  tauxRuptureMaxPct: 10,
};

// --- Livreurs et grossistes (EXEMPLE — listes modifiables, prototype) -----
export const LIVREURS_EXEMPLE = ['Moussa Traoré', 'Ibrahim Diallo', 'Seydou Keïta'];
export const GROSSISTES_EXEMPLE = ['Grossiste Exemple', 'Grossiste Exemple 2', 'Grossiste Exemple 3'];

/** v0.9.0 (circuit livreur, D39) : qui peut livrer où — règles d'assignation
 *  (EXEMPLE). Un livreur n'est proposée que s'il est disponible, s'il couvre
 *  le quartier de la boutique et si sa tournée n'est pas pleine. */
export interface LivreurInfo {
  nom: string;
  quartiers: string[];
  disponible: boolean;
  /** Nombre maximum d'arrêts dans sa tournée du jour (EXEMPLE). */
  maxArrets: number;
}

export const LIVREURS_INFO: LivreurInfo[] = [
  { nom: 'Moussa Traoré', quartiers: ['Kalaban Coura', 'Sébénikoro'], disponible: true, maxArrets: 8 },
  { nom: 'Ibrahim Diallo', quartiers: ['Sébénikoro', 'Kalaban Coura'], disponible: true, maxArrets: 8 },
  { nom: 'Seydou Keïta', quartiers: ['Badalabougou', 'Sébénikoro'], disponible: false, maxArrets: 8 },
];
export const JOURS_LIVRAISON_EXEMPLE = ['Samedi 19 déc. 2026', 'Samedi 26 déc. 2026'];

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
    livreur: 'Ibrahim Diallo',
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
    livreur: 'Ibrahim Diallo',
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
    livreur: 'Seydou Keïta',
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
  abime: 'Colis endommagé',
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
  B105: {
    maj: 'il y a 1 jour',
    joursDepuisMaj: 1,
    quantites: { P01: 6, P02: 2, P03: 5, P04: 3, P05: 9, P06: 1, P07: 5, P08: 3, P09: 4, P10: 12, P11: 4, P12: 6, P13: 9, P14: 11, P15: 8, P16: 3 },
  },
  B106: {
    maj: 'il y a 3 jours',
    joursDepuisMaj: 3,
    quantites: { P01: 3, P02: 1, P03: 2, P04: 2, P05: 5, P06: 0, P07: 4, P08: 2, P09: 2, P10: 8, P11: 3, P12: 4, P13: 6, P14: 9, P15: 5, P16: 2 },
  },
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

// --- Ventes détail 14 jours par boutique (EXEMPLE) ---------------------------
// Unités vendues au détail sur les 14 derniers jours, par boutique et par
// produit. B104 = exactement PRODUITS ventes14j. Les autres boutiques sont
// des variations plausibles (environ 50–120 % des valeurs de B104).
export const VENTES_BOUTIQUE_14J: Record<string, Record<string, number>> = {
  B104: Object.fromEntries(PRODUITS.map((p) => [p.id, p.ventes14j])),
  B105: { P01: 11, P02: 12, P03: 6, P04: 10, P05: 6, P06: 11, P07: 12, P08: 6, P09: 5, P10: 22, P11: 6, P12: 6, P13: 11, P14: 12, P15: 5, P16: 11 },
  B106: { P01: 8, P02: 9, P03: 4, P04: 8, P05: 4, P06: 8, P07: 9, P08: 4, P09: 4, P10: 17, P11: 4, P12: 4, P13: 8, P14: 9, P15: 4, P16: 8 },
  B109: { P01: 16, P02: 15, P03: 8, P04: 15, P05: 8, P06: 16, P07: 15, P08: 8, P09: 8, P10: 30, P11: 8, P12: 8, P13: 15, P14: 16, P15: 8, P16: 15 },
  B112: { P01: 7, P02: 7, P03: 4, P04: 7, P05: 3, P06: 7, P07: 7, P08: 3, P09: 3, P10: 14, P11: 3, P12: 3, P13: 7, P14: 7, P15: 3, P16: 7 },
};

// --- Crédit clients agrégé par boutique (EXEMPLE) ----------------------------
// TOTAL DÛ SEULEMENT : jamais de noms de clients, de téléphones ni de
// montants par client sur les écrans admin (règle D8). B104 n'est pas ici :
// son crédit vient des données vivantes du magasin (cahier local).
export const CREDITS_PAR_BOUTIQUE: Record<string, { totalDu: number; nbClients: number }> = {
  B105: { totalDu: 45000, nbClients: 4 },
  B106: { totalDu: 28000, nbClients: 3 },
  B109: { totalDu: 62000, nbClients: 5 },
  B112: { totalDu: 0, nbClients: 0 },
};

/** Ventes détail 14 jours (EXEMPLE) d'un produit pour une boutique. */
export function ventes14jPour(boutiqueId: string, produit: Produit): number {
  return VENTES_BOUTIQUE_14J[boutiqueId]?.[produit.id] ?? produit.ventes14j;
}

/* --- Ventes par semaine (0.9.0, D36 — page détail produit) ------------------ */
// Les données EXEMPLE ne contiennent pas de relevés hebdomadaires bruts :
// la répartition par semaine est une ESTIMATION déterministe calculée à
// partir des ventes 14 jours (même source que le reste de la page) — elle
// est étiquetée comme telle à l'écran (D34 rappelait qu'une tendance
// hebdomadaire serait inventée : ici elle est affichée comme estimation,
// jamais comme des relevés réels). Garantie de cohérence : les 2 dernières
// semaines totalisent exactement les ventes 14 jours.
export const SEMAINES_VENTES: string[] = [
  '19 oct.', '26 oct.', '2 nov.', '9 nov.', '16 nov.', '23 nov.', '30 nov.', '7 déc.',
];

export interface SemaineVente {
  semaine: string;
  unites: number;
}

/** Ventes hebdomadaires EXEMPLE d'un produit pour une boutique (8 semaines).
 *  Semaines 1–6 : moyenne hebdomadaire × facteurs fixes, avec un petit
 *  décalage déterministe par produit (les courbes ne sont pas identiques) ;
 *  semaines 7–8 : 45 % / 55 % des ventes 14 jours (total exact). */
export function ventesHebdoPour(boutiqueId: string, produit: Produit): SemaineVente[] {
  // Produit tout juste ajouté par l'admin : ventes14j peut valoir 0 (ou
  // être absent) — le graphique est alors vide (que des 0), jamais en erreur.
  const brut = ventes14jPour(boutiqueId, produit);
  const total14j = Number.isFinite(brut) ? brut : 0;
  // Aucune vente : graphique vide (que des 0) — le petit décalage des
  // semaines 1–6 ne doit jamais créer des ventes à partir de rien.
  if (total14j <= 0) {
    return SEMAINES_VENTES.map((semaine) => ({ semaine, unites: 0 }));
  }
  const moyenne = total14j / 2;
  const idx = PRODUITS.findIndex((p) => p.id === produit.id);
  const facteurs = [0.8, 1.0, 0.9, 1.1, 0.8, 1.0];
  const semaines: SemaineVente[] = facteurs.map((f, i) => ({
    semaine: SEMAINES_VENTES[i],
    unites: Math.max(0, Math.round(moyenne * f) + ((idx + i) % 3) - 1),
  }));
  const avantDerniere = Math.round(total14j * 0.45);
  semaines.push({ semaine: SEMAINES_VENTES[6], unites: avantDerniere });
  semaines.push({ semaine: SEMAINES_VENTES[7], unites: total14j - avantDerniere });
  return semaines;
}

/** Tendance d'une semaine sur l'autre : dernière semaine vs précédente. */
export function tendanceHebdo(semaines: SemaineVente[]): 'hausse' | 'baisse' | 'stable' {
  if (semaines.length < 2) return 'stable';
  const derniere = semaines[semaines.length - 1].unites;
  const precedente = semaines[semaines.length - 2].unites;
  if (derniere > precedente) return 'hausse';
  if (derniere < precedente) return 'baisse';
  return 'stable';
}

/** Jours de stock restants pour une boutique, avec ses propres ventes 14 j. */
export function joursRestantsBoutique(boutiqueId: string, produit: Produit, stock: number): number {
  const conso = ventes14jPour(boutiqueId, produit) / REGLES.fenetreConsommationJours;
  if (conso <= 0) return Infinity;
  return stock / conso;
}

/** Produit ajouté par l'admin et jamais reçu : « Nouveau », pas une rupture
 *  (0.5.0, statut unifié — même règle que pastilleStock, seed.ts). */
export function estNouveauProduit(produit: Produit, stock: number): boolean {
  return produit.enStock && stock <= 0 && !!produit.ajouteParAdmin;
}

/** Pastille de stock d'une boutique (mot + couleur, jamais la couleur seule),
 *  calculée avec les ventes 14 j de cette boutique. */
export function pastilleStockBoutique(
  boutiqueId: string,
  produit: Produit,
  stock: number,
): { label: string; niveau: 'ok' | 'ambre' | 'rouge' } {
  if (estNouveauProduit(produit, stock)) return { label: 'Nouveau — pas encore en stock', niveau: 'ambre' };
  if (!produit.enStock || stock <= 0) return { label: 'En rupture', niveau: 'rouge' };
  const jours = joursRestantsBoutique(boutiqueId, produit, stock);
  if (!Number.isFinite(jours)) return { label: 'En stock', niveau: 'ok' };
  if (jours <= REGLES.seuilRougeJours) return { label: 'Rupture bientôt · 1 jour', niveau: 'rouge' };
  if (jours <= REGLES.seuilAmbreJours) return { label: `Bientôt en rupture · ${Math.floor(jours)} jours`, niveau: 'ambre' };
  return { label: `En stock · ${Math.floor(jours)} jours`, niveau: 'ok' };
}

/** Crédit clients agrégé d'une boutique : total dû + nombre de clients.
 *  B104 vient des crédits vivants du magasin ; les autres sont EXEMPLE. */
export function creditTotalBoutique(
  boutiqueId: string,
  creditsB104?: { montant: number }[],
): { totalDu: number; nbClients: number } {
  if (boutiqueId === 'B104') {
    const credits = creditsB104 ?? [];
    return { totalDu: credits.reduce((s, c) => s + c.montant, 0), nbClients: credits.length };
  }
  return CREDITS_PAR_BOUTIQUE[boutiqueId] ?? { totalDu: 0, nbClients: 0 };
}

export interface ContextePerformance {
  commandes: Commande[];
  stocksB104: Record<string, number>;
  creditsB104: { montant: number }[];
}

export interface PerformanceBoutique {
  nbAlertes: number;
  nbRuptures: number;
  commandesEnCours: number;
  totalEnCoursFcfa: number;
  commandesLivrees: number;
  totalLivreesFcfa: number;
  ventes14jUnites: number;
  ventes14jValeurFcfa: number;
  creditTotalDu: number;
  creditNbClients: number;
}

/** Performance d'une boutique — MÊME calcul pour l'écran boutiquier et le
 *  tableau de bord admin, pour que les deux affichent des chiffres identiques. */
export function performanceBoutique(boutiqueId: string, ctx: ContextePerformance): PerformanceBoutique {
  let nbAlertes = 0;
  let nbRuptures = 0;
  PRODUITS.filter((p) => estVisible(p, boutiqueId)).forEach((p) => {
    const stock =
      boutiqueId === 'B104'
        ? (ctx.stocksB104[p.id] ?? p.stockB104)
        : (STOCKS_DECLARES[boutiqueId]?.quantites[p.id] ?? null);
    if (stock === null) return;
    const pastille = pastilleStockBoutique(boutiqueId, p, stock);
    // « Nouveau » (jamais reçu) : à surveiller (ambre), jamais une rupture.
    if (pastille.niveau !== 'ok') nbAlertes += 1;
    if ((stock <= 0 || !p.enStock) && !estNouveauProduit(p, stock)) nbRuptures += 1;
  });
  const commandes = ctx.commandes.filter((c) => c.boutiqueId === boutiqueId);
  const livrees = commandes.filter((c) => c.statut === 'livree' || c.statut === 'receptionnee');
  const enCours = commandes.filter((c) => c.statut !== 'livree' && c.statut !== 'receptionnee' && c.statut !== 'refusee');
  let ventes14jUnites = 0;
  let ventes14jValeurFcfa = 0;
  PRODUITS.filter((p) => estVisible(p, boutiqueId)).forEach((p) => {
    const unites = ventes14jPour(boutiqueId, p);
    ventes14jUnites += unites;
    ventes14jValeurFcfa += unites * p.prixVente;
  });
  const credit = creditTotalBoutique(boutiqueId, ctx.creditsB104);
  return {
    nbAlertes,
    nbRuptures,
    commandesEnCours: enCours.length,
    totalEnCoursFcfa: enCours.reduce((s, c) => s + c.total, 0),
    commandesLivrees: livrees.length,
    totalLivreesFcfa: livrees.reduce((s, c) => s + c.total, 0),
    ventes14jUnites,
    ventes14jValeurFcfa,
    creditTotalDu: credit.totalDu,
    creditNbClients: credit.nbClients,
  };
}

// --- Inventaire partagé boutiquier / admin (v0.4.0) ------------------------
// MÊME calcul pour « Mon inventaire » du boutiquier et la vue « Stock en
// temps réel » de l'admin : les deux écrans affichent des chiffres
// identiques pour la même boutique (même principe que performanceBoutique
// en v0.3.0). Réutilise les formules existantes : jours restants =
// joursRestantsBoutique (consommation = ventes 14 j / 14) et quantité
// suggérée = même formule que quantiteSuggeree dans seed.ts
// (consommation × couverture − stock), avec la consommation propre à la
// boutique. Valeurs par défaut EXEMPLE (DECISIONS.md D2, à confirmer) :
// couverture 7 jours, fenêtre 14 jours, seuils 3 jours ambre / 1 jour rouge.

export interface LigneInventaire {
  produit: Produit;
  produitId: string;
  /** Quantité restante en stock (unité de vente du produit). */
  quantite: number;
  /** Jours de stock restants estimés (Infinity = pas de vente enregistrée). */
  joursRestants: number;
  /** Quantité à commander pour retrouver la couverture cible (EXEMPLE). */
  quantiteSuggeree: number;
  /** Niveau d'alerte : mot + couleur, jamais la couleur seule. */
  alerte: 'ok' | 'ambre' | 'rouge';
  /** Libellé de la pastille (ex. « En stock · 7 jours »). */
  pastilleLabel: string;
  /** Quantité vendue aujourd'hui dans cette boutique. */
  ventesJour: number;
}

export interface InventaireBoutique {
  boutiqueId: string;
  lignes: LigneInventaire[];
  /** Total des unités vendues aujourd'hui dans cette boutique. */
  ventesJourTotal: number;
  /** Ventes du jour par produit (produitId -> quantité). */
  ventesJourParProduit: Record<string, number>;
  nbAlertes: number;
  nbRuptures: number;
  nbProduits: number;
}

/** Stock de repli (graine EXEMPLE) quand aucun stock vivant n'est fourni :
 *  B104 = stockB104 des PRODUITS, autres boutiques = STOCKS_DECLARES. */
function stockRepli(boutiqueId: string, produit: Produit): number | null {
  if (boutiqueId === 'B104') return produit.stockB104;
  return STOCKS_DECLARES[boutiqueId]?.quantites[produit.id] ?? null;
}

export function inventaireBoutique(
  boutiqueId: string,
  stocks: Record<string, number> | null | undefined,
  ventesJour?: (VenteJourLocal | { produitId: string; quantite: number; date?: string })[] | Record<string, number>,
): InventaireBoutique {
  const aujourdHui = jourISO();
  const ventesParProduit: Record<string, number> = {};
  if (Array.isArray(ventesJour)) {
    for (const v of ventesJour) {
      // Entrée datée (ventes locales) : on ne compte que celles d'aujourd'hui.
      // Entrée sans date (inventaire tiré du serveur) : ce sont déjà les
      // ventes du jour.
      if (v.date !== undefined && v.date !== aujourdHui) continue;
      ventesParProduit[v.produitId] = (ventesParProduit[v.produitId] ?? 0) + v.quantite;
    }
  } else if (ventesJour) {
    Object.assign(ventesParProduit, ventesJour);
  }
  const lignes: LigneInventaire[] = PRODUITS.filter((p) => estVisible(p, boutiqueId)).map((p) => {
    const quantite = stocks?.[p.id] ?? stockRepli(boutiqueId, p) ?? 0;
    const jours = joursRestantsBoutique(boutiqueId, p, quantite);
    // Quantité suggérée — même formule que quantiteSuggeree (seed.ts) :
    // consommation × couverture cible (7 j, EXEMPLE) − stock, jamais négative.
    const conso = ventes14jPour(boutiqueId, p) / REGLES.fenetreConsommationJours;
    const quantiteSuggeree = conso <= 0 || !p.enStock ? 0 : Math.max(0, Math.ceil(conso * REGLES.couvertureJours - quantite));
    const pastille = pastilleStockBoutique(boutiqueId, p, quantite);
    return {
      produit: p,
      produitId: p.id,
      quantite,
      joursRestants: jours,
      quantiteSuggeree,
      alerte: pastille.niveau,
      pastilleLabel: pastille.label,
      ventesJour: ventesParProduit[p.id] ?? 0,
    };
  });
  return {
    boutiqueId,
    lignes,
    ventesJourTotal: lignes.reduce((s, l) => s + l.ventesJour, 0),
    ventesJourParProduit: ventesParProduit,
    nbAlertes: lignes.filter((l) => l.alerte !== 'ok').length,
    // « Nouveau » (jamais reçu) : en alerte (ambre), jamais en rupture.
    nbRuptures: lignes.filter(
      (l) => (l.quantite <= 0 || !l.produit.enStock) && !estNouveauProduit(l.produit, l.quantite),
    ).length,
    nbProduits: lignes.length,
  };
}

// --- Allocations de produits (v0.3.0) ----------------------------------------
export type StatutAllocation = 'prevue' | 'en_tournee' | 'livree' | 'annulee';

export interface Allocation {
  id: string;
  boutiqueId: string;
  boutiqueNom: string;
  quartier: string;
  lignes: { produitId: string; nom: string; quantite: number }[];
  jour: string;
  livreur: string;
  grossiste: string;
  statut: StatutAllocation;
  creeLe: string;
  creePar: string;
}

export const ALLOCATION_STATUT_LABEL: Record<StatutAllocation, string> = {
  prevue: 'Prévue',
  en_tournee: 'En tournée',
  livree: 'Livrée',
  annulee: 'Annulée',
};

export const ALLOCATIONS_GRAINE: Allocation[] = [
  {
    id: 'AL-1',
    boutiqueId: 'B104',
    boutiqueNom: 'Boutique Exemple #104',
    quartier: 'Kalaban Coura',
    lignes: [
      { produitId: 'P02', nom: 'Huile Dinor 20 L', quantite: 2 },
      { produitId: 'P09', nom: 'Sardines (carton 50 boîtes)', quantite: 3 },
    ],
    jour: 'Samedi 19 déc. 2026',
    livreur: 'Moussa Traoré',
    grossiste: 'Grossiste Exemple',
    statut: 'prevue',
    creeLe: '05 déc. 2026',
    creePar: 'Admin Exemple',
  },
];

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
 *  c'est une quantité suggérée, modifiable par l'admin).
 *  0.5.0 (A12) : la consommation est celle de LA boutique (ventes 14 j de
 *  la boutique), pas celle de B104 pour tout le monde. */
export function quantiteRecommandee(boutiqueId: string, produit: Produit, stock: number): number {
  if (joursRestantsBoutique(boutiqueId, produit, stock) > REGLES.seuilAmbreJours) return 0;
  const conso = ventes14jPour(boutiqueId, produit) / REGLES.fenetreConsommationJours;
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
    PRODUITS.filter((p) => estVisible(p, b.id)).forEach((p) => {
      const stock = stockDeclare(b.id, p);
      if (stock === null) return;
      aDesDonnees = true;
      // « Nouveau » (jamais reçu) : à surveiller, jamais une rupture.
      if (estNouveauProduit(p, stock)) {
        if (!entree.aSurveiller.includes(p.nom)) entree.aSurveiller.push(p.nom);
      } else if (stock <= 0 || !p.enStock) {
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

/** Alertes rupture dédupliquées par produit (0.9.4, correctif final avant
 *  publication, vérification § 7.3) : le KPI « Alertes rupture » du tableau
 *  de bord admin compte les produits DISTINCTS en rupture / à surveiller
 *  sur tout le réseau, et non les combinaisons produit × quartier (13 à
 *  surveiller / 3 en rupture avec la graine). Avec la graine : 6 produits
 *  à surveiller, 1 en rupture (Thé Achoura (carton 20)). Le détail par
 *  quartier (`alertesRuptureParQuartier`) reste utilisé tel quel pour la
 *  section « Alertes rupture par quartier » du tableau de bord. */
export interface AlertesDistinctes {
  ruptures: string[];
  aSurveiller: string[];
}

export function alertesRuptureDistinctes(
  boutiques: { id: string; nom: string; quartier: string }[],
): AlertesDistinctes {
  const ruptures = new Set<string>();
  const aSurveiller = new Set<string>();
  alertesRuptureParQuartier(boutiques).forEach((a) => {
    a.ruptures.forEach((n) => ruptures.add(n));
    a.aSurveiller.forEach((n) => aSurveiller.add(n));
  });
  return { ruptures: [...ruptures], aSurveiller: [...aSurveiller] };
}

/** Taux de rupture du catalogue (références marquées en rupture / total). */
export function tauxRupture(produits: Produit[]): number {
  if (produits.length === 0) return 0;
  return Math.round((produits.filter((p) => !p.enStock).length / produits.length) * 100);
}

/** Libellé de statut d'une commande (avec repli sur l'identifiant).
 *  v0.9.0 (D39) : libellé PARTAGÉ entre les trois rôles — même mot partout
 *  (boutiquier, admin, livreur), via lib/circuit.ts. */
export function statutCommandeLabel(statut: StatutCommande): string {
  return libelleStatut(statut);
}

/** Classe de pastille pour un statut de commande (mot + couleur).
 *  v0.9.0 (D39) : ton PARTAGÉ via lib/circuit.ts. */
export function statutCommandeClasse(statut: StatutCommande): string {
  const ton = tonStatut(statut);
  if (ton === 'rouge') return 'pastille-rouge';
  if (ton === 'ambre') return 'pastille-ambre';
  return 'pastille-ok';
}
