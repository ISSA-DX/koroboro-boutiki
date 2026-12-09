// @vitest-environment jsdom
// ---------------------------------------------------------------------------
// Tests du splash animé 0.9.5 (prototype approuvé par Issa 2026-12-09,
// « Vas y » 22:39 JST) : 3 vagues qui défilent, 12 formes flottantes,
// barre de chargement ambre, avance automatique 3,5 s + fondu 0,6 s ou
// bouton « Passer », puis présentation (flux inchangé).
// ---------------------------------------------------------------------------
// Interaction au toucher : choix d'Issa 2026-12-10 04:31 JST, « Explosion
// de formes au tap » — un tap fait exploser 10 petites formes depuis le
// point touché (voir interaction-lancement.tsx). Les tests verrouillent le
// branchement unique, l'apparition au point de tap, le retrait du DOM
// après l'animation, les taps rapides et le mouvement réduit.
// ---------------------------------------------------------------------------

import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { renderHook } from '@testing-library/react';
import App from '../src/App';
import { useInteractionLancement } from '../src/screens/interaction-lancement';

const RACINE_MOBILE = join(__dirname, '..');
const CSS = readFileSync(join(RACINE_MOBILE, 'src', 'theme.css'), 'utf8');
const MODULE_INTERACTION = readFileSync(
  join(RACINE_MOBILE, 'src', 'screens', 'interaction-lancement.tsx'),
  'utf8',
);

beforeEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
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

/** Première ouverture : présentation non vue → l'app démarre sur le splash. */
function rendreSplash() {
  localStorage.removeItem('koroboro-boutiki-presentation-vue-v1');
  render(<App />);
  return screen.getByTestId('ecran-demarrage');
}

/** Simule un tap : jsdom ne transmet pas clientX/clientY sur PointerEvent,
 *  on dispatche donc un MouseEvent de type « pointerdown » (les vrais
 *  navigateurs, eux, fournissent toujours les coordonnées). */
function tap(element: HTMLElement, x: number, y: number) {
  act(() => {
    element.dispatchEvent(
      new MouseEvent('pointerdown', { bubbles: true, cancelable: true, clientX: x, clientY: y }),
    );
  });
}

