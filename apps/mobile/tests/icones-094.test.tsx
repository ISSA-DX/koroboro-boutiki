// @vitest-environment jsdom
// ---------------------------------------------------------------------------
// Tests icônes 0.9.4 — passe « icons et UI/UX » (ICONS-AUDIT-094.md)
// ---------------------------------------------------------------------------
// - Aucune icône d'UI n'est rendue depuis un caractère emoji / glyphe texte
//   sur les écrans principaux : le système partagé `components/icones.tsx`
//   (SVG, `aria-hidden`) + `PointStatut` (rond CSS) remplace les 38
//   occurrences de l'audit (✓ ⌂ ⚠ ↗ ↘ ↑ ↓ ← → ＋ ● ◆ › × ≠ ✚ ▦ ☰ ✎).
// - Les SVG attendus sont présents : toast, frise, 8 KPI admin, chevrons
//   `.fleche` / `.role-chevron`.
//   (0.9.4 correctif final : le SVG « plus » du bouton central admin n'existe
//   plus — le bouton est supprimé, vérification § 7.1.)
//
// EXCLUSIONS DOCUMENTÉES (usages légitimes du texte, gardés par l'audit) :
// - `×` multiplications : « 3 × Riz », « × 2 » — vérifié séparément : chaque
//   `×` rendu doit faire partie d'une quantité (`\d+ ×` ou `× \d+`).
// - `→` dans des phrases : « Semaine X → Y », « boutique → moyen masqué »,
//   « prix A → B » — vérifié séparément : chaque `→` rendu doit avoir du
//   texte non vide des deux côtés (dans une phrase, jamais seul en icône).
// - `•` masquage (« •••• 1234 », « +223 ••• •• 13 ») et `·` séparateurs,
//   `−` montants (« −500 F »), `« » — … ’` : hors du jeu de glyphes
//   scanné, ce ne sont pas des icônes.
// - `≠` n'apparaît que dans des commentaires du code (jamais rendu) : il
//   reste dans le jeu interdit du balayage du DOM rendu.
// - Les `title` HTML et `aria-label` ne font pas partie de `textContent` :
//   le balayage porte sur le texte rendu à l'écran, pas sur les attributs.
// Pour cette raison le balayage n'est jamais un simple « tout le DOM » :
// (1) les éléments porteurs d'icônes (`.fleche`, `.role-chevron`,
// `.toast-icone`, `.frise-point`, `.admin-kpi-icone`,
// `.point-statut`, `.icone-texte`, `.champ-effacer`, `.pastille`) sont
// scannés sélecteur par sélecteur avec le jeu complet (y compris `×` et
// `≠`, qui n'ont rien à y faire) ; (2) le texte rendu de l'écran entier est
// scanné avec le jeu interdit hors `×` / `→`, ces deux-là étant contrôlés
// par leurs règles de quantité / phrase ci-dessus.
// ---------------------------------------------------------------------------

import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { act, cleanup, render, screen, fireEvent, within } from '@testing-library/react';
import type { ReactElement } from 'react';
import App from '../src/App';
import { useMagasin } from '../src/lib/store';
import { CatalogueBoutiquier } from '../src/screens/Boutiquier';
import type { NavigationBoutiquier } from '../src/screens/Boutiquier';
import { MoyensPaiementBoutiquier } from '../src/screens/BoutiquierPaiements';
import { ChoixPaiement } from '../src/screens/Paiement';
import { EcranConnexionBoutique } from '../src/screens/Connexion';
import { SuiviCommande } from '../src/components/parcours';

const CLE_MAGASIN = 'koroboro-boutiki-v1';
const CLE_GUIDE = 'koroboro-boutiki-guide-vu-v1';

/** Glyphes qui faisaient office d'icône avant la passe 0.9.4 — interdits dans
 *  le texte rendu (hors `×` et `→`, contrôlés séparément, voir en-tête). */
