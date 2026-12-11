// ---------------------------------------------------------------------------
// Persistance locale + file d'actions hors ligne — Koroboro Boutiki
// ---------------------------------------------------------------------------
// Principe CDC §9 : hors ligne d'abord. Le catalogue, les prix et les statuts
// se consultent sans réseau. Toute action faite sans réseau est mise dans une
// file visible (« en attente d'envoi ») puis envoyée au retour du réseau,
// sans doublon et sans écraser une donnée en silence.
// Le cahier de crédit est 100 % local ; la synchronisation ne sert qu'à la
// sauvegarde. En phase 2, la file est RÉELLE : les actions avec une charge
// utile partent une par une (FIFO) sur POST /api/sync avec une clé
// d'idempotence (docs/SYNC.md), puis les données à jour sont tirées du
// serveur (GET /api/sync/pull). Les actions sans charge utile restent
// locales (ex. écriture du cahier) et passent « envoyées » comme
// sauvegarde locale.
// ---------------------------------------------------------------------------

import { useEffect, useRef, useState } from 'react';
import type {
  Boutique,
  Commande,
  CompteAjoute,
  CompteTerrainAjoute,
  CreditClient,
  DemandeChangementMoyen,
  DemandeInscription,
  DiagnosticAnimateur,
  EcartReception,
  JournalCredit,
  LivraisonConfirmee,
  MessageLivraison,
  MotifMouvement,
  MouvementStock,
  MoyenDefaut,
  MoyenEnregistre,
  NotificationBoutiquier,
  RemiseCaisse,
  Role,
  SaisieBoutiquier,
  SignalementLivreur,
  TourneePassee,
  TransactionRegistre,
  TypeMouvement,
  VenteJourLocal,
  Visite,
} from '../data/seed';
import {
  BOUTIQUES,
  COMMANDES_GRAINE,
  COMPTES_TEST,
  CREDITS_GRAINE,
  JOURNAL_CREDIT_GRAINE,
  MESSAGES_GRAINE,
  MOYEN_DEFAUT_ESPECES,
  MOUVEMENTS_GRAINE,
  MOYENS_ENREGISTRES_EXEMPLE,
  NOTIFICATIONS_GRAINE,
  PRODUITS,
  REGISTRE_TRANSACTIONS_EXEMPLE,
  TOURNEES_PASSEES,
  VISITES_GRAINE,
  jourISO,
  normaliserBoutique,
  normaliserTelephone,
  resteARemettre,
  validerMoyenDefaut,
} from '../data/seed';
import { libelleStatut } from './circuit';
import { fcfa, formaterDate } from './format';
import type { SessionMobile } from './api';
import { contextePour, envoyerUneAction, tirerDonnees, type DonneesServeur } from './sync';
import { fusionnerProduitsServeur, produitsDeLaBoutique } from './catalogue';
import { fusionnerAllocationsServeur } from './adminStore';
import type { Allocation } from '../data/admin';

export { formaterDate };

export type StatutAction = 'en_attente' | 'envoye' | 'erreur';

export interface ActionFile {
  id: string;
  type: string;
  resume: string;
  statut: StatutAction;
  creeLe: string;
  /** Charge utile envoyée au serveur (absente = action locale seulement). */
  charge?: unknown;
}

export interface EtatLocal {
  role: Role | null;
  /** Numéro de téléphone de l'utilisateur connecté (local, 8 chiffres). */
  telephone: string;
  boutiqueId: string;
  commandes: Commande[];
  credits: CreditClient[];
  journalCredit: JournalCredit[];
  /** Panier en cours (produitId -> quantité). */
  panier: Record<string, number>;
  /** Prochain numéro de commande (KB-2026-XXXX). */
  nextOrderSeq: number;
  /** Nombre de réachats « Recommander » (signal pilote J+90). */
  reorderCount: number;
  /** Stock constaté par produit (quantités, jamais de montants). */
  stocks: Record<string, number>;
  mouvements: MouvementStock[];
  /** Ventes du jour enregistrées par le boutiquier (v0.4.0) — la plus
   *  récente d'abord, 200 au maximum. Sert à « Mon inventaire » et au
   *  tableau de bord admin (même helper, mêmes chiffres). */
  ventesJour: VenteJourLocal[];
  notifications: NotificationBoutiquier[];
  ecartsReception: EcartReception[];
  /* --- Écrans métier livreur / animateur (phase 2) -------------------------
     Ces listes sont la source locale que l'admin lira ensuite (A07/A13 pour
     les signalements, A09 pour les diagnostics, A11 pour les écarts
     d'encaissement). Chaque enregistrement est aussi tracé dans `file`
     (enregistrerAction) pour la synchronisation au retour du réseau.
     NOTE (charges POST /api/sync, phase finale) : les actions de terrain
     du livreur et de l'animateur portent désormais leur charge utile —
     'livraison' {commandeId, moyen, montantEncaisse?, motifEcart?,
     partielle?} (v0.9.0 : le flag `partielle` dit si des produits manquent),
     'signalement' {commandeId?, type, message}, 'diagnostic'
     {boutiqueId, produitsManquants, note?} et 'visite' {visiteId} pour
     les visites graine V1–V4 (ids alignés côté serveur, voir
     server/src/seed.ts). Restent locales sans charge : visite reportée
     (le serveur n'a pas d'état « reportée »), visite planifiée par
     l'animateur (pas d'endpoint de création) et action 'tournee'
     (démarrage/fin de tournée, pas de type serveur). */
  /** Diagnostics des manques de l'animateur (N04) — visibles par l'admin (A09). */
  diagnostics: DiagnosticAnimateur[];
  /** Visites marquées faites / reportées par l'animateur (ids de VISITES_GRAINE ou ajoutées). */
  visitesFaites: string[];
  visitesReportees: string[];
  /** Visites planifiées par l'animateur lui-même (N02). */
  visitesAjoutees: Visite[];
  /** Livraisons confirmées par le livreur (L02) — espèces et mobile money. */
  livraisons: LivraisonConfirmee[];
  /** Signalements de problème du livreur (L03) — visibles par l'admin. */
  signalements: SignalementLivreur[];
  /** Tournée du jour démarrée par le livreur (L01). */
  tourneeDemarree: boolean;
  /** Date/heure de fin de la tournée du jour (L01), null tant qu'elle court. */
  tourneeTermineeLe: string | null;
  /** Tournées passées du livreur (L04, v0.6.0) : graine EXEMPLE + tournées
   *  terminées archivées (la tournée du jour y entre quand elle est
   *  terminée). */
  tourneesPassees: TourneePassee[];
  /** Remises d'espèces du livreur à l'admin (v0.6.0, caisse du jour). */
  remisesCaisse: RemiseCaisse[];
  /** Moyens de paiement enregistrés par le boutiquier (v0.9.0), par
   *  boutique — AFFICHAGE MASQUÉ UNIQUEMENT (2 derniers chiffres pour
   *  un téléphone, 4 pour une carte). Aucun numéro complet, aucun PIN,
   *  aucun CVV n'est jamais stocké ici. */
  moyensEnregistres: Record<string, MoyenEnregistre[]>;
  /** Registre des transactions (v0.9.0) : chaque opération d'argent y
   *  laisse une trace (référence, montant, statut, journal d'audit).
   *  En démo, le registre est tenu localement ; en production, le
   *  serveur en est la seule source. Jamais de nom de client. */
  registreTransactions: TransactionRegistre[];
  /** v0.9.0 (circuit livreur, D39) : fils de discussion des livraisons
   *  (livreur ↔ admin ↔ boutiquier de la commande). */
  messagesLivraison: MessageLivraison[];
  /** Boutiques du réseau (v0.9.1, D41) : graine EXEMPLE + comptes
   *  boutiquiers créés par l'admin (statut « en_attente » jusqu'à
   *  approbation). Le moyen de paiement par défaut vit sur la boutique. */
  boutiques: Boutique[];
  /** Demandes de changement de moyen de paiement par défaut (v0.9.1,
   *  D41) : le boutiquier demande, l'admin applique ou refuse. */
  demandesChangementMoyen: DemandeChangementMoyen[];
  /** Comptes boutiquiers créés par l'admin en démonstration (v0.9.1,
   *  D41) : connexion par téléphone + code 1234, une fois la boutique
   *  approuvée (voir screens/Connexion.tsx). */
  comptesAjoutes: CompteAjoute[];
  /** Demandes d'inscription d'un nouveau compte (v0.9.3, D46) : la
   *  personne s'inscrit elle-même depuis l'écran de connexion ; l'admin
   *  approuve ou refuse (section « Comptes en attente »). Aucun compte
   *  actif sans validation admin. */
  demandesInscription: DemandeInscription[];
  /** Comptes livreur / animateur créés par l'admin en démonstration
   *  (v0.9.3, D46) : connexion par téléphone + code personnel attribué
   *  par l'admin à l'approbation de la demande d'inscription. */
  comptesTerrainAjoutes: CompteTerrainAjoute[];
  /** Date/heure de la dernière synchronisation (affichée sur chaque écran). */
  derniereSynchro: string | null;
  file: ActionFile[];
  /** Bascule de démonstration : force le mode hors ligne même avec réseau. */
  horsLigneForce: boolean;
  /** Session téléphone + code (null en mode démo). */
  session: SessionMobile | null;
  /** Nom de la personne connectée (v0.9.1, D42) : vient de la session
   *  serveur (`session.nom`) ou du compte de démonstration ; c'est lui
   *  qui cloisonne les données du livreur (tournée, commandes, caisse,
   *  historique). Null quand aucun nom n'est connu (anciennes sessions). */
  nomConnecte: string | null;
  /** Vrai quand l'écran de choix libre du rôle (mode démo) est affiché. */
  modeDemo: boolean;
  /** Dernières données tirées du serveur (prix, commandes, tournées). */
  donneesServeur: DonneesServeur | null;
  /** Dernier message d'erreur de synchronisation, le cas échéant. */
  derniereErreurSynchro: string | null;
}

const CLE = 'koroboro-boutiki-v1';

/** Nom de la personne connectée (v0.9.1, D42) : `nomConnecte` (session
 *  serveur ou compte démo) sinon `session.nom`. Null quand aucun nom
 *  n'est connu — l'écran livreur replie alors sur la tournée de Moussa
 *  Traoré (données historiques). */
export function nomUtilisateurConnecte(e: Pick<EtatLocal, 'nomConnecte' | 'session'>): string | null {
  return e.nomConnecte ?? e.session?.nom ?? null;
}

