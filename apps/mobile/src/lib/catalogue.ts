// ---------------------------------------------------------------------------
// Catalogue vivant (0.4.2) — produits ajoutés par l'admin depuis l'interface
// ---------------------------------------------------------------------------
// L'admin ajoute un produit sans toucher au code : nom, type, formats, prix,
// photo, et les boutiques qui le voient (toutes, ou une sélection). Le produit
// rejoint la liste PRODUITS partagée par tous les écrans (catalogue, stock,
// inventaire, prix, tableau de bord), et le boutiquier ne voit QUE les
// produits ouverts à sa boutique.
//
// Persistance : localStorage (démo, même appareil) + serveur quand il répond
// (action de synchronisation 'produit' ; les autres téléphones le reçoivent par le tirage
// GET /api/sync/pull, fusionné ici par fusionnerProduitsServeur).
// ---------------------------------------------------------------------------

import { PRODUITS, type Produit } from '../data/seed';

export const CLE_CATALOGUE = 'koroboro-boutiki-catalogue-v1';

/** Image par défaut d'un produit sans photo. */
export const IMAGE_PAR_DEFAUT = '/images/logo-symbole.png';

/** Produits ajoutés après la graine (admin ou serveur). */
function lireAjouts(): Produit[] {
  try {
    const brut = typeof localStorage !== 'undefined' ? localStorage.getItem(CLE_CATALOGUE) : null;
    return brut ? (JSON.parse(brut) as Produit[]) : [];
  } catch {
    return [];
  }
}

function sauverAjouts(ajouts: Produit[]) {
  try {
    localStorage.setItem(CLE_CATALOGUE, JSON.stringify(ajouts));
  } catch {
    // Stockage plein : le produit reste visible jusqu'à la fermeture de l'app.
  }
}

const idsGraine = new Set(PRODUITS.map((p) => p.id));
/** Copie d'origine de la graine (pour réappliquer les modifications au rechargement). */
const GRAINE: Produit[] = PRODUITS.map((p) => ({ ...p }));
let ajouts: Produit[] = [];

// --- Phase 2 : modification complète et retrait ------------------------------
export const CLE_MODIFS = 'koroboro-boutiki-catalogue-modifs-v1';

/** Champs de la fiche produit que l'admin peut modifier après création. */
export type ChampsFiche = Pick<Produit, 'nom' | 'categorie' | 'formatLivraison' | 'formatVente' | 'image'> & {
  ventesSemaine: number;
  /** Vide = toutes les boutiques. */
  boutiques: string[];
};

interface Modifs {
  /** Fiche modifiée, par produit. */
  fiches: Record<string, Partial<Produit>>;
  /** Produits retirés du catalogue (ids). */
  retires: string[];
}

function lireModifs(): Modifs {
  try {
    const brut = typeof localStorage !== 'undefined' ? localStorage.getItem(CLE_MODIFS) : null;
    const lu = brut ? (JSON.parse(brut) as Partial<Modifs>) : {};
    return { fiches: lu.fiches ?? {}, retires: lu.retires ?? [] };
  } catch {
    return { fiches: {}, retires: [] };
  }
}

function sauverModifs(m: Modifs) {
  try {
    localStorage.setItem(CLE_MODIFS, JSON.stringify(m));
  } catch {
    // Stockage plein : la modification reste visible jusqu'à la fermeture de l'app.
  }
}

/** Produits retirés (visibles par l'admin seul, pour les remettre). */
export const PRODUITS_RETIRES: Produit[] = [];

/** Recharge les produits ajoutés et modifiés dans la liste partagée (au démarrage, et après un tirage). */
export function chargerCatalogue() {
  const modifs = lireModifs();
  ajouts = lireAjouts().filter((p) => !idsGraine.has(p.id));
  const tous = [...GRAINE.map((p) => ({ ...p })), ...ajouts.map((p) => ({ ...p }))].map((p) => {
    const fiche = modifs.fiches[p.id];
    if (!fiche) return p;
    const maj = { ...p, ...fiche };
    // « boutiques: [] » enregistré = de nouveau toutes les boutiques.
    if (maj.boutiques && maj.boutiques.length === 0) delete maj.boutiques;
    return maj;
  });
  const retires = new Set(modifs.retires);
  // On garde les mêmes tableaux (partagés par tous les écrans).
  PRODUITS.splice(0, PRODUITS.length, ...tous.filter((p) => !retires.has(p.id)));
  PRODUITS_RETIRES.splice(0, PRODUITS_RETIRES.length, ...tous.filter((p) => retires.has(p.id)));
}
chargerCatalogue();

