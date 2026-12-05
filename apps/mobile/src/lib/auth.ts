// ---------------------------------------------------------------------------
// Authentification téléphone + code — Koroboro Boutiki (phase 2)
// ---------------------------------------------------------------------------
// Parcours (écrans B01/T01) : le boutiquier / livreur / animateur / admin
// saisit son numéro de téléphone, reçoit un code personnel à 4 chiffres,
// le saisit, et reçoit une session (token, 7 jours) stockée localement.
// En développement, le code de test est 1234 pour les comptes du seed —
// il est affiché à l'écran en mode dev et ne doit JAMAIS être accepté en
// production (voir docs/AUTH.md).
// ---------------------------------------------------------------------------

import { ErreurApi, appelApi, roleServeurVersMobile, type SessionMobile } from './api';

export type { SessionMobile };

interface ReponseDemandeCode {
  message: string;
  dev?: boolean;
  codeDev?: string;
}

interface ReponseVerification {
  token: string;
  role: SessionMobile['role'];
  nom: string;
  boutiqueId: string | null;
  quartier: string | null;
}

/** Étape 1 : demander un code pour ce numéro. */
export async function demanderCode(telephone: string): Promise<ReponseDemandeCode> {
  return appelApi<ReponseDemandeCode>('/auth/demander-code', {
    methode: 'POST',
    corps: { telephone },
  });
}

/** Étape 1 (e-mail) : demander un code pour cet e-mail. */
export async function demanderCodeEmail(email: string): Promise<ReponseDemandeCode> {
  return appelApi<ReponseDemandeCode>('/auth/demander-code', {
    methode: 'POST',
    corps: { email },
  });
}

/** Étape 2 (e-mail) : vérifier le code et ouvrir une session. */
export async function verifierCodeEmail(email: string, code: string): Promise<SessionMobile> {
  const r = await appelApi<ReponseVerification>('/auth/verifier-code', {
    methode: 'POST',
    corps: { email, code },
  });
  if (!r || typeof r.token !== 'string' || !r.role) {
    throw new ErreurApi(0, 'Serveur injoignable — vérifiez votre connexion internet.');
  }
  return {
    token: r.token,
    telephone: '',
    email,
    role: r.role,
    nom: r.nom,
    boutiqueId: r.boutiqueId,
    quartier: r.quartier,
  };
}
export async function verifierCode(telephone: string, code: string): Promise<SessionMobile> {
  const r = await appelApi<ReponseVerification>('/auth/verifier-code', {
    methode: 'POST',
    corps: { telephone, code },
  });
  // Réponse inutilisable (ex. build web servi sans API : le serveur
  // statique renvoie la page HTML avec un 200) = serveur injoignable :
  // l'écran de connexion bascule alors sur le repli démo locale au lieu
  // d'afficher une erreur technique. Un vrai serveur renvoie toujours
  // token + rôle ; un code faux renvoie 401 (ErreurApi), jamais ceci.
  if (!r || typeof r.token !== 'string' || !r.role) {
    throw new ErreurApi(0, 'Serveur injoignable — vérifiez votre connexion internet.');
  }
  return {
    token: r.token,
    telephone,
    role: r.role,
    nom: r.nom,
    boutiqueId: r.boutiqueId,
    quartier: r.quartier,
  };
}

/** Rôle mobile (onglets) correspondant à la session. */
export function roleDeSession(session: SessionMobile | null) {
  return session ? roleServeurVersMobile(session.role) : null;
}
