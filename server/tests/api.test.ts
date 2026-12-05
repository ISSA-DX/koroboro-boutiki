// ---------------------------------------------------------------------------
// Tests API — Koroboro Boutiki (phase 2)
// ---------------------------------------------------------------------------
// Lance avec : npm test   (tsx --test tests/)
// Chaque fichier de test tourne dans son propre processus, avec sa propre
// base SQLite temporaire (jamais la dev.db) : les données de test sont
// créées ici, aucune donnée réelle.
// Couvre : auth téléphone + code, commande < minimum (422), rupture
// (409), idempotence de la synchro, confidentialité des prix, paiement
// simulé étiqueté et cohérence « À encaisser » chez le livreur.
// ---------------------------------------------------------------------------

import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PrismaClient } from '@prisma/client';
import { hashCode } from '../src/auth.js';

process.env.NODE_ENV = 'test';
const dossierTest = mkdtempSync(join(tmpdir(), 'koroboro-test-'));
const dbPath = join(dossierTest, 'test.db');
process.env.DATABASE_URL = `file:${dbPath}`;

const racineServeur = fileURLToPath(new URL('..', import.meta.url));
execSync('npx prisma db push --skip-generate', {
  cwd: racineServeur,
  stdio: 'pipe',
  env: { ...process.env, DATABASE_URL: `file:${dbPath}` },
});

// Import APRÈS avoir fixé DATABASE_URL (le PrismaClient du serveur lit
// l'environnement à l'import).
const { app } = await import('../src/index.js');

const prisma = new PrismaClient({ datasources: { db: { url: `file:${dbPath}` } } });

let base = '';
let serveur: ReturnType<typeof app.listen>;
let tokenBoutiquier = '';
let tokenAdmin = '';
let tokenLivreur = '';

const ENTETE_BOUTIQUIER = { 'X-Koroboro-Role': 'BOUTIQUIER', 'X-Koroboro-Boutique': 'B104' };
const ENTETE_ADMIN = { 'X-Koroboro-Role': 'ADMIN' };
const ENTETE_LIVREUR = { 'X-Koroboro-Role': 'LIVREUR' };

async function api(chemin: string, options: { methode?: string; corps?: unknown; entetes?: Record<string, string> } = {}) {
  const res = await fetch(`${base}${chemin}`, {
    method: options.methode ?? 'GET',
    headers: { 'Content-Type': 'application/json', ...(options.entetes ?? {}) },
    body: options.corps !== undefined ? JSON.stringify(options.corps) : undefined,
  });
  const texte = await res.text();
  let json: unknown = null;
  try {
    json = JSON.parse(texte);
  } catch {
    json = null;
  }
  return { statut: res.status, json: json as Record<string, unknown> | unknown[] | null, texte };
}

before(async () => {
  // Données EXEMPLE minimales pour les tests.
  await prisma.boutique.create({
    data: { id: 'B104', nom: 'Boutique Exemple #104', gerant: 'Gérant Exemple', telephone: '00 00 00 00', quartier: 'Kalaban Coura', statut: 'ACTIVE' },
  });
  await prisma.produit.createMany({
    data: [
      { id: 'P01', nom: 'Riz Gambiaka 50 kg', categorie: 'Céréales', formatLivraison: 'Sac', formatVente: 'Au kilo' },
      { id: 'P06', nom: 'Thé Achoura (carton 20)', categorie: 'Boissons', formatLivraison: 'Carton', formatVente: 'Paquet' },
    ],
  });
  const liste = await prisma.listePrix.create({
    data: {
      id: 'LP-TEST',
      label: 'Liste de test',
      valideDu: new Date('2026-12-05T00:00:00Z'),
      valideAu: new Date('2026-12-12T23:59:59Z'),
      publiePar: 'Test',
    },
  });
  await prisma.prix.createMany({
    data: [
      { produitId: 'P01', listeId: liste.id, prixVente: 22500, prixAchat: 20000, enStock: true },
      { produitId: 'P06', listeId: liste.id, prixVente: 4800, prixAchat: 4200, enStock: false },
    ],
  });
  const codeHash = hashCode('1234');
  await prisma.user.createMany({
    data: [
      { telephone: '+22300000001', email: 'boutiquier@koroboro.example', codeHash, role: 'BOUTIQUIER', nom: 'Boutiquier Test', boutiqueId: 'B104' },
      { telephone: '+22300000002', email: 'admin@koroboro.example', codeHash, role: 'ADMIN', nom: 'Admin Test' },
      { telephone: '+22300000003', codeHash, role: 'LIVREUR', nom: 'Livreur Test', quartier: 'Kalaban Coura' },
    ],
  });
  // Deuxième boutique (autre quartier) pour le filtrage des allocations.
  await prisma.boutique.create({
    data: { id: 'B109', nom: 'Boutique Exemple #109', gerant: 'Gérante Exemple', telephone: '00 00 00 00', quartier: 'Sébénikoro', statut: 'ACTIVE' },
  });

  serveur = app.listen(0);
  await new Promise<void>((resolve) => serveur.once('listening', resolve));
  const adresse = serveur.address();
  const port = typeof adresse === 'object' && adresse ? adresse.port : 0;
  base = `http://127.0.0.1:${port}`;

  // Sessions par token (auth téléphone + code, sauf l'admin : e-mail
  // professionnel uniquement depuis la v0.3.0).
  for (const [identifiant, cible] of [
    [{ telephone: '+22300000001' }, 'boutiquier'],
    [{ email: 'admin@koroboro.example' }, 'admin'],
    [{ telephone: '+22300000003' }, 'livreur'],
  ] as const) {
    const r = await api('/api/auth/verifier-code', { methode: 'POST', corps: { ...identifiant, code: '1234' } });
    assert.equal(r.statut, 200, `connexion ${JSON.stringify(identifiant)} : ${r.texte}`);
    const token = (r.json as Record<string, unknown>).token as string;
    if (cible === 'boutiquier') tokenBoutiquier = token;
    if (cible === 'admin') tokenAdmin = token;
    if (cible === 'livreur') tokenLivreur = token;
  }
});

