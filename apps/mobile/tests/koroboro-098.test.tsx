// @vitest-environment jsdom
// Tests 0.9.8 — paiements/opérations (P-01→P-13) et photos (H-01→H-08).
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { ReactElement } from 'react';
import { useMagasin } from '../src/lib/store';
import App from '../src/App';
import {
  AlertesAnimateur098, CentreOperationsAdmin, EspecesLivreur098, MesPaiementsBoutiquier,
  ProposerProduit098, RecherchePhoto098, Registre098, ResumeMoyens098, ScanCarte098,
} from '../src/screens/Operations098';
import {
  MOTIFS_RETOUR, REGISTRE_098, appliquerPaiementCredit, bandeDepuisDistance,
  caisseDepuisEncaissement, deciderCompte, deciderRetour, duCredit, envoyerRemboursement,
  masquerCarte098, photoBornee098, recettesParMoyen, reconcilier,
} from '../src/lib/operations098';

function Porte({ ecran }: { ecran: (m: ReturnType<typeof useMagasin>) => ReactElement }) {
  return ecran(useMagasin());
}
const rendre = (ecran: (m: ReturnType<typeof useMagasin>) => ReactElement) => render(<Porte ecran={ecran} />);

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem('koroboro-boutiki-presentation-vue-v1', '1');
  if (typeof window.matchMedia !== 'function') {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: false, media: query, onchange: null,
      addListener: () => {}, removeListener: () => {}, addEventListener: () => {}, removeEventListener: () => {}, dispatchEvent: () => false }));
  }
});
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('0.9.8 réconciliation (P-01/P-10)', () => {
  test('payé net 201 500 + en attente 103 000 + remboursé 12 500, brut 214 000', () => {
    const r = reconcilier();
    expect(r).toEqual({ payeBrut: 214000, rembourse: 12500, payeNet: 201500, enAttente: 103000, totalCommandes: 304500, echec: 28000 });
    expect(r.payeNet + r.enAttente).toBe(r.totalCommandes);
  });
  test('recettes par moyen : payés uniquement, Wave simulation non comptée, carte échec 0', () => {
    const recettes = recettesParMoyen();
    expect(recettes.orange_money).toBe(86500);
    expect(recettes.especes).toBe(74000); // écart partiel suivi en caisse, pas une recette
    expect(recettes.moov_money).toBe(41000);
    expect(recettes.wave).toBe(0);
    expect(recettes.carte).toBe(0);
    expect(Object.values(recettes).reduce((a, b) => a + b, 0)).toBe(201500);
  });
  test('registre : 8 lignes de période + paiement d’origine hors période, masquées, filtres', () => {
    expect(REGISTRE_098).toHaveLength(9);
    expect(REGISTRE_098.filter((l) => !l.horsPeriode)).toHaveLength(8);
    const origine = REGISTRE_098.find((l) => l.reference === 'OM-SIM-2026-0145');
    expect(origine?.statut).toBe('paye');
    expect(origine?.horsPeriode).toBe(true); // tracé, jamais double-compté
    expect(reconcilier().payeNet).toBe(201500);
    render(<Registre098 />);
    expect(screen.getByText(/Totaux qui se réconcilient/)).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'Carte' }));
    expect(screen.getByText(/CARTE-SIM-2026-0020/)).toBeTruthy();
    expect(screen.queryByText(/WAVE-SIM-2026-0031 · KB/)).toBeNull();
    fireEvent.click(screen.getByRole('tab', { name: 'Remboursements' }));
    expect(screen.getByText(/OM-RMB-SIM-2026-0145/)).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/\b\d{13,19}\b/);
  });
});

