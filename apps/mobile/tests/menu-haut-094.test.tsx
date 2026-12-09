// @vitest-environment jsdom
// ---------------------------------------------------------------------------
// Tests du menu haut 0.9.4 (DESIGN-AUDIT-094 § 2.1–2.4, § 4.4) — TRACK 1
// ---------------------------------------------------------------------------
// - Menu haut par rôle : axes exacts, puce active ambre synchronisée avec
//   l'onglet courant ET avec les vues de détail (PARENT_DETAIL).
// - Ancres livreur / animateur : la puce est active sur l'onglet parent.
// - Barre basse : icônes SVG (plus de glyphes texte), libellés dans
//   <span class="libelle">, bouton central « + » admin SUPPRIMÉ (0.9.4
//   correctif final, vérification § 7.1).
// - Les puces portent aria-label="Section …" : getByRole('button',
//   { name: 'Commandes' }) désigne toujours l'onglet de la barre basse.
// - Pas de menu haut sur l'écran d'entrée (connexion).
// ---------------------------------------------------------------------------

import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { cleanup, render, screen, fireEvent, within } from '@testing-library/react';
import App from '../src/App';

const CLE_MAGASIN = 'koroboro-boutiki-v1';
const CLE_GUIDE = 'koroboro-boutiki-guide-vu-v1';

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

/** Le menu haut et sa liste de puces (par aria-label de section). */
function menuHaut() {
  const nav = screen.getByRole('navigation', { name: 'Menu des sections' });
  return { nav, puces: within(nav).getAllByRole('button') };
}

function puce(label: string) {
  return screen.getByRole('button', { name: `Section ${label}` });
}

function puceActive(label: string) {
  return puce(label).classList.contains('actif');
}

function ongletBasActif(label: string) {
  const nav = screen.getByRole('navigation', { name: 'Navigation principale' });
  return within(nav).getByRole('button', { name: label }).classList.contains('actif');
}

describe('menu haut 0.9.4 : axes par rôle', () => {
  test.each([
    ['boutiquier', ['Accueil', 'Catalogue', 'Cahier', 'Commandes', 'Ma boutique', 'Inventaire', 'Mon stock', 'Notifications', 'Moyens de paiement']],
    ['admin', ['Tableau de bord', 'Commandes', 'Produits', 'Tournées', 'Boutiques', 'Finances', 'Fournisseurs', 'Promotions', 'Paiements', 'Comptes', 'Menu']],
    ['livreur', ['Tournée', 'Carte de ma tournée', 'Commandes reçues', 'Caisse', 'Historique', 'File']],
    ['animateur', ['Visites', 'Quartier', 'Diagnostics', 'Aide à la commande', 'File']],
  ] as const)('axes exacts du menu haut (%s)', (role, axes) => {
    connecterRole(role);
    render(<App />);
    const { puces } = menuHaut();
    expect(puces.map((p) => p.textContent)).toEqual(axes);
  });

  test('boutiquier : la puce active suit l’onglet, barre basse inchangée (5 boutons)', () => {
    connecterRole('boutiquier');
    render(<App />);
    expect(puceActive('Accueil')).toBe(true);
    expect(ongletBasActif('Accueil')).toBe(true);
    fireEvent.click(puce('Catalogue'));
    expect(puceActive('Catalogue')).toBe(true);
    expect(puceActive('Accueil')).toBe(false);
    expect(ongletBasActif('Catalogue')).toBe(true);
    const navBasse = screen.getByRole('navigation', { name: 'Navigation principale' });
    expect(within(navBasse).getAllByRole('button')).toHaveLength(5);
  });

  test('admin : les axes cachés (Finances, Comptes…) sont atteignables depuis le menu haut', () => {
    connecterRole('admin');
    render(<App />);
    expect(puceActive('Tableau de bord')).toBe(true);
    fireEvent.click(puce('Finances'));
    expect(puceActive('Finances')).toBe(true);
    // Sous-écran admin : c'est l'onglet « Menu » qui est mis en avant en bas.
    expect(ongletBasActif('Menu')).toBe(true);
    fireEvent.click(puce('Produits'));
    expect(puceActive('Produits')).toBe(true);
    expect(ongletBasActif('Produits')).toBe(true);
  });
});

