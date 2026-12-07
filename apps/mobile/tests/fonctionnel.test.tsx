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
  jourISO,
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
import { PrixAdmin } from '../src/screens/Admin';
import { PRODUITS_RETIRES, ajouterProduit, chargerCatalogue, estVisible, produitsDeLaBoutique, verifierNouveauProduit } from '../src/lib/catalogue';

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

// --- v0.3.0 : déconnexion, tableau de bord admin, allocations, performances --

import App from '../src/App';
import { AccueilAdmin, BoutiquesAdmin } from '../src/screens/Admin';

/** Ouvre la fiche d'une boutique depuis l'onglet Boutiques (v0.5.0). */
function ouvrirFiche(index = 0) {
  fireEvent.click(screen.getAllByText('Voir la fiche boutique')[index]);
}
import { EcranConnexionAdmin, EcranConnexionBoutique, EcranEntree } from '../src/screens/Connexion';
import { alertesRuptureParQuartier, estNouveauProduit, inventaireBoutique, pastilleStockBoutique, performanceBoutique, quantiteRecommandee } from '../src/data/admin';
import { MonInventaire } from '../src/screens/Inventaire';
import { fusionnerAllocationsServeur } from '../src/lib/adminStore';
import { tirerDonnees } from '../src/lib/sync';
import { fcfa } from '../src/lib/format';
import { waitFor } from '@testing-library/react';

const CLE_GUIDE = 'koroboro-boutiki-guide-vu-v1';

function connecterRole(role: string) {
  localStorage.setItem(CLE_MAGASIN, JSON.stringify({ role, boutiqueId: 'B104' }));
  localStorage.setItem(CLE_GUIDE, JSON.stringify(['admin', 'boutiquier']));
}

describe('v0.3.0 : déconnexion depuis chaque rôle', () => {
  test.each(['boutiquier', 'admin', 'livreur', 'animateur'] as const)(
    'le bouton « Se déconnecter » ramène à l’écran de connexion (%s)',
    (role) => {
      connecterRole(role);
      render(<App />);
      const boutons = screen.getAllByRole('button', { name: 'Se déconnecter' });
      expect(boutons.length).toBeGreaterThanOrEqual(1);
      fireEvent.click(boutons[0]);
      expect(screen.getByText('Connexion')).toBeTruthy();
    },
  );

  test.each(['boutiquier', 'admin', 'livreur', 'animateur'] as const)(
    'v0.5.0 : un seul bouton « Se déconnecter » à l’écran, en bas de page (%s)',
    (role) => {
      connecterRole(role);
      render(<App />);
      const boutons = screen.getAllByRole('button', { name: 'Se déconnecter' });
      expect(boutons).toHaveLength(1);
      expect(boutons[0].closest('footer')).toBeTruthy();
      expect(boutons[0].closest('header')).toBeNull();
    },
  );
});

describe('v0.4.1 : commandes par boutique et un seul bouton de déconnexion admin', () => {
  test('tableau de bord : les commandes sont détaillées par boutique, pas un seul total global', () => {
    rendreEcran((m) => <AccueilAdmin magasin={m} />);
    // L'ancien indicateur global ambigu a disparu.
    expect(screen.queryByText('Commandes du jour')).toBeNull();
    // La nouvelle carte par boutique existe.
    const carte = screen.getByText('Commandes par boutique').closest('.carte')!;
    // Chaque boutique a sa propre ligne, avec ses propres chiffres
    // (graine fusionnée : B104 2 en cours / 1 livrée, B105 1 / 0,
    // B106 0 / 0, B109 1 / 1, B112 1 / 0).
    const lignes = Array.from(carte.querySelectorAll('.ligne'));
    const ligneDe = (nom: string) => lignes.find((l) => l.textContent?.includes(nom));
    expect(ligneDe('Boutique Exemple #104')?.textContent).toContain('2 en cours');
    expect(ligneDe('Boutique Exemple #104')?.textContent).toContain('1 livrée(s)');
    expect(ligneDe('Boutique Exemple #105')?.textContent).toContain('1 en cours');
    expect(ligneDe('Boutique Exemple #105')?.textContent).toContain('0 livrée(s)');
    expect(ligneDe('Boutique Exemple #106')?.textContent).toContain('0 en cours');
    expect(ligneDe('Boutique Exemple #106')?.textContent).toContain('0 livrée(s)');
    expect(ligneDe('Boutique Exemple #109')?.textContent).toContain('1 en cours');
    expect(ligneDe('Boutique Exemple #109')?.textContent).toContain('1 livrée(s)');
    expect(ligneDe('Boutique Exemple #112')?.textContent).toContain('1 en cours');
    expect(ligneDe('Boutique Exemple #112')?.textContent).toContain('0 livrée(s)');
    // Le seul total qui reste est étiqueté explicitement comme total réseau.
    expect(carte.textContent).toContain('Total réseau (toutes boutiques)');
    expect(carte.textContent).toContain('7 commande(s)');
    expect(carte.textContent).toContain('2 en attente de validation');
    // Les chiffres viennent du même helper que les cartes boutiques :
    // B104 a les mêmes nombres ici et sur sa carte.
    const perf = performanceBoutique('B104', {
      commandes: magasinCourant!.etat.commandes,
      stocksB104: magasinCourant!.etat.stocks,
      creditsB104: magasinCourant!.etat.credits,
    });
    expect(`${perf.commandesEnCours} en cours · ${perf.commandesLivrees} livrée(s)`).toBe('2 en cours · 1 livrée(s)');
  });

  test('admin : le tableau de bord n’a qu’un seul bouton « Se déconnecter » (le gros bouton rouge du bas)', () => {
    connecterRole('admin');
    render(<App />);
    expect(screen.getByText('Tableau de bord')).toBeTruthy();
    const boutons = screen.getAllByRole('button', { name: 'Se déconnecter' });
    expect(boutons).toHaveLength(1);
    fireEvent.click(boutons[0]);
    expect(screen.getByText('Connexion')).toBeTruthy();
  });

  test('admin : les autres écrans ont aussi un seul « Se déconnecter », en bas de page', () => {
    connecterRole('admin');
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Commandes' }));
    expect(screen.getByRole('heading', { name: 'Commandes' })).toBeTruthy();
    const boutons = screen.getAllByRole('button', { name: 'Se déconnecter' });
    expect(boutons).toHaveLength(1);
    expect(boutons[0].closest('footer')).toBeTruthy();
    fireEvent.click(boutons[0]);
    expect(screen.getByText('Connexion')).toBeTruthy();
  });
});

describe('v0.4.1 : commandes par boutique et un seul bouton de déconnexion admin', () => {
  test('tableau de bord : les commandes sont détaillées par boutique, pas un seul total global', () => {
    rendreEcran((m) => <AccueilAdmin magasin={m} />);
    // L'ancien indicateur global ambigu a disparu.
    expect(screen.queryByText('Commandes du jour')).toBeNull();
    // La nouvelle carte par boutique existe.
    const carte = screen.getByText('Commandes par boutique').closest('.carte')!;
    // Chaque boutique a sa propre ligne, avec ses propres chiffres
    // (graine fusionnée : B104 2 en cours / 1 livrée, B105 1 / 0,
    // B106 0 / 0, B109 1 / 1, B112 1 / 0).
    const lignes = Array.from(carte.querySelectorAll('.ligne'));
    const ligneDe = (nom: string) => lignes.find((l) => l.textContent?.includes(nom));
    expect(ligneDe('Boutique Exemple #104')?.textContent).toContain('2 en cours');
    expect(ligneDe('Boutique Exemple #104')?.textContent).toContain('1 livrée(s)');
    expect(ligneDe('Boutique Exemple #105')?.textContent).toContain('1 en cours');
    expect(ligneDe('Boutique Exemple #105')?.textContent).toContain('0 livrée(s)');
    expect(ligneDe('Boutique Exemple #106')?.textContent).toContain('0 en cours');
    expect(ligneDe('Boutique Exemple #106')?.textContent).toContain('0 livrée(s)');
    expect(ligneDe('Boutique Exemple #109')?.textContent).toContain('1 en cours');
    expect(ligneDe('Boutique Exemple #109')?.textContent).toContain('1 livrée(s)');
    expect(ligneDe('Boutique Exemple #112')?.textContent).toContain('1 en cours');
    expect(ligneDe('Boutique Exemple #112')?.textContent).toContain('0 livrée(s)');
    // Le seul total qui reste est étiqueté explicitement comme total réseau.
    expect(carte.textContent).toContain('Total réseau (toutes boutiques)');
    expect(carte.textContent).toContain('7 commande(s)');
    expect(carte.textContent).toContain('2 en attente de validation');
    // Les chiffres viennent du même helper que les cartes boutiques :
    // B104 a les mêmes nombres ici et sur sa carte.
    const perf = performanceBoutique('B104', {
      commandes: magasinCourant!.etat.commandes,
      stocksB104: magasinCourant!.etat.stocks,
      creditsB104: magasinCourant!.etat.credits,
    });
    expect(`${perf.commandesEnCours} en cours · ${perf.commandesLivrees} livrée(s)`).toBe('2 en cours · 1 livrée(s)');
  });

  test('admin : le tableau de bord n’a plus qu’un seul bouton « Se déconnecter » (celui du bas)', () => {
    connecterRole('admin');
    render(<App />);
    expect(screen.getByText('Tableau de bord')).toBeTruthy();
    const boutons = screen.getAllByRole('button', { name: 'Se déconnecter' });
    expect(boutons).toHaveLength(1);
    fireEvent.click(boutons[0]);
    expect(screen.getByText('Connexion')).toBeTruthy();
  });

  test('admin : les autres écrans gardent le bouton « Se déconnecter » de l’en-tête', () => {
    connecterRole('admin');
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Commandes' }));
    expect(screen.getByRole('heading', { name: 'Commandes' })).toBeTruthy();
    const boutons = screen.getAllByRole('button', { name: 'Se déconnecter' });
    expect(boutons).toHaveLength(1);
    fireEvent.click(boutons[0]);
    expect(screen.getByText('Connexion')).toBeTruthy();
  });
});

