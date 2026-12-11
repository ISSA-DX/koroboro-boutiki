// ---------------------------------------------------------------------------
// Koroboro Boutiki 0.9.8 — paiements, opérations, photos (maquettes P-01→P-13,
// H-01→H-08 approuvées). Source unique de vérité comptable EXEMPLE :
// payé brut 214 000 − remboursements 12 500 = payé net 201 500 FCFA ;
// payé net 201 500 + en attente 103 000 = 304 500 FCFA (total des commandes
// de la période 13–19 déc. 2026, liste LP-2026-1213, livraison sam. 19 déc.).
// Tout est SIMULÉ / EXEMPLE : aucun compte marchand, aucune clé, aucun argent
// réel. Décisions en attente d'Issa (motifs de retour, fenêtre, approbateur,
// délai de versement, fournisseur) : valeurs par défaut des maquettes,
// étiquetées EXEMPLE, jamais présentées comme confirmées.
// SÉCURITÉ : jamais de numéro de carte complet, PIN ou CVV conservé — seuls
// l'affichage masqué (•••• 4242, +223 ••• •• 01) et le réseau sont gardés.
// ---------------------------------------------------------------------------

export type Moyen098 = 'orange_money' | 'moov_money' | 'wave' | 'carte' | 'especes';
export type StatutLigne = 'paye' | 'en_attente' | 'echec' | 'rembourse' | 'ecart';

export const LIBELLE_MOYEN: Record<Moyen098, string> = {
  orange_money: 'Orange Money',
  moov_money: 'Moov Money',
  wave: 'Wave',
  carte: 'Carte',
  especes: 'Espèces',
};

export interface LigneRegistre {
  reference: string;
  commandeId: string;
  boutique: string; // « #104 Kalaban Coura »
  moyen: Moyen098;
  compteMasque: string;
  date: string;
  montant: number; // négatif pour un remboursement
  statut: StatutLigne;
  simulation: boolean;
  lieA?: string;
  /** Ligne d'avant la période 13–19 déc. : montrée pour tracer le lien
   *  (paiement d'origine d'un remboursement), jamais comptée dans les
   *  totaux de la période — sinon double comptage. */
  horsPeriode?: boolean;
  journal: string[];
}

/** Registre EXEMPLE P-10 — 8 lignes de la période + le paiement d'origine
 *  du remboursement (12 déc., avant la période, non compté dans les totaux). */
