// ---------------------------------------------------------------------------
// Sécurité — Koroboro Boutiki (v0.9.0, D37)
// ---------------------------------------------------------------------------
// En-têtes de sécurité, CORS à liste blanche, limitation de débit et
// bornes de validation partagées. Aucune dépendance ajoutée : tout est
// implémenté ici (le serveur tourne sur une seule instance en démo ;
// un déploiement multi-instances exigera un limiteur partagé, ex. Redis
// — voir docs/AUTH.md §5 et VERIFICATION-090-SECURITE.md).
// ---------------------------------------------------------------------------

import type { NextFunction, Request, Response } from 'express';

/** Quantité maximale pour une ligne (commande, stock, vente, comptage…). */
export const QUANTITE_MAX = 100_000;
/** Montant maximal d'une opération en FCFA (commande, encaissement). */
export const MONTANT_MAX_FCFA = 100_000_000;
/** Dette maximale enregistrée d'un coup sur un cahier de crédit. */
export const CREDIT_MAX_FCFA = 10_000_000;
/** Longueur maximale d'un texte court (nom, motif, titre). */
export const TEXTE_COURT_MAX = 120;
/** Longueur maximale d'un texte libre (note, message). */
export const TEXTE_LONG_MAX = 500;
/** Longueur maximale d'un identifiant fourni par le client. */
export const ID_MAX = 120;

/** En-têtes de sécurité sur chaque réponse (API JSON uniquement). */
export function entetesSecurite(_req: Request, res: Response, next: NextFunction): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  // L'API ne sert que du JSON : aucune ressource active autorisée.
  res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
  next();
}

/** Origines autorisées à lire l'API depuis un navigateur. */
const ORIGINES_CAPACITOR = new Set([
  'capacitor://localhost',
  'ionic://localhost',
  'http://localhost',
  'https://localhost',
  'http://localhost:5173',
  'https://localhost:5173',
]);

function originesSupplementaires(): Set<string> {
  const liste = (process.env.KOROBORO_CORS_ORIGINS ?? '')
    .split(',')
    .map((o) => o.trim())
    .filter((o) => o !== '');
  return new Set(liste);
}

/**
 * CORS à liste blanche : seules les origines Capacitor, le dev local et
 * celles listées dans KOROBORO_CORS_ORIGINS reçoivent les en-têtes
 * d'accès. Une origine non listée ne reçoit rien : le navigateur bloque
 * alors la lecture de la réponse (le serveur ne se repose pas sur le
 * navigateur seul — chaque route reste protégée par son token).
 */
export function corsAutorise(req: Request, res: Response, next: NextFunction): void {
  const origine = req.header('Origin');
  if (!origine) {
    next();
    return;
  }
  const autorisees = new Set([...ORIGINES_CAPACITOR, ...originesSupplementaires()]);
  if (autorisees.has(origine)) {
    res.setHeader('Access-Control-Allow-Origin', origine);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('Access-Control-Max-Age', '86400');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
  }
  next();
}

// --- Limitation de débit (en mémoire, par instance) -------------------------

interface Fenetre {
  debut: number;
  nombre: number;
}

const fenetres = new Map<string, Fenetre>();

function nettoyerFenetres(fenetreMs: number): void {
  if (fenetres.size < 10000) return;
  const maintenant = Date.now();
  for (const [cle, f] of fenetres) {
    if (maintenant - f.debut > fenetreMs) fenetres.delete(cle);
  }
}

/**
 * Limiteur générique (fenêtre glissante en mémoire). Désactivé quand
 * NODE_ENV=test pour ne pas fausser les tests automatisés.
 */
export function limiteurDebit(opts: {
  nom: string;
  fenetreMs: number;
  max: number;
  cle?: (req: Request) => string;
  message?: string;
}) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (process.env.NODE_ENV === 'test') {
      next();
      return;
    }
    const ip = req.ip ?? req.socket.remoteAddress ?? 'inconnu';
    const cle = `${opts.nom}:${ip}:${opts.cle ? opts.cle(req) : ''}`;
    const maintenant = Date.now();
    nettoyerFenetres(opts.fenetreMs);
    const f = fenetres.get(cle);
    if (!f || maintenant - f.debut > opts.fenetreMs) {
      fenetres.set(cle, { debut: maintenant, nombre: 1 });
      next();
      return;
    }
    f.nombre += 1;
    if (f.nombre > opts.max) {
      res
        .status(429)
        .setHeader('Retry-After', String(Math.ceil(opts.fenetreMs / 1000)))
        .json({ erreur: opts.message ?? 'Trop de tentatives — réessayez plus tard.' });
      return;
    }
    next();
  };
}

/** Identifiant visé par une tentative d'authentification (téléphone ou e-mail). */
export function identifiantAuth(req: Request): string {
  const corps = (req.body ?? {}) as { telephone?: unknown; email?: unknown };
  const id = typeof corps.telephone === 'string' ? corps.telephone : typeof corps.email === 'string' ? corps.email : '';
  return id.slice(0, 80);
}
