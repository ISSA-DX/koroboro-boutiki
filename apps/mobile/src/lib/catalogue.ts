// ---------------------------------------------------------------------------
// Catalogue vivant (v0.5.0) — produits ajoutés par l'admin depuis l'interface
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
let ajouts: Produit[] = [];

/** Recharge les produits ajoutés dans la liste partagée (au démarrage, et après un tirage). */
export function chargerCatalogue() {
  // Retire les anciens ajouts, puis remet ceux qui sont sauvegardés.
  for (let i = PRODUITS.length - 1; i >= 0; i--) {
    if (!idsGraine.has(PRODUITS[i].id)) PRODUITS.splice(i, 1);
  }
  ajouts = lireAjouts().filter((p) => !idsGraine.has(p.id));
  PRODUITS.push(...ajouts);
}
chargerCatalogue();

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
  const max = PRODUITS.reduce((m, p) => {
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
  if (!Number.isInteger(n.prixVente) || n.prixVente < 100) return 'Prix de vente invalide (100 FCFA au moins).';
  if (!Number.isInteger(n.prixAchat) || n.prixAchat < 0) return 'Prix d’achat invalide.';
  if (n.prixAchat > n.prixVente) return 'Le prix d’achat dépasse le prix de vente : la marge serait négative.';
  if (!Number.isInteger(n.ventesSemaine) || n.ventesSemaine < 0) return 'Ventes par semaine invalides.';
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
  const connus = new Set(PRODUITS.map((p) => p.id));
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
