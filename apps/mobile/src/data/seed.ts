// ---------------------------------------------------------------------------
// Données de démonstration EXEMPLE — Koroboro Boutiki (socle MVP, phase 1)
// ---------------------------------------------------------------------------
// AUCUNE donnée réelle : tous les prix sont fictifs et datés, tous les noms,
// numéros et adresses sont fictifs. Repris du prototype corrigé d'Issa
// (prototype-issa-v2-corrige.html, logique validée 243/243 tests) et du
// cahier des charges MVP v1.0 (16 références du cœur d'assortiment, §6).
// Les valeurs par défaut (couverture 7 jours, fenêtre 14 jours, seuils
// 3 jours ambre / 1 jour rouge, vendredi 18h, samedi, 20 000 FCFA) sont
// affichées « EXEMPLE — à confirmer » (voir DECISIONS.md, D2).
// ---------------------------------------------------------------------------

export type Role = 'boutiquier' | 'admin' | 'livreur' | 'animateur';

export interface Produit {
  id: string;
  nom: string;
  categorie: string;
  /** Prix de vente au boutiquier, liste hebdomadaire — EXEMPLE, FCFA. */
  prixVente: number;
  /** Prix d'achat chez le grossiste — EXEMPLE, visible par l'admin seul. */
  prixAchat: number;
  /** Format commandé par le boutiquier (sac, carton, bidon…). */
  formatLivraison: string;
  /** Format vendu au détail dans la boutique. */
  formatVente: string;
  image: string;
  enStock: boolean;
  /** Quantité en stock chez la boutique exemple B104. */
  stockB104: number;
  /** Date de péremption du lot en cours (EXEMPLE) — absente = pas de date saisie. */
  peremption?: string;
  /** Ventes des 14 derniers jours (EXEMPLE) — base du calcul des jours restants. */
  ventes14j: number;
  /** Boutiques qui voient ce produit (v0.5.0) — absent ou vide = toutes. */
  boutiques?: string[];
  /** Produit ajouté par l'admin depuis l'interface (v0.5.0). */
  ajouteParAdmin?: boolean;
}

export interface Boutique {
  id: string;
  nom: string;
  gerant: string;
  telephone: string;
  quartier: string;
  /** Adresse descriptive (EXEMPLE) : repère simple pour trouver la
   *  boutique sur la tournée (« près du marché de… »). */
  adresse: string;
  rccm: string;
  statut: 'active' | 'en_attente';
  capacite: string;
  /** Moyen de paiement par défaut du boutiquier (v0.9.1, D41) : choisi
   *  à la création du compte, affiché sur les informations du
   *  boutiquier, modifiable par lui ou par l'admin. Type + référence
   *  masquée seulement — jamais de numéro complet. */
  moyenPaiementDefaut: MoyenDefaut;
}

/** Statut d'une commande — modèle PARTAGÉ entre les trois rôles (v0.9.0,
 *  circuit livreur, D39). Chaîne complète :
 *  en_attente (envoyée) → confirmee (validée admin) → preparee →
 *  assignee (livreur + tournée) → acceptee (livreur) → en_route (colis
 *  retirés, en livraison) → livree | livree_partielle | echec_livraison
 *  (→ confirmee après replanification) ; receptionnee = confirmée par le
 *  boutiquier (preuve de livraison, clôture) ; refusee = refusée par l'admin.
 *  Mêmes libellés partout (LIBELLES_STATUT_COMMANDE) : le boutiquier,
 *  l'admin et le livreur voient exactement le même mot pour le même état. */
export type StatutCommande =
  | 'en_attente'
  | 'confirmee'
  | 'preparee'
  | 'assignee'
  | 'acceptee'
  | 'en_route'
  | 'livree'
  | 'livree_partielle'
  | 'echec_livraison'
  | 'refusee'
  | 'receptionnee';

/** Libellé + ton de pastille partagés pour chaque statut (v0.9.0). */
export const LIBELLES_STATUT_COMMANDE: Record<StatutCommande, { label: string; ton: 'ok' | 'ambre' | 'rouge' | 'bleu' | 'gris' }> = {
  en_attente: { label: 'Envoyée — en attente', ton: 'ambre' },
  confirmee: { label: 'Validée par Koroboro', ton: 'ambre' },
  preparee: { label: 'En préparation', ton: 'ambre' },
  assignee: { label: 'Assignée au livreur', ton: 'ambre' },
  acceptee: { label: 'Acceptée par le livreur', ton: 'ambre' },
  en_route: { label: 'En livraison', ton: 'ambre' },
  livree: { label: 'Livrée', ton: 'ok' },
  livree_partielle: { label: 'Livrée (partiel)', ton: 'ambre' },
  echec_livraison: { label: 'Échec de livraison', ton: 'rouge' },
  refusee: { label: 'Refusée', ton: 'rouge' },
  receptionnee: { label: 'Réception confirmée', ton: 'ok' },
};

export interface LigneCommande {
  produitId: string;
  nom: string;
  quantite: number;
  /** Prix unitaire au moment de la commande (liste datée), FCFA. */
  prix: number;
  /** Prix unitaire avant promotion (v0.9.0) — absent = pas de promotion. */
  prixAvantPromotion?: number;
  /** Promotion appliquée à cette ligne (v0.9.0). */
  promotionId?: string;
}

export type MoyenPaiement = 'especes' | 'orange_money' | 'moov_money' | 'wave' | 'carte_bancaire';

export interface Commande {
  id: string;
  boutiqueId: string;
  boutiqueNom: string;
  quartier: string;
  lignes: LigneCommande[];
  /** Total à payer (après remises, v0.9.0). */
  total: number;
  /** Total avant remises (v0.9.0) — absent = pas de promotion. */
  sousTotal?: number;
  /** Remise totale des promotions (v0.9.0) — 0 ou absent = pas de remise. */
  remise?: number;
  /** Promotions appliquées (v0.9.0) : promotion, produit, montant remisé. */
  promotionsAppliquees?: { promotionId: string; produitId: string; remise: number }[];
  paiement: MoyenPaiement;
  statut: StatutCommande;
  grossiste: string;
  livreur: string;
  creeLe: string;
  /** Montant réellement encaissé à la livraison (EXEMPLE) — sert au
   *  rapprochement admin (A11). Absent = montant attendu = total. */
  montantEncaisse?: number;
  /** Motif de l'écart entre attendu et encaissé (EXEMPLE). */
  motifEcart?: string;
  /** v0.9.0 (circuit livreur, D39) : motif structuré d'un échec de
   *  livraison (Client absent / Adresse introuvable / Refus de réception /
   *  Boutique fermée / Autre) — la commande repart en replanification. */
  motifEchec?: string;
  /** v0.9.0 : date/heure d'assignation au livreur (affichage). */
  assigneeLe?: string;
}

export interface CreditClient {
  id: string;
  client: string;
  montant: number;
  date: string;
  telephone: string;
}

export interface Visite {
  id: string;
  boutiqueId: string;
  boutiqueNom: string;
  quartier: string;
  motif: string;
  statut: 'a_faire' | 'faite';
  /** Jour prévu de la visite (N02 — planning). */
  jour?: string;
}

export interface Tournee {
  id: string;
  jour: string;
  quartier: string;
  livreur: string;
  grossiste: string;
  arrets: { commandeId: string; boutiqueNom: string; quartier: string; montant: number }[];
}

/* --- Écrans métier livreur / animateur (phase 2) ---------------------------
   Types repris du prototype corrigé d'Issa (logique 243/243) et de la spec v2.
   Règle d'or (prototype, action driver-deliver) : une commande payée par
   mobile money (Orange Money / Moov Money / Wave) est déjà payée — le
   livreur n'encaisse rien et rien ne finit en espèces dans la caisse.
   Seules les espèces à la livraison sont à encaisser. ---------------------- */

/** Motifs de signalement du livreur (L03 — spec §4.3 étape 6 + tâche). */
export const MOTIFS_SIGNALEMENT = [
  'Boutique fermée',
  'Client absent',
  'Retard',
  'Colis endommagé',
  'Produit manquant',
  'Refus partiel',
  'Route impraticable',
  'Autre',
] as const;
export type MotifSignalement = (typeof MOTIFS_SIGNALEMENT)[number];

/* --- Circuit livreur 0.9.0 (D39) — échecs, messages, positions GPS --------- */

/** Motifs structurés d'un échec de livraison (v0.9.0) : l'échec est un état
 *  du circuit (pas un simple signalement) et la commande repart en
 *  replanification chez l'admin. */
export const MOTIFS_ECHEC_LIVRAISON = [
  'Client absent',
  'Adresse introuvable',
  'Refus de réception',
  'Boutique fermée',
  'Autre',
] as const;
export type MotifEchecLivraison = (typeof MOTIFS_ECHEC_LIVRAISON)[number];

/** Message du fil de discussion d'une livraison (v0.9.0) : livreur, admin et
 *  boutiquier de la commande échangent dans l'app, avec horodatage. Les
 *  messages suivent la file offline (envoyés dès le retour du réseau). */
export interface MessageLivraison {
  id: string;
  commandeId: string;
  auteurRole: 'livreur' | 'admin' | 'boutiquier';
  auteurNom: string;
  texte: string;
  creeLe: string;
  /** Vrai quand le message est parti au serveur (faux tant qu'il est en
   *  file hors ligne). */
  envoye: boolean;
}

/** Positions GPS EXEMPLE (v0.9.0) — Bamako et ses quartiers. Coordonnées
 *  approximatives, étiquetées EXEMPLE : elles placent les repères sur la
 *  carte, elles ne remplacent pas l'adresse (quartier + repère + téléphone)
 *  qui reste le moyen de trouver la boutique, surtout hors ligne. */
