// @vitest-environment jsdom
// ---------------------------------------------------------------------------
// Tests de la refonte connexion 0.9.6 (prototype approuvé 2026-12-10) —
// géométrie du Mali : bandeau bogolan animé, champ de losanges bambara /
// peulh, marches dogon, silhouette de Djenné, accents géométriques par
// rôle, onde au toucher. Le parcours ne change pas (mêmes rôles, mêmes
// champs, mêmes règles : admin e-mail seul, approbation inchangée) —
// le flux est couvert par fonctionnel.test.tsx (v0.9.3) ; ici, les points
// de passage du parcours (panneau du code, libellés d'identifiant) sont
// vérifiés en plus du décor.
// ---------------------------------------------------------------------------
// - Écran d'entrée : champ de motifs (frise + losanges + 8 motifs),
//   marches sous le hero, accents admin / boutique, icônes colorées par
//   rôle, silhouette de Djenné, version 0.9.6.
// - Onde au toucher : créée au tap, absente si prefers-reduced-motion.
// - Panneau du code : bordure ambre (.connexion-carte-code), cases
//   marquées « rempli » au fur et à mesure.
// - Inscription : même cadre de motifs, accent boutique, pas d'admin.
// ---------------------------------------------------------------------------

import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cleanup, render, screen, fireEvent } from '@testing-library/react';
import type { ReactElement } from 'react';
import { EcranConnexionAdmin, EcranConnexionBoutique, EcranConnexionTerrain, EcranEntree } from '../src/screens/Connexion';
import { EcranInscription } from '../src/screens/Inscription';
import { useMagasin } from '../src/lib/store';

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

describe('connexion Mali 0.9.6 : règles CSS du décor', () => {
  test('frise bogolan défilante, losanges en fond, motifs flottants', () => {
    const frise = blocCss('.champ-motifs .frise {');
    expect(frise).toContain('width: 200%');
    expect(frise).toContain('animation: defile-frise 26s linear infinite');
    // -40 % = 2 périodes du motif (40 px) : boucle sans couture. Le bloc
    // contient des accolades imbriquées : on lit la règle entière, pas le
    // premier bloc (blocCss s'arrêterait au premier « } »).
    expect(CSS).toMatch(/@keyframes defile-frise \{ from \{ transform: translate3d\(0, 0, 0\); \} to \{ transform: translate3d\(-40%, 0, 0\); \} \}/);
    const losanges = blocCss('.champ-motifs .losanges {');
    expect(losanges).toContain('inset: 30px 0 0');
    expect(losanges).toContain('opacity: .55');
    const motif = blocCss('.motif {');
    expect(motif).toContain('animation: flotte-motif');
    const pop = blocCss('.motif.pop .motif-interieur {');
    expect(pop).toContain('scale(1.45)');
  });

  test('marches dogon, silhouette de Djenné, panneau du code ambre', () => {
    const marches = blocCss('.marches-connexion {');
    expect(marches).toContain('var(--ambre)');
    expect(marches).toContain('var(--terracotta)');
    const silhouette = blocCss('.silhouette-djenne svg path {');
    expect(silhouette).toContain('fill: var(--vert-profond)');
    const panneau = blocCss('.connexion-carte-code {');
    expect(panneau).toContain('border: 2px solid var(--ambre)');
    expect(panneau).toContain('animation: apparition-panneau');
    const rempli = blocCss('.code-case.rempli {');
    expect(rempli).toContain('border-color: var(--vert-profond)');
  });

  test('accents par rôle et icônes colorées', () => {
    const accent = blocCss('.role-accent {');
    expect(accent).toContain('position: absolute');
    expect(accent).toContain('top: 8px');
    expect(accent).toContain('right: 8px');
    expect(blocCss('.roles-grille .role-accent {')).toContain('display: none');
    expect(blocCss('.role-admin .role-icone {')).toContain('background: var(--indigo)');
    expect(blocCss('.role-boutique .role-icone {')).toContain('background: var(--terracotta)');
    expect(blocCss('.role-livreur .role-icone {')).toContain('background: var(--ambre)');
    expect(blocCss('.role-animateur .role-icone {')).toContain('background: var(--vert-moyen)');
  });
});

