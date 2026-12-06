// ---------------------------------------------------------------------------
// Catalogue — produits ajoutés par l'admin (v0.5.0)
// ---------------------------------------------------------------------------
// L'admin ajoute un produit depuis l'interface, sans coder, et choisit les
// boutiques qui le voient : toutes (boutiques = null) ou une sélection
// (tableau JSON d'ids). Le produit entre dans la liste de prix en vigueur
// pour pouvoir être commandé tout de suite.
// Le boutiquier ne voit et ne commande QUE les produits ouverts à sa
// boutique (filtrage serveur, en plus de l'écran).
// ---------------------------------------------------------------------------

import type { PrismaClient } from '@prisma/client';
import { erreurMetier } from './commandes.js';

/** Boutiques d'un produit (null = toutes). */
export function boutiquesDuProduit(p: { boutiques: string | null }): string[] | null {
  if (!p.boutiques) return null;
  try {
    const liste = JSON.parse(p.boutiques) as unknown;
    return Array.isArray(liste) && liste.length > 0 ? liste.map(String) : null;
  } catch {
    return null;
  }
}

/**
 * Vrai si ce rôle voit le produit : admin, livreur et animateur voient tout ;
 * le boutiquier seulement les produits ouverts à sa boutique.
 */
export function produitVisible(
  p: { boutiques: string | null },
  role: string | undefined,
  boutiqueId: string | undefined,
): boolean {
  if (role !== 'BOUTIQUIER') return true;
  const liste = boutiquesDuProduit(p);
  return liste === null || (!!boutiqueId && liste.includes(boutiqueId));
}

export interface DonneesNouveauProduit {
  produitId?: unknown;
  nom?: unknown;
  categorie?: unknown;
  formatLivraison?: unknown;
  formatVente?: unknown;
  prixVente?: unknown;
  prixAchat?: unknown;
  ventesSemaine?: unknown;
  image?: unknown;
  boutiques?: unknown;
}

function texte(v: unknown): string {
  return typeof v === 'string' ? v.trim() : '';
}

/**
 * Crée le produit et son prix dans la liste en vigueur (admin seul).
 * Idempotent sur l'identifiant : un produit déjà existant n'est pas recréé.
 */
export async function creerProduit(prisma: PrismaClient, d: DonneesNouveauProduit) {
  const nom = texte(d.nom);
  const categorie = texte(d.categorie);
  const formatLivraison = texte(d.formatLivraison);
  const formatVente = texte(d.formatVente) || formatLivraison;
  if (nom.length < 2) throw erreurMetier(400, 'Nom du produit requis (2 caractères au moins).');
  if (!categorie) throw erreurMetier(400, 'Type de produit requis.');
  if (!formatLivraison) throw erreurMetier(400, 'Format de livraison requis.');
  const prixVente = d.prixVente;
  const prixAchat = d.prixAchat;
  if (!Number.isInteger(prixVente) || (prixVente as number) < 100) {
    throw erreurMetier(400, 'Prix de vente invalide (entier, 100 FCFA au moins).');
  }
  if (!Number.isInteger(prixAchat) || (prixAchat as number) < 0 || (prixAchat as number) >= (prixVente as number)) {
    throw erreurMetier(400, 'Prix d’achat invalide : il doit être inférieur au prix de vente.');
  }
  const ventesSemaine =
    d.ventesSemaine === undefined || d.ventesSemaine === null ? null : Number(d.ventesSemaine);
  if (ventesSemaine !== null && (!Number.isInteger(ventesSemaine) || ventesSemaine < 0)) {
    throw erreurMetier(400, 'Ventes estimées invalides (entier positif).');
  }
  let boutiques: string[] = [];
  if (d.boutiques !== undefined && d.boutiques !== null) {
    if (!Array.isArray(d.boutiques) || d.boutiques.some((b) => typeof b !== 'string' || b === '')) {
      throw erreurMetier(400, 'Liste de boutiques invalide.');
    }
    boutiques = Array.from(new Set(d.boutiques as string[]));
    if (boutiques.length > 0) {
      const trouvees = await prisma.boutique.count({ where: { id: { in: boutiques } } });
      if (trouvees !== boutiques.length) throw erreurMetier(404, 'Boutique introuvable dans la sélection.');
    }
  }

  const id = texte(d.produitId) || `P${Date.now().toString(36).toUpperCase()}`;
  const existant = await prisma.produit.findUnique({ where: { id } });
  if (existant) {
    if (existant.nom === nom) return { produit: existant, dejaExistant: true };
    throw erreurMetier(409, `L’identifiant ${id} est déjà pris par ${existant.nom}.`);
  }
  const liste = await prisma.listePrix.findFirst({ orderBy: { valideDu: 'desc' } });
  if (!liste) throw erreurMetier(409, 'Aucune liste de prix publiée : publiez une liste avant d’ajouter un produit.');

  const produit = await prisma.produit.create({
    data: {
      id,
      nom,
      categorie,
      formatLivraison,
      formatVente,
      image: texte(d.image) || null,
      boutiques: boutiques.length > 0 ? JSON.stringify(boutiques) : null,
      ventesSemaine,
      prix: {
        create: { listeId: liste.id, prixVente: prixVente as number, prixAchat: prixAchat as number, enStock: true },
      },
    },
  });
  return { produit, dejaExistant: false };
}
