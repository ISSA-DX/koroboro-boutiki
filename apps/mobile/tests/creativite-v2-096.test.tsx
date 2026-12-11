// @vitest-environment jsdom
// ---------------------------------------------------------------------------
// Tests de la créativité v2 (0.9.6, prototype approuvé 2026-12-10) —
// thème adaptatif par rôle sur les pages de connexion, fond vivant,
// hamburger qui se transforme en ×, tiroir en cascade sous l'en-tête.
// ---------------------------------------------------------------------------
// - Thème par rôle : data-role sur la page (admin indigo, boutique
//   terracotta, livreur ambre, animateur vert) ; le bandeau du panneau
//   de code, le bouton principal, le dégradé du hero et le focus des
//   cases reprennent la couleur du rôle.
// - Carte choisie : elle se soulève au toucher et montre une phrase qui
//   dit ce que le compte permet ; la phrase est aussi affichée en entier
//   sur l'écran du rôle (dans l'app, toucher une carte navigue aussitôt,
//   le déplié est donc transitoire sur l'écran d'entrée).
// - Hamburger : trois barres SVG qui se transforment en × à l'ouverture
//   (et redeviennent trois barres à la fermeture) ; c'est la × qui ferme
//   le tiroir — il n'y a plus de bouton de fermeture dans le tiroir.
// - Tiroir : lignes en cascade (45 ms d'écart, dans l'ordre du menu) ;
//   il démarre SOUS l'en-tête (64 px + zone sûre) pour que la × reste
//   visible et cliquable quand le tiroir est ouvert.
// - Fond vivant : losanges qui dérivent, formes pâles lointaines, halo
//   de soleil au-dessus de la silhouette de Djenné ; le tout coupé par
//   prefers-reduced-motion (bloc global).
// ---------------------------------------------------------------------------

import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cleanup, render, screen, fireEvent, within } from '@testing-library/react';
import type { ReactElement } from 'react';
import App from '../src/App';
import { EcranConnexionAdmin, EcranConnexionBoutique, EcranConnexionTerrain, EcranEntree } from '../src/screens/Connexion';
import { EcranInscription } from '../src/screens/Inscription';
import { useMagasin } from '../src/lib/store';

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

function stubMatchMedia(matches: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }));
}

beforeEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
  localStorage.setItem('koroboro-boutiki-presentation-vue-v1', '1');
  stubMatchMedia(false);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

/** Harness : expose le magasin vivant (ré-assigné à chaque rendu). */
let magasinCourant: ReturnType<typeof useMagasin> | null = null;

function Porte({ ecran }: { ecran: (m: ReturnType<typeof useMagasin>) => ReactElement }) {
  const magasin = useMagasin();
  magasinCourant = magasin;
  return ecran(magasin);
}

function rendreEcran(ecran: (m: ReturnType<typeof useMagasin>) => ReactElement) {
  magasinCourant = null;
  return render(<Porte ecran={ecran} />);
}

function connecterRole(role: string) {
  localStorage.setItem(CLE_MAGASIN, JSON.stringify({ role, boutiqueId: 'B104' }));
  localStorage.setItem(CLE_GUIDE, JSON.stringify(['admin', 'boutiquier', 'livreur', 'animateur']));
}

// 0.9.7 §11 : textes exacts des descriptions de rôle.
const PHRASES: Record<string, string> = {
  admin: 'Gère le réseau: boutiques, prix, tournées, crédits et finances.',
  boutique: 'Commande ses produits, suit ses livraisons, gère son stock et son crédit.',
  livreur: 'Reçoit sa tournée, livre les boutiques et encaisse à la porte.',
  animateur: 'Visite les boutiques de son quartier, aide à commander et suit les stocks.',
};