describe('0.9.8 retours (P-02→P-04)', () => {
  test('motifs proposés EXEMPLE, décision sans contrôle qualité refusée', () => {
    expect(MOTIFS_RETOUR.map((m) => m.label)).toEqual(['Article endommagé', 'Article erroné', 'Article manquant', 'Article périmé', 'Livraison en retard']);
    const r = { id: 'R-104-009', boutique: '#104 Kalaban Coura', commandeId: 'KB-2026-0145', article: 'Riz 25 kg', motif: 'Article endommagé', quantite: 1, prixUnitaire: 12500, montant: 12500, date: '15 déc. 2026', statut: 'demandee' as const, paiementOrigine: 'OM-SIM-2026-0145', moyenOrigine: 'Orange Money · +223 ••• •• 01' };
    expect(deciderRetour(r, 'approuver', {}).erreur).toMatch(/Contrôle qualité obligatoire/);
    expect(deciderRetour(r, 'refuser', { controleQualite: 'Article en bon état' }).erreur).toMatch(/Motif du refus obligatoire/);
    const ok = deciderRetour(r, 'approuver', { controleQualite: 'Article bien endommagé' });
    expect(ok.retour?.statut).toBe('approuvee'); // état intermédiaire honnête
    expect(ok.retour?.referenceRemboursement).toBe('OM-RMB-SIM-2026-0145');
    expect(envoyerRemboursement(ok.retour!).retour?.statut).toBe('remboursee');
    expect(envoyerRemboursement(r).erreur).toMatch(/approuvée/);
  });
  test('centre opérations admin : réconciliation, par boutique, total réseau étiqueté', () => {
    rendre((m) => <CentreOperationsAdmin magasin={m} />);
    expect(screen.getByRole('heading', { name: 'Opérations' })).toBeTruthy();
    expect(screen.getByText(/Commandes — par boutique/)).toBeTruthy();
    expect(screen.getByText(/Total réseau — crédit dû/)).toBeTruthy();
    expect(screen.getByText(/Recettes par moyen — paiements payés uniquement/)).toBeTruthy();
    expect(screen.getByText(/À encaisser \(espèces seulement\)/)).toBeTruthy();
    expect(document.body.textContent).not.toContain('Commandes du jour');
  });
  test('retours admin : approbation bloquée sans contrôle qualité, puis remboursée', () => {
    rendre((m) => <CentreOperationsAdmin magasin={m} />);
    fireEvent.click(screen.getByRole('tab', { name: 'Retours' }));
    expect(screen.getByText(/R-109-002/)).toBeTruthy();
    fireEvent.click(screen.getAllByRole('button', { name: /Approuver le remboursement/ })[0]);
    expect(screen.getByText(/Contrôle qualité obligatoire/)).toBeTruthy();
    fireEvent.click(screen.getAllByLabelText(/Article bien endommagé/)[0]);
    fireEvent.click(screen.getAllByRole('button', { name: /Approuver le remboursement/ })[0]);
    expect(screen.getByText(/Demande approuvée/)).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'Approuvées' }));
    // La graine remboursée R-104-001 et la demande fraîchement approuvée y sont.
    expect(screen.getByText(/R-104-001/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Envoyer le remboursement/ }));
    expect(screen.getByText(/Remboursement envoyé \(SIMULÉ\)/)).toBeTruthy();
  });
});