export interface PositionExemple {
  lat: number;
  lng: number;
  label: string;
}

export const CENTRE_CARTE_BAMAKO: PositionExemple = {
  lat: 12.6392,
  lng: -8.0029,
  label: 'Bamako (EXEMPLE)',
};

/** Point de retrait des colis — stock central Koroboro (EXEMPLE) : jambe 1
 *  du flux (le livreur y récupère les colis avant de partir en tournée). */
export const POINT_RETRAIT_EXEMPLE: PositionExemple & { adresse: string } = {
  lat: 12.645,
  lng: -8.005,
  label: 'Stock central Koroboro (EXEMPLE)',
  adresse: 'Quartier du Grand Marché, près du marché — Bamako (EXEMPLE)',
};

/** Position du livreur au départ de la tournée (EXEMPLE). */
export const POSITION_LIVREUR_EXEMPLE: PositionExemple = {
  lat: 12.63,
  lng: -8.01,
  label: 'Ma position (EXEMPLE)',
};

/** Position GPS EXEMPLE par boutique (quartier + repère, jamais un numéro
 *  de rue : les adresses maliennes n'en ont pas). */
export const POSITIONS_BOUTIQUES_EXEMPLE: Record<string, PositionExemple> = {
  B104: { lat: 12.5573, lng: -8.0257, label: 'Kalaban Coura — près du marché (EXEMPLE)' },
  B105: { lat: 12.5612, lng: -8.0198, label: 'Kalaban Coura — rue principale, face à la mosquée (EXEMPLE)' },
  B106: { lat: 12.5538, lng: -8.0312, label: 'Kalaban Coura — à côté de la station (EXEMPLE)' },
  B109: { lat: 12.6167, lng: -8.0333, label: 'Sébénikoro — près du grand marché (EXEMPLE)' },
  B112: { lat: 12.6083, lng: -7.9833, label: 'Badalabougou — rue du fleuve (EXEMPLE)' },
};

/** Signalement de problème du livreur (L03) — visible par l'admin (A07/A13).
 *  Photo : impossible dans cette maquette — la prise de photo avec
 *  l'appareil sera ajoutée en phase suivante (le problème est décrit en texte). */
export interface SignalementLivreur {
  id: string;
  commandeId: string;
  boutiqueNom: string;
  motif: MotifSignalement;
  note: string;
  creeLe: string;
  /** Livreur auteur du signalement (v0.9.1, D42) : un livreur ne voit
   *  que SES signalements ; absent = visible par tous (anciennes données). */
  livreur?: string;
}

/** Motifs d'écart entre le montant attendu et le montant réellement encaissé
 *  en espèces (spec §4.3 étape 5 — l'écart est signalé à l'admin, jamais bloquant). */
export const MOTIFS_ECART = ['Remise accordée', 'Produit manquant', 'Autre'] as const;
export type MotifEcart = (typeof MOTIFS_ECART)[number];

/** Livraison confirmée par le livreur (L02) : confirmation par produit +
 *  réception par le boutiquier (code de réception ou nom de la personne) +
 *  encaissement. `montantEncaisse` n'existe que pour les espèces : une
 *  livraison payée par mobile money a `montantEncaisse: null` et ne figure
 *  jamais dans la caisse espèces. */
export interface LivraisonConfirmee {
  id: string;
  commandeId: string;
  boutiqueNom: string;
  /** Livreur qui a effectué la livraison (v0.9.1, D42) : la caisse et
   *  l'historique sont filtrés par livreur connecté. */
  livreur?: string;
  /** Montant qui aurait dû être encaissé pour ce qui a été livré
   *  (total de la commande si livraison complète, valeur des lignes
   *  livrées si livraison partielle). */
  montantAttendu: number;
  /** Montant réellement encaissé en espèces ; null si payé par mobile money. */
  montantEncaisse: number | null;
  moyen: MoyenPaiement;
  /** Écart = attendu − encaissé (espèces seulement), 0 si aucun écart. */
  ecart: number;
  motifEcart: MotifEcart | null;
  /** Code de réception (4 chiffres) donné par le boutiquier, ou vide. */
  codeReception: string;
  /** Nom de la personne qui a reçu les produits. */
  recuPar: string;
  creeLe: string;
  /** Vrai si une partie de la commande n'a pas été livrée (manquant /
   *  endommagé) : la livraison est confirmée pour les lignes livrées et un
   *  signalement est envoyé automatiquement pour le reste (v0.6.0). */
  partielle: boolean;
  /** Lignes non livrées (manquant / endommagé) — vides si livraison complète. */
  lignesNonLivrees: { nom: string; quantite: number; etat: 'manquant' | 'abime' }[];
}

/** Les 5 manques du diagnostic animateur (N04/B02 — tels que demandés pour
 *  cette phase : stock, prix, crédit, local, autre). Écart noté avec le
 *  prototype corrigé, qui listait stock / équipement / présentation /
 *  formation / trésorerie — à confirmer par Issa (voir DECISIONS.md D12). */
export const MANQUES_DIAGNOSTIC = [
  { id: 'stock', label: 'Stock' },
  { id: 'prix', label: 'Prix' },
  { id: 'credit', label: 'Crédit' },
  { id: 'local', label: 'Local' },
  { id: 'autre', label: 'Autre' },
] as const;
export type ManqueDiagnosticId = (typeof MANQUES_DIAGNOSTIC)[number]['id'];

/** Diagnostic des manques (N04) — enregistré par l'animateur, visible par
 *  l'admin dans la fiche boutique (A09). */
export interface DiagnosticAnimateur {
  id: string;
  visiteId: string;
  boutiqueId: string;
  boutiqueNom: string;
  quartier: string;
  manques: ManqueDiagnosticId[];
  /** Remarque courte par manque coché : « manque → remarque ». */
  remarques: { manque: ManqueDiagnosticId; texte: string }[];
  /** Ce qui a été convenu avec le boutiquier. */
  actionsConvenues: string;
  /** Compte rendu de la visite (N03). */
  compteRendu: string;
  creeLe: string;
}

/** Contrôle des standards du pilote, coché pendant la visite (N03, spec §4.6). */
export const CONTROLE_STANDARDS = [
  'Produits disponibles',
  'Prix affichés conformes à la liste',
  'Cahier de crédit tenu',
] as const;

/** Tournée passée (L04) — résumé EXEMPLE, montants séparés espèces / mobile money. */
export interface TourneePassee {
  id: string;
  jour: string;
  quartier: string;
  /** Livreur de la tournée (v0.9.1, D42) : l'historique est filtré par
   *  livreur connecté ; absent = visible par tous (anciennes données). */
  livreur?: string;
  arretsLivres: number;
  arretsTotal: number;
  especesEncaissees: number;
  mobileMoney: number;
  problemes: string[];
  /** Détail des arrêts (v0.6.0) : visible au tap sur la tournée. */
  arrets?: { boutiqueNom: string; montant: number; statut: 'livre' | 'probleme' }[];
}

/** Remise d'espèces du livreur à l'admin (v0.6.0, caisse du jour) :
 *  enregistrée localement puis tracée dans la file (action locale,
 *  sans charge serveur — pas d'endpoint de remise côté serveur). */
export interface RemiseCaisse {
  id: string;
  montant: number;
  creeLe: string;
  /** Livreur auteur de la remise (v0.9.1, D42). */
  livreur?: string;
}

/** État d'une ligne de commande vérifiée par le livreur à l'arrêt
 *  (v0.6.0, livraison partielle) : livrée, manquante ou endommagée. */
export type EtatLigneLivraison = 'livre' | 'manquant' | 'abime';

/** Valeur des lignes livrées (prix unitaire × quantité) — sert au
 *  montant à encaisser d'une livraison partielle : seuls les produits
 *  livrés sont facturés. Les lignes non vérifiées comptent comme livrées
 *  (elles le sont par défaut quand le livreur touche « Tout livré »). */
export function montantLivre(
  lignes: LigneCommande[],
  etats: Record<number, EtatLigneLivraison>,
): number {
  return lignes.reduce((s, l, i) => (etats[i] === 'manquant' || etats[i] === 'abime' ? s : s + l.prix * l.quantite), 0);
}

/** Lignes non livrées d'un arrêt, avec leur état (manquant / endommagé). */
export function lignesNonLivrees(
  lignes: LigneCommande[],
  etats: Record<number, EtatLigneLivraison>,
): { nom: string; quantite: number; etat: 'manquant' | 'abime' }[] {
  const out: { nom: string; quantite: number; etat: 'manquant' | 'abime' }[] = [];
  lignes.forEach((l, i) => {
    const etat = etats[i];
    if (etat === 'manquant' || etat === 'abime') out.push({ nom: l.nom, quantite: l.quantite, etat });
  });
  return out;
}

/** Espèces encaissées au total sur les livraisons données. */
export function especesEncaisseesTotal(livraisons: LivraisonConfirmee[]): number {
  return livraisons
    .filter((l) => l.moyen === 'especes')
    .reduce((s, l) => s + (l.montantEncaisse ?? 0), 0);
}

/** Espèces restant à remettre à l'admin (encaissées − déjà remises). */
export function resteARemettre(livraisons: LivraisonConfirmee[], remises: RemiseCaisse[]): number {
  const remis = remises.reduce((s, r) => s + r.montant, 0);
  return Math.max(0, especesEncaisseesTotal(livraisons) - remis);
}

/** Mouvement de stock (B23) : quantités seules, jamais de montant (CDC §7.4). */
export type TypeMouvement = 'entree' | 'sortie' | 'compte';
export type MotifMouvement = 'réception' | 'vente' | 'casse' | 'périmé' | 'compte' | 'comptage' | 'achat ailleurs';

