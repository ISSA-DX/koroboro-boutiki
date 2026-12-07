// ---------------------------------------------------------------------------
// Moyen de paiement par défaut du boutiquier — Koroboro Boutiki (v0.9.1, D41)
// ---------------------------------------------------------------------------
// Logique PARTAGÉE par les endpoints REST (index.ts) et la synchronisation
// hors ligne (lib/sync.ts) : création de compte boutiquier avec défaut,
// définition du défaut, demande du boutiquier à l'admin et traitement.
// SÉCURITÉ — RÈGLE ABSOLUE : seul l'affichage masqué est accepté et
// stocké (type + labelMasque + derniersChiffres). Une charge contenant
// un numéro complet, un PIN ou un CVV est REFUSÉE (422) par
// validerMoyenDefaut (voir lib/moyens.ts) ; le schéma n'a aucune colonne
// pour ces données.
// ---------------------------------------------------------------------------

import type { PrismaClient } from '@prisma/client';
import { hashCode } from '../auth.js';
import { erreurMetier } from './commandes.js';
import { validerMoyenDefaut, type MoyenDefautValide } from './moyens.js';

export type { MoyenDefautValide };

/** Défaut sérialisé tel que renvoyé par l'API (null = aucun défaut). */
export interface MoyenDefautPublic {
  type: string;
  labelMasque: string;
  derniersChiffres: string;
  moyenId: string | null;
  reseau: string | null;
  titulaire: string | null;
}

export function serialiserMoyenDefaut(boutique: {
  moyenDefautType: string | null;
  moyenDefautLabelMasque: string | null;
  moyenDefautDerniersChiffres: string | null;
  moyenDefautMoyenId: string | null;
}): MoyenDefautPublic | null {
  if (!boutique.moyenDefautType || !boutique.moyenDefautLabelMasque) return null;
  return {
    type: boutique.moyenDefautType,
    labelMasque: boutique.moyenDefautLabelMasque,
    derniersChiffres: boutique.moyenDefautDerniersChiffres ?? '',
    moyenId: boutique.moyenDefautMoyenId,
    reseau: null,
    titulaire: null,
  };
}

/** Vérifie qu'une boutique existe (404 sinon). */
async function boutiqueExistante(prisma: PrismaClient, boutiqueId: string) {
  const boutique = await prisma.boutique.findUnique({ where: { id: boutiqueId } });
  if (!boutique) throw erreurMetier(404, 'Boutique introuvable.');
  return boutique;
}

/**
 * Trouve ou crée le moyen enregistré correspondant au défaut demandé
 * (masqué uniquement). Pour « Espèces », aucun moyen n'est créé.
 * Renvoie l'id du moyen enregistré, ou null pour « Espèces ».
 */
async function moyenPourDefaut(
  prisma: PrismaClient,
  boutiqueId: string,
  defaut: MoyenDefautValide,
): Promise<string | null> {
  if (defaut.type === 'ESPECES') return null;
  if (defaut.moyenId) {
    const existant = await prisma.moyenEnregistre.findUnique({ where: { id: defaut.moyenId } });
    if (!existant) throw erreurMetier(404, 'Moyen de paiement introuvable.');
    if (existant.boutiqueId !== boutiqueId) {
      throw erreurMetier(403, 'Ce moyen de paiement appartient à une autre boutique.');
    }
    if (!existant.actif) throw erreurMetier(400, 'Ce moyen de paiement a été retiré.');
    if (existant.labelMasque !== defaut.labelMasque) {
      throw erreurMetier(400, 'Le moyen par défaut ne correspond pas à un moyen enregistré.');
    }
    return existant.id;
  }
  const memeLabel = await prisma.moyenEnregistre.findFirst({
    where: { boutiqueId, labelMasque: defaut.labelMasque, actif: true },
  });
  if (memeLabel) return memeLabel.id;
  const cree = await prisma.moyenEnregistre.create({
    data: {
      boutiqueId,
      type: defaut.type as 'ORANGE_MONEY' | 'MOOV_MONEY' | 'WAVE' | 'CARTE_BANCAIRE',
      labelMasque: defaut.labelMasque,
      derniersChiffres: defaut.derniersChiffres,
      reseau: defaut.reseau ?? null,
      titulaire: defaut.titulaire ?? null,
    },
  });
  return cree.id;
}

/**
 * Définit le moyen de paiement par défaut d'une boutique (admin, ou
 * boutiquier de sa propre boutique — le contrôle de rôle est fait par
 * l'appelant). La charge est validée ici (masqué uniquement, 422 sur
 * donnée brute).
 */
