// @vitest-environment jsdom
// ---------------------------------------------------------------------------
// Tests du menu hamburger 0.9.6 (maquettes approuvées 2026-12-09) —
// remplace menu-haut-094.test.tsx : la barre de puces est supprimée, la
// navigation vit dans le tiroir latéral droit (300 px) ouvert par le
// bouton hamburger de l'en-tête.
// ---------------------------------------------------------------------------
// - Hamburger présent et barre de puces absente sur les 4 rôles.
// - Tiroir : ouverture (hamburger), fermeture (×, voile, tap sur un axe),
//   contenu exact par rôle (mêmes libellés, même ordre que MENU_TIROIR),
//   ligne active ambre synchronisée avec l'onglet courant ET avec les
//   vues de détail (PARENT_DETAIL), badge Notifications (2, réel).
// - Ancres livreur / animateur : la ligne est active sur l'onglet parent.
// - Barre basse inchangée ; déconnexion : un seul bouton rouge, hors du
//   tiroir ; pas de hamburger sur l'écran d'entrée (connexion).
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

/** Le bouton hamburger de l'en-tête. */
function boutonHamburger() {
  return screen.getByRole('button', { name: 'Ouvrir le menu' });
}

function ouvrirTiroir() {
  fireEvent.click(boutonHamburger());
  return screen.getByRole('complementary', { name: 'Menu de navigation' });
}

function tiroirOuvert() {
  return screen.queryByRole('complementary', { name: 'Menu de navigation' });
}

function itemTiroir(label: string) {
  return screen.getByRole('button', { name: `Section ${label}` });
}

function itemActif(label: string) {
  return itemTiroir(label).classList.contains('actif');
}

function ongletBasActif(label: string) {
  const nav = screen.getByRole('navigation', { name: 'Navigation principale' });
  // 0.9.7 §13 : les onglets badgés portent « {label}, {n} en attente » en nom accessible.
  return within(nav).getByRole('button', { name: new RegExp(label) }).classList.contains('actif');
}

describe('menu hamburger 0.9.6 : hamburger présent, puces absentes', () => {
  test.each(['boutiquier', 'admin', 'livreur', 'animateur'] as const)(
    'hamburger dans l’en-tête, aucune barre de puces (%s)',
    (role) => {
      connecterRole(role);
      render(<App />);
      expect(boutonHamburger()).toBeTruthy();
      expect(boutonHamburger().querySelector('svg')).toBeTruthy();
      expect(screen.queryByRole('navigation', { name: 'Menu des sections' })).toBeNull();
      expect(document.querySelector('.menu-haut')).toBeNull();
      expect(document.querySelector('.chip-menu')).toBeNull();
      expect(tiroirOuvert()).toBeNull();
    },
  );

  test('pas de hamburger sur l’écran d’entrée (connexion)', () => {
    render(<App />);
    expect(screen.queryByRole('button', { name: 'Ouvrir le menu' })).toBeNull();
    expect(tiroirOuvert()).toBeNull();
    expect(screen.getByText('Connexion')).toBeTruthy();
  });
});

