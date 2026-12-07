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
  Commande,
  CreditClient,
  DiagnosticAnimateur,
  EcartReception,
  JournalCredit,
  LivraisonConfirmee,
  MotifMouvement,
  MouvementStock,
  NotificationBoutiquier,
  RemiseCaisse,
  Role,
  SignalementLivreur,
  TourneePassee,
  TypeMouvement,
  VenteJourLocal,
  Visite,
} from '../data/seed';
import {
  BOUTIQUES,
  COMMANDES_GRAINE,
  CREDITS_GRAINE,
  JOURNAL_CREDIT_GRAINE,
  MOUVEMENTS_GRAINE,
  NOTIFICATIONS_GRAINE,
  PRODUITS,
  TOURNEES_PASSEES,
  VISITES_GRAINE,
  jourISO,
  resteARemettre,
} from '../data/seed';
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
     'livraison' {commandeId, moyen, montantEncaisse?, motifEcart?},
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
  /** Date/heure de la dernière synchronisation (affichée sur chaque écran). */
  derniereSynchro: string | null;
  file: ActionFile[];
  /** Bascule de démonstration : force le mode hors ligne même avec réseau. */
  horsLigneForce: boolean;
  /** Session téléphone + code (null en mode démo). */
  session: SessionMobile | null;
  /** Vrai quand l'écran de choix libre du rôle (mode démo) est affiché. */
  modeDemo: boolean;
  /** Dernières données tirées du serveur (prix, commandes, tournées). */
  donneesServeur: DonneesServeur | null;
  /** Dernier message d'erreur de synchronisation, le cas échéant. */
  derniereErreurSynchro: string | null;
}

const CLE = 'koroboro-boutiki-v1';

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
    derniereSynchro: null,
    file: [],
    horsLigneForce: false,
    session: null,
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
  function definirSession(session: SessionMobile, role: Role) {
    setEtat((e) => {
      const maj: EtatLocal = {
        ...e,
        session,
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
      const maj: EtatLocal = { ...e, session: null, role: null, modeDemo: false };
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
   * stock, les écarts (abîmé / manquant) sont tracés. Renvoie un message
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
        return `Reçu + abîmé dépasse la quantité commandée pour ${attendue.nom} (${attendue.quantite}).`;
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
    };
    setEtat((e) => {
      const maj: EtatLocal = { ...e, remisesCaisse: [remise, ...e.remisesCaisse] };
      sauver(maj);
      return maj;
    });
    enregistrerAction(
      'remise_caisse',
      `Remise de caisse : ${fcfa(montant)} remis à l'admin — reste à remettre ${fcfa(reste - montant)}`,
    );
    return undefined;
  }

  /** Réinitialise les données EXEMPLE (la session et le rôle sont conservés). */
  function reinitialiserDonneesExemple() {
    const frais = etatInitial();
    frais.role = etat.role;
    frais.session = etat.session;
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
    enregistrerRemiseCaisse,
    reinitialiserDonneesExemple,
    // Données de référence (EXEMPLE) — lecture seule, partagées par les écrans.
    // v0.5.0 : catalogue vivant (produits ajoutés par l'admin) ; le boutiquier
    // ne voit que les produits ouverts à SA boutique.
    produits: etat.role === 'boutiquier' ? produitsDeLaBoutique(etat.boutiqueId) : [...PRODUITS],
    boutiques: BOUTIQUES,
    // Visites graine + visites planifiées par l'animateur (N02).
    visites: [...VISITES_GRAINE, ...etat.visitesAjoutees],
  };
}