const GLYPHES_INTERDITS = /[✓⌂⚠↗↘↑↓←＋●◆›✚▦☰✎≠]/;
/** Emoji (plage générique) — aucun emoji n'est attendu dans l'UI. */
const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
/** Sélecteurs des éléments qui portent une icône (SVG ou point CSS). */
const SELECTEURS_ICONES =
  '.fleche, .role-chevron, .toast-icone, .frise-point, .admin-kpi-icone, ' +
  '.point-statut, .icone-texte, .champ-effacer, .pastille, .badge-photo';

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

const navFictive: NavigationBoutiquier = { aller: vi.fn(), allerOnglet: vi.fn() };

/**
 * Balayage « aucune icône-glyphe » sur un périmètre rendu.
 * 1. Chaque élément porteur d'icône : aucun glyphe du jeu complet (y compris
 *    `×` et `≠` — une icône SVG ou un point CSS ne contient pas de texte).
 * 2. Texte rendu entier : aucun glyphe interdit hors `×` / `→`, aucun emoji.
 * 3. `×` : uniquement des quantités (`\d+ ×` ou `× \d+`).
 * 4. `→` : uniquement dans une phrase (texte non vide des deux côtés).
 */
function assertSansGlyphesIcones(racine: Element | Document) {
  const porteurs = racine.querySelectorAll
    ? Array.from(racine.querySelectorAll(SELECTEURS_ICONES))
    : [];
  for (const el of porteurs) {
    expect(el.textContent).not.toMatch(GLYPHES_INTERDITS);
    expect(el.textContent).not.toMatch(/×/);
    expect(el.textContent).not.toMatch(EMOJI);
  }
  const texte =
    racine instanceof Document ? racine.body.textContent ?? '' : racine.textContent ?? '';
  expect(texte).not.toMatch(GLYPHES_INTERDITS);
  expect(texte).not.toMatch(EMOJI);
  const totalCroix = (texte.match(/×/g) || []).length;
  const croixQuantite = (texte.match(/\d+\s*×|×\s*\d+/g) || []).length;
  expect(croixQuantite).toBe(totalCroix);
  const totalFleche = (texte.match(/→/g) || []).length;
  const flechesEnPhrase = (texte.match(/\S\s*→\s*\S/g) || []).length;
  expect(flechesEnPhrase).toBe(totalFleche);
}

/** Chaque élément du sélecteur porte un SVG (et rien d'autre comme icône). */
function assertSvgPresents(selecteur: string, minimum = 1) {
  const elements = Array.from(document.querySelectorAll(selecteur));
  expect(elements.length).toBeGreaterThanOrEqual(minimum);
  for (const el of elements) {
    expect(el.querySelector('svg')).toBeTruthy();
  }
  return elements;
}

function navBasse() {
  return screen.getByRole('navigation', { name: 'Navigation principale' });
}

/** Ligne du tiroir hamburger (0.9.5) : ouvre le tiroir puis désigne la ligne. */
function itemTiroir(label: string) {
  fireEvent.click(screen.getByRole('button', { name: 'Ouvrir le menu' }));
  return screen.getByRole('button', { name: `Section ${label}` });
}

