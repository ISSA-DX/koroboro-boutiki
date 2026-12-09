// @vitest-environment jsdom
// ---------------------------------------------------------------------------
// Tests débordements 0.9.4 — correctifs avant publication (décision Issa
// 2026-12-09 : « Corriger les deux débordements avant publication »)
// ---------------------------------------------------------------------------
// Défaut 1 — écran d'entrée (Connexion) : page mesurée à 432 px à 390 px —
//   la carte « Animateur » de `.roles-grille` (1fr 1fr) était coupée, son
//   chevron hors écran. Cause : en horizontal, « Animateur » + icône 52 px
//   + chevron 26 px ne tiennent pas dans une colonne de ~160 px (min-width
//   auto de l'item de grille). Correctif : cartes de la grille en vertical
//   (maquette 12 : icône en haut, titre + description dessous), chevron
//   absolu en haut à droite (il ne consomme plus de largeur, reste visible
//   en SVG 26 px), `min-width: 0` sur la carte.
// Défaut 2 — onglet « Commandes » boutiquier : page mesurée à 481 px — la
//   pastille `PastillePaiement` (« À payer par Wave à la livraison — pas
//   d'espèces à encaisser », ~450 px en nowrap) dépassait la page et
//   coupait le bouton « Synchroniser ». Correctif : nouvelle classe
//   `.pastille-paiement` (`white-space: normal`) sur les deux branches de
//   `PastillePaiement` ; les autres pastilles gardent leur nowrap.
// ---------------------------------------------------------------------------
// jsdom ne fait pas de mise en page : la preuve réelle du non-débordement
// est la mesure Chromium (mesure-debordement.mjs : scrollWidth == largeur
// cible à 390 px et 360 px, captures *-debordement.png). Ici, on verrouille
// les deux correctifs au niveau structurel : règles CSS présentes dans
// theme.css + classes rendues dans le DOM. Si un correctif est retiré, le
// test échoue avant même la mesure navigateur.
// ---------------------------------------------------------------------------

import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cleanup, render, screen } from '@testing-library/react';
import App from '../src/App';
import { PastillePaiement } from '../src/screens/Boutiquier';

const RACINE_MOBILE = join(__dirname, '..');
const CSS = readFileSync(join(RACINE_MOBILE, 'src', 'theme.css'), 'utf8');

/** Extrait le bloc CSS d'un sélecteur (première occurrence en début de ligne),
 *  sans les commentaires. L'ancrage en début de ligne évite les faux positifs
 *  (ex. `.ligne-stock .pastille` pour `.pastille`, `.roles-grille .role-carte`
 *  pour `.role-carte`). */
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
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('débordements 0.9.4 : règles CSS des correctifs', () => {
  test('grille des rôles : cartes verticales, min-width 0, chevron absolu', () => {
    const carte = blocCss('.roles-grille .role-carte');
    expect(carte).toContain('flex-direction: column');
    expect(carte).toContain('min-width: 0');
    expect(carte).toContain('position: relative');
    const chevron = blocCss('.roles-grille .role-chevron');
    expect(chevron).toContain('position: absolute');
    expect(chevron).toContain('top: 12px');
    expect(chevron).toContain('right: 12px');
    // Les grandes cartes (Admin, Ma boutique) restent horizontales : la
    // règle de base ne doit pas être passée en colonne.
    const base = blocCss('.role-carte {');
    expect(base).not.toContain('flex-direction: column');
  });

  test('pastille de paiement : retour à la ligne autorisé', () => {
    const pastille = blocCss('.pastille-paiement');
    expect(pastille).toContain('white-space: normal');
    // Les autres pastilles gardent leur nowrap (libellés courts).
    expect(blocCss('.pastille {')).toContain('white-space: nowrap');
  });
});

describe('débordements 0.9.4 : DOM rendu', () => {
  test('entrée : 4 cartes de rôle, chevrons SVG conservés (26 px)', () => {
    render(<App />);
    const cartes = document.querySelectorAll('.role-carte');
    expect(cartes).toHaveLength(4);
    const grille = document.querySelectorAll('.roles-grille .role-carte');
    expect(grille).toHaveLength(2);
    for (const carte of Array.from(grille)) {
      // Carte verticale : icône + texte empilés, chevron toujours présent.
      expect(carte.querySelector('.role-icone')).toBeTruthy();
      expect(carte.querySelector('.role-texte')).toBeTruthy();
      const chevron = carte.querySelector('.role-chevron svg');
      expect(chevron).toBeTruthy();
      expect(chevron?.getAttribute('width')).toBe('26');
    }
    expect(screen.getByRole('button', { name: 'Animateur' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Livreur' })).toBeTruthy();
  });

  test('pastille de paiement Wave : classe enveloppante, libellé complet', () => {
    render(<PastillePaiement paiement="wave" />);
    const pastille = document.querySelector('.pastille');
    expect(pastille).toBeTruthy();
    expect(pastille?.classList.contains('pastille-paiement')).toBe(true);
    expect(pastille?.textContent).toContain('À payer par Wave à la livraison');
  });

  test('pastille de paiement espèces : classe enveloppante aussi', () => {
    render(<PastillePaiement paiement="especes" />);
    const pastille = document.querySelector('.pastille');
    expect(pastille).toBeTruthy();
    expect(pastille?.classList.contains('pastille-paiement')).toBe(true);
    expect(pastille?.textContent).toContain('À encaisser à la livraison');
  });
});
