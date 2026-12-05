// @vitest-environment jsdom
// ---------------------------------------------------------------------------
// Tests fonctionnels de l'application mobile — Koroboro Boutiki (phase finale)
// ---------------------------------------------------------------------------
// Lance avec : npm test   (vitest run, jsdom)
// Couvre l'équivalent des vérifications du prototype corrigé d'Issa
// (243/243) côté app : cycle 7 étapes, réception qui met le stock à jour,
// file hors ligne, paiement respecté (Orange Money jamais « À encaisser »),
// crédit plafonné, confidentialité admin, prix datés — plus les branchements
// de la phase finale : catalogue sur prix publiés/serveur, charges de
// synchro livreur/animateur, unicité des IDs de commande, ChoixPaiement
// branché sur B09 (409 « déjà payée » relu côté serveur).
// Aucun serveur réel n'est requis : fetch est moqué là où l'écran appelle
// l'API ; le reste travaille sur les données EXEMPLE locales.
// ---------------------------------------------------------------------------

import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { act, cleanup, render, screen, fireEvent, within } from '@testing-library/react';
import { renderHook } from '@testing-library/react';
import type { ReactElement } from 'react';
import {
  COMMANDES_GRAINE,
  LISTE_PRIX,
  PLAFOND_CREDIT_FCFA,
  PRODUITS,
  REGLES,
  SEUIL_REACHAT_J90,
  aEncaisserEspeces,
  joursDeStock,
  pastilleStock,
  quantiteSuggeree,
} from '../src/data/seed';
import { prixPublie, useAdmin } from '../src/lib/adminStore';
import { moyenVersServeur, useMagasin } from '../src/lib/store';
import { commandeServeurVersMobile } from '../src/lib/sync';
import { CatalogueBoutiquier, AccueilBoutiquier } from '../src/screens/Boutiquier';
import type { NavigationBoutiquier } from '../src/screens/Boutiquier';
import { TourneeLivreur } from '../src/screens/Livreur';
import { VisitesAnimateur } from '../src/screens/Animateur';
import { ChoixPaiement } from '../src/screens/Paiement';

const CLE_MAGASIN = 'koroboro-boutiki-v1';
const CLE_ADMIN = 'koroboro-boutiki-admin-v1';

beforeEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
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

const navFictive: NavigationBoutiquier = { aller: vi.fn(), allerOnglet: vi.fn() };

// --- Règles métier pures (prototype corrigé) ---------------------------------