describe('icônes 0.9.4 : accueils par rôle, aucun glyphe-icône', () => {
  test.each(['boutiquier', 'admin', 'livreur', 'animateur'] as const)(
    'accueil %s : texte rendu sans glyphe-icône ni emoji',
    (role) => {
      connecterRole(role);
      render(<App />);
      assertSansGlyphesIcones(document);
    },
  );

  test('boutiquier : chevrons SVG des liens de l’accueil (0.9.7 §1, pas de glyphe ›)', () => {
    connecterRole('boutiquier');
    render(<App />);
    // Les cartes du matin sont supprimées en 0.9.7 ; les liens « Voir le
    // détail » (commande active) et « Ajouter à la prochaine commande »
    // (tiroir-caisse) portent un chevron SVG, pas le glyphe ›.
    for (const label of ['Voir le détail', 'Ajouter à la prochaine commande']) {
      const lien = screen.getByText(new RegExp(label)).closest('button, a')!;
      expect(lien.querySelector('svg')).toBeTruthy();
      expect(lien.textContent).not.toMatch(/›/);
    }
    assertSansGlyphesIcones(document);
  });

  test('admin : les 6 KPI portent chacun une icône SVG distincte (0.9.7 §5)', () => {
    connecterRole('admin');
    render(<App />);
    const icones = assertSvgPresents('.admin-kpi-icone', 6);
    expect(icones).toHaveLength(6);
    // 6 icônes différentes : le 1er chemin de chaque SVG diffère.
    const chemins = new Set(
      icones.map((el) => el.querySelector('svg path')?.getAttribute('d')),
    );
    expect(chemins.size).toBe(6);
    for (const el of icones) {
      expect(el.textContent).not.toMatch(/[⌂⚠↗≠✚▦☰✎]/);
    }
  });

  test('admin : le bouton central « + » est supprimé de la barre basse (0.9.4 correctif final, § 7.1)', () => {
    connecterRole('admin');
    render(<App />);
    expect(within(navBasse()).queryByRole('button', { name: 'Ajouter un produit' })).toBeNull();
    expect(document.querySelector('.action-centrale')).toBeNull();
    // Les 5 onglets gardent chacun leur icône SVG (0.9.7 §13).
    expect(within(navBasse()).getAllByRole('button')).toHaveLength(5);
  });

  test('connexion : point de statut CSS, pas le glyphe ●', () => {
    connecterRole('boutiquier');
    render(<App />);
    const points = Array.from(document.querySelectorAll('.point-statut'));
    expect(points.length).toBeGreaterThanOrEqual(1);
    for (const p of points) {
      expect(p.textContent).toBe('');
    }
    assertSansGlyphesIcones(document);
  });
});

describe('icônes 0.9.4 : écran de connexion (entrée + code)', () => {
  test('entrée : 4 cartes de rôle, chevrons SVG `.role-chevron`', () => {
    render(<App />);
    const chevrons = assertSvgPresents('.role-chevron', 4);
    expect(chevrons).toHaveLength(4);
    for (const c of chevrons) {
      expect(c.querySelector('svg')?.getAttribute('width')).toBe('26');
    }
    assertSansGlyphesIcones(document);
  });

  test('connexion boutique : bouton « Effacer la saisie » = SVG croix, pas ×', () => {
    rendreEcran((m) => <EcranConnexionBoutique magasin={m} onRetour={vi.fn()} />);
    fireEvent.change(screen.getByLabelText(/Numéro de téléphone/), {
      target: { value: '00000001' },
    });
    const effacer = screen.getByRole('button', { name: 'Effacer la saisie' });
    expect(effacer.querySelector('svg')).toBeTruthy();
    expect(effacer.textContent).not.toMatch(/×/);
    assertSansGlyphesIcones(document);
  });
});

describe('icônes 0.9.4 : catalogue, panier et toast', () => {
  test('catalogue : ajout au panier → toast avec icône SVG coche', () => {
    rendreEcran((m) => <CatalogueBoutiquier magasin={m} nav={navFictive} />);
    fireEvent.click(screen.getByRole('button', { name: 'Augmenter Riz Gambiaka 50 kg' }));
    const toast = screen.getByRole('status');
    expect(toast.textContent).toMatch(/Riz Gambiaka 50 kg ajouté au panier/);
    expect(toast.textContent).not.toMatch(/✓/);
    const icone = toast.querySelector('.toast-icone svg');
    expect(icone).toBeTruthy();
    expect(icone?.getAttribute('width')).toBe('18');
    assertSansGlyphesIcones(document);
  });

  test('panier : « Voir mon panier » avec flèche SVG, détail sans glyphe', () => {
    rendreEcran((m) => <CatalogueBoutiquier magasin={m} nav={navFictive} />);
    fireEvent.click(screen.getByRole('button', { name: 'Augmenter Riz Gambiaka 50 kg' }));
    // Le panier est ouvert par défaut (`panierOuvert = true`) : on le replie
    // pour faire apparaître le libellé « Voir mon panier » + sa flèche SVG.
    fireEvent.click(screen.getByRole('button', { name: 'Masquer mon panier' }));
    const voir = screen.getByRole('button', { name: /Voir mon panier/ });
    expect(voir.querySelector('svg')).toBeTruthy();
    expect(voir.textContent).not.toMatch(/→/);
    fireEvent.click(voir);
    expect(screen.getByText(/Détail du panier/)).toBeTruthy();
    // Paiement : le moyen par défaut (espèces) est marqué « Choisi » avec
    // une coche SVG (audit #11), pas « · ✓ Choisi ».
    const choisi = screen.getByText('Choisi');
    const porteuse = choisi.closest('.icone-texte')!;
    expect(porteuse.querySelector('svg')).toBeTruthy();
    expect(porteuse.textContent).not.toMatch(/✓/);
    assertSansGlyphesIcones(document);
  });

  test('accueil boutiquier : losange SVG « Nouveau », pas le glyphe ◆', () => {
    connecterRole('boutiquier');
    render(<App />);
    const nouveau = screen.getByText(/Nouveau — pas encore en stock/);
    const porteuse = nouveau.closest('.icone-texte')!;
    expect(porteuse.querySelector('svg')).toBeTruthy();
    expect(porteuse.textContent).not.toMatch(/◆/);
    assertSansGlyphesIcones(document);
  });
});

