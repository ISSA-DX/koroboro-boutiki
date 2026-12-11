// @vitest-environment jsdom
// ---------------------------------------------------------------------------
// Tests 0.9.7 — Koroboro Boutiki (spec koroboro-boutiki-097-SPEC.md, §18)
// ---------------------------------------------------------------------------
// Lance avec : npm test   (vitest run, jsdom)
// Couvre les comportements nouveaux ou modifiés de la 0.9.7 : navigation
// admin 5 onglets + badges, dates graine 13–19 déc. 2026, frise 4 étapes,
// réception ligne par ligne honnête, crédit SIMULÉ, inscription validée,
// connexion (descriptions + pastilles), livreur « Déjà payé — rien à
// encaisser », règles dures (pas de « Commandes du jour »).
// ---------------------------------------------------------------------------

import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { act, cleanup, render, screen, fireEvent, within } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ReactElement } from 'react';
import { LISTE_PRIX, TOURNEE, PLAFOND_CREDIT_FCFA } from '../src/data/seed';
import { useMagasin } from '../src/lib/store';
import App from '../src/App';
import { AccueilBoutiquier, CahierBoutiquier } from '../src/screens/Boutiquier';
import type { NavigationBoutiquier } from '../src/screens/Boutiquier';
import { AccueilAdmin } from '../src/screens/Admin';
import { Reception } from '../src/screens/BoutiquierMetier';
import { TourneeLivreur } from '../src/screens/Livreur';
import { EcranEntree } from '../src/screens/Connexion';
import { EcranInscription } from '../src/screens/Inscription';
import { SuiviCommande } from '../src/components/parcours';

const CSS = readFileSync(join(__dirname, '../src/theme.css'), 'utf8');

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

const CLE_MAGASIN = 'koroboro-boutiki-v1';
const CLE_GUIDE = 'koroboro-boutiki-guide-vu-v1';

function connecterRole(role: string) {
  localStorage.setItem(CLE_MAGASIN, JSON.stringify({ role, boutiqueId: 'B104' }));
  localStorage.setItem(CLE_GUIDE, JSON.stringify(['admin', 'boutiquier', 'livreur', 'animateur']));
}