describe('v0.4.1 : commandes par boutique et un seul bouton de déconnexion admin', () => {
  test('tableau de bord : les commandes sont détaillées par boutique, pas un seul total global', () => {
    rendreEcran((m) => <AccueilAdmin magasin={m} />);
    // L'ancien indicateur global ambigu a disparu.
    expect(screen.queryByText('Commandes du jour')).toBeNull();
    // La nouvelle carte par boutique existe.
    const carte = screen.getByText('Commandes par boutique').closest('.carte')!;
    // Chaque boutique a sa propre ligne, avec ses propres chiffres
    // (graine fusionnée : B104 2 en cours / 1 livrée, B105 1 / 0,
    // B106 0 / 0, B109 1 / 1, B112 1 / 0).
    const lignes = Array.from(carte.querySelectorAll('.ligne'));
    const ligneDe = (nom: string) => lignes.find((l) => l.textContent?.includes(nom));
    expect(ligneDe('Boutique Exemple #104')?.textContent).toContain('2 en cours');
    expect(ligneDe('Boutique Exemple #104')?.textContent).toContain('1 livrée(s)');
    expect(ligneDe('Boutique Exemple #105')?.textContent).toContain('1 en cours');
    expect(ligneDe('Boutique Exemple #105')?.textContent).toContain('0 livrée(s)');
    expect(ligneDe('Boutique Exemple #106')?.textContent).toContain('0 en cours');
    expect(ligneDe('Boutique Exemple #106')?.textContent).toContain('0 livrée(s)');
    expect(ligneDe('Boutique Exemple #109')?.textContent).toContain('1 en cours');
    expect(ligneDe('Boutique Exemple #109')?.textContent).toContain('1 livrée(s)');
    expect(ligneDe('Boutique Exemple #112')?.textContent).toContain('1 en cours');
    expect(ligneDe('Boutique Exemple #112')?.textContent).toContain('0 livrée(s)');
    // Le seul total qui reste est étiqueté explicitement comme total réseau.
    expect(carte.textContent).toContain('Total réseau (toutes boutiques)');
    expect(carte.textContent).toContain('7 commande(s)');
    expect(carte.textContent).toContain('2 en attente de validation');
    // Les chiffres viennent du même helper que les cartes boutiques :
    // B104 a les mêmes nombres ici et sur sa carte.
    const perf = performanceBoutique('B104', {
      commandes: magasinCourant!.etat.commandes,
      stocksB104: magasinCourant!.etat.stocks,
      creditsB104: magasinCourant!.etat.credits,
    });
    expect(`${perf.commandesEnCours} en cours · ${perf.commandesLivrees} livrée(s)`).toBe('2 en cours · 1 livrée(s)');
  });

  test('admin : le tableau de bord n’a plus qu’un seul bouton « Se déconnecter » (celui du bas)', () => {
    connecterRole('admin');
    render(<App />);
    expect(screen.getByText('Tableau de bord')).toBeTruthy();
    const boutons = screen.getAllByRole('button', { name: 'Se déconnecter' });
    expect(boutons).toHaveLength(1);
    fireEvent.click(boutons[0]);
    expect(screen.getByText('Connexion')).toBeTruthy();
  });

  test('admin : les autres écrans gardent le bouton « Se déconnecter » de l’en-tête', () => {
    connecterRole('admin');
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Commandes' }));
    expect(screen.getByRole('heading', { name: 'Commandes' })).toBeTruthy();
    const boutons = screen.getAllByRole('button', { name: 'Se déconnecter' });
    expect(boutons).toHaveLength(1);
    fireEvent.click(boutons[0]);
    expect(screen.getByText('Connexion')).toBeTruthy();
  });
});

describe('v0.3.0 : tableau de bord admin par boutique', () => {
  test('chaque boutique apparaît avec son stock et une pastille (B104 et B109)', () => {
    rendreEcran((m) => <BoutiquesAdmin magasin={m} />);
    // v0.5.0 : le stock par boutique vit dans l'onglet Boutiques (inventaire dépliable).
    screen.getAllByText('Voir l’inventaire').forEach((b) => fireEvent.click(b));
    for (const nom of [
      'Boutique Exemple #104',
      'Boutique Exemple #105',
      'Boutique Exemple #106',
      'Boutique Exemple #109',
      'Boutique Exemple #112',
    ]) {
      expect(screen.getAllByText(nom).length).toBeGreaterThan(0);
    }
    // B104 : stock vivant — Huile Dinor 2 en stock (aussi en B105 : plusieurs cartes).
    expect(screen.getAllByText(/Huile Dinor 20 L — 2/).length).toBeGreaterThan(0);
    // B109 : stock déclaré — Riz Gambiaka 5 en stock.
    expect(screen.getAllByText(/Riz Gambiaka 50 kg — 5/).length).toBeGreaterThan(0);
    // Pastilles avec le mot écrit (jamais la couleur seule).
    expect(screen.getAllByText(/Bientôt en rupture|En stock|En rupture/).length).toBeGreaterThan(0);
    // B112 marquée en attente (liste).
    expect(screen.getAllByText('En attente').length).toBeGreaterThan(0);
    // Crédit : total dû seulement, jamais de nom de client (fiche boutique).
    ouvrirFiche(0);
    expect(screen.getAllByText(/Crédit clients — total dû \(EXEMPLE\)/).length).toBeGreaterThan(0);
    expect(screen.queryByText(/Cliente Exemple A/)).toBeNull();
    expect(screen.queryByText(/Client Exemple B/)).toBeNull();
  });

  test('allocation : ouvrir le formulaire sur B104, saisir une quantité, enregistrer', async () => {
    rendreEcran((m) => <BoutiquesAdmin magasin={m} />);
    ouvrirFiche(0);
    const boutons = screen.getAllByText('Allouer des produits');
    fireEvent.click(boutons[0]);
    const champ = screen.getByLabelText(/Quantité de Huile Dinor/);
    fireEvent.change(champ, { target: { value: '3' } });
    fireEvent.click(screen.getByText('Enregistrer l’allocation'));
    expect(await screen.findByText(/Allocation AL-.*enregistrée/)).toBeTruthy();
    await waitFor(() => {
      expect(magasinCourant!.etat.file.find((a) => a.type === 'allocation')).toBeTruthy();
    });
    const action = magasinCourant!.etat.file.find((a) => a.type === 'allocation');
    expect(action).toBeTruthy();
    const charge = action!.charge as {
      allocationId: string;
      boutiqueId: string;
      lignes: { produitId: string; quantite: number }[];
      jour: string;
      livreur: string;
      grossiste: string;
    };
    expect(charge.allocationId).toMatch(/^AL-/);
    expect(charge.boutiqueId).toBe('B104');
    expect(charge.lignes).toContainEqual({ produitId: 'P02', quantite: 3 });
    expect(charge.jour).toBeTruthy();
    expect(charge.livreur).toBeTruthy();
    expect(charge.grossiste).toBeTruthy();
    // L'allocation apparaît sur la carte avec son statut Prévue.
    expect(screen.getByText(/3 × Huile Dinor 20 L/)).toBeTruthy();
  });

  test('performances B104 : l’admin et le boutiquier affichent les mêmes totaux', () => {
    rendreEcran((m) => <AccueilBoutiquier magasin={m} nav={navFictive} />);
    const perf = performanceBoutique('B104', {
      commandes: magasinCourant!.etat.commandes,
      stocksB104: magasinCourant!.etat.stocks,
      creditsB104: magasinCourant!.etat.credits,
    });
    const totalEnCours = `${perf.commandesEnCours} — ${fcfa(perf.totalEnCoursFcfa)}`;
    const ventes = `${perf.ventes14jUnites} unités — ${fcfa(perf.ventes14jValeurFcfa)}`;
    const cartePerf = screen.getByText('Mes performances').closest('.carte')!;
    expect(cartePerf.textContent).toContain(totalEnCours);
    expect(cartePerf.textContent).toContain(ventes);
    cleanup();
    rendreEcran((m) => <BoutiquesAdmin magasin={m} />);
    ouvrirFiche(0);
    expect(document.body.textContent).toContain(totalEnCours);
    expect(document.body.textContent).toContain(ventes);
  });
});