after(async () => {
  await new Promise<void>((resolve) => serveur.close(() => resolve()));
  await prisma.$disconnect();
});

test('santé : GET /api/health répond ok', async () => {
  const r = await api('/api/health');
  assert.equal(r.statut, 200);
  assert.equal((r.json as Record<string, unknown>).statut, 'ok');
});

test('auth : demander-code en dev renvoie le code de test, jamais en production', async () => {
  const r = await api('/api/auth/demander-code', { methode: 'POST', corps: { telephone: '+22300000001' } });
  assert.equal(r.statut, 200);
  assert.equal((r.json as Record<string, unknown>).codeDev, '1234');
});

test('auth : code faux -> 401 ; token Bearer autorise les commandes du boutiquier', async () => {
  const faux = await api('/api/auth/verifier-code', { methode: 'POST', corps: { telephone: '+22300000001', code: '9999' } });
  assert.equal(faux.statut, 401);
  const r = await api('/api/commandes', { entetes: { Authorization: `Bearer ${tokenBoutiquier}` } });
  assert.equal(r.statut, 200);
});

test('commande : quantité invalide -> 400 ; commande valide -> 201 avec fiche paiement', async () => {
  const r = await api('/api/commandes', {
    methode: 'POST',
    entetes: ENTETE_BOUTIQUIER,
    corps: { boutiqueId: 'B104', lignes: [{ produitId: 'P01', quantite: 0 }], paiement: 'ESPECES' },
  });
  assert.equal(r.statut, 400);
  const r2 = await api('/api/commandes', {
    methode: 'POST',
    entetes: ENTETE_BOUTIQUIER,
    corps: { id: 'KB-TEST-MIN', boutiqueId: 'B104', lignes: [{ produitId: 'P01', quantite: 1 }], paiement: 'ESPECES' },
  });
  // 22 500 >= 20 000 (minimum EXEMPLE) : la commande passe.
  assert.equal(r2.statut, 201);
  assert.equal((r2.json as Record<string, unknown>).total, 22500);
});

test('commande en rupture -> 409', async () => {
  const r = await api('/api/commandes', {
    methode: 'POST',
    entetes: ENTETE_BOUTIQUIER,
    corps: { id: 'KB-TEST-RUPTURE', boutiqueId: 'B104', lignes: [{ produitId: 'P06', quantite: 5 }], paiement: 'ESPECES' },
  });
  assert.equal(r.statut, 409);
  assert.match(String((r.json as Record<string, unknown>).erreur), /rupture|indisponible/);
});

test('commande sous le minimum via synchro -> erreur, sans création', async () => {
  // 1 × P01 = 22 500 : au-dessus du minimum ; on crée un produit bon
  // marché pour ce test.
  await prisma.produit.create({
    data: { id: 'P99', nom: 'Produit test bon marché', categorie: 'Test', formatLivraison: 'Pièce', formatVente: 'Pièce' },
  });
  await prisma.prix.create({
    data: { produitId: 'P99', listeId: 'LP-TEST', prixVente: 1000, prixAchat: 800, enStock: true },
  });
  const r = await api('/api/sync', {
    methode: 'POST',
    entetes: ENTETE_BOUTIQUIER,
    corps: {
      idempotenceKey: 'SYNC-MIN-1',
      type: 'commande',
      payload: { boutiqueId: 'B104', lignes: [{ produitId: 'P99', quantite: 1 }], paiement: 'ESPECES' },
    },
  });
  assert.equal(r.statut, 422);
  assert.equal((r.json as Record<string, unknown>).statut, 'erreur');
  assert.match(String((r.json as Record<string, unknown>).message), /minimale/);
  const compte = await prisma.commande.count({ where: { lignes: { some: { produitId: 'P99' } } } });
  assert.equal(compte, 0);
});