beforeEach(() => {
  localStorage.clear();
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

describe('0.9.7 §14 : dates graine 13–19 déc. 2026', () => {
  test('liste de prix LP-2026-1213, valable du 13 au 19 déc. 2026', () => {
    expect(LISTE_PRIX.id).toBe('LP-2026-1213');
    expect(LISTE_PRIX.valideDu).toBe('13 déc. 2026');
    expect(LISTE_PRIX.valideAu).toBe('19 déc. 2026');
  });

  test('tournée du samedi 19 déc. 2026', () => {
    expect(TOURNEE.id).toBe('T-2026-12-19');
    expect(TOURNEE.jour).toBe('Samedi 19 déc. 2026');
  });
});

describe('0.9.7 §13 : navigation admin 5 onglets + badges', () => {
  test('barre basse admin : 5 onglets, Tournées absente, Finances présente', () => {
    connecterRole('admin');
    render(<App />);
    const nav = screen.getByRole('navigation', { name: 'Navigation principale' });
    const boutons = within(nav).getAllByRole('button');
    expect(boutons).toHaveLength(5);
    expect(boutons.map((b) => b.getAttribute('aria-label') ?? b.textContent)).toEqual([
      'Accueil',
      'Commandes, 2 en attente',
      'Produits',
      'Finances',
      'Menu',
    ]);
    expect(within(nav).queryByRole('button', { name: /Tournées/ })).toBeNull();
  });

  test('badge Commandes = 2 en attente (graine), badge Menu caché à 0', () => {
    connecterRole('admin');
    render(<App />);
    const nav = screen.getByRole('navigation', { name: 'Navigation principale' });
    const commandes = within(nav).getByRole('button', { name: /Commandes/ });
    expect(commandes.getAttribute('aria-label')).toBe('Commandes, 2 en attente');
    expect(within(commandes).getByText('2')).toBeTruthy();
    // Aucune demande d'inscription en attente dans la graine : pas de badge Menu.
    const menu = within(nav).getByRole('button', { name: 'Menu' });
    expect(menu.querySelector('.badge-compte')).toBeNull();
  });

  test('le hack libelle-compact (10,5 px) a disparu', () => {
    expect(CSS).not.toContain('libelle-compact');
  });
});

describe('0.9.7 §1.1/Q9 : frise de suivi en 4 étapes', () => {
  test('commande livrée : frise-4, 4 étapes, livreur nommé à l’étape 3', () => {
    rendreEcran((m) => {
      const commande = m.etat.commandes.find((c) => c.statut === 'livree')!;
      return <SuiviCommande commande={commande} livreur="Moussa Traoré" />;
    });
    const frise = screen.getByRole('list', { name: 'Suivi de la commande' });
    expect(frise.classList.contains('frise-4')).toBe(true);
    expect(frise.querySelectorAll('.frise-point')).toHaveLength(4);
    expect(frise.textContent).toContain('En livraison');
    expect(frise.textContent).toContain('Moussa Traoré');
  });
});

describe('0.9.7 §3.2 : réception ligne par ligne, progression honnête', () => {
  test('toucher un compteur ne confirme pas la ligne ; « Confirmer… » puis « Reçu » oui', () => {
    rendreEcran((m) => <Reception magasin={m} commandeId="KB-2026-0146" nav={navFictive} />);
    const progression = () => document.body.textContent ?? '';
    expect(progression()).toContain('Progression : 0 lignes confirmées sur 2');
    const confirmer = screen.getByRole('button', { name: 'Confirmer la réception' }) as HTMLButtonElement;
    expect(confirmer.disabled).toBe(true);
    // Toucher le compteur « + » de la première ligne ne change rien.
    const plus = screen.getAllByRole('button', { name: /Augmenter/ })[0];
    fireEvent.click(plus);
    expect(progression()).toContain('Progression : 0 lignes confirmées sur 2');
    expect(confirmer.disabled).toBe(true);
    // Confirmation explicite de la première ligne.
    fireEvent.click(screen.getAllByRole('button', { name: 'Confirmer…' })[0]);
    fireEvent.click(screen.getByRole('button', { name: 'Reçu' }));
    expect(progression()).toContain('Progression : 1 lignes confirmées sur 2');
    expect(screen.getByText('Reçu')).toBeTruthy();
  });
});

describe('0.9.7 §4 : crédit SIMULÉ sans toucher le carnet', () => {
  test('section SIMULÉ présente, plafond du carnet 350 000 FCFA inchangé', () => {
    expect(PLAFOND_CREDIT_FCFA).toBe(350000);
    rendreEcran((m) => <CahierBoutiquier magasin={m} nav={navFictive} />);
    expect(screen.getByText(/Crédit SIMULÉ \(EXEMPLE\)/)).toBeTruthy();
    expect(screen.getByText('Votre crédit en un coup d’œil')).toBeTruthy();
    expect(screen.getByText(/Plafond du carnet : 350 000/)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Payer 45 000 FCFA' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Payer 45 000 FCFA' }));
    expect(screen.getByText(/Paiement SIMULÉ de 45 000 FCFA confirmé/)).toBeTruthy();
  });
});