describe('créativité v2 : thème adaptatif par rôle (règles CSS)', () => {
  test.each([
    ['admin', '#1e3a8a'],
    ['boutique', '#c2410c'],
    ['livreur', '#d97706'],
    ['animateur', '#16a34a'],
  ] as const)('variables du rôle %s', (role, couleur) => {
    const bloc = blocCss(`.page.connexion[data-role="${role}"] {`);
    expect(bloc).toContain(`--accent: ${couleur}`);
    expect(bloc).toContain(`--hero-b: ${couleur === '#d97706' ? '#92400e' : couleur === '#c2410c' ? '#9a3412' : couleur}`);
  });

  test('panneau du code, bouton principal, hero et focus suivent le rôle', () => {
    const panneau = blocCss('.page.connexion[data-role] .connexion-carte-code {');
    expect(panneau).toContain('border-color: var(--accent)');
    const bouton = blocCss('.page.connexion[data-role] .btn-primaire {');
    expect(bouton).toContain('background: var(--accent)');
    const hero = blocCss('.connexion-hero {');
    expect(hero).toContain('var(--hero-b, #15803d)');
    const focus = blocCss('.page.connexion[data-role] .code-case:focus {');
    expect(focus).toContain('border-color: var(--accent)');
    // La règle de base (ambre) reste pour l'écran sans rôle.
    expect(blocCss('.connexion-carte-code {')).toContain('border: 2px solid var(--ambre)');
  });
});