describe('v0.3.0 : fusion des allocations tirées du serveur', () => {
  test('fusionnerAllocationsServeur : ajoute les nouvelles, n’écrase jamais les locales', () => {
    const locales = [
      {
        id: 'AL-1', boutiqueId: 'B104', boutiqueNom: 'Boutique Exemple #104', quartier: 'Kalaban Coura',
        lignes: [{ produitId: 'P02', nom: 'Huile Dinor 20 L', quantite: 2 }],
        jour: 'Samedi 12 déc. 2026', livreur: 'Livreur Exemple', grossiste: 'Grossiste Exemple',
        statut: 'prevue' as const, creeLe: '05 déc. 2026', creePar: 'Admin Exemple',
      },
    ];
    const serveur = [
      {
        id: 'AL-1', boutiqueId: 'B104', boutiqueNom: 'Boutique Exemple #104', quartier: 'Kalaban Coura',
        lignes: [{ produitId: 'P02', nom: 'Huile Dinor 20 L', quantite: 2 }],
        jour: 'Samedi 12 déc. 2026', livreur: 'Livreur Exemple', grossiste: 'Grossiste Exemple',
        statut: 'livree',
      },
      {
        id: 'AL-9', boutiqueId: 'B105', boutiqueNom: 'Boutique Exemple #105', quartier: 'Kalaban Coura',
        lignes: [{ produitId: 'P01', nom: 'Riz Gambiaka 50 kg', quantite: 1 }],
        jour: 'Samedi 12 déc. 2026', livreur: 'Livreur Exemple', grossiste: 'Grossiste Exemple',
        statut: 'prevue',
      },
    ];
    const fusion = fusionnerAllocationsServeur(locales, serveur);
    expect(fusion).toHaveLength(2);
    expect(fusion.find((a) => a.id === 'AL-1')!.statut).toBe('prevue');
    expect(fusion.find((a) => a.id === 'AL-9')!.boutiqueId).toBe('B105');
  });

  test('tirerDonnees : le pull mappe le tableau allocations du serveur (défaut [])', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        return new Response(
          JSON.stringify({
            serveurHorodatage: '2026-12-05T10:00:00Z',
            listePrix: null,
            prix: [],
            commandes: [],
            tournees: [],
            allocations: [
              {
                id: 'AL-9', boutiqueId: 'B105', boutiqueNom: 'Boutique Exemple #105', quartier: 'Kalaban Coura',
                lignes: [{ produitId: 'P01', nom: 'Riz Gambiaka 50 kg', quantite: 1 }],
                jour: 'Samedi 12 déc. 2026', livreur: 'Livreur Exemple', grossiste: 'Grossiste Exemple',
                statut: 'prevue',
              },
            ],
          }),
          { status: 200 },
        );
      }),
    );
    const donnees = await tirerDonnees({});
    expect(donnees.allocations).toHaveLength(1);
    expect(donnees.allocations[0].id).toBe('AL-9');
  });
});