describe('connexion Mali 0.9.6 : écran d’entrée', () => {
  test('champ de motifs, marches, silhouette et version 0.9.10', () => {
    rendreEcran((m) => <EcranEntree magasin={m} onChoisir={vi.fn()} />);
    const champ = document.querySelector('.champ-motifs');
    expect(champ).toBeTruthy();
    expect(champ!.querySelector('svg.frise')).toBeTruthy();
    expect(champ!.querySelector('svg.losanges')).toBeTruthy();
    expect(champ!.querySelectorAll('.motif')).toHaveLength(8);
    expect(document.querySelector('.marches-connexion')).toBeTruthy();
    expect(document.querySelector('.silhouette-djenne')).toBeTruthy();
    expect(document.querySelector('.silhouette-djenne')!.querySelectorAll('path')).toHaveLength(3);
    expect(screen.getByText(/Version 0\.9\.10/)).toBeTruthy();
    // Le décor est aria-hidden : il ne pollue pas les lecteurs d'écran.
    expect(champ!.getAttribute('aria-hidden')).toBe('true');
  });

  test('0.9.9 : cartes Livreur/Animateur de même hauteur, boutons alignés', () => {
    // Retour d'Issa (0.9.8, téléphone) : la carte Animateur, plus haute,
    // décalait son bouton « Continuer comme Animateur » sous celui du
    // Livreur. La carte doit grandir dans sa colonne (flex: 1) et les
    // deux boutons partager la même hauteur forcée.
    expect(blocCss('.roles-grille {')).toContain('align-items: stretch');
    expect(blocCss('.roles-grille .role-carte {')).toContain('flex: 1 1 auto');
    expect(blocCss('.roles-grille .btn-continuer {')).toContain('min-height: 72px');
    expect(blocCss('.roles-grille-boutons {')).toContain('grid-template-rows: 1fr auto');
    expect(blocCss('.roles-grille-boutons {')).toContain('grid-auto-flow: column');
    expect(blocCss('.roles-grille-boutons .role-cell {')).toContain('display: contents');
    rendreEcran((m) => <EcranEntree magasin={m} onChoisir={vi.fn()} />);
    const boutons = document.querySelectorAll('.roles-grille .btn-continuer');
    expect(boutons).toHaveLength(2);
    expect(boutons[0].textContent).toContain('Continuer comme Livreur');
    expect(boutons[1].textContent).toContain('Continuer comme Animateur');
  });

  test('accents géométriques sur les cartes principales, icônes par rôle', () => {
    rendreEcran((m) => <EcranEntree magasin={m} onChoisir={vi.fn()} />);
    const admin = screen.getByRole('button', { name: /Espace Admin/ });
    expect(admin.classList.contains('role-admin')).toBe(true);
    const accentAdmin = admin.querySelector('.role-accent svg');
    expect(accentAdmin).toBeTruthy();
    // Triangle indigo (contour) + point central.
    expect(accentAdmin!.querySelector('polygon')).toBeTruthy();
    expect(accentAdmin!.querySelector('circle')).toBeTruthy();
    const boutique = screen.getByRole('button', { name: /Ma boutique/ });
    expect(boutique.classList.contains('role-boutique')).toBe(true);
    const accentBoutique = boutique.querySelector('.role-accent svg');
    expect(accentBoutique).toBeTruthy();
    // Losange terracotta plein.
    expect(accentBoutique!.querySelector('polygon')?.getAttribute('fill')).toBe('#c2410c');
    // Grille : pas d'accent (la place est prise par le chevron), mais les
    // classes de rôle sont présentes pour les icônes colorées.
    const livreur = screen.getByRole('button', { name: 'Livreur' });
    expect(livreur.classList.contains('role-livreur')).toBe(true);
    expect(livreur.querySelector('.role-accent')).toBeNull();
    const animateur = screen.getByRole('button', { name: 'Animateur' });
    expect(animateur.classList.contains('role-animateur')).toBe(true);
    expect(animateur.querySelector('.role-accent')).toBeNull();
  });

  test('les 4 cartes de rôle naviguent toujours', () => {
    const onChoisir = vi.fn();
    rendreEcran((m) => <EcranEntree magasin={m} onChoisir={onChoisir} />);
    fireEvent.click(screen.getByRole('button', { name: /Espace Admin/ }));
    expect(onChoisir).toHaveBeenCalledWith('admin');
    fireEvent.click(screen.getByRole('button', { name: /Ma boutique/ }));
    expect(onChoisir).toHaveBeenCalledWith('boutique');
    fireEvent.click(screen.getByRole('button', { name: 'Livreur' }));
    expect(onChoisir).toHaveBeenCalledWith('livreur');
    fireEvent.click(screen.getByRole('button', { name: 'Animateur' }));
    expect(onChoisir).toHaveBeenCalledWith('animateur');
  });

  test('onde au toucher : créée au tap, absente si mouvement réduit', () => {
    rendreEcran((m) => <EcranEntree magasin={m} onChoisir={vi.fn()} />);
    const page = document.querySelector('.page.connexion')!;
    fireEvent.pointerDown(page, { clientX: 100, clientY: 200 });
    expect(document.querySelector('.onde-tap')).toBeTruthy();
    cleanup();
    stubMatchMedia(true);
    rendreEcran((m) => <EcranEntree magasin={m} onChoisir={vi.fn()} />);
    const pageReduite = document.querySelector('.page.connexion')!;
    fireEvent.pointerDown(pageReduite, { clientX: 100, clientY: 200 });
    expect(document.querySelector('.onde-tap')).toBeNull();
  });
});