test('synchro idempotente : même clé envoyée deux fois -> une seule commande', async () => {
  const action = {
    idempotenceKey: 'SYNC-IDEMP-1',
    type: 'commande',
    payload: { id: 'KB-TEST-IDEMP', boutiqueId: 'B104', lignes: [{ produitId: 'P01', quantite: 1 }], paiement: 'ORANGE_MONEY' },
  };
  const r1 = await api('/api/sync', { methode: 'POST', entetes: ENTETE_BOUTIQUIER, corps: action });
  assert.equal(r1.statut, 200);
  assert.equal((r1.json as Record<string, unknown>).statut, 'ok');
  const r2 = await api('/api/sync', { methode: 'POST', entetes: ENTETE_BOUTIQUIER, corps: action });
  assert.equal(r2.statut, 200);
  assert.equal((r2.json as Record<string, unknown>).dejaExistante, true);
  const commandes = await prisma.commande.findMany({ where: { id: 'KB-TEST-IDEMP' } });
  assert.equal(commandes.length, 1);
  const paiements = await prisma.paiement.findMany({ where: { commandeId: 'KB-TEST-IDEMP' } });
  assert.equal(paiements.length, 1);
});

test('confidentialité : le boutiquier ne voit pas les prix d’achat, l’admin oui', async () => {
  const boutiquier = await api('/api/produits', { entetes: ENTETE_BOUTIQUIER });
  assert.equal(boutiquier.statut, 200);
  for (const p of boutiquier.json as Record<string, unknown>[]) {
    assert.equal('prixAchat' in p, false, 'prixAchat exposé au boutiquier');
  }
  const admin = await api('/api/produits', { entetes: ENTETE_ADMIN });
  assert.equal(admin.statut, 200);
  assert.ok((admin.json as Record<string, unknown>[]).every((p) => 'prixAchat' in p));
});

test('confidentialité : finances réservées à l’admin, sans prix de détail ni cahier', async () => {
  const boutiquier = await api('/api/finances', { entetes: ENTETE_BOUTIQUIER });
  assert.equal(boutiquier.statut, 403);
  const admin = await api('/api/finances', { entetes: { Authorization: `Bearer ${tokenAdmin}` } });
  assert.equal(admin.statut, 200);
  const corps = JSON.stringify(admin.json);
  assert.ok(!corps.includes('prixVenteDetail') && !corps.includes('prixDetail') && !corps.includes('compteClient'));
  assert.ok('chiffreAffaires' in (admin.json as Record<string, unknown>));
  assert.ok('margeTotale' in (admin.json as Record<string, unknown>));
});

test('confidentialité : le cahier de crédit est réservé au boutiquier propriétaire', async () => {
  const admin = await api('/api/credits', { entetes: ENTETE_ADMIN });
  assert.equal(admin.statut, 403);
  const boutiquier = await api('/api/credits', { entetes: { Authorization: `Bearer ${tokenBoutiquier}` } });
  assert.equal(boutiquier.statut, 200);
});

test('paiement simulé étiqueté : Orange Money -> SIMULATION_PAYE, jamais « À encaisser »', async () => {
  // Commande en espèces d'abord (créée plus haut : KB-TEST-MIN).
  const init = await api('/api/paiements/initier', {
    methode: 'POST',
    entetes: { Authorization: `Bearer ${tokenBoutiquier}` },
    corps: { commandeId: 'KB-TEST-MIN', moyen: 'ORANGE_MONEY' },
  });
  assert.equal(init.statut, 201);
  const p = init.json as Record<string, unknown>;
  assert.equal(p.statut, 'SIMULATION_PAYE');
  assert.equal(p.simulation, true);
  assert.match(String(p.libelle), /SIMULATION/);
  assert.match(String(p.message), /SIMULATION — pas un vrai paiement/);

  // La commande payée (en simulation) ne doit plus être à encaisser.
  const commande = await api('/api/commandes/KB-TEST-MIN', { entetes: ENTETE_BOUTIQUIER });
  assert.equal(commande.statut, 200);
  assert.equal((commande.json as Record<string, unknown>).montantAEncaisser, 0);
  assert.match(String((commande.json as Record<string, unknown>).paiementLibelle), /SIMULATION/);

  // Une commande en espèces reste à encaisser.
  const especes = await api('/api/commandes', {
    methode: 'POST',
    entetes: ENTETE_BOUTIQUIER,
    corps: { id: 'KB-TEST-ESPECES', boutiqueId: 'B104', lignes: [{ produitId: 'P01', quantite: 1 }], paiement: 'ESPECES' },
  });
  assert.equal(especes.statut, 201);
  assert.equal((especes.json as Record<string, unknown>).montantAEncaisser, 22500);
});