describe('v0.3.0 : écrans de connexion par espace', () => {
  test('l’écran d’entrée mène à chaque espace (Admin / Ma boutique / Livreur / Animateur)', () => {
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

  test('les écrans admin et boutique ont des en-têtes distincts', () => {
    rendreEcran((m) => <EcranConnexionAdmin magasin={m} onRetour={vi.fn()} />);
    expect(screen.getByText('Espace Admin')).toBeTruthy();
    expect(screen.getByText(/Koroboro Boutiki — Administration/)).toBeTruthy();
    cleanup();
    rendreEcran((m) => <EcranConnexionBoutique magasin={m} onRetour={vi.fn()} />);
    expect(screen.getByText('Ma boutique')).toBeTruthy();
    expect(screen.getByText(/Koroboro Boutiki — Espace boutique/)).toBeTruthy();
  });

  test('admin : un numéro de téléphone est refusé', () => {
    rendreEcran((m) => <EcranConnexionAdmin magasin={m} onRetour={vi.fn()} />);
    fireEvent.change(screen.getByLabelText(/E-mail professionnel/), { target: { value: '00000002' } });
    fireEvent.click(screen.getByText('Continuer'));
    expect(screen.getByRole('alert').textContent).toMatch(/e-mail professionnel uniquement/i);
    expect(screen.queryByLabelText(/Code à 4 chiffres/)).toBeNull();
  });

  test('admin : l’e-mail de démonstration est accepté (code 1234, repli local hors ligne)', async () => {
    rendreEcran((m) => <EcranConnexionAdmin magasin={m} onRetour={vi.fn()} />);
    fireEvent.change(screen.getByLabelText(/E-mail professionnel/), { target: { value: 'admin@koroboro.example' } });
    fireEvent.click(screen.getByText('Continuer'));
    expect(screen.getByLabelText(/Code à 4 chiffres/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/Code à 4 chiffres/), { target: { value: '1234' } });
    fireEvent.click(screen.getByText('Se connecter'));
    await waitFor(() => expect(magasinCourant!.etat.role).toBe('admin'));
  });

  test('boutique : le téléphone de démonstration est accepté', async () => {
    rendreEcran((m) => <EcranConnexionBoutique magasin={m} onRetour={vi.fn()} />);
    fireEvent.change(screen.getByLabelText(/Numéro de téléphone ou e-mail/), { target: { value: '00000001' } });
    fireEvent.click(screen.getByText('Continuer'));
    expect(screen.getByLabelText(/Code à 4 chiffres/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/Code à 4 chiffres/), { target: { value: '1234' } });
    fireEvent.click(screen.getByText('Se connecter'));
    // v0.5.0 : pas d'écran « Choisissez votre boutique » — le compte ouvre SA boutique.
    await waitFor(() => expect(magasinCourant!.etat.role).toBe('boutiquier'));
    expect(magasinCourant!.etat.boutiqueId).toBe('B104');
    expect(screen.queryByText('Choisissez votre boutique')).toBeNull();
    expect(screen.queryByText(/Boutique Exemple #10[5-9]|Boutique Exemple #112/)).toBeNull();
  });

  test('boutique : l’e-mail de démonstration est accepté', async () => {
    rendreEcran((m) => <EcranConnexionBoutique magasin={m} onRetour={vi.fn()} />);
    fireEvent.change(screen.getByLabelText(/Numéro de téléphone ou e-mail/), { target: { value: 'boutiquier@koroboro.example' } });
    fireEvent.click(screen.getByText('Continuer'));
    expect(screen.getByLabelText(/Code à 4 chiffres/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/Code à 4 chiffres/), { target: { value: '1234' } });
    fireEvent.click(screen.getByText('Se connecter'));
    // v0.5.0 : pas d'écran « Choisissez votre boutique » — le compte ouvre SA boutique.
    await waitFor(() => expect(magasinCourant!.etat.role).toBe('boutiquier'));
    expect(magasinCourant!.etat.boutiqueId).toBe('B104');
    expect(screen.queryByText('Choisissez votre boutique')).toBeNull();
    expect(screen.queryByText(/Boutique Exemple #10[5-9]|Boutique Exemple #112/)).toBeNull();
  });
});

describe('v0.3.0 : guide de première ouverture', () => {
  test('admin : le guide s’affiche à la première ouverture et « Passer le guide » montre le tableau de bord', () => {
    localStorage.setItem(CLE_MAGASIN, JSON.stringify({ role: 'admin', boutiqueId: 'B104' }));
    render(<App />);
    expect(screen.getByText('Votre tableau de bord')).toBeTruthy();
    fireEvent.click(screen.getByText('Passer le guide'));
    expect(screen.getByText('Tableau de bord')).toBeTruthy();
  });

  test('boutiquier : le guide s’affiche à la première ouverture et « Passer le guide » montre l’accueil', () => {
    localStorage.setItem(CLE_MAGASIN, JSON.stringify({ role: 'boutiquier', boutiqueId: 'B104' }));
    render(<App />);
    expect(screen.getByText('Commander au catalogue')).toBeTruthy();
    fireEvent.click(screen.getByText('Passer le guide'));
    expect(screen.getByText(/Bonjour, Boutique Exemple #104/)).toBeTruthy();
  });
});

// --- v0.4.0 : inventaire boutiquier (ventes du jour, comptage, ajustements),
// helper partagé boutiquier / admin, vue admin « Stock en temps réel » ------

describe('v0.4.0 : ventes du jour (magasin local + charge daily_sale)', () => {
  test('vente du jour : stock décrémenté, vente listée, mouvement vente, charge daily_sale', () => {
    const { result } = renderHook(() => useMagasin());
    const stockAvant = result.current.stockDe('P01');
    expect(stockAvant).toBe(4);
    let erreur: string | undefined;
    act(() => {
      erreur = result.current.enregistrerVenteJour('P01', 2);
    });
    expect(erreur).toBeUndefined();
    expect(result.current.stockDe('P01')).toBe(2);
    expect(result.current.etat.ventesJour[0]).toMatchObject({
      produitId: 'P01',
      nom: 'Riz Gambiaka 50 kg',
      quantite: 2,
      date: jourISO(),
    });
    const mouvement = result.current.etat.mouvements.find((m) => m.produitId === 'P01' && m.motif === 'vente');
    expect(mouvement).toMatchObject({ type: 'sortie', quantite: 2 });
    const action = result.current.etat.file.find((a) => a.type === 'daily_sale');
    expect(action?.charge).toEqual({
      boutiqueId: 'B104',
      produitId: 'P01',
      quantite: 2,
      jour: jourISO(),
    });
    expect(action?.resume).toMatch(/Vente du jour : Riz Gambiaka 50 kg — 2 vendu/);
  });

  test('vente au-dessus du stock : refusée en français, stock et file inchangés', () => {
    const { result } = renderHook(() => useMagasin());
    let erreur: string | undefined;
    act(() => {
      erreur = result.current.enregistrerVenteJour('P01', 99);
    });
    expect(erreur).toMatch(/Vente impossible : vous n'avez que 4 en stock\./);
    expect(result.current.stockDe('P01')).toBe(4);
    expect(result.current.etat.ventesJour).toHaveLength(0);
    expect(result.current.etat.file.find((a) => a.type === 'daily_sale')).toBeUndefined();
  });

  test('vente de 0 ou produit inconnu : refusée', () => {
    const { result } = renderHook(() => useMagasin());
    let erreur: string | undefined;
    act(() => {
      erreur = result.current.enregistrerVenteJour('P01', 0);
    });
    expect(erreur).toMatch(/supérieure à 0/);
    act(() => {
      erreur = result.current.enregistrerVenteJour('P99', 1);
    });
    expect(erreur).toMatch(/introuvable/);
  });
});

describe('v0.4.0 : comptage (magasin local + charge stock_count)', () => {
  test('comptage : stock fixé aux quantités comptées, écart tracé, charge stock_count', () => {
    const { result } = renderHook(() => useMagasin());
    let erreur: string | undefined;
    act(() => {
      // P01 : attendu 4, compté 3 (écart −1) ; P02 : attendu 2, compté 2 (conforme).
      erreur = result.current.enregistrerComptage([
        { produitId: 'P01', quantiteComptee: 3 },
        { produitId: 'P02', quantiteComptee: 2 },
      ]);
    });
    expect(erreur).toBeUndefined();
    expect(result.current.stockDe('P01')).toBe(3);
    expect(result.current.stockDe('P02')).toBe(2);
    // Seule la ligne avec écart trace un mouvement « compte / comptage ».
    const ecarts = result.current.etat.mouvements.filter((m) => m.type === 'compte' && m.motif === 'comptage');
    expect(ecarts).toHaveLength(1);
    expect(ecarts[0]).toMatchObject({ produitId: 'P01', quantite: 3 });
    expect(
      result.current.etat.mouvements.filter((m) => m.type === 'compte' && m.produitId === 'P02'),
    ).toHaveLength(0);
    const action = result.current.etat.file.find((a) => a.type === 'stock_count');
    expect(action?.charge).toEqual({
      boutiqueId: 'B104',
      lignes: [
        { produitId: 'P01', quantiteComptee: 3 },
        { produitId: 'P02', quantiteComptee: 2 },
      ],
      jour: jourISO(),
    });
    expect(action?.resume).toMatch(/comptage : attendu 4, compté 3/);
  });

  test('comptage avec quantité négative : refusé, stock inchangé', () => {
    const { result } = renderHook(() => useMagasin());
    let erreur: string | undefined;
    act(() => {
      erreur = result.current.enregistrerComptage([{ produitId: 'P01', quantiteComptee: -1 }]);
    });
    expect(erreur).toMatch(/0 ou plus/);
    expect(result.current.stockDe('P01')).toBe(4);
  });
});

describe('v0.4.0 : ajustements de stock (magasin local + charge stock_adjust)', () => {
  test('casse sans motif : refusée ; avec motif : stock décrémenté, charge CASSE', () => {
    const { result } = renderHook(() => useMagasin());
    let erreur: string | undefined;
    act(() => {
      erreur = result.current.enregistrerAjustementStock('P01', 'casse', 1, '');
    });
    expect(erreur).toMatch(/motif.*obligatoire/i);
    expect(result.current.stockDe('P01')).toBe(4);
    expect(result.current.etat.file.find((a) => a.type === 'stock_adjust')).toBeUndefined();
    act(() => {
      erreur = result.current.enregistrerAjustementStock('P01', 'casse', 1, 'Carton tombé');
    });
    expect(erreur).toBeUndefined();
    expect(result.current.stockDe('P01')).toBe(3);
    const mouvement = result.current.etat.mouvements.find((m) => m.produitId === 'P01' && m.motif === 'casse');
    expect(mouvement).toMatchObject({ type: 'sortie', quantite: 1 });
    const action = result.current.etat.file.find((a) => a.type === 'stock_adjust');
    expect(action?.charge).toEqual({
      boutiqueId: 'B104',
      produitId: 'P01',
      type: 'CASSE',
      quantite: 1,
      motif: 'Carton tombé',
    });
  });

  test('périmé au-dessus du stock : refusé ; réception : stock augmenté, charge RECEPTION', () => {
    const { result } = renderHook(() => useMagasin());
    let erreur: string | undefined;
    act(() => {
      erreur = result.current.enregistrerAjustementStock('P01', 'perime', 99, 'Lot périmé');
    });
    expect(erreur).toMatch(/vous n'avez que 4 en stock/);
    act(() => {
      erreur = result.current.enregistrerAjustementStock('P01', 'reception', 2, '');
    });
    expect(erreur).toBeUndefined();
    expect(result.current.stockDe('P01')).toBe(6);
    const action = result.current.etat.file.find((a) => a.type === 'stock_adjust');
    expect(action?.charge).toMatchObject({ produitId: 'P01', type: 'RECEPTION', quantite: 2 });
    expect(action?.charge).not.toHaveProperty('motif');
  });
});

describe('v0.4.0 : helper partagé inventaireBoutique (boutiquier = admin)', () => {
  test('B104 : jours restants et quantité suggérée reprennent la formule B21 (ventes 14 j)', () => {
    const { result } = renderHook(() => useMagasin());
    const inv = inventaireBoutique('B104', result.current.etat.stocks, result.current.etat.ventesJour);
    expect(inv.nbProduits).toBe(16);
    // Riz Gambiaka : 14 ventes / 14 j = 1 par jour, stock 4 → 4 jours, suggéré 7 − 4 = 3.
    const riz = inv.lignes.find((l) => l.produitId === 'P01')!;
    expect(riz.quantite).toBe(4);
    expect(riz.joursRestants).toBe(4);
    expect(riz.quantiteSuggeree).toBe(3);
    expect(riz.alerte).toBe('ok');
    // Huile Dinor : stock 2 → 2 jours = ambre, suggéré 5.
    const huile = inv.lignes.find((l) => l.produitId === 'P02')!;
    expect(huile.joursRestants).toBe(2);
    expect(huile.alerte).toBe('ambre');
    expect(huile.quantiteSuggeree).toBe(5);
    expect(inv.nbAlertes).toBeGreaterThan(0);
  });

  test('ventes du jour : le helper compte celles d’aujourd’hui seulement, par produit', () => {
    const { result } = renderHook(() => useMagasin());
    act(() => {
      result.current.enregistrerVenteJour('P01', 2);
      result.current.enregistrerVenteJour('P02', 1);
    });
    const inv = inventaireBoutique('B104', result.current.etat.stocks, result.current.etat.ventesJour);
    expect(inv.ventesJourTotal).toBe(3);
    expect(inv.ventesJourParProduit).toEqual({ P01: 2, P02: 1 });
    expect(inv.lignes.find((l) => l.produitId === 'P01')!.ventesJour).toBe(2);
    // Une vente datée d'hier ne compte pas dans les ventes du jour.
    const avecHier = inventaireBoutique('B104', result.current.etat.stocks, [
      ...result.current.etat.ventesJour,
      { id: 'VJ-hier', produitId: 'P03', nom: 'Sucre Sukala 50 kg', quantite: 5, date: '2020-01-01', creeLe: '01 janv.' },
    ]);
    expect(avecHier.ventesJourTotal).toBe(3);
  });

  test('repli graine : B105 sans stock vivant utilise les stocks déclarés EXEMPLE', () => {
    const inv = inventaireBoutique('B105', undefined, [{ produitId: 'P01', quantite: 2 }]);
    expect(inv.lignes.find((l) => l.produitId === 'P01')!.quantite).toBe(6);
    expect(inv.ventesJourTotal).toBe(2);
    expect(inv.ventesJourParProduit).toEqual({ P01: 2 });
  });
});

describe('v0.4.0 : écran « Mon inventaire » et tableau de bord admin temps réel', () => {
  test('Mon inventaire : les 4 sections sont présentes, une vente s’enregistre en 3 gestes', () => {
    rendreEcran((m) => <MonInventaire magasin={m} nav={navFictive} />);
    expect(screen.getByText('Mon inventaire')).toBeTruthy();
    expect(screen.getByText('Ventes du jour')).toBeTruthy();
    expect(screen.getByText('Mon stock complet')).toBeTruthy();
    expect(screen.getByText('Comptage')).toBeTruthy();
    expect(screen.getByText('Ajustement')).toBeTruthy();
    expect(screen.getByText(/Aucune vente enregistrée aujourd’hui/)).toBeTruthy();
    // Geste 1 : choisir le produit (photo). Geste 2 : quantité par défaut 1.
    fireEvent.click(screen.getByRole('button', { name: 'Vendre Riz Gambiaka 50 kg' }));
    // Geste 3 : confirmer.
    fireEvent.click(screen.getByRole('button', { name: /Confirmer la vente — 1 Riz Gambiaka 50 kg/ }));
    expect(screen.getByText(/Vente enregistrée : 1 Riz Gambiaka 50 kg vendu/)).toBeTruthy();
    expect(magasinCourant!.stockDe('P01')).toBe(3);
    expect(magasinCourant!.etat.ventesJour).toHaveLength(1);
  });

  test('Mon inventaire : le comptage affiche l’écart en mots simples et valide tout d’un coup', () => {
    rendreEcran((m) => <MonInventaire magasin={m} nav={navFictive} />);
    const champ = screen.getByLabelText('Quantité comptée de Riz Gambiaka 50 kg');
    fireEvent.change(champ, { target: { value: '3' } });
    expect(screen.getByText(/attendu 4, compté 3 — il manque 1/)).toBeTruthy();
    fireEvent.click(screen.getByText('Valider le comptage'));
    expect(screen.getByText(/Comptage validé : 1 produit\(s\) avec un écart/)).toBeTruthy();
    expect(magasinCourant!.stockDe('P01')).toBe(3);
  });

  test('Mon inventaire : l’ajustement casse sans motif est refusé à l’écran', () => {
    rendreEcran((m) => <MonInventaire magasin={m} nav={navFictive} />);
    // Type « Casse » par défaut, produit Riz Gambiaka par défaut, quantité 1, motif vide.
    fireEvent.click(screen.getByText('Enregistrer l’ajustement'));
    expect(screen.getByRole('alert').textContent).toMatch(/motif.*obligatoire/i);
    expect(magasinCourant!.stockDe('P01')).toBe(4);
  });

  test('accueil boutiquier : le bouton « Mon inventaire » navigue vers la vue inventaire', () => {
    // v0.5.0 : c'est la seule entrée stock de l'accueil (plus de « Voir mon stock » en double).
    vi.mocked(navFictive.aller).mockClear();
    rendreEcran((m) => <AccueilBoutiquier magasin={m} nav={navFictive} />);
    fireEvent.click(screen.getByText('Mon inventaire — stock, ventes du jour, comptage'));
    expect(navFictive.aller).toHaveBeenCalledWith({ vue: 'inventaire' });
    expect(screen.queryByText('Voir mon stock')).toBeNull();
  });

  test('v0.5.0 : tableau de bord admin court — stock et allocations déplacés vers Boutiques', () => {
    rendreEcran((m) => <AccueilAdmin magasin={m} />);
    expect(screen.queryByText('Stock en temps réel')).toBeNull();
    expect(screen.queryByText('Allouer des produits')).toBeNull();
    expect(screen.queryByText('Voir l’inventaire')).toBeNull();
  });

  test('admin : l’onglet Boutiques montre les ventes du jour de B104 (mêmes chiffres que le boutiquier)', () => {
    rendreEcran((m) => <BoutiquesAdmin magasin={m} />);
    expect(screen.getByText('Stock en temps réel')).toBeTruthy();
    act(() => {
      magasinCourant!.enregistrerVenteJour('P01', 2);
    });
    // Mêmes chiffres que le helper du boutiquier : 2 vendus aujourd'hui sur B104.
    const inv = inventaireBoutique('B104', magasinCourant!.etat.stocks, magasinCourant!.etat.ventesJour);
    expect(inv.ventesJourTotal).toBe(2);
    expect(screen.getAllByText(/2 produit\(s\) vendu\(s\)/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/2 × Riz Gambiaka 50 kg/).length).toBeGreaterThan(0);
    // Détail « Voir l’inventaire » : la liste complète par produit.
    const boutons = screen.getAllByText('Voir l’inventaire');
    fireEvent.click(boutons[0]);
    expect(screen.getByText('Masquer l’inventaire')).toBeTruthy();
  });

  test('admin : l’inventaire tiré du serveur prime sur les stocks déclarés EXEMPLE', () => {
    rendreEcran((m) => <BoutiquesAdmin magasin={m} />);
    act(() => {
      magasinCourant!.mettreAJour({
        donneesServeur: {
          serveurHorodatage: '2026-12-05T10:00:00Z',
          listePrix: null,
          prix: [],
          commandes: [],
          aEncaisser: {},
          tournees: [],
          allocations: [],
          inventaire: [
            {
              boutiqueId: 'B105',
              stock: { P01: 9, P02: 9 },
              ventesJour: [{ produitId: 'P01', quantite: 3 }],
            },
          ],
        },
      });
    });
    // B105 : le stock tiré (9) remplace le stock déclaré EXEMPLE (6) — le
    // résumé des ventes du jour est visible sans ouvrir le détail…
    expect(screen.getAllByText(/3 × Riz Gambiaka 50 kg/).length).toBeGreaterThan(0);
    // … et la liste complète par produit apparaît avec « Voir l’inventaire »
    // (2e bouton : B104 d’abord, B105 ensuite).
    const boutonsInventaire = screen.getAllByText('Voir l’inventaire');
    fireEvent.click(boutonsInventaire[1]);
    expect(screen.getAllByText(/Riz Gambiaka 50 kg — 9/).length).toBeGreaterThan(0);
  });
});

describe('v0.4.0 : pull inventaire (tirerDonnees mappe le nouveau champ)', () => {
  test('tirerDonnees : le pull mappe inventaire (défaut [])', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        return new Response(
          JSON.stringify({
            serveurHorodatage: '2026-12-05T10:00:00Z',
            listePrix: null,
            prix: [],
            commandes: [],
            tournees: [],
            inventaire: [
              {
                boutiqueId: 'B105',
                stock: { P01: 9, P02: 9 },
                ventesJour: [{ produitId: 'P01', quantite: 3 }],
              },
            ],
          }),
          { status: 200 },
        );
      }),
    );
    const donnees = await tirerDonnees({});
    expect(donnees.inventaire).toHaveLength(1);
    expect(donnees.inventaire![0]).toEqual({
      boutiqueId: 'B105',
      stock: { P01: 9, P02: 9 },
      ventesJour: [{ produitId: 'P01', quantite: 3 }],
    });
  });

  test('tirerDonnees : sans inventaire dans la réponse, le champ vaut []', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        return new Response(
          JSON.stringify({
            serveurHorodatage: '2026-12-05T10:00:00Z',
            listePrix: null,
            prix: [],
            commandes: [],
            tournees: [],
          }),
          { status: 200 },
        );
      }),
    );
    const donnees = await tirerDonnees({});
    expect(donnees.inventaire).toEqual([]);
  });
});

describe('v0.5.0 : un boutiquier ne voit que sa boutique', () => {
  test('aucun onglet boutiquier n’affiche une autre boutique', () => {
    connecterRole('boutiquier');
    render(<App />);
    const autres = /Boutique Exemple #10[5-9]|Boutique Exemple #112/;
    const onglets = screen.getByRole('navigation', { name: 'Navigation principale' }).querySelectorAll('button');
    expect(onglets.length).toBe(5);
    onglets.forEach((o) => {
      fireEvent.click(o);
      expect(document.body.textContent).not.toMatch(autres);
    });
    expect(document.body.textContent).toContain('Boutique Exemple #104');
  });

  test('l’admin voit toutes les boutiques enregistrées', () => {
    rendreEcran((m) => <BoutiquesAdmin magasin={m} />);
    for (const nom of ['#104', '#105', '#106', '#109', '#112']) {
      expect(screen.getAllByText(`Boutique Exemple ${nom}`).length).toBeGreaterThan(0);
    }
  });
});

describe('v0.5.0 : parcours guidé boutiquier → commande → prise en compte admin', () => {
  test('accueil : présentation, stock par type de produit, puis 3 étapes dans l’ordre', () => {
    rendreEcran((m) => <AccueilBoutiquier magasin={m} nav={navFictive} />);
    const texte = document.body.textContent ?? '';
    expect(texte).toMatch(/Bonjour, Boutique Exemple #104/);
    // Graphique par produit : stock restant + quantité à commander.
    const graphe = screen.getByLabelText('Stock restant et quantité à commander, par produit');
    expect(within(graphe).getByLabelText('2 en stock, 5 à commander')).toBeTruthy(); // Huile Dinor
    // Graphique « à payer » : Huile Dinor 5 × 18 500 = 92 500 F, et un total.
    const paye = screen.getByLabelText('Montant à payer par produit');
    expect(paye.textContent).toContain(fcfa(5 * 18500));
    expect(paye.textContent).toContain('Total à payer à la livraison');
    const i1 = texte.indexOf('Mon stock aujourd’hui');
    const i2 = texte.indexOf('Préparer ma commande');
    const i3 = texte.indexOf('Suivre ma commande');
    expect(i1).toBeGreaterThan(-1);
    expect(i2).toBeGreaterThan(i1);
    expect(i3).toBeGreaterThan(i2);
  });

  test('« Préparer ma commande » remplit le panier avec le nécessaire et ouvre le catalogue', () => {
    vi.mocked(navFictive.allerOnglet).mockClear();
    rendreEcran((m) => <AccueilBoutiquier magasin={m} nav={navFictive} />);
    fireEvent.click(screen.getByRole('button', { name: 'Préparer ma commande' }));
    expect(navFictive.allerOnglet).toHaveBeenCalledWith('catalogue');
    // Huile Dinor : 2 en stock, 1/jour → 5 pour tenir 7 jours.
    expect(magasinCourant!.etat.panier.P02).toBe(5);
  });

  test('commande envoyée → l’admin la reçoit et prend acte → le boutiquier voit « Reçue par Koroboro »', async () => {
    rendreEcran((m) => <CatalogueBoutiquier magasin={m} nav={navFictive} />);
    act(() => {
      magasinCourant!.mettreAJour({ panier: { P01: 1 } });
    });
    fireEvent.click(screen.getByText('Envoyer la commande'));
    const envoyee = [...magasinCourant!.etat.commandes].sort((a, b) => b.id.localeCompare(a.id))[0];
    expect(envoyee.statut).toBe('en_attente');
    cleanup();

    rendreEcran((m) => <AccueilAdmin magasin={m} />);
    const carte = screen.getByText(/Nouvelles commandes reçues/).closest('.carte')! as HTMLElement;
    expect(carte.textContent).toContain(envoyee.id);
    const ligne = within(carte).getByText(envoyee.id).closest('li')! as HTMLElement;
    fireEvent.click(within(ligne).getByText('Prendre acte'));
    expect(await screen.findByText(new RegExp(`Commande ${envoyee.id} prise en compte`))).toBeTruthy();
    cleanup();

    rendreEcran((m) => <AccueilBoutiquier magasin={m} nav={navFictive} />);
    const suivi = screen.getByText('Commande en cours').closest('.carte')! as HTMLElement;
    expect(suivi.textContent).toContain(envoyee.id);
    const etapeRecue = within(suivi).getByText('Reçue par Koroboro').closest('li')!;
    expect(etapeRecue.className).toContain('faite');
  });
});

// --- v0.5.0 : l'admin ajoute des produits sans coder -------------------------

describe('v0.5.0 — catalogue admin : ajout de produit pour toutes ou certaines boutiques', () => {
  afterEach(() => {
    localStorage.clear();
    chargerCatalogue();
  });

  test('règles du formulaire : nom, prix de vente, prix d’achat inférieur', () => {
    const base = {
      nom: 'Huile Exemple 5 L', categorie: 'Huiles', formatLivraison: 'Bidon', formatVente: '',
      prixVente: 9000, prixAchat: 7500, ventesSemaine: 3, boutiques: [] as string[],
    };
    expect(verifierNouveauProduit(base)).toBeNull();
    expect(verifierNouveauProduit({ ...base, nom: '' })).toMatch(/nom/i);
    expect(verifierNouveauProduit({ ...base, prixAchat: 9500 })).toMatch(/achat/i);
  });

  test('un produit réservé à B105 apparaît chez B105, pas chez B104 ; « toutes » = partout', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ statut: 'ok', message: 'ok' }), { status: 200 })));
    const avant = PRODUITS.length;
    rendreEcran((m) => <PrixAdmin magasin={m} />);
    fireEvent.click(screen.getByRole('button', { name: /Ajouter un produit/ }));
    fireEvent.change(screen.getByLabelText('Nom du produit'), { target: { value: 'Huile Exemple 5 L' } });
    fireEvent.change(screen.getByLabelText(/Prix de vente \(FCFA/), { target: { value: '9000' } });
    fireEvent.change(screen.getByLabelText(/Prix d’achat \(admin seul\)/), { target: { value: '7500' } });
    fireEvent.click(screen.getByLabelText('Seulement certaines boutiques'));
    fireEvent.click(screen.getByLabelText(/Boutique Exemple #105/));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Ajouter au catalogue' }));
    });
    expect(screen.getByText(/ajouté au catalogue/)).toBeTruthy();
    expect(PRODUITS.length).toBe(avant + 1);
    const cree = PRODUITS[PRODUITS.length - 1];
    expect(cree.nom).toBe('Huile Exemple 5 L');
    expect(cree.boutiques).toEqual(['B105']);
    expect(produitsDeLaBoutique('B105').some((p) => p.id === cree.id)).toBe(true);
    expect(produitsDeLaBoutique('B104').some((p) => p.id === cree.id)).toBe(false);
    // Il part au serveur par la file de synchronisation (action « produit »).
    const action = magasinCourant!.etat.file.find((a) => a.type === 'produit');
    expect(action?.charge).toMatchObject({ produitId: cree.id, boutiques: ['B105'], prixVente: 9000 });
    // Survit au redémarrage (sauvegarde locale).
    chargerCatalogue();
    expect(PRODUITS.some((p) => p.id === cree.id)).toBe(true);

    // Un produit pour toutes les boutiques est visible partout.
    const tous = ajouterProduit({
      nom: 'Savon Exemple', categorie: 'Hygiène', formatLivraison: 'Carton', formatVente: '',
      prixVente: 6000, prixAchat: 5000, ventesSemaine: 2, boutiques: [],
    });
    expect(estVisible(tous, 'B104')).toBe(true);
    expect(estVisible(tous, 'B109')).toBe(true);
    expect(pastilleStock(tous, 0).label).toMatch(/Nouveau/);
  });

  test('refus clair si « certaines boutiques » sans aucune case cochée', () => {
    rendreEcran((m) => <PrixAdmin magasin={m} />);
    const avant = PRODUITS.length;
    fireEvent.click(screen.getByRole('button', { name: /Ajouter un produit/ }));
    fireEvent.change(screen.getByLabelText('Nom du produit'), { target: { value: 'Thé Exemple' } });
    fireEvent.change(screen.getByLabelText(/Prix de vente \(FCFA/), { target: { value: '3000' } });
    fireEvent.change(screen.getByLabelText(/Prix d’achat \(admin seul\)/), { target: { value: '2000' } });
    fireEvent.click(screen.getByLabelText('Seulement certaines boutiques'));
    fireEvent.click(screen.getByRole('button', { name: 'Ajouter au catalogue' }));
    expect(screen.getByRole('alert').textContent).toMatch(/Cochez au moins une boutique/);
    expect(PRODUITS.length).toBe(avant);
  });
});

