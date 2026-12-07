// ---------------------------------------------------------------------------
// Moteur de synchronisation mobile <-> serveur — Koroboro Boutiki (phase 2)
// ---------------------------------------------------------------------------
// Protocole (détail : docs/SYNC.md) :
//   PUSH — la file d'actions hors ligne s'envoie UNE PAR UNE, dans l'ordre
//   (FIFO), sur POST /api/sync. Chaque action porte une `idempotenceKey`
//   unique : le serveur ne l'exécute qu'une fois, un renvoi après échec
//   ne crée jamais de doublon. Une action en erreur n'arrête pas les
//   suivantes ; elle est retentée à la prochaine synchronisation.
//   PULL — GET /api/sync/pull récupère les données à jour (prix publiés,
//   commandes validées, tournées) avec l'horodatage du serveur.
//   Le cahier de crédit reste 100 % local : sa synchronisation ne sert
//   qu'à la sauvegarde, visible par le boutiquier propriétaire seul.
// ---------------------------------------------------------------------------

import type { Commande, MessageLivraison, MoyenPaiement, Promotion, Role, StatutCommande } from '../data/seed';
import { appelApi, type ContexteAppel, type SessionMobile } from './api';
import { formaterDate } from './format';

export interface ActionASynchroniser {
  /** Clé d'idempotence (unique, générée par le mobile). */
  id: string;
  type: string;
  resume: string;
  /** Charge utile envoyée au serveur (absente = action locale seulement). */
  charge?: unknown;
}

export interface ResultatEnvoi {
  ok: boolean;
  dejaExistante: boolean;
  message: string;
}

export function contextePour(session: SessionMobile | null, role: Role | null, boutiqueId: string): ContexteAppel {
  return session ? { session } : { roleDev: role ?? undefined, boutiqueDev: boutiqueId };
}

/** Envoie UNE action au serveur (POST /api/sync). */
export async function envoyerUneAction(
  action: ActionASynchroniser,
  ctx: ContexteAppel,
): Promise<ResultatEnvoi> {
  const r = await appelApi<{
    idempotenceKey: string;
    type: string;
    statut: 'ok' | 'erreur';
    dejaExistante?: boolean;
    message: string;
  }>('/sync', {
    methode: 'POST',
    corps: { idempotenceKey: action.id, type: action.type, payload: action.charge ?? {} },
    ctx,
  });
  return { ok: r.statut === 'ok', dejaExistante: r.dejaExistante ?? false, message: r.message };
}

// --- Données tirées du serveur (pull) ----------------------------------------

interface CommandeServeur {
  id: string;
  boutiqueId: string;
  boutique?: { nom?: string };
  boutiqueNom?: string;
  quartier: string;
  lignes: { produitId: string; produit?: { nom?: string }; nom?: string; quantite: number; prix: number; prixAvantPromotion?: number; promotionId?: string }[];
  total: number;
  /** Total avant remises (v0.9.0). */
  sousTotal?: number;
  /** Remise totale des promotions (v0.9.0). */
  remise?: number;
  promotionsAppliquees?: { promotionId: string; produitId: string; remise: number }[];
  paiement: string;
  statut: string;
  grossiste?: string | null;
  livreur?: string | null;
  creeLe: string;
  statutPaiement?: string;
  montantAEncaisser?: number;
  paiementLibelle?: string;
  /** v0.9.0 (circuit livreur, D39) : montant encaissé + motifs (écart, échec). */
  montantEncaisse?: number | null;
  motifEcart?: string | null;
  motifEchec?: string | null;
}

/** Message du fil d'une livraison, tel que renvoyé par le serveur. */
export interface MessageServeur {
  id: string;
  commandeId: string;
  auteurRole: string;
  auteurNom: string;
  texte: string;
  creeLe: string;
}

export function messageServeurVersMobile(m: MessageServeur): MessageLivraison {
  const role = m.auteurRole === 'ADMIN' ? 'admin' : m.auteurRole === 'LIVREUR' ? 'livreur' : 'boutiquier';
  return {
    id: m.id,
    commandeId: m.commandeId,
    auteurRole: role,
    auteurNom: m.auteurNom,
    texte: m.texte,
    creeLe: formaterDate(new Date(m.creeLe)),
    envoye: true,
  };
}

export interface PrixServeur {
  id: string;
  nom: string;
  categorie: string;
  formatLivraison: string;
  formatVente: string;
  image: string | null;
  enStock: boolean;
  prixVente: number;
  prixAchat?: number;
  /** v0.5.0 : boutiques qui voient le produit (absent ou vide = toutes). */
  boutiques?: string[] | null;
  ventesSemaine?: number | null;
}

export interface AllocationServeur {
  id: string;
  boutiqueId: string;
  boutiqueNom: string;
  quartier: string;
  lignes: { produitId: string; nom: string; quantite: number }[];
  jour: string;
  livreur: string;
  grossiste: string;
  statut: string;
}

export interface InventaireServeur {
  boutiqueId: string;
  stock: Record<string, number>;
  ventesJour: { produitId: string; quantite: number }[];
}