export interface MouvementStock {
  id: string;
  produitId: string;
  nom: string;
  type: TypeMouvement;
  /** Quantité du mouvement (entrée/sortie) ou nouveau stock constaté (compte). */
  quantite: number;
  motif: MotifMouvement;
  date: string;
  auteur: string;
}

/** Vente du jour d'un boutiquier (v0.4.0) : quantité vendue au détail,
 *  sans montant (CDC §7.4 — quantités seules côté stock). `date` est le
 *  jour local « YYYY-MM-DD », `creeLe` l'heure d'enregistrement affichée. */
export interface VenteJourLocal {
  id: string;
  produitId: string;
  nom: string;
  quantite: number;
  date: string;
  creeLe: string;
}

/** Jour local « YYYY-MM-DD » (heure locale, pas UTC — une vente du soir
 *  reste une vente du jour même). */
export function jourISO(d = new Date()): string {
  const aaaa = d.getFullYear();
  const mois = String(d.getMonth() + 1).padStart(2, '0');
  const jour = String(d.getDate()).padStart(2, '0');
  return `${aaaa}-${mois}-${jour}`;
}

/** Écart de réception (B26) : seul le conforme entre en stock. */
export interface EcartReception {
  id: string;
  commandeId: string;
  produit: string;
  attendu: number;
  recuConforme: number;
  abime: number;
  manquant: number;
  date: string;
}

/** Notification simple (B16) : prix publiés, livraison, alertes stock. */
export type TypeNotification = 'prix' | 'livraison' | 'stock' | 'credit' | 'systeme';

export interface NotificationBoutiquier {
  id: string;
  type: TypeNotification;
  titre: string;
  texte: string;
  date: string;
  lue: boolean;
}

/** Ligne du journal du cahier de crédit (B14) : ajout, remboursement, solde. */
export type TypeJournalCredit = 'ajout' | 'remboursement' | 'solde';

export interface JournalCredit {
  id: string;
  creditId: string;
  client: string;
  type: TypeJournalCredit;
  montant: number;
  date: string;
}

// --- Liste de prix hebdomadaire (EXEMPLE, datée — règle CDC n° 6) -----------
export const LISTE_PRIX = {
  id: 'LP-2026-1213',
  label: 'Liste de prix de la semaine',
  valideDu: '13 déc. 2026',
  valideAu: '19 déc. 2026',
  mention: 'EXEMPLE — prix fictifs, à confirmer par Issa',
};

// --- Règles de fonctionnement (EXEMPLE — à confirmer, DECISIONS.md D2) ------
export const REGLES = {
  couvertureJours: 7,
  fenetreConsommationJours: 14,
  seuilAmbreJours: 3,
  seuilRougeJours: 1,
  fermetureCommandeJour: 'Vendredi',
  fermetureCommandeHeure: '18:00',
  jourLivraison: 'Samedi',
  commandeMinimaleFcfa: 20000,
};

/** Plafond du carnet de crédit d'un boutiquier (EXEMPLE — prototype corrigé). */
export const PLAFOND_CREDIT_FCFA = 350000;

/** Seuil du signal de réachat du pilote à J+90 (EXEMPLE — prototype corrigé). */
export const SEUIL_REACHAT_J90 = 3;

/** Code personnel de démonstration (dev seulement) : 1234 pour les comptes
 *  de test sans code personnel. Les livreurs ont chacun leur propre code
 *  personnel (v0.9.1, D42) : un livreur n'ouvre que SON compte, jamais
 *  celui d'un collègue — le code d'un autre livreur est refusé. */
export const CODE_DEV = '1234';

/** Comptes de test (développement seulement) — téléphone local (8 chiffres, Mali). */
/** Un compte boutiquier est rattaché à UNE boutique (`boutiqueId`) : il
 *  n'ouvre jamais que celle-ci (v0.5.0, cloisonnement par boutique).
 *  Un compte livreur est rattaché à UN livreur (`nom`) : il n'ouvre que
 *  SA tournée, SES commandes, SES encaissements et SES messages (v0.9.1,
 *  D42) — chaque livreur a son propre code personnel (`codePersonnel`),
 *  jamais partagé. */
export const COMPTES_TEST: { telephoneLocal: string; role: Role; label: string; email?: string; boutiqueId?: string; nom?: string; codePersonnel?: string }[] = [
  { telephoneLocal: '00000001', role: 'boutiquier', label: 'Boutiquier — Boutique Exemple #104 (Kalaban Coura)', email: 'boutiquier@koroboro.example', boutiqueId: 'B104', nom: 'Boutiquier Exemple' },
  { telephoneLocal: '00000002', role: 'admin', label: 'Admin central — tout le réseau du pilote', email: 'admin@koroboro.example', nom: 'Admin Exemple' },
  { telephoneLocal: '00000003', role: 'livreur', label: 'Moussa Traoré — tournée Kalaban Coura', nom: 'Moussa Traoré', codePersonnel: '1234' },
  { telephoneLocal: '00000005', role: 'livreur', label: 'Ibrahim Diallo — tournée Sébénikoro', nom: 'Ibrahim Diallo', codePersonnel: '5678' },
  { telephoneLocal: '00000006', role: 'livreur', label: 'Seydou Keïta — tournée Badalabougou', nom: 'Seydou Keïta', codePersonnel: '9012' },
  { telephoneLocal: '00000004', role: 'animateur', label: 'Animateur — quartier Kalaban Coura', nom: 'Animateur Exemple' },
];

/** Normalise un e-mail saisi : espaces retirés, minuscules. */
export function normaliserEmail(s: string): string {
  return (s || '').trim().toLowerCase();
}

/** Vrai si la saisie ressemble à un e-mail (contient '@'). */
export function estEmail(s: string): boolean {
  return (s || '').includes('@');
}

// --- Catalogue : 16 références du cœur d'assortiment (CDC §6) ---------------
export const PRODUITS: Produit[] = [
  { id: 'P01', nom: 'Riz Gambiaka 50 kg', categorie: 'Céréales', prixVente: 22500, prixAchat: 20000, formatLivraison: 'Sac', formatVente: 'Au kilo et au bol de mesure', image: '/images/produit-01-riz-gambiaka.png', enStock: true, stockB104: 4, ventes14j: 14 },
  { id: 'P02', nom: 'Huile Dinor 20 L', categorie: 'Huiles', prixVente: 18500, prixAchat: 16500, formatLivraison: 'Bidon', formatVente: 'Au litre, au demi-litre et au verre de mesure', image: '/images/produit-05-huile.png', enStock: true, stockB104: 2, ventes14j: 14 },
  { id: 'P03', nom: 'Sucre Sukala 50 kg', categorie: 'Sucre', prixVente: 26000, prixAchat: 23500, formatLivraison: 'Sac et carton de morceaux', formatVente: 'Au kilo, au sachet et à la pièce', image: '/images/produit-04-sucre.png', enStock: true, stockB104: 6, ventes14j: 7 },
  { id: 'P04', nom: 'Lait Nido 2,5 kg', categorie: 'Laitiers', prixVente: 11200, prixAchat: 10000, formatLivraison: 'Carton de boîtes et de sachets', formatVente: 'Boîte, sachet et mesure', image: '/images/produit-06-lait-poudre.png', enStock: true, stockB104: 3, ventes14j: 14, peremption: '15 janv. 2027' },
  { id: 'P05', nom: 'Concentré Tomate 2,2 kg', categorie: 'Conserves', prixVente: 3400, prixAchat: 3000, formatLivraison: 'Carton de boîtes', formatVente: 'Boîte et petite boîte', image: '/images/produit-07-tomate.png', enStock: true, stockB104: 8, ventes14j: 7, peremption: 'févr. 2027' },
  { id: 'P06', nom: 'Thé Achoura (carton 20)', categorie: 'Boissons', prixVente: 4800, prixAchat: 4200, formatLivraison: 'Carton de paquets', formatVente: 'Paquet et petit paquet', image: '/images/produit-10-the-vert.png', enStock: false, stockB104: 1, ventes14j: 14, peremption: '28 déc. 2026' },
  { id: 'P07', nom: 'Riz brisure importé 50 kg', categorie: 'Céréales', prixVente: 21000, prixAchat: 19000, formatLivraison: 'Sac', formatVente: 'Au kilo et au bol de mesure', image: '/images/produit-02-riz-brisure.png', enStock: true, stockB104: 6, ventes14j: 14 },
  { id: 'P08', nom: 'Riz parfumé 25 kg', categorie: 'Céréales', prixVente: 16500, prixAchat: 14800, formatLivraison: 'Sac', formatVente: 'Au kilo et au paquet', image: '/images/produit-03-riz-parfume.png', enStock: true, stockB104: 5, ventes14j: 7 },
  { id: 'P09', nom: 'Sardines (carton 50 boîtes)', categorie: 'Conserves', prixVente: 12500, prixAchat: 11200, formatLivraison: 'Carton de boîtes', formatVente: 'À la boîte', image: '/images/produit-08-sardines.png', enStock: true, stockB104: 4, ventes14j: 7 },
  { id: 'P10', nom: 'Cubes de bouillon (carton 24)', categorie: 'Conserves', prixVente: 4800, prixAchat: 4300, formatLivraison: 'Carton et boîte de cubes', formatVente: 'À la pièce et au sachet', image: '/images/produit-09-cubes-bouillon.png', enStock: true, stockB104: 10, ventes14j: 28 },
  { id: 'P11', nom: 'Café soluble (carton 6)', categorie: 'Boissons', prixVente: 5400, prixAchat: 4800, formatLivraison: 'Carton de sachets et de bocaux', formatVente: 'Sachet individuel et bocal', image: '/images/produit-11-cafe-soluble.png', enStock: true, stockB104: 6, ventes14j: 7 },
  { id: 'P12', nom: 'Farine de blé 25 kg', categorie: 'Céréales', prixVente: 11500, prixAchat: 10300, formatLivraison: 'Sac', formatVente: 'Au kilo et au sachet', image: '/images/produit-12-farine.png', enStock: true, stockB104: 5, ventes14j: 7 },
  { id: 'P13', nom: 'Pâtes alimentaires (carton 20)', categorie: 'Céréales', prixVente: 6200, prixAchat: 5500, formatLivraison: 'Carton de paquets', formatVente: 'Paquet', image: '/images/produit-13-pates.png', enStock: true, stockB104: 8, ventes14j: 14 },
  { id: 'P14', nom: 'Savon de ménage (carton 48)', categorie: 'Hygiène', prixVente: 5800, prixAchat: 5200, formatLivraison: 'Carton de pains et de morceaux', formatVente: 'À la pièce', image: '/images/produit-14-savon.png', enStock: true, stockB104: 12, ventes14j: 14 },
  { id: 'P15', nom: 'Lessive en poudre (carton 30)', categorie: 'Hygiène', prixVente: 4500, prixAchat: 4000, formatLivraison: 'Carton de sachets', formatVente: 'Sachet et mesure', image: '/images/produit-15-lessive.png', enStock: true, stockB104: 7, ventes14j: 7 },
  { id: 'P16', nom: 'Couches pour bébé (carton 4 paquets)', categorie: 'Hygiène', prixVente: 9600, prixAchat: 8600, formatLivraison: 'Carton de paquets par taille', formatVente: 'Paquet et à la pièce selon les boutiques', image: '/images/produit-16-couches.png', enStock: true, stockB104: 4, ventes14j: 14, peremption: 'mars 2027' },
];

