// ---------------------------------------------------------------------------
// Client API — Koroboro Boutiki (phase 2)
// ---------------------------------------------------------------------------
// Toutes les requêtes vers le serveur passent par ici.
// Authentification : token de session Bearer (téléphone + code) en
// priorité ; en-têtes X-Koroboro-* en développement seulement, quand
// aucune session n'existe (mode démo).
// Base : '/api' en développement (proxy Vite vers localhost:3001). En
// production (APK Capacitor), définir VITE_API_URL vers l'URL du serveur
// déployé — voir docs/SYNC.md.
// ---------------------------------------------------------------------------

import type { Role } from '../data/seed';

export type RoleServeur = 'BOUTIQUIER' | 'ADMIN' | 'LIVREUR' | 'ANIMATEUR';

export interface SessionMobile {
  token: string;
  telephone: string;
  /** E-mail de la session quand la connexion s'est faite par e-mail (v0.3.0). */
  email?: string;
  role: RoleServeur;
  nom: string;
  boutiqueId: string | null;
  quartier: string | null;
}

export function roleServeurVersMobile(role: RoleServeur): Role {
  switch (role) {
    case 'BOUTIQUIER':
      return 'boutiquier';
    case 'ADMIN':
      return 'admin';
    case 'LIVREUR':
      return 'livreur';
    case 'ANIMATEUR':
      return 'animateur';
  }
}

export function roleMobileVersServeur(role: Role): RoleServeur {
  switch (role) {
    case 'boutiquier':
      return 'BOUTIQUIER';
    case 'admin':
      return 'ADMIN';
    case 'livreur':
      return 'LIVREUR';
    case 'animateur':
      return 'ANIMATEUR';
  }
}

export class ErreurApi extends Error {
  constructor(
    public readonly statut: number,
    message: string,
  ) {
    super(message);
    this.name = 'ErreurApi';
  }
}

export interface ContexteAppel {
  session?: SessionMobile | null;
  /** Rôle de secours en mode démo (dev seulement, sans session). */
  roleDev?: Role;
  boutiqueDev?: string;
  quartierDev?: string;
}

const BASE_API = (import.meta.env.VITE_API_URL as string | undefined) ?? '';

export async function appelApi<T>(
  chemin: string,
  options: { methode?: string; corps?: unknown; ctx?: ContexteAppel } = {},
): Promise<T> {
  const { methode = 'GET', corps, ctx } = options;
  const entetes: Record<string, string> = { 'Content-Type': 'application/json' };
  if (ctx?.session?.token) {
    entetes.Authorization = `Bearer ${ctx.session.token}`;
  } else if (ctx?.roleDev) {
    // DEV SEULEMENT : en-têtes de rôle (mode démo, sans session).
    entetes['X-Koroboro-Role'] = roleMobileVersServeur(ctx.roleDev);
    if (ctx.boutiqueDev) entetes['X-Koroboro-Boutique'] = ctx.boutiqueDev;
    if (ctx.quartierDev) entetes['X-Koroboro-Quartier'] = ctx.quartierDev;
  }
  let reponse: Response;
  try {
    reponse = await fetch(`${BASE_API}/api${chemin}`, {
      method: methode,
      headers: entetes,
      body: corps !== undefined ? JSON.stringify(corps) : undefined,
    });
  } catch {
    throw new ErreurApi(0, 'Serveur injoignable — vérifiez votre connexion internet.');
  }
  const texte = await reponse.text();
  let json: unknown = null;
  try {
    json = texte ? JSON.parse(texte) : null;
  } catch {
    json = null;
  }
  if (!reponse.ok) {
    const message =
      (json as { erreur?: string } | null)?.erreur ??
      `Erreur serveur (${reponse.status}).`;
    throw new ErreurApi(reponse.status, message);
  }
  return json as T;
}