describe('icônes 0.9.4 : paiements', () => {
  test('moyens de paiement (via l’app) : aucun glyphe-icône', () => {
    connecterRole('boutiquier');
    render(<App />);
    fireEvent.click(itemTiroir('Moyens de paiement'));
    expect(screen.getByText('Mes moyens de paiement')).toBeTruthy();
    assertSansGlyphesIcones(document);
  });

  test('choix du paiement : méthode sélectionnée = pastille SVG « Sélectionnée »', () => {
    rendreEcran((m) => (
      <ChoixPaiement magasin={m} commandeId="KB-2026-0150" montant={22500} moyenInitial="ESPECES" />
    ));
    act(() => {
      magasinCourant!.mettreAJour({ role: 'boutiquier' });
    });
    const pastille = screen.getByText('Sélectionnée').closest('.pastille')!;
    expect(pastille.querySelector('svg')).toBeTruthy();
    expect(pastille.textContent).not.toMatch(/✓/);
    assertSansGlyphesIcones(document);
  });
});

describe('icônes 0.9.4 : frise de suivi', () => {
  test('frise 4 étapes (0.9.7 §1.1/Q9) : chaque étape faite porte une coche SVG', () => {
    rendreEcran((m) => {
      const commande = m.etat.commandes.find((c) => c.statut === 'livree')
        ?? m.etat.commandes[0];
      return <SuiviCommande commande={commande} />;
    });
    const frise = screen.getByRole('list', { name: 'Suivi de la commande' });
    expect(frise.classList.contains('frise-4')).toBe(true);
    const points = Array.from(frise.querySelectorAll('.frise-point'));
    expect(points).toHaveLength(4);
    const coches = points.filter((p) => p.querySelector('svg'));
    expect(coches.length).toBeGreaterThanOrEqual(1);
    for (const p of points) {
      expect(p.textContent).not.toMatch(/✓/);
    }
    assertSansGlyphesIcones(document);
  });

  test('frise sur les cartes commandes boutiquier (via l’app), sans glyphe', () => {
    connecterRole('boutiquier');
    render(<App />);
    fireEvent.click(within(navBasse()).getByRole('button', { name: 'Commandes' }));
    const frises = document.querySelectorAll('.frise[aria-label="Suivi de la commande"]');
    expect(frises.length).toBeGreaterThanOrEqual(1);
    for (const f of frises) {
      for (const p of Array.from(f.querySelectorAll('.frise-point'))) {
        expect(p.textContent).not.toMatch(/✓/);
        if (p.closest('li')?.classList.contains('faite')) {
          expect(p.querySelector('svg')).toBeTruthy();
        }
      }
    }
    assertSansGlyphesIcones(document);
  });
});

describe('icônes 0.9.4 : écran moyens de paiement (composant direct)', () => {
  test('MoyensPaiementBoutiquier : aucun glyphe-icône, points de statut CSS', () => {
    rendreEcran((m) => <MoyensPaiementBoutiquier magasin={m} nav={navFictive} />);
    assertSansGlyphesIcones(document);
  });
});
