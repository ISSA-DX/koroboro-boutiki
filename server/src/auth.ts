// ---------------------------------------------------------------------------
// Authentification — Koroboro Boutiki (phase 2, durci v0.9.0 — D37)
// ---------------------------------------------------------------------------
// Deux mécanismes, dans cet ordre de priorité :
//   1. Session par token : le mobile se connecte par téléphone + code
//      personnel à 4 chiffres (POST /api/auth/demander-code puis
//      POST /api/auth/verifier-code) et reçoit un token signé HMAC
//      (secret KOROBORO_SESSION_SECRET, 32 caractères au moins en
//      production). Le token porte le rôle, la boutique et le quartier —
//      c'est lui qui autorise les requêtes.
//   2. En-têtes de développement X-Koroboro-* : DEV SEULEMENT, jamais en
//      production (refusés si NODE_ENV=production).
//
// Codes (v0.9.0) : le code est haché en scrypt avec un sel aléatoire par
// compte (`scrypt:<sel>:<dérivé>`). Les anciens hachés sha256 à sel fixe
// (bases de développement) restent acceptés et sont migrés vers scrypt
// à la première connexion réussie. Le code de démonstration 1234 ne
// fonctionne JAMAIS en production (voir codeDevInterdit) : en production,
// les codes doivent être des codes à usage unique émis par SMS — le
// code 1234 ne doit jamais être un code réel (voir docs/AUTH.md).
// ---------------------------------------------------------------------------

import crypto from 'node:crypto';

const PREFIXE_SCRYPT = 'scrypt:';

/**
 * Hache un code personnel (scrypt, sel aléatoire par compte).
 * Format stocké : `scrypt:<sel hex 16 o>:<dérivé hex 32 o>`.
 */
export function hashCode(code: string): string {
  const sel = crypto.randomBytes(16);
  const derive = crypto.scryptSync(code, sel, 32);
  return `${PREFIXE_SCRYPT}${sel.toString('hex')}:${derive.toString('hex')}`;
}

function verifierScrypt(code: string, hashStocke: string): boolean {
  try {
    const reste = hashStocke.slice(PREFIXE_SCRYPT.length);
    const [selHex, deriveHex] = reste.split(':');
    if (!selHex || !deriveHex) return false;
    const sel = Buffer.from(selHex, 'hex');
    const attendu = Buffer.from(deriveHex, 'hex');
    const derive = crypto.scryptSync(code, sel, 32);
    return derive.length === attendu.length && crypto.timingSafeEqual(derive, attendu);
  } catch {
    return false;
  }
}

/**
 * Vérifie un code contre le haché stocké. Accepte le format scrypt
 * actuel et l'ancien format sha256 à sel fixe (bases de développement).
 * `ancienFormat` = vrai quand le haché doit être migré vers scrypt
 * après une vérification réussie.
 */
export function verifierCodeStocke(
  code: string,
  hashStocke: string,
): { ok: boolean; ancienFormat: boolean } {
  if (hashStocke.startsWith(PREFIXE_SCRYPT)) {
    return { ok: verifierScrypt(code, hashStocke), ancienFormat: false };
  }
  // Format historique : sha256('koroboro-dev:' + code), sans sel.
  // Accepté pour les bases de développement existantes ; en production,
  // un haché historique du code 1234 est bloqué par codeDevInterdit.
  const historique = crypto.createHash('sha256').update(`koroboro-dev:${code}`).digest('hex');
  const a = Buffer.from(hashStocke);
  const b = Buffer.from(historique);
  const ok = a.length === b.length && crypto.timingSafeEqual(a, b);
  return { ok, ancienFormat: true };
}

export interface SessionPayload {
  /** Téléphone (connexion par téléphone) — absent si connexion par e-mail. */
  telephone?: string;
  /** E-mail professionnel (connexion par e-mail, v0.3.0) — absent si connexion par téléphone. */
  email?: string;
  role: 'BOUTIQUIER' | 'ADMIN' | 'LIVREUR' | 'ANIMATEUR';
  nom: string;
  boutiqueId?: string | null;
  quartier?: string | null;
  /** Expiration (secondes depuis l'époque Unix). */
  exp: number;
}

/** Durée d'une session : 7 jours (téléphones partagés, réseau instable). */
export const DUREE_SESSION_SECONDES = 7 * 24 * 3600;

function secretSession(): string {
  const s = process.env.KOROBORO_SESSION_SECRET;
  if (s) {
    if (process.env.NODE_ENV === 'production' && s.length < 32) {
      throw new Error('KOROBORO_SESSION_SECRET trop court en production (32 caractères au moins).');
    }
    return s;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('KOROBORO_SESSION_SECRET manquant en production.');
  }
  // DEV SEULEMENT — secret fixe, documenté, jamais en production.
  return 'koroboro-dev-secret-NE-PAS-UTILISER-EN-PRODUCTION';
}

function signer(donnees: string): string {
  return crypto.createHmac('sha256', secretSession()).update(donnees).digest('base64url');
}

/** Émet un token de session pour l'utilisateur connecté. */
export function emettreSession(p: Omit<SessionPayload, 'exp'>): string {
  const payload: SessionPayload = { ...p, exp: Math.floor(Date.now() / 1000) + DUREE_SESSION_SECONDES };
  const donnees = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  return `${donnees}.${signer(donnees)}`;
}

/** Vérifie un token de session. Renvoie null si invalide ou expiré. */
export function verifierSession(token: string): SessionPayload | null {
  try {
    const [donnees, signature] = token.split('.');
    if (!donnees || !signature) return null;
    const attendue = signer(donnees);
    const a = Buffer.from(signature);
    const b = Buffer.from(attendue);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const payload = JSON.parse(Buffer.from(donnees, 'base64url').toString('utf8')) as SessionPayload;
    if (!payload.role || (!payload.telephone && !payload.email) || payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

/** Vrai si le code 1234 de développement est autorisé (jamais en production). */
export function codeDevAutorise(): boolean {
  return process.env.NODE_ENV !== 'production';
}

/**
 * Vrai si ce code est interdit en production : le code de démonstration
 * 1234, documenté publiquement, ne doit jamais ouvrir une session
 * réelle — même si une base de production a été remplie avec le seed.
 */
export function codeDevInterdit(code: string): boolean {
  return process.env.NODE_ENV === 'production' && code === '1234';
}