/** Message d'erreur lisible, ou null si la fiche modifiée est valide. */
export function verifierFiche(id: string, f: ChampsFiche): string | null {
  if (f.nom.trim().length < 3) return 'Donnez un nom au produit (3 lettres au moins).';
  if (PRODUITS.some((p) => p.id !== id && p.nom.trim().toLowerCase() === f.nom.trim().toLowerCase())) {
    return 'Un autre produit porte déjà ce nom dans le catalogue.';
  }
  if (!f.categorie.trim()) return 'Choisissez le type de produit.';
  if (!f.formatLivraison.trim()) return 'Indiquez le format livré (sac, carton, bidon…).';
  if (!Number.isInteger(f.ventesSemaine) || f.ventesSemaine < 0) return 'Ventes par semaine invalides.';
  return null;
}

/** Fiche actuelle d'un produit, prête pour le formulaire de modification. */
export function ficheDe(p: Produit): ChampsFiche {
  return {
    nom: p.nom,
    categorie: p.categorie,
    formatLivraison: p.formatLivraison,
    formatVente: p.formatVente,
    image: p.image,
    ventesSemaine: Math.round(p.ventes14j / 2),
    boutiques: p.boutiques ? [...p.boutiques] : [],
  };
}

/** Modifie la fiche d'un produit (graine ou ajouté). Renvoie le produit à jour. */
export function modifierProduit(id: string, f: ChampsFiche): Produit | undefined {
  const modifs = lireModifs();
  modifs.fiches[id] = {
    ...modifs.fiches[id],
    nom: f.nom.trim(),
    categorie: f.categorie.trim(),
    formatLivraison: f.formatLivraison.trim(),
    formatVente: f.formatVente.trim() || f.formatLivraison.trim(),
    image: f.image || IMAGE_PAR_DEFAUT,
    ventes14j: f.ventesSemaine * 2,
    boutiques: [...f.boutiques],
  };
  sauverModifs(modifs);
  chargerCatalogue();
  return PRODUITS.find((p) => p.id === id) ?? PRODUITS_RETIRES.find((p) => p.id === id);
}

/** Retire un produit du catalogue (plus visible ni commandable ; l'historique des commandes reste). */
export function retirerProduit(id: string) {
  const modifs = lireModifs();
  if (!modifs.retires.includes(id)) modifs.retires.push(id);
  sauverModifs(modifs);
  chargerCatalogue();
}

/** Remet au catalogue un produit retiré. */
export function remettreProduit(id: string) {
  const modifs = lireModifs();
  modifs.retires = modifs.retires.filter((x) => x !== id);
  sauverModifs(modifs);
  chargerCatalogue();
}

/** Vrai si la boutique voit ce produit (aucune boutique listée = toutes). */
export function estVisible(p: Produit, boutiqueId: string | null | undefined): boolean {
  if (!p.boutiques || p.boutiques.length === 0) return true;
  return !!boutiqueId && p.boutiques.includes(boutiqueId);
}

/** Produits ouverts à une boutique. */
export function produitsDeLaBoutique(boutiqueId: string | null | undefined): Produit[] {
  return PRODUITS.filter((p) => estVisible(p, boutiqueId));
}

/** Prochain identifiant libre (P17, P18…). */
export function prochainIdProduit(): string {
  const max = [...PRODUITS, ...PRODUITS_RETIRES].reduce((m, p) => {
    const n = parseInt(p.id.replace(/^P/, ''), 10);
    return Number.isFinite(n) ? Math.max(m, n) : m;
  }, 0);
  return `P${String(max + 1).padStart(2, '0')}`;
}

export interface NouveauProduit {
  nom: string;
  categorie: string;
  formatLivraison: string;
  formatVente: string;
  prixVente: number;
  prixAchat: number;
  /** Ventes estimées par semaine (sert aux jours de stock et aux quantités suggérées). */
  ventesSemaine: number;
  image?: string;
  /** Vide = toutes les boutiques. */
  boutiques: string[];
}

