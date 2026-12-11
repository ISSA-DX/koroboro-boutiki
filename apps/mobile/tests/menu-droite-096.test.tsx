// @vitest-environment jsdom
// ---------------------------------------------------------------------------
// Tests du menu à droite 0.9.6 (Variante A approuvée 2026-12-10) —
// le hamburger passe en haut à droite de l'en-tête, le tiroir glisse
// depuis la droite (300 px, 295 px à 360 px via 82 vw). Les axes, l'ordre,
// les libellés, le badge et la fermeture ne changent pas (voir
// menu-hamburger-095.test.tsx, mis à jour en 0.9.6).
// ---------------------------------------------------------------------------
// - En-tête : logo à gauche, pastille de rôle visible, hamburger en
//   dernier (à droite), SVG trois barres, 44 px.
// - Règles CSS : .tiroir-menu ancré à droite (right: 0), ombre à gauche,
//   animation depuis translateX(100 %) ; barre active à droite
//   (inset -4px) ; .btn-hamburger margin-right -10px.
// - Tiroir : ouverture / fermeture (×, voile, tap sur un axe) pour les
//   4 rôles ; pied de version 0.9.6.
// ---------------------------------------------------------------------------

import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cleanup, render, screen, fireEvent, within } from '@testing-library/react';
import App from '../src/App';

const CLE_MAGASIN = 'koroboro-boutiki-v1';
const CLE_GUIDE = 'koroboro-boutiki-guide-vu-v1';
const RACINE_MOBILE = join(__dirname, '..');
const CSS = readFileSync(join(RACINE_MOBILE, 'src', 'theme.css'), 'utf8');

/** Extrait le bloc CSS d'un sélecteur (première occurrence en début de ligne),
 *  sans les commentaires — même approche que debordements-094.test.tsx. */
function blocCss(selecteur: string): string {
  const sansCommentaires = CSS.replace(/\/\*[\s\S]*?\*\//g, '');
  const debut = sansCommentaires.indexOf('\n' + selecteur);
  if (debut === -1) return '';
  const ouverture = sansCommentaires.indexOf('{', debut);
  const fermeture = sansCommentaires.indexOf('}', ouverture);
  if (ouverture === -1 || fermeture === -1) return '';
  return sansCommentaires.slice(ouverture + 1, fermeture);
}

beforeEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
  localStorage.setItem('koroboro-boutiki-presentation-vue-v1', '1');
  if (typeof window.matchMedia !== 'function') {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }));
  }
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function connecterRole(role: string) {
  localStorage.setItem(CLE_MAGASIN, JSON.stringify({ role, boutiqueId: 'B104' }));
  localStorage.setItem(CLE_GUIDE, JSON.stringify(['admin', 'boutiquier', 'livreur', 'animateur']));
}

describe('menu à droite 0.9.6 : règles CSS', () => {
  test('tiroir ancré à droite, ombre à gauche, glisse depuis la droite', () => {
    const tiroir = blocCss('.tiroir-menu {');
    expect(tiroir).toContain('right: 0');
    expect(tiroir).not.toContain('left: 0');
    expect(tiroir).toContain('box-shadow: -8px 0 32px');
    expect(tiroir).toContain('width: 300px');
    // 295 px à 360 px : 82 vw de 360 = 295,2.
    expect(tiroir).toContain('max-width: 82vw');
    const animation = blocCss('@keyframes tiroir-glisse {');
    expect(animation).toContain('translateX(100%)');
  });

  test('barre active à droite, hamburger 44 px collé au bord droit', () => {
    const actif = blocCss('.tiroir-item.actif {');
    expect(actif).toContain('inset -4px 0 0 var(--ambre)');
    const hamburger = blocCss('.btn-hamburger {');
    expect(hamburger).toContain('margin-right: -10px');
    expect(hamburger).toContain('width: 44px');
    expect(hamburger).toContain('height: 44px');
  });

  test('0.9.10 : composants de l’en-tête de même hauteur (44 px), alignés', () => {
    // Retour d'Issa (0.9.8, téléphone) : logo 32 px, pastille ~24 px et
    // hamburger 44 px étaient dépareillés. Tous les composants de
    // l'en-tête font maintenant 44 px de haut, centrés sur la même ligne.
    const ligne = blocCss('.entete-ligne {');
    expect(ligne).toContain('align-items: center');
    expect(ligne).toContain('height: 44px');
    const accueil = blocCss('.entete-accueil {');
    expect(accueil).toContain('height: 44px');
    // Le bloc logo + titre ne doit plus être épinglé en haut : centré,
    // comme la pastille et le hamburger (même centre vertical).
    expect(blocCss('.entete-app .entete-accueil {')).toContain('align-self: center');
    const logo = blocCss('.entete-ligne img {');
    expect(logo).toContain('width: 44px');
    expect(logo).toContain('height: 44px');
    const titre = blocCss('.entete-ligne strong {');
    expect(titre).toContain('height: 44px');
    expect(titre).toContain('align-items: center');
    const pastille = blocCss('.entete-ligne .role {');
    expect(pastille).toContain('height: 44px');
    expect(pastille).toContain('align-items: center');
    const hamburger = blocCss('.btn-hamburger {');
    expect(hamburger).toContain('width: 44px');
    expect(hamburger).toContain('height: 44px');
    // En-tête du tiroir : même hauteur uniforme.
    const logoTiroir = blocCss('.tiroir-entete img {');
    expect(logoTiroir).toContain('width: 44px');
    expect(logoTiroir).toContain('height: 44px');
    const identite = blocCss('.tiroir-identite {');
    expect(identite).toContain('min-height: 44px');
  });
});