describe('menu haut 0.9.4 : vues de détail et ancres (PARENT_DETAIL)', () => {
  test('boutiquier : « Alertes » ouvre l’inventaire, parent Catalogue actif en haut et en bas', () => {
    connecterRole('boutiquier');
    render(<App />);
    // Le nom accessible inclut le badge du nombre d'urgences (« 2 Alertes »).
    fireEvent.click(screen.getByRole('button', { name: /Alertes/ }));
    expect(screen.getByRole('heading', { name: 'Mon inventaire' })).toBeTruthy();
    expect(puceActive('Catalogue')).toBe(true);
    expect(ongletBasActif('Catalogue')).toBe(true);
  });

  test('boutiquier : la puce « Inventaire » ouvre l’inventaire, parent Catalogue actif', () => {
    connecterRole('boutiquier');
    render(<App />);
    fireEvent.click(puce('Inventaire'));
    expect(screen.getByRole('heading', { name: 'Mon inventaire' })).toBeTruthy();
    expect(puceActive('Catalogue')).toBe(true);
  });

  test('livreur : les ancres sont actives sur l’onglet parent Tournée', () => {
    connecterRole('livreur');
    render(<App />);
    expect(puceActive('Tournée')).toBe(true);
    fireEvent.click(puce('Carte de ma tournée'));
    expect(puceActive('Carte de ma tournée')).toBe(true);
    expect(ongletBasActif('Tournée')).toBe(true);
    fireEvent.click(puce('Commandes reçues'));
    expect(puceActive('Commandes reçues')).toBe(true);
    expect(ongletBasActif('Tournée')).toBe(true);
    fireEvent.click(puce('Caisse'));
    expect(puceActive('Caisse')).toBe(true);
    expect(ongletBasActif('Caisse')).toBe(true);
  });

  test('animateur : les ancres sont actives sur l’onglet parent Quartier', () => {
    connecterRole('animateur');
    render(<App />);
    expect(puceActive('Visites')).toBe(true);
    fireEvent.click(puce('Diagnostics'));
    expect(puceActive('Diagnostics')).toBe(true);
    expect(ongletBasActif('Quartier')).toBe(true);
    fireEvent.click(puce('Aide à la commande'));
    expect(puceActive('Aide à la commande')).toBe(true);
    expect(ongletBasActif('Quartier')).toBe(true);
  });
});

describe('barre basse 0.9.4 : icônes SVG et libellés', () => {
  test.each(['boutiquier', 'admin', 'livreur', 'animateur'] as const)(
    'icônes SVG dans chaque onglet, aucun glyphe texte (%s)',
    (role) => {
      connecterRole(role);
      render(<App />);
      const nav = screen.getByRole('navigation', { name: 'Navigation principale' });
      const boutons = within(nav).getAllByRole('button');
      expect(boutons.length).toBeGreaterThan(0);
      for (const bouton of boutons) {
        // Chaque onglet porte une icône SVG.
        expect(bouton.querySelector('svg')).toBeTruthy();
        expect(bouton.querySelector('.libelle')).toBeTruthy();
        expect(bouton.textContent).not.toMatch(/[⌂▦✎☰⚑₣➤⋮↻]/);
      }
    },
  );

  test('admin : le bouton central « + » est supprimé et le libellé « Commandes » reste compact', () => {
    connecterRole('admin');
    render(<App />);
    const nav = screen.getByRole('navigation', { name: 'Navigation principale' });
    expect(within(nav).queryByRole('button', { name: 'Ajouter un produit' })).toBeNull();
    expect(within(nav).getAllByRole('button')).toHaveLength(6);
    const commandes = within(nav).getByRole('button', { name: 'Commandes' });
    expect(commandes.classList.contains('libelle-compact')).toBe(true);
    expect(commandes.querySelector('.libelle')?.textContent).toBe('Commandes');
  });

  test('les puces du menu haut ne cassent pas getByRole("Commandes") de la barre basse', () => {
    connecterRole('boutiquier');
    render(<App />);
    const commandes = screen.getByRole('button', { name: 'Commandes' });
    expect(commandes.closest('nav')?.getAttribute('aria-label')).toBe('Navigation principale');
  });
});

describe('menu haut 0.9.4 : écrans d’entrée', () => {
  test('pas de menu haut sur l’écran d’entrée (connexion)', () => {
    render(<App />);
    expect(screen.queryByRole('navigation', { name: 'Menu des sections' })).toBeNull();
    expect(screen.getByText('Connexion')).toBeTruthy();
  });
});