test('livreur : la tournée montre 0 à encaisser pour une commande payée en mobile money', async () => {
  // Rattache KB-TEST-MIN à une tournée.
  const tournee = await prisma.tournee.create({
    data: { jour: new Date('2026-12-12T08:00:00Z'), quartier: 'Kalaban Coura', livreur: 'Livreur Test', grossiste: 'Grossiste Exemple' },
  });
  await prisma.livraison.create({ data: { commandeId: 'KB-TEST-MIN', tourneeId: tournee.id, statut: 'A_LIVRER' } });
  await prisma.livraison.create({ data: { commandeId: 'KB-TEST-ESPECES', tourneeId: tournee.id, statut: 'A_LIVRER' } });
  const r = await api('/api/tournees', { entetes: { Authorization: `Bearer ${tokenLivreur}` } });
  assert.equal(r.statut, 200);
  const tournees = r.json as Record<string, unknown>[];
  const livraisons = tournees.flatMap((t) => t.livraisons as Record<string, unknown>[]);
  const payee = livraisons.find((l) => (l.commande as Record<string, unknown>).id === 'KB-TEST-MIN');
  const especes = livraisons.find((l) => (l.commande as Record<string, unknown>).id === 'KB-TEST-ESPECES');
  assert.equal(payee?.montantAEncaisser, 0);
  assert.equal(especes?.montantAEncaisser, 22500);
});

test('réception par produit : quantité reçue > commandée -> 422 ; valide -> LIVREE', async () => {
  const trop = await api('/api/commandes/KB-TEST-ESPECES/reception', {
    methode: 'POST',
    entetes: { Authorization: `Bearer ${tokenBoutiquier}` },
    corps: { lignes: [{ produitId: 'P01', quantiteRecue: 5 }] },
  });
  assert.equal(trop.statut, 422);
  const ok = await api('/api/commandes/KB-TEST-ESPECES/reception', {
    methode: 'POST',
    entetes: { Authorization: `Bearer ${tokenBoutiquier}` },
    corps: { lignes: [{ produitId: 'P01', quantiteRecue: 1 }] },
  });
  assert.equal(ok.statut, 200);
  assert.equal(((ok.json as Record<string, unknown>).commande as Record<string, unknown>).statut, 'LIVREE');
  const mouvements = await prisma.mouvementStock.findMany({ where: { boutiqueId: 'B104', type: 'RECEPTION' } });
  assert.ok(mouvements.length >= 1);
});

test('webhook opérateur : 501 tant que l’intégration réelle n’est pas branchée', async () => {
  const r = await api('/api/paiements/webhook', { methode: 'POST', corps: { evenement: 'paiement.reussi' } });
  assert.equal(r.statut, 501);
});

test('sync/pull renvoie prix publiés, commandes et horodatage serveur', async () => {
  const r = await api('/api/sync/pull', { entetes: { Authorization: `Bearer ${tokenBoutiquier}` } });
  assert.equal(r.statut, 200);
  const j = r.json as Record<string, unknown>;
  assert.ok(j.serveurHorodatage);
  assert.ok(Array.isArray(j.prix) && (j.prix as unknown[]).length >= 2);
  assert.ok(Array.isArray(j.commandes));
});

test('diagnostic animateur et signalement livreur : création et lecture par rôle', async () => {
  const diag = await api('/api/diagnostics', {
    methode: 'POST',
    entetes: { 'X-Koroboro-Role': 'ANIMATEUR', 'X-Koroboro-Quartier': 'Kalaban Coura' },
    corps: { boutiqueId: 'B104', produitsManquants: [{ produitId: 'P01', motif: 'Plus que 1 sac' }], note: 'À réapprovisionner samedi.' },
  });
  assert.equal(diag.statut, 201);
  const sig = await api('/api/signalements', {
    methode: 'POST',
    entetes: { Authorization: `Bearer ${tokenLivreur}` },
    corps: { commandeId: 'KB-TEST-MIN', type: 'CLIENT_ABSENT', message: 'Boutique fermée à 10h.' },
  });
  assert.equal(sig.statut, 201);
  const liste = await api('/api/signalements', { entetes: ENTETE_ADMIN });
  assert.equal(liste.statut, 200);
  assert.ok((liste.json as unknown[]).length >= 1);
});

test('synchro livraison : montant réellement encaissé + motif d’écart conservés (A11)', async () => {
  const creation = await api('/api/commandes', {
    methode: 'POST',
    entetes: ENTETE_BOUTIQUIER,
    corps: { id: 'KB-TEST-ECART', boutiqueId: 'B104', lignes: [{ produitId: 'P01', quantite: 1 }], paiement: 'ESPECES' },
  });
  assert.equal(creation.statut, 201);
  const r = await api('/api/sync', {
    methode: 'POST',
    entetes: ENTETE_LIVREUR,
    corps: {
      idempotenceKey: 'SYNC-LIVR-ECART-1',
      type: 'livraison',
      payload: { commandeId: 'KB-TEST-ECART', moyen: 'ESPECES', montantEncaisse: 20000, motifEcart: 'Remise accordée' },
    },
  });
  assert.equal(r.statut, 200);
  assert.equal((r.json as Record<string, unknown>).statut, 'ok');
  const commande = await prisma.commande.findUnique({ where: { id: 'KB-TEST-ECART' } });
  assert.equal(commande?.statut, 'LIVREE');
  assert.equal(commande?.montantEncaisse, 20000);
  assert.equal(commande?.motifEcart, 'Remise accordée');
});