export const REGISTRE_098: LigneRegistre[] = [
  { reference: 'OM-SIM-2026-0147', commandeId: 'KB-2026-0147', boutique: '#104 Kalaban Coura', moyen: 'orange_money', compteMasque: '+223 ••• •• 01', date: '13 déc. 2026', montant: 86500, statut: 'paye', simulation: true, journal: ['13 déc. 09:02 — Boutique #104 confirme la commande KB-2026-0147.', '13 déc. 09:05 — Paiement Orange Money simulé, référence OM-SIM-2026-0147, +223 ••• •• 01.', '13 déc. 09:06 — Statut : En attente → Payé. Livreur notifié : « Déjà payé — rien à encaisser ».', '13 déc. 14:30 — Livraison confirmée par code, Moussa.'] },
  { reference: 'ESPECES-2026-0146', commandeId: 'KB-2026-0146', boutique: '#104 Kalaban Coura', moyen: 'especes', compteMasque: 'livreur Moussa', date: '14 déc. 2026', montant: 74000, statut: 'paye', simulation: false, journal: ['14 déc. — Espèces remises au livreur Moussa à la livraison (EXEMPLE).'] },
  { reference: 'WAVE-SIM-2026-0031', commandeId: 'KB-2026-0031', boutique: '#109 Sébénikoro', moyen: 'wave', compteMasque: 'session en cours', date: '14 déc. 2026', montant: 58000, statut: 'en_attente', simulation: true, journal: ['14 déc. — Session Wave créée (30 minutes), en attente de validation dans Wave (SIMULATION).'] },
  { reference: 'OM-SIM-2026-0148', commandeId: 'KB-2026-0148', boutique: '#104 Kalaban Coura', moyen: 'orange_money', compteMasque: '+223 ••• •• 01', date: '15 déc. 2026', montant: 45000, statut: 'en_attente', simulation: true, journal: ['15 déc. — Paiement Orange Money non terminé, aucun argent n’a bougé (SIMULATION).'] },
  { reference: 'MOOV-SIM-2026-0018', commandeId: 'KB-2026-0018', boutique: '#112 Badalabougou', moyen: 'moov_money', compteMasque: '+223 ••• •• 12', date: '12 déc. 2026', montant: 41000, statut: 'paye', simulation: true, journal: ['12 déc. — Paiement Moov Money simulé, parcours identique à Orange Money (EXEMPLE).'] },
  { reference: 'CARTE-SIM-2026-0020', commandeId: 'KB-2026-0020', boutique: '#112 Badalabougou', moyen: 'carte', compteMasque: 'Visa •••• 4242', date: '16 déc. 2026', montant: 28000, statut: 'echec', simulation: true, journal: ['16 déc. — Carte Visa •••• 4242 refusée (SIMULATION), non comptée dans les recettes.'] },
  { reference: 'OM-SIM-2026-0145', commandeId: 'KB-2026-0145', boutique: '#104 Kalaban Coura', moyen: 'orange_money', compteMasque: '+223 ••• •• 01', date: '12 déc. 2026', montant: 86500, statut: 'paye', simulation: true, horsPeriode: true, journal: ['12 déc. — Paiement Orange Money simulé, référence OM-SIM-2026-0145 (avant la période 13–19 déc. : ligne de traçabilité, non comptée dans les totaux de la période).', '13 déc. — Livraison KB-2026-0145, réception ligne par ligne : 86 500 FCFA reçus en valeur, dont 1 sac de riz endommagé (12 500 FCFA).', '15 déc. — Remboursement lié OM-RMB-SIM-2026-0145 (voir ligne suivante).'] },
  { reference: 'OM-RMB-SIM-2026-0145', commandeId: 'KB-2026-0145', boutique: '#104 Kalaban Coura', moyen: 'orange_money', compteMasque: '+223 ••• •• 01', date: '15 déc. 2026', montant: -12500, statut: 'rembourse', simulation: true, lieA: 'OM-SIM-2026-0145', journal: ['15 déc. 11:42 — Remboursement approuvé après contrôle qualité (R-104-001, riz endommagé).', '15 déc. 11:45 — Nouveau transfert OM-RMB-SIM-2026-0145 lié à OM-SIM-2026-0145, jamais une annulation silencieuse.'] },
  { reference: 'TRX-LIV-2026-0033', commandeId: 'KB-2026-0033', boutique: '#109 Sébénikoro', moyen: 'especes', compteMasque: 'livreur Moussa', date: '15 déc. 2026', montant: 15000, statut: 'ecart', simulation: false, journal: ['15 déc. 16:40 — Encaissé 15 000 / 18 000 FCFA, écart 3 000 FCFA ouvert, motif enregistré.'] },
];

export interface Reconciliation { payeBrut: number; rembourse: number; payeNet: number; enAttente: number; totalCommandes: number; echec: number; }

/** Réconciliation depuis le registre seul (P-01 = P-10, une seule source).
 *  Payé brut = lignes payées + écart encaissé ; l'échec n'est jamais compté. */
export function reconcilier(lignes: LigneRegistre[] = REGISTRE_098): Reconciliation {
  // Vérité des maquettes : payé net = lignes payées (201 500) ; brut = net +
  // remboursements (214 000). La ligne d'écart espèces (encaissement partiel
  // suivi en caisse livreur) et l'échec ne sont jamais des recettes.
  const periode = lignes.filter((l) => !l.horsPeriode);
  const payeNet = periode.filter((l) => l.statut === 'paye').reduce((s, l) => s + l.montant, 0);
  const rembourse = -periode.filter((l) => l.statut === 'rembourse').reduce((s, l) => s + l.montant, 0);
  const enAttente = periode.filter((l) => l.statut === 'en_attente').reduce((s, l) => s + l.montant, 0);
  const echec = periode.filter((l) => l.statut === 'echec').reduce((s, l) => s + l.montant, 0);
  return { payeBrut: payeNet + rembourse, rembourse, payeNet, enAttente, totalCommandes: payeNet + enAttente, echec };
}

