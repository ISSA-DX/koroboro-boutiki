// ---------------------------------------------------------------------------
// Catalogue — produits ajoutés par l'admin (0.4.2)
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
import { validerImageProduit } from './operations098.js';
import { MONTANT_MAX_FCFA, QUANTITE_MAX, TEXTE_COURT_MAX } from './securite.js';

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

/** Texte plafonné (v0.9.0, D37) : un champ ne doit jamais accepter une chaîne sans limite. */
function textePlafonne(v: unknown, max: number): string {
  return texte(v).slice(0, max);
}

/** 0.9.8 : photo produit validée (data-URL bornée ou référence) — jamais
 *  tronquée en silence comme l'ancien plafond de 500 caractères. */
function imageValidee(v: unknown): string | null {
  const r = validerImageProduit(v);
  if (r.erreur) throw erreurMetier(422, r.erreur);
  return r.valeur ?? null;
}

/**
 * Crée le produit et son prix dans la liste en vigueur (admin seul).
 * Idempotent sur l'identifiant : un produit déjà existant n'est pas recréé.
 */
export async function creerProduit(prisma: PrismaClient, d: DonneesNouveauProduit) {
  const nom = textePlafonne(d.nom, TEXTE_COURT_MAX);
  const categorie = textePlafonne(d.categorie, 80);
  const formatLivraison = textePlafonne(d.formatLivraison, 80);
  const formatVente = textePlafonne(d.formatVente, 80) || formatLivraison;
  if (nom.length < 3) throw erreurMetier(400, 'Nom du produit requis (3 caractères au moins).');
  if (!categorie) throw erreurMetier(400, 'Type de produit requis.');
  if (!formatLivraison) throw erreurMetier(400, 'Format de livraison requis.');
  const prixVente = d.prixVente;
  const prixAchat = d.prixAchat;
  if (!Number.isInteger(prixVente) || (prixVente as number) < 1000 || (prixVente as number) > MONTANT_MAX_FCFA) {
    throw erreurMetier(400, 'Prix de vente invalide (entier, 1 000 FCFA au moins).');
  }
  if (
    !Number.isInteger(prixAchat) ||
    (prixAchat as number) < 0 ||
    (prixAchat as number) > MONTANT_MAX_FCFA ||
    (prixAchat as number) >= (prixVente as number)
  ) {
    throw erreurMetier(400, 'Prix d’achat invalide : il doit être inférieur au prix de vente.');
  }
  const ventesSemaine =
    d.ventesSemaine === undefined || d.ventesSemaine === null ? null : Number(d.ventesSemaine);
  if (ventesSemaine !== null && (!Number.isInteger(ventesSemaine) || ventesSemaine < 0 || ventesSemaine > QUANTITE_MAX)) {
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

  const id = textePlafonne(d.produitId, 60) || `P${Date.now().toString(36).toUpperCase()}`;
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
      image: imageValidee(d.image),
      boutiques: boutiques.length > 0 ? JSON.stringify(boutiques) : null,
      ventesSemaine,
      prix: {
        create: { listeId: liste.id, prixVente: prixVente as number, prixAchat: prixAchat as number, enStock: true },
      },
    },
  });
  return { produit, dejaExistant: false };
}

// --- Phase 2 : modification complète et retrait -----------------------------

/**
 * Modifie la fiche d'un produit (admin seul) : nom, type, formats, photo,
 * ventes estimées, boutiques. Les prix passent par la publication d'une
 * liste datée (POST /api/prix/publier), pas par ici.
 */
export async function modifierProduit(prisma: PrismaClient, id: string, d: DonneesNouveauProduit) {
  const existant = await prisma.produit.findUnique({ where: { id } });
  if (!existant) throw erreurMetier(404, 'Produit introuvable.');
  const data: Record<string, unknown> = {};
  if (d.nom !== undefined) {
    const nom = textePlafonne(d.nom, TEXTE_COURT_MAX);
    if (nom.length < 3) throw erreurMetier(400, 'Nom du produit requis (3 caractères au moins).');
    data.nom = nom;
  }
  if (d.categorie !== undefined) {
    const categorie = textePlafonne(d.categorie, 80);
    if (!categorie) throw erreurMetier(400, 'Type de produit requis.');
    data.categorie = categorie;
  }
  if (d.formatLivraison !== undefined) {
    const f = textePlafonne(d.formatLivraison, 80);
    if (!f) throw erreurMetier(400, 'Format de livraison requis.');
    data.formatLivraison = f;
  }
  if (d.formatVente !== undefined) {
    data.formatVente = textePlafonne(d.formatVente, 80) || String(data.formatLivraison ?? existant.formatLivraison);
  }
  if (d.image !== undefined) data.image = imageValidee(d.image);
  if (d.ventesSemaine !== undefined && d.ventesSemaine !== null) {
    const v = Number(d.ventesSemaine);
    if (!Number.isInteger(v) || v < 0 || v > QUANTITE_MAX) throw erreurMetier(400, 'Ventes estimées invalides (entier positif).');
    data.ventesSemaine = v;
  }
  if (d.boutiques !== undefined) {
    if (d.boutiques !== null && (!Array.isArray(d.boutiques) || d.boutiques.some((b) => typeof b !== 'string' || b === ''))) {
      throw erreurMetier(400, 'Liste de boutiques invalide.');
    }
    const boutiques = Array.from(new Set((d.boutiques as string[] | null) ?? []));
    if (boutiques.length > 0) {
      const trouvees = await prisma.boutique.count({ where: { id: { in: boutiques } } });
      if (trouvees !== boutiques.length) throw erreurMetier(404, 'Boutique introuvable dans la sélection.');
    }
    data.boutiques = boutiques.length > 0 ? JSON.stringify(boutiques) : null;
  }
  if (Object.keys(data).length === 0) throw erreurMetier(400, 'Aucun champ à modifier.');
  return prisma.produit.update({ where: { id }, data });
}

/**
 * Retire un produit du catalogue (actif = false) ou l'y remet. Rien n'est
 * effacé : les commandes passées gardent leurs lignes.
 */
export async function retirerProduit(prisma: PrismaClient, id: string, retire: boolean) {
  const existant = await prisma.produit.findUnique({ where: { id } });
  if (!existant) throw erreurMetier(404, 'Produit introuvable.');
  return prisma.produit.update({ where: { id }, data: { actif: !retire } });
}
