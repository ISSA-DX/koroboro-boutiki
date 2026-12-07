// ---------------------------------------------------------------------------
// Repli démo locale — Koroboro Boutiki (v0.9.0, D37)
// ---------------------------------------------------------------------------
// L'app peut tourner sans serveur (démonstration hors ligne, données
// EXEMPLE, code 1234). Ce repli n'est autorisé que quand AUCUN serveur
// n'est configuré : dès qu'une URL d'API de production est définie
// (VITE_API_URL au build de l'APK), la démo locale est interdite —
// sinon n'importe qui ouvrirait n'importe quel rôle hors ligne avec
// le code public 1234, même avec un serveur hébergé en place.
// ---------------------------------------------------------------------------

/** Vrai quand une URL d'API est configurée (build APK relié au serveur). */
export function serveurApiConfigure(): boolean {
  return Boolean((import.meta.env.VITE_API_URL as string | undefined) ?? '');
}

/** Vrai quand le repli démo locale (code 1234, données EXEMPLE) est autorisé. */
export function demoAutorisee(): boolean {
  return !serveurApiConfigure();
}