describe('règles du prototype corrigé (7 étapes, stock en jours, prix datés)', () => {
  test('paramètres EXEMPLE : couverture 7 j, fenêtre 14 j, seuils 3 j / 1 j, vendredi 18h, samedi, minimum 20 000 FCFA', () => {
    expect(REGLES.couvertureJours).toBe(7);
    expect(REGLES.fenetreConsommationJours).toBe(14);
    expect(REGLES.seuilAmbreJours).toBe(3);
    expect(REGLES.seuilRougeJours).toBe(1);
    expect(REGLES.fermetureCommandeJour).toBe('Vendredi');
    expect(REGLES.fermetureCommandeHeure).toBe('18:00');
    expect(REGLES.jourLivraison).toBe('Samedi');
    expect(REGLES.commandeMinimaleFcfa).toBe(20000);
    expect(LISTE_PRIX.valideDu).toBeTruthy();
    expect(LISTE_PRIX.valideAu).toBeTruthy();
  });

  test('pastille de stock : seuils en jours (ambre ≤ 3 j, rouge ≤ 1 j, rupture = rouge)', () => {
    const riz = PRODUITS.find((p) => p.id === 'P01')!;
    expect(pastilleStock(riz, 0).niveau).toBe('rouge');
    expect(pastilleStock(riz, 0).label).toMatch(/rupture/i);
    // Riz : 14 ventes / 14 j = 1 par jour → 1 en stock = 1 jour = rouge.
    expect(pastilleStock(riz, 1).niveau).toBe('rouge');
    // 3 en stock = 3 jours = ambre ; 7 en stock = 7 jours = ok.
    expect(pastilleStock(riz, 3).niveau).toBe('ambre');
    expect(pastilleStock(riz, 7).niveau).toBe('ok');
    expect(joursDeStock(riz, 7)).toBe(7);
  });

  test('« Tout commander » : quantité suggérée pour retrouver 7 jours de couverture', () => {
    const riz = PRODUITS.find((p) => p.id === 'P01')!;
    expect(quantiteSuggeree(riz, 0)).toBe(7);
    expect(quantiteSuggeree(riz, 7)).toBe(0);
    expect(quantiteSuggeree(riz, 5)).toBe(2);
  });

  test('paiement respecté : seul les espèces sont « à encaisser »', () => {
    expect(aEncaisserEspeces('especes')).toBe(true);
    expect(aEncaisserEspeces('orange_money')).toBe(false);
    expect(aEncaisserEspeces('moov_money')).toBe(false);
    expect(aEncaisserEspeces('wave')).toBe(false);
  });

  test('crédit plafonné à 350 000 FCFA (EXEMPLE) et signal de réachat J+90 = 3', () => {
    expect(PLAFOND_CREDIT_FCFA).toBe(350000);
    expect(SEUIL_REACHAT_J90).toBe(3);
  });

  test('moyens mobile -> codes serveur', () => {
    expect(moyenVersServeur('orange_money')).toBe('ORANGE_MONEY');
    expect(moyenVersServeur('moov_money')).toBe('MOOV_MONEY');
    expect(moyenVersServeur('wave')).toBe('WAVE');
    expect(moyenVersServeur('especes')).toBe('ESPECES');
  });

  test('conversion commande serveur -> mobile (moyen, statut, lignes)', () => {
    const mobile = commandeServeurVersMobile({
      id: 'KB-2026-0150',
      boutiqueId: 'B104',
      boutiqueNom: 'Boutique Exemple #104',
      quartier: 'Kalaban Coura',
      lignes: [{ produitId: 'P01', nom: 'Riz Gambiaka 50 kg', quantite: 1, prix: 22500 }],
      total: 22500,
      paiement: 'ORANGE_MONEY',
      statut: 'PREPAREE',
      creeLe: '2026-12-05T09:00:00Z',
    });
    expect(mobile.paiement).toBe('orange_money');
    expect(mobile.statut).toBe('preparee');
    expect(mobile.total).toBe(22500);
  });
});

// --- Prix publiés (phase finale 1a) -------------------------------------------

describe('catalogue : prix publiés par l’admin, puis prix du serveur', () => {
  test('prixPublie : par défaut le prix graine ; le brouillon ne change rien ; la publication change le prix', () => {
    const { result } = renderHook(() => useAdmin());
    expect(prixPublie('P01', result.current.etat).vente).toBe(22500);
    act(() => {
      result.current.mettreAJour({
        brouillon: { ...result.current.etat.brouillon, P01: { vente: 9999, achat: 9000 } },
      });
    });
    expect(prixPublie('P01', result.current.etat).vente).toBe(22500);
    act(() => {
      result.current.mettreAJour({
        publie: { ...result.current.etat.publie, P01: { vente: 21000, achat: 19000 } },
      });
    });
    expect(prixPublie('P01', result.current.etat).vente).toBe(21000);
  });

  test('le catalogue affiche le prix publié par l’admin (pas le prix graine)', () => {
    localStorage.setItem(
      CLE_ADMIN,
      JSON.stringify({ publie: { P01: { vente: 21000, achat: 19000 } } }),
    );
    rendreEcran((m) => <CatalogueBoutiquier magasin={m} nav={navFictive} />);
    expect(screen.getByText('Riz Gambiaka 50 kg')).toBeTruthy();
    // Prix affiché 21 000 FCFA (publié), pas 22 500 (graine).
    expect(screen.getAllByText(/21\s?000/).length).toBeGreaterThan(0);
    expect(screen.queryByText(/22\s?500/)).toBeNull();
  });

  test('le catalogue affiche le prix tiré du serveur quand il est disponible', () => {
    rendreEcran((m) => <CatalogueBoutiquier magasin={m} nav={navFictive} />);
    act(() => {
      magasinCourant!.mettreAJour({
        donneesServeur: {
          serveurHorodatage: '2026-12-05T10:00:00Z',
          listePrix: { id: 'LP-1', label: 'Liste du 05 au 12 déc. 2026', valideDu: '05 déc. 2026', valideAu: '12 déc. 2026', publieLe: '05 déc. 2026' },
          prix: [
            { id: 'P01', nom: 'Riz Gambiaka 50 kg', categorie: 'Céréales', formatLivraison: 'Sac', formatVente: 'Au kilo', image: null, enStock: true, prixVente: 20000 },
          ],
          commandes: [],
          aEncaisser: {},
          tournees: [],
        },
      });
    });
    expect(screen.getAllByText(/20\s?000/).length).toBeGreaterThan(0);
    expect(screen.getByText(/Liste du 05 au 12 déc\. 2026/)).toBeTruthy();
  });
});

