// @vitest-environment jsdom
// ---------------------------------------------------------------------------
// Tests de sécurité de l'application mobile — Koroboro Boutiki (v0.9.0, D37)
// ---------------------------------------------------------------------------
// Lance avec : npm test   (vitest run, jsdom)
// Couvre : la garde du repli démo (interdit quand un serveur est
// configuré), le nettoyage des numéros WhatsApp (pas d'injection dans
// wa.me), la CSP de index.html et le manifeste Android (sauvegarde
// désactivée, trafic clair interdit).
// ---------------------------------------------------------------------------

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { demoAutorisee, serveurApiConfigure } from '../src/lib/demo';
import { estNumeroExemple, lienWhatsApp, normaliserNumero } from '../src/lib/whatsapp';

/** Racine du paquet mobile (vitest s'exécute depuis apps/mobile). */
const RACINE_MOBILE = process.cwd();

describe('sécurité mobile', () => {
  test('démo : sans URL d’API configurée, la démo locale reste autorisée', () => {
    // En test, VITE_API_URL n'est pas définie : le repli démo (code 1234)
    // reste actif, comme dans l'APK de démonstration actuelle.
    expect(serveurApiConfigure()).toBe(false);
    expect(demoAutorisee()).toBe(true);
  });

  test('whatsapp : le numéro est nettoyé (chiffres seulement), le message encodé', () => {
    expect(normaliserNumero('+223 70 00 00 00')).toBe('22370000000');
    expect(normaliserNumero('appel-moi au 70.00.00.00 !')).toBe('70000000');
    expect(normaliserNumero('')).toBe('22300000000');
    const lien = lienWhatsApp('+223 70 00 00 00', 'Bonjour & merci ?');
    expect(lien).toBe('https://wa.me/22370000000?text=Bonjour%20%26%20merci%20%3F');
    expect(estNumeroExemple('22300000000')).toBe(true);
    expect(estNumeroExemple('22370000000')).toBe(false);
  });

  test('CSP : index.html porte une politique de sécurité du contenu', () => {
    const html = readFileSync(join(RACINE_MOBILE, 'index.html'), 'utf8');
    expect(html).toContain('Content-Security-Policy');
    expect(html).toContain("default-src 'self'");
    expect(html).toContain("frame-src 'none'");
    expect(html).toContain("object-src 'none'");
  });

  test('Android : sauvegarde désactivée et trafic clair interdit', () => {
    const xml = readFileSync(
      join(RACINE_MOBILE, 'android/app/src/main/AndroidManifest.xml'),
      'utf8',
    );
    expect(xml).toContain('android:allowBackup="false"');
    expect(xml).toContain('android:usesCleartextTraffic="false"');
  });
});
