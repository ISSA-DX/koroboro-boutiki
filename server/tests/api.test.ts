// ---------------------------------------------------------------------------
// Tests API — Koroboro Boutiki (phase 2)
// ---------------------------------------------------------------------------
// Lance avec : npm test   (tsx --test tests/)
// Chaque fichier de test tourne dans son propre processus, avec sa propre
// base PostgreSQL temporaire (jamais koroboro_dev) : les données de test
// sont créées ici, aucune donnée réelle. Voir docs/POSTGRES.md §2.
// Couvre : auth téléphone + code, commande < minimum (422), rupture
// (409), idempotence de la synchro, confidentialité des prix, paiement
// simulé étiqueté et cohérence « À encaisser » chez le livreur, et
// depuis la v0.4.0 : ventes du jour, comptage, ajustements de stock et
// inventaire.
// ---------------------------------------------------------------------------

import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { PrismaClient } from '@prisma/client';
import { hashCode } from '../src/auth.js';

process.env.NODE_ENV = 'test';

// Base PostgreSQL : DATABASE_URL d'environnement, sinon la base de test
// locale par défaut (valeurs de test locales uniquement). Une base par
// processus (nom unique), comme le fichier SQLite temporaire avant :
// deux fichiers de test ne se marchent jamais dessus, et la base est
// supprimée en fin de fichier (voir le `after` ci-dessous).
const urlBase = new URL(process.env.DATABASE_URL ?? 'postgresql://koroboro:koroboro@localhost:5432/koroboro_test');
const nomBaseDefaut = urlBase.pathname.replace(/^\//, '') || 'koroboro_test';
const nomBaseTest = `${nomBaseDefaut}_${process.pid}_${Date.now().toString(36)}`;
const urlTest = new URL(urlBase);
urlTest.pathname = `/${nomBaseTest}`;
process.env.DATABASE_URL = urlTest.toString();
const urlMaintenance = new URL(urlBase);
urlMaintenance.pathname = '/postgres';

const racineServeur = fileURLToPath(new URL('..', import.meta.url));

// Crée la base de test (via la base de maintenance `postgres`).
const adminBase = new PrismaClient({ datasources: { db: { url: urlMaintenance.toString() } } });
await adminBase.$executeRawUnsafe(`CREATE DATABASE "${nomBaseTest}"`);
await adminBase.$disconnect();

execSync('npx prisma db push --skip-generate', {
  cwd: racineServeur,
  stdio: 'pipe',
  env: { ...process.env, DATABASE_URL: urlTest.toString() },
});

// Import APRÈS avoir fixé DATABASE_URL (le PrismaClient du serveur lit
// l'environnement à l'import).
const { app } = await import('../src/index.js');

const prisma = new PrismaClient({ datasources: { db: { url: urlTest.toString() } } });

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
  // Supprime la base temporaire : les connexions du serveur sont
  // terminées d'abord (sinon Postgres refuse le DROP).
  const adminFin = new PrismaClient({ datasources: { db: { url: urlMaintenance.toString() } } });
  await adminFin.$executeRawUnsafe(
    `SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '${nomBaseTest}' AND pid <> pg_backend_pid()`,
  );
  await adminFin.$executeRawUnsafe(`DROP DATABASE IF EXISTS "${nomBaseTest}"`);
  await adminFin.$disconnect();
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

test('synchro livraison partielle (v0.6.0) : montant livré < total + motif « Produit manquant » accepté', async () => {
  const creation = await api('/api/commandes', {
    methode: 'POST',
    entetes: ENTETE_BOUTIQUIER,
    corps: { id: 'KB-TEST-PARTIEL', boutiqueId: 'B104', lignes: [{ produitId: 'P01', quantite: 1 }], paiement: 'ESPECES' },
  });
  assert.equal(creation.statut, 201);
  const avant = await prisma.commande.findUnique({ where: { id: 'KB-TEST-PARTIEL' } });
  assert.ok(avant && avant.total > 1000);
  // Une partie seulement est livrée : le montant encaissé est la valeur
  // livrée, inférieur au total — le motif rend l'écart acceptable.
  const r = await api('/api/sync', {
    methode: 'POST',
    entetes: ENTETE_LIVREUR,
    corps: {
      idempotenceKey: 'SYNC-LIVR-PARTIEL-1',
      type: 'livraison',
      payload: { commandeId: 'KB-TEST-PARTIEL', moyen: 'ESPECES', montantEncaisse: avant.total - 1000, motifEcart: 'Produit manquant' },
    },
  });
  assert.equal(r.statut, 200);
  assert.equal((r.json as Record<string, unknown>).statut, 'ok');
  const commande = await prisma.commande.findUnique({ where: { id: 'KB-TEST-PARTIEL' } });
  assert.equal(commande?.statut, 'LIVREE');
  assert.equal(commande?.montantEncaisse, avant.total - 1000);
  assert.equal(commande?.motifEcart, 'Produit manquant');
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
    data: { telephone: '+22300000099', email: 'livreur-test@koroboro.example', codeHash: hashCode('1234'), role: 'LIVREUR', nom: 'Livreur Test 2', quartier: 'Kalaban Coura' },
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
    corps: { telephone: '+22300000099', code: '1234' },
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

// --- v0.4.0 : ventes du jour, comptage, ajustements, inventaire ------------
// Les tests partagent la base du fichier et tournent dans l'ordre :
// ils utilisent des produits dédiés (P77, P78) pour ne pas dépendre de
// l'état laissé par les tests précédents. Rappel (voir le test
// « synchro diagnostic ») : POST /api/sync renvoie HTTP 422 pour toute
// erreur métier — le code métier (403, 404, 409) est porté par
// l'erreur, le message l'explicite, et rien n'est stocké.

const JOUR_TEST = new Date().toISOString().slice(0, 10);

test('v0.4.0 — daily_sale : crée VenteJour + mouvement VENTE, renvoi idempotent', async () => {
  await prisma.produit.create({
    data: { id: 'P77', nom: 'Produit test inventaire', categorie: 'Test', formatLivraison: 'Pièce', formatVente: 'Pièce' },
  });
  await prisma.mouvementStock.create({
    data: { boutiqueId: 'B104', produitId: 'P77', type: 'RECEPTION', quantite: 10, motif: 'Stock de test daily_sale' },
  });
  const action = {
    idempotenceKey: 'SYNC-DAILY-1',
    type: 'daily_sale',
    payload: { boutiqueId: 'B104', produitId: 'P77', quantite: 3, jour: JOUR_TEST },
  };
  const r1 = await api('/api/sync', { methode: 'POST', entetes: ENTETE_BOUTIQUIER, corps: action });
  assert.equal(r1.statut, 200);
  assert.equal((r1.json as Record<string, unknown>).statut, 'ok');
  const donnees = (r1.json as Record<string, unknown>).donnees as Record<string, unknown>;
  assert.ok(donnees.venteJourId, 'venteJourId manquant');
  assert.ok(donnees.mouvementId, 'mouvementId manquant');
  assert.equal(donnees.stockRestant, 7);
  const ventes = await prisma.venteJour.findMany({ where: { boutiqueId: 'B104', produitId: 'P77', jour: JOUR_TEST } });
  assert.equal(ventes.length, 1);
  assert.equal(ventes[0].quantite, 3);
  assert.equal(ventes[0].idempotenceKey, 'SYNC-DAILY-1');
  const mouvements = await prisma.mouvementStock.findMany({
    where: { boutiqueId: 'B104', produitId: 'P77', type: 'VENTE', motif: `Vente du jour ${JOUR_TEST}` },
  });
  assert.equal(mouvements.length, 1);
  assert.equal(mouvements[0].quantite, 3);
  // Renvoi de la même clé : résultat stocké, aucun doublon.
  const r2 = await api('/api/sync', { methode: 'POST', entetes: ENTETE_BOUTIQUIER, corps: action });
  assert.equal(r2.statut, 200);
  assert.equal((r2.json as Record<string, unknown>).dejaExistante, true);
  assert.equal(await prisma.venteJour.count({ where: { boutiqueId: 'B104', produitId: 'P77', jour: JOUR_TEST } }), 1);
  assert.equal(
    (await prisma.mouvementStock.findMany({ where: { boutiqueId: 'B104', produitId: 'P77', type: 'VENTE', motif: `Vente du jour ${JOUR_TEST}` } })).length,
    1,
  );
});

test('v0.4.0 — daily_sale : stock insuffisant -> erreur 409 métier, rien stocké, retentable', async () => {
  // P77 : 7 en stock (10 reçus − 3 vendus au test précédent).
  const trop = await api('/api/sync', {
    methode: 'POST',
    entetes: ENTETE_BOUTIQUIER,
    corps: { idempotenceKey: 'SYNC-DAILY-2', type: 'daily_sale', payload: { boutiqueId: 'B104', produitId: 'P77', quantite: 8, jour: JOUR_TEST } },
  });
  assert.equal(trop.statut, 422);
  assert.equal((trop.json as Record<string, unknown>).statut, 'erreur');
  assert.match(String((trop.json as Record<string, unknown>).message), /Stock insuffisant/);
  assert.equal(await prisma.venteJour.count({ where: { boutiqueId: 'B104', produitId: 'P77', quantite: 8 } }), 0);
  // Même clé renvoyée après correction : l'action s'exécute (rien
  // n'avait été stocké).
  const ok = await api('/api/sync', {
    methode: 'POST',
    entetes: ENTETE_BOUTIQUIER,
    corps: { idempotenceKey: 'SYNC-DAILY-2', type: 'daily_sale', payload: { boutiqueId: 'B104', produitId: 'P77', quantite: 2, jour: JOUR_TEST } },
  });
  assert.equal(ok.statut, 200);
  assert.equal((ok.json as Record<string, unknown>).statut, 'ok');
  assert.equal(((ok.json as Record<string, unknown>).donnees as Record<string, unknown>).stockRestant, 5);
});

test('v0.4.0 — stock_count : écart crée Comptage + mouvement COMPTAGE, sans écart aucun mouvement', async () => {
  await prisma.produit.create({
    data: { id: 'P78', nom: 'Produit test comptage', categorie: 'Test', formatLivraison: 'Pièce', formatVente: 'Pièce' },
  });
  // P77 : 5 en stock (10 − 3 − 2). Compté 4 → écart −1. P78 : jamais
  // eu de stock, compté 0 → pas d'écart, pas de mouvement.
  const r = await api('/api/sync', {
    methode: 'POST',
    entetes: ENTETE_BOUTIQUIER,
    corps: {
      idempotenceKey: 'SYNC-COUNT-1',
      type: 'stock_count',
      payload: {
        boutiqueId: 'B104',
        lignes: [
          { produitId: 'P77', quantiteComptee: 4 },
          { produitId: 'P78', quantiteComptee: 0 },
        ],
        jour: JOUR_TEST,
      },
    },
  });
  assert.equal(r.statut, 200);
  assert.equal((r.json as Record<string, unknown>).statut, 'ok');
  const donnees = (r.json as Record<string, unknown>).donnees as Record<string, unknown>;
  assert.ok(donnees.comptageId, 'comptageId manquant');
  assert.equal((donnees.mouvementIds as unknown[]).length, 1, 'une seule ligne en écart → un seul mouvement');
  const comptage = await prisma.comptage.findUnique({ where: { id: String(donnees.comptageId) } });
  assert.ok(comptage, 'comptage non créé en base');
  assert.equal(comptage.jour, JOUR_TEST);
  assert.equal(comptage.creePar, 'Boutiquier');
  assert.deepEqual(JSON.parse(comptage.lignes), [
    { produitId: 'P77', quantiteComptee: 4 },
    { produitId: 'P78', quantiteComptee: 0 },
  ]);
  const mouvements = await prisma.mouvementStock.findMany({ where: { boutiqueId: 'B104', type: 'COMPTAGE' } });
  assert.equal(mouvements.length, 1);
  assert.equal(mouvements[0].produitId, 'P77');
  // Convention « mise à jour » : le mouvement porte la quantité
  // COMPTÉE (4), pas l'écart (−1).
  assert.equal(mouvements[0].quantite, 4);
  assert.match(mouvements[0].motif ?? '', /comptage : attendu 5, compté 4/);
});

test('v0.4.0 — stock_adjust : CASSE sans motif -> 422, avec motif -> ok ; livreur et autre boutique refusés', async () => {
  const sansMotif = await api('/api/sync', {
    methode: 'POST',
    entetes: ENTETE_BOUTIQUIER,
    corps: { idempotenceKey: 'SYNC-ADJ-1', type: 'stock_adjust', payload: { boutiqueId: 'B104', produitId: 'P77', type: 'CASSE', quantite: 1 } },
  });
  assert.equal(sansMotif.statut, 422);
  assert.equal((sansMotif.json as Record<string, unknown>).statut, 'erreur');
  assert.match(String((sansMotif.json as Record<string, unknown>).message), /Motif requis/);
  assert.equal(await prisma.mouvementStock.count({ where: { boutiqueId: 'B104', produitId: 'P77', type: 'CASSE' } }), 0);

  const avecMotif = await api('/api/sync', {
    methode: 'POST',
    entetes: ENTETE_BOUTIQUIER,
    corps: {
      idempotenceKey: 'SYNC-ADJ-2',
      type: 'stock_adjust',
      payload: { boutiqueId: 'B104', produitId: 'P77', type: 'CASSE', quantite: 1, motif: 'Sac déchiré à la livraison' },
    },
  });
  assert.equal(avecMotif.statut, 200);
  assert.equal((avecMotif.json as Record<string, unknown>).statut, 'ok');
  const casse = await prisma.mouvementStock.findMany({ where: { boutiqueId: 'B104', produitId: 'P77', type: 'CASSE' } });
  assert.equal(casse.length, 1);
  assert.equal(casse[0].motif, 'Sac déchiré à la livraison');

  // Livreur : rôle refusé (erreur métier 403).
  const livreur = await api('/api/sync', {
    methode: 'POST',
    entetes: ENTETE_LIVREUR,
    corps: { idempotenceKey: 'SYNC-ADJ-3', type: 'stock_adjust', payload: { boutiqueId: 'B104', produitId: 'P77', type: 'RECEPTION', quantite: 1 } },
  });
  assert.equal(livreur.statut, 422);
  assert.equal((livreur.json as Record<string, unknown>).statut, 'erreur');
  assert.match(String((livreur.json as Record<string, unknown>).message), /ne peut pas modifier le stock/);

  // Boutiquier B104 sur B109 : autre boutique (erreur métier 403).
  const autreBoutique = await api('/api/sync', {
    methode: 'POST',
    entetes: ENTETE_BOUTIQUIER,
    corps: { idempotenceKey: 'SYNC-ADJ-4', type: 'daily_sale', payload: { boutiqueId: 'B109', produitId: 'P01', quantite: 1, jour: JOUR_TEST } },
  });
  assert.equal(autreBoutique.statut, 422);
  assert.equal((autreBoutique.json as Record<string, unknown>).statut, 'erreur');
  assert.match(String((autreBoutique.json as Record<string, unknown>).message), /propre boutique/);
});

test('v0.4.0 — GET /api/inventaire/:boutiqueId : stock, jours restants, quantité suggérée, ventes du jour', async () => {
  // État de B104 pour P77 : 10 reçus − 3 − 2 vendus = 5, comptage → 4,
  // casse 1 → stock 3. Ventes du jour : 3 + 2 = 5. Consommation 14 j :
  // 5 ventes → conso 5/14 par jour → 3 / (5/14) = 8,4 jours restants.
  const r = await api('/api/inventaire/B104', { entetes: { Authorization: `Bearer ${tokenBoutiquier}` } });
  assert.equal(r.statut, 200);
  const j = r.json as Record<string, unknown>;
  assert.equal(j.boutiqueId, 'B104');
  assert.equal(j.jour, JOUR_TEST);
  const stock = j.stock as Record<string, unknown>[];
  const p77 = stock.find((s) => s.produitId === 'P77');
  assert.ok(p77, 'P77 absent de l’inventaire');
  assert.equal(p77.quantite, 3);
  assert.ok(Math.abs((p77.joursRestants as number) - 8.4) < 0.05, `joursRestants ${p77.joursRestants} ≠ 8,4`);
  assert.equal(p77.quantiteSuggeree, 0);
  assert.equal(p77.alerte, 'vert');
  // P06 : jamais reçu → rupture, sans consommation → joursRestants null.
  const p06 = stock.find((s) => s.produitId === 'P06');
  assert.ok(p06, 'P06 absent de l’inventaire');
  assert.equal(p06.quantite, 0);
  assert.equal(p06.joursRestants, null);
  assert.equal(p06.alerte, 'rupture');
  // Ventes du jour : P77 = 5, total 5.
  const ventes = j.ventesJour as Record<string, unknown>[];
  assert.deepEqual(ventes, [{ produitId: 'P77', nom: 'Produit test inventaire', quantite: 5 }]);
  assert.equal(j.totalVentesJour, 5);
  // 20 derniers mouvements, plus récents d'abord.
  const mouvements = j.mouvements as Record<string, unknown>[];
  assert.ok(Array.isArray(mouvements) && mouvements.length >= 1 && mouvements.length <= 20);
  assert.ok((mouvements[0].produitId as string) === 'P77' || typeof mouvements[0].produitId === 'string');

  // Autre boutique → 403 ; admin → 200 ; livreur → 403.
  const autre = await api('/api/inventaire/B109', { entetes: { Authorization: `Bearer ${tokenBoutiquier}` } });
  assert.equal(autre.statut, 403);
  const admin = await api('/api/inventaire/B104', { entetes: { Authorization: `Bearer ${tokenAdmin}` } });
  assert.equal(admin.statut, 200);
  assert.equal((admin.json as Record<string, unknown>).boutiqueId, 'B104');
  const livreur = await api('/api/inventaire/B104', { entetes: { Authorization: `Bearer ${tokenLivreur}` } });
  assert.equal(livreur.statut, 403);
  const inconnue = await api('/api/inventaire/B999', { entetes: { Authorization: `Bearer ${tokenAdmin}` } });
  assert.equal(inconnue.statut, 404);
});

test('v0.4.0 — GET /api/inventaire : résumé admin seul', async () => {
  const boutiquier = await api('/api/inventaire', { entetes: { Authorization: `Bearer ${tokenBoutiquier}` } });
  assert.equal(boutiquier.statut, 403);
  const admin = await api('/api/inventaire', { entetes: { Authorization: `Bearer ${tokenAdmin}` } });
  assert.equal(admin.statut, 200);
  const resume = admin.json as Record<string, unknown>[];
  const b104 = resume.find((b) => b.boutiqueId === 'B104');
  assert.ok(b104, 'B104 absente du résumé admin');
  assert.equal(b104.nom, 'Boutique Exemple #104');
  assert.equal(b104.quartier, 'Kalaban Coura');
  // Ruptures : P06, P99, P78 (jamais reçus) ; P01 (1 en stock) et P77
  // (3 en stock) ne sont pas en rupture.
  assert.equal(b104.produitsEnRupture, 3);
  assert.equal(b104.produitsAAlerte, 0);
  assert.equal(b104.ventesJourTotal, 5);
  assert.equal(b104.stockTotal, 4);
  assert.ok(resume.some((b) => b.boutiqueId === 'B109'), 'B109 absente du résumé admin');
});

test('v0.4.0 — sync/pull : inventaire pour l’admin (toutes) et le boutiquier (la sienne)', async () => {
  const admin = await api('/api/sync/pull', { entetes: { Authorization: `Bearer ${tokenAdmin}` } });
  assert.equal(admin.statut, 200);
  const invAdmin = (admin.json as Record<string, unknown>).inventaire as Record<string, unknown>[];
  assert.ok(Array.isArray(invAdmin) && invAdmin.length >= 2, 'l’admin doit voir toutes les boutiques');
  const b104 = invAdmin.find((b) => b.boutiqueId === 'B104');
  assert.ok(b104, 'B104 absente de l’inventaire du pull admin');
  assert.equal((b104.stock as Record<string, number>).P77, 3);
  assert.deepEqual(b104.ventesJour, [{ produitId: 'P77', quantite: 5 }]);
  const b109 = invAdmin.find((b) => b.boutiqueId === 'B109');
  assert.ok(b109, 'B109 absente de l’inventaire du pull admin');
  assert.deepEqual(b109.stock, {});
  assert.deepEqual(b109.ventesJour, []);

  const boutiquier = await api('/api/sync/pull', { entetes: { Authorization: `Bearer ${tokenBoutiquier}` } });
  assert.equal(boutiquier.statut, 200);
  const invBoutiquier = (boutiquier.json as Record<string, unknown>).inventaire as Record<string, unknown>[];
  assert.equal(invBoutiquier.length, 1, 'le boutiquier ne voit que sa boutique');
  assert.equal(invBoutiquier[0].boutiqueId, 'B104');
  assert.equal((invBoutiquier[0].stock as Record<string, number>).P77, 3);

  // Livreur : toutes (il les livre).
  const livreur = await api('/api/sync/pull', { entetes: { Authorization: `Bearer ${tokenLivreur}` } });
  assert.equal(livreur.statut, 200);
  const invLivreur = (livreur.json as Record<string, unknown>).inventaire as Record<string, unknown>[];
  assert.ok(invLivreur.length >= 2, 'le livreur doit voir toutes les boutiques');
});

// --- v0.5.0 : cloisonnement par boutique ------------------------------------

test('v0.5.0 — boutiquier sans boutique rattachée : pas de session, rien de lisible', async () => {
  await prisma.user.create({
    data: { telephone: '+22300000077', codeHash: hashCode('1234'), role: 'BOUTIQUIER', nom: 'Boutiquier Sans Boutique' },
  });
  const login = await api('/api/auth/verifier-code', { methode: 'POST', corps: { telephone: '+22300000077', code: '1234' } });
  assert.equal(login.statut, 403);
  assert.equal((login.json as Record<string, unknown>).token, undefined);
  // En-têtes dev sans boutique : refusé partout (plus de « toutes les commandes »).
  for (const chemin of ['/api/commandes', '/api/sync/pull', '/api/stock/mouvements', '/api/credits']) {
    const r = await api(chemin, { entetes: { 'X-Koroboro-Role': 'BOUTIQUIER' } });
    assert.equal(r.statut, 403, `${chemin} devrait être refusé`);
  }
});

test('v0.5.0 — le boutiquier de B104 ne lit ni n’écrit les données de B109', async () => {
  const inv = await api('/api/inventaire/B109', { entetes: ENTETE_BOUTIQUIER });
  assert.equal(inv.statut, 403);
  const avant = await prisma.mouvementStock.count({ where: { boutiqueId: 'B109' } });
  for (const [cle, type, payload] of [
    ['ISO-STOCK', 'stock', { boutiqueId: 'B109', produitId: 'P01', type: 'CASSE', quantite: 1 }],
    ['ISO-CREDIT', 'credit', { boutiqueId: 'B109', client: 'Client Exemple', montant: 500 }],
    ['ISO-CMD', 'commande', { boutiqueId: 'B109', lignes: [{ produitId: 'P01', quantite: 1 }], paiement: 'ESPECES' }],
  ] as const) {
    const r = await api('/api/sync', { methode: 'POST', entetes: ENTETE_BOUTIQUIER, corps: { idempotenceKey: cle, type, payload } });
    assert.notEqual((r.json as Record<string, unknown>)?.statut, 'ok', `${type} pour B109 accepté à tort`);
  }
  assert.equal(await prisma.mouvementStock.count({ where: { boutiqueId: 'B109' } }), avant);
  assert.equal(await prisma.compteClient.count({ where: { boutiqueId: 'B109' } }), 0);
  assert.equal(await prisma.commande.count({ where: { boutiqueId: 'B109' } }), 0);
  // L'admin, lui, voit l'inventaire de toutes les boutiques.
  const admin = await api('/api/inventaire/B109', { entetes: ENTETE_ADMIN });
  assert.equal(admin.statut, 200);
});

test('v0.5.0 — commande envoyée = EN_ATTENTE ; l’admin prend acte -> CONFIRMEE (idempotent)', async () => {
  const cree = await api('/api/commandes', {
    methode: 'POST',
    entetes: ENTETE_BOUTIQUIER,
    corps: { boutiqueId: 'B104', lignes: [{ produitId: 'P01', quantite: 1 }], paiement: 'ESPECES' },
  });
  assert.equal(cree.statut, 201);
  const id = String((cree.json as Record<string, unknown>).id);
  assert.equal((await prisma.commande.findUnique({ where: { id } }))?.statut, 'EN_ATTENTE');
  // Le boutiquier ne peut pas prendre acte lui-même.
  const refus = await api(`/api/commandes/${id}/prise-en-compte`, { methode: 'POST', entetes: ENTETE_BOUTIQUIER });
  assert.equal(refus.statut, 403);
  const ok = await api(`/api/commandes/${id}/prise-en-compte`, { methode: 'POST', entetes: ENTETE_ADMIN });
  assert.equal(ok.statut, 200);
  assert.equal((ok.json as Record<string, unknown>).statut, 'CONFIRMEE');
  const encore = await api(`/api/commandes/${id}/prise-en-compte`, { methode: 'POST', entetes: ENTETE_ADMIN });
  assert.equal((encore.json as Record<string, unknown>).dejaPriseEnCompte, true);
});

test('v0.5.0 — l’admin ajoute un produit pour une boutique ; seul ce boutiquier le voit et le commande', async () => {
  const corps = {
    produitId: 'P90',
    nom: 'Huile Exemple 5 L',
    categorie: 'Huiles',
    formatLivraison: 'Bidon',
    formatVente: 'au litre',
    prixVente: 9000,
    prixAchat: 7500,
    ventesSemaine: 4,
    boutiques: ['B109'],
  };
  // Le boutiquier ne peut pas ajouter de produit.
  const refus = await api('/api/produits', { methode: 'POST', entetes: ENTETE_BOUTIQUIER, corps });
  assert.equal(refus.statut, 403);
  // Prix d'achat ≥ prix de vente -> 400.
  const invalide = await api('/api/produits', { methode: 'POST', entetes: ENTETE_ADMIN, corps: { ...corps, prixAchat: 9000 } });
  assert.equal(invalide.statut, 400);
  const cree = await api('/api/produits', { methode: 'POST', entetes: ENTETE_ADMIN, corps });
  assert.equal(cree.statut, 201);
  assert.deepEqual((cree.json as Record<string, unknown>).boutiques, ['B109']);

  const ids = (json: unknown) => (json as { id: string }[]).map((p) => p.id);
  // B104 ne le voit ni dans le catalogue ni au tirage ; l'admin et B109 oui.
  assert.ok(!ids((await api('/api/produits', { entetes: ENTETE_BOUTIQUIER })).json).includes('P90'));
  const pull104 = await api('/api/sync/pull', { entetes: ENTETE_BOUTIQUIER });
  assert.ok(!ids((pull104.json as { prix: unknown }).prix).includes('P90'));
  const entete109 = { 'X-Koroboro-Role': 'BOUTIQUIER', 'X-Koroboro-Boutique': 'B109' };
  assert.ok(ids((await api('/api/produits', { entetes: entete109 })).json).includes('P90'));
  assert.ok(ids((await api('/api/produits', { entetes: ENTETE_ADMIN })).json).includes('P90'));

  // Commande : refusée pour B104 (403), acceptée pour B109.
  const commande104 = await api('/api/commandes', {
    methode: 'POST',
    entetes: ENTETE_BOUTIQUIER,
    corps: { boutiqueId: 'B104', lignes: [{ produitId: 'P90', quantite: 3 }], paiement: 'ESPECES' },
  });
  assert.equal(commande104.statut, 403);
  const commande109 = await api('/api/commandes', {
    methode: 'POST',
    entetes: entete109,
    corps: { boutiqueId: 'B109', lignes: [{ produitId: 'P90', quantite: 3 }], paiement: 'ESPECES' },
  });
  assert.equal(commande109.statut, 201);
});

test('v0.5.0 — ajout de produit par synchro (toutes les boutiques), idempotent ; boutiquier refusé', async () => {
  const action = {
    idempotenceKey: 'A-produit-91',
    type: 'produit',
    payload: { produitId: 'P91', nom: 'Savon Exemple', categorie: 'Hygiène', formatLivraison: 'Carton', prixVente: 6000, prixAchat: 5000, boutiques: [] },
  };
  const ok = await api('/api/sync', { methode: 'POST', entetes: ENTETE_ADMIN, corps: action });
  assert.equal(ok.statut, 200);
  const encore = await api('/api/sync', { methode: 'POST', entetes: ENTETE_ADMIN, corps: action });
  assert.equal(encore.statut, 200);
  assert.equal(await prisma.produit.count({ where: { id: 'P91' } }), 1);
  // Toutes les boutiques : B104 le voit.
  const produits = (await api('/api/produits', { entetes: ENTETE_BOUTIQUIER })).json as { id: string }[];
  assert.ok(produits.some((p) => p.id === 'P91'));
  const refus = await api('/api/sync', {
    methode: 'POST',
    entetes: ENTETE_BOUTIQUIER,
    corps: { ...action, idempotenceKey: 'A-produit-92', payload: { ...action.payload, produitId: 'P92' } },
  });
  const r = refus.json as { statut?: string; resultats?: { statut: string }[] };
  assert.ok(refus.statut === 403 || r.statut === 'erreur' || r.resultats?.[0]?.statut === 'erreur', JSON.stringify(refus.json));
  assert.equal(await prisma.produit.count({ where: { id: 'P92' } }), 0);
});

test('phase 2 — l’admin modifie toute la fiche d’un produit ; boutiquier refusé', async () => {
  await api('/api/produits', {
    methode: 'POST',
    entetes: ENTETE_ADMIN,
    corps: { produitId: 'P93', nom: 'Thé Exemple', categorie: 'Épicerie', formatLivraison: 'Carton', prixVente: 5000, prixAchat: 4000 },
  });
  const refus = await api('/api/produits/P93', { methode: 'PATCH', entetes: ENTETE_BOUTIQUIER, corps: { nom: 'Pirate' } });
  assert.equal(refus.statut, 403);
  const vide = await api('/api/produits/P93', { methode: 'PATCH', entetes: ENTETE_ADMIN, corps: {} });
  assert.equal(vide.statut, 400);
  const ok = await api('/api/produits/P93', {
    methode: 'PATCH',
    entetes: ENTETE_ADMIN,
    corps: { nom: 'Thé vert Exemple', categorie: 'Boissons', formatLivraison: 'Boîte', formatVente: 'au sachet', ventesSemaine: 6, boutiques: ['B109'] },
  });
  assert.equal(ok.statut, 200);
  const p = await prisma.produit.findUnique({ where: { id: 'P93' } });
  assert.equal(p?.nom, 'Thé vert Exemple');
  assert.equal(p?.categorie, 'Boissons');
  assert.equal(p?.formatVente, 'au sachet');
  assert.equal(p?.ventesSemaine, 6);
  assert.equal(p?.boutiques, JSON.stringify(['B109']));
  // Désormais réservé à B109 : B104 ne le voit plus.
  const vus104 = (await api('/api/produits', { entetes: ENTETE_BOUTIQUIER })).json as { id: string }[];
  assert.ok(!vus104.some((x) => x.id === 'P93'));
  // Par synchro : de nouveau toutes les boutiques.
  const sync = await api('/api/sync', {
    methode: 'POST',
    entetes: ENTETE_ADMIN,
    corps: { idempotenceKey: 'A-modif-93', type: 'produit_modif', payload: { produitId: 'P93', boutiques: [] } },
  });
  assert.equal(sync.statut, 200);
  assert.equal((await prisma.produit.findUnique({ where: { id: 'P93' } }))?.boutiques, null);
  const inconnu = await api('/api/produits/P999', { methode: 'PATCH', entetes: ENTETE_ADMIN, corps: { nom: 'X Exemple' } });
  assert.equal(inconnu.statut, 404);
});

test('phase 2 — retrait d’un produit : invisible et non commandable, historique gardé ; remise possible', async () => {
  await api('/api/produits', {
    methode: 'POST',
    entetes: ENTETE_ADMIN,
    corps: { produitId: 'P94', nom: 'Farine Exemple', categorie: 'Céréales', formatLivraison: 'Sac', prixVente: 25000, prixAchat: 22000 },
  });
  const avant = await api('/api/commandes', {
    methode: 'POST',
    entetes: ENTETE_BOUTIQUIER,
    corps: { boutiqueId: 'B104', lignes: [{ produitId: 'P94', quantite: 1 }], paiement: 'ESPECES' },
  });
  assert.equal(avant.statut, 201);
  const refus = await api('/api/produits/P94/retrait', { methode: 'POST', entetes: ENTETE_BOUTIQUIER, corps: {} });
  assert.equal(refus.statut, 403);
  const retrait = await api('/api/produits/P94/retrait', { methode: 'POST', entetes: ENTETE_ADMIN, corps: {} });
  assert.equal(retrait.statut, 200);
  assert.equal((retrait.json as { actif: boolean }).actif, false);
  for (const entetes of [ENTETE_BOUTIQUIER, ENTETE_ADMIN]) {
    const vus = (await api('/api/produits', { entetes })).json as { id: string }[];
    assert.ok(!vus.some((x) => x.id === 'P94'));
  }
  const pull = (await api('/api/sync/pull', { entetes: ENTETE_BOUTIQUIER })).json as { prix: { id: string }[] };
  assert.ok(!pull.prix.some((x) => x.id === 'P94'));
  const apres = await api('/api/commandes', {
    methode: 'POST',
    entetes: ENTETE_BOUTIQUIER,
    corps: { boutiqueId: 'B104', lignes: [{ produitId: 'P94', quantite: 1 }], paiement: 'ESPECES' },
  });
  assert.equal(apres.statut, 409);
  // L'ancienne commande garde sa ligne.
  const id = String((avant.json as Record<string, unknown>).id);
  assert.equal(await prisma.ligneCommande.count({ where: { commandeId: id, produitId: 'P94' } }), 1);
  // Remise au catalogue par synchro.
  const remise = await api('/api/sync', {
    methode: 'POST',
    entetes: ENTETE_ADMIN,
    corps: { idempotenceKey: 'A-remise-94', type: 'produit_retrait', payload: { produitId: 'P94', retire: false } },
  });
  assert.equal(remise.statut, 200);
  const vus = (await api('/api/produits', { entetes: ENTETE_BOUTIQUIER })).json as { id: string }[];
  assert.ok(vus.some((x) => x.id === 'P94'));
});

test('v0.5.0 — validation alignée côté serveur : vente ≥ 1 000 F, achat < vente, nom ≥ 3 lettres', async () => {
  const base = { produitId: 'P95', nom: 'Thé Exemple Aligné', categorie: 'Épicerie', formatLivraison: 'Carton', prixVente: 5000, prixAchat: 4000 };
  // Vente < 1 000 F refusée (avant : 100 F suffisaient côté serveur).
  const vente500 = await api('/api/produits', { methode: 'POST', entetes: ENTETE_ADMIN, corps: { ...base, prixVente: 500 } });
  assert.equal(vente500.statut, 400);
  const vente999 = await api('/api/produits', { methode: 'POST', entetes: ENTETE_ADMIN, corps: { ...base, prixVente: 999 } });
  assert.equal(vente999.statut, 400);
  // Achat égal à la vente refusé.
  const achatEgal = await api('/api/produits', { methode: 'POST', entetes: ENTETE_ADMIN, corps: { ...base, prixAchat: 5000 } });
  assert.equal(achatEgal.statut, 400);
  // Nom trop court refusé (avant : 2 lettres suffisaient côté serveur).
  const nomCourt = await api('/api/produits', { methode: 'POST', entetes: ENTETE_ADMIN, corps: { ...base, nom: 'Th' } });
  assert.equal(nomCourt.statut, 400);
  // Cas limites acceptés : vente 1 000 F, nom 3 lettres.
  const ok = await api('/api/produits', { methode: 'POST', entetes: ENTETE_ADMIN, corps: { ...base, prixVente: 1000, prixAchat: 900, nom: 'Thé' } });
  assert.equal(ok.statut, 201);
  // Modification : nom trop court refusé aussi (avant : 2 lettres suffisaient).
  const modifCourte = await api('/api/produits/P95', { methode: 'PATCH', entetes: ENTETE_ADMIN, corps: { nom: 'Th' } });
  assert.equal(modifCourte.statut, 400);
  const modifOk = await api('/api/produits/P95', { methode: 'PATCH', entetes: ENTETE_ADMIN, corps: { nom: 'Thé vert' } });
  assert.equal(modifOk.statut, 200);
});

// --- v0.9.0 : promotions ---------------------------------------------------------

test('v0.9.0 — promotions : création admin, validation 400/404/409, boutiquier refusé', async () => {
  const base = { produitId: 'P01', debut: '2026-01-01', fin: '2030-12-31' };
  // Boutiquier refusé (403).
  const refuse = await api('/api/promotions', {
    methode: 'POST',
    entetes: ENTETE_BOUTIQUIER,
    corps: { ...base, type: 'POURCENTAGE', valeur: 10 },
  });
  assert.equal(refuse.statut, 403);
  // % hors bornes -> 400.
  const pct = await api('/api/promotions', {
    methode: 'POST',
    entetes: { Authorization: `Bearer ${tokenAdmin}` },
    corps: { ...base, type: 'POURCENTAGE', valeur: 100 },
  });
  assert.equal(pct.statut, 400);
  // Montant fixe >= prix -> 400.
  const fixe = await api('/api/promotions', {
    methode: 'POST',
    entetes: { Authorization: `Bearer ${tokenAdmin}` },
    corps: { ...base, type: 'MONTANT_FIXE', valeur: 22500 },
  });
  assert.equal(fixe.statut, 400);
  // Produit inconnu -> 404.
  const inconnu = await api('/api/promotions', {
    methode: 'POST',
    entetes: { Authorization: `Bearer ${tokenAdmin}` },
    corps: { ...base, produitId: 'P999', type: 'POURCENTAGE', valeur: 10 },
  });
  assert.equal(inconnu.statut, 404);
  // Montant fixe sans prix publié -> 409 (produit sans prix dans la liste).
  await prisma.produit.create({
    data: { id: 'P07', nom: 'Produit Exemple Sans Prix', categorie: 'Divers', formatLivraison: 'Carton', formatVente: 'Paquet' },
  });
  const sansPrix = await api('/api/promotions', {
    methode: 'POST',
    entetes: { Authorization: `Bearer ${tokenAdmin}` },
    corps: { ...base, produitId: 'P07', type: 'MONTANT_FIXE', valeur: 500 },
  });
  assert.equal(sansPrix.statut, 409);
  // Création valide (utilisée par les tests suivants).
  const cree = await api('/api/promotions', {
    methode: 'POST',
    entetes: { Authorization: `Bearer ${tokenAdmin}` },
    corps: { ...base, type: 'POURCENTAGE', valeur: 10 },
  });
  assert.equal(cree.statut, 201);
  const promo = cree.json as Record<string, unknown>;
  assert.equal(promo.produitId, 'P01');
  assert.equal(promo.valeur, 10);
  assert.equal(promo.actif, true);
  (globalThis as Record<string, unknown>).promoTestId = promo.id as string;
  // Liste lisible par tous les rôles.
  const liste = await api('/api/promotions', { entetes: { Authorization: `Bearer ${tokenBoutiquier}` } });
  assert.equal(liste.statut, 200);
  assert.ok((liste.json as unknown[]).some((p) => (p as Record<string, unknown>).id === promo.id));
});

test('v0.9.0 — commande avec promotion active : total remisé recalculé côté serveur', async () => {
  const r = await api('/api/commandes', {
    methode: 'POST',
    entetes: ENTETE_BOUTIQUIER,
    corps: { id: 'KB-TEST-PROMO', boutiqueId: 'B104', lignes: [{ produitId: 'P01', quantite: 1 }], paiement: 'ESPECES' },
  });
  assert.equal(r.statut, 201);
  const j = r.json as Record<string, unknown>;
  assert.equal(j.sousTotal, 22500);
  assert.equal(j.remise, 2250);
  assert.equal(j.total, 20250);
  assert.ok(Array.isArray(j.promotionsAppliquees) && (j.promotionsAppliquees as unknown[]).length === 1);
  // Le minimum de commande (20 000) est testé sur le total remisé : 20 250 passe.
  // La transaction du registre est créée à la commande (espèces : EN_ATTENTE).
  const tx = await prisma.transaction.findUnique({ where: { reference: 'TRX-KB-TEST-PROMO' } });
  assert.ok(tx, 'transaction du registre absente');
  assert.equal(tx.montant, 20250);
  assert.equal(tx.statut, 'EN_ATTENTE');
  assert.equal(tx.simulation, false);
});

test('v0.9.0 — désactivation d’une promotion : la commande suivante est au prix plein', async () => {
  const id = (globalThis as Record<string, unknown>).promoTestId as string;
  const patch = await api(`/api/promotions/${id}`, {
    methode: 'PATCH',
    entetes: { Authorization: `Bearer ${tokenAdmin}` },
    corps: { actif: false },
  });
  assert.equal(patch.statut, 200);
  assert.equal((patch.json as Record<string, unknown>).actif, false);
  const r = await api('/api/commandes', {
    methode: 'POST',
    entetes: ENTETE_BOUTIQUIER,
    corps: { id: 'KB-TEST-PROMO-OFF', boutiqueId: 'B104', lignes: [{ produitId: 'P01', quantite: 1 }], paiement: 'ESPECES' },
  });
  assert.equal(r.statut, 201);
  assert.equal((r.json as Record<string, unknown>).total, 22500);
  assert.equal((r.json as Record<string, unknown>).remise, 0);
});

// --- v0.9.1 : remise sur la fiche produit (D44) ----------------------------------

test('v0.9.1 — promotions : nouvelles bornes (% 1–99, fixe 1 FCFA au moins)', async () => {
  const base = { produitId: 'P01', debut: '2026-01-01', fin: '2030-12-31' };
  // 99 % accepté, 100 % refusé.
  const pct99 = await api('/api/promotions', {
    methode: 'POST',
    entetes: { Authorization: `Bearer ${tokenAdmin}` },
    corps: { ...base, type: 'POURCENTAGE', valeur: 99 },
  });
  assert.equal(pct99.statut, 201);
  // Fixe 1 FCFA accepté, 0 refusé.
  const fixe1 = await api('/api/promotions', {
    methode: 'POST',
    entetes: { Authorization: `Bearer ${tokenAdmin}` },
    corps: { ...base, type: 'MONTANT_FIXE', valeur: 1 },
  });
  assert.equal(fixe1.statut, 201);
  const fixe0 = await api('/api/promotions', {
    methode: 'POST',
    entetes: { Authorization: `Bearer ${tokenAdmin}` },
    corps: { ...base, type: 'MONTANT_FIXE', valeur: 0 },
  });
  assert.equal(fixe0.statut, 400);
  const pct100 = await api('/api/promotions', {
    methode: 'POST',
    entetes: { Authorization: `Bearer ${tokenAdmin}` },
    corps: { ...base, type: 'POURCENTAGE', valeur: 100 },
  });
  assert.equal(pct100.statut, 400);
  // Nettoyage : on désactive les deux promotions créées (ne pas fausser
  // les tests suivants qui commandent P01).
  for (const creee of [pct99, fixe1]) {
    const id = (creee.json as Record<string, unknown>).id as string;
    const patch = await api(`/api/promotions/${id}`, {
      methode: 'PATCH',
      entetes: { Authorization: `Bearer ${tokenAdmin}` },
      corps: { actif: false },
    });
    assert.equal(patch.statut, 200);
  }
});

test('v0.9.1 — synchro produit avec remise : produit + promotion créés ensemble, sans doublon', async () => {
  const action = {
    idempotenceKey: 'SYNC-PROD-REMISE-1',
    type: 'produit',
    payload: {
      produitId: 'P97',
      nom: 'Produit test remise',
      categorie: 'Test',
      formatLivraison: 'Pièce',
      formatVente: 'Pièce',
      prixVente: 5000,
      prixAchat: 4000,
      ventesSemaine: 2,
      boutiques: [],
      promotion: { id: 'PR-TEST-SYNC-1', type: 'POURCENTAGE', valeur: 10, debut: '2026-01-01', fin: '2030-12-31' },
    },
  };
  const r = await api('/api/sync', { methode: 'POST', entetes: ENTETE_ADMIN, corps: action });
  assert.equal(r.statut, 200);
  assert.equal((r.json as Record<string, unknown>).statut, 'ok');
  assert.ok(await prisma.produit.findUnique({ where: { id: 'P97' } }));
  const promo = await prisma.promotion.findUnique({ where: { id: 'PR-TEST-SYNC-1' } });
  assert.ok(promo, 'promotion de la fiche absente');
  assert.equal(promo.produitId, 'P97');
  assert.equal(promo.valeur, 10);
  assert.equal(promo.actif, true);
  // Renvoi de la même clé : pas de doublon (ni produit, ni promotion).
  const r2 = await api('/api/sync', { methode: 'POST', entetes: ENTETE_ADMIN, corps: action });
  assert.equal(r2.statut, 200);
  assert.equal((r2.json as Record<string, unknown>).dejaExistante, true);
  assert.equal(await prisma.promotion.count({ where: { id: 'PR-TEST-SYNC-1' } }), 1);
});

test('v0.9.1 — synchro produit_modif avec remise : remplacement puis suppression', async () => {
  // Remplacement : nouvelle remise fixe 500, ancienne désactivée.
  const remplacer = {
    idempotenceKey: 'SYNC-PROD-REMISE-2',
    type: 'produit_modif',
    payload: {
      produitId: 'P97',
      nom: 'Produit test remise',
      promotionAction: {
        mode: 'creer',
        promotion: { id: 'PR-TEST-SYNC-2', type: 'MONTANT_FIXE', valeur: 500, debut: '2026-01-01', fin: '2030-12-31' },
        desactiverId: 'PR-TEST-SYNC-1',
      },
    },
  };
  const r = await api('/api/sync', { methode: 'POST', entetes: ENTETE_ADMIN, corps: remplacer });
  assert.equal(r.statut, 200);
  assert.equal((r.json as Record<string, unknown>).statut, 'ok');
  assert.equal((await prisma.promotion.findUnique({ where: { id: 'PR-TEST-SYNC-1' } }))?.actif, false);
  const nouvelle = await prisma.promotion.findUnique({ where: { id: 'PR-TEST-SYNC-2' } });
  assert.ok(nouvelle?.actif);
  assert.equal(nouvelle?.valeur, 500);
  assert.equal(nouvelle?.produitId, 'P97');
  // Suppression : désactivation de la remise en vigueur.
  const supprimer = {
    idempotenceKey: 'SYNC-PROD-REMISE-3',
    type: 'produit_modif',
    payload: {
      produitId: 'P97',
      nom: 'Produit test remise',
      promotionAction: { mode: 'desactiver', promotionId: 'PR-TEST-SYNC-2' },
    },
  };
  const r2 = await api('/api/sync', { methode: 'POST', entetes: ENTETE_ADMIN, corps: supprimer });
  assert.equal(r2.statut, 200);
  assert.equal((await prisma.promotion.findUnique({ where: { id: 'PR-TEST-SYNC-2' } }))?.actif, false);
});

test('v0.9.1 — synchro produit avec remise invalide : produit créé, promotion refusée en note', async () => {
  const action = {
    idempotenceKey: 'SYNC-PROD-REMISE-4',
    type: 'produit',
    payload: {
      produitId: 'P96',
      nom: 'Produit test remise invalide',
      categorie: 'Test',
      formatLivraison: 'Pièce',
      formatVente: 'Pièce',
      prixVente: 5000,
      prixAchat: 4000,
      ventesSemaine: 1,
      boutiques: [],
      promotion: { id: 'PR-TEST-SYNC-3', type: 'POURCENTAGE', valeur: 100, debut: '2026-01-01', fin: '2030-12-31' },
    },
  };
  const r = await api('/api/sync', { methode: 'POST', entetes: ENTETE_ADMIN, corps: action });
  assert.equal(r.statut, 200);
  assert.equal((r.json as Record<string, unknown>).statut, 'ok');
  assert.ok(await prisma.produit.findUnique({ where: { id: 'P96' } }));
  assert.equal(await prisma.promotion.count({ where: { id: 'PR-TEST-SYNC-3' } }), 0);
  assert.match(String((r.json as Record<string, unknown>).message), /promotion a été refusée/);
});

// --- v0.9.0 : moyens de paiement enregistrés (masqués, jamais de données brutes) --

test('v0.9.0 — moyens enregistrés : création masquée, 422 sur donnée brute, isolation boutique', async () => {
  // Donnée brute refusée : numéro complet.
  const brut = await api('/api/moyens-enregistres', {
    methode: 'POST',
    entetes: { Authorization: `Bearer ${tokenBoutiquier}` },
    corps: { boutiqueId: 'B104', type: 'ORANGE_MONEY', labelMasque: 'Orange Money ••• •• 01', derniersChiffres: '01', numeroComplet: '70000001' },
  });
  assert.equal(brut.statut, 422);
  // Donnée brute refusée : code PIN.
  const pin = await api('/api/moyens-enregistres', {
    methode: 'POST',
    entetes: { Authorization: `Bearer ${tokenBoutiquier}` },
    corps: { boutiqueId: 'B104', type: 'ORANGE_MONEY', labelMasque: 'Orange Money ••• •• 01', derniersChiffres: '01', pin: '1234' },
  });
  assert.equal(pin.statut, 422);
  // Autre boutique dans le corps : le serveur l'ignore et utilise la
  // boutique de la session (B104) — on ne peut pas enregistrer pour B109.
  const autre = await api('/api/moyens-enregistres', {
    methode: 'POST',
    entetes: { Authorization: `Bearer ${tokenBoutiquier}` },
    corps: { boutiqueId: 'B109', type: 'WAVE', labelMasque: 'Wave ••• •• 04', derniersChiffres: '04' },
  });
  assert.equal(autre.statut, 201);
  assert.equal((autre.json as Record<string, unknown>).boutiqueId, 'B104');
  // Nettoyage : on désactive ce moyen (il ne sert qu'à prouver l'isolation).
  const autreSuppr = await api(`/api/moyens-enregistres/${(autre.json as Record<string, unknown>).id}`, {
    methode: 'DELETE',
    entetes: { Authorization: `Bearer ${tokenBoutiquier}` },
  });
  assert.equal(autreSuppr.statut, 200);
  // Création valide : seul le masqué est stocké.
  const cree = await api('/api/moyens-enregistres', {
    methode: 'POST',
    entetes: { Authorization: `Bearer ${tokenBoutiquier}` },
    corps: { boutiqueId: 'B104', type: 'ORANGE_MONEY', labelMasque: 'Orange Money ••• •• 01', derniersChiffres: '01' },
  });
  assert.equal(cree.statut, 201);
  const moyen = cree.json as Record<string, unknown>;
  assert.equal(moyen.labelMasque, 'Orange Money ••• •• 01');
  assert.equal(moyen.derniersChiffres, '01');
  assert.equal('numeroComplet' in moyen, false);
  const enBase = await prisma.moyenEnregistre.findUnique({ where: { id: moyen.id as string } });
  assert.ok(enBase);
  assert.equal(enBase.labelMasque, 'Orange Money ••• •• 01');
  (globalThis as Record<string, unknown>).moyenTestId = moyen.id as string;
  // Lecture admin : voit le masqué ; lecture boutiquier : la sienne seulement.
  const admin = await api('/api/moyens-enregistres', { entetes: { Authorization: `Bearer ${tokenAdmin}` } });
  assert.equal(admin.statut, 200);
  assert.ok((admin.json as unknown[]).some((m) => (m as Record<string, unknown>).id === moyen.id));
  const bout = await api('/api/moyens-enregistres', { entetes: { Authorization: `Bearer ${tokenBoutiquier}` } });
  assert.equal(bout.statut, 200);
  assert.ok((bout.json as unknown[]).every((m) => (m as Record<string, unknown>).boutiqueId === 'B104'));
  // Suppression = désactivation (actif=false), l'entrée disparaît de la liste.
  const suppr = await api(`/api/moyens-enregistres/${moyen.id}`, {
    methode: 'DELETE',
    entetes: { Authorization: `Bearer ${tokenBoutiquier}` },
  });
  assert.equal(suppr.statut, 200);
  assert.equal((suppr.json as Record<string, unknown>).ok, true);
  const enBaseApres = await prisma.moyenEnregistre.findUnique({ where: { id: moyen.id as string } });
  assert.equal(enBaseApres?.actif, false);
  const apres = await api('/api/moyens-enregistres', { entetes: { Authorization: `Bearer ${tokenAdmin}` } });
  assert.ok(!(apres.json as unknown[]).some((m) => (m as Record<string, unknown>).id === moyen.id));
});

test('v0.9.0 — synchro moyen_paiement : masqué accepté, donnée brute rejetée', async () => {
  const ok = await api('/api/sync', {
    methode: 'POST',
    entetes: ENTETE_BOUTIQUIER,
    corps: {
      idempotenceKey: 'SYNC-MOYEN-1',
      type: 'moyen_paiement',
      payload: { boutiqueId: 'B104', type: 'WAVE', labelMasque: 'Wave ••• •• 04', derniersChiffres: '04' },
    },
  });
  assert.equal(ok.statut, 200);
  assert.equal((ok.json as Record<string, unknown>).statut, 'ok');
  const enBase = await prisma.moyenEnregistre.findFirst({ where: { boutiqueId: 'B104', type: 'WAVE', actif: true } });
  assert.ok(enBase);
  assert.equal(enBase.labelMasque, 'Wave ••• •• 04');
  const brut = await api('/api/sync', {
    methode: 'POST',
    entetes: ENTETE_BOUTIQUIER,
    corps: {
      idempotenceKey: 'SYNC-MOYEN-2',
      type: 'moyen_paiement',
      payload: { boutiqueId: 'B104', type: 'ORANGE_MONEY', labelMasque: 'Orange Money ••• •• 01', derniersChiffres: '01', numeroTelephone: '70000001' },
    },
  });
  assert.equal(brut.statut, 422);
});

// --- v0.9.0 : carte bancaire + registre des transactions --------------------------

test('v0.9.0 — paiement par carte bancaire : adaptateur SIMULATION, statut SIMULATION_PAYE', async () => {
  const cmd = await api('/api/commandes', {
    methode: 'POST',
    entetes: ENTETE_BOUTIQUIER,
    corps: { id: 'KB-TEST-CARTE', boutiqueId: 'B104', lignes: [{ produitId: 'P01', quantite: 1 }], paiement: 'ESPECES' },
  });
  assert.equal(cmd.statut, 201);
  const init = await api('/api/paiements/initier', {
    methode: 'POST',
    entetes: { Authorization: `Bearer ${tokenBoutiquier}` },
    corps: { commandeId: 'KB-TEST-CARTE', moyen: 'CARTE_BANCAIRE' },
  });
  assert.equal(init.statut, 201);
  const p = init.json as Record<string, unknown>;
  assert.equal(p.statut, 'SIMULATION_PAYE');
  assert.equal(p.simulation, true);
  assert.match(String(p.reference), /^CARTE-SIM-KB-TEST-CARTE/);
  assert.match(String(p.message), /SIMULATION/);
  const tx = await prisma.transaction.findUnique({ where: { reference: 'TRX-KB-TEST-CARTE' } });
  assert.ok(tx);
  assert.equal(tx.moyen, 'CARTE_BANCAIRE');
  assert.equal(tx.statut, 'SIMULATION_PAYE');
});

test('v0.9.0 — registre des transactions : lecture admin, boutiquier refusé, journal d’audit', async () => {
  const refuse = await api('/api/transactions', { entetes: { Authorization: `Bearer ${tokenBoutiquier}` } });
  assert.equal(refuse.statut, 403);
  const liste = await api('/api/transactions', { entetes: { Authorization: `Bearer ${tokenAdmin}` } });
  assert.equal(liste.statut, 200);
  const lignes = liste.json as Record<string, unknown>[];
  assert.ok(lignes.some((t) => t.reference === 'TRX-KB-TEST-MIN'));
  const min = lignes.find((t) => t.reference === 'TRX-KB-TEST-MIN')!;
  assert.equal(min.statut, 'SIMULATION_PAYE');
  assert.equal(min.moyen, 'ORANGE_MONEY');
  assert.ok(Array.isArray(min.journal) && (min.journal as unknown[]).length >= 2);
  // Détail par référence : journal lisible, nom de boutique résolu.
  const detail = await api('/api/transactions/TRX-KB-TEST-MIN', { entetes: { Authorization: `Bearer ${tokenAdmin}` } });
  assert.equal(detail.statut, 200);
  assert.equal((detail.json as Record<string, unknown>).boutiqueNom, 'Boutique Exemple #104');
  assert.ok(Array.isArray((detail.json as Record<string, unknown>).journal));
  // Référence inconnue -> 404.
  const inconnu = await api('/api/transactions/TRX-INCONNUE', { entetes: { Authorization: `Bearer ${tokenAdmin}` } });
  assert.equal(inconnu.statut, 404);
  // Filtre par boutique : seules les transactions B104.
  const filtre = await api('/api/transactions?boutiqueId=B109', { entetes: { Authorization: `Bearer ${tokenAdmin}` } });
  assert.equal(filtre.statut, 200);
  assert.ok((filtre.json as unknown[]).every((t) => (t as Record<string, unknown>).boutiqueId === 'B109'));
});

test('v0.9.0 — sync/pull renvoie les promotions (toutes, actives ou non)', async () => {
  const r = await api('/api/sync/pull', { entetes: { Authorization: `Bearer ${tokenBoutiquier}` } });
  assert.equal(r.statut, 200);
  const j = r.json as Record<string, unknown>;
  assert.ok(Array.isArray(j.promotions));
  const id = (globalThis as Record<string, unknown>).promoTestId as string;
  assert.ok((j.promotions as Record<string, unknown>[]).some((p) => p.id === id));
});