describe('connexion Mali 0.9.6 : parcours inchangé (points de passage)', () => {
  test('admin : e-mail seul, puis panneau du code ambre avec cases à remplir', () => {
    rendreEcran((m) => <EcranConnexionAdmin magasin={m} onRetour={vi.fn()} />);
    expect(screen.getByText('Étape 1 sur 2 — E-mail')).toBeTruthy();
    expect(screen.getByLabelText('E-mail professionnel')).toBeTruthy();
    expect(document.querySelector('.champ-motifs')).toBeTruthy();
    expect(document.querySelector('.marches-connexion')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('E-mail professionnel'), { target: { value: 'admin@koroboro.example' } });
    fireEvent.click(screen.getByText('Continuer'));
    expect(screen.getByText('Étape 2 sur 2 — Code personnel')).toBeTruthy();
    const panneau = document.querySelector('.connexion-carte-code');
    expect(panneau).toBeTruthy();
    const cases = panneau!.querySelectorAll('.code-case');
    expect(cases).toHaveLength(4);
    expect(cases[0].classList.contains('rempli')).toBe(false);
    fireEvent.change(cases[0], { target: { value: '1' } });
    expect(cases[0].classList.contains('rempli')).toBe(true);
    expect(screen.getByText('Code oublié ?')).toBeTruthy();
  });

  test('boutique : téléphone ou e-mail, livreur : téléphone seul', () => {
    rendreEcran((m) => <EcranConnexionBoutique magasin={m} onRetour={vi.fn()} />);
    expect(screen.getByText('Étape 1 sur 2 — Identifiant')).toBeTruthy();
    expect(screen.getByLabelText('Numéro de téléphone')).toBeTruthy();
    expect(document.querySelector('.champ-motifs')).toBeTruthy();
    cleanup();
    rendreEcran((m) => <EcranConnexionTerrain magasin={m} role="livreur" onRetour={vi.fn()} />);
    expect(screen.getByText('Étape 1 sur 2 — Téléphone')).toBeTruthy();
    expect(document.querySelector('.champ-motifs')).toBeTruthy();
    expect(document.querySelector('.silhouette-djenne')).toBeTruthy();
  });

  test('inscription : même cadre de motifs, accent boutique, pas d’admin', () => {
    rendreEcran((m) => <EcranInscription magasin={m} onRetour={vi.fn()} />);
    expect(document.querySelector('.champ-motifs')).toBeTruthy();
    expect(document.querySelector('.marches-connexion')).toBeTruthy();
    const boutique = screen.getByRole('button', { name: /créer un compte boutique/ });
    expect(boutique.classList.contains('role-boutique')).toBe(true);
    expect(boutique.querySelector('.role-accent svg')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Espace Admin/ })).toBeNull();
    expect(screen.getByText(/L’espace Admin n’a pas d’inscription/)).toBeTruthy();
  });
});