// --- Magasin local : commandes, réception, stock, file --------------------------

describe('magasin local : unicité des commandes, réception, stock, file', () => {
  test('nextOrderSeq démarre à 150 (graine jusqu’à KB-2026-0149) et ne descend jamais sous 150', () => {
    localStorage.setItem(CLE_MAGASIN, JSON.stringify({ nextOrderSeq: 148 }));
    const { result } = renderHook(() => useMagasin());
    expect(result.current.etat.nextOrderSeq).toBe(150);
    expect(Math.max(...COMMANDES_GRAINE.map((c) => Number(c.id.slice(-4))))).toBe(149);
  });

  test('ajouterCommande : KB-2026-0150, compteur 151, panier vidé, charge de synchro complète', () => {
    const { result } = renderHook(() => useMagasin());
    const commande = {
      id: 'KB-2026-0150',
      boutiqueId: 'B104',
      boutiqueNom: 'Boutique Exemple #104',
      quartier: 'Kalaban Coura',
      lignes: [{ produitId: 'P01', nom: 'Riz Gambiaka 50 kg', quantite: 1, prix: 22500 }],
      total: 22500,
      paiement: 'especes' as const,
      statut: 'confirmee' as const,
      grossiste: 'Grossiste Exemple',
      livreur: 'Livreur Exemple',
      creeLe: '05 déc., 10:00',
    };
    let idFinal = '';
    act(() => {
      idFinal = result.current.ajouterCommande(commande);
    });
    expect(idFinal).toBe('KB-2026-0150');
    expect(result.current.etat.nextOrderSeq).toBe(151);
    expect(result.current.etat.commandes[0].id).toBe('KB-2026-0150');
    const action = result.current.etat.file.find((a) => a.type === 'commande');
    expect(action?.charge).toEqual({
      id: 'KB-2026-0150',
      boutiqueId: 'B104',
      lignes: [{ produitId: 'P01', quantite: 1 }],
      paiement: 'ESPECES',
    });
  });

  test('ajouterCommande : un id déjà pris est décalé au lieu d’écraser la commande', () => {
    const { result } = renderHook(() => useMagasin());
    const base = {
      boutiqueId: 'B104',
      boutiqueNom: 'Boutique Exemple #104',
      quartier: 'Kalaban Coura',
      lignes: [{ produitId: 'P01', nom: 'Riz Gambiaka 50 kg', quantite: 1, prix: 22500 }],
      total: 22500,
      paiement: 'especes' as const,
      statut: 'confirmee' as const,
      grossiste: 'Grossiste Exemple',
      livreur: 'Livreur Exemple',
      creeLe: '05 déc., 10:00',
    };
    let id1 = '';
    let id2 = '';
    act(() => {
      id1 = result.current.ajouterCommande({ ...base, id: 'KB-2026-0150' });
    });
    act(() => {
      id2 = result.current.ajouterCommande({ ...base, id: 'KB-2026-0150' });
    });
    expect(id1).toBe('KB-2026-0150');
    expect(id2).toBe('KB-2026-0151');
    expect(result.current.etat.commandes.filter((c) => c.id === 'KB-2026-0150')).toHaveLength(1);
  });

  test('point 1 (panier vidé) : après l’envoi, le panier est vide — aucun article, aucun total', () => {
    const { result } = renderHook(() => useMagasin());
    act(() => {
      result.current.mettreAJour({ panier: { P01: 1, P02: 2 } });
    });
    expect(Object.values(result.current.etat.panier).reduce((s, q) => s + q, 0)).toBe(3);
    act(() => {
      result.current.ajouterCommande({
        id: 'KB-2026-0150',
        boutiqueId: 'B104',
        boutiqueNom: 'Boutique Exemple #104',
        quartier: 'Kalaban Coura',
        lignes: [{ produitId: 'P01', nom: 'Riz Gambiaka 50 kg', quantite: 1, prix: 22500 }],
        total: 22500,
        paiement: 'especes',
        statut: 'confirmee',
        grossiste: 'Grossiste Exemple',
        livreur: 'Livreur Exemple',
        creeLe: '05 déc., 10:00',
      });
    });
    expect(result.current.etat.panier).toEqual({});
    expect(Object.values(result.current.etat.panier).reduce((s, q) => s + q, 0)).toBe(0);
  });

  test('point 1 (panier vidé, écran) : après l’envoi, le catalogue n’affiche plus la carte « Mon panier »', () => {
    rendreEcran((m) => <CatalogueBoutiquier magasin={m} nav={navFictive} />);
    act(() => {
      magasinCourant!.mettreAJour({ panier: { P01: 1 } });
    });
    expect(screen.getByText(/Mon panier/)).toBeTruthy();
    act(() => {
      magasinCourant!.ajouterCommande({
        id: 'KB-2026-0150',
        boutiqueId: 'B104',
        boutiqueNom: 'Boutique Exemple #104',
        quartier: 'Kalaban Coura',
        lignes: [{ produitId: 'P01', nom: 'Riz Gambiaka 50 kg', quantite: 1, prix: 22500 }],
        total: 22500,
        paiement: 'especes',
        statut: 'confirmee',
        grossiste: 'Grossiste Exemple',
        livreur: 'Livreur Exemple',
        creeLe: '05 déc., 10:00',
      });
    });
    expect(screen.queryByText(/Mon panier/)).toBeNull();
    expect(screen.queryByText(/Envoyer la commande/)).toBeNull();
  });

  test('point 3 (commande en cours) : l’accueil affiche la PLUS RÉCENTE, même si elle est en fin de liste', () => {
    // Cas reproduit : après un tirage serveur, les commandes locales pas
    // encore synchronisées sont après celles du serveur — un simple
    // find() affichait alors la plus ancienne (KB-2026-0147).
    const nouvelle = {
      id: 'KB-2026-0150',
      boutiqueId: 'B104',
      boutiqueNom: 'Boutique Exemple #104',
      quartier: 'Kalaban Coura',
      lignes: [{ produitId: 'P01', nom: 'Riz Gambiaka 50 kg', quantite: 1, prix: 22500 }],
      total: 22500,
      paiement: 'especes' as const,
      statut: 'confirmee' as const,
      grossiste: 'Grossiste Exemple',
      livreur: 'Livreur Exemple',
      creeLe: '05 déc., 10:00',
    };
    rendreEcran((m) => <AccueilBoutiquier magasin={m} nav={navFictive} />);
    act(() => {
      magasinCourant!.mettreAJour({ commandes: [...COMMANDES_GRAINE, nouvelle] });
    });
    const titre = screen.getByText('Commande en cours');
    const carte = titre.closest('.carte')!;
    expect(carte.textContent).toContain('KB-2026-0150');
    expect(carte.textContent).not.toContain('KB-2026-0147');
  });

  test('réception détaillée : seul le conforme entre en stock, écarts journalisés, charge envoyée', () => {
    const { result } = renderHook(() => useMagasin());
    const stockP01Avant = result.current.stockDe('P01');
    const stockP05Avant = result.current.stockDe('P05');
    let erreur: string | undefined;
    act(() => {
      // KB-2026-0146 (livrée) : P01 ×1, P05 ×2. On reçoit P01 conforme,
      // P05 : 1 conforme + 1 abîmé.
      erreur = result.current.appliquerReception('KB-2026-0146', [
        { produitId: 'P01', conforme: 1, abime: 0 },
        { produitId: 'P05', conforme: 1, abime: 1 },
      ]);
    });
    expect(erreur).toBeUndefined();
    expect(result.current.stockDe('P01')).toBe(stockP01Avant + 1);
    expect(result.current.stockDe('P05')).toBe(stockP05Avant + 1);
    const commande = result.current.etat.commandes.find((c) => c.id === 'KB-2026-0146');
    expect(commande?.statut).toBe('receptionnee');
    const ecart = result.current.etat.ecartsReception.find((e) => e.commandeId === 'KB-2026-0146');
    expect(ecart?.abime).toBe(1);
    const action = result.current.etat.file.find((a) => a.type === 'reception');
    expect(action?.charge).toEqual({
      commandeId: 'KB-2026-0146',
      boutiqueId: 'B104',
      lignes: [
        { produitId: 'P01', quantiteRecue: 1 },
        { produitId: 'P05', quantiteRecue: 1 },
      ],
    });
  });

  test('réception : reçu + abîmé au-dessus du commandé -> refus, stock inchangé', () => {
    const { result } = renderHook(() => useMagasin());
    const stockAvant = result.current.stockDe('P01');
    let erreur: string | undefined;
    act(() => {
      erreur = result.current.appliquerReception('KB-2026-0146', [{ produitId: 'P01', conforme: 2, abime: 0 }]);
    });
    expect(erreur).toMatch(/dépasse/);
    expect(result.current.stockDe('P01')).toBe(stockAvant);
  });

  test('mouvement de stock : sortie au-dessus du stock refusée ; entrée enregistrée avec charge', () => {
    const { result } = renderHook(() => useMagasin());
    const stock = result.current.stockDe('P01');
    let erreur: string | undefined;
    act(() => {
      erreur = result.current.enregistrerMouvement('P01', 'sortie', stock + 1, 'vente');
    });
    expect(erreur).toMatch(/impossible/i);
    act(() => {
      erreur = result.current.enregistrerMouvement('P01', 'entree', 5, 'réception');
    });
    expect(erreur).toBeUndefined();
    expect(result.current.stockDe('P01')).toBe(stock + 5);
    const action = result.current.etat.file.find((a) => a.type === 'stock');
    expect(action?.charge).toMatchObject({ produitId: 'P01', type: 'RECEPTION', quantite: 5 });
  });
});