/** Recettes par moyen — paiements payés uniquement (correctif A2). */
export function recettesParMoyen(lignes: LigneRegistre[] = REGISTRE_098): Record<Moyen098, number> {
  const r: Record<Moyen098, number> = { orange_money: 0, moov_money: 0, wave: 0, carte: 0, especes: 0 };
  for (const l of lignes) {
    if (l.statut === 'paye' && !l.horsPeriode) r[l.moyen] += l.montant;
  }
  return r;
}

// --- Retours / remboursements (P-02 → P-04) ---------------------------------
/** Liste proposée — à valider par Issa (décision ouverte, défaut EXEMPLE). */
export const MOTIFS_RETOUR = [
  { id: 'endommage', label: 'Article endommagé', detail: 'Sac déchiré, produit abîmé à la livraison' },
  { id: 'errone', label: 'Article erroné', detail: 'Ce n’est pas le produit commandé' },
  { id: 'manquant', label: 'Article manquant', detail: 'Commandé mais jamais reçu' },
  { id: 'perime', label: 'Article périmé', detail: 'Date dépassée à la réception' },
  { id: 'retard', label: 'Livraison en retard', detail: 'Arrivée après la date promise' },
] as const;

export type StatutRetour = 'demandee' | 'approuvee' | 'refusee' | 'remboursee';
export interface DemandeRetour {
  id: string; boutique: string; commandeId: string; article: string; motif: string;
  quantite: number; prixUnitaire: number; montant: number; date: string;
  statut: StatutRetour; controleQualite?: string; motifRefus?: string;
  referenceRemboursement?: string; paiementOrigine: string; moyenOrigine: string; precision?: string; photoJointe?: boolean;
  /** Image réellement jointe (miniature bornée, démo locale même appareil,
   *  visible par l'admin uniquement) — pas seulement un booléen. */
  photo?: string | null;
}

export const RETOURS_EXEMPLE: DemandeRetour[] = [
  { id: 'R-104-001', boutique: '#104 Kalaban Coura', commandeId: 'KB-2026-0145', article: 'Riz 25 kg', motif: 'Article endommagé', quantite: 1, prixUnitaire: 12500, montant: 12500, date: '15 déc. 2026', statut: 'remboursee', controleQualite: 'Article bien endommagé', referenceRemboursement: 'OM-RMB-SIM-2026-0145', paiementOrigine: 'OM-SIM-2026-0145', moyenOrigine: 'Orange Money · +223 ••• •• 01', precision: 'Sac déchiré sur le côté, riz répandu dans le carton.', photoJointe: true },
  { id: 'R-109-002', boutique: '#109 Sébénikoro', commandeId: 'KB-2026-0032', article: 'Sucre 1 kg × 2', motif: 'Article manquant', quantite: 2, prixUnitaire: 4500, montant: 9000, date: '15 déc. 2026', statut: 'demandee', paiementOrigine: 'ESPECES-2026-0032', moyenOrigine: 'Espèces · livreur Moussa', precision: '2 sacs de sucre commandés, jamais reçus. Litige LIT-109-002 lié.' },
  { id: 'R-104-002', boutique: '#104 Kalaban Coura', commandeId: 'KB-2026-0146', article: 'Huile 5 L', motif: 'Article erroné', quantite: 1, prixUnitaire: 6000, montant: 6000, date: '16 déc. 2026', statut: 'demandee', paiementOrigine: 'ESPECES-2026-0146', moyenOrigine: 'Espèces · livreur Moussa' },
];

/** Décision admin : contrôle qualité obligatoire avant tout argent ;
 *  refus impossible sans motif visible par la boutique. */