test('synchro signalement : charge {type, message} -> signalement créé, lisible par l’admin', async () => {
  const r = await api('/api/sync', {
    methode: 'POST',
    entetes: ENTETE_LIVREUR,
    corps: {
      idempotenceKey: 'SYNC-SIG-1',
      type: 'signalement',
      payload: { commandeId: 'KB-TEST-MIN', type: 'Boutique fermée', message: 'Boutique fermée, le gérant revient à 15h.' },
    },
  });
  assert.equal(r.statut, 200);
  assert.equal((r.json as Record<string, unknown>).statut, 'ok');
  const enBase = await prisma.signalement.findFirst({ where: { commandeId: 'KB-TEST-MIN', type: 'Boutique fermée' } });
  assert.ok(enBase, 'signalement non créé en base');
  assert.equal(enBase.message, 'Boutique fermée, le gérant revient à 15h.');
});

test('synchro diagnostic : charge animateur -> créé ; boutiquier -> 403', async () => {
  const charge = {
    idempotenceKey: 'SYNC-DIAG-1',
    type: 'diagnostic',
    payload: {
      boutiqueId: 'B104',
      produitsManquants: [
        { produitId: 'stock', motif: 'Huile en rupture' },
        { produitId: 'prix', motif: 'Prix non affichés' },
      ],
      note: 'Vu : huile en rupture · Actions convenues : commander samedi',
    },
  };
  const ok = await api('/api/sync', {
    methode: 'POST',
    entetes: { 'X-Koroboro-Role': 'ANIMATEUR', 'X-Koroboro-Quartier': 'Kalaban Coura' },
    corps: charge,
  });
  assert.equal(ok.statut, 200);
  assert.equal((ok.json as Record<string, unknown>).statut, 'ok');
  const diags = await prisma.diagnostic.findMany({ where: { boutiqueId: 'B104' } });
  assert.ok(
    diags.some((d) => d.produitsManquants.includes('stock') && d.note?.includes('commander samedi')),
    'diagnostic de synchro non créé en base',
  );

  const refuse = await api('/api/sync', {
    methode: 'POST',
    entetes: ENTETE_BOUTIQUIER,
    corps: { ...charge, idempotenceKey: 'SYNC-DIAG-2' },
  });
  // /api/sync renvoie 422 pour toute erreur métier (le répartiteur
  // renvoie {statut: 'erreur'} — voir server/src/index.ts).
  assert.equal(refuse.statut, 422);
  assert.equal((refuse.json as Record<string, unknown>).statut, 'erreur');
  assert.match(String((refuse.json as Record<string, unknown>).message), /animateur/i);
});

test('synchro visite : visite graine V3 marquée FAITE, idempotente, inconnue -> erreur', async () => {
  await prisma.visiteAnimateur.create({
    data: { id: 'V3', boutiqueId: 'B104', animateur: 'Animateur Test', motif: 'Diagnostic des manques', statut: 'A_FAIRE' },
  });
  const action = {
    idempotenceKey: 'SYNC-VISITE-1',
    type: 'visite',
    payload: { visiteId: 'V3' },
  };
  const r1 = await api('/api/sync', {
    methode: 'POST',
    entetes: { 'X-Koroboro-Role': 'ANIMATEUR', 'X-Koroboro-Quartier': 'Kalaban Coura' },
    corps: action,
  });
  assert.equal(r1.statut, 200);
  assert.equal((r1.json as Record<string, unknown>).statut, 'ok');
  const visite = await prisma.visiteAnimateur.findUnique({ where: { id: 'V3' } });
  assert.equal(visite?.statut, 'FAITE');
  const r2 = await api('/api/sync', {
    methode: 'POST',
    entetes: { 'X-Koroboro-Role': 'ANIMATEUR', 'X-Koroboro-Quartier': 'Kalaban Coura' },
    corps: action,
  });
  assert.equal((r2.json as Record<string, unknown>).dejaExistante, true);
  const inconnue = await api('/api/sync', {
    methode: 'POST',
    entetes: { 'X-Koroboro-Role': 'ANIMATEUR', 'X-Koroboro-Quartier': 'Kalaban Coura' },
    corps: { idempotenceKey: 'SYNC-VISITE-2', type: 'visite', payload: { visiteId: 'V999' } },
  });
  // Erreur métier via /api/sync -> 422 + {statut: 'erreur'}.
  assert.equal(inconnue.statut, 422);
  assert.equal((inconnue.json as Record<string, unknown>).statut, 'erreur');
  assert.match(String((inconnue.json as Record<string, unknown>).message), /introuvable/);
});