// --- Livreur : charge de livraison (phase finale 1c) ----------------------------

describe('livreur : confirmation de livraison avec charge de synchro', () => {
  test('espèces : montant réellement encaissé + moyen ESPECES dans la charge, commande livrée', async () => {
    rendreEcran((m) => <TourneeLivreur magasin={m} />);
    fireEvent.click(screen.getByText('Télécharger la tournée'));
    fireEvent.click(screen.getByText('Démarrer la tournée'));
    // Arrêt 1 = KB-2026-0147 (espèces, 52 000 FCFA, 1 ligne : 2 × Sucre).
    const arret = screen.getByText('Arrêt 1 — Boutique Exemple #104').closest('.carte')!;
    const caseProduit = within(arret as HTMLElement).getByRole('checkbox');
    fireEvent.click(caseProduit);
    fireEvent.click(within(arret as HTMLElement).getByText('Le boutiquier a reçu'));
    fireEvent.click(within(arret as HTMLElement).getByText('Encaissement confirmé'));
    const action = magasinCourant!.etat.file.find((a) => a.type === 'livraison');
    expect(action?.charge).toEqual({
      commandeId: 'KB-2026-0147',
      moyen: 'ESPECES',
      montantEncaisse: 52000,
    });
    const commande = magasinCourant!.etat.commandes.find((c) => c.id === 'KB-2026-0147');
    expect(commande?.statut).toBe('livree');
    // Le message de confirmation et le bandeau de la livraison affichent
    // tous deux le montant encaissé en espèces.
    expect(screen.getAllByText(/52\s?000.*encaissés en espèces/).length).toBeGreaterThanOrEqual(1);
  });

  test('écart d’encaissement sans motif : la livraison est refusée, rien n’est mis en file', async () => {
    rendreEcran((m) => <TourneeLivreur magasin={m} />);
    fireEvent.click(screen.getByText('Télécharger la tournée'));
    fireEvent.click(screen.getByText('Démarrer la tournée'));
    const arret = screen.getByText('Arrêt 1 — Boutique Exemple #104').closest('.carte')!;
    fireEvent.click(within(arret as HTMLElement).getByRole('checkbox'));
    fireEvent.click(within(arret as HTMLElement).getByText('Le boutiquier a reçu'));
    const champMontant = within(arret as HTMLElement).getByLabelText(/Montant réellement encaissé/);
    fireEvent.change(champMontant, { target: { value: '50000' } });
    fireEvent.click(within(arret as HTMLElement).getByText('Encaissement confirmé'));
    expect(screen.getByText(/choisissez le motif de l’écart/i)).toBeTruthy();
    expect(magasinCourant!.etat.file.find((a) => a.type === 'livraison')).toBeUndefined();
    expect(magasinCourant!.etat.commandes.find((c) => c.id === 'KB-2026-0147')?.statut).not.toBe('livree');
  });

  test('signalement : charge {commandeId, type, message} pour l’admin', async () => {
    rendreEcran((m) => <TourneeLivreur magasin={m} />);
    fireEvent.click(screen.getByText('Télécharger la tournée'));
    fireEvent.click(screen.getByText('Démarrer la tournée'));
    const arret = screen.getByText('Arrêt 1 — Boutique Exemple #104').closest('.carte')!;
    fireEvent.click(within(arret as HTMLElement).getByText('Signaler un problème'));
    const zone = within(arret as HTMLElement).getByPlaceholderText(/Boutique fermée, le gérant revient à 15h/);
    fireEvent.change(zone, { target: { value: 'Boutique fermée, retour à 15h.' } });
    fireEvent.click(within(arret as HTMLElement).getByText('Envoyer le signalement'));
    const action = magasinCourant!.etat.file.find((a) => a.type === 'signalement');
    expect(action?.charge).toEqual({
      commandeId: 'KB-2026-0147',
      type: 'Boutique fermée',
      message: 'Boutique fermée, retour à 15h.',
    });
  });
});

