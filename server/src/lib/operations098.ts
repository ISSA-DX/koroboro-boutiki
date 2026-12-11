// ---------------------------------------------------------------------------
// Koroboro Boutiki 0.9.8 — opérations serveur (retours/remboursements, remise
// de caisse livreur, propositions de produit avec photo, demandes produit).
// Démo EXEMPLE / SIMULÉ : aucun compte marchand, aucune clé, aucun argent
// réel. Jamais de numéro de carte complet, PIN ou CVV accepté ni stocké :
// toute charge qui en contient est refusée (422), masqué uniquement.
// État en mémoire du processus (démo) : la persistance Prisma dédiée reste à
// brancher avant tout usage réel — dit honnêtement, pas simulé en silence.
// ---------------------------------------------------------------------------

import { MONTANT_MAX_FCFA } from './securite.js';

/** Plafond d'un montant 0.9.8 (même borne que le reste du serveur). */
export const MONTANT_098_MAX = MONTANT_MAX_FCFA;
/** Montant FCFA entier, fini, dans [min, plafond] — jamais NaN/Infinity. */
export function montant098Valide(v: unknown, min: number): boolean {
  return typeof v === 'number' && Number.isFinite(v) && Number.isInteger(v) && v >= min && v <= MONTANT_098_MAX;
}

export const MOTIFS_RETOUR_SERVEUR = ['Article endommagé', 'Article erroné', 'Article manquant', 'Article périmé', 'Livraison en retard'];

export interface RetourServeur {
  id: string; boutiqueId: string; commandeId: string; article: string; motif: string;
  quantite: number; montant: number; statut: 'demandee' | 'approuvee' | 'refusee' | 'remboursee';
  controleQualite?: string; motifRefus?: string; referenceRemboursement?: string;
  paiementOrigine: string; moyenOrigine: string; simulation: true;
  /** Image réellement jointe (data-URL bornée ou référence), admin seul. */
  photo: string | null;
}
export interface RemiseServeur { id: string; livreur: string; montant: number; ecart: number; statut: 'en_attente_admin' | 'confirmee'; simulation: true; }
export interface PropositionServeur {
  id: string; boutiqueId: string; nom: string; type: string; prix: number;
  photoReference: string | null; statut: 'en_attente_validation' | 'approuvee' | 'refusee'; motifRefus?: string;
}
export interface DemandeProduitServeur { id: string; boutiqueId: string; nom: string; precision: string; statut: 'en_attente' | 'repondue'; reponse?: string;
  /** Image réellement jointe (data-URL bornée ou référence), admin seul. */
  photo: string | null; }

export const retours098: RetourServeur[] = [];
export const remises098: RemiseServeur[] = [];
export const propositions098: PropositionServeur[] = [];
export const demandesProduit098: DemandeProduitServeur[] = [];

// Aligné sur lib/moyens.ts (CHAMPS_INTERDITS) + alias pan/carteNumero/codeSecret.
const CHAMPS_INTERDITS = [
  'numero', 'numeroComplet', 'numeroCarte', 'numeroTelephone', 'carteNumero', 'pan',
  'pin', 'codePin', 'codePIN', 'cvv', 'cvc', 'codeSecurite', 'codeSecret',
];
const CHAMPS_PHOTO = ['photo', 'photoReference', 'image'];
/** Refuse toute charge contenant un secret de paiement (règle dure 0.9.8) :
 *  champ interdit (insensible à la casse), PAN en chaîne ou en nombre JSON.
 *  Les champs photo sont validés à part (validerImageProduit). */
export function contientSecretPaiement(corps: unknown): boolean {
  if (typeof corps === 'number') return /^\d{13,19}$/.test(String(corps));
  if (!corps || typeof corps !== 'object') return false;
  return Object.entries(corps as Record<string, unknown>).some(([cle, valeur]) => {
    if (CHAMPS_PHOTO.includes(cle)) return false;
    if (CHAMPS_INTERDITS.some((c) => c.toLowerCase() === cle.toLowerCase())
      && valeur !== undefined && valeur !== null && valeur !== '') return true;
    if (typeof valeur === 'number' && /^\d{13,19}$/.test(String(valeur))) return true;
    if (typeof valeur === 'string' && /\b\d{13,19}\b/.test(valeur.replace(/[\s-]/g, ''))) return true;
    return contientSecretPaiement(valeur);
  });
}