export async function definirMoyenDefautBoutique(
  prisma: PrismaClient,
  boutiqueId: string,
  charge: Record<string, unknown>,
) {
  await boutiqueExistante(prisma, boutiqueId);
  const { defaut, erreur, statutHttp } = validerMoyenDefaut(charge);
  if (erreur) throw erreurMetier(statutHttp ?? 400, erreur);
  const moyenId = await moyenPourDefaut(prisma, boutiqueId, defaut);
  const miseAJour = await prisma.boutique.update({
    where: { id: boutiqueId },
    data: {
      moyenDefautType: defaut.type,
      moyenDefautLabelMasque: defaut.labelMasque,
      moyenDefautDerniersChiffres: defaut.derniersChiffres,
      moyenDefautMoyenId: moyenId,
    },
  });
  return miseAJour;
}

/** Saisie de création d'un compte boutiquier (admin). */
export interface SaisieCreationBoutiquier {
  /** Id local du mobile (B113…) — repris tel quel quand il est fourni,
   *  pour que les deux côtés parlent de la même boutique. */
  id?: string;
  nom: string;
  gerant: string;
  telephone: string;
  quartier: string;
  adresse: string;
  rccm?: string;
  capacite?: string;
  moyenDefaut: Record<string, unknown>;
}

/**
 * Crée un compte boutiquier (admin) : boutique « EN_ATTENTE » (à
 * approuver ensuite), moyen par défaut choisi à la création (obligatoire
 * — « Espèces » accepté), et compte de connexion (téléphone + code 1234
 * de démonstration, comme les comptes graine). Le téléphone doit être
 * malien (8 chiffres) et libre.
 */
export async function creerBoutiqueAvecDefaut(
  prisma: PrismaClient,
  saisie: SaisieCreationBoutiquier,
) {
  const nom = (saisie.nom || '').trim();
  const gerant = (saisie.gerant || '').trim();
  const chiffres = (saisie.telephone || '').replace(/\D/g, '');
  const local = chiffres.startsWith('223') ? chiffres.slice(3) : chiffres;
  const quartier = (saisie.quartier || '').trim();
  const adresse = (saisie.adresse || '').trim();
  if (nom.length < 2) throw erreurMetier(400, 'Écrivez le nom de la boutique (2 caractères au moins).');
  if (gerant.length < 2) throw erreurMetier(400, 'Écrivez le nom du gérant ou de la gérante (2 caractères au moins).');
  if (!/^\d{8}$/.test(local)) {
    throw erreurMetier(400, 'Écrivez un numéro malien à 8 chiffres pour le compte (ex. 70 00 00 01).');
  }
  if (quartier.length < 2) throw erreurMetier(400, 'Écrivez le quartier de la boutique.');
  if (adresse.length < 2) throw erreurMetier(400, 'Écrivez un repère pour trouver la boutique (ex. près du marché).');
  const { defaut, erreur, statutHttp } = validerMoyenDefaut(saisie.moyenDefaut);
  if (erreur) throw erreurMetier(statutHttp ?? 400, erreur);
  const telephoneComplet = `+223${local}`;
  const existant = await prisma.user.findUnique({ where: { telephone: telephoneComplet } });
  if (existant) throw erreurMetier(409, 'Ce numéro est déjà utilisé par un autre compte.');
  const idDemande = (saisie.id || '').trim();
  if (idDemande) {
    const deja = await prisma.boutique.findUnique({ where: { id: idDemande } });
    if (deja) throw erreurMetier(409, 'Cette boutique existe déjà sur le serveur.');
  }
  const numeros = await prisma.boutique.findMany({ select: { id: true } });
  const max = numeros
    .map((b) => /^B(\d+)$/.exec(b.id)?.[1])
    .filter((n): n is string => n !== undefined)
    .map(Number)
    .reduce((m, n) => Math.max(m, n), 112);
  const id = idDemande || `B${max + 1}`;
  const boutique = await prisma.boutique.create({
    data: {
      id,
      nom,
      gerant,
      telephone: `+223 ${local.replace(/(\d{2})(?=\d)/g, '$1 ')}`,
      quartier,
      adresse,
      rccm: (saisie.rccm || '').trim() || null,
      statut: 'EN_ATTENTE',
      capacite: (saisie.capacite || '').trim() || null,
    },
  });
  const moyenId = await moyenPourDefaut(prisma, id, defaut);
  await prisma.boutique.update({
    where: { id },
    data: {
      moyenDefautType: defaut.type,
      moyenDefautLabelMasque: defaut.labelMasque,
      moyenDefautDerniersChiffres: defaut.derniersChiffres,
      moyenDefautMoyenId: moyenId,
    },
  });
  await prisma.user.create({
    data: {
      telephone: telephoneComplet,
      codeHash: hashCode('1234'),
      role: 'BOUTIQUIER',
      nom: gerant,
      boutiqueId: id,
    },
  });
  return { boutiqueId: id, moyenDefaut: serialiserMoyenDefaut({ ...boutique, moyenDefautType: defaut.type, moyenDefautLabelMasque: defaut.labelMasque, moyenDefautDerniersChiffres: defaut.derniersChiffres, moyenDefautMoyenId: moyenId }) };
}