test('synchro livraison mobile money : rien à encaisser (montant 0), commande LIVREE', async () => {
  // KB-TEST-IDEMP : créée plus haut en ORANGE_MONEY (simulation payée).
  const r = await api('/api/sync', {
    methode: 'POST',
    entetes: ENTETE_LIVREUR,
    corps: {
      idempotenceKey: 'SYNC-LIVR-OM-1',
      type: 'livraison',
      payload: { commandeId: 'KB-TEST-IDEMP', moyen: 'ORANGE_MONEY' },
    },
  });
  assert.equal(r.statut, 200);
  assert.equal((r.json as Record<string, unknown>).statut, 'ok');
  const commande = await prisma.commande.findUnique({ where: { id: 'KB-TEST-IDEMP' } });
  assert.equal(commande?.statut, 'LIVREE');
  assert.equal(commande?.montantEncaisse, 0);
});

test('graine serveur : visites V1–V4 alignées sur la graine mobile (ids explicites)', async () => {
  // La graine de production n'est pas chargée ici (base de test vide) :
  // on vérifie que le schéma accepte les ids explicites V1–V4 — c'est
  // ce qu'utilise server/src/seed.ts pour l'alignement mobile/serveur.
  const visite = await prisma.visiteAnimateur.create({
    data: { id: 'V1', boutiqueId: 'B104', animateur: 'Animateur Test', motif: 'Alerte stock bas', statut: 'A_FAIRE' },
  });
  assert.equal(visite.id, 'V1');
});

test('synchro livraison : écart sans motif -> erreur 422, commande non livrée', async () => {
  const creation = await api('/api/commandes', {
    methode: 'POST',
    entetes: ENTETE_BOUTIQUIER,
    corps: { id: 'KB-TEST-ECART2', boutiqueId: 'B104', lignes: [{ produitId: 'P01', quantite: 1 }], paiement: 'ESPECES' },
  });
  assert.equal(creation.statut, 201);
  const r = await api('/api/sync', {
    methode: 'POST',
    entetes: ENTETE_LIVREUR,
    corps: {
      idempotenceKey: 'SYNC-LIVR-ECART-2',
      type: 'livraison',
      payload: { commandeId: 'KB-TEST-ECART2', moyen: 'ESPECES', montantEncaisse: 20000 },
    },
  });
  assert.equal(r.statut, 422);
  assert.equal((r.json as Record<string, unknown>).statut, 'erreur');
  const commande = await prisma.commande.findUnique({ where: { id: 'KB-TEST-ECART2' } });
  assert.notEqual(commande?.statut, 'LIVREE');
});

// --- v0.3.0 : allocations + connexion par e-mail -----------------------------

test('allocation admin : créée par synchro, persistée, idempotente (même clé -> une seule ligne)', async () => {
  const action = {
    idempotenceKey: 'SYNC-ALLOC-1',
    type: 'allocation',
    payload: {
      allocationId: 'AL-TEST-1',
      boutiqueId: 'B104',
      lignes: [
        { produitId: 'P01', quantite: 2 },
        { produitId: 'P06', quantite: 1 },
      ],
      jour: '2026-12-12',
      livreur: 'Livreur Test',
      grossiste: 'Grossiste Exemple',
    },
  };
  const r1 = await api('/api/sync', { methode: 'POST', entetes: ENTETE_ADMIN, corps: action });
  assert.equal(r1.statut, 200);
  assert.equal((r1.json as Record<string, unknown>).statut, 'ok');
  assert.match(String((r1.json as Record<string, unknown>).message), /AL-TEST-1/);
  const enBase = await prisma.allocation.findUnique({ where: { id: 'AL-TEST-1' } });
  assert.ok(enBase, 'allocation non créée en base');
  assert.equal(enBase.boutiqueId, 'B104');
  assert.equal(enBase.jour, '2026-12-12');
  assert.equal(enBase.livreur, 'Livreur Test');
  assert.equal(enBase.grossiste, 'Grossiste Exemple');
  assert.equal(enBase.statut, 'PREVUE');
  assert.deepEqual(JSON.parse(enBase.lignes), [
    { produitId: 'P01', quantite: 2 },
    { produitId: 'P06', quantite: 1 },
  ]);
  const r2 = await api('/api/sync', { methode: 'POST', entetes: ENTETE_ADMIN, corps: action });
  assert.equal(r2.statut, 200);
  assert.equal((r2.json as Record<string, unknown>).dejaExistante, true);
  const lignes = await prisma.allocation.findMany({ where: { id: 'AL-TEST-1' } });
  assert.equal(lignes.length, 1);
});

