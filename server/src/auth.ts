// ---------------------------------------------------------------------------
// Authentification — Koroboro Boutiki (phase 2)
// ---------------------------------------------------------------------------
// Deux mécanismes, dans cet ordre de priorité :
//   1. Session par token : le mobile se connecte par téléphone + code
//      personnel à 4 chiffres (POST /api/auth/demander-code puis
//      POST /api/auth/verifier-code) et reçoit un token signé HMAC
//      (secret KOROBORO_SESSION_SECRET). Le token porte le rôle, la
//      boutique et le quartier — c'est lui qui autorise les requêtes.
//   2. En-têtes de développement X-Koroboro-* : DEV SEULEMENT, jamais en
//      production (refusés si NODE_ENV=production).
//
// Codes : en développement, le code de test est 1234 pour tous les
// comptes du seed. En production, le code doit être un code à usage
// unique envoyé par SMS et haché en bcrypt/argon2 — le code 1234 ne
// doit JAMAIS être accepté en production (voir docs/AUTH.md).
// ---------------------------------------------------------------------------

import crypto from 'node:crypto';

export function hashCode(code: string): string {
  return crypto.createHash('sha256').update(`koroboro-dev:${code}`).digest('hex');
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
  if (s) return s;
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