// --- Boutiques affiliées (EXEMPLE) -------------------------------------------
export const BOUTIQUES: Boutique[] = [
  { id: 'B104', nom: 'Boutique Exemple #104', gerant: 'Gérant Exemple', telephone: '00 00 00 00 (exemple)', quartier: 'Kalaban Coura', adresse: 'Près du marché de Kalaban Coura', rccm: 'RCCM-EXEMPLE-104', statut: 'active', capacite: '18 m² · Stock sec', moyenPaiementDefaut: { type: 'orange_money', labelMasque: 'Orange Money ••• •• 01', derniersChiffres: '01', moyenId: 'ME-01' } },
  { id: 'B105', nom: 'Boutique Exemple #105', gerant: 'Gérante Exemple', telephone: '00 00 00 00 (exemple)', quartier: 'Kalaban Coura', adresse: 'Rue principale, face à la mosquée de Kalaban Coura', rccm: 'RCCM-EXEMPLE-105', statut: 'active', capacite: '15 m² · Stock sec', moyenPaiementDefaut: { type: 'especes', labelMasque: 'Espèces', derniersChiffres: '' } },
  { id: 'B106', nom: 'Boutique Exemple #106', gerant: 'Gérant Exemple', telephone: '00 00 00 00 (exemple)', quartier: 'Kalaban Coura', adresse: 'À côté de la station de Kalaban Coura', rccm: 'RCCM-EXEMPLE-106', statut: 'active', capacite: '20 m² · Stock sec', moyenPaiementDefaut: { type: 'especes', labelMasque: 'Espèces', derniersChiffres: '' } },
  { id: 'B109', nom: 'Boutique Exemple #109', gerant: 'Gérante Exemple', telephone: '00 00 00 00 (exemple)', quartier: 'Sébénikoro', adresse: 'Près du grand marché de Sébénikoro', rccm: 'RCCM-EXEMPLE-109', statut: 'active', capacite: '14 m² · Stock sec', moyenPaiementDefaut: { type: 'especes', labelMasque: 'Espèces', derniersChiffres: '' } },
  { id: 'B112', nom: 'Boutique Exemple #112', gerant: 'Gérant Exemple', telephone: '00 00 00 00 (exemple)', quartier: 'Badalabougou', adresse: 'Rue du fleuve, Badalabougou', rccm: 'RCCM-EXEMPLE-112', statut: 'en_attente', capacite: '22 m² · Zone Sud', moyenPaiementDefaut: { type: 'especes', labelMasque: 'Espèces', derniersChiffres: '' } },
];

// --- Commande graine (EXEMPLE) ------------------------------------------------
export const COMMANDES_GRAINE: Commande[] = [
  {
    id: 'KB-2026-0147',
    boutiqueId: 'B104',
    boutiqueNom: 'Boutique Exemple #104',
    quartier: 'Kalaban Coura',
    lignes: [{ produitId: 'P03', nom: 'Sucre Sukala 50 kg', quantite: 2, prix: 26000 }],
    total: 52000,
    paiement: 'especes',
    statut: 'en_route',
    grossiste: 'Grossiste Exemple',
    livreur: 'Moussa Traoré',
    creeLe: '05 déc. 2026, 09:15',
  },
  {
    // Commande livrée : sert à essayer la réception détaillée (B26).
    id: 'KB-2026-0146',
    boutiqueId: 'B104',
    boutiqueNom: 'Boutique Exemple #104',
    quartier: 'Kalaban Coura',
    lignes: [
      { produitId: 'P01', nom: 'Riz Gambiaka 50 kg', quantite: 1, prix: 22500 },
      { produitId: 'P05', nom: 'Concentré Tomate 2,2 kg', quantite: 2, prix: 3400 },
    ],
    total: 29300,
    paiement: 'orange_money',
    statut: 'livree',
    grossiste: 'Grossiste Exemple',
    livreur: 'Moussa Traoré',
    creeLe: '28 nov. 2026, 10:40',
  },
  {
    id: 'KB-2026-0148',
    boutiqueId: 'B105',
    boutiqueNom: 'Boutique Exemple #105',
    quartier: 'Kalaban Coura',
    lignes: [
      { produitId: 'P01', nom: 'Riz Gambiaka 50 kg', quantite: 1, prix: 22500 },
      { produitId: 'P02', nom: 'Huile Dinor 20 L', quantite: 1, prix: 18500 },
    ],
    total: 41000,
    paiement: 'orange_money',
    statut: 'en_route',
    grossiste: 'Grossiste Exemple',
    livreur: 'Moussa Traoré',
    creeLe: '05 déc. 2026, 09:40',
  },
  {
    id: 'KB-2026-0149',
    boutiqueId: 'B104',
    boutiqueNom: 'Boutique Exemple #104',
    quartier: 'Kalaban Coura',
    lignes: [
      { produitId: 'P04', nom: 'Lait Nido 2,5 kg', quantite: 1, prix: 11200 },
      { produitId: 'P10', nom: 'Cubes de bouillon (carton 24)', quantite: 2, prix: 4800 },
      { produitId: 'P14', nom: 'Savon de ménage (carton 48)', quantite: 1, prix: 5800 },
    ],
    total: 26600,
    paiement: 'wave',
    statut: 'en_route',
    grossiste: 'Grossiste Exemple',
    livreur: 'Moussa Traoré',
    creeLe: '05 déc. 2026, 10:05',
  },
  {
    // v0.9.1 (D42) : commande assignée à Ibrahim Diallo (Sébénikoro) —
    // elle apparaît dans SES « Commandes reçues », jamais chez Moussa
    // ou Seydou. Numéro 0142 (< 150, sous le compteur des nouvelles
    // commandes) : il ne collisionne pas avec la séquence.
    id: 'KB-2026-0142',
    boutiqueId: 'B109',
    boutiqueNom: 'Boutique Exemple #109',
    quartier: 'Sébénikoro',
    lignes: [
      { produitId: 'P01', nom: 'Riz Gambiaka 50 kg', quantite: 1, prix: 22500 },
      { produitId: 'P06', nom: 'Thé Achoura (carton 20)', quantite: 1, prix: 4800 },
    ],
    total: 27300,
    paiement: 'orange_money',
    statut: 'assignee',
    grossiste: 'Grossiste Exemple',
    livreur: 'Ibrahim Diallo',
    creeLe: '05 déc. 2026, 11:10',
  },
  {
    // v0.9.1 (D42) : commande assignée à Seydou Keïta (Badalabougou).
    id: 'KB-2026-0143',
    boutiqueId: 'B112',
    boutiqueNom: 'Boutique Exemple #112',
    quartier: 'Badalabougou',
    lignes: [
      { produitId: 'P02', nom: 'Huile Dinor 20 L', quantite: 1, prix: 18500 },
      { produitId: 'P14', nom: 'Savon de ménage (carton 48)', quantite: 1, prix: 5800 },
    ],
    total: 24300,
    paiement: 'especes',
    statut: 'assignee',
    grossiste: 'Grossiste Exemple',
    livreur: 'Seydou Keïta',
    creeLe: '05 déc. 2026, 11:25',
  },
  {
    // v0.9.1 (visibilité livreur, D40) : commandes ASSIGNÉES au livreur —
    // sans elles, la file « Commandes reçues » était vide et la section
    // restait invisible à l'ouverture. Numéros 0144/0145 inférieurs au
    // compteur (150), donc aucun conflit avec la séquence des nouvelles
    // commandes (voir le garde-fou nextOrderSeq, store.ts).
    // Fusion 0.9.1 (cohérence D40+D42) : assignées à Moussa Traoré
    // (livreur D42) au lieu de « Livreur Exemple », pour qu'elles
    // apparaissent dans SA file « Commandes reçues ».
    id: 'KB-2026-0144',
    boutiqueId: 'B106',
    boutiqueNom: 'Boutique Exemple #106',
    quartier: 'Kalaban Coura',
    lignes: [
      { produitId: 'P01', nom: 'Riz Gambiaka 50 kg', quantite: 1, prix: 22500 },
      { produitId: 'P02', nom: 'Huile Dinor 20 L', quantite: 1, prix: 18500 },
    ],
    total: 41000,
    paiement: 'especes',
    statut: 'assignee',
    grossiste: 'Grossiste Exemple',
    livreur: 'Moussa Traoré',
    creeLe: '05 déc. 2026, 11:30',
  },
  {
    id: 'KB-2026-0145',
    boutiqueId: 'B109',
    boutiqueNom: 'Boutique Exemple #109',
    quartier: 'Sébénikoro',
    lignes: [
      { produitId: 'P03', nom: 'Sucre Sukala 50 kg', quantite: 1, prix: 26000 },
      { produitId: 'P06', nom: 'Thé Achoura (carton 20)', quantite: 1, prix: 4800 },
    ],
    total: 30800,
    paiement: 'orange_money',
    statut: 'assignee',
    grossiste: 'Grossiste Exemple',
    livreur: 'Moussa Traoré',
    creeLe: '05 déc. 2026, 11:45',
  },
];