describe('splash animé 0.9.5 : vagues, formes, chargement', () => {
  test('3 vagues, 12 formes flottantes, barre ambre et bouton Passer', () => {
    rendreSplash();
    expect(screen.getAllByTestId('vague-lancement')).toHaveLength(3);
    expect(screen.getAllByTestId('forme-lancement')).toHaveLength(12);
    expect(screen.getByText('Chargement…')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Passer' })).toBeTruthy();
    expect(screen.getByText('Koroboro Boutiki')).toBeTruthy();
    expect(screen.getByText('Une seule source pour approvisionner les boutiques de quartier.')).toBeTruthy();
  });

  test('le CSS porte les animations (vagues, flottement, barre, balancement)', () => {
    expect(CSS).toContain('@keyframes defile-vague-demarrage');
    expect(CSS).toContain('@keyframes flotte-demarrage');
    expect(CSS).toContain('@keyframes remplissage-demarrage');
    expect(CSS).toContain('@keyframes balancement-demarrage');
    expect(CSS).toContain('.demarrage-vague-1');
    expect(CSS).toContain('.demarrage-vague-2');
    expect(CSS).toContain('.demarrage-vague-3');
    // Plus de roue de chargement : remplacée par la barre ambre.
    expect(CSS).not.toContain('.demarrage-spinner');
    expect(CSS).not.toContain('rotation-demarrage');
  });

  test('mouvement réduit : animations coupées, barre pleine', () => {
    // Bloc propre au lancement (il existe aussi une règle globale
    // prefers-reduced-motion plus haut dans theme.css).
    const debut = CSS.indexOf('/* Mouvement réduit');
    expect(debut).not.toBe(-1);
    const bloc = CSS.slice(debut, debut + 600);
    expect(bloc).toContain('.demarrage-vague, .demarrage-forme, .demarrage-logo, .demarrage-barre span, .demarrage-contenu, .demarrage-explosion-forme { animation: none !important; }');
    expect(bloc).toContain('.demarrage-barre span { width: 100%; }');
  });
});

describe('splash animé 0.9.5 : avance et transition', () => {
  test('avance automatique : 3,5 s puis fondu 0,6 s vers la présentation', () => {
    vi.useFakeTimers();
    try {
      const splash = rendreSplash();
      expect(splash.className).not.toContain('sortie');
      act(() => {
        vi.advanceTimersByTime(3499);
      });
      expect(screen.getByTestId('ecran-demarrage')).toBeTruthy();
      expect(screen.queryByTestId('presentation')).toBeNull();
      act(() => {
        vi.advanceTimersByTime(1);
      });
      expect(screen.getByTestId('ecran-demarrage').className).toContain('sortie');
      expect(screen.queryByTestId('presentation')).toBeNull();
      act(() => {
        vi.advanceTimersByTime(600);
      });
      expect(screen.queryByTestId('ecran-demarrage')).toBeNull();
      expect(screen.getByTestId('presentation')).toBeTruthy();
    } finally {
      vi.useRealTimers();
    }
  });

  test('bouton Passer : fondu puis présentation, sans attendre 3,5 s', () => {
    vi.useFakeTimers();
    try {
      rendreSplash();
      fireEvent.click(screen.getByRole('button', { name: 'Passer' }));
      expect(screen.getByTestId('ecran-demarrage').className).toContain('sortie');
      expect(screen.queryByTestId('presentation')).toBeNull();
      act(() => {
        vi.advanceTimersByTime(600);
      });
      expect(screen.getByTestId('presentation')).toBeTruthy();
      // Le minuteur automatique ne fait plus rien après le passage.
      act(() => {
        vi.advanceTimersByTime(5000);
      });
      expect(screen.getByTestId('presentation')).toBeTruthy();
    } finally {
      vi.useRealTimers();
    }
  });

  test('après la présentation, la connexion s’affiche (flux inchangé)', () => {
    vi.useFakeTimers();
    try {
      rendreSplash();
      // 3,5 s : fondu de sortie, puis 0,6 s : présentation (deux act
      // séparés : le minuteur du fondu n'est programmé qu'après le rendu).
      act(() => {
        vi.advanceTimersByTime(3500);
      });
      act(() => {
        vi.advanceTimersByTime(600);
      });
      expect(screen.getByTestId('presentation')).toBeTruthy();
      fireEvent.click(screen.getByText('Passer'));
      expect(screen.getByText('Connexion')).toBeTruthy();
      expect(localStorage.getItem('koroboro-boutiki-presentation-vue-v1')).toBe('1');
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('splash animé 0.9.5 : explosion de formes au tap', () => {
  test('le point de branchement existe : effets nuls tant qu’aucun tap', () => {
    expect(MODULE_INTERACTION).toContain('useInteractionLancement');
    expect(MODULE_INTERACTION).toContain('onPointerDown');
    expect(MODULE_INTERACTION).toContain('effets');
    const { result } = renderHook(() =>
      useInteractionLancement({ current: null }, { current: [] }),
    );
    expect(typeof result.current.onPointerDown).toBe('function');
    expect(result.current.effets).toBeNull();
  });

  test('tap sur le splash : une explosion de 10 éclats au point touché', () => {
    const splash = rendreSplash();
    tap(splash, 195, 400);
    const explosions = screen.getAllByTestId('explosion-lancement');
    expect(explosions).toHaveLength(1);
    // jsdom : getBoundingClientRect vaut (0,0) → position = point de tap.
    expect((explosions[0] as HTMLElement).style.left).toBe('195px');
    expect((explosions[0] as HTMLElement).style.top).toBe('400px');
    const eclats = screen.getAllByTestId('eclat-lancement');
    expect(eclats).toHaveLength(10);
    // Directions variées : les éclats partent dans plusieurs directions.
    const directions = new Set(
      eclats.map((e) => (e as HTMLElement).style.getPropertyValue('--ex')),
    );
    expect(directions.size).toBeGreaterThan(1);
    // Tailles 10–22 px, dans la famille des formes flottantes.
    eclats.forEach((e) => {
      const taille = Number.parseInt((e as HTMLElement).style.width, 10);
      expect(taille).toBeGreaterThanOrEqual(10);
      expect(taille).toBeLessThanOrEqual(22);
    });
    // Les 12 formes flottantes restent intactes.
    expect(screen.getAllByTestId('forme-lancement')).toHaveLength(12);
    expect(screen.getByTestId('ecran-demarrage')).toBeTruthy();
  });

  test('l’explosion est retirée du DOM après l’animation (0,65 s + marge)', () => {
    vi.useFakeTimers();
    try {
      const splash = rendreSplash();
      tap(splash, 195, 400);
      expect(screen.getAllByTestId('explosion-lancement')).toHaveLength(1);
      act(() => {
        vi.advanceTimersByTime(699);
      });
      expect(screen.getAllByTestId('explosion-lancement')).toHaveLength(1);
      act(() => {
        vi.advanceTimersByTime(1);
      });
      expect(screen.queryByTestId('explosion-lancement')).toBeNull();
      expect(screen.queryByTestId('eclat-lancement')).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  test('taps rapides : une explosion par tap, retirées ensuite', () => {
    vi.useFakeTimers();
    try {
      const splash = rendreSplash();
      tap(splash, 100, 200);
      tap(splash, 300, 500);
      expect(screen.getAllByTestId('explosion-lancement')).toHaveLength(2);
      expect(screen.getAllByTestId('eclat-lancement')).toHaveLength(20);
      act(() => {
        vi.advanceTimersByTime(700);
      });
      expect(screen.queryByTestId('explosion-lancement')).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  test('mouvement réduit : aucun effet au tap', () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)',
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }));
    const splash = rendreSplash();
    tap(splash, 195, 400);
    expect(screen.queryByTestId('explosion-lancement')).toBeNull();
    expect(screen.queryByTestId('eclat-lancement')).toBeNull();
  });

  test('tap sur « Passer » : pas d’explosion, juste le fondu', () => {
    vi.useFakeTimers();
    try {
      rendreSplash();
      const passer = screen.getByRole('button', { name: 'Passer' });
      tap(passer, 350, 40);
      expect(screen.queryByTestId('explosion-lancement')).toBeNull();
      fireEvent.click(passer);
      expect(screen.getByTestId('ecran-demarrage').className).toContain('sortie');
    } finally {
      vi.useRealTimers();
    }
  });

  test('le CSS porte l’animation d’explosion (transform / opacity)', () => {
    expect(CSS).toContain('@keyframes explosion-demarrage');
    expect(CSS).toContain('.demarrage-explosion');
    expect(CSS).toContain('.demarrage-explosion-forme');
  });
});