describe('créativité v2 : thème et phrase sur les écrans de connexion', () => {
  test.each([
    ['admin', 'admin'],
    ['boutique', 'boutique'],
    ['livreur', 'livreur'],
    ['animateur', 'animateur'],
  ] as const)('écran %s : data-role et phrase du rôle', (role, attendu) => {
    if (role === 'admin') rendreEcran((m) => <EcranConnexionAdmin magasin={m} onRetour={vi.fn()} />);
    else if (role === 'boutique') rendreEcran((m) => <EcranConnexionBoutique magasin={m} onRetour={vi.fn()} />);
    else rendreEcran((m) => <EcranConnexionTerrain magasin={m} role={role} onRetour={vi.fn()} />);
    const page = document.querySelector('.page.connexion')!;
    expect(page.getAttribute('data-role')).toBe(attendu);
    expect(screen.getByText(PHRASES[role])).toBeTruthy();
    expect(screen.getByText(PHRASES[role]).classList.contains('role-description')).toBe(true);
  });

  test('écran d’entrée : pas de rôle, les 4 cartes portent leur phrase', () => {
    rendreEcran((m) => <EcranEntree magasin={m} onChoisir={vi.fn()} />);
    const page = document.querySelector('.page.connexion')!;
    expect(page.getAttribute('data-role')).toBeNull();
    const details = document.querySelectorAll('.role-carte .role-detail');
    expect(details).toHaveLength(4);
    expect(Array.from(details).map((d) => d.textContent)).toEqual([
      PHRASES.admin,
      PHRASES.boutique,
      PHRASES.livreur,
      PHRASES.animateur,
    ]);
    // Les libellés accessibles restent exactement les noms de rôle.
    expect(screen.getByRole('button', { name: 'Livreur' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Animateur' })).toBeTruthy();
    // Soulèvement au toucher ; 0.9.7 §11 : la phrase est TOUJOURS
    // visible (plus de déplié au toucher).
    const actif = blocCss('.role-carte:active {');
    expect(actif).toContain('translateY(-3px)');
    expect(actif).toContain('border-color: var(--accent)');
    const detail = blocCss('.role-carte .role-detail {');
    expect(detail).toContain('max-height: none');
    expect(detail).toContain('opacity: 1');
    expect(CSS).not.toContain('.role-carte:active .role-detail');
  });

  test('inscription : le formulaire suit le rôle choisi, le choix reste ambre', () => {
    rendreEcran((m) => <EcranInscription magasin={m} onRetour={vi.fn()} />);
    expect(document.querySelector('.page.connexion')!.getAttribute('data-role')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /créer un compte boutique/ }));
    expect(document.querySelector('.page.connexion')!.getAttribute('data-role')).toBe('boutique');
    expect(screen.getByText('Créer un compte boutique')).toBeTruthy();
  });
});

describe('créativité v2 : fond vivant', () => {
  test('losanges qui dérivent, formes lointaines, halo de soleil', () => {
    const losanges = blocCss('.champ-motifs .losanges {');
    expect(losanges).toContain('animation: derive-losanges 48s ease-in-out infinite alternate');
    expect(losanges).toContain('width: calc(100% + 48px)');
    expect(CSS).toMatch(/@keyframes derive-losanges \{ from \{ transform: translate3d\(-24px, 0, 0\); \} to \{ transform: translate3d\(24px, 0, 0\); \} \}/);
    const lointain = blocCss('.motif-lointain {');
    expect(lointain).toContain('animation: derive-lointain');
    expect(CSS).toContain('@keyframes derive-lointain');
    const soleil = blocCss('.soleil {');
    expect(soleil).toContain('animation: halo-soleil 6s ease-in-out infinite alternate');
    expect(soleil).toContain('radial-gradient');
    expect(CSS).toContain('@keyframes halo-soleil');
    // La frise défilante et l'onde au toucher (v1) sont toujours là.
    expect(blocCss('.champ-motifs .frise {')).toContain('animation: defile-frise 26s linear infinite');
  });

  test('les 3 formes lointaines sont rendues, la silhouette a toujours 3 tours', () => {
    rendreEcran((m) => <EcranEntree magasin={m} onChoisir={vi.fn()} />);
    expect(document.querySelectorAll('.motif-lointain')).toHaveLength(3);
    expect(document.querySelectorAll('.motif')).toHaveLength(8);
    expect(document.querySelector('.pied-soleil')).toBeTruthy();
    expect(document.querySelector('.soleil')).toBeTruthy();
    expect(document.querySelector('.silhouette-djenne')!.querySelectorAll('path')).toHaveLength(3);
  });
});

describe('créativité v2 : hamburger qui se transforme en ×', () => {
  test('les trois barres pivotent en × (règles CSS)', () => {
    const barre1 = blocCss('.btn-hamburger.ouvert .barre:nth-child(1) {');
    expect(barre1).toContain('translateY(8px) rotate(45deg)');
    const barre2 = blocCss('.btn-hamburger.ouvert .barre:nth-child(2) {');
    expect(barre2).toContain('opacity: 0');
    const barre3 = blocCss('.btn-hamburger.ouvert .barre:nth-child(3) {');
    expect(barre3).toContain('translateY(-8px) rotate(-45deg)');
    const barres = blocCss('.btn-hamburger .barre {');
    expect(barres).toContain('transform-box: fill-box');
    expect(barres).toContain('transition: transform .35s');
  });

  test('le hamburger devient × à l’ouverture et redevient trois barres à la fermeture', () => {
    connecterRole('boutiquier');
    render(<App />);
    const hamburger = screen.getByRole('button', { name: 'Ouvrir le menu' });
    expect(hamburger.classList.contains('ouvert')).toBe(false);
    expect(hamburger.querySelector('svg')).toBeTruthy();
    expect(hamburger.querySelectorAll('svg .barre')).toHaveLength(3);
    fireEvent.click(hamburger);
    expect(screen.getByRole('complementary', { name: 'Menu de navigation' })).toBeTruthy();
    const croix = screen.getByRole('button', { name: 'Fermer le menu' });
    expect(croix).toBe(hamburger);
    expect(croix.classList.contains('ouvert')).toBe(true);
    fireEvent.click(croix);
    expect(screen.queryByRole('complementary', { name: 'Menu de navigation' })).toBeNull();
    const referme = screen.getByRole('button', { name: 'Ouvrir le menu' });
    expect(referme.classList.contains('ouvert')).toBe(false);
  });
});

describe('créativité v2 : tiroir sous l’en-tête, en cascade', () => {
  test('le tiroir démarre sous l’en-tête, l’en-tête reste au-dessus du voile', () => {
    const tiroir = blocCss('.tiroir-menu {');
    expect(tiroir).toContain('top: calc(64px + env(safe-area-inset-top, 0px))');
    const entete = blocCss('.entete-app {');
    expect(entete).toContain('position: sticky');
    // Le z-index 80 ne s'applique que quand le tiroir est ouvert : tiroir
    // fermé, le voile des feuilles (bottom sheets) couvre l'en-tête comme
    // avant.
    const enteteOuverte = blocCss('.entete-app.tiroir-ouvert {');
    expect(enteteOuverte).toContain('z-index: 80');
    // Le voile du tiroir (70) et le tiroir (75) restent sous l'en-tête
    // ouverte (80). Il y a deux règles .voile (feuille + tiroir) : on
    // cible celle du tiroir, qui place z-index juste après inset.
    expect(CSS).toMatch(/\.voile \{\s*position: fixed; inset: 0; z-index: 70;/);
    expect(tiroir).toContain('z-index: 75');
    // À 360 px, le nom « Koroboro Boutiki » doit tenir sur une ligne :
    // sinon l'en-tête fait 74 px et le tiroir (64 px) la chevauche.
    expect(CSS).toMatch(/@media \(max-width: 380px\) \{\s*\n\s*\.entete-ligne strong \{ font-size: 15px; \}/);
  });

  test('la × reste visible et cliquable quand le tiroir est ouvert', () => {
    connecterRole('admin');
    render(<App />);
    const entete = document.querySelector('.entete-app')!;
    expect(entete.classList.contains('tiroir-ouvert')).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Ouvrir le menu' }));
    expect(entete.classList.contains('tiroir-ouvert')).toBe(true);
    const tiroir = screen.getByRole('complementary', { name: 'Menu de navigation' });
    // Aucun bouton de fermeture DANS le tiroir : la × est dans l'en-tête.
    expect(within(tiroir).queryByRole('button', { name: 'Fermer le menu' })).toBeNull();
    expect(document.querySelector('.btn-fermer')).toBeNull();
    const croix = screen.getByRole('button', { name: 'Fermer le menu' });
    expect(croix.closest('header')).toBeTruthy();
    expect(croix.closest('.tiroir-menu')).toBeNull();
    // Cliquer la × de l'en-tête ferme le tiroir.
    fireEvent.click(croix);
    expect(screen.queryByRole('complementary', { name: 'Menu de navigation' })).toBeNull();
  });

  test('bande bogolan au-dessus de l’identité du tiroir', () => {
    connecterRole('boutiquier');
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Ouvrir le menu' }));
    const bandeau = document.querySelector('.tiroir-bandeau');
    expect(bandeau).toBeTruthy();
    expect(bandeau!.querySelector('svg')).toBeTruthy();
    expect(bandeau!.querySelector('#motif-bogolan-fin')).toBeTruthy();
    // Le bandeau est avant l'en-tête du tiroir dans le DOM.
    const tiroir = screen.getByRole('complementary', { name: 'Menu de navigation' });
    expect(tiroir.firstElementChild).toBe(bandeau);
  });

  test('les lignes entrent en cascade, dans l’ordre du menu (45 ms d’écart)', () => {
    const bloc = blocCss('.tiroir-item {');
    expect(bloc).toContain('animation: entree-item .38s');
    expect(bloc).toContain('animation-delay: calc(var(--i, 0) * 45ms)');
    expect(CSS).toContain('@keyframes entree-item');
    connecterRole('admin');
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Ouvrir le menu' }));
    const tiroir = screen.getByRole('complementary', { name: 'Menu de navigation' });
    const lignes = within(tiroir)
      .getAllByRole('button')
      .filter((b) => b.classList.contains('tiroir-item'));
    expect(lignes).toHaveLength(12)  // 0.9.8 : + Opérations + Rechercher par photo (12 lignes);
    expect(lignes.map((b) => b.style.getPropertyValue('--i'))).toEqual([
      '0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11',
    ]);
    // L'ordre et les libellés ne changent pas (0.9.7 §6 : sans Finances).
    expect(lignes.map((b) => b.querySelector('.tiroir-libelle')?.textContent)).toEqual([
      'Tableau de bord', 'Commandes', 'Produits', 'Tournées', 'Boutiques',
      'Fournisseurs', 'Promotions', 'Paiements', 'Opérations', 'Rechercher par photo', 'Comptes', 'Menu',
    ]);
  });
});

describe('créativité v2 : mouvement réduit', () => {
  test('le bloc global coupe toutes les animations, y compris les nouvelles', () => {
    expect(CSS).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\s*\n\s*\* \{ animation: none !important; transition: none !important; \}/);
    // Les nouvelles animations existent bien (donc elles sont couvertes).
    expect(CSS).toContain('@keyframes derive-losanges');
    expect(CSS).toContain('@keyframes derive-lointain');
    expect(CSS).toContain('@keyframes halo-soleil');
    expect(CSS).toContain('@keyframes entree-item');
    // Le bloc local du tiroir coupe aussi la cascade et la métamorphose.
    expect(CSS).toContain('.tiroir-menu .tiroir-item, .btn-hamburger .barre { animation: none; }');
  });
});