// --- Tournée du jour (EXEMPLE) -------------------------------------------------
export const TOURNEE: Tournee = {
  id: 'T-2026-12-19',
  jour: 'Samedi 19 déc. 2026',
  quartier: 'Kalaban Coura',
  livreur: 'Moussa Traoré',
  grossiste: 'Grossiste Exemple',
  arrets: [
    { commandeId: 'KB-2026-0147', boutiqueNom: 'Boutique Exemple #104', quartier: 'Kalaban Coura', montant: 52000 },
    { commandeId: 'KB-2026-0148', boutiqueNom: 'Boutique Exemple #105', quartier: 'Kalaban Coura', montant: 41000 },
    { commandeId: 'KB-2026-0149', boutiqueNom: 'Boutique Exemple #104', quartier: 'Kalaban Coura', montant: 26600 },
  ],
};

/** Tournées du jour, une par livreur (v0.9.1, D42) : chaque livreur ne
 *  voit que LA SIENNE. `TOURNEE` reste celle de Moussa Traoré (repli
 *  historique et écrans sans session). */
export const TOURNEES: Tournee[] = [
  TOURNEE,
  {
    id: 'T-2026-12-19-SB',
    jour: 'Samedi 19 déc. 2026',
    quartier: 'Sébénikoro',
    livreur: 'Ibrahim Diallo',
    grossiste: 'Grossiste Exemple',
    arrets: [
      { commandeId: 'KB-2026-0142', boutiqueNom: 'Boutique Exemple #109', quartier: 'Sébénikoro', montant: 27300 },
    ],
  },
  {
    id: 'T-2026-12-19-BD',
    jour: 'Samedi 19 déc. 2026',
    quartier: 'Badalabougou',
    livreur: 'Seydou Keïta',
    grossiste: 'Grossiste Exemple',
    arrets: [
      { commandeId: 'KB-2026-0143', boutiqueNom: 'Boutique Exemple #112', quartier: 'Badalabougou', montant: 24300 },
    ],
  },
];

/** Tournée du livreur connecté ; repli sur celle de Moussa Traoré quand
 *  le nom est inconnu (anciennes sessions, écrans sans session). */
export function tourneePour(nomLivreur: string): Tournee {
  return TOURNEES.find((t) => t.livreur === nomLivreur) ?? TOURNEE;
}

// --- Tournées passées (EXEMPLE — L04) ------------------------------------------
export const TOURNEES_PASSEES: TourneePassee[] = [
  {
    id: 'T-2026-12-05',
    jour: 'Samedi 05 déc. 2026',
    quartier: 'Kalaban Coura',
    livreur: 'Moussa Traoré',
    arretsLivres: 2,
    arretsTotal: 2,
    especesEncaissees: 48500,
    mobileMoney: 22500,
    problemes: [],
    arrets: [
      { boutiqueNom: 'Boutique Exemple #104', montant: 48500, statut: 'livre' },
      { boutiqueNom: 'Boutique Exemple #105', montant: 22500, statut: 'livre' },
    ],
  },
  {
    id: 'T-2026-11-28',
    jour: 'Samedi 28 nov. 2026',
    quartier: 'Sébénikoro',
    livreur: 'Ibrahim Diallo',
    arretsLivres: 1,
    arretsTotal: 2,
    especesEncaissees: 31000,
    mobileMoney: 0,
    problemes: ['Boutique fermée — KB-2026-0139'],
    arrets: [
      { boutiqueNom: 'Boutique Exemple #109', montant: 31000, statut: 'livre' },
      { boutiqueNom: 'Boutique Exemple #112', montant: 0, statut: 'probleme' },
    ],
  },
];

// --- Cahier de crédit (EXEMPLE — données du boutiquier, 100 % privées) ---------
export const CREDITS_GRAINE: CreditClient[] = [
  { id: 'C1', client: 'Cliente Exemple A', montant: 7500, date: '03 déc.', telephone: '00 00 00 00 (exemple)' },
  { id: 'C2', client: 'Client Exemple B', montant: 12000, date: '04 déc.', telephone: '00 00 00 00 (exemple)' },
];

// --- Journal du cahier de crédit (EXEMPLE) -------------------------------------
export const JOURNAL_CREDIT_GRAINE: JournalCredit[] = [
  { id: 'J1', creditId: 'C1', client: 'Cliente Exemple A', type: 'ajout', montant: 7500, date: '03 déc.' },
  { id: 'J2', creditId: 'C2', client: 'Client Exemple B', type: 'ajout', montant: 12000, date: '04 déc.' },
];

// --- Mouvements de stock (EXEMPLE — quantités seules, B23) ----------------------
export const MOUVEMENTS_GRAINE: MouvementStock[] = [
  { id: 'M1', produitId: 'P02', nom: 'Huile Dinor 20 L', type: 'sortie', quantite: 1, motif: 'vente', date: '05 déc., 08:10', auteur: 'Moi' },
  { id: 'M2', produitId: 'P05', nom: 'Concentré Tomate 2,2 kg', type: 'sortie', quantite: 1, motif: 'casse', date: '03 déc., 14:00', auteur: 'Moi' },
  { id: 'M3', produitId: 'P01', nom: 'Riz Gambiaka 50 kg', type: 'entree', quantite: 2, motif: 'réception', date: '29 nov., 10:30', auteur: 'Moi' },
];

// --- Notifications (EXEMPLE — B16) ---------------------------------------------
export const NOTIFICATIONS_GRAINE: NotificationBoutiquier[] = [
  { id: 'N1', type: 'prix', titre: 'Nouvelle liste de prix de la semaine', texte: 'Liste valable du 13 au 19 déc. 2026 (EXEMPLE). Vérifiez les prix avant de commander.', date: '05 déc., 08:00', lue: false },
  { id: 'N2', type: 'livraison', titre: 'Commande KB-2026-0147 en route', texte: 'Livraison prévue samedi. Paiement : espèces à la livraison.', date: '05 déc., 09:20', lue: false },
  { id: 'N3', type: 'stock', titre: 'Huile Dinor 20 L : bientôt en rupture', texte: 'Il reste environ 2 jours de stock. Pensez à commander.', date: '05 déc., 08:05', lue: true },
  { id: 'N4', type: 'systeme', titre: 'Bienvenue sur Koroboro Boutiki', texte: 'Une seule source pour approvisionner votre boutique.', date: '04 déc., 18:00', lue: true },
];

// --- Messages des fils de livraison (EXEMPLE, v0.9.0 — D39) -------------------
export const MESSAGES_GRAINE: MessageLivraison[] = [
  { id: 'MSG1', commandeId: 'KB-2026-0147', auteurRole: 'admin', auteurNom: 'Admin Exemple', texte: 'Commande assignée au livreur pour samedi. Merci de préparer les colis.', creeLe: '05 déc., 09:25', envoye: true },
  { id: 'MSG2', commandeId: 'KB-2026-0147', auteurRole: 'livreur', auteurNom: 'Moussa Traoré', texte: 'Bien reçu, je passe au stock central avant 10h.', creeLe: '05 déc., 09:30', envoye: true },
];

// --- Visites de l'animateur (EXEMPLE) ------------------------------------------
export const VISITES_GRAINE: Visite[] = [
  { id: 'V1', boutiqueId: 'B104', boutiqueNom: 'Boutique Exemple #104', quartier: 'Kalaban Coura', motif: 'Alerte stock bas (Huile Dinor)', statut: 'a_faire', jour: 'Samedi 19 déc. 2026' },
  { id: 'V2', boutiqueId: 'B109', boutiqueNom: 'Boutique Exemple #109', quartier: 'Sébénikoro', motif: 'Suivi formation 3-taps', statut: 'faite', jour: 'Vendredi 04 déc. 2026' },
  { id: 'V3', boutiqueId: 'B105', boutiqueNom: 'Boutique Exemple #105', quartier: 'Kalaban Coura', motif: 'Diagnostic des manques — nouvelle boutique', statut: 'a_faire', jour: 'Samedi 19 déc. 2026' },
  { id: 'V4', boutiqueId: 'B106', boutiqueNom: 'Boutique Exemple #106', quartier: 'Kalaban Coura', motif: 'Suivi — première commande', statut: 'a_faire', jour: 'Lundi 14 déc. 2026' },
];