// --- Animateur : charges diagnostic + visite (phase finale 1c) ------------------

describe('animateur : diagnostic et visite avec charges de synchro', () => {
  test('diagnostic V3 : charge {boutiqueId, produitsManquants, note} + visite {visiteId: V3}', async () => {
    rendreEcran((m) => <VisitesAnimateur magasin={m} />);
    const boutons = screen.getAllByText('Commencer la visite');
    // À faire : V1, V3, V4 — le 2e bouton est V3 (Boutique #105).
    fireEvent.click(boutons[1]);
    const carte = screen.getByText('Boutique Exemple #105').closest('.carte')!;
    fireEvent.click(within(carte as HTMLElement).getByRole('checkbox', { name: 'Stock' }));
    const remarque = within(carte as HTMLElement).getByPlaceholderText(/Remarque — Stock/);
    fireEvent.change(remarque, { target: { value: 'Huile en rupture.' } });
    const compteRendu = within(carte as HTMLElement).getByPlaceholderText(/Résumé de la visite/);
    fireEvent.change(compteRendu, { target: { value: 'Visite faite, boutique en ordre.' } });
    fireEvent.click(within(carte as HTMLElement).getByText('Enregistrer le diagnostic'));
    const diag = magasinCourant!.etat.file.find((a) => a.type === 'diagnostic');
    expect(diag?.charge).toMatchObject({
      boutiqueId: 'B105',
      produitsManquants: [{ produitId: 'stock', motif: 'Huile en rupture.' }],
    });
    expect((diag?.charge as { note?: string }).note).toMatch(/Compte rendu : Visite faite/);
    const visite = magasinCourant!.etat.file.find((a) => a.type === 'visite');
    expect(visite?.charge).toEqual({ visiteId: 'V3' });
    expect(magasinCourant!.etat.visitesFaites).toContain('V3');
  });
});