export function deciderRetour(r: DemandeRetour, decision: 'approuver' | 'refuser', opts: { controleQualite?: string; motifRefus?: string }): { retour?: DemandeRetour; erreur?: string } {
  if (r.statut !== 'demandee') return { erreur: 'Cette demande a déjà été traitée.' };
  if (!opts.controleQualite) return { erreur: 'Contrôle qualité obligatoire avant tout mouvement d’argent.' };
  if (decision === 'refuser') {
    if (!opts.motifRefus?.trim()) return { erreur: 'Motif du refus obligatoire (visible par la boutique).' };
    return { retour: { ...r, statut: 'refusee', controleQualite: opts.controleQualite, motifRefus: opts.motifRefus.trim() } };
  }
  const ref = r.moyenOrigine.startsWith('Wave') ? `WAVE-RMB-SIM-${r.commandeId.replace('KB-', '')}` : r.moyenOrigine.startsWith('Orange') ? `OM-RMB-SIM-${r.commandeId.replace('KB-', '')}` : `RMB-SIM-${r.id}`;
  // Approuvée d'abord (visible dans l'onglet « Approuvées »), remboursement
  // envoyé ensuite : deux états honnêtes, pas un saut direct.
  return { retour: { ...r, statut: 'approuvee', controleQualite: opts.controleQualite, referenceRemboursement: ref } };
}

/** Envoi du remboursement approuvé (SIMULÉ) : approuvée → remboursée. */
export function envoyerRemboursement(r: DemandeRetour): { retour?: DemandeRetour; erreur?: string } {
  if (r.statut !== 'approuvee') return { erreur: 'Seule une demande approuvée peut être remboursée.' };
  return { retour: { ...r, statut: 'remboursee' } };
}

// --- Espèces livreur (P-09) --------------------------------------------------
export interface Caisse098 { aEncaisserEspeces: number; dejaPayeMobile: number; encaisse: number; resteAEncaisser: number; ecart: number; especesDetenues: number; totalArrets: number; }
export const CAISSE_EXEMPLE: Caisse098 = { totalArrets: 119600, dejaPayeMobile: 67600, aEncaisserEspeces: 52000, encaisse: 37000, resteAEncaisser: 15000, ecart: 3000, especesDetenues: 37000 };
export const MOTIFS_ECART = ['Le client n’avait que 15 000 FCFA', 'Le client a payé une partie en mobile money', 'Article refusé par le client', 'Autre motif'];

// --- Flux partagé entre rôles (P-11) ----------------------------------------
export interface EvenementPartage { id: string; titre: string; detail: string; quand: string; vuPar: string[]; }
export const EVENEMENTS_EXEMPLE: EvenementPartage[] = [
  { id: 'ev-retour', titre: 'Retour demandé — R-104-001', detail: 'Boutique #104 demande 12 500 FCFA (riz endommagé).', quand: '15 déc. 2026, 09:12', vuPar: ['boutiquier', 'admin'] },
  { id: 'ev-remb', titre: 'Remboursement approuvé — OM-RMB-SIM-2026-0145', detail: 'Admin approuve 12 500 FCFA vers Orange Money (SIMULÉ).', quand: '15 déc. 2026, 11:45', vuPar: ['admin', 'boutiquier'] },
  { id: 'ev-paye', titre: 'Commande payée — KB-2026-0147', detail: 'Boutique #104 paie 86 500 FCFA par Orange Money (SIMULÉ) — livreur : « Déjà payé — rien à encaisser ».', quand: '13 déc. 2026, 09:05', vuPar: ['admin', 'livreur', 'boutiquier'] },
  { id: 'ev-especes', titre: 'Espèces encaissées — KB-2026-0033', detail: 'Moussa encaisse 15 000 / 18 000 FCFA, écart 3 000 FCFA ouvert.', quand: '15 déc. 2026, 16:40', vuPar: ['livreur', 'admin'] },
  { id: 'ev-credit', titre: 'Crédit en retard — #104 Kalaban Coura', detail: 'Échéance de 15 000 FCFA dépassée depuis le 16 déc. 2026.', quand: '16 déc. 2026', vuPar: ['admin', 'animateur', 'boutiquier'] },
];

// --- Crédit boutiquier (P-12) ------------------------------------------------
export interface Echeance { id: number; montant: number; due: string; statut: 'en_retard' | 'bientot' | 'a_venir' | 'payee'; }
export const CREDIT_EXEMPLE = { plafond: 150000, echeances: [
  { id: 1, montant: 15000, due: '16 déc. 2026', statut: 'en_retard' },
  { id: 2, montant: 15000, due: '19 déc. 2026', statut: 'bientot' },
  { id: 3, montant: 15000, due: '22 déc. 2026', statut: 'a_venir' },
] as Echeance[] };