export interface DonneesServeur {
  serveurHorodatage: string;
  listePrix: { id: string; label: string; valideDu: string; valideAu: string; publieLe: string } | null;
  prix: PrixServeur[];
  commandes: Commande[];
  /** Montants à encaisser par commande (0 si déjà payée en mobile money). */
  aEncaisser: Record<string, number>;
  tournees: unknown[];
  /** Allocations décidées par l'admin (v0.3.0). */
  allocations: AllocationServeur[];
  /** Inventaire temps réel par boutique (v0.4.0) : stock + ventes du jour.
   *  Admin : toutes les boutiques ; boutiquier : la sienne seulement. */
  inventaire?: InventaireServeur[];
  /** Promotions actives du serveur (v0.9.0) — le catalogue applique
   *  celles-ci quand elles sont tirées, sinon les promotions locales
   *  de l'admin. */
  promotions?: Promotion[];
  /** v0.9.0 (circuit livreur, D39) : messages des fils de livraison
   *  visibles pour le rôle. */
  messages?: MessageLivraison[];
}

function moyenServeurVersMobile(moyen: string): MoyenPaiement {
  switch (moyen) {
    case 'ORANGE_MONEY':
      return 'orange_money';
    case 'MOOV_MONEY':
      return 'moov_money';
    case 'WAVE':
      return 'wave';
    case 'CARTE_BANCAIRE':
      return 'carte_bancaire';
    default:
      return 'especes';
  }
}

function statutServeurVersMobile(statut: string): StatutCommande {
  switch (statut) {
    case 'EN_ATTENTE':
      return 'en_attente';
    case 'PREPAREE':
      return 'preparee';
    case 'ASSIGNEE':
      return 'assignee';
    case 'ACCEPTEE':
      return 'acceptee';
    case 'EN_ROUTE':
      return 'en_route';
    case 'LIVREE':
      return 'livree';
    case 'LIVREE_PARTIELLE':
      return 'livree_partielle';
    case 'ECHEC_LIVRAISON':
      return 'echec_livraison';
    default:
      return 'confirmee';
  }
}

export function commandeServeurVersMobile(c: CommandeServeur): Commande {
  return {
    id: c.id,
    boutiqueId: c.boutiqueId,
    boutiqueNom: c.boutique?.nom ?? c.boutiqueNom ?? c.boutiqueId,
    quartier: c.quartier,
    lignes: c.lignes.map((l) => ({
      produitId: l.produitId,
      nom: l.produit?.nom ?? l.nom ?? l.produitId,
      quantite: l.quantite,
      prix: l.prix,
      ...(l.prixAvantPromotion !== undefined ? { prixAvantPromotion: l.prixAvantPromotion } : {}),
      ...(l.promotionId ? { promotionId: l.promotionId } : {}),
    })),
    total: c.total,
    ...(c.sousTotal !== undefined ? { sousTotal: c.sousTotal } : {}),
    ...(c.remise !== undefined ? { remise: c.remise } : {}),
    ...(c.promotionsAppliquees ? { promotionsAppliquees: c.promotionsAppliquees } : {}),
    paiement: moyenServeurVersMobile(c.paiement),
    statut: statutServeurVersMobile(c.statut),
    grossiste: c.grossiste ?? 'Grossiste Exemple',
    livreur: c.livreur ?? 'Livreur Exemple',
    creeLe: formaterDate(new Date(c.creeLe)),
    ...(c.montantEncaisse !== undefined && c.montantEncaisse !== null ? { montantEncaisse: c.montantEncaisse } : {}),
    ...(c.motifEcart ? { motifEcart: c.motifEcart } : {}),
    ...(c.motifEchec ? { motifEchec: c.motifEchec } : {}),
  };
}

/** Tire les données à jour du serveur (GET /api/sync/pull). */
export async function tirerDonnees(ctx: ContexteAppel): Promise<DonneesServeur> {
  const r = await appelApi<{
    serveurHorodatage: string;
    listePrix: DonneesServeur['listePrix'];
    prix: PrixServeur[];
    commandes: CommandeServeur[];
    tournees: unknown[];
    allocations?: AllocationServeur[];
    inventaire?: InventaireServeur[];
    promotions?: Promotion[];
    messages?: MessageServeur[];
  }>('/sync/pull', { ctx });
  const aEncaisser: Record<string, number> = {};
  for (const c of r.commandes) {
    aEncaisser[c.id] = c.montantAEncaisser ?? c.total;
  }
  return {
    serveurHorodatage: r.serveurHorodatage,
    listePrix: r.listePrix,
    prix: r.prix,
    commandes: r.commandes.map(commandeServeurVersMobile),
    aEncaisser,
    tournees: r.tournees,
    allocations: r.allocations ?? [],
    inventaire: (r.inventaire ?? []).map((inv) => ({
      boutiqueId: inv.boutiqueId,
      stock: inv.stock ?? {},
      ventesJour: (inv.ventesJour ?? []).map((v) => ({ produitId: v.produitId, quantite: v.quantite })),
    })),
    promotions: r.promotions ?? [],
    messages: (r.messages ?? []).map(messageServeurVersMobile),
  };
}