// --- Phase 2 : modifier toute la fiche d'un produit, le retirer, le remettre ---

describe('phase 2 — catalogue admin : modification complète et retrait', () => {
  afterEach(() => {
    localStorage.clear();
    chargerCatalogue();
  });

  function ouvrirLigne(nom: string) {
    const entete = screen.getAllByRole('button').find((b) => b.className === 'entete-ligne-catalogue' && b.textContent?.includes(nom));
    fireEvent.click(entete!);
  }

  test('l’admin change le nom, le type, le format et les boutiques d’un produit de la graine', () => {
    rendreEcran((m) => <PrixAdmin magasin={m} />);
    const riz = PRODUITS.find((p) => p.id === 'P01')!;
    ouvrirLigne(riz.nom);
    fireEvent.click(screen.getByRole('button', { name: 'Modifier la fiche' }));
    fireEvent.change(screen.getByLabelText('Nom du produit'), { target: { value: 'Riz parfumé Exemple 25 kg' } });
    fireEvent.change(screen.getByLabelText('Vendu en boutique'), { target: { value: 'au kilo' } });
    fireEvent.change(screen.getByLabelText('Ventes estimées par semaine'), { target: { value: '10' } });
    fireEvent.click(screen.getByLabelText('Seulement certaines boutiques'));
    fireEvent.click(screen.getByLabelText(/Boutique Exemple #109/));
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer la fiche' }));
    expect(screen.getByRole('status').textContent).toMatch(/Riz parfumé Exemple 25 kg/);
    const maj = PRODUITS.find((p) => p.id === 'P01')!;
    expect(maj.nom).toBe('Riz parfumé Exemple 25 kg');
    expect(maj.formatVente).toBe('au kilo');
    expect(maj.ventes14j).toBe(20);
    expect(maj.boutiques).toEqual(['B109']);
    expect(produitsDeLaBoutique('B104').some((p) => p.id === 'P01')).toBe(false);
    expect(magasinCourant!.etat.file.find((a) => a.type === 'produit_modif')?.charge).toMatchObject({ produitId: 'P01', boutiques: ['B109'] });
    // Garde la modification au redémarrage.
    chargerCatalogue();
    expect(PRODUITS.find((p) => p.id === 'P01')?.nom).toBe('Riz parfumé Exemple 25 kg');
  });

  test('nom déjà pris -> refus clair, rien n’est changé', () => {
    rendreEcran((m) => <PrixAdmin magasin={m} />);
    const [a, b] = PRODUITS;
    ouvrirLigne(a.nom);
    fireEvent.click(screen.getByRole('button', { name: 'Modifier la fiche' }));
    fireEvent.change(screen.getByLabelText('Nom du produit'), { target: { value: b.nom } });
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer la fiche' }));
    expect(screen.getByRole('alert').textContent).toMatch(/déjà ce nom/);
    expect(PRODUITS.find((p) => p.id === a.id)?.nom).toBe(a.nom);
  });

  test('retrait avec confirmation : le produit disparaît pour tous, puis « Remettre » le rend', () => {
    rendreEcran((m) => <PrixAdmin magasin={m} />);
    const cible = PRODUITS.find((p) => p.id === 'P02')!;
    const avant = PRODUITS.length;
    ouvrirLigne(cible.nom);
    fireEvent.click(screen.getByRole('button', { name: 'Retirer du catalogue' }));
    // Rien n'est retiré avant la confirmation.
    expect(PRODUITS.length).toBe(avant);
    fireEvent.click(screen.getByRole('button', { name: 'Oui, retirer' }));
    expect(PRODUITS.length).toBe(avant - 1);
    expect(produitsDeLaBoutique('B104').some((p) => p.id === 'P02')).toBe(false);
    expect(PRODUITS_RETIRES.map((p) => p.id)).toContain('P02');
    expect(screen.getByText(/Produits retirés \(1\)/)).toBeTruthy();
    expect(magasinCourant!.etat.file.find((a) => a.type === 'produit_retrait')?.charge).toEqual({ produitId: 'P02', retire: true });
    fireEvent.click(screen.getByRole('button', { name: 'Remettre' }));
    expect(PRODUITS.some((p) => p.id === 'P02')).toBe(true);
    expect(PRODUITS_RETIRES).toHaveLength(0);
  });
});

// --- 0.5.0 : fiabilisation du flux admin + graphiques « Ventes & stock » ---

describe('v0.5.0 : statut « Nouveau » unifié (accueil / inventaire / temps réel)', () => {
  afterEach(() => {
    localStorage.clear();
    chargerCatalogue();
  });

  function ajouterTheNouveau(boutiques: string[] = []) {
    return ajouterProduit({
      nom: 'Thé Exemple Nouveau', categorie: 'Boissons', formatLivraison: 'Carton', formatVente: '',
      prixVente: 2500, prixAchat: 2000, ventesSemaine: 2, boutiques,
    });
  }

  test('helpers : même pastille « Nouveau » côté boutiquier et côté admin, jamais en rupture', () => {
    rendreEcran((m) => <AccueilAdmin magasin={m} />);
    const ctx = {
      commandes: magasinCourant!.etat.commandes,
      stocksB104: magasinCourant!.etat.stocks,
      creditsB104: magasinCourant!.etat.credits,
    };
    const invAvant = inventaireBoutique('B104', ctx.stocksB104, magasinCourant!.etat.ventesJour);
    const perfAvant = performanceBoutique('B104', ctx);

    const nouveau = ajouterTheNouveau();
    expect(estNouveauProduit(nouveau, 0)).toBe(true);
    expect(estNouveauProduit(nouveau, 3)).toBe(false);
    expect(pastilleStock(nouveau, 0).label).toBe('Nouveau — pas encore en stock');
    expect(pastilleStockBoutique('B104', nouveau, 0).label).toBe('Nouveau — pas encore en stock');
    // Un produit de la graine, stock 0 : toujours « En rupture » (pas de confusion).
    const riz = PRODUITS.find((p) => p.id === 'P01')!;
    expect(pastilleStockBoutique('B104', riz, 0).label).toMatch(/En rupture/);
    // Inventaire et performances B104 : en alerte (ambre), jamais en rupture.
    const invApres = inventaireBoutique('B104', ctx.stocksB104, magasinCourant!.etat.ventesJour);
    const ligne = invApres.lignes.find((l) => l.produitId === nouveau.id)!;
    expect(ligne.pastilleLabel).toBe('Nouveau — pas encore en stock');
    expect(ligne.alerte).toBe('ambre');
    expect(invApres.nbRuptures).toBe(invAvant.nbRuptures);
    expect(invApres.nbAlertes).toBe(invAvant.nbAlertes + 1);
    const perfApres = performanceBoutique('B104', ctx);
    expect(perfApres.nbRuptures).toBe(perfAvant.nbRuptures);
    expect(perfApres.nbAlertes).toBe(perfAvant.nbAlertes + 1);
    // Alertes par quartier : le nouveau produit est « à surveiller », pas en rupture.
    const alertes = alertesRuptureParQuartier(magasinCourant!.boutiques);
    expect(alertes.flatMap((a) => a.aSurveiller)).toContain('Thé Exemple Nouveau');
    expect(alertes.flatMap((a) => a.ruptures)).not.toContain('Thé Exemple Nouveau');
  });

  test('accueil boutiquier : le « Nouveau » compte en « À surveiller », jamais en « Urgent »', () => {
    rendreEcran((m) => <AccueilBoutiquier magasin={m} nav={navFictive} />);
    const resume = document.querySelector('.resume-stock')!;
    const ambreAvant = Number(resume.querySelector('.resume-ambre strong')!.textContent);
    const rougeAvant = Number(resume.querySelector('.resume-rouge strong')!.textContent);
    cleanup();
    ajouterTheNouveau();
    rendreEcran((m) => <AccueilBoutiquier magasin={m} nav={navFictive} />);
    const resumeApres = document.querySelector('.resume-stock')!;
    expect(Number(resumeApres.querySelector('.resume-ambre strong')!.textContent)).toBe(ambreAvant + 1);
    expect(Number(resumeApres.querySelector('.resume-rouge strong')!.textContent)).toBe(rougeAvant);
  });

  test('inventaire boutiquier : la ligne du nouveau produit porte la pastille « Nouveau »', () => {
    ajouterTheNouveau();
    rendreEcran((m) => <MonInventaire magasin={m} nav={navFictive} />);
    const cartes = screen.getAllByText('Thé Exemple Nouveau');
    const carteStock = cartes
      .map((el) => el.closest('.carte'))
      .find((c) => c?.textContent?.includes('Nouveau — pas encore en stock'));
    expect(carteStock).toBeTruthy();
  });

  test('temps réel admin : la fiche boutique affiche « Nouveau — 0 » et la pastille', () => {
    ajouterTheNouveau();
    rendreEcran((m) => <BoutiquesAdmin magasin={m} />);
    ouvrirFiche(0);
    expect(screen.getByText('Thé Exemple Nouveau — 0')).toBeTruthy();
    expect(screen.getAllByText('Nouveau — pas encore en stock').length).toBeGreaterThan(0);
  });

  test('tableau de bord admin : le KPI « Alertes rupture » ne compte pas le « Nouveau » en rupture', () => {
    rendreEcran((m) => <AccueilAdmin magasin={m} />);
    const nb = (re: RegExp) => Number(screen.getByText(re).textContent!.match(/^(\d+)/)![1]);
    const survAvant = nb(/produit\(s\) à surveiller/);
    const ruptAvant = nb(/en rupture de stock/);
    cleanup();
    ajouterTheNouveau();
    rendreEcran((m) => <AccueilAdmin magasin={m} />);
    expect(nb(/produit\(s\) à surveiller/)).toBe(survAvant + 1);
    expect(nb(/en rupture de stock/)).toBe(ruptAvant);
  });

  test('donut « Santé du stock » : total = produits visibles, le « Nouveau » est à surveiller', () => {
    rendreEcran((m) => <AccueilAdmin magasin={m} />);
    const lire = () => {
      const donut = screen.getByText('Santé du stock du réseau (EXEMPLE)').closest('.carte')!;
      const label = donut.querySelector('svg')!.getAttribute('aria-label')!;
      const m = label.match(/(\d+) stocks sur (\d+) en stock, (\d+) à surveiller, (\d+) en rupture/)!;
      return { ok: Number(m[1]), total: Number(m[2]), surveiller: Number(m[3]), ruptures: Number(m[4]) };
    };
    const avant = lire();
    // Total attendu = somme des produits visibles par boutique (plus 16 codé en dur).
    const attendu = magasinCourant!.boutiques.reduce(
      (s, b) => s + PRODUITS.filter((p) => estVisible(p, b.id)).length,
      0,
    );
    expect(avant.total).toBe(attendu);
    cleanup();
    ajouterTheNouveau();
    rendreEcran((m) => <AccueilAdmin magasin={m} />);
    const apres = lire();
    expect(apres.total).toBe(avant.total + 5); // visible par les 5 boutiques
    expect(apres.surveiller).toBe(avant.surveiller + 1); // compté en alerte pour B104
    expect(apres.ruptures).toBe(avant.ruptures); // jamais en rupture
    // Le « OK » gagne 4 : les 4 autres boutiques n'ont pas de stock déclaré
    // pour ce produit, le donut les compte en OK (comportement préexistant).
    expect(apres.ok).toBe(avant.ok + 4);
  });
});

describe('v0.5.0 : validations alignées et quantité recommandée par boutique', () => {
  afterEach(() => {
    localStorage.clear();
    chargerCatalogue();
  });

  test('validation alignée : vente ≥ 1 000 F, achat < vente, nom ≥ 3 lettres', () => {
    const base = {
      nom: 'Huile Exemple 5 L', categorie: 'Huiles', formatLivraison: 'Bidon', formatVente: '',
      prixVente: 9000, prixAchat: 7500, ventesSemaine: 3, boutiques: [] as string[],
    };
    expect(verifierNouveauProduit(base)).toBeNull();
    // Vente < 1 000 F refusée (avant : 100 F suffisaient sur mobile).
    expect(verifierNouveauProduit({ ...base, prixVente: 500 })).toMatch(/1 000/);
    expect(verifierNouveauProduit({ ...base, prixVente: 999 })).toMatch(/1 000/);
    expect(verifierNouveauProduit({ ...base, prixVente: 1000, prixAchat: 900 })).toBeNull();
    // Achat égal à la vente refusé (avant : accepté sur mobile, 400 côté serveur).
    expect(verifierNouveauProduit({ ...base, prixAchat: 9000 })).toMatch(/achat/i);
    expect(verifierNouveauProduit({ ...base, prixAchat: 8999 })).toBeNull();
    // Nom trop court refusé (2 lettres).
    expect(verifierNouveauProduit({ ...base, nom: 'Th' })).toMatch(/nom/i);
    expect(verifierNouveauProduit({ ...base, nom: 'Thé' })).toBeNull();
  });

  test('quantiteRecommandee : consommation propre à chaque boutique (plus celle de B104)', () => {
    const riz = PRODUITS.find((p) => p.id === 'P01')!;
    // Riz : 14 ventes / 14 j à B104, 16 à B109, 11 à B105 (EXEMPLE).
    expect(quantiteRecommandee('B104', riz, 0)).toBe(7);
    expect(quantiteRecommandee('B109', riz, 0)).toBe(8);
    expect(quantiteRecommandee('B105', riz, 0)).toBe(6);
    expect(quantiteRecommandee('B104', riz, 3)).toBe(4);
    expect(quantiteRecommandee('B109', riz, 3)).toBe(5);
    // Stock suffisant : rien à commander.
    expect(quantiteRecommandee('B104', riz, 20)).toBe(0);
  });
});

describe('v0.5.0 : confirmation après ajout, raccourci et filtre « Voir comme »', () => {
  afterEach(() => {
    localStorage.clear();
    chargerCatalogue();
  });

  async function ajouterHuileB105() {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ statut: 'ok', message: 'ok' }), { status: 200 })));
    fireEvent.click(screen.getByRole('button', { name: /Ajouter un produit/ }));
    fireEvent.change(screen.getByLabelText('Nom du produit'), { target: { value: 'Huile Exemple 5 L' } });
    fireEvent.change(screen.getByLabelText(/Prix de vente \(FCFA/), { target: { value: '9000' } });
    fireEvent.change(screen.getByLabelText(/Prix d’achat \(admin seul\)/), { target: { value: '7500' } });
    fireEvent.click(screen.getByLabelText('Seulement certaines boutiques'));
    fireEvent.click(screen.getByLabelText(/Boutique Exemple #105/));
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Ajouter au catalogue' }));
    });
  }

  test('confirmation après ajout : boutiques concernées + bouton « Allouer le stock de départ »', async () => {
    let alloue: string | null = null;
    rendreEcran((m) => <PrixAdmin magasin={m} onAllouerStock={(id) => { alloue = id; }} />);
    await ajouterHuileB105();
    const carte = screen.getByText(/Huile Exemple 5 L ajouté au catalogue/).closest('.carte-ajout')!;
    expect(within(carte).getByText(/Visible par : 1 boutique/)).toBeTruthy();
    expect(within(carte).getByText('Boutique Exemple #105')).toBeTruthy();
    expect(within(carte).getByText('Nouveau — pas encore en stock')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Allouer le stock de départ' }));
    expect(alloue).toBe('B105');
  });

  test('filtre « Voir comme » : un produit réservé à B105 disparaît de la vue B104', async () => {
    rendreEcran((m) => <PrixAdmin magasin={m} />);
    await ajouterHuileB105();
    const lignesProduit = () =>
      screen.getAllByRole('button').filter((b) => b.className === 'entete-ligne-catalogue' && b.textContent?.includes('Huile Exemple 5 L'));
    expect(lignesProduit()).toHaveLength(1); // vue « Toutes les boutiques »
    fireEvent.click(screen.getByRole('button', { name: '#105' }));
    expect(lignesProduit()).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: '#104' }));
    expect(lignesProduit()).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: 'Toutes les boutiques' }));
    expect(lignesProduit()).toHaveLength(1);
  });

  test('raccourci « + Ajouter un produit » : le tableau de bord ouvre le formulaire d’ajout', () => {
    let demande = false;
    // La carte « À traiter aujourd’hui » n’existe que si onNaviguer est fourni.
    rendreEcran((m) => <AccueilAdmin magasin={m} onNaviguer={() => {}} onAjouterProduit={() => { demande = true; }} />);
    fireEvent.click(screen.getByRole('button', { name: '+ Ajouter un produit' }));
    expect(demande).toBe(true);
    cleanup();
    // PrixAdmin avec ouvrirAjout : le formulaire est ouvert dès le montage.
    rendreEcran((m) => <PrixAdmin magasin={m} ouvrirAjout />);
    expect(screen.getByLabelText('Nom du produit')).toBeTruthy();
  });
});