// --- Photos produits (H-01 → H-08) ------------------------------------------
export type StatutProposition = 'en_attente_validation' | 'en_attente_envoi' | 'approuvee' | 'refusee';
export interface PropositionProduit {
  id: string; nom: string; type: string; livreEn: string; venduEn: string;
  prix: number; ventesSemaine: number; photo: string | null; boutique: string;
  date: string; statut: StatutProposition; motifRefus?: string; produitId?: string; nouvellePhotoPour?: string;
}
export const PROPOSITIONS_EXEMPLE: PropositionProduit[] = [
  { id: 'PROP-104-001', nom: 'Riz local 25 kg', type: 'Céréales', livreEn: 'Sac', venduEn: 'Au kilo et au bol de mesure', prix: 22500, ventesSemaine: 4, photo: null, boutique: 'Boutique Exemple #104 — Kalaban Coura', date: '13 déc. 2026', statut: 'en_attente_validation' },
  { id: 'PROP-109-001', nom: 'Savon noir 1 kg', type: 'Hygiène', livreEn: 'Carton', venduEn: 'À la pièce', prix: 1800, ventesSemaine: 10, photo: null, boutique: 'Boutique Exemple #109 — Sébénikoro', date: '12 déc. 2026', statut: 'en_attente_validation' },
  { id: 'PROP-104-000', nom: 'Huile d’arachide 5 L', type: 'Huiles', livreEn: 'Bidon', venduEn: 'Au litre', prix: 9500, ventesSemaine: 6, photo: null, boutique: 'Boutique Exemple #104 — Kalaban Coura', date: '12 déc. 2026', statut: 'approuvee' },
  { id: 'PROP-104-00R', nom: 'Savon noir 1 kg', type: 'Hygiène', livreEn: 'Carton', venduEn: 'À la pièce', prix: 1800, ventesSemaine: 8, photo: null, boutique: 'Boutique Exemple #104 — Kalaban Coura', date: '11 déc. 2026', statut: 'refusee', motifRefus: 'Le produit existe déjà au catalogue : Savon de ménage (P14).' },
];

export interface DemandeProduit { id: string; nom: string; precision: string; boutique: string; date: string; statut: 'en_attente' | 'repondue'; reponse?: string; photoJointe: boolean;
  /** Image de recherche réellement jointe (miniature bornée, démo locale,
   *  visible par l'admin uniquement) — pas seulement un booléen. */
  photo?: string | null; }
export const DEMANDES_PRODUIT_EXEMPLE: DemandeProduit[] = [
  { id: 'DEM-104-001', nom: 'Thé vert 200 g', precision: 'sac de 25 kg (EXEMPLE)', boutique: 'Boutique Exemple #104 — Kalaban Coura', date: '13 déc. 2026', statut: 'en_attente', photoJointe: true },
];

/** Bandes de ressemblance — jamais de pourcentage, jamais de promesse. */
export type Bande = 'forte' | 'moyenne' | 'faible' | 'aucune';
export const LIBELLE_BANDE: Record<Exclude<Bande, 'aucune'>, string> = { forte: 'Forte ressemblance', moyenne: 'Ressemblance moyenne', faible: 'Faible ressemblance' };
export function bandeDepuisDistance(distance: number): Bande {
  if (distance <= 55) return 'forte';
  if (distance <= 110) return 'moyenne';
  if (distance <= 175) return 'faible';
  return 'aucune';
}
/** Couleur moyenne de référence par type (illustrations du catalogue EXEMPLE). */
export const COULEUR_REFERENCE: Record<string, [number, number, number]> = {
  'Céréales': [214, 178, 106], 'Huiles': [232, 184, 64], 'Sucre': [240, 238, 230],
  'Hygiène': [120, 170, 210], 'Lait': [245, 240, 220], 'Conserves': [190, 80, 60],
  'Boissons': [90, 160, 90], 'Autre': [170, 170, 170],
};
export function distanceCouleur(a: [number, number, number], b: [number, number, number]): number {
  return Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2);
}

