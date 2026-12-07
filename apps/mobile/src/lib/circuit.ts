// ---------------------------------------------------------------------------
// Circuit livreur 0.9.0 (D39) — règles métier pures (testées)
// ---------------------------------------------------------------------------
// Modèle partagé Boutiquier ↔ Admin ↔ Livreur : mêmes statuts, mêmes libellés,
// mêmes transitions partout. Aucune donnée réelle : les règles travaillent
// sur les données EXEMPLE de l'app (quartiers de Bamako, livreurs EXEMPLE).
// ---------------------------------------------------------------------------

import type { Commande, LivraisonConfirmee, MessageLivraison, SignalementLivreur, StatutCommande } from '../data/seed';
import { LIBELLES_STATUT_COMMANDE } from '../data/seed';
import type { LivreurInfo } from '../data/admin';

/** Libellé partagé d'un statut (le même mot pour les trois rôles). */
export function libelleStatut(statut: StatutCommande): string {
  return LIBELLES_STATUT_COMMANDE[statut]?.label ?? statut;
}

/** Ton de pastille partagé d'un statut. */
export function tonStatut(statut: StatutCommande): 'ok' | 'ambre' | 'rouge' | 'bleu' | 'gris' {
  return LIBELLES_STATUT_COMMANDE[statut]?.ton ?? 'gris';
}

/** Transitions autorisées du circuit (machine à états partagée avec le serveur). */
export const TRANSITIONS_CIRCUIT_MOBILE: Record<StatutCommande, StatutCommande[]> = {
  en_attente: ['confirmee'],
  confirmee: ['preparee', 'assignee'],
  preparee: ['assignee'],
  assignee: ['acceptee', 'confirmee', 'echec_livraison'],
  acceptee: ['en_route', 'echec_livraison'],
  en_route: ['livree', 'livree_partielle', 'echec_livraison'],
  livree: [],
  livree_partielle: [],
  echec_livraison: ['confirmee'],
  refusee: [],
  receptionnee: [],
};

export function transitionValide(de: StatutCommande, vers: StatutCommande): boolean {
  return (TRANSITIONS_CIRCUIT_MOBILE[de] ?? []).includes(vers);
}

// --- Assignation (règles métier réelles, données EXEMPLE) -------------------

/** Livreurs proposables pour une commande : disponible + couvre le quartier
 *  + tournée pas pleine. Chaque refus est expliqué (l'admin voit pourquoi). */
export function livreursEligibles(
  infos: LivreurInfo[],
  quartier: string,
  arretsParLivreur: Record<string, number>,
): { nom: string; eligible: boolean; raison?: string }[] {
  return infos.map((info) => {
    if (!info.disponible) return { nom: info.nom, eligible: false, raison: 'Indisponible aujourd’hui' };
    if (!info.quartiers.includes(quartier)) {
      return { nom: info.nom, eligible: false, raison: `Ne couvre pas ${quartier}` };
    }
    const charge = arretsParLivreur[info.nom] ?? 0;
    if (charge >= info.maxArrets) {
      return { nom: info.nom, eligible: false, raison: `Tournée pleine (${charge}/${info.maxArrets} arrêts)` };
    }
    return { nom: info.nom, eligible: true, raison: `Tournée : ${charge}/${info.maxArrets} arrêts` };
  });
}

/** Nombre d'arrêts en cours par livreur (commandes assignées, acceptées ou
 *  en route — ni livrées ni en échec). */
export function chargeParLivreur(commandes: Commande[]): Record<string, number> {
  const charge: Record<string, number> = {};
  for (const c of commandes) {
    if ((c.statut === 'assignee' || c.statut === 'acceptee' || c.statut === 'en_route') && c.livreur) {
      charge[c.livreur] = (charge[c.livreur] ?? 0) + 1;
    }
  }
  return charge;
}

// --- Distances et heures estimées (Bamako, EXEMPLE) -------------------------
// Vol d'oiseau (haversine) à 25 km/h en ville : une estimation affichée
// comme telle, pas un temps de parcours mesuré.

export function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const r = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * r * Math.asin(Math.sqrt(a));
}

/** Durée estimée en minutes (25 km/h en ville, minimum 5 min). */
export function dureeTrajetMinutes(distanceKmValeur: number): number {
  return Math.max(5, Math.round((distanceKmValeur / 25) * 60));
}

/** Heure estimée d'arrivée à partir de maintenant (HH:MM, EXEMPLE). */
export function heureArriveeEstimee(minutes: number, maintenant = new Date()): string {
  const arrivee = new Date(maintenant.getTime() + minutes * 60_000);
  const hh = String(arrivee.getHours()).padStart(2, '0');
  const mm = String(arrivee.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

/** Lien d'itinéraire standard vers la navigation externe du téléphone
 *  (Google Maps, sans clé API — c'est un lien, pas un appel d'API). */
export function lienNavigationExterne(lat: number, lng: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}

// --- Pilotage des livraisons (admin) -----------------------------------------

export interface ResumePilotage {
  enAttente: number;
  validees: number;
  assignees: number;
  acceptees: number;
  enRoute: number;
  livrees: number;
  partielles: number;
  echecs: number;
  /** Commandes assignées que le livreur n'a pas encore acceptées. */
  enAttenteAcceptation: Commande[];
  /** Échecs à replanifier. */
  echecsAReplanifier: Commande[];
  /** Incidents ouverts (signalements du livreur sans livraison). */
  incidents: number;
  /** Espèces : attendu (livraisons espèces) vs encaissé vs remis. */
  especesAttendu: number;
  especesEncaisse: number;
  especesRemis: number;
  especesARapprocher: number;
}

export function resumePilotage(
  commandes: Commande[],
  livraisons: LivraisonConfirmee[],
  signalements: SignalementLivreur[],
  totalRemis: number,
): ResumePilotage {
  const par = (s: StatutCommande) => commandes.filter((c) => c.statut === s).length;
  const especesAttendu = livraisons.filter((l) => l.moyen === 'especes').reduce((s, l) => s + l.montantAttendu, 0);
  const especesEncaisse = livraisons
    .filter((l) => l.moyen === 'especes')
    .reduce((s, l) => s + (l.montantEncaisse ?? 0), 0);
  return {
    enAttente: par('en_attente'),
    validees: par('confirmee') + par('preparee'),
    assignees: par('assignee'),
    acceptees: par('acceptee'),
    enRoute: par('en_route'),
    livrees: par('livree'),
    partielles: par('livree_partielle'),
    echecs: par('echec_livraison'),
    enAttenteAcceptation: commandes.filter((c) => c.statut === 'assignee'),
    echecsAReplanifier: commandes.filter((c) => c.statut === 'echec_livraison'),
    incidents: signalements.filter((s) => !livraisons.some((l) => l.commandeId === s.commandeId)).length,
    especesAttendu,
    especesEncaisse,
    especesRemis: totalRemis,
    especesARapprocher: especesEncaisse - totalRemis,
  };
}

// --- Messagerie ---------------------------------------------------------------

/** Messages d'une livraison, dans l'ordre chronologique. */
export function messagesPourCommande(messages: MessageLivraison[], commandeId: string): MessageLivraison[] {
  return messages.filter((m) => m.commandeId === commandeId);
}

/** Commandes assignées à un livreur, en attente de son acceptation. */
export function commandesRecuesLivreur(commandes: Commande[], livreur: string): Commande[] {
  return commandes.filter((c) => c.statut === 'assignee' && c.livreur === livreur);
}
