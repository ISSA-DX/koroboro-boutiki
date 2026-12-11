// @vitest-environment jsdom
// ---------------------------------------------------------------------------
// Tests 0.9.4 — piste Livreur + Animateur + Entrée
// ---------------------------------------------------------------------------
// 1. Fuite de données D42 corrigée : « Mes signalements » de
//    l'historique livreur est filtré par livreur — un livreur ne voit
//    plus les signalements des autres livreurs (AUDIT-C §1.2, L~1340).
// 2. Guide animateur (AUDIT-C §8.2) : 3 étapes, navigables.
// 3. Version 0.9.4 affichée sur l'écran de connexion.
// ---------------------------------------------------------------------------

import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { useMagasin } from '../src/lib/store';
import type { SignalementLivreur } from '../src/data/seed';
import { HistoriqueLivreur } from '../src/screens/Livreur';
import { GuideRole } from '../src/screens/Guide';
import { EcranEntree } from '../src/screens/Connexion';

const CLE_MAGASIN = 'koroboro-boutiki-v1';

/** Harness : expose le magasin vivant (même patron que fonctionnel.test.tsx). */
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

beforeEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
  localStorage.setItem('koroboro-boutiki-presentation-vue-v1', '1');
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('0.9.4 — signalements livreur filtrés par livreur (D42)', () => {
  const signalements: SignalementLivreur[] = [
    {
      id: 'S-moussa',
      commandeId: 'KB-2026-0147',
      boutiqueNom: 'Boutique Exemple #104',
      motif: 'Boutique fermée',
      note: 'Le gérant revient à 15h',
      creeLe: '12 déc. 2026',
      livreur: 'Moussa Traoré',
    },
    {
      id: 'S-ibrahim',
      commandeId: 'KB-2026-0151',
      boutiqueNom: 'Boutique Exemple #105',
      motif: 'Retard',
      note: 'Embouteillage à Sébénikoro',
      creeLe: '12 déc. 2026',
      livreur: 'Ibrahim Diallo',
    },
    {
      id: 'S-ancien',
      commandeId: 'KB-2026-0148',
      boutiqueNom: 'Boutique Exemple #105',
      motif: 'Client absent',
      note: '',
      creeLe: '05 déc. 2026',
      // Sans livreur (ancienne donnée) : reste visible par tous.
    },
  ];

  test('Moussa voit ses signalements et les anciens, pas ceux d’Ibrahim', () => {
    localStorage.setItem(
      CLE_MAGASIN,
      JSON.stringify({ role: 'livreur', telephone: '00000003', nomConnecte: 'Moussa Traoré', signalements }),
    );
    rendreEcran((m) => <HistoriqueLivreur magasin={m} />);
    expect(screen.getByText('Mes signalements — Moussa Traoré')).toBeTruthy();
    expect(screen.getByText('Le gérant revient à 15h')).toBeTruthy();
    expect(screen.getByText('Boutique Exemple #105 · Commande KB-2026-0148')).toBeTruthy();
    expect(screen.queryByText('Embouteillage à Sébénikoro')).toBeNull();
    expect(screen.queryByText('Boutique Exemple #105 · Commande KB-2026-0151')).toBeNull();
  });

  test('Ibrahim voit ses signalements, pas ceux de Moussa', () => {
    localStorage.setItem(
      CLE_MAGASIN,
      JSON.stringify({ role: 'livreur', telephone: '00000005', nomConnecte: 'Ibrahim Diallo', signalements }),
    );
    rendreEcran((m) => <HistoriqueLivreur magasin={m} />);
    expect(screen.getByText('Mes signalements — Ibrahim Diallo')).toBeTruthy();
    expect(screen.getByText('Embouteillage à Sébénikoro')).toBeTruthy();
    expect(screen.queryByText('Le gérant revient à 15h')).toBeNull();
  });
});

describe('0.9.4 — guide animateur (3 étapes)', () => {
  test('les 3 étapes s’enchaînent : préparer, diagnostiquer, aider à commander', () => {
    const onTerminer = vi.fn();
    rendreEcran(() => <GuideRole role="animateur" onTerminer={onTerminer} />);
    expect(screen.getByText('Votre quartier, vos boutiques')).toBeTruthy();
    fireEvent.click(screen.getByText('Suivant'));
    expect(screen.getByText('Visiter et diagnostiquer')).toBeTruthy();
    fireEvent.click(screen.getByText('Suivant'));
    expect(screen.getByText('Aider sans commander à la place')).toBeTruthy();
    expect(screen.getByText('Passer le guide')).toBeTruthy();
    fireEvent.click(screen.getByText('Commencer'));
    expect(onTerminer).toHaveBeenCalledTimes(1);
  });
});

describe('0.9.7 — version affichée à la connexion', () => {
  test('le pied de connexion affiche « Version 0.9.10 »', () => {
    rendreEcran((m) => <EcranEntree magasin={m} onChoisir={vi.fn()} />);
    expect(screen.getByText(/Version 0\.9\.10/)).toBeTruthy();
  });
});