/**
 * Le boutiquier demande à l'admin de changer son moyen par défaut.
 * Une seule demande en attente par boutique à la fois (409 sinon).
 */
export async function creerDemandeChangement(
  prisma: PrismaClient,
  boutiqueId: string,
  charge: Record<string, unknown>,
) {
  await boutiqueExistante(prisma, boutiqueId);
  const { defaut, erreur, statutHttp } = validerMoyenDefaut(charge);
  if (erreur) throw erreurMetier(statutHttp ?? 400, erreur);
  const boutique = await prisma.boutique.findUnique({ where: { id: boutiqueId } });
  if (boutique?.moyenDefautLabelMasque === defaut.labelMasque) {
    throw erreurMetier(400, 'Ce moyen est déjà votre moyen de paiement par défaut.');
  }
  const enAttente = await prisma.demandeChangementMoyen.findFirst({
    where: { boutiqueId, statut: 'EN_ATTENTE' },
  });
  if (enAttente) {
    throw erreurMetier(409, 'Une demande est déjà en attente chez l’admin — attendez sa réponse avant d’en envoyer une autre.');
  }
  return prisma.demandeChangementMoyen.create({
    data: {
      boutiqueId,
      type: defaut.type,
      labelMasque: defaut.labelMasque,
      derniersChiffres: defaut.derniersChiffres,
      moyenId: defaut.moyenId ?? null,
      reseau: defaut.reseau ?? null,
      titulaire: defaut.titulaire ?? null,
    },
  });
}

/**
 * L'admin traite une demande de changement de moyen par défaut :
 * « APPLIQUER » change le défaut de la boutique, « REFUSER » exige un
 * motif (visible par le boutiquier). Une demande déjà traitée est
 * refusée (409).
 */
export async function traiterDemandeChangement(
  prisma: PrismaClient,
  demandeId: string,
  decision: string,
  motifRefus?: string,
  traitePar?: string,
) {
  const demande = await prisma.demandeChangementMoyen.findUnique({ where: { id: demandeId } });
  if (!demande) throw erreurMetier(404, 'Demande introuvable.');
  if (demande.statut !== 'EN_ATTENTE') throw erreurMetier(409, 'Cette demande a déjà été traitée par l’admin.');
  if (decision === 'REFUSER' && !(motifRefus || '').trim()) {
    throw erreurMetier(400, 'Écrivez le motif du refus (le boutiquier le verra).');
  }
  if (decision !== 'APPLIQUER' && decision !== 'REFUSER') {
    throw erreurMetier(400, 'Décision invalide (APPLIQUER ou REFUSER).');
  }
  if (decision === 'APPLIQUER') {
    await definirMoyenDefautBoutique(prisma, demande.boutiqueId, {
      type: demande.type,
      labelMasque: demande.labelMasque,
      derniersChiffres: demande.derniersChiffres,
      moyenId: demande.moyenId ?? undefined,
      reseau: demande.reseau ?? undefined,
      titulaire: demande.titulaire ?? undefined,
    });
  }
  return prisma.demandeChangementMoyen.update({
    where: { id: demandeId },
    data: {
      statut: decision === 'APPLIQUER' ? 'APPLIQUEE' : 'REFUSEE',
      motifRefus: decision === 'REFUSER' ? (motifRefus || '').trim() : null,
      traiteLe: new Date(),
      traitePar: traitePar ?? null,
    },
  });
}

/** Sérialisation d'une demande pour l'API (avec le nom de la boutique). */
export function serialiserDemande(
  demande: {
    id: string;
    boutiqueId: string;
    type: string;
    labelMasque: string;
    derniersChiffres: string;
    moyenId: string | null;
    reseau: string | null;
    titulaire: string | null;
    statut: string;
    motifRefus: string | null;
    creeLe: Date;
    traiteLe: Date | null;
    traitePar: string | null;
  },
  boutiqueNom?: string,
) {
  return {
    id: demande.id,
    boutiqueId: demande.boutiqueId,
    boutiqueNom: boutiqueNom ?? demande.boutiqueId,
    type: demande.type,
    labelMasque: demande.labelMasque,
    derniersChiffres: demande.derniersChiffres,
    moyenId: demande.moyenId,
    reseau: demande.reseau,
    titulaire: demande.titulaire,
    statut: demande.statut,
    motifRefus: demande.motifRefus,
    creeLe: demande.creeLe,
    traiteLe: demande.traiteLe,
    traitePar: demande.traitePar,
  };
}