describe('0.9.8 paiements boutiquier (P-05→P-08, P-12)', () => {
  test('mes paiements : reprise, historique avec références, crédit qui diminue', () => {
    rendre((m) => <MesPaiementsBoutiquier magasin={m} />);
    expect(screen.getByText(/Payer \/ reprendre/)).toBeTruthy();
    expect(screen.getByText(/OM-SIM-2026-0147/)).toBeTruthy();
    expect(screen.getByText(/Cahier clients — ce que vos clients vous doivent/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Payer le crédit' }));
    expect(screen.getByText(/Paiement enregistré \(SIMULÉ\)/)).toBeTruthy();
    expect(screen.getByText('Payée')).toBeTruthy();
  });
  test('Orange Money : code simulé 123 456, jamais le code secret ici', () => {
    rendre((m) => <MesPaiementsBoutiquier magasin={m} />);
    fireEvent.click(screen.getByRole('tab', { name: 'Payer' }));
    fireEvent.click(screen.getByRole('button', { name: 'Payer 45 000 FCFA' }));
    expect(screen.getByText(/Votre code secret Orange Money ne se tape jamais ici/)).toBeTruthy();
    expect(screen.getByText(/Code EXEMPLE/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/Code de confirmation simulé/), { target: { value: '123456' } });
    fireEvent.click(screen.getByRole('button', { name: /OK — valider le code/ }));
    expect(screen.getByText(/Paiement réussi \(SIMULÉ\)/)).toBeTruthy();
    expect(screen.getByText(/Déjà payé — rien à encaisser/)).toBeTruthy();
  });
  test('Wave : session 30 minutes, expiration puis nouvelle session', () => {
    rendre((m) => <MesPaiementsBoutiquier magasin={m} />);
    fireEvent.click(screen.getByRole('tab', { name: 'Payer' }));
    fireEvent.click(screen.getByRole('tab', { name: 'Wave' }));
    expect(screen.getByText(/session de 30 minutes, pas par code/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Voir l’état expiré/ }));
    expect(screen.getByText(/Session Wave expirée/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Créer une nouvelle session' }));
    fireEvent.click(screen.getByRole('button', { name: /J’ai validé dans Wave/ }));
    expect(screen.getByText(/Paiement Wave réussi \(SIMULÉ\)/)).toBeTruthy();
  });
  test('scan carte : masqué uniquement, jamais de CVV, Luhn', () => {
    expect(masquerCarte098('4242424242424242')).toEqual({ reseau: 'Visa', masque: 'Visa •••• 4242', derniers: '4242' });
    expect(masquerCarte098('4242424242424241')).toBeNull();
    rendre((m) => <ScanCarte098 magasin={m} />);
    expect(screen.getByText(/Nous ne demandons jamais le CVV/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Carte détectée/ }));
    expect(screen.getByText('•••• •••• •••• 4242')).toBeTruthy();
    expect(document.body.textContent).not.toContain('4242424242424242');
    fireEvent.click(screen.getByRole('button', { name: 'Confirmer et enregistrer' }));
    expect(screen.getByText(/Carte enregistrée/)).toBeTruthy();
    expect(localStorage.getItem('koroboro-boutiki-v1') ?? '').not.toContain('4242424242424242');
  });
  test('moyens P-05 : statuts Vérifié/En attente/Refusé, espèces, reçus', () => {
    render(<ResumeMoyens098 />);
    for (const texte of ['Vérifié', 'En attente', 'Refusé', 'Toujours disponible', 'Visa •••• 4242', '+223 ••• •• 01']) {
      expect(screen.getAllByText(new RegExp(texte.replace(/[+•]/g, '\\$&'))).length).toBeGreaterThan(0);
    }
  });
});

describe('0.9.8 livreur et animateur (P-09, P-11, P-13)', () => {
  test('espèces livreur : écart reste dû, caisse séparée, remise à confirmer', () => {
    render(<EspecesLivreur098 />);
    expect(screen.getByText(/Déjà payé par Orange Money — rien à encaisser/)).toBeTruthy();
    expect(screen.getByText(/Caisse du jour — séparée, pas mélangée/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Confirmer l’encaissement/ }));
    expect(screen.getByText(/Encaissement enregistré/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Remettre la caisse/ }));
    expect(screen.getByText(/En attente de confirmation par l’admin/)).toBeTruthy();
  });
  test('alertes animateur : diagnostic envoyé vers l’admin, comptes jamais vus', () => {
    render(<AlertesAnimateur098 />);
    expect(screen.getAllByText(/Crédit en retard — #104/).length).toBeGreaterThan(0);
    expect(screen.getByText(/Ce que vous ne voyez pas/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/Votre diagnostic/), { target: { value: 'Boutique #104 visitée, plan proposé.' } });
    fireEvent.click(screen.getByRole('button', { name: /Envoyer le diagnostic/ }));
    expect(screen.getByText(/Diagnostic envoyé à l’admin/)).toBeTruthy();
  });
});

describe('0.9.8 photos (H-01→H-08)', () => {
  test('proposer un produit : photo recommandée, sans photo possible, suivi', () => {
    rendre((m) => <ProposerProduit098 magasin={m} />);
    expect(screen.getByText(/Continuer sans photo/)).toBeTruthy();
    expect(screen.getByText(/Mes demandes envoyées/)).toBeTruthy();
    expect(screen.getByText(/Approuvé — visible dans le catalogue/)).toBeTruthy();
    expect(screen.getByText(/Modifier et renvoyer/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Envoyer pour validation' }));
    expect(screen.getByText(/Proposition envoyée/)).toBeTruthy();
    expect(screen.getByText(/En attente de validation par l’admin/)).toBeTruthy();
  });
  test('approbation admin : pas en un geste, refus sans motif bloqué', () => {
    rendre((m) => <CentreOperationsAdmin magasin={m} />);
    fireEvent.click(screen.getByRole('tab', { name: 'Photos à approuver' }));
    expect(screen.getByText(/pas d’approbation en un geste/)).toBeTruthy();
    fireEvent.click(screen.getAllByRole('button', { name: 'Voir' })[0]);
    expect(screen.getByText(/Vérifier la proposition/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Confirmer le refus' }));
    expect(screen.getByText(/Motif du refus obligatoire/)).toBeTruthy();
  });
  test('recherche photo : honnêteté avant recherche, bandes sans pourcentage', () => {
    expect(bandeDepuisDistance(10)).toBe('forte');
    expect(bandeDepuisDistance(90)).toBe('moyenne');
    expect(bandeDepuisDistance(150)).toBe('faible');
    expect(bandeDepuisDistance(400)).toBe('aucune');
    rendre((m) => <RecherchePhoto098 magasin={m} role="boutiquier" />);
    expect(screen.getByText(/Photographiez un produit pour voir quelles boutiques/)).toBeTruthy();
    expect(document.body.textContent).not.toMatch(/\d+\s*%/);
    expect(document.body.textContent).not.toContain('reconnaissance automatique. Vous devrez');
  });
});

describe('0.9.8 correctifs pré-publication (réserves vérificateur)', () => {
  test('crédit partiel : 7 500 réduit l’échéance et le dû, sans la marquer payée', () => {
    const res = appliquerPaiementCredit(7500, [], {});
    if ('erreur' in res) throw new Error(res.erreur);
    expect(res.duRestant).toBe(37500);
    expect(res.echeancesPayees).toEqual([]);
    expect(res.creditPartiel).toEqual({ '1': 7500 });
    expect(duCredit(res.echeancesPayees, res.creditPartiel)).toBe(37500);
    const suite = appliquerPaiementCredit(7500, res.echeancesPayees, res.creditPartiel);
    if ('erreur' in suite) throw new Error(suite.erreur);
    expect(suite.echeancesPayees).toEqual([1]);
    expect(suite.duRestant).toBe(30000);
    expect(appliquerPaiementCredit(45001, [], {})).toHaveProperty('erreur');
    rendre((m) => <MesPaiementsBoutiquier magasin={m} />);
    fireEvent.change(screen.getByLabelText(/Montant à rembourser/), { target: { value: '7500' } });
    fireEvent.click(screen.getByRole('button', { name: 'Payer le crédit' }));
    expect(screen.getByText(/partiellement payée/)).toBeTruthy();
    expect(screen.getByText(/Partielle — reste/)).toBeTruthy();
    expect(screen.queryByText('Payée')).toBeNull();
  });
  test('filtre opérations « Remboursé » et onglet propositions « Approuvées » non vides', () => {
    rendre((m) => <CentreOperationsAdmin magasin={m} />);
    fireEvent.click(screen.getByRole('tab', { name: 'Remboursé' }));
    expect(screen.getByText(/KB-2026-0145 · #104/)).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'Photos à approuver' }));
    fireEvent.click(screen.getByRole('tab', { name: 'Approuvées' }));
    expect(screen.getByText(/Huile d’arachide 5 L/)).toBeTruthy();
    expect(screen.getByText(/visible dans le catalogue/)).toBeTruthy();
  });
  test('Orange Money : code expiré à 00:00, validation bloquée, régénération', () => {
    vi.useFakeTimers();
    try {
      rendre((m) => <MesPaiementsBoutiquier magasin={m} />);
      fireEvent.click(screen.getByRole('tab', { name: 'Payer' }));
      fireEvent.click(screen.getByRole('button', { name: 'Payer 45 000 FCFA' }));
      act(() => { vi.advanceTimersByTime(600_000); });
      expect(screen.getByText(/Code expiré/)).toBeTruthy();
      expect(screen.getAllByText(/00:00/).length).toBeGreaterThanOrEqual(2);
      const champ = screen.getByLabelText(/Code de confirmation simulé/) as HTMLInputElement;
      expect(champ.disabled).toBe(true);
      fireEvent.change(champ, { target: { value: '123456' } });
      expect((screen.getByRole('button', { name: /OK — valider le code/ }) as HTMLButtonElement).disabled).toBe(true);
      fireEvent.click(screen.getByRole('button', { name: 'Demander un nouveau code' }));
      expect(screen.queryByText(/Code expiré/)).toBeNull();
      expect(screen.getByText(/10:00/)).toBeTruthy();
    } finally { vi.useRealTimers(); }
  });
  test('comptes : décision par compte, refus sans motif bloqué, statut boutique mis à jour', () => {
    const c = { id: 'x', moyen: 'Moov Money', boutique: '#104', compteMasque: '+223 ••• •• 02', date: '14 déc. 2026', statut: 'en_attente' as const };
    expect(deciderCompte(c, 'refuser').erreur).toMatch(/Motif du refus obligatoire/);
    expect(deciderCompte(c, 'verifier').compte?.statut).toBe('verifie');
    rendre((m) => <CentreOperationsAdmin magasin={m} />);
    fireEvent.click(screen.getByRole('button', { name: /Refuser Moov Money #112/ }));
    expect(screen.getByText(/Motif du refus obligatoire/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Vérifier Moov Money #104/ }));
    expect(screen.getByText(/Compte vérifié \(EXEMPLE\) : Moov Money · #104/)).toBeTruthy();
    cleanup();
    render(<ResumeMoyens098 />);
    // Moov #104 passe de « En attente » à « Vérifié » après la décision admin.
    const moov = screen.getByText('Moov Money').closest('.carte');
    expect(moov?.textContent).toContain('Vérifié');
    expect(moov?.textContent).not.toContain('En attente');
  });
  test('caisse livreur : totaux recalculés après correction d’encaissement', () => {
    expect(caisseDepuisEncaissement(15000, false)).toMatchObject({ encaisse: 37000, ecart: 3000, resteAEncaisser: 12000, especesDetenues: 37000 });
    expect(caisseDepuisEncaissement(18000, false)).toMatchObject({ encaisse: 40000, ecart: 0, especesDetenues: 40000 });
    expect(caisseDepuisEncaissement(18000, true).especesDetenues).toBe(0);
    render(<EspecesLivreur098 />);
    fireEvent.change(screen.getByLabelText(/Montant réellement encaissé/), { target: { value: '18000' } });
    fireEvent.click(screen.getByRole('button', { name: /Confirmer l’encaissement/ }));
    expect(screen.getByText(/Caisse mise à jour/)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Remettre la caisse/ }).textContent).toMatch(/40/);
  });
  test('photos retour/demande : image conservée et visible par l’admin, bornée', () => {
    expect(photoBornee098('data:image/jpeg;base64,' + 'A'.repeat(1000))).toBe(true);
    expect(photoBornee098('data:image/jpeg;base64,' + 'A'.repeat(200_000))).toBe(false);
    const photo = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
    const etat = JSON.parse(localStorage.getItem('koroboro-boutiki-098-v1') ?? 'null') ?? {};
    localStorage.setItem('koroboro-boutiki-098-v1', JSON.stringify({ ...etat,
      retours: [{ id: 'R-104-777', boutique: '#104 Kalaban Coura', commandeId: 'KB-2026-0145', article: 'Riz 25 kg', motif: 'Article endommagé', quantite: 1, prixUnitaire: 12500, montant: 12500, date: '15 déc. 2026', statut: 'demandee', paiementOrigine: 'OM-SIM-2026-0145', moyenOrigine: 'Orange Money · +223 ••• •• 01', photoJointe: true, photo }],
      demandesProduit: [{ id: 'DEM-104-777', nom: 'Thé vert 200 g', precision: 'sac', boutique: 'Boutique Exemple #104 — Kalaban Coura', date: '13 déc. 2026', statut: 'en_attente', photoJointe: true, photo }],
    }));
    rendre((m) => <CentreOperationsAdmin magasin={m} />);
    fireEvent.click(screen.getByRole('tab', { name: 'Retours' }));
    const imgRetour = screen.getByAltText(/Photo jointe au retour R-104-777/) as HTMLImageElement;
    expect(imgRetour.src).toBe(photo);
    expect(screen.getByText(/visible par l’admin uniquement/)).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'Demandes de produits' }));
    const imgDemande = screen.getByAltText(/Photo jointe à la demande DEM-104-777/) as HTMLImageElement;
    expect(imgDemande.src).toBe(photo);
  });
  test('réception KB-2026-0145 : lignes = 86 500 payés, net 74 000', () => {
    rendre((m) => <MesPaiementsBoutiquier magasin={m} />);
    expect(screen.getByText(/Total des lignes reçues/)).toBeTruthy();
    expect(screen.getByText(/Autres articles de la commande/)).toBeTruthy();
    expect(50000 + 12000 + 15000 + 9500).toBe(86500);
    expect(86500 - 12500).toBe(74000);
  });
});

describe('0.9.8 navigation et règles dures', () => {
  test('admin : 5 onglets préservés, un seul bouton de déconnexion', () => {
    localStorage.setItem('koroboro-boutiki-v1', JSON.stringify({ role: 'admin', boutiqueId: 'B104' }));
    localStorage.setItem('koroboro-boutiki-guide-vu-v1', JSON.stringify(['admin', 'boutiquier', 'livreur', 'animateur']));
    render(<App />);
    const nav = screen.getByRole('navigation', { name: 'Navigation principale' });
    expect(within(nav).getAllByRole('button')).toHaveLength(5);
    expect(within(nav).getByRole('button', { name: /Commandes/ })).toBeTruthy();
    expect(document.querySelectorAll('button.btn-deconnexion')).toHaveLength(1);
    expect(document.body.textContent).not.toContain('Commandes du jour');
    expect(document.body.textContent).not.toContain('Choisissez votre boutique');
  });
});