/** Masquage carte : ne garde que réseau + 4 derniers chiffres. */
export function masquerCarte098(chiffres: string): { reseau: string; masque: string; derniers: string } | null {
  const d = chiffres.replace(/\D/g, '');
  if (d.length < 13 || d.length > 19) return null;
  let somme = 0;
  for (let i = 0; i < d.length; i++) { let n = Number(d[d.length - 1 - i]); if (i % 2 === 1) { n *= 2; if (n > 9) n -= 9; } somme += n; }
  if (somme % 10 !== 0) return null;
  const reseau = d.startsWith('4') ? 'Visa' : d.startsWith('5') ? 'Mastercard' : 'Carte';
  return { reseau, masque: `${reseau} •••• ${d.slice(-4)}`, derniers: d.slice(-4) };
}

// --- Crédit : paiement partiel honnête (correctif vérificateur) -------------
/** Reste dû sur une échéance, versements partiels déduits. */
export function resteEcheance(e: Echeance, payees: number[], partiels: Record<string, number>): number {
  if (payees.includes(e.id)) return 0;
  return Math.max(0, e.montant - (partiels[String(e.id)] ?? 0));
}
/** Dû total = somme des restes d'échéances (partiels inclus). */
export function duCredit(payees: number[], partiels: Record<string, number>): number {
  return CREDIT_EXEMPLE.echeances.reduce((s, e) => s + resteEcheance(e, payees, partiels), 0);
}
/** Applique un paiement aux échéances les plus anciennes d'abord. Un
 *  paiement inférieur à une échéance la réduit réellement (reste affiché,
 *  dû total réduit du même montant) sans la marquer « Payée ». */
export function appliquerPaiementCredit(montant: number, payees: number[], partiels: Record<string, number>):
  { echeancesPayees: number[]; creditPartiel: Record<string, number>; duRestant: number } | { erreur: string } {
  const du = duCredit(payees, partiels);
  if (!Number.isInteger(montant) || montant <= 0 || montant > du) return { erreur: `Montant invalide : entre 1 et ${du} FCFA.` };
  let reste = montant;
  const nouvellesPayees = [...payees]; const nouveauxPartiels = { ...partiels };
  for (const e of CREDIT_EXEMPLE.echeances) {
    if (reste <= 0) break;
    const duEcheance = resteEcheance(e, nouvellesPayees, nouveauxPartiels);
    if (duEcheance <= 0) continue;
    const verse = Math.min(reste, duEcheance);
    nouveauxPartiels[String(e.id)] = (nouveauxPartiels[String(e.id)] ?? 0) + verse;
    reste -= verse;
    if (nouveauxPartiels[String(e.id)] >= e.montant) { nouvellesPayees.push(e.id); delete nouveauxPartiels[String(e.id)]; }
  }
  return { echeancesPayees: nouvellesPayees, creditPartiel: nouveauxPartiels, duRestant: du - montant };
}

// --- Caisse livreur dérivée de l'encaissement enregistré --------------------
/** Totaux caisse recalculés depuis l'encaissement KB-2026-0033 enregistré
 *  (graine EXEMPLE : 15 000 / 18 000 déjà encaissés, écart 3 000) — jamais
 *  des totaux statiques après une correction ou une remise. */
export function caisseDepuisEncaissement(montant0033: number, remiseConfirmee: boolean): Caisse098 {
  const ecart = Math.max(0, 18000 - montant0033);
  const encaisse = CAISSE_EXEMPLE.encaisse - 15000 + montant0033;
  return { totalArrets: CAISSE_EXEMPLE.totalArrets, dejaPayeMobile: CAISSE_EXEMPLE.dejaPayeMobile,
    aEncaisserEspeces: CAISSE_EXEMPLE.aEncaisserEspeces, encaisse,
    resteAEncaisser: CAISSE_EXEMPLE.aEncaisserEspeces - encaisse - ecart, ecart,
    especesDetenues: remiseConfirmee ? 0 : encaisse };
}