describe('menu hamburger 0.9.6 : axes par rôle', () => {
  test.each([
    ['boutiquier', ['Accueil', 'Catalogue', 'Cahier', 'Commandes', 'Ma boutique', 'Inventaire', 'Mon stock', 'Notifications', 'Moyens de paiement', 'Mes paiements', 'Proposer un produit', 'Rechercher par photo']],
    // 0.9.7 §6 : Finances est dans la barre basse, pas dans le tiroir.
    ['admin', ['Tableau de bord', 'Commandes', 'Produits', 'Tournées', 'Boutiques', 'Fournisseurs', 'Promotions', 'Paiements', 'Opérations', 'Rechercher par photo', 'Comptes', 'Menu']],
    ['livreur', ['Tournée', 'Carte de ma tournée', 'Commandes reçues', 'Caisse', 'Espèces & caisse', 'Historique', 'File']],
    ['animateur', ['Visites', 'Quartier', 'Diagnostics', 'Aide à la commande', 'Alertes argent', 'File']],
  ] as const)('axes exacts du tiroir (%s)', (role, axes) => {
    connecterRole(role);
    render(<App />);
    const tiroir = ouvrirTiroir();
    const lignes = within(tiroir)
      .getAllByRole('button')
      .filter((b) => b.classList.contains('tiroir-item'));
    // Le libellé seul (la ligne Notifications porte aussi le badge « 2 »).
    expect(lignes.map((b) => b.querySelector('.tiroir-libelle')?.textContent)).toEqual(axes);
  });

  test.each([
    ['boutiquier', 'Boutique Exemple #104', 'Kalaban Coura · Boutiquier'],
    // 0.9.7 §6 : en-tête du tiroir admin = Administrateur + compte EXEMPLE.
    ['admin', 'Administrateur', 'admin@koroboro.example · Réseau Bamako'],
    ['livreur', 'Moussa Traoré', 'Tournée du samedi · Kalaban Coura'],
    ['animateur', 'Animateur', 'Quartier Kalaban Coura'],
  ] as const)('identité du tiroir (%s)', (role, titre, sousTitre) => {
    connecterRole(role);
    render(<App />);
    const tiroir = ouvrirTiroir();
    expect(within(tiroir).getByText(titre)).toBeTruthy();
    expect(within(tiroir).getByText(sousTitre)).toBeTruthy();
    expect(within(tiroir).getByText(/Koroboro Boutiki · v0\.9\.10/)).toBeTruthy();
    expect(within(tiroir).getByText(/Démo hors ligne — paiements simulés/)).toBeTruthy();
  });

  test('boutiquier : badge Notifications (2 non lues, réel)', () => {
    connecterRole('boutiquier');
    render(<App />);
    ouvrirTiroir();
    const notifications = itemTiroir('Notifications');
    expect(notifications.querySelector('.pastille-compte')?.textContent).toBe('2');
  });

  test('chaque ligne du tiroir porte une icône SVG, aucun glyphe-icône', () => {
    connecterRole('admin');
    render(<App />);
    const tiroir = ouvrirTiroir();
    const lignes = within(tiroir).getAllByRole('button').filter((b) => b.classList.contains('tiroir-item'));
    expect(lignes).toHaveLength(12)  // 0.9.8 : + Opérations + Rechercher par photo (12 lignes);
    for (const ligne of lignes) {
      expect(ligne.querySelector('svg')).toBeTruthy();
      expect(ligne.textContent).not.toMatch(/[⌂▦✎☰⚑₣➤⋮↻✓◆●%]/);
    }
  });
});

describe('menu hamburger 0.9.6 : ouverture et fermeture', () => {
  test('le × ferme le tiroir', () => {
    connecterRole('boutiquier');
    render(<App />);
    ouvrirTiroir();
    fireEvent.click(screen.getByRole('button', { name: 'Fermer le menu' }));
    expect(tiroirOuvert()).toBeNull();
  });

  test('le voile ferme le tiroir', () => {
    connecterRole('boutiquier');
    render(<App />);
    ouvrirTiroir();
    fireEvent.click(document.querySelector('.voile')!);
    expect(tiroirOuvert()).toBeNull();
  });

  test('taper un axe navigue ET ferme le tiroir', () => {
    connecterRole('boutiquier');
    render(<App />);
    ouvrirTiroir();
    fireEvent.click(itemTiroir('Catalogue'));
    expect(tiroirOuvert()).toBeNull();
    expect(ongletBasActif('Catalogue')).toBe(true);
  });

  test('boutiquier : la ligne active suit l’onglet, barre basse inchangée (5 boutons)', () => {
    connecterRole('boutiquier');
    render(<App />);
    ouvrirTiroir();
    expect(itemActif('Accueil')).toBe(true);
    expect(ongletBasActif('Accueil')).toBe(true);
    fireEvent.click(itemTiroir('Catalogue'));
    ouvrirTiroir();
    expect(itemActif('Catalogue')).toBe(true);
    expect(itemActif('Accueil')).toBe(false);
    expect(ongletBasActif('Catalogue')).toBe(true);
    const navBasse = screen.getByRole('navigation', { name: 'Navigation principale' });
    expect(within(navBasse).getAllByRole('button')).toHaveLength(5);
  });

  test('admin : les axes cachés (Comptes…) sont atteignables depuis le tiroir, Finances est dans la barre (0.9.7 §13)', () => {
    connecterRole('admin');
    render(<App />);
    ouvrirTiroir();
    expect(itemActif('Tableau de bord')).toBe(true);
    // 0.9.7 §6/§13 : Finances a quitté les axes cachés — c'est un onglet
    // de la barre, et le tiroir ne la duplique pas.
    const nav = screen.getByRole('navigation', { name: 'Navigation principale' });
    expect(within(nav).getByRole('button', { name: /Finances/ })).toBeTruthy();
    expect(within(screen.getByRole('complementary', { name: 'Menu de navigation' })).queryByRole('button', { name: 'Section Finances' })).toBeNull();
    fireEvent.click(within(nav).getByRole('button', { name: /Finances/ }));
    expect(ongletBasActif('Finances')).toBe(true);
    // Comptes (demandes d'inscription) reste un axe caché, joignable par le tiroir.
    // (Le tiroir est resté ouvert : la barre basse ne le referme pas.)
    fireEvent.click(itemTiroir('Comptes'));
    ouvrirTiroir();
    expect(itemActif('Comptes')).toBe(true);
    // Sous-écran admin : c'est l'onglet « Menu » qui est mis en avant en bas.
    expect(ongletBasActif('Menu')).toBe(true);
    fireEvent.click(itemTiroir('Produits'));
    ouvrirTiroir();
    expect(itemActif('Produits')).toBe(true);
    expect(ongletBasActif('Produits')).toBe(true);
  });
});