function etatInitial(): EtatLocal {
  const stocks: Record<string, number> = {};
  for (const p of PRODUITS) stocks[p.id] = p.stockB104;
  return {
    role: null,
    telephone: '',
    boutiqueId: 'B104',
    commandes: COMMANDES_GRAINE,
    credits: CREDITS_GRAINE,
    journalCredit: JOURNAL_CREDIT_GRAINE,
    panier: {},
    nextOrderSeq: 150,
    reorderCount: 0,
    stocks,
    mouvements: MOUVEMENTS_GRAINE,
    ventesJour: [],
    notifications: NOTIFICATIONS_GRAINE,
    ecartsReception: [],
    diagnostics: [],
    visitesFaites: [],
    visitesReportees: [],
    visitesAjoutees: [],
    livraisons: [],
    signalements: [],
    tourneeDemarree: false,
    tourneeTermineeLe: null,
    tourneesPassees: TOURNEES_PASSEES,
    remisesCaisse: [],
    moyensEnregistres: MOYENS_ENREGISTRES_EXEMPLE,
    registreTransactions: REGISTRE_TRANSACTIONS_EXEMPLE,
    messagesLivraison: MESSAGES_GRAINE,
    boutiques: BOUTIQUES.map(normaliserBoutique),
    demandesChangementMoyen: [],
    comptesAjoutes: [],
    demandesInscription: [],
    comptesTerrainAjoutes: [],
    derniereSynchro: null,
    file: [],
    horsLigneForce: false,
    session: null,
    nomConnecte: null,
    modeDemo: false,
    donneesServeur: null,
    derniereErreurSynchro: null,
  };
}

function charger(): EtatLocal {
  try {
    const brut = localStorage.getItem(CLE);
    if (!brut) return etatInitial();
    const lu = JSON.parse(brut) as Partial<EtatLocal>;
    return {
      ...etatInitial(),
      ...lu,
      // Garde-fou phase finale : la graine va jusqu'à KB-2026-0149, donc le
      // prochain numéro ne descend jamais sous 150 — sinon une nouvelle
      // commande écraserait une graine (KB-2026-0148/0149). Les données
      // persistées des phases précédentes (< 150) sont remontées ici.
      nextOrderSeq: Math.max(lu.nextOrderSeq ?? 150, 150),
      file: lu.file ?? [],
      mouvements: lu.mouvements ?? MOUVEMENTS_GRAINE,
      ventesJour: lu.ventesJour ?? [],
      notifications: lu.notifications ?? NOTIFICATIONS_GRAINE,
      journalCredit: lu.journalCredit ?? JOURNAL_CREDIT_GRAINE,
      diagnostics: lu.diagnostics ?? [],
      visitesFaites: lu.visitesFaites ?? [],
      visitesReportees: lu.visitesReportees ?? [],
      visitesAjoutees: lu.visitesAjoutees ?? [],
      livraisons: lu.livraisons ?? [],
      signalements: lu.signalements ?? [],
      tourneeDemarree: lu.tourneeDemarree ?? false,
      tourneeTermineeLe: lu.tourneeTermineeLe ?? null,
      tourneesPassees: lu.tourneesPassees ?? TOURNEES_PASSEES,
      remisesCaisse: lu.remisesCaisse ?? [],
      moyensEnregistres: lu.moyensEnregistres ?? MOYENS_ENREGISTRES_EXEMPLE,
      registreTransactions: lu.registreTransactions ?? REGISTRE_TRANSACTIONS_EXEMPLE,
      messagesLivraison: lu.messagesLivraison ?? MESSAGES_GRAINE,
      boutiques: (lu.boutiques ?? BOUTIQUES).map(normaliserBoutique),
      demandesChangementMoyen: lu.demandesChangementMoyen ?? [],
      comptesAjoutes: lu.comptesAjoutes ?? [],
      demandesInscription: lu.demandesInscription ?? [],
      comptesTerrainAjoutes: lu.comptesTerrainAjoutes ?? [],
    };
  } catch {
    return etatInitial();
  }
}

function sauver(etat: EtatLocal) {
  try {
    localStorage.setItem(CLE, JSON.stringify(etat));
  } catch {
    // Stockage plein ou indisponible : l'app reste utilisable en mémoire.
  }
}

/** Moyen de paiement mobile -> code serveur (ESPECES, ORANGE_MONEY…). */
export function moyenVersServeur(moyen: string): string {
  switch (moyen) {
    case 'orange_money':
      return 'ORANGE_MONEY';
    case 'moov_money':
      return 'MOOV_MONEY';
    case 'wave':
      return 'WAVE';
    case 'carte_bancaire':
      return 'CARTE_BANCAIRE';
    default:
      return 'ESPECES';
  }
}

/** Type de mouvement mobile -> type serveur (RECEPTION, VENTE, PERIME, COMPTAGE). */
function typeMouvementVersServeur(mode: TypeMouvement, motif: MotifMouvement): string {
  if (mode === 'compte') return 'COMPTAGE';
  if (mode === 'entree') return 'RECEPTION';
  if (motif === 'casse' || motif === 'périmé') return 'PERIME';
  return 'VENTE';
}

/** Fusion des messages de livraison après un tirage (v0.9.0, D39) : les
 *  messages du serveur font foi ; un message local déjà parti et retrouvé
 *  côté serveur (le serveur crée son propre id) n'est pas dupliqué — la
 *  comparaison se fait alors sur commande + auteur + texte. Les messages
 *  encore en file sont conservés et marqués envoyés quand leur action part. */
export function fusionnerMessages(
  locaux: MessageLivraison[],
  serveur: MessageLivraison[],
  envoyes: Set<string>,
): MessageLivraison[] {
  const parId = new Map(serveur.map((m) => [m.id, m]));
  const clesServeur = new Set(serveur.map((m) => `${m.commandeId}|${m.auteurNom}|${m.texte}`));
  const gardes = locaux.filter((m) => {
    if (parId.has(m.id)) return false;
    if (
      (m.envoye || envoyes.has(m.id)) &&
      clesServeur.has(`${m.commandeId}|${m.auteurNom}|${m.texte}`)
    ) {
      return false;
    }
    return true;
  });
  const marques = gardes.map((m) => (envoyes.has(m.id) ? { ...m, envoye: true } : m));
  return [...serveur, ...marques];
}