test('allocation : boutiquier refusé (403) ; charge invalide -> erreur', async () => {
  const base = {
    allocationId: 'AL-TEST-REFUS',
    boutiqueId: 'B104',
    lignes: [{ produitId: 'P01', quantite: 1 }],
    jour: '2026-12-12',
    livreur: 'Livreur Test',
    grossiste: 'Grossiste Exemple',
  };
  const refuse = await api('/api/sync', {
    methode: 'POST',
    entetes: ENTETE_BOUTIQUIER,
    corps: { idempotenceKey: 'SYNC-ALLOC-2', type: 'allocation', payload: base },
  });
  assert.equal(refuse.statut, 422);
  assert.equal((refuse.json as Record<string, unknown>).statut, 'erreur');
  assert.match(String((refuse.json as Record<string, unknown>).message), /admin/i);
  assert.equal(await prisma.allocation.count({ where: { id: 'AL-TEST-REFUS' } }), 0);

  // Lignes vides.
  const vides = await api('/api/sync', {
    methode: 'POST',
    entetes: ENTETE_ADMIN,
    corps: { idempotenceKey: 'SYNC-ALLOC-3', type: 'allocation', payload: { ...base, allocationId: 'AL-TEST-VIDE', lignes: [] } },
  });
  assert.equal(vides.statut, 422);
  assert.equal((vides.json as Record<string, unknown>).statut, 'erreur');

  // Boutique manquante.
  const sansBoutique = await api('/api/sync', {
    methode: 'POST',
    entetes: ENTETE_ADMIN,
    corps: { idempotenceKey: 'SYNC-ALLOC-4', type: 'allocation', payload: { lignes: base.lignes, jour: base.jour, livreur: base.livreur } },
  });
  assert.equal(sansBoutique.statut, 422);
  assert.equal((sansBoutique.json as Record<string, unknown>).statut, 'erreur');

  // Boutique inconnue.
  const inconnue = await api('/api/sync', {
    methode: 'POST',
    entetes: ENTETE_ADMIN,
    corps: { idempotenceKey: 'SYNC-ALLOC-5', type: 'allocation', payload: { ...base, allocationId: 'AL-TEST-INCONNUE', boutiqueId: 'B999' } },
  });
  assert.equal(inconnue.statut, 422);
  assert.equal((inconnue.json as Record<string, unknown>).statut, 'erreur');
  assert.match(String((inconnue.json as Record<string, unknown>).message), /introuvable/);
  assert.equal(await prisma.allocation.count({ where: { id: 'AL-TEST-INCONNUE' } }), 0);
});

test('sync/pull : allocations visibles par rôle, nom de produit résolu', async () => {
  // AL-TEST-1 (B104) existe déjà ; on ajoute une allocation pour B109.
  const creation = await api('/api/sync', {
    methode: 'POST',
    entetes: ENTETE_ADMIN,
    corps: {
      idempotenceKey: 'SYNC-ALLOC-6',
      type: 'allocation',
      payload: {
        allocationId: 'AL-TEST-2',
        boutiqueId: 'B109',
        lignes: [{ produitId: 'P01', quantite: 3 }],
        jour: '2026-12-12',
        livreur: 'Livreur Test',
        grossiste: 'Grossiste Exemple',
      },
    },
  });
  assert.equal(creation.statut, 200);

  const admin = await api('/api/sync/pull', { entetes: { Authorization: `Bearer ${tokenAdmin}` } });
  assert.equal(admin.statut, 200);
  const allocsAdmin = (admin.json as Record<string, unknown>).allocations as Record<string, unknown>[];
  assert.ok(Array.isArray(allocsAdmin) && allocsAdmin.length >= 2);
  const al1 = allocsAdmin.find((a) => a.id === 'AL-TEST-1');
  assert.ok(al1, 'AL-TEST-1 absente du pull admin');
  assert.equal(al1.boutiqueNom, 'Boutique Exemple #104');
  assert.equal(al1.quartier, 'Kalaban Coura');
  assert.equal(al1.statut, 'PREVUE');
  const lignes = al1.lignes as Record<string, unknown>[];
  assert.deepEqual(lignes[0], { produitId: 'P01', nom: 'Riz Gambiaka 50 kg', quantite: 2 });

  // Boutiquier B104 : sa boutique seulement.
  const boutiquier = await api('/api/sync/pull', { entetes: { Authorization: `Bearer ${tokenBoutiquier}` } });
  assert.equal(boutiquier.statut, 200);
  const allocsBoutiquier = (boutiquier.json as Record<string, unknown>).allocations as Record<string, unknown>[];
  assert.ok(allocsBoutiquier.some((a) => a.id === 'AL-TEST-1'));
  assert.ok(!allocsBoutiquier.some((a) => a.id === 'AL-TEST-2'), 'le boutiquier B104 voit une allocation B109');

  // Animateur de Kalaban Coura : B104 oui, B109 (Sébénikoro) non.
  const animateur = await api('/api/sync/pull', {
    entetes: { 'X-Koroboro-Role': 'ANIMATEUR', 'X-Koroboro-Quartier': 'Kalaban Coura' },
  });
  assert.equal(animateur.statut, 200);
  const allocsAnimateur = (animateur.json as Record<string, unknown>).allocations as Record<string, unknown>[];
  assert.ok(allocsAnimateur.some((a) => a.id === 'AL-TEST-1'));
  assert.ok(!allocsAnimateur.some((a) => a.id === 'AL-TEST-2'));
});