// --- Libellés ------------------------------------------------------------------
export const MOYENS_PAIEMENT: { id: MoyenPaiement; label: string }[] = [
  { id: 'especes', label: 'Espèces à la livraison' },
  { id: 'orange_money', label: 'Orange Money' },
  { id: 'moov_money', label: 'Moov Money' },
  { id: 'wave', label: 'Wave' },
  { id: 'carte_bancaire', label: 'Carte bancaire' },
];

export const STATUTS_COMMANDE: { id: StatutCommande; label: string }[] = [
  { id: 'en_attente', label: 'En attente de validation' },
  { id: 'confirmee', label: 'Validée par Koroboro' },
  { id: 'preparee', label: 'En préparation' },
  { id: 'assignee', label: 'Assignée au livreur' },
  { id: 'acceptee', label: 'Acceptée par le livreur' },
  { id: 'en_route', label: 'En livraison' },
  { id: 'livree', label: 'Livrée' },
  { id: 'livree_partielle', label: 'Livrée (partiel)' },
  { id: 'echec_livraison', label: 'Échec de livraison' },
  { id: 'refusee', label: 'Refusée' },
  { id: 'receptionnee', label: 'Réception confirmée' },
];

export const ROLES: { id: Role; label: string; description: string }[] = [
  { id: 'boutiquier', label: 'Boutiquier', description: 'Je commande pour ma boutique, je suis ma livraison, je tiens mon cahier de crédit.' },
  { id: 'admin', label: 'Admin central', description: 'Je pilote le réseau : prix, commandes, tournées, boutiques.' },
  { id: 'livreur', label: 'Livreur', description: 'Je livre la tournée du jour et j’encaisse à la livraison.' },
  { id: 'animateur', label: 'Animateur', description: 'Je visite les boutiques de mon quartier et je les aide.' },
];

/** Jours de stock restants estimés (logique du prototype corrigé) :
 *  consommation moyenne = ventes 14 jours / 14 ; jours restants = stock / consommation. */
export function joursDeStock(p: Produit, stock?: number): number {
  const conso = p.ventes14j / REGLES.fenetreConsommationJours;
  if (conso <= 0) return Infinity;
  return (stock ?? p.stockB104) / conso;
}

/** Pastille de stock : mot écrit + couleur, jamais la couleur seule (spec v2). */
export function pastilleStock(p: Produit, stock?: number): { label: string; niveau: 'ok' | 'ambre' | 'rouge' } {
  const quantite = stock ?? p.stockB104;
  // Produit ajouté par l'admin et jamais reçu : « Nouveau », pas une rupture.
  if (p.enStock && quantite <= 0 && p.ajouteParAdmin) return { label: 'Nouveau — pas encore en stock', niveau: 'ambre' };
  if (!p.enStock || quantite <= 0) return { label: 'En rupture', niveau: 'rouge' };
  const jours = joursDeStock(p, quantite);
  if (!Number.isFinite(jours)) return { label: 'En stock', niveau: 'ok' };
  if (jours <= REGLES.seuilRougeJours) return { label: 'Rupture bientôt · 1 jour', niveau: 'rouge' };
  if (jours <= REGLES.seuilAmbreJours) return { label: 'Bientôt en rupture · ' + Math.floor(jours) + ' jours', niveau: 'ambre' };
  return { label: 'En stock · ' + Math.floor(jours) + ' jours', niveau: 'ok' };
}