/** Message d'erreur lisible, ou null si le produit est valide. */
export function verifierNouveauProduit(n: NouveauProduit): string | null {
  if (n.nom.trim().length < 3) return 'Donnez un nom au produit (3 lettres au moins).';
  if (PRODUITS.some((p) => p.nom.trim().toLowerCase() === n.nom.trim().toLowerCase())) {
    return 'Un produit porte déjà ce nom dans le catalogue.';
  }
  if (!n.categorie.trim()) return 'Choisissez le type de produit.';
  if (!n.formatLivraison.trim()) return 'Indiquez le format livré (sac, carton, bidon…).';
  if (!Number.isInteger(n.prixVente) || n.prixVente < 1000) return 'Prix de vente invalide (1 000 FCFA au moins, comme pour la publication).';
  if (!Number.isInteger(n.prixAchat) || n.prixAchat < 0) return 'Prix d’achat invalide.';
  if (n.prixAchat >= n.prixVente) return 'Le prix d’achat doit être inférieur au prix de vente : la marge serait nulle ou négative.';
  if (!Number.isInteger(n.ventesSemaine) || n.ventesSemaine < 0) return 'Ventes par semaine invalides.';
  return null;
}

/** Champ du formulaire d'ajout en cause, dans le même ordre que
 *  `verifierNouveauProduit` — pour le mettre en évidence (0.9.1, D43) :
 *  jamais un silence, jamais un bouton invisible. */
export type ChampNouveauProduit = 'nom' | 'categorie' | 'formatLivraison' | 'prixVente' | 'prixAchat' | 'ventesSemaine';

export function champRefusNouveauProduit(n: NouveauProduit): ChampNouveauProduit | null {
  if (n.nom.trim().length < 3) return 'nom';
  if (PRODUITS.some((p) => p.nom.trim().toLowerCase() === n.nom.trim().toLowerCase())) return 'nom';
  if (!n.categorie.trim()) return 'categorie';
  if (!n.formatLivraison.trim()) return 'formatLivraison';
  if (!Number.isInteger(n.prixVente) || n.prixVente < 1000) return 'prixVente';
  if (!Number.isInteger(n.prixAchat) || n.prixAchat < 0) return 'prixAchat';
  if (n.prixAchat >= n.prixVente) return 'prixAchat';
  if (!Number.isInteger(n.ventesSemaine) || n.ventesSemaine < 0) return 'ventesSemaine';
  return null;
}

/** Ajoute le produit au catalogue partagé et le sauvegarde. Renvoie le produit créé. */
export function ajouterProduit(n: NouveauProduit, id = prochainIdProduit()): Produit {
  const produit: Produit = {
    id,
    nom: n.nom.trim(),
    categorie: n.categorie.trim(),
    prixVente: n.prixVente,
    prixAchat: n.prixAchat,
    formatLivraison: n.formatLivraison.trim(),
    formatVente: n.formatVente.trim() || n.formatLivraison.trim(),
    image: n.image || IMAGE_PAR_DEFAUT,
    enStock: true,
    stockB104: 0,
    ventes14j: n.ventesSemaine * 2,
    boutiques: n.boutiques.length > 0 ? [...n.boutiques] : undefined,
    ajouteParAdmin: true,
  };
  ajouts = [...ajouts.filter((p) => p.id !== id), produit];
  sauverAjouts(ajouts);
  chargerCatalogue();
  return produit;
}

/** Fusionne les produits connus du serveur mais absents ici (créés depuis un autre téléphone). */
export function fusionnerProduitsServeur(
  prix: { id: string; nom: string; categorie: string; formatLivraison: string; formatVente: string; image: string | null; enStock: boolean; prixVente: number; prixAchat?: number; boutiques?: string[] | null; ventesSemaine?: number | null }[],
) {
  const connus = new Set([...PRODUITS, ...PRODUITS_RETIRES].map((p) => p.id));
  const nouveaux = prix.filter((x) => !connus.has(x.id));
  if (nouveaux.length === 0) return;
  ajouts = [
    ...ajouts,
    ...nouveaux.map((x) => ({
      id: x.id,
      nom: x.nom,
      categorie: x.categorie,
      prixVente: x.prixVente,
      prixAchat: x.prixAchat ?? 0,
      formatLivraison: x.formatLivraison,
      formatVente: x.formatVente,
      image: x.image || IMAGE_PAR_DEFAUT,
      enStock: x.enStock,
      stockB104: 0,
      ventes14j: (x.ventesSemaine ?? 0) * 2,
      boutiques: x.boutiques && x.boutiques.length > 0 ? [...x.boutiques] : undefined,
      ajouteParAdmin: true,
    })),
  ];
  sauverAjouts(ajouts);
  chargerCatalogue();
}