/** boutiqueId vient de la SESSION (jamais du corps : usurpation possible). */
export function validerRetour(corps: Record<string, unknown>, boutiqueIdSession?: string): { erreur?: string; retour?: Omit<RetourServeur, 'id' | 'statut' | 'simulation'> } {
  if (contientSecretPaiement(corps)) return { erreur: 'Numéro de carte, PIN ou CVV refusé : masqué uniquement.' };
  if (!boutiqueIdSession) return { erreur: 'Session boutique requise : boutiqueId déterminé par la session, jamais par le corps de la requête.' };
  const motif = String(corps.motif ?? '');
  if (!MOTIFS_RETOUR_SERVEUR.includes(motif)) return { erreur: `Motif de retour invalide (liste proposée EXEMPLE : ${MOTIFS_RETOUR_SERVEUR.join(', ')}).` };
  const quantite = Number(corps.quantite); const montant = Number(corps.montant);
  if (!Number.isInteger(quantite) || quantite < 1 || quantite > 1000) return { erreur: 'Quantité invalide.' };
  if (!montant098Valide(montant, 1)) return { erreur: `Montant à rembourser invalide (FCFA entier, 1 à ${MONTANT_098_MAX}).` };
  const photo = validerImageProduit(corps.photo);
  if (photo.erreur) return { erreur: photo.erreur };
  const commandeId = String(corps.commandeId ?? '').slice(0, 40);
  const article = String(corps.article ?? '').slice(0, 120);
  if (!commandeId || !article) return { erreur: 'Commande et article requis.' };
  return { retour: { boutiqueId: boutiqueIdSession, commandeId, article, motif, quantite, montant,
    paiementOrigine: String(corps.paiementOrigine ?? '').slice(0, 60), moyenOrigine: String(corps.moyenOrigine ?? '').slice(0, 80),
    photo: photo.valeur ?? null } };
}

/** Décision admin : contrôle qualité obligatoire, motif de refus obligatoire,
 *  remboursement = nouveau transfert lié au paiement d'origine (SIMULÉ). */
export function deciderRetourServeur(r: RetourServeur, corps: Record<string, unknown>): { erreur?: string; retour?: RetourServeur } {
  if (corps.decision === 'envoyer_remboursement') {
    if (r.statut !== 'approuvee') return { erreur: 'Seule une demande approuvée peut être remboursée.' };
    return { retour: { ...r, statut: 'remboursee' } };
  }
  if (r.statut !== 'demandee') return { erreur: 'Cette demande a déjà été traitée.' };
  const controle = String(corps.controleQualite ?? '').trim();
  if (!controle) return { erreur: 'Contrôle qualité obligatoire avant tout mouvement d’argent.' };
  if (corps.decision === 'refuser') {
    const motifRefus = String(corps.motifRefus ?? '').trim();
    if (!motifRefus) return { erreur: 'Motif du refus obligatoire (visible par la boutique).' };
    return { retour: { ...r, statut: 'refusee', controleQualite: controle, motifRefus } };
  }
  if (corps.decision !== 'approuver') return { erreur: 'Décision invalide : approuver ou refuser.' };
  const referenceRemboursement = r.moyenOrigine.startsWith('Wave')
    ? `WAVE-RMB-SIM-${r.commandeId.replace('KB-', '')}`
    : r.moyenOrigine.startsWith('Orange') ? `OM-RMB-SIM-${r.commandeId.replace('KB-', '')}` : `RMB-SIM-${r.id}`;
  // Approuvée d'abord ; l'envoi (decision: 'envoyer_remboursement') rembourse.
  return { retour: { ...r, statut: 'approuvee', controleQualite: controle, referenceRemboursement } };
}

/** Photo produit : référence de fichier ou data-URL JPEG bornée — jamais de
 *  troncature silencieuse (correctif du plafond 500 caractères, audit H). */
export function validerImageProduit(image: unknown): { erreur?: string; valeur?: string | null } {
  if (image === undefined || image === null || image === '') return { valeur: null };
  if (typeof image !== 'string') return { erreur: 'Image invalide.' };
  if (image.startsWith('data:') && !image.startsWith('data:image/')) return { erreur: 'Photo illisible : format JPEG, PNG ou WebP attendu.' };
  if (image.startsWith('data:image/')) {
    if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(image)) return { erreur: 'Photo illisible : format JPEG, PNG ou WebP attendu.' };
    if (image.length > 180_000) return { erreur: 'Photo trop lourde : miniature 512 px maximum en démonstration (jamais tronquée en silence).' };
    return { valeur: image };
  }
  if (image.length > 500) return { erreur: 'Référence d’image trop longue (500 caractères maximum).' };
  return { valeur: image };
}

/** Réconciliation EXEMPLE P-01/P-10 — mêmes chiffres que le mobile. */
export function reconciliation098() {
  return { periode: '13–19 déc. 2026 (EXEMPLE)', payeBrut: 214000, rembourse: 12500, payeNet: 201500, enAttente: 103000, totalCommandes: 304500, simulation: true };
}