// --- Vérification des comptes de paiement (par compte, motif si refus) -----
export interface CompteVerification {
  id: string; moyen: string; boutique: string; compteMasque: string; date: string;
  statut: 'en_attente' | 'verifie' | 'refuse'; motifRefus?: string;
}
export const COMPTES_VERIFICATION_EXEMPLE: CompteVerification[] = [
  { id: 'moov-112', moyen: 'Moov Money', boutique: '#112 Badalabougou', compteMasque: '+223 ••• •• 12', date: '14 déc. 2026', statut: 'en_attente' },
  { id: 'carte-109', moyen: 'Carte', boutique: '#109 Sébénikoro', compteMasque: 'Visa •••• 4242', date: '15 déc. 2026', statut: 'en_attente' },
  { id: 'moov-104', moyen: 'Moov Money', boutique: '#104 Kalaban Coura', compteMasque: '+223 ••• •• 02', date: '14 déc. 2026', statut: 'en_attente' },
  { id: 'wave-104', moyen: 'Wave', boutique: '#104 Kalaban Coura', compteMasque: '+223 ••• •• 03', date: '13 déc. 2026', statut: 'refuse', motifRefus: 'Le nom du compte Wave ne correspond pas au nom de la boutique. Vérifiez le titulaire puis renvoyez.' },
];
/** Décision admin par compte : refus impossible sans motif (visible boutique). */
export function deciderCompte(c: CompteVerification, decision: 'verifier' | 'refuser', motifRefus?: string):
  { compte?: CompteVerification; erreur?: string } {
  if (decision === 'refuser' && !motifRefus?.trim()) return { erreur: 'Motif du refus obligatoire (visible par la boutique).' };
  return { compte: decision === 'verifier'
    ? { ...c, statut: 'verifie', motifRefus: undefined }
    : { ...c, statut: 'refuse', motifRefus: motifRefus!.trim() } };
}

/** Photo bornée : miniature data-URL ≤ 180 000 caractères (même borne que
 *  le serveur). Au-delà : refus explicite, jamais de troncature silencieuse. */
export const PHOTO_MAX_CARACTERES = 180_000;
export function photoBornee098(dataUrl: string): boolean {
  return /^data:image\/(jpeg|png|webp);base64,/.test(dataUrl) && dataUrl.length <= PHOTO_MAX_CARACTERES;
}

/** État partagé 0.9.8 (même appareil, démo hors ligne) — clé versionnée. */
export const CLE_098 = 'koroboro-boutiki-098-v1';
export interface Etat098 {
  retours: DemandeRetour[]; propositions: PropositionProduit[]; demandesProduit: DemandeProduit[];
  evenements: EvenementPartage[]; echeancesPayees: number[];
  /** Versements partiels par échéance (clé = id d'échéance). */
  creditPartiel: Record<string, number>;
  remiseCaisse: 'a_remettre' | 'en_attente_admin' | 'confirmee';
  /** Montant réellement remis (figé à la remise), écart signalé par l'admin. */
  remiseMontant: number | null; remiseEcartSignale: boolean;
  encaissement0033: boolean;
  /** Montant encaissé à l'arrêt KB-2026-0033 (graine EXEMPLE : 15 000). */
  encaissement0033Montant: number;
  paiementsRepris: string[]; diagnostics: string[];
  comptesVerification: CompteVerification[];
}
export const ETAT_098_DEFAUT: Etat098 = {
  retours: RETOURS_EXEMPLE, propositions: PROPOSITIONS_EXEMPLE, demandesProduit: DEMANDES_PRODUIT_EXEMPLE,
  evenements: EVENEMENTS_EXEMPLE, echeancesPayees: [], creditPartiel: {}, remiseCaisse: 'a_remettre',
  remiseMontant: null, remiseEcartSignale: false,
  encaissement0033: true, encaissement0033Montant: 15000,
  paiementsRepris: [], diagnostics: [], comptesVerification: COMPTES_VERIFICATION_EXEMPLE,
};
export function lireEtat098(): Etat098 {
  try {
    const brut = typeof localStorage !== 'undefined' ? localStorage.getItem(CLE_098) : null;
    if (!brut) return structuredClone(ETAT_098_DEFAUT);
    return { ...structuredClone(ETAT_098_DEFAUT), ...(JSON.parse(brut) as Partial<Etat098>) };
  } catch { return structuredClone(ETAT_098_DEFAUT); }
}
export function sauverEtat098(e: Etat098) {
  try { localStorage.setItem(CLE_098, JSON.stringify(e)); } catch { /* stockage plein : état en mémoire */ }
}