/** Recherche insensible aux accents et à la casse (prototype corrigé). */
export function normaliserRecherche(s: string): string {
  return (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}

/** Quantité à commander pour retrouver la couverture cible de 7 jours (EXEMPLE).
 *  0 = le stock suffit déjà. Sert au bouton « Tout commander (le nécessaire) ». */
export function quantiteSuggeree(p: Produit, stock: number): number {
  const conso = p.ventes14j / REGLES.fenetreConsommationJours;
  if (conso <= 0 || !p.enStock) return 0;
  return Math.max(0, Math.ceil(conso * REGLES.couvertureJours - stock));
}

/** Phrase de consommation en langage simple (B21) : « Vous vendez environ… ». */
export function phraseConsommation(p: Produit): string {
  const parJour = p.ventes14j / REGLES.fenetreConsommationJours;
  if (parJour <= 0) return 'Pas de vente enregistrée pour ce produit.';
  const unite = p.formatLivraison.toLowerCase();
  return `Vous vendez environ ${parJour % 1 === 0 ? parJour : parJour.toFixed(1)} ${unite}${parJour > 1 ? 's' : ''} par jour.`;
}

/** Libellé du moyen de paiement d'une commande. */
export function libellePaiement(paiement: MoyenPaiement): string {
  return MOYENS_PAIEMENT.find((m) => m.id === paiement)?.label ?? paiement;
}

/** Règle de paiement (prototype corrigé) : seuls les espèces sont « à encaisser ».
 *  Une commande Orange Money / Moov Money / Wave ne doit jamais apparaître
 *  « À encaisser » : elle se paie par mobile money à la livraison. */
export function aEncaisserEspeces(paiement: MoyenPaiement): boolean {
  return paiement === 'especes';
}

/** Normalise un numéro saisi : ne garde que les chiffres, retire l'indicatif +223. */
export function normaliserTelephone(saisi: string): string {
  const chiffres = (saisi || '').replace(/\D/g, '');
  return chiffres.startsWith('223') ? chiffres.slice(3) : chiffres;
}

// --- Promotions (v0.9.0) -------------------------------------------------------
// L'admin crée une promotion : un produit, une remise en % (1–99 %) ou en
// montant fixe, une période de validité. Le serveur recalcule la remise à
// la création de la commande (source de vérité) ; le mobile n'affiche
// qu'un aperçu. Données EXEMPLE ci-dessous.
// v0.9.1 (D44) : la remise se définit aussi directement sur la fiche
// produit (création et édition) — même modèle, mêmes règles, la promotion
// apparaît dans la section « Promotions » de l'admin et inversement.

export type TypePromotion = 'pourcentage' | 'montant_fixe';

export interface Promotion {
  id: string;
  produitId: string;
  type: TypePromotion;
  /** % (1–99) ou montant fixe en FCFA. */
  valeur: number;
  /** Période de validité, « YYYY-MM-DD ». */
  debut: string;
  fin: string;
  actif: boolean;
  creeLe: string;
  creePar: string;
}

export const PROMOTIONS_EXEMPLE: Promotion[] = [
  { id: 'PR-01', produitId: 'P01', type: 'pourcentage', valeur: 10, debut: '2026-12-13', fin: '2026-12-19', actif: true, creeLe: '05 déc. 2026', creePar: 'Admin central' },
  { id: 'PR-02', produitId: 'P14', type: 'montant_fixe', valeur: 500, debut: '2026-12-13', fin: '2026-12-19', actif: true, creeLe: '05 déc. 2026', creePar: 'Admin central' },
];

/** Remise en FCFA d'une promotion sur un prix unitaire. */
export function remisePromotion(prix: number, promo: Promotion): number {
  if (promo.type === 'pourcentage') return Math.round((prix * promo.valeur) / 100);
  // Montant fixe : jamais plus que le prix moins 1 FCFA (le produit ne
  // devient jamais gratuit).
  return Math.min(promo.valeur, Math.max(0, prix - 1));
}

/** Prix final + remise d'un prix avec une promotion (null = pas de promotion). */
export function prixAvecPromotion(prix: number, promo: Promotion | null): { prixFinal: number; remise: number } {
  if (!promo) return { prixFinal: prix, remise: 0 };
  const remise = remisePromotion(prix, promo);
  return { prixFinal: Math.max(0, prix - remise), remise };
}

/** Promotion applicable à un produit à une date donnée : active, en
 *  période, et — s'il y en a plusieurs — celle qui remet le plus. */
export function promotionApplicable(
  promotions: Promotion[],
  produitId: string,
  prix: number,
  date = jourISO(),
): Promotion | null {
  const actives = promotions.filter(
    (p) => p.actif && p.produitId === produitId && p.debut <= date && date <= p.fin,
  );
  if (actives.length === 0) return null;
  let meilleure = actives[0];
  let meilleureRemise = remisePromotion(prix, meilleure);
  for (const p of actives.slice(1)) {
    const r = remisePromotion(prix, p);
    if (r > meilleureRemise) {
      meilleure = p;
      meilleureRemise = r;
    }
  }
  return meilleure;
}

/** Libellé d'une promotion : « −10 % » ou « −500 FCFA ». */
export function libellePromotion(promo: Promotion): string {
  return promo.type === 'pourcentage' ? `−${promo.valeur} %` : `−${promo.valeur} FCFA`;
}

/** Validation d'une promotion à créer : renvoie le message d'erreur, ou
 *  undefined si tout va bien. Le prix de vente sert à borner le montant
 *  fixe (toujours inférieur au prix). */
export function validerPromotion(
  saisie: { produitId: string; type: TypePromotion; valeur: number; debut: string; fin: string },
  prixVente: number,
): string | undefined {
  if (!saisie.produitId) return 'Choisissez un produit.';
  if (saisie.type === 'pourcentage') {
    if (!Number.isInteger(saisie.valeur) || saisie.valeur < 1 || saisie.valeur > 99) {
      return 'La remise en % doit être un nombre entier entre 1 et 99.';
    }
  } else {
    if (!Number.isInteger(saisie.valeur) || saisie.valeur < 1 || saisie.valeur >= prixVente) {
      return `La remise fixe doit être d'au moins 1 FCFA et inférieure au prix (${prixVente} FCFA).`;
    }
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(saisie.debut) || !/^\d{4}-\d{2}-\d{2}$/.test(saisie.fin)) {
    return 'Choisissez une date de début et une date de fin (AAAA-MM-JJ).';
  }
  if (saisie.fin < saisie.debut) return 'La date de fin doit être après la date de début.';
  return undefined;
}

// --- Moyens de paiement enregistrés (v0.9.0) -----------------------------------
// RÈGLE ABSOLUE : seul l'affichage masqué est conservé — 2 derniers
// chiffres pour un téléphone, 4 derniers pour une carte. Aucun numéro
// complet, aucun PIN, aucun CVV n'est jamais stocké (ni ici, ni sur le
// serveur, ni dans la file de synchro). La carte est « prête pour la
// tokenisation » : en production, le numéro part directement vers le
// prestataire qui renvoie un jeton ; seul le jeton est conservé.

export type TypeMoyenEnregistre = 'orange_money' | 'moov_money' | 'wave' | 'carte_bancaire';

export interface MoyenEnregistre {
  id: string;
  boutiqueId: string;
  type: TypeMoyenEnregistre;
  /** Libellé masqué affiché partout : « Orange Money ••• •• 01 » / « Carte •••• 1234 ». */
  labelMasque: string;
  /** 2 derniers chiffres (téléphone) ou 4 derniers chiffres (carte). Rien d'autre n'est conservé. */
  derniersChiffres: string;
  /** Réseau détecté pour une carte (Visa / Mastercard / Autre carte). */
  reseau?: string;
  titulaire?: string;
  actif: boolean;
  creeLe: string;
}

/** Moyens enregistrés EXEMPLE, par boutique (B104 : le boutiquier de test). */
export const MOYENS_ENREGISTRES_EXEMPLE: Record<string, MoyenEnregistre[]> = {
  B104: [
    { id: 'ME-01', boutiqueId: 'B104', type: 'orange_money', labelMasque: 'Orange Money ••• •• 01', derniersChiffres: '01', actif: true, creeLe: '05 déc. 2026' },
    { id: 'ME-02', boutiqueId: 'B104', type: 'wave', labelMasque: 'Wave ••• •• 04', derniersChiffres: '04', actif: true, creeLe: '05 déc. 2026' },
  ],
};

/** Masque un numéro de téléphone malien : « +223 ••• •• 01 » (2 derniers chiffres). */
export function masquerTelephone(numero: string): string {
  const local = normaliserTelephone(numero);
  const derniers = local.slice(-2);
  return `+223 ••• •• ${derniers}`;
}

/** Masque un numéro de carte : « •••• 1234 » (4 derniers chiffres). */
export function masquerCarte(numero: string): string {
  const chiffres = (numero || '').replace(/\D/g, '');
  return `•••• ${chiffres.slice(-4)}`;
}

/** Contrôle de Luhn (validité formelle d'un numéro de carte, 13–19 chiffres). */
export function luhnValide(numero: string): boolean {
  const chiffres = (numero || '').replace(/\D/g, '');
  if (chiffres.length < 13 || chiffres.length > 19) return false;
  let somme = 0;
  let double = false;
  for (let i = chiffres.length - 1; i >= 0; i -= 1) {
    let d = Number(chiffres[i]);
    if (double) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    somme += d;
    double = !double;
  }
  return somme % 10 === 0;
}

/** Réseau détecté d'après les premiers chiffres (Visa 4, Mastercard 51–55 / 2221–2720). */
export function detecterReseauCarte(numero: string): 'Visa' | 'Mastercard' | 'Autre carte' {
  const c = (numero || '').replace(/\D/g, '');
  if (c.startsWith('4')) return 'Visa';
  if (/^5[1-5]/.test(c)) return 'Mastercard';
  if (/^2[2-7]/.test(c)) {
    const debut = Number(c.slice(0, 4));
    if (debut >= 2221 && debut <= 2720) return 'Mastercard';
  }
  return 'Autre carte';
}

/** Libellé du type de moyen enregistré. */
export function libelleTypeMoyenEnregistre(type: TypeMoyenEnregistre): string {
  switch (type) {
    case 'orange_money':
      return 'Orange Money';
    case 'moov_money':
      return 'Moov Money';
    case 'wave':
      return 'Wave';
    case 'carte_bancaire':
      return 'Carte bancaire';
  }
}

// --- Moyen de paiement par défaut du boutiquier (v0.9.1, D41) ---------------
// Choisi à la création du compte boutiquier (par l'admin), affiché sur les
// informations du boutiquier (sa fiche et « Ma boutique »), modifiable par
// le boutiquier lui-même (« Mes moyens de paiement ») ou sur sa demande à
// l'admin. RÈGLE ABSOLUE (comme en v0.9.0) : type + référence MASQUÉE
// seulement — aucun numéro complet, aucun PIN, aucun CVV n'est jamais
// stocké, ni ici, ni sur le serveur, ni dans la file de synchro.

/** Type de moyen par défaut : les 4 moyens enregistrables + les espèces. */
export type TypeMoyenDefaut = TypeMoyenEnregistre | 'especes';

/** Moyen de paiement par défaut d'une boutique : type + affichage masqué.
 *  `moyenId` relie le défaut à un moyen enregistré (absent pour « Espèces »). */
export interface MoyenDefaut {
  type: TypeMoyenDefaut;
  /** Libellé masqué affiché partout : « Orange Money ••• •• 01 »,
   *  « Carte •••• 1234 » ou « Espèces ». */
  labelMasque: string;
  /** 2 derniers chiffres (téléphone), 4 (carte) ou '' (espèces). */
  derniersChiffres: string;
  /** Id du moyen enregistré correspondant (s'il y en a un). */
  moyenId?: string;
  /** Réseau détecté pour une carte (Visa / Mastercard / Autre carte). */
  reseau?: string;
  titulaire?: string;
}

/** Défaut « Espèces » : la valeur proposée par défaut à la création d'un
 *  compte (D41) — aucun compte à saisir, le boutiquier pourra changer. */
export const MOYEN_DEFAUT_ESPECES: MoyenDefaut = { type: 'especes', labelMasque: 'Espèces', derniersChiffres: '' };

/** Libellé du type de moyen par défaut (espèces incluses). */
export function libelleTypeMoyenDefaut(type: TypeMoyenDefaut): string {
  return type === 'especes' ? 'Espèces' : libelleTypeMoyenEnregistre(type);
}

/** Valide un moyen par défaut (masqué uniquement) : renvoie un message
 *  d'erreur, ou undefined si le défaut est valable. */
export function validerMoyenDefaut(defaut: MoyenDefaut | null | undefined): string | undefined {
  if (!defaut) return 'Choisissez un moyen de paiement par défaut.';
  if (defaut.type === 'especes') {
    if (defaut.labelMasque !== 'Espèces' || defaut.derniersChiffres !== '') {
      return 'Le moyen « Espèces » ne porte ni numéro ni référence.';
    }
    return undefined;
  }
  if (!['orange_money', 'moov_money', 'wave', 'carte_bancaire'].includes(defaut.type)) {
    return 'Choisissez un moyen de paiement (Orange Money, Moov Money, Wave, carte bancaire ou espèces).';
  }
  if (!defaut.labelMasque || !defaut.labelMasque.includes('•')) {
    return 'Le moyen de paiement doit être enregistré sous forme masquée uniquement.';
  }
  const attendus = defaut.type === 'carte_bancaire' ? 4 : 2;
  if (!new RegExp(`^\\d{${attendus}}$`).test(defaut.derniersChiffres)) {
    return 'Les derniers chiffres du moyen de paiement sont invalides.';
  }
  return undefined;
}

/**
 * Construit un moyen par défaut depuis une saisie d'écran, sans jamais
 * conserver la saisie brute : pour un compte mobile money, `reference`
 * est le numéro à 8 chiffres (seuls les 2 derniers sont gardés) ; pour
 * une carte, ce sont les 4 derniers chiffres (+ réseau choisi à l'écran,
 * jamais deviné). Renvoie le défaut masqué ou un message d'erreur.
 */
export function moyenDefautDepuisSaisie(
  type: TypeMoyenDefaut,
  reference: string,
  reseau?: string,
  titulaire?: string,
): { defaut?: MoyenDefaut; erreur?: string } {
  if (type === 'especes') return { defaut: { ...MOYEN_DEFAUT_ESPECES } };
  if (type === 'carte_bancaire') {
    const chiffres = (reference || '').replace(/\D/g, '');
    if (!/^\d{4}$/.test(chiffres)) {
      return { erreur: 'Écrivez les 4 derniers chiffres de la carte.' };
    }
    const defaut: MoyenDefaut = {
      type,
      labelMasque: `Carte ${masquerCarte(chiffres)}`,
      derniersChiffres: chiffres,
    };
    if (reseau && reseau.trim() !== '') defaut.reseau = reseau.trim();
    if (titulaire && titulaire.trim() !== '') defaut.titulaire = titulaire.trim();
    return { defaut };
  }
  const local = normaliserTelephone(reference);
  if (!/^\d{8}$/.test(local)) {
    return { erreur: 'Écrivez un numéro malien à 8 chiffres (ex. 70 00 00 01).' };
  }
  // Le numéro complet sert uniquement à construire le libellé masqué,
  // puis il est jeté : seuls les 2 derniers chiffres sont conservés.
  return {
    defaut: {
      type,
      labelMasque: `${libelleTypeMoyenEnregistre(type)} ${masquerTelephone(local)}`,
      derniersChiffres: local.slice(-2),
    },
  };
}

/** Statut d'une demande de changement de moyen par défaut. */
export type StatutDemandeChangementMoyen = 'en_attente' | 'appliquee' | 'refusee';

/** Demande du boutiquier à l'admin : changer son moyen de paiement par
 *  défaut (v0.9.1, D41). Le nouveau moyen est décrit sous forme masquée
 *  uniquement — jamais de numéro complet. */
export interface DemandeChangementMoyen {
  id: string;
  boutiqueId: string;
  /** Nouveau moyen demandé (masqué). */
  type: TypeMoyenDefaut;
  labelMasque: string;
  derniersChiffres: string;
  /** Id du moyen enregistré correspondant (s'il y en a un). */
  moyenId?: string;
  reseau?: string;
  titulaire?: string;
  statut: StatutDemandeChangementMoyen;
  creeLe: string;
  /** Date de traitement par l'admin (appliquée ou refusée). */
  traiteLe?: string;
  /** Motif du refus (obligatoire quand la demande est refusée). */
  motifRefus?: string;
}

/** Libellé du statut d'une demande de changement de moyen de paiement. */
export function libelleStatutDemande(statut: StatutDemandeChangementMoyen): string {
  switch (statut) {
    case 'en_attente':
      return 'En attente de l’admin';
    case 'appliquee':
      return 'Appliquée par l’admin';
    case 'refusee':
      return 'Refusée par l’admin';
  }
}

/** Statut d'une demande d'inscription (v0.9.3, D46). */
export type StatutDemandeInscription = 'en_attente' | 'approuvee' | 'refusee';

/** Libellé du statut d'une demande d'inscription. */
export function libelleStatutDemandeInscription(statut: StatutDemandeInscription): string {
  switch (statut) {
    case 'en_attente':
      return 'En attente d’approbation';
    case 'approuvee':
      return 'Approuvée par l’admin';
    case 'refusee':
      return 'Refusée par l’admin';
  }
}

/** Demande d'inscription d'un nouveau compte (v0.9.3, D46) : la personne
 *  s'inscrit elle-même depuis l'écran de connexion ; l'admin approuve ou
 *  refuse. Aucun compte actif sans validation admin — même modèle que la
 *  création par l'admin (D41). Le moyen de paiement par défaut du
 *  boutiquier est décrit sous forme masquée uniquement. En démonstration,
 *  la demande est conservée localement sur le téléphone (comme les comptes
 *  créés par l'admin) ; le serveur n'en a pas encore connaissance. */
export interface DemandeInscription {
  id: string;
  role: 'boutiquier' | 'livreur' | 'animateur';
  /** Nom de la boutique (boutiquier) ou nom de la personne (livreur / animateur). */
  nom: string;
  /** Gérant(e) de la boutique — boutiquier uniquement. */
  gerant?: string;
  /** Numéro malien à 8 chiffres (sans le +223) — identifiant de connexion. */
  telephoneLocal: string;
  quartier: string;
  /** Repère pour trouver la boutique — boutiquier uniquement. */
  repere?: string;
  /** Moyen de paiement par défaut demandé — boutiquier uniquement. */
  moyenDefaut?: MoyenDefaut;
  statut: StatutDemandeInscription;
  creeLe: string;
  /** Date de traitement par l'admin (approuvée ou refusée). */
  traiteLe?: string;
  /** Motif du refus (obligatoire quand la demande est refusée). */
  motifRefus?: string;
  /** Boutique créée à l'approbation — boutiquier uniquement. */
  boutiqueId?: string;
  /** Code personnel attribué par l'admin à l'approbation — livreur / animateur uniquement. */
  codePersonnel?: string;
}

/** Compte livreur / animateur créé par l'admin en démonstration (v0.9.3,
 *  D46) : il se connecte avec ce numéro de téléphone et le code personnel
 *  attribué par l'admin à l'approbation de sa demande d'inscription. */
export interface CompteTerrainAjoute {
  telephoneLocal: string;
  role: 'livreur' | 'animateur';
  nom: string;
  codePersonnel: string;
  quartier: string;
}

/** Compte boutiquier créé par l'admin en démonstration (v0.9.1, D41) :
 *  il peut se connecter avec ce numéro de téléphone et le code 1234,
 *  une fois sa boutique approuvée par l'admin. */
export interface CompteAjoute {
  telephoneLocal: string;
  boutiqueId: string;
  label: string;
}

/** Saisie du formulaire de création d'un compte boutiquier (admin). */
export interface SaisieBoutiquier {
  nom: string;
  gerant: string;
  telephone: string;
  quartier: string;
  adresse: string;
  rccm?: string;
  capacite?: string;
  moyenDefaut: MoyenDefaut;
}

/** Remplit le moyen par défaut manquant d'une boutique persistée par une
 *  ancienne version (migration douce : « Espèces » par défaut). */
export function normaliserBoutique(b: Boutique): Boutique {
  return b.moyenPaiementDefaut ? b : { ...b, moyenPaiementDefaut: { type: 'especes', labelMasque: 'Espèces', derniersChiffres: '' } };
}

// --- Registre des transactions (v0.9.0) ---------------------------------------
// Chaque opération d'argent y laisse une trace : référence unique,
// montant, statut, horodatage, journal d'audit. L'admin le consulte
// (masqué, sans nom de client — voir PAIEMENTS-ARCHITECTURE.md §5.3).
// En démo, le registre est tenu localement sur le téléphone ; en
// production, le serveur en est la seule source (table Transaction).

export type TypeTransaction =
  | 'paiement_commande'
  | 'encaissement_livraison'
  | 'remise_especes'
  | 'remboursement_credit'
  | 'remboursement_commande';

export type StatutTransaction = 'EN_ATTENTE' | 'PAYE' | 'SIMULATION_PAYE' | 'ECHEC';

export interface EvenementJournal {
  date: string;
  evenement: string;
}

export interface TransactionRegistre {
  id: string;
  /** Référence affichée partout (même valeur que id). */
  reference: string;
  type: TypeTransaction;
  commandeId?: string;
  /** Boutique concernée — absente pour la remise de caisse du livreur
   *  (elle couvre plusieurs boutiques). */
  boutiqueId?: string;
  boutiqueNom?: string;
  moyen: MoyenPaiement;
  montant: number;
  statut: StatutTransaction;
  /** Vrai tant que ce n'est pas un vrai débit opérateur. */
  simulation: boolean;
  date: string;
  /** Journal d'audit : chaque étape horodatée. */
  journal: EvenementJournal[];
}

export function libelleTypeTransaction(type: TypeTransaction): string {
  switch (type) {
    case 'paiement_commande':
      return 'Paiement de commande';
    case 'encaissement_livraison':
      return 'Encaissement à la livraison';
    case 'remise_especes':
      return 'Remise d’espèces à l’admin';
    case 'remboursement_credit':
      return 'Remboursement de crédit client';
    case 'remboursement_commande':
      return 'Remboursement de commande (retour)';
  }
}

export function libelleStatutTransaction(statut: StatutTransaction, simulation: boolean): string {
  switch (statut) {
    case 'PAYE':
      return 'Payé';
    case 'SIMULATION_PAYE':
      return 'Payé (SIMULATION)';
    case 'ECHEC':
      return 'Échoué';
    default:
      return simulation ? 'En attente (simulation)' : 'En attente';
  }
}

/** Transactions EXEMPLE du registre (cohérentes avec les commandes graine). */
export const REGISTRE_TRANSACTIONS_EXEMPLE: TransactionRegistre[] = [
  {
    id: 'TRX-KB-2026-0146',
    reference: 'TRX-KB-2026-0146',
    type: 'paiement_commande',
    commandeId: 'KB-2026-0146',
    boutiqueId: 'B104',
    boutiqueNom: 'Boutique Exemple #104',
    moyen: 'orange_money',
    montant: 29300,
    statut: 'SIMULATION_PAYE',
    simulation: true,
    date: '28 nov. 2026, 10:40',
    journal: [
      { date: '28 nov. 2026, 10:40', evenement: 'Paiement initié — Orange Money (SIMULATION).' },
      { date: '28 nov. 2026, 10:40', evenement: 'Paiement confirmé (SIMULATION) — référence OM-SIM-KB-2026-0146.' },
    ],
  },
  {
    id: 'TRX-KB-2026-0147',
    reference: 'TRX-KB-2026-0147',
    type: 'paiement_commande',
    commandeId: 'KB-2026-0147',
    boutiqueId: 'B104',
    boutiqueNom: 'Boutique Exemple #104',
    moyen: 'especes',
    montant: 52000,
    statut: 'EN_ATTENTE',
    simulation: false,
    date: '05 déc. 2026, 09:15',
    journal: [
      { date: '05 déc. 2026, 09:15', evenement: 'Commande créée — paiement en espèces à la livraison.' },
    ],
  },
  {
    id: 'TRX-KB-2026-0149',
    reference: 'TRX-KB-2026-0149',
    type: 'paiement_commande',
    commandeId: 'KB-2026-0149',
    boutiqueId: 'B104',
    boutiqueNom: 'Boutique Exemple #104',
    moyen: 'wave',
    montant: 26600,
    statut: 'SIMULATION_PAYE',
    simulation: true,
    date: '05 déc. 2026, 10:05',
    journal: [
      { date: '05 déc. 2026, 10:05', evenement: 'Paiement initié — Wave (SIMULATION).' },
      { date: '05 déc. 2026, 10:05', evenement: 'Paiement confirmé (SIMULATION) — référence WAVE-SIM-KB-2026-0149.' },
    ],
  },
  {
    id: 'TRX-LIV-T-2026-12-05',
    reference: 'TRX-LIV-T-2026-12-05',
    type: 'encaissement_livraison',
    boutiqueId: 'B104',
    boutiqueNom: 'Boutique Exemple #104',
    moyen: 'especes',
    montant: 48500,
    statut: 'PAYE',
    simulation: false,
    date: '05 déc. 2026, 12:30',
    journal: [
      { date: '05 déc. 2026, 12:30', evenement: 'Livraison confirmée — 48 500 FCFA encaissés en espèces par le livreur.' },
    ],
  },
];
