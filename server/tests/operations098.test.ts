// Tests serveur 0.9.8 — retours, remise espèces, propositions photo, secrets.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  MONTANT_098_MAX, contientSecretPaiement, deciderRetourServeur, montant098Valide,
  reconciliation098, validerImageProduit, validerRetour,
} from '../src/lib/operations098.js';

test('réconciliation EXEMPLE réconciliée', () => {
  const r = reconciliation098();
  assert.equal(r.payeNet + r.enAttente, r.totalCommandes);
  assert.equal(r.payeBrut - r.rembourse, r.payeNet);
  assert.equal(r.simulation, true);
});

test('retour : motif hors liste et secret de paiement refusés', () => {
  assert.match(validerRetour({ motif: 'Autre', quantite: 1, montant: 100, commandeId: 'KB-1', article: 'Riz' }, 'B104').erreur ?? '', /Motif/);
  assert.equal(contientSecretPaiement({ cvv: '123' }), true);
  assert.equal(contientSecretPaiement({ note: '4242424242424242' }), true);
  assert.equal(contientSecretPaiement({ note: 'Visa •••• 4242' }), false);
  const ok = validerRetour({ motif: 'Article endommagé', quantite: 1, montant: 12500, commandeId: 'KB-2026-0145', article: 'Riz 25 kg', moyenOrigine: 'Orange Money · +223 ••• •• 01', paiementOrigine: 'OM-SIM-2026-0145' }, 'B104');
  assert.equal(ok.erreur, undefined);
  assert.equal(ok.retour?.boutiqueId, 'B104');
  assert.equal(ok.retour?.photo, null);
});

test('décision retour : contrôle qualité et motif de refus obligatoires', () => {
  const base = { id: 'R-1', boutiqueId: 'B104', commandeId: 'KB-2026-0145', article: 'Riz 25 kg', motif: 'Article endommagé', quantite: 1, montant: 12500, statut: 'demandee' as const, paiementOrigine: 'OM-SIM-2026-0145', moyenOrigine: 'Orange Money · +223 ••• •• 01', simulation: true as const, photo: null };
  assert.match(deciderRetourServeur(base, { decision: 'approuver' }).erreur ?? '', /Contrôle qualité/);
  assert.match(deciderRetourServeur(base, { decision: 'refuser', controleQualite: 'Bon état' }).erreur ?? '', /Motif du refus/);
  const ok = deciderRetourServeur(base, { decision: 'approuver', controleQualite: 'Article bien endommagé' });
  assert.equal(ok.retour?.statut, 'approuvee');
  assert.equal(ok.retour?.referenceRemboursement, 'OM-RMB-SIM-2026-0145');
  assert.equal(deciderRetourServeur(ok.retour!, { decision: 'envoyer_remboursement' }).retour?.statut, 'remboursee');
  assert.match(deciderRetourServeur(base, { decision: 'envoyer_remboursement' }).erreur ?? '', /approuvée/);
});

test('image produit : data-URL bornée acceptée, jamais tronquée en silence', () => {
  assert.equal(validerImageProduit('/images/produit-01.png').valeur, '/images/produit-01.png');
  assert.ok(validerImageProduit('data:image/jpeg;base64,' + 'A'.repeat(1000)).valeur);
  assert.match(validerImageProduit('data:image/jpeg;base64,' + 'A'.repeat(200_000)).erreur ?? '', /trop lourde/);
  assert.match(validerImageProduit('x'.repeat(600)).erreur ?? '', /trop longue/);
  assert.match(validerImageProduit('data:text/html;base64,AAAA').erreur ?? '', /illisible/);
});

test('durcissement : boutiqueId de session, champs interdits alignés moyens.ts, plafonds', () => {
  // boutiqueId du corps ignoré : seule la session compte.
  const usurpation = validerRetour({ motif: 'Article endommagé', quantite: 1, montant: 100, commandeId: 'KB-1', article: 'Riz', boutiqueId: 'B999' }, 'B104');
  assert.equal(usurpation.retour?.boutiqueId, 'B104');
  assert.match(validerRetour({ motif: 'Article endommagé', quantite: 1, montant: 100, commandeId: 'KB-1', article: 'Riz', boutiqueId: 'B104' }).erreur ?? '', /Session boutique/);
  // Champs de moyens.ts + casse + PAN en nombre JSON.
  for (const champ of ['numero', 'numeroTelephone', 'codePin', 'cvc', 'codeSecurite', 'CVV', 'Pin']) {
    assert.equal(contientSecretPaiement({ [champ]: '123' }), true, champ);
  }
  assert.equal(contientSecretPaiement({ note: 4242424242424242 }), true);
  assert.equal(contientSecretPaiement({ montant: 12500 }), false);
  // Photo bornée conservée, pas un booléen ni « photo-jointe ».
  const photo = 'data:image/jpeg;base64,' + 'A'.repeat(1000);
  const avecPhoto = validerRetour({ motif: 'Article endommagé', quantite: 1, montant: 100, commandeId: 'KB-1', article: 'Riz', photo }, 'B104');
  assert.equal(avecPhoto.retour?.photo, photo);
  assert.match(validerRetour({ motif: 'Article endommagé', quantite: 1, montant: 100, commandeId: 'KB-1', article: 'Riz', photo: 'data:image/jpeg;base64,' + 'A'.repeat(200_000) }, 'B104').erreur ?? '', /trop lourde/);
  // Montants finis, positifs, plafonnés.
  assert.equal(montant098Valide(12500, 1), true);
  assert.equal(montant098Valide(Number.NaN, 1), false);
  assert.equal(montant098Valide(Number.POSITIVE_INFINITY, 1), false);
  assert.equal(montant098Valide(0, 1), false);
  assert.equal(montant098Valide(-5, 0), false);
  assert.equal(montant098Valide(MONTANT_098_MAX + 1, 1), false);
  assert.match(validerRetour({ motif: 'Article endommagé', quantite: 1, montant: MONTANT_098_MAX + 1, commandeId: 'KB-1', article: 'Riz' }, 'B104').erreur ?? '', /Montant/);
});