describe('menu à droite 0.9.6 : en-tête', () => {
  test.each(['boutiquier', 'admin', 'livreur', 'animateur'] as const)(
    'logo à gauche, pastille visible, hamburger en dernier à droite (%s)',
    (role) => {
      connecterRole(role);
      render(<App />);
      const ligne = document.querySelector('.entete-ligne')!;
      const enfants = Array.from(ligne.children);
      // Ordre DOM : logo (retour accueil), pastille de rôle, hamburger.
      expect(enfants).toHaveLength(3);
      expect(enfants[0].classList.contains('entete-accueil')).toBe(true);
      expect(enfants[1].classList.contains('role')).toBe(true);
      expect(enfants[2].classList.contains('btn-hamburger')).toBe(true);
      expect(enfants[2]).toBe(screen.getByRole('button', { name: 'Ouvrir le menu' }));
      // La pastille de rôle reste visible dans l'en-tête.
      expect(enfants[1].textContent).toBeTruthy();
      // Le hamburger est un SVG trois barres (pas de glyphe).
      expect(enfants[2].querySelector('svg')).toBeTruthy();
      expect(enfants[2].textContent).not.toMatch(/☰/);
    },
  );
});

describe('menu à droite 0.9.6 : tiroir par rôle', () => {
  test.each(['boutiquier', 'admin', 'livreur', 'animateur'] as const)(
    'le tiroir s’ouvre depuis la droite et se ferme (%s)',
    (role) => {
      connecterRole(role);
      render(<App />);
      expect(screen.queryByRole('complementary', { name: 'Menu de navigation' })).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: 'Ouvrir le menu' }));
      const tiroir = screen.getByRole('complementary', { name: 'Menu de navigation' });
      expect(tiroir.classList.contains('tiroir-menu')).toBe(true);
      expect(within(tiroir).getByText(/Koroboro Boutiki · v0\.9\.10/)).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: 'Fermer le menu' }));
      expect(screen.queryByRole('complementary', { name: 'Menu de navigation' })).toBeNull();
    },
  );

  test('le voile ferme le tiroir (admin)', () => {
    connecterRole('admin');
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Ouvrir le menu' }));
    expect(screen.getByRole('complementary', { name: 'Menu de navigation' })).toBeTruthy();
    fireEvent.click(document.querySelector('.voile')!);
    expect(screen.queryByRole('complementary', { name: 'Menu de navigation' })).toBeNull();
  });

  test('taper un axe navigue ET ferme le tiroir (boutiquier)', () => {
    connecterRole('boutiquier');
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Ouvrir le menu' }));
    fireEvent.click(screen.getByRole('button', { name: 'Section Catalogue' }));
    expect(screen.queryByRole('complementary', { name: 'Menu de navigation' })).toBeNull();
    const nav = screen.getByRole('navigation', { name: 'Navigation principale' });
    expect(within(nav).getByRole('button', { name: 'Catalogue' }).classList.contains('actif')).toBe(true);
  });
});