// --- ChoixPaiement branché sur B09 (phase finale 1b) ----------------------------

describe('ChoixPaiement : 409 « déjà payée » relu côté serveur (simulation étiquetée)', () => {
  test('mobile money déjà initié à la création : pas d’erreur, état SIMULATION affiché', async () => {
    const appels: string[] = [];
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string, init?: RequestInit) => {
        appels.push(`${init?.method ?? 'GET'} ${url}`);
        if (String(url).includes('/paiements/initier')) {
          return new Response(JSON.stringify({ erreur: 'Cette commande est déjà payée.' }), { status: 409 });
        }
        if (String(url).includes('/commandes/KB-2026-0150')) {
          return new Response(
            JSON.stringify({
              statutPaiement: 'SIMULATION_PAYE',
              paiementSimulation: true,
              paiementLibelle: 'Payé (SIMULATION — pas un vrai paiement)',
              paiementDetail: { id: 'PAY-1', reference: 'OM-SIM-KB-2026-0150' },
            }),
            { status: 200 },
          );
        }
        return new Response(JSON.stringify({}), { status: 404 });
      }),
    );
    rendreEcran((m) => (
      <ChoixPaiement magasin={m} commandeId="KB-2026-0150" montant={22500} moyenInitial="ORANGE_MONEY" />
    ));
    act(() => {
      magasinCourant!.mettreAJour({ role: 'boutiquier' });
    });
    fireEvent.click(screen.getByText(/Confirmer —/));
    expect(await screen.findByText('Payé (SIMULATION — pas un vrai paiement)')).toBeTruthy();
    // Bandeau SIMULATION (haut de l'écran) + libellé du paiement.
    expect(screen.getAllByText(/SIMULATION — pas un vrai paiement/).length).toBeGreaterThanOrEqual(2);
    expect(appels.some((a) => a.includes('/paiements/initier'))).toBe(true);
    expect(appels.some((a) => a.includes('/commandes/KB-2026-0150'))).toBe(true);
    expect(screen.queryByText(/déjà payée/)).toBeNull();
    expect(screen.getByText(/OM-SIM-KB-2026-0150/)).toBeTruthy();
  });

  test('espèces : initier réussit et affiche « À payer en espèces au livreur »', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (String(url).includes('/paiements/initier')) {
          return new Response(
            JSON.stringify({
              id: 'PAY-2',
              statut: 'EN_ATTENTE',
              simulation: false,
              libelle: 'À encaisser à la livraison',
              message: 'À payer en espèces au livreur, à la réception.',
              reference: 'ESPECES-KB-2026-0150',
            }),
            { status: 201 },
          );
        }
        return new Response(JSON.stringify({}), { status: 404 });
      }),
    );
    rendreEcran((m) => (
      <ChoixPaiement magasin={m} commandeId="KB-2026-0150" montant={22500} moyenInitial="ESPECES" />
    ));
    act(() => {
      magasinCourant!.mettreAJour({ role: 'boutiquier' });
    });
    fireEvent.click(screen.getByText(/Confirmer —/));
    expect(await screen.findByText('À encaisser à la livraison')).toBeTruthy();
    expect(screen.getAllByText(/À payer en espèces au livreur/).length).toBeGreaterThanOrEqual(1);
  });
});