describe('v0.5.0 : graphiques « Ventes & stock » (vues A + E + D, défaut D)', () => {
  afterEach(() => {
    localStorage.clear();
    chargerCatalogue();
  });

  test('vue par défaut D, vues A et E accessibles', () => {
    rendreEcran((m) => <AccueilAdmin magasin={m} />);
    expect(screen.getByText('Ventes & stock (EXEMPLE)')).toBeTruthy();
    // Vue par défaut : D — une mini-carte par boutique, 5 produits urgents.
    expect(screen.getByRole('button', { name: 'Stock par boutique' }).className).toMatch(/active/);
    expect(document.querySelectorAll('.mini-carte-stock').length).toBe(5);
    expect(screen.getAllByText(/Voir tout \(\d+ produits\)/).length).toBe(5);
    // Vue A : ventes par boutique, bascule FCFA/unités, total réseau.
    fireEvent.click(screen.getByRole('button', { name: 'Par boutique' }));
    const section = screen.getByText('Ventes & stock (EXEMPLE)').closest('.graphiques-admin')!;
    expect(within(section).getByText('Total réseau (toutes boutiques)')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'En FCFA' }).className).toMatch(/active/);
    fireEvent.click(screen.getByRole('button', { name: 'En unités' }));
    expect(screen.getByRole('button', { name: 'En unités' }).className).toMatch(/active/);
    // Vue E : ventes par produit, détail par boutique au tap.
    fireEvent.click(screen.getByRole('button', { name: 'Par produit' }));
    expect(screen.getByText(/Unités vendues au détail sur 14 jours/)).toBeTruthy();
    fireEvent.click(screen.getAllByText('Voir le détail par boutique')[0]);
    expect(screen.getByText('Masquer le détail par boutique')).toBeTruthy();
  });
});