/** Hook central : état local persistant + état du réseau + file hors ligne. */
export function useMagasin() {
  const [etat, setEtat] = useState<EtatLocal>(charger);
  const [enLigneNavigateur, setEnLigneNavigateur] = useState<boolean>(navigator.onLine);
  const etatRef = useRef(etat);
  etatRef.current = etat;
  const synchroEnCours = useRef(false);

  useEffect(() => {
    const maj = () => setEnLigneNavigateur(navigator.onLine);
    window.addEventListener('online', maj);
    window.addEventListener('offline', maj);
    return () => {
      window.removeEventListener('online', maj);
      window.removeEventListener('offline', maj);
    };
  }, []);

  const enLigne = enLigneNavigateur && !etat.horsLigneForce;

  /** Envoie la file (FIFO, une par une) puis tire les données du serveur. */
  async function synchroniserMaintenant(): Promise<boolean> {
    const courant = etatRef.current;
    if (!navigator.onLine || courant.horsLigneForce) return false;
    if (synchroEnCours.current) return false;
    synchroEnCours.current = true;
    try {
      const ctx = contextePour(courant.session, courant.role, courant.boutiqueId);
      const aEnvoyer = courant.file.filter(
        (a) => (a.statut === 'en_attente' || a.statut === 'erreur') && a.charge !== undefined,
      );
      const locales = courant.file.filter(
        (a) => (a.statut === 'en_attente' || a.statut === 'erreur') && a.charge === undefined,
      );
      // Actions locales seulement (ex. cahier) : sauvegarde locale.
      let file = courant.file.map((a) =>
        locales.some((l) => l.id === a.id) ? { ...a, statut: 'envoye' as StatutAction } : a,
      );
      let erreur: string | null = null;
      // FIFO, une par une : une action en erreur n'arrête pas les suivantes.
      for (const action of aEnvoyer) {
        try {
          await envoyerUneAction(action, ctx);
          file = file.map((a) => (a.id === action.id ? { ...a, statut: 'envoye' as StatutAction } : a));
        } catch (e) {
          erreur = e instanceof Error ? e.message : 'Erreur de synchronisation.';
          file = file.map((a) => (a.id === action.id ? { ...a, statut: 'erreur' as StatutAction } : a));
        }
      }
      // Tirage des données à jour (prix publiés, commandes, tournées).
      let donneesServeur = courant.donneesServeur;
      let commandes = courant.commandes;
      let pullOk = false;
      try {
        const tirees = await tirerDonnees(ctx);
        donneesServeur = tirees;
        pullOk = true;
        // Produits créés par l'admin sur un autre téléphone (v0.5.0).
        fusionnerProduitsServeur(tirees.prix);
        // Le serveur fait foi pour les commandes connues ; les commandes
        // locales pas encore sur le serveur sont conservées.
        const parId = new Map(tirees.commandes.map((c) => [c.id, c]));
        commandes = [...tirees.commandes, ...commandes.filter((c) => !parId.has(c.id))];
        // v0.9.0 (circuit livreur, D39) : deux protections avant d'écraser
        // le statut local par celui du serveur.
        // 1) La réception locale survit au tirage : le serveur ne connaît
        //    pas 'receptionnee', une commande réceptionnée redeviendrait
        //    sinon « livrée » au prochain tirage (A7).
        // 2) Une commande avec une action du circuit en file (ex. acceptation
        //    faite hors ligne, envoi en échec) garde son statut local tant
        //    que l'action n'est pas partie — sinon le tirage annulerait
        //    visuellement l'action du livreur.
        const enAttenteIds = new Set(
          courant.file
            .filter((a) => (a.statut === 'en_attente' || a.statut === 'erreur') && a.charge !== undefined)
            .map((a) => (a.charge as { commandeId?: string } | undefined)?.commandeId)
            .filter((id): id is string => typeof id === 'string'),
        );
        commandes = commandes.map((c) => {
          const locale = courant.commandes.find((l) => l.id === c.id);
          if (!locale) return c;
          if (locale.statut === 'receptionnee' && c.statut === 'livree') return locale;
          if (enAttenteIds.has(c.id)) return locale;
          return c;
        });
        // Allocations tirées du serveur (v0.3.0) : ajoutées au store admin
        // local si absentes, sans jamais écraser les allocations locales.
        if (tirees.allocations && tirees.allocations.length > 0) {
          try {
            const brut = localStorage.getItem('koroboro-boutiki-admin-v1');
            const adminLu = brut ? (JSON.parse(brut) as { allocations?: Allocation[] }) : {};
            const locales: Allocation[] = adminLu.allocations ?? [];
            const fusionnees = fusionnerAllocationsServeur(locales, tirees.allocations);
            if (fusionnees.length !== locales.length) {
              localStorage.setItem(
                'koroboro-boutiki-admin-v1',
                JSON.stringify({ ...adminLu, allocations: fusionnees }),
              );
            }
          } catch {
            // Stockage admin illisible : la synchro des commandes continue.
          }
        }
      } catch {
        // Tirage en échec : on garde les données locales.
      }
      const synchroReussie = pullOk || (aEnvoyer.length > 0 && !erreur);
      // v0.9.0 : messages dont l'action vient de partir — ils sont marqués
      // envoyés (la fusion avec le tirage évite ensuite le doublon).
      const messagesEnvoyes = new Set(
        file
          .filter((a) => a.statut === 'envoye' && a.type === 'message_livraison')
          .map((a) => (a.charge as { messageId?: string } | undefined)?.messageId)
          .filter((id): id is string => typeof id === 'string'),
      );
      // Écriture FONCTIONNELLE (v0.3.0) : une synchronisation lancée avant
      // une action locale ne doit jamais écraser cette action. Les statuts
      // calculés ici s'appliquent aux actions connues au démarrage de la
      // synchro ; les actions et commandes ajoutées pendant la synchro sont
      // conservées telles quelles.
      const statutsFichier = new Map(file.map((a) => [a.id, a.statut]));
      const idsCommandesSync = new Set(commandes.map((c) => c.id));
      setEtat((precedent) => {
        const maj: EtatLocal = {
          ...precedent,
          file: precedent.file.map((a) =>
            statutsFichier.has(a.id) ? { ...a, statut: statutsFichier.get(a.id)! } : a,
          ),
          donneesServeur,
          commandes: [
            ...commandes,
            ...precedent.commandes.filter((c) => !idsCommandesSync.has(c.id)),
          ],
          messagesLivraison: fusionnerMessages(
            precedent.messagesLivraison,
            donneesServeur?.messages ?? [],
            messagesEnvoyes,
          ),
          derniereSynchro: synchroReussie ? formaterDate(new Date()) : precedent.derniereSynchro,
          derniereErreurSynchro: erreur,
        };
        sauver(maj);
        return maj;
      });
      return synchroReussie;
    } finally {
      synchroEnCours.current = false;
    }
  }

  // Envoi automatique de la file au retour du réseau (sans doublon).
  useEffect(() => {
    if (!enLigne) return;
    void synchroniserMaintenant();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enLigne]);

  function mettreAJour(patch: Partial<EtatLocal>) {
    setEtat((e) => {
      const maj = { ...e, ...patch };
      sauver(maj);
      return maj;
    });
  }

  /** Enregistre la session (téléphone + code) et le rôle correspondant. */
  // v0.9.0 (D37) — LIMITE CONNUE : la session (dont le token Bearer)
  // est persistée en clair dans le localStorage de la WebView. Sur un
  // téléphone non rooté, ce stockage est cloisonné à l'app (les autres
  // apps ne le lisent pas) et la sauvegarde système est désactivée
  // (allowBackup=false) ; mais ce n'est pas un coffre chiffré. Le
  // durcissement prévu : @capacitor/secure-storage (Keystore/Keychain),
  // à brancher avant le premier déploiement avec des données réelles —
  // voir VERIFICATION-090-SECURITE.md § « Reste à faire ».
  // Le code à 4 chiffres, lui, n'est JAMAIS persisté (transitoire).
  function definirSession(session: SessionMobile, role: Role) {
    setEtat((e) => {
      const maj: EtatLocal = {
        ...e,
        session,
        nomConnecte: session.nom,
        role,
        boutiqueId: session.boutiqueId ?? e.boutiqueId,
        telephone: (session.telephone ?? '').replace(/^\+223/, ''),
        modeDemo: false,
      };
      sauver(maj);
      return maj;
    });
  }

  /** Déconnexion : session et rôle effacés, retour à l'écran de connexion. */
  function deconnecter() {
    setEtat((e) => {
      const maj: EtatLocal = { ...e, session: null, nomConnecte: null, role: null, modeDemo: false };
      sauver(maj);
      return maj;
    });
  }

  /**
   * Enregistre une action dans la file.
   * @param charge charge utile envoyée au serveur (optionnelle : sans elle,
   * l'action reste locale et passe « envoyée » comme sauvegarde locale).
   */
  function enregistrerAction(type: string, resume: string, charge?: unknown) {
    const action: ActionFile = {
      id: 'A' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8),
      type,
      resume,
      statut: enLigne && charge === undefined ? 'envoye' : 'en_attente',
      creeLe: formaterDate(new Date()),
      charge,
    };
    setEtat((e) => {
      const maj: EtatLocal = {
        ...e,
        file: [action, ...e.file].slice(0, 50),
        derniereSynchro: enLigne && charge === undefined ? formaterDate(new Date()) : e.derniereSynchro,
      };
      sauver(maj);
      return maj;
    });
    // Si l'action doit partir au serveur et qu'on est en ligne, on lance
    // la synchronisation (l'état vient d'être mis à jour).
    if (enLigne && charge !== undefined) {
      window.setTimeout(() => void synchroniserMaintenant(), 0);
    }
    return action;
  }

  /** Stock constaté d'un produit (quantités, jamais de montants). */
  function stockDe(produitId: string): number {
    const produit = PRODUITS.find((p) => p.id === produitId);
    return etatRef.current.stocks[produitId] ?? produit?.stockB104 ?? 0;
  }

  /** Nombre de notifications non lues (B16). */
  const notificationsNonLues = etat.notifications.filter((n) => !n.lue).length;

  function marquerNotificationsLues() {
    setEtat((e) => {
      const maj: EtatLocal = { ...e, notifications: e.notifications.map((n) => ({ ...n, lue: true })) };
      sauver(maj);
      return maj;
    });
  }

  /**
   * Enregistre un mouvement de stock (B20–B23, quantités seulement).
   * Renvoie un message d'erreur, ou undefined si tout va bien.
   * Le mouvement part aussi au serveur (charge 'stock', docs/SYNC.md).
   */
  function enregistrerMouvement(
    produitId: string,
    mode: TypeMouvement,
    quantite: number,
    motif: MotifMouvement,
  ): string | undefined {
    const produit = PRODUITS.find((p) => p.id === produitId);
    if (!produit) return 'Produit introuvable.';
    if (!Number.isInteger(quantite) || quantite < 0) return 'Écrivez une quantité entière de 0 ou plus.';
    const stockActuel = stockDe(produitId);
    if (mode === 'sortie' && quantite > stockActuel) {
      return `Sortie impossible : vous n’avez que ${stockActuel} en stock.`;
    }
    const mouvement: MouvementStock = {
      id: 'M' + Date.now().toString(36),
      produitId,
      nom: produit.nom,
      type: mode,
      quantite,
      motif,
      date: formaterDate(new Date()),
      auteur: 'Moi',
    };
    const stocks = { ...etatRef.current.stocks };
    if (mode === 'entree') stocks[produitId] = stockActuel + quantite;
    else if (mode === 'sortie') stocks[produitId] = stockActuel - quantite;
    else stocks[produitId] = quantite;
    setEtat((e) => {
      const maj: EtatLocal = { ...e, mouvements: [mouvement, ...e.mouvements].slice(0, 200), stocks };
      sauver(maj);
      return maj;
    });
    enregistrerAction(
      'stock',
      `Mouvement de stock : ${produit.nom} — ${mode === 'compte' ? `nouveau stock ${quantite}` : `${mode === 'entree' ? '+' : '−'}${quantite} (${motif})`}`,
      {
        boutiqueId: etatRef.current.boutiqueId,
        produitId,
        type: typeMouvementVersServeur(mode, motif),
        quantite,
        motif,
      },
    );
    return undefined;
  }

  /**
   * Enregistre une vente du jour (v0.4.0) : décrémente le stock, note la
   * vente du jour, trace un mouvement « sortie / vente » (B23 reste
   * cohérent) et met en file une action 'daily_sale' pour le serveur
   * (docs/SYNC.md). Renvoie un message d'erreur, ou undefined si tout va bien.
   */
  function enregistrerVenteJour(produitId: string, quantite: number): string | undefined {
    const produit = PRODUITS.find((p) => p.id === produitId);
    if (!produit) return 'Produit introuvable.';
    if (!Number.isInteger(quantite) || quantite <= 0) return 'Écrivez une quantité entière supérieure à 0.';
    const stockActuel = stockDe(produitId);
    if (quantite > stockActuel) {
      return `Vente impossible : vous n'avez que ${stockActuel} en stock.`;
    }
    const aujourdHui = jourISO();
    const vente: VenteJourLocal = {
      id: 'VJ' + Date.now().toString(36),
      produitId,
      nom: produit.nom,
      quantite,
      date: aujourdHui,
      creeLe: formaterDate(new Date()),
    };
    const mouvement: MouvementStock = {
      id: 'M' + Date.now().toString(36),
      produitId,
      nom: produit.nom,
      type: 'sortie',
      quantite,
      motif: 'vente',
      date: formaterDate(new Date()),
      auteur: 'Moi',
    };
    const stocks = { ...etatRef.current.stocks, [produitId]: stockActuel - quantite };
    setEtat((e) => {
      const maj: EtatLocal = {
        ...e,
        stocks,
        ventesJour: [vente, ...e.ventesJour].slice(0, 200),
        mouvements: [mouvement, ...e.mouvements].slice(0, 200),
      };
      sauver(maj);
      return maj;
    });
    enregistrerAction('daily_sale', `Vente du jour : ${produit.nom} — ${quantite} vendu(s)`, {
      boutiqueId: etatRef.current.boutiqueId,
      produitId,
      quantite,
      jour: aujourdHui,
    });
    return undefined;
  }

  /**
   * Enregistre un comptage complet (v0.4.0) : le stock devient la quantité
   * comptée pour chaque ligne. Seules les lignes avec un écart tracent un
   * mouvement « compte / comptage » (ex. « comptage : attendu 5, compté 4 »).
   * Une seule action 'stock_count' part au serveur (docs/SYNC.md).
   * Renvoie un message d'erreur, ou undefined si tout va bien.
   */
  function enregistrerComptage(
    lignes: { produitId: string; quantiteComptee: number }[],
  ): string | undefined {
    for (const l of lignes) {
      const produit = PRODUITS.find((p) => p.id === l.produitId);
      if (!produit) return 'Produit introuvable.';
      if (!Number.isInteger(l.quantiteComptee) || l.quantiteComptee < 0) {
        return 'Écrivez une quantité comptée entière de 0 ou plus.';
      }
    }
    const aujourdHui = jourISO();
    const date = formaterDate(new Date());
    const stocks = { ...etatRef.current.stocks };
    const mouvements: MouvementStock[] = [];
    const resumes: string[] = [];
    for (const l of lignes) {
      const produit = PRODUITS.find((p) => p.id === l.produitId)!;
      const attendu = stockDe(l.produitId);
      stocks[l.produitId] = l.quantiteComptee;
      const ecart = l.quantiteComptee - attendu;
      if (ecart !== 0) {
        mouvements.push({
          id: 'M' + Date.now().toString(36) + l.produitId,
          produitId: l.produitId,
          nom: produit.nom,
          type: 'compte',
          quantite: l.quantiteComptee,
          motif: 'comptage',
          date,
          auteur: 'Moi',
        });
        resumes.push(
          `${produit.nom} : comptage : attendu ${attendu}, compté ${l.quantiteComptee} — ${ecart > 0 ? `il y en a ${ecart} de plus` : `il manque ${-ecart}`}`,
        );
      }
    }
    setEtat((e) => {
      const maj: EtatLocal = { ...e, stocks, mouvements: [...mouvements, ...e.mouvements].slice(0, 200) };
      sauver(maj);
      return maj;
    });
    enregistrerAction(
      'stock_count',
      resumes.length > 0
        ? `Comptage du ${aujourdHui} — ${resumes.join(' ; ')}`
        : `Comptage du ${aujourdHui} — aucun écart, stock confirmé`,
      {
        boutiqueId: etatRef.current.boutiqueId,
        lignes: lignes.map((l) => ({ produitId: l.produitId, quantiteComptee: l.quantiteComptee })),
        jour: aujourdHui,
      },
    );
    return undefined;
  }

  /**
   * Enregistre un ajustement de stock (v0.4.0) : casse / périmé (sortie),
   * réception / achat ailleurs (entrée). Le motif écrit est obligatoire
   * pour la casse et le périmé. Met en file une action 'stock_adjust'
   * (docs/SYNC.md). Renvoie un message d'erreur, ou undefined si tout va bien.
   */
  function enregistrerAjustementStock(
    produitId: string,
    type: 'casse' | 'perime' | 'reception' | 'achat',
    quantite: number,
    motif: string,
  ): string | undefined {
    const produit = PRODUITS.find((p) => p.id === produitId);
    if (!produit) return 'Produit introuvable.';
    if (!Number.isInteger(quantite) || quantite <= 0) return 'Écrivez une quantité entière supérieure à 0.';
    const motifPropre = (motif ?? '').trim();
    if ((type === 'casse' || type === 'perime') && motifPropre === '') {
      return 'Écrivez le motif : il est obligatoire pour une casse ou un produit périmé.';
    }
    const stockActuel = stockDe(produitId);
    if ((type === 'casse' || type === 'perime') && quantite > stockActuel) {
      return `Ajustement impossible : vous n'avez que ${stockActuel} en stock.`;
    }
    const typeServeur = type === 'casse' ? 'CASSE' : type === 'perime' ? 'PERIME' : type === 'reception' ? 'RECEPTION' : 'ACHAT_AILLEURS';
    const motifMouvement: MotifMouvement =
      type === 'casse' ? 'casse' : type === 'perime' ? 'périmé' : type === 'reception' ? 'réception' : 'achat ailleurs';
    const libelle = type === 'casse' ? 'Casse' : type === 'perime' ? 'Périmé' : type === 'reception' ? 'Réception' : 'Achat ailleurs';
    const mouvement: MouvementStock = {
      id: 'M' + Date.now().toString(36),
      produitId,
      nom: produit.nom,
      type: type === 'casse' || type === 'perime' ? 'sortie' : 'entree',
      quantite,
      motif: motifMouvement,
      date: formaterDate(new Date()),
      auteur: 'Moi',
    };
    const stocks = { ...etatRef.current.stocks };
    stocks[produitId] =
      type === 'casse' || type === 'perime' ? stockActuel - quantite : stockActuel + quantite;
    setEtat((e) => {
      const maj: EtatLocal = { ...e, stocks, mouvements: [mouvement, ...e.mouvements].slice(0, 200) };
      sauver(maj);
      return maj;
    });
    enregistrerAction(
      'stock_adjust',
      `Ajustement de stock : ${produit.nom} — ${libelle} ${quantite}${motifPropre ? ` (${motifPropre})` : ''}`,
      {
        boutiqueId: etatRef.current.boutiqueId,
        produitId,
        type: typeServeur,
        quantite,
        ...(motifPropre ? { motif: motifPropre } : {}),
      },
    );
    return undefined;
  }

  /**
   * Applique une réception détaillée (B26) : seul le conforme entre en
   * stock, les écarts (endommagé / manquant) sont tracés. Renvoie un message
   * d'erreur, ou undefined si tout va bien. La réception part aussi au
   * serveur (charge 'reception', docs/SYNC.md) — la commande est créée
   * sur le serveur avant, dans l'ordre FIFO de la file.
   */
  function appliquerReception(
    commandeId: string,
    lignes: { produitId: string; conforme: number; abime: number }[],
  ): string | undefined {
    const commande = etatRef.current.commandes.find((c) => c.id === commandeId);
    if (!commande) return 'Commande introuvable.';
    for (const l of lignes) {
      const attendue = commande.lignes.find((x) => x.produitId === l.produitId);
      if (!attendue) return `Produit ${l.produitId} absent de la commande.`;
      if (!Number.isInteger(l.conforme) || !Number.isInteger(l.abime) || l.conforme < 0 || l.abime < 0) {
        return 'Quantités reçues invalides (nombres entiers de 0 ou plus).';
      }
      if (l.conforme + l.abime > attendue.quantite) {
        return `Reçu + endommagé dépasse la quantité commandée pour ${attendue.nom} (${attendue.quantite}).`;
      }
    }
    const date = formaterDate(new Date());
    const stocks = { ...etatRef.current.stocks };
    const mouvements: MouvementStock[] = [];
    const ecarts: EcartReception[] = [];
    for (const l of lignes) {
      const attendue = commande.lignes.find((x) => x.produitId === l.produitId)!;
      if (l.conforme > 0) {
        stocks[l.produitId] = (stocks[l.produitId] ?? 0) + l.conforme;
        mouvements.push({
          id: 'M' + Date.now().toString(36) + l.produitId,
          produitId: l.produitId,
          nom: attendue.nom,
          type: 'entree',
          quantite: l.conforme,
          motif: 'réception',
          date,
          auteur: 'Moi',
        });
      }
      const manquant = attendue.quantite - l.conforme - l.abime;
      if (manquant > 0 || l.abime > 0) {
        ecarts.push({
          id: 'E' + Date.now().toString(36) + l.produitId,
          commandeId,
          produit: attendue.nom,
          attendu: attendue.quantite,
          recuConforme: l.conforme,
          abime: l.abime,
          manquant,
          date,
        });
      }
    }
    setEtat((e) => {
      const maj: EtatLocal = {
        ...e,
        commandes: e.commandes.map((c) => (c.id === commandeId ? { ...c, statut: 'receptionnee' as const } : c)),
        mouvements: [...mouvements, ...e.mouvements].slice(0, 200),
        ecartsReception: [...ecarts, ...e.ecartsReception],
        stocks,
      };
      sauver(maj);
      return maj;
    });
    enregistrerAction(
      'reception',
      `Réception ${commandeId} confirmée — ${lignes.reduce((s, l) => s + l.conforme, 0)} produit(s) conforme(s) entré(s) en stock`,
      {
        commandeId,
        boutiqueId: etatRef.current.boutiqueId,
        lignes: lignes.map((l) => ({ produitId: l.produitId, quantiteRecue: l.conforme })),
      },
    );
    return undefined;
  }

  /**
   * Ajoute une commande créée par le boutiquier (Catalogue) et la met en
   * file pour le serveur (charge 'commande', docs/SYNC.md) : le serveur
   * la crée avec les prix figés de la liste en vigueur et contrôle le
   * minimum (422) et les ruptures (409).
   * Unicité (phase finale) : si l'id existe déjà, on avance le compteur
   * jusqu'à un numéro libre au lieu d'écraser la commande ; l'id final
   * est renvoyé pour que la confirmation (B09) navigue vers le bon numéro.
   */
  function ajouterCommande(commande: Commande): string {
    let finale = commande;
    let seq = etatRef.current.nextOrderSeq;
    // Si l'id existe déjà, on prend le premier numéro libre à partir du
    // compteur (jamais d'écrasement) ; le compteur avance ensuite au-delà
    // du numéro finalement utilisé.
    while (etatRef.current.commandes.some((c) => c.id === finale.id)) {
      finale = { ...commande, id: 'KB-2026-' + String(seq).padStart(4, '0') };
      seq += 1;
    }
    const idFinal = finale.id;
    const numeroFinal = /^KB-2026-(\d{4})$/.exec(idFinal);
    const prochainSeq = numeroFinal ? Math.max(seq, Number(numeroFinal[1]) + 1) : seq;
    setEtat((e) => {
      const maj: EtatLocal = {
        ...e,
        commandes: [finale, ...e.commandes],
        nextOrderSeq: prochainSeq,
        panier: {},
      };
      sauver(maj);
      return maj;
    });
    enregistrerAction(
      'commande',
      `Commande ${idFinal} envoyée — ${fcfa(finale.total)}`,
      {
        id: idFinal,
        boutiqueId: finale.boutiqueId,
        lignes: finale.lignes.map((l) => ({ produitId: l.produitId, quantite: l.quantite })),
        paiement: moyenVersServeur(finale.paiement),
      },
    );
    return idFinal;
  }

  // -------------------------------------------------------------------------
  // Circuit livreur 0.9.0 (D39) — transitions partagées Boutiquier ↔ Admin
  // ↔ Livreur. Chaque transition met à jour le statut local ET met en file
  // une action avec charge : la file FIFO idempotente envoie au serveur au
  // retour du réseau (docs/SYNC.md §3). Renvoient un message d'erreur, ou
  // undefined si tout va bien.
  // -------------------------------------------------------------------------

  function commandeParId(commandeId: string): Commande | undefined {
    return etatRef.current.commandes.find((c) => c.id === commandeId);
  }

  function changerStatutCommande(
    commandeId: string,
    statut: Commande['statut'],
    patch: Partial<Commande> = {},
  ): void {
    setEtat((e) => {
      const maj: EtatLocal = {
        ...e,
        commandes: e.commandes.map((c) => (c.id === commandeId ? { ...c, statut, ...patch } : c)),
      };
      sauver(maj);
      return maj;
    });
  }

  /** Prise en compte par l'admin (en_attente → confirmee). Remplace
   *  l'ancienne validation locale seule (A2) : la décision part au serveur. */
  function validerCommande(commandeId: string): string | undefined {
    const commande = commandeParId(commandeId);
    if (!commande) return 'Commande introuvable.';
    if (commande.statut !== 'en_attente') {
      return `Commande ${commandeId} déjà traitée (${libelleStatut(commande.statut)}).`;
    }
    changerStatutCommande(commandeId, 'confirmee');
    enregistrerAction(
      'commande_validee',
      `Commande ${commandeId} validée par l’admin`,
      { commandeId },
    );
    return undefined;
  }

  /** Préparation des colis par l'admin / le grossiste (confirmee → preparee). */
  function preparerCommande(commandeId: string): string | undefined {
    const commande = commandeParId(commandeId);
    if (!commande) return 'Commande introuvable.';
    if (commande.statut !== 'confirmee') {
      return `Commande ${commandeId} : préparation impossible (${libelleStatut(commande.statut)}).`;
    }
    changerStatutCommande(commandeId, 'preparee');
    enregistrerAction(
      'commande_preparee',
      `Commande ${commandeId} préparée — colis prêts au stock central`,
      { commandeId },
    );
    return undefined;
  }

  /** Assignation par l'admin (confirmee / preparee → assignee) : le livreur
   *  nommé reçoit la commande dans sa file de réception. */
  function assignerCommande(commandeId: string, livreur: string, jour: string): string | undefined {
    const commande = commandeParId(commandeId);
    if (!commande) return 'Commande introuvable.';
    if (commande.statut !== 'confirmee' && commande.statut !== 'preparee') {
      return `Commande ${commandeId} : assignation impossible (${libelleStatut(commande.statut)}).`;
    }
    if (livreur.trim() === '') return 'Choisissez un livreur.';
    changerStatutCommande(commandeId, 'assignee', {
      livreur: livreur.trim(),
      assigneeLe: formaterDate(new Date()),
    });
    enregistrerAction(
      'commande_assignee',
      `Commande ${commandeId} assignée à ${livreur.trim()} — tournée ${jour}`,
      { commandeId, livreur: livreur.trim(), jour },
    );
    return undefined;
  }

  /** Vrai si la commande est assignée à un autre livreur que celui
   *  connecté (v0.9.1, D42) — l'action est alors refusée. Sans nom
   *  connecté (anciennes sessions, tests), le garde-fou est inactif. */
  function assigneeAUnAutre(commande: Commande): boolean {
    const nom = nomUtilisateurConnecte(etatRef.current);
    return Boolean(nom && commande.livreur && commande.livreur !== nom);
  }

  /** Acceptation par le livreur (assignee → acceptee). */
  function accepterCommande(commandeId: string): string | undefined {
    const commande = commandeParId(commandeId);
    if (!commande) return 'Commande introuvable.';
    if (assigneeAUnAutre(commande)) return `Cette commande est assignée à ${commande.livreur}.`;
    if (commande.statut !== 'assignee') {
      return `Commande ${commandeId} : acceptation impossible (${libelleStatut(commande.statut)}).`;
    }
    changerStatutCommande(commandeId, 'acceptee');
    enregistrerAction(
      'commande_acceptee',
      `Commande ${commandeId} acceptée — je prends la livraison en charge`,
      { commandeId },
    );
    return undefined;
  }

  /** Refus du livreur (assignee → confirmee) : la commande repart chez
   *  l'admin pour être réassignée ; le refus est tracé comme signalement. */
  function refuserCommandeLivreur(commandeId: string, motif: string): string | undefined {
    const commande = commandeParId(commandeId);
    if (!commande) return 'Commande introuvable.';
    if (assigneeAUnAutre(commande)) return `Cette commande est assignée à ${commande.livreur}.`;
    if (commande.statut !== 'assignee') {
      return `Commande ${commandeId} : refus impossible (${libelleStatut(commande.statut)}).`;
    }
    if (motif.trim() === '') return 'Choisissez le motif du refus.';
    changerStatutCommande(commandeId, 'confirmee');
    const signalement: SignalementLivreur = {
      id: 'S' + Date.now().toString(36),
      commandeId,
      boutiqueNom: commande.boutiqueNom,
      motif: 'Refus partiel',
      note: `Refus de prise en charge — ${motif.trim()}`,
      creeLe: formaterDate(new Date()),
      livreur: nomUtilisateurConnecte(etatRef.current) ?? undefined,
    };
    setEtat((e) => {
      const maj: EtatLocal = { ...e, signalements: [signalement, ...e.signalements] };
      sauver(maj);
      return maj;
    });
    enregistrerAction(
      'commande_refusee_livreur',
      `Commande ${commandeId} refusée par le livreur — ${motif.trim()} — retour à l’admin`,
      { commandeId, motif: motif.trim() },
    );
    return undefined;
  }

  /** Retrait des colis au stock central (acceptee → en_route) — jambe 1 du
   *  flux : le livreur a récupéré les colis, il roule vers la boutique. */
  function retirerCommande(commandeId: string): string | undefined {
    const commande = commandeParId(commandeId);
    if (!commande) return 'Commande introuvable.';
    if (assigneeAUnAutre(commande)) return `Cette commande est assignée à ${commande.livreur}.`;
    if (commande.statut !== 'acceptee') {
      return `Commande ${commandeId} : retrait impossible (${libelleStatut(commande.statut)}).`;
    }
    changerStatutCommande(commandeId, 'en_route');
    enregistrerAction(
      'commande_retiree',
      `Colis de ${commandeId} retirés au stock central — en route vers la boutique`,
      { commandeId },
    );
    return undefined;
  }

  /** Échec de livraison (assignee / acceptee / en_route → echec_livraison) :
   *  motif structuré obligatoire ; la commande repart en replanification. */
  function signalerEchecLivraison(commandeId: string, motif: string, note: string): string | undefined {
    const commande = commandeParId(commandeId);
    if (!commande) return 'Commande introuvable.';
    if (assigneeAUnAutre(commande)) return `Cette commande est assignée à ${commande.livreur}.`;
    if (commande.statut !== 'assignee' && commande.statut !== 'acceptee' && commande.statut !== 'en_route') {
      return `Commande ${commandeId} : échec impossible (${libelleStatut(commande.statut)}).`;
    }
    if (motif.trim() === '') return 'Choisissez le motif de l’échec.';
    changerStatutCommande(commandeId, 'echec_livraison', { motifEchec: motif.trim() });
    const signalement: SignalementLivreur = {
      id: 'S' + Date.now().toString(36),
      commandeId,
      boutiqueNom: commande.boutiqueNom,
      motif: motif.trim() === 'Boutique fermée' ? 'Boutique fermée' : 'Autre',
      note: note.trim() ? `${motif.trim()} — ${note.trim()}` : motif.trim(),
      creeLe: formaterDate(new Date()),
      livreur: nomUtilisateurConnecte(etatRef.current) ?? undefined,
    };
    setEtat((e) => {
      const maj: EtatLocal = { ...e, signalements: [signalement, ...e.signalements] };
      sauver(maj);
      return maj;
    });
    enregistrerAction(
      'echec_livraison',
      `Échec de livraison ${commandeId} — ${motif.trim()} — à replanifier`,
      { commandeId, motif: motif.trim(), note: note.trim() },
    );
    return undefined;
  }

  /** Replanification par l'admin (echec_livraison → confirmee). */
  function replanifierCommande(commandeId: string): string | undefined {
    const commande = commandeParId(commandeId);
    if (!commande) return 'Commande introuvable.';
    if (commande.statut !== 'echec_livraison') {
      return `Commande ${commandeId} : replanification impossible (${libelleStatut(commande.statut)}).`;
    }
    changerStatutCommande(commandeId, 'confirmee', { motifEchec: undefined });
    enregistrerAction(
      'commande_replanifiee',
      `Commande ${commandeId} replanifiée — retour en validation`,
      { commandeId },
    );
    return undefined;
  }

  /** Envoie un message dans le fil d'une livraison (livreur, admin ou
   *  boutiquier de la commande). Suit la file offline : envoyé dès le
   *  retour du réseau, sans doublon. */
  function envoyerMessageLivraison(
    commandeId: string,
    auteurRole: MessageLivraison['auteurRole'],
    auteurNom: string,
    texte: string,
  ): string | undefined {
    const commande = commandeParId(commandeId);
    if (!commande) return 'Commande introuvable.';
    const propre = texte.trim();
    if (propre === '') return 'Écrivez un message.';
    if (propre.length > 500) return 'Message trop long (500 caractères maximum).';
    const message: MessageLivraison = {
      id: 'MSG' + Date.now().toString(36),
      commandeId,
      auteurRole,
      auteurNom: auteurNom.trim() || 'Utilisateur',
      texte: propre,
      creeLe: formaterDate(new Date()),
      envoye: false,
    };
    setEtat((e) => {
      const maj: EtatLocal = { ...e, messagesLivraison: [...e.messagesLivraison, message] };
      sauver(maj);
      return maj;
    });
    enregistrerAction(
      'message_livraison',
      `Message sur ${commandeId} — ${message.auteurNom}`,
      { commandeId, texte: propre, messageId: message.id },
    );
    return undefined;
  }

  /** Relance de l'admin : une commande assignée que le livreur n'a pas
   *  encore acceptée — le message part dans le fil de la livraison. */
  function relancerCommande(commandeId: string): string | undefined {
    const commande = commandeParId(commandeId);
    if (!commande) return 'Commande introuvable.';
    if (commande.statut !== 'assignee') {
      return `Commande ${commandeId} : rien à relancer (${libelleStatut(commande.statut)}).`;
    }
    return envoyerMessageLivraison(
      commandeId,
      'admin',
      'Admin',
      `Relance : commande ${commandeId} en attente de votre acceptation — merci de confirmer.`,
    );
  }

  /**
   * Enregistre une remise d'espèces du livreur à l'admin (v0.6.0, caisse
   * du jour) : le montant doit être entier, > 0 et ≤ aux espèces encaissées
   * non encore remises. Tracée dans la file comme action locale (pas de
   * charge serveur : aucun endpoint de remise côté serveur). Renvoie un
   * message d'erreur, ou undefined si tout va bien.
   */
  function enregistrerRemiseCaisse(montant: number): string | undefined {
    if (!Number.isInteger(montant) || montant <= 0) {
      return 'Écrivez un montant entier supérieur à 0 FCFA.';
    }
    const reste = resteARemettre(etatRef.current.livraisons, etatRef.current.remisesCaisse);
    if (montant > reste) {
      return `Remise impossible : il ne reste que ${reste} FCFA à remettre.`;
    }
    const remise: RemiseCaisse = {
      id: 'RC' + Date.now().toString(36),
      montant,
      creeLe: formaterDate(new Date()),
      livreur: nomUtilisateurConnecte(etatRef.current) ?? undefined,
    };
    setEtat((e) => {
      const maj: EtatLocal = { ...e, remisesCaisse: [remise, ...e.remisesCaisse] };
      sauver(maj);
      return maj;
    });
    // v0.9.0 : la remise d'espèces entre dans le registre des transactions.
    const referenceRemise = 'TRX-RC-' + Date.now().toString(36).toUpperCase();
    ajouterTransaction({
      id: referenceRemise,
      reference: referenceRemise,
      type: 'remise_especes',
      moyen: 'especes',
      montant,
      statut: 'PAYE',
      simulation: false,
      date: formaterDate(new Date()),
      journal: [
        { date: formaterDate(new Date()), evenement: `Remise de caisse : ${fcfa(montant)} remis à l'admin.` },
      ],
    });
    enregistrerAction(
      'remise_caisse',
      `Remise de caisse : ${fcfa(montant)} remis à l'admin — reste à remettre ${fcfa(reste - montant)}`,
    );
    return undefined;
  }

  /**
   * Enregistre un moyen de paiement du boutiquier (v0.9.0).
   * SÉCURITÉ : cette fonction ne reçoit QUE des données masquées
   * (labelMasque + derniersChiffres). Le numéro complet, le PIN et le
   * CVV ne passent jamais ici — l'écran les jette avant l'appel (voir
   * screens/BoutiquierPaiements.tsx). La charge de synchro ne porte
   * que les mêmes données masquées. Renvoie un message d'erreur, ou
   * undefined si tout va bien.
   */
  function enregistrerMoyen(
    moyen: Omit<MoyenEnregistre, 'id' | 'creeLe'>,
  ): string | undefined {
    if (!['orange_money', 'moov_money', 'wave', 'carte_bancaire'].includes(moyen.type)) {
      return 'Choisissez un moyen de paiement (Orange Money, Moov Money, Wave ou carte bancaire).';
    }
    if (!moyen.labelMasque || !moyen.labelMasque.includes('•')) {
      return 'Le moyen de paiement doit être enregistré sous forme masquée uniquement.';
    }
    const attendus = moyen.type === 'carte_bancaire' ? 4 : 2;
    if (!new RegExp(`^\\d{${attendus}}$`).test(moyen.derniersChiffres)) {
      return 'Les derniers chiffres du moyen de paiement sont invalides.';
    }
    const boutiqueId = etatRef.current.boutiqueId;
    const enregistre: MoyenEnregistre = {
      ...moyen,
      id: 'ME-' + Date.now().toString(36).toUpperCase(),
      boutiqueId,
      creeLe: formaterDate(new Date()),
    };
    setEtat((e) => {
      const maj: EtatLocal = {
        ...e,
        moyensEnregistres: {
          ...e.moyensEnregistres,
          [boutiqueId]: [enregistre, ...(e.moyensEnregistres[boutiqueId] ?? [])],
        },
      };
      sauver(maj);
      return maj;
    });
    enregistrerAction(
      'moyen_paiement',
      `Moyen de paiement enregistré : ${enregistre.labelMasque}`,
      {
        boutiqueId,
        type: moyen.type,
        labelMasque: enregistre.labelMasque,
        derniersChiffres: enregistre.derniersChiffres,
        ...(enregistre.reseau ? { reseau: enregistre.reseau } : {}),
        ...(enregistre.titulaire ? { titulaire: enregistre.titulaire } : {}),
      },
    );
    return undefined;
  }

  /** Retire un moyen de paiement enregistré (v0.9.0) : il devient
   *  inactif, jamais effacé de l'historique des transactions passées.
   *  v0.9.1 (D41) : si c'était le moyen par défaut de la boutique, le
   *  défaut retombe sur « Espèces » (jamais de défaut pointant vers un
   *  moyen retiré). */
  function supprimerMoyen(id: string): void {
    const boutiqueId = etatRef.current.boutiqueId;
    const etaitDefaut =
      etatRef.current.boutiques.find((b) => b.id === boutiqueId)?.moyenPaiementDefaut.moyenId === id;
    setEtat((e) => {
      const maj: EtatLocal = {
        ...e,
        moyensEnregistres: {
          ...e.moyensEnregistres,
          [boutiqueId]: (e.moyensEnregistres[boutiqueId] ?? []).map((m) =>
            m.id === id ? { ...m, actif: false } : m,
          ),
        },
        boutiques: etaitDefaut
          ? e.boutiques.map((b) =>
              b.id === boutiqueId ? { ...b, moyenPaiementDefaut: { ...MOYEN_DEFAUT_ESPECES } } : b,
            )
          : e.boutiques,
      };
      sauver(maj);
      return maj;
    });
    enregistrerAction('moyen_paiement_retrait', `Moyen de paiement retiré (${id})`, { moyenId: id, boutiqueId });
    if (etaitDefaut) {
      enregistrerAction(
        'moyen_defaut',
        `Moyen par défaut de ${boutiqueId} revenu à « Espèces » (moyen retiré)`,
        { boutiqueId, type: 'especes', labelMasque: 'Espèces', derniersChiffres: '' },
      );
    }
  }

  /**
   * Définit le moyen de paiement par défaut d'une boutique (v0.9.1, D41).
   * Appelé par le boutiquier lui-même (« Mes moyens de paiement ») ou
   * par l'admin (fiche boutique, « Paiements & registre »). La charge de
   * synchro ne porte que le masqué. Renvoie un message d'erreur, ou
   * undefined si tout va bien.
   */
  function definirMoyenDefaut(
    boutiqueId: string,
    defaut: MoyenDefaut,
    parAdmin = false,
  ): string | undefined {
    const erreurDefaut = validerMoyenDefaut(defaut);
    if (erreurDefaut) return erreurDefaut;
    const boutique = etatRef.current.boutiques.find((b) => b.id === boutiqueId);
    if (!boutique) return 'Boutique introuvable.';
    if (defaut.moyenId) {
      const moyen = (etatRef.current.moyensEnregistres[boutiqueId] ?? []).find((m) => m.id === defaut.moyenId);
      if (!moyen || !moyen.actif) return 'Ce moyen de paiement n’existe plus pour cette boutique.';
      if (moyen.labelMasque !== defaut.labelMasque) return 'Le moyen par défaut ne correspond pas à un moyen enregistré.';
    }
    setEtat((e) => {
      const maj: EtatLocal = {
        ...e,
        boutiques: e.boutiques.map((b) =>
          b.id === boutiqueId ? { ...b, moyenPaiementDefaut: { ...defaut } } : b,
        ),
      };
      sauver(maj);
      return maj;
    });
    enregistrerAction(
      'moyen_defaut',
      `Moyen par défaut de ${boutique.nom} : ${defaut.labelMasque}${parAdmin ? ' (défini par l’admin)' : ''}`,
      {
        boutiqueId,
        type: defaut.type,
        labelMasque: defaut.labelMasque,
        derniersChiffres: defaut.derniersChiffres,
        ...(defaut.moyenId ? { moyenId: defaut.moyenId } : {}),
        ...(defaut.reseau ? { reseau: defaut.reseau } : {}),
        ...(defaut.titulaire ? { titulaire: defaut.titulaire } : {}),
      },
    );
    return undefined;
  }

  /**
   * Crée un compte boutiquier (v0.9.1, D41) : l'admin saisit la boutique
   * et choisit le moyen de paiement par défaut (obligatoire — « Espèces »
   * est proposé par défaut). La boutique naît « en_attente » : l'admin
   * l'approuve ensuite (BoutiquesAdmin), et le boutiquier se connecte
   * alors avec son numéro de téléphone et le code 1234 (démo).
   * Le numéro de téléphone du compte sert de connexion : il doit être
   * malien (8 chiffres) et libre. La charge de synchro ne porte que le
   * masqué. Renvoie la boutique créée, ou un message d'erreur.
   */
  function creerBoutiquier(
    saisie: SaisieBoutiquier,
  ): { boutique?: Boutique; erreur?: string } {
    const nom = (saisie.nom || '').trim();
    const gerant = (saisie.gerant || '').trim();
    const local = normaliserTelephone(saisie.telephone);
    const quartier = (saisie.quartier || '').trim();
    const adresse = (saisie.adresse || '').trim();
    if (nom.length < 2) return { erreur: 'Écrivez le nom de la boutique (2 caractères au moins).' };
    if (gerant.length < 2) return { erreur: 'Écrivez le nom du gérant ou de la gérante (2 caractères au moins).' };
    if (!/^\d{8}$/.test(local)) {
      return { erreur: 'Écrivez un numéro malien à 8 chiffres pour le compte (ex. 70 00 00 01).' };
    }
    if (quartier.length < 2) return { erreur: 'Écrivez le quartier de la boutique.' };
    if (adresse.length < 2) return { erreur: 'Écrivez un repère pour trouver la boutique (ex. près du marché).' };
    const erreurDefaut = validerMoyenDefaut(saisie.moyenDefaut);
    if (erreurDefaut) return { erreur: erreurDefaut };
    const telephonePris =
      COMPTES_TEST.some((c) => c.role === 'boutiquier' && c.telephoneLocal === local) ||
      etatRef.current.comptesAjoutes.some((c) => c.telephoneLocal === local);
    if (telephonePris) {
      return { erreur: 'Ce numéro est déjà utilisé par un autre compte boutiquier.' };
    }
    const numeros = etatRef.current.boutiques
      .map((b) => /^B(\d+)$/.exec(b.id)?.[1])
      .filter((n): n is string => n !== undefined)
      .map(Number);
    const id = `B${(numeros.length > 0 ? Math.max(...numeros) : 112) + 1}`;
    // Le défaut électronique est aussi enregistré comme moyen de la
    // boutique (masqué uniquement) pour que le boutiquier le retrouve
    // dans « Mes moyens de paiement ».
    let moyenId: string | undefined;
    let moyensAjoutes: MoyenEnregistre[] = [];
    if (saisie.moyenDefaut.type !== 'especes') {
      moyenId = 'ME-' + Date.now().toString(36).toUpperCase();
      moyensAjoutes = [
        {
          id: moyenId,
          boutiqueId: id,
          type: saisie.moyenDefaut.type,
          labelMasque: saisie.moyenDefaut.labelMasque,
          derniersChiffres: saisie.moyenDefaut.derniersChiffres,
          ...(saisie.moyenDefaut.reseau ? { reseau: saisie.moyenDefaut.reseau } : {}),
          ...(saisie.moyenDefaut.titulaire ? { titulaire: saisie.moyenDefaut.titulaire } : {}),
          actif: true,
          creeLe: formaterDate(new Date()),
        },
      ];
    }
    const defaut: MoyenDefaut = { ...saisie.moyenDefaut, ...(moyenId ? { moyenId } : {}) };
    const boutique: Boutique = {
      id,
      nom,
      gerant,
      telephone: `+223 ${local.replace(/(\d{2})(?=\d)/g, '$1 ')}`,
      quartier,
      adresse,
      rccm: (saisie.rccm || '').trim(),
      statut: 'en_attente',
      capacite: (saisie.capacite || '').trim(),
      moyenPaiementDefaut: defaut,
    };
    const compte: CompteAjoute = { telephoneLocal: local, boutiqueId: id, label: `${nom} — ${gerant} (${quartier})` };
    setEtat((e) => {
      const maj: EtatLocal = {
        ...e,
        boutiques: [...e.boutiques, boutique],
        comptesAjoutes: [...e.comptesAjoutes, compte],
        moyensEnregistres:
          moyensAjoutes.length > 0
            ? { ...e.moyensEnregistres, [id]: moyensAjoutes }
            : e.moyensEnregistres,
      };
      sauver(maj);
      return maj;
    });
    enregistrerAction(
      'boutiquier_cree',
      `Compte boutiquier créé : ${nom} (${quartier}) — moyen par défaut ${defaut.labelMasque}`,
      {
        boutique: {
          id,
          nom,
          gerant,
          telephone: boutique.telephone,
          quartier,
          adresse,
          rccm: boutique.rccm,
          capacite: boutique.capacite,
        },
        moyenDefaut: {
          type: defaut.type,
          labelMasque: defaut.labelMasque,
          derniersChiffres: defaut.derniersChiffres,
          ...(defaut.moyenId ? { moyenId: defaut.moyenId } : {}),
          ...(defaut.reseau ? { reseau: defaut.reseau } : {}),
          ...(defaut.titulaire ? { titulaire: defaut.titulaire } : {}),
        },
      },
    );
    return { boutique };
  }

  /**
   * Le boutiquier demande à l'admin de changer son moyen de paiement par
   * défaut (v0.9.1, D41). Une seule demande en attente par boutique à la
   * fois. La charge de synchro ne porte que le masqué.
   */
  function demanderChangementMoyen(
    boutiqueId: string,
    defaut: MoyenDefaut,
  ): string | undefined {
    const erreurDefaut = validerMoyenDefaut(defaut);
    if (erreurDefaut) return erreurDefaut;
    const boutique = etatRef.current.boutiques.find((b) => b.id === boutiqueId);
    if (!boutique) return 'Boutique introuvable.';
    if (boutique.moyenPaiementDefaut.labelMasque === defaut.labelMasque) {
      return 'Ce moyen est déjà votre moyen de paiement par défaut.';
    }
    if (etatRef.current.demandesChangementMoyen.some((d) => d.boutiqueId === boutiqueId && d.statut === 'en_attente')) {
      return 'Une demande est déjà en attente chez l’admin — attendez sa réponse avant d’en envoyer une autre.';
    }
    const demande: DemandeChangementMoyen = {
      id: 'DCM-' + Date.now().toString(36).toUpperCase(),
      boutiqueId,
      type: defaut.type,
      labelMasque: defaut.labelMasque,
      derniersChiffres: defaut.derniersChiffres,
      ...(defaut.moyenId ? { moyenId: defaut.moyenId } : {}),
      ...(defaut.reseau ? { reseau: defaut.reseau } : {}),
      ...(defaut.titulaire ? { titulaire: defaut.titulaire } : {}),
      statut: 'en_attente',
      creeLe: formaterDate(new Date()),
    };
    setEtat((e) => {
      const maj: EtatLocal = { ...e, demandesChangementMoyen: [demande, ...e.demandesChangementMoyen] };
      sauver(maj);
      return maj;
    });
    enregistrerAction(
      'demande_changement_moyen',
      `Demande de changement de moyen par défaut (${boutique.nom}) : ${defaut.labelMasque}`,
      {
        boutiqueId,
        type: defaut.type,
        labelMasque: defaut.labelMasque,
        derniersChiffres: defaut.derniersChiffres,
        ...(defaut.moyenId ? { moyenId: defaut.moyenId } : {}),
        ...(defaut.reseau ? { reseau: defaut.reseau } : {}),
        ...(defaut.titulaire ? { titulaire: defaut.titulaire } : {}),
      },
    );
    return undefined;
  }

  /**
   * L'admin traite une demande de changement de moyen par défaut (v0.9.1,
   * D41) : « appliquer » change le défaut de la boutique (le moyen est
   * enregistré s'il ne l'était pas encore), « refuser » exige un motif.
   */
  function traiterDemandeChangementMoyen(
    demandeId: string,
    decision: 'appliquer' | 'refuser',
    motifRefus?: string,
  ): string | undefined {
    const demande = etatRef.current.demandesChangementMoyen.find((d) => d.id === demandeId);
    if (!demande) return 'Demande introuvable.';
    if (demande.statut !== 'en_attente') return 'Cette demande a déjà été traitée par l’admin.';
    if (decision === 'refuser' && !(motifRefus || '').trim()) {
      return 'Écrivez le motif du refus (le boutiquier le verra).';
    }
    const boutique = etatRef.current.boutiques.find((b) => b.id === demande.boutiqueId);
    if (!boutique) return 'Boutique introuvable.';
    if (decision === 'appliquer') {
      const defaut: MoyenDefaut = {
        type: demande.type,
        labelMasque: demande.labelMasque,
        derniersChiffres: demande.derniersChiffres,
        ...(demande.moyenId ? { moyenId: demande.moyenId } : {}),
        ...(demande.reseau ? { reseau: demande.reseau } : {}),
        ...(demande.titulaire ? { titulaire: demande.titulaire } : {}),
      };
      const erreurDefaut = validerMoyenDefaut(defaut);
      if (erreurDefaut) return erreurDefaut;
      // Le moyen demandé est enregistré pour la boutique s'il ne l'était
      // pas encore (masqué uniquement) — sauf « Espèces ».
      let moyenId = defaut.moyenId;
      let moyensAjoutes: MoyenEnregistre[] = [];
      if (defaut.type !== 'especes' && !moyenId) {
        const existant = (etatRef.current.moyensEnregistres[demande.boutiqueId] ?? []).find(
          (m) => m.actif && m.labelMasque === defaut.labelMasque,
        );
        if (existant) {
          moyenId = existant.id;
        } else {
          moyenId = 'ME-' + Date.now().toString(36).toUpperCase();
          moyensAjoutes = [
            {
              id: moyenId,
              boutiqueId: demande.boutiqueId,
              type: defaut.type,
              labelMasque: defaut.labelMasque,
              derniersChiffres: defaut.derniersChiffres,
              ...(defaut.reseau ? { reseau: defaut.reseau } : {}),
              ...(defaut.titulaire ? { titulaire: defaut.titulaire } : {}),
              actif: true,
              creeLe: formaterDate(new Date()),
            },
          ];
        }
      }
      const defautFinal: MoyenDefaut = { ...defaut, ...(moyenId ? { moyenId } : {}) };
      setEtat((e) => {
        const maj: EtatLocal = {
          ...e,
          boutiques: e.boutiques.map((b) =>
            b.id === demande.boutiqueId ? { ...b, moyenPaiementDefaut: defautFinal } : b,
          ),
          moyensEnregistres:
            moyensAjoutes.length > 0
              ? {
                  ...e.moyensEnregistres,
                  [demande.boutiqueId]: [...(e.moyensEnregistres[demande.boutiqueId] ?? []), ...moyensAjoutes],
                }
              : e.moyensEnregistres,
          demandesChangementMoyen: e.demandesChangementMoyen.map((d) =>
            d.id === demandeId ? { ...d, statut: 'appliquee', traiteLe: formaterDate(new Date()) } : d,
          ),
        };
        sauver(maj);
        return maj;
      });
      enregistrerAction(
        'demande_changement_moyen_traitee',
        `Demande appliquée (${boutique.nom}) : moyen par défaut → ${defautFinal.labelMasque}`,
        { demandeId, boutiqueId: demande.boutiqueId, decision: 'appliquer' },
      );
      return undefined;
    }
    setEtat((e) => {
      const maj: EtatLocal = {
        ...e,
        demandesChangementMoyen: e.demandesChangementMoyen.map((d) =>
          d.id === demandeId
            ? { ...d, statut: 'refusee', traiteLe: formaterDate(new Date()), motifRefus: (motifRefus || '').trim() }
            : d,
        ),
      };
      sauver(maj);
      return maj;
    });
    enregistrerAction(
      'demande_changement_moyen_traitee',
      `Demande refusée (${boutique.nom}) : ${demande.labelMasque} — ${(motifRefus || '').trim()}`,
      { demandeId, boutiqueId: demande.boutiqueId, decision: 'refuser', motifRefus: (motifRefus || '').trim() },
    );
    return undefined;
  }

  /**
   * Un nouveau compte s'inscrit lui-même (v0.9.3, D46) : boutiquier,
   * livreur ou animateur. La demande est créée « en attente » — aucun
   * compte actif sans validation admin (même principe que la création
   * admin D41). Une seule demande en attente par numéro. En
   * démonstration, la demande est conservée localement sur le téléphone ;
   * aucune action de synchro n'est mise en file (le serveur n'a pas
   * encore de modèle pour les demandes — voir VERIFICATION-093).
   */
  function soumettreDemandeInscription(saisie: {
    role: 'boutiquier' | 'livreur' | 'animateur';
    nom: string;
    gerant?: string;
    telephone: string;
    quartier: string;
    repere?: string;
    moyenDefaut?: MoyenDefaut;
  }): { demande?: DemandeInscription; erreur?: string } {
    const nom = (saisie.nom || '').trim();
    const gerant = (saisie.gerant || '').trim();
    const local = normaliserTelephone(saisie.telephone);
    const quartier = (saisie.quartier || '').trim();
    const repere = (saisie.repere || '').trim();
    if (saisie.role === 'boutiquier') {
      if (nom.length < 2) return { erreur: 'Écrivez le nom de la boutique (2 caractères au moins).' };
      if (gerant.length < 2) return { erreur: 'Écrivez le nom du gérant ou de la gérante (2 caractères au moins).' };
    } else if (nom.length < 2) {
      return { erreur: 'Écrivez votre nom complet (2 caractères au moins).' };
    }
    if (!/^\d{8}$/.test(local)) {
      return { erreur: 'Écrivez un numéro malien à 8 chiffres (ex. 70 00 00 01).' };
    }
    if (quartier.length < 2) return { erreur: 'Écrivez votre quartier.' };
    if (saisie.role === 'boutiquier') {
      if (repere.length < 2) return { erreur: 'Écrivez un repère pour trouver la boutique (ex. près du marché).' };
      const erreurDefaut = validerMoyenDefaut(saisie.moyenDefaut);
      if (erreurDefaut) return { erreur: erreurDefaut };
    }
    const telephonePris =
      COMPTES_TEST.some((c) => c.telephoneLocal === local) ||
      etatRef.current.comptesAjoutes.some((c) => c.telephoneLocal === local) ||
      etatRef.current.comptesTerrainAjoutes.some((c) => c.telephoneLocal === local) ||
      etatRef.current.demandesInscription.some((d) => d.telephoneLocal === local && d.statut === 'en_attente');
    if (telephonePris) {
      return { erreur: 'Ce numéro est déjà utilisé par un autre compte ou une demande en attente.' };
    }
    const demande: DemandeInscription = {
      id: 'DI-' + Date.now().toString(36).toUpperCase(),
      role: saisie.role,
      nom,
      ...(saisie.role === 'boutiquier' ? { gerant } : {}),
      telephoneLocal: local,
      quartier,
      ...(saisie.role === 'boutiquier' ? { repere } : {}),
      ...(saisie.role === 'boutiquier' && saisie.moyenDefaut ? { moyenDefaut: saisie.moyenDefaut } : {}),
      statut: 'en_attente',
      creeLe: formaterDate(new Date()),
    };
    setEtat((e) => {
      const maj: EtatLocal = { ...e, demandesInscription: [demande, ...e.demandesInscription] };
      sauver(maj);
      return maj;
    });
    return { demande };
  }

  /**
   * Intègre une boutique au réseau (v0.9.3, D46) : son statut passe à
   * « active » dans le magasin. Appelé par l'approbation admin — que la
   * boutique vienne de la création admin (D41, `BoutiquesAdmin`) ou
   * d'une demande d'inscription approuvée — pour que la connexion du
   * boutiquier fonctionne ensuite normalement : la connexion vérifie
   * `boutique.statut === 'active'`, et `boutiquesApprouvees` (admin
   * store) seul ne suffisait pas — le boutiquier approuvé restait bloqué
   * sur « en attente d'affiliation » (latent depuis D41, découvert en
   * D46 en testant le parcours complet inscription → approbation →
   * connexion). Sans effet si la boutique est inconnue ou déjà active.
   */
  function integrerBoutique(boutiqueId: string): void {
    setEtat((e) => {
      if (!e.boutiques.some((b) => b.id === boutiqueId && b.statut !== 'active')) return e;
      const maj: EtatLocal = {
        ...e,
        boutiques: e.boutiques.map((b) => (b.id === boutiqueId ? { ...b, statut: 'active' } : b)),
      };
      sauver(maj);
      return maj;
    });
  }

  /**
   * L'admin traite une demande d'inscription (v0.9.3, D46).
   * « approuver » crée le compte (boutiquier : même création que
   * `creerBoutiquier` — boutique + compte + moyen par défaut — puis la
   * boutique est intégrée au réseau tout de suite, pour que la connexion
   * fonctionne normalement en une seule approbation ; livreur /
   * animateur : le code personnel attribué par l'admin, 4 chiffres,
   * unique pour le rôle) puis marque la demande approuvée. « refuser »
   * exige un motif, que le demandeur verra à sa prochaine tentative de
   * connexion.
   */
  function traiterDemandeInscription(
    demandeId: string,
    decision: 'approuver' | 'refuser',
    opts?: { motifRefus?: string; codePersonnel?: string },
  ): { boutiqueId?: string; erreur?: string } {
    const demande = etatRef.current.demandesInscription.find((d) => d.id === demandeId);
    if (!demande) return { erreur: 'Demande introuvable.' };
    if (demande.statut !== 'en_attente') return { erreur: 'Cette demande a déjà été traitée par l’admin.' };
    if (decision === 'refuser') {
      const motif = (opts?.motifRefus || '').trim();
      if (motif.length < 3) return { erreur: 'Écrivez le motif du refus (le demandeur le verra).' };
      setEtat((e) => {
        const maj: EtatLocal = {
          ...e,
          demandesInscription: e.demandesInscription.map((d) =>
            d.id === demandeId ? { ...d, statut: 'refusee', traiteLe: formaterDate(new Date()), motifRefus: motif } : d,
          ),
        };
        sauver(maj);
        return maj;
      });
      return {};
    }
    if (demande.role === 'boutiquier') {
      if (!demande.moyenDefaut) return { erreur: 'Cette demande n’a pas de moyen de paiement par défaut.' };
      const { boutique, erreur } = creerBoutiquier({
        nom: demande.nom,
        gerant: demande.gerant ?? '',
        telephone: demande.telephoneLocal,
        quartier: demande.quartier,
        adresse: demande.repere ?? '',
        moyenDefaut: demande.moyenDefaut,
      });
      if (erreur || !boutique) return { erreur: erreur ?? 'La création du compte a échoué.' };
      setEtat((e) => {
        const maj: EtatLocal = {
          ...e,
          // Une seule approbation suffit : la boutique est intégrée au
          // réseau tout de suite (voir `integrerBoutique`).
          boutiques: e.boutiques.map((b) => (b.id === boutique.id ? { ...b, statut: 'active' } : b)),
          demandesInscription: e.demandesInscription.map((d) =>
            d.id === demandeId
              ? { ...d, statut: 'approuvee', traiteLe: formaterDate(new Date()), boutiqueId: boutique.id }
              : d,
          ),
        };
        sauver(maj);
        return maj;
      });
      return { boutiqueId: boutique.id };
    }
    const code = (opts?.codePersonnel || '').replace(/\D/g, '').slice(0, 4);
    if (!/^\d{4}$/.test(code)) return { erreur: 'Attribuez un code personnel à 4 chiffres pour ce compte.' };
    const codePris =
      COMPTES_TEST.some((c) => c.role === demande.role && c.codePersonnel === code) ||
      etatRef.current.comptesTerrainAjoutes.some((c) => c.role === demande.role && c.codePersonnel === code);
    if (codePris) return { erreur: 'Ce code est déjà utilisé par un autre compte de ce rôle.' };
    const compte: CompteTerrainAjoute = {
      telephoneLocal: demande.telephoneLocal,
      role: demande.role,
      nom: demande.nom,
      codePersonnel: code,
      quartier: demande.quartier,
    };
    setEtat((e) => {
      const maj: EtatLocal = {
        ...e,
        comptesTerrainAjoutes: [...e.comptesTerrainAjoutes, compte],
        demandesInscription: e.demandesInscription.map((d) =>
          d.id === demandeId
            ? { ...d, statut: 'approuvee', traiteLe: formaterDate(new Date()), codePersonnel: code }
            : d,
        ),
      };
      sauver(maj);
      return maj;
    });
    return {};
  }

  /** Ajoute une ligne au registre des transactions (v0.9.0) : la plus
   *  récente d'abord, 200 au maximum. Jamais de nom de client. */
  function ajouterTransaction(tx: TransactionRegistre): void {
    setEtat((e) => {
      const maj: EtatLocal = {
        ...e,
        registreTransactions: [tx, ...e.registreTransactions.filter((t) => t.reference !== tx.reference)].slice(0, 200),
      };
      sauver(maj);
      return maj;
    });
  }

  /** Fusionne le registre tiré du serveur (v0.9.0) : la version serveur
   *  fait foi pour une référence déjà connue ; les lignes locales
   *  absentes du serveur sont conservées. */
  function fusionnerTransactionsServeur(serveur: TransactionRegistre[]): void {
    setEtat((e) => {
      const parReference = new Map(serveur.map((t) => [t.reference, t]));
      const locales = e.registreTransactions.filter((t) => !parReference.has(t.reference));
      const maj: EtatLocal = {
        ...e,
        registreTransactions: [...serveur, ...locales].slice(0, 200),
      };
      sauver(maj);
      return maj;
    });
  }

  /** Réinitialise les données EXEMPLE (la session et le rôle sont conservés). */
  function reinitialiserDonneesExemple() {
    const frais = etatInitial();
    frais.role = etat.role;
    frais.session = etat.session;
    frais.nomConnecte = etat.nomConnecte;
    frais.modeDemo = etat.modeDemo;
    setEtat(frais);
    sauver(frais);
  }

  const enAttente = etat.file.filter((a) => a.statut === 'en_attente' || a.statut === 'erreur').length;

  return {
    etat,
    enLigne,
    enAttente,
    mettreAJour,
    enregistrerAction,
    synchroniserMaintenant,
    definirSession,
    deconnecter,
    stockDe,
    notificationsNonLues,
    marquerNotificationsLues,
    enregistrerMouvement,
    enregistrerVenteJour,
    enregistrerComptage,
    enregistrerAjustementStock,
    appliquerReception,
    ajouterCommande,
    validerCommande,
    preparerCommande,
    assignerCommande,
    accepterCommande,
    refuserCommandeLivreur,
    retirerCommande,
    signalerEchecLivraison,
    replanifierCommande,
    envoyerMessageLivraison,
    relancerCommande,
    enregistrerRemiseCaisse,
    enregistrerMoyen,
    supprimerMoyen,
    definirMoyenDefaut,
    creerBoutiquier,
    integrerBoutique,
    soumettreDemandeInscription,
    traiterDemandeInscription,
    demanderChangementMoyen,
    traiterDemandeChangementMoyen,
    ajouterTransaction,
    fusionnerTransactionsServeur,
    reinitialiserDonneesExemple,
    // Données de référence (EXEMPLE) — lecture seule, partagées par les écrans.
    // v0.5.0 : catalogue vivant (produits ajoutés par l'admin) ; le boutiquier
    // ne voit que les produits ouverts à SA boutique.
    produits: etat.role === 'boutiquier' ? produitsDeLaBoutique(etat.boutiqueId) : [...PRODUITS],
    boutiques: etat.boutiques,
    // Visites graine + visites planifiées par l'animateur (N02).
    visites: [...VISITES_GRAINE, ...etat.visitesAjoutees],
  };
}