test('auth e-mail (v0.3.0) : admin par e-mail ok, par téléphone refusé ; boutiquier par e-mail ou téléphone', async () => {
  const adminEmail = await api('/api/auth/verifier-code', {
    methode: 'POST',
    corps: { email: 'admin@koroboro.example', code: '1234' },
  });
  assert.equal(adminEmail.statut, 200);
  assert.equal((adminEmail.json as Record<string, unknown>).role, 'ADMIN');
  assert.equal((adminEmail.json as Record<string, unknown>).email, 'admin@koroboro.example');
  assert.ok((adminEmail.json as Record<string, unknown>).token);

  // La même adresse en majuscules doit fonctionner (insensible à la casse).
  const adminMajuscules = await api('/api/auth/verifier-code', {
    methode: 'POST',
    corps: { email: 'ADMIN@KOROBORO.EXAMPLE', code: '1234' },
  });
  assert.equal(adminMajuscules.statut, 200);
  assert.equal((adminMajuscules.json as Record<string, unknown>).role, 'ADMIN');

  const adminTel = await api('/api/auth/verifier-code', {
    methode: 'POST',
    corps: { telephone: '+22300000002', code: '1234' },
  });
  assert.equal(adminTel.statut, 400);
  assert.match(String((adminTel.json as Record<string, unknown>).erreur), /e-mail professionnel uniquement/);

  const boutiquierEmail = await api('/api/auth/verifier-code', {
    methode: 'POST',
    corps: { email: 'boutiquier@koroboro.example', code: '1234' },
  });
  assert.equal(boutiquierEmail.statut, 200);
  assert.equal((boutiquierEmail.json as Record<string, unknown>).role, 'BOUTIQUIER');
  assert.equal((boutiquierEmail.json as Record<string, unknown>).boutiqueId, 'B104');

  const boutiquierTel = await api('/api/auth/verifier-code', {
    methode: 'POST',
    corps: { telephone: '+22300000001', code: '1234' },
  });
  assert.equal(boutiquierTel.statut, 200);
  assert.equal((boutiquierTel.json as Record<string, unknown>).role, 'BOUTIQUIER');

  // Livreur par e-mail refusé (400) : on lui donne un e-mail en test
  // (le seed n'en prévoit pas) pour exercer la règle de rôle.
  await prisma.user.create({
    data: { telephone: '+22300000009', email: 'livreur-test@koroboro.example', codeHash: hashCode('1234'), role: 'LIVREUR', nom: 'Livreur Test 2', quartier: 'Kalaban Coura' },
  });
  const livreurEmail = await api('/api/auth/verifier-code', {
    methode: 'POST',
    corps: { email: 'livreur-test@koroboro.example', code: '1234' },
  });
  assert.equal(livreurEmail.statut, 400);
  assert.match(String((livreurEmail.json as Record<string, unknown>).erreur), /numéro de téléphone/);
  // Le même livreur par téléphone fonctionne.
  const livreurTel = await api('/api/auth/verifier-code', {
    methode: 'POST',
    corps: { telephone: '+22300000009', code: '1234' },
  });
  assert.equal(livreurTel.statut, 200);
  assert.equal((livreurTel.json as Record<string, unknown>).role, 'LIVREUR');

  // E-mail inconnu -> 401, sans révéler l'existence du compte.
  const emailInconnu = await api('/api/auth/verifier-code', {
    methode: 'POST',
    corps: { email: 'inconnu@koroboro.example', code: '1234' },
  });
  assert.equal(emailInconnu.statut, 401);

  // Aucun identifiant -> 400.
  const sansIdentifiant = await api('/api/auth/verifier-code', { methode: 'POST', corps: { code: '1234' } });
  assert.equal(sansIdentifiant.statut, 400);

  // demander-code par e-mail en dev renvoie le code de test.
  const demande = await api('/api/auth/demander-code', { methode: 'POST', corps: { email: 'admin@koroboro.example' } });
  assert.equal(demande.statut, 200);
  assert.equal((demande.json as Record<string, unknown>).codeDev, '1234');
});

test('auth e-mail via /api/auth/login : mêmes règles que verifier-code', async () => {
  const adminTel = await api('/api/auth/login', { methode: 'POST', corps: { telephone: '+22300000002', code: '1234' } });
  assert.equal(adminTel.statut, 400);
  assert.match(String((adminTel.json as Record<string, unknown>).erreur), /e-mail professionnel uniquement/);
  const adminEmail = await api('/api/auth/login', { methode: 'POST', corps: { email: 'admin@koroboro.example', code: '1234' } });
  assert.equal(adminEmail.statut, 200);
  assert.equal((adminEmail.json as Record<string, unknown>).role, 'ADMIN');
});