describe('menu hamburger 0.9.6 : vues de détail et ancres (PARENT_DETAIL)', () => {
  test('boutiquier : « Alertes » ouvre l’inventaire, parent Catalogue actif dans le tiroir et en bas', () => {
    connecterRole('boutiquier');
    render(<App />);
    // Le nom accessible inclut le badge du nombre d'urgences (« 2 Alertes »).
    fireEvent.click(screen.getByRole('button', { name: /Alertes/ }));
    expect(screen.getByRole('heading', { name: 'Mon inventaire' })).toBeTruthy();
    ouvrirTiroir();
    expect(itemActif('Catalogue')).toBe(true);
    expect(ongletBasActif('Catalogue')).toBe(true);
  });

  test('boutiquier : la ligne « Inventaire » ouvre l’inventaire, parent Catalogue actif', () => {
    connecterRole('boutiquier');
    render(<App />);
    ouvrirTiroir();
    fireEvent.click(itemTiroir('Inventaire'));
    expect(screen.getByRole('heading', { name: 'Mon inventaire' })).toBeTruthy();
    ouvrirTiroir();
    expect(itemActif('Catalogue')).toBe(true);
  });

  test('livreur : les ancres sont actives sur l’onglet parent Tournée', () => {
    connecterRole('livreur');
    render(<App />);
    ouvrirTiroir();
    expect(itemActif('Tournée')).toBe(true);
    fireEvent.click(itemTiroir('Carte de ma tournée'));
    ouvrirTiroir();
    expect(itemActif('Carte de ma tournée')).toBe(true);
    expect(ongletBasActif('Tournée')).toBe(true);
    fireEvent.click(itemTiroir('Commandes reçues'));
    ouvrirTiroir();
    expect(itemActif('Commandes reçues')).toBe(true);
    expect(ongletBasActif('Tournée')).toBe(true);
    fireEvent.click(itemTiroir('Caisse'));
    ouvrirTiroir();
    expect(itemActif('Caisse')).toBe(true);
    expect(ongletBasActif('Caisse')).toBe(true);
  });

  test('animateur : les ancres sont actives sur l’onglet parent Quartier', () => {
    connecterRole('animateur');
    render(<App />);
    ouvrirTiroir();
    expect(itemActif('Visites')).toBe(true);
    fireEvent.click(itemTiroir('Diagnostics'));
    ouvrirTiroir();
    expect(itemActif('Diagnostics')).toBe(true);
    expect(ongletBasActif('Quartier')).toBe(true);
    fireEvent.click(itemTiroir('Aide à la commande'));
    ouvrirTiroir();
    expect(itemActif('Aide à la commande')).toBe(true);
    expect(ongletBasActif('Quartier')).toBe(true);
  });
});

describe('menu hamburger 0.9.6 : déconnexion et barre basse', () => {
  test('un seul bouton « Se déconnecter », hors du tiroir', () => {
    connecterRole('boutiquier');
    render(<App />);
    ouvrirTiroir();
    expect(screen.getAllByRole('button', { name: 'Se déconnecter' })).toHaveLength(1);
    const tiroir = screen.getByRole('complementary', { name: 'Menu de navigation' });
    expect(within(tiroir).queryByText(/déconnecter/i)).toBeNull();
  });

  test('les lignes du tiroir ne cassent pas getByRole("Commandes") de la barre basse', () => {
    connecterRole('boutiquier');
    render(<App />);
    ouvrirTiroir();
    const commandes = screen.getByRole('button', { name: 'Commandes' });
    expect(commandes.closest('nav')?.getAttribute('aria-label')).toBe('Navigation principale');
  });

  test.each([
    ['boutiquier', 5],
    ['admin', 5],
    ['livreur', 4],
    ['animateur', 3],
  ] as const)('barre basse inchangée (%s : %s boutons)', (role, nombre) => {
    connecterRole(role);
    render(<App />);
    const nav = screen.getByRole('navigation', { name: 'Navigation principale' });
    expect(within(nav).getAllByRole('button')).toHaveLength(nombre);
  });
});
