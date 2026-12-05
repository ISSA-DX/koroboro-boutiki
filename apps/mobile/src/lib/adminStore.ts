// ---------------------------------------------------------------------------
// État admin persistant (localStorage) — Koroboro Boutiki (phase 2)
// ---------------------------------------------------------------------------
// Séparé du store général (lib/store.ts) : l'admin travaille en ligne
// uniquement — aucune file hors ligne côté admin (décision phase 2). Les
// actions admin sont bloquées sans internet dans les écrans, jamais mises
// en file. Les commandes du boutiquier (magasin.etat.commandes) restent la
// source de vérité pour les commandes créées côté boutiquier ; ce store ne
// conserve que les décisions admin (statuts, tournées, prix, litiges…).
// ---------------------------------------------------------------------------

import { useState } from 'react';
import type { Commande, StatutCommande, Visite } from '../data/seed';
import { LISTE_PRIX, PRODUITS } from '../data/seed';
import type { Cout, Litige, PublicationPrix } from '../data/admin';
import { COMMANDES_ADMIN_GRAINE, COUTS_EXEMPLE, JOURNAL_PRIX_GRAINE, LITIGES_GRAINE } from '../data/admin';

export interface ArretTournee {
  commandeId: string;
  boutiqueNom: string;
  quartier: string;
  montant: number;
  lignes: { produitId: string; nom: string; quantite: number }[];
}

export interface TourneeCreee {
  id: string;
  jour: string;
  livreur: string;
  grossiste: string;
  arrets: ArretTournee[];
  total: number;
}

export interface PrixReference {
  vente: number;
  achat: number;
}

export interface EtatAdmin {
  /** Brouillon de prix (modifié par l'admin, invisible du boutiquier). */
  brouillon: Record<string, PrixReference>;
  /** Prix publiés (seuls visibles par le boutiquier). */
  publie: Record<string, PrixReference>;
  /** Ruptures signalées par l'admin (par référence). */
  rupture: Record<string, boolean>;
  validiteDu: string;
  validiteAu: string;
  journalPrix: PublicationPrix[];
  /** Décisions admin sur les commandes (par id) : validation / refus. */
  statuts: Record<string, StatutCommande>;
  livreurCommande: Record<string, string>;
  grossisteCommande: Record<string, string>;
  motifRefus: Record<string, string>;
  /** Commande → tournée qui la prend en charge. */
  affectations: Record<string, string>;
  tournees: TourneeCreee[];
  prochaineTournee: number;
  /** Boutiques approuvées par l'admin (ex. B112 en attente). */
  boutiquesApprouvees: string[];
  /** Visites planifiées par l'admin (en plus des visites graine). */
  visitesPlanifiees: Visite[];
  couts: Cout[];
  litiges: Litige[];
  /** Notifications admin marquées comme lues (par id). */
  notifsLues: string[];
}

const CLE = 'koroboro-boutiki-admin-v1';

function prixInitiaux(): Record<string, PrixReference> {
  const out: Record<string, PrixReference> = {};
  PRODUITS.forEach((p) => {
    out[p.id] = { vente: p.prixVente, achat: p.prixAchat };
  });
  return out;
}

function etatInitial(): EtatAdmin {
  return {
    brouillon: prixInitiaux(),
    publie: prixInitiaux(),
    rupture: {},
    validiteDu: LISTE_PRIX.valideDu,
    validiteAu: LISTE_PRIX.valideAu,
    journalPrix: JOURNAL_PRIX_GRAINE,
    statuts: {},
    livreurCommande: {},
    grossisteCommande: {},
    motifRefus: {},
    affectations: {},
    tournees: [],
    prochaineTournee: 1,
    boutiquesApprouvees: [],
    visitesPlanifiees: [],
    couts: COUTS_EXEMPLE,
    litiges: LITIGES_GRAINE,
    notifsLues: [],
  };
}

function charger(): EtatAdmin {
  try {
    const brut = localStorage.getItem(CLE);
    if (!brut) return etatInitial();
    const lu = JSON.parse(brut) as Partial<EtatAdmin>;
    const base = etatInitial();
    return {
      ...base,
      ...lu,
      brouillon: { ...base.brouillon, ...(lu.brouillon ?? {}) },
      publie: { ...base.publie, ...(lu.publie ?? {}) },
      rupture: lu.rupture ?? {},
      journalPrix: lu.journalPrix ?? base.journalPrix,
      statuts: lu.statuts ?? {},
      livreurCommande: lu.livreurCommande ?? {},
      grossisteCommande: lu.grossisteCommande ?? {},
      motifRefus: lu.motifRefus ?? {},
      affectations: lu.affectations ?? {},
      tournees: lu.tournees ?? [],
      boutiquesApprouvees: lu.boutiquesApprouvees ?? [],
      visitesPlanifiees: lu.visitesPlanifiees ?? [],
      couts: lu.couts ?? base.couts,
      litiges: lu.litiges ?? base.litiges,
      notifsLues: lu.notifsLues ?? [],
    };
  } catch {
    return etatInitial();
  }
}

function sauver(etat: EtatAdmin) {
  try {
    localStorage.setItem(CLE, JSON.stringify(etat));
  } catch {
    // Stockage plein ou indisponible : l'app reste utilisable en mémoire.
  }
}

/** Toutes les commandes visibles par l'admin : celles du magasin (créées
 *  par les boutiquiers) + les commandes graine admin, avec les statuts
 *  décidés par l'admin appliqués. Les commandes graine admin ne sont
 *  jamais écrites dans le magasin : le boutiquier ne voit que les siennes. */
export function fusionnerCommandes(
  commandesMagasin: Commande[],
  admin: EtatAdmin,
): Commande[] {
  const vues = new Map<string, Commande>();
  COMMANDES_ADMIN_GRAINE.forEach((c) => vues.set(c.id, c));
  commandesMagasin.forEach((c) => vues.set(c.id, c));
  return [...vues.values()].map((c) => {
    const statut = admin.statuts[c.id];
    if (!statut) return c;
    return {
      ...c,
      statut,
      livreur: admin.livreurCommande[c.id] ?? c.livreur,
      grossiste: admin.grossisteCommande[c.id] ?? c.grossiste,
    };
  });
}

/** Prix publié d'une référence (ce que voit le boutiquier). Point de
 *  branchement pour le catalogue boutiquier : seule la publication change
 *  ce prix — le brouillon n'est jamais servi ici. */
export function prixPublie(produitId: string, admin: EtatAdmin): PrixReference {
  const publie = admin.publie[produitId];
  if (publie) return publie;
  const produit = PRODUITS.find((p) => p.id === produitId);
  return { vente: produit?.prixVente ?? 0, achat: produit?.prixAchat ?? 0 };
}

export function useAdmin() {
  const [etat, setEtat] = useState<EtatAdmin>(charger);

  function mettreAJour(patch: Partial<EtatAdmin>) {
    setEtat((e) => {
      const maj = { ...e, ...patch };
      sauver(maj);
      return maj;
    });
  }

  function reinitialiserDonneesAdmin() {
    const frais = etatInitial();
    setEtat(frais);
    sauver(frais);
  }

  return { etat, mettreAJour, reinitialiserDonneesAdmin };
}