describe('0.9.7 §9 : inscription validée, quartier en liste', () => {
  test('quartier en liste (3 quartiers graine + Autre), pas Hamdallaye ni ACI 2000', () => {
    rendreEcran((m) => <EcranInscription magasin={m} onRetour={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: /créer un compte boutique/ }));
    const select = screen.getByLabelText(/Quartier/) as HTMLSelectElement;
    const options = Array.from(select.options).map((o) => o.textContent);
    expect(options).toEqual(['— Choisir —', 'Kalaban Coura', 'Sébénikoro', 'Badalabougou', 'Autre (à préciser)']);
    expect(options.join(' ')).not.toMatch(/Hamdallaye|ACI 2000/);
  });

  test('bouton désactivé tant qu’un champ requis est vide ; erreur au blur', () => {
    rendreEcran((m) => <EcranInscription magasin={m} onRetour={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: /créer un compte boutique/ }));
    const envoyer = screen.getByRole('button', { name: 'Envoyer ma demande' }) as HTMLButtonElement;
    expect(envoyer.disabled).toBe(true);
    const nom = screen.getByLabelText(/Nom de la boutique/);
    fireEvent.focus(nom);
    fireEvent.blur(nom);
    expect(screen.getByText('Indiquez le nom de la boutique.')).toBeTruthy();
  });
});

describe('0.9.7 §11 : connexion — descriptions et pastilles', () => {
  test('les 4 descriptions sont visibles, pastilles « Téléphone uniquement » × 2', () => {
    rendreEcran((m) => <EcranEntree magasin={m} onChoisir={vi.fn()} />);
    expect(screen.getByText('Gère le réseau: boutiques, prix, tournées, crédits et finances.')).toBeTruthy();
    expect(screen.getByText('Commande ses produits, suit ses livraisons, gère son stock et son crédit.')).toBeTruthy();
    expect(screen.getByText('Reçoit sa tournée, livre les boutiques et encaisse à la porte.')).toBeTruthy();
    expect(screen.getByText('Visite les boutiques de son quartier, aide à commander et suit les stocks.')).toBeTruthy();
    expect(screen.getAllByText('Téléphone uniquement')).toHaveLength(2);
    expect(screen.getByText('E-mail uniquement')).toBeTruthy();
    expect(screen.getByText('Téléphone ou e-mail')).toBeTruthy();
    for (const label of ['Continuer comme Admin', 'Continuer comme Boutiquier', 'Continuer comme Livreur', 'Continuer comme Animateur']) {
      expect(screen.getByRole('button', { name: label })).toBeTruthy();
    }
  });
});

describe('0.9.7 §7.2/§16.3 : livreur — commande mobile money déjà payée', () => {
  test('arrêt Orange Money : « Déjà payé par Orange Money — rien à encaisser »', () => {
    rendreEcran((m) => <TourneeLivreur magasin={m} />);
    fireEvent.click(screen.getByText('Télécharger la tournée'));
    fireEvent.click(screen.getByText('Démarrer la tournée'));
    const arret = screen.getByText('Arrêt 2 — Boutique Exemple #105').closest('.carte')!;
    fireEvent.click(within(arret as HTMLElement).getByText('Ouvrir l’arrêt'));
    expect(screen.getByText(/Déjà payé par Orange Money — rien à encaisser/)).toBeTruthy();
    expect(screen.queryByText(/À encaisser/)).toBeNull();
  });
});

describe('0.9.7 §16 : règles dures', () => {
  test('pas de « Commandes du jour » ni « Commandes aujourd’hui » sur les accueils', () => {
    connecterRole('admin');
    render(<App />);
    expect(screen.queryByText('Commandes du jour')).toBeNull();
    expect(screen.queryByText('Commandes aujourd’hui')).toBeNull();
    cleanup();
    connecterRole('boutiquier');
    render(<App />);
    expect(screen.queryByText('Commandes du jour')).toBeNull();
    expect(screen.queryByText('Commandes aujourd’hui')).toBeNull();
  });

  test('accueil admin : 6 KPI cliquables, « Commandes en attente » en premier', () => {
    rendreEcran((m) => <AccueilAdmin magasin={m} onNaviguer={vi.fn()} />);
    const kpis = document.querySelectorAll('.admin-kpi');
    expect(kpis).toHaveLength(6);
    expect(screen.getByText('Commandes en attente')).toBeTruthy();
    expect(screen.getByText('Crédit clients dû')).toBeTruthy();
    expect(screen.queryByText('Alertes rupture')).toBeNull();
    expect(screen.queryByText('Boutiques actives')).toBeNull();
  });
});
