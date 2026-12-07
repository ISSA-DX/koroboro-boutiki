// ---------------------------------------------------------------------------
// Tests du circuit livreur 0.9.0 (D39) — Koroboro Boutiki
// ---------------------------------------------------------------------------
// Lance avec : npm test   (tsx --test tests/)
// Base PostgreSQL temporaire propre au processus (jamais koroboro_dev),
// comme api.test.ts. Couvre : circuit complet boutiquier → admin →
// livreur → confirmation via les actions de synchro et les endpoints REST,
// transitions illégales (422), rôles interdits (403), livraison partielle
// (LIVREE_PARTIELLE, jamais « livrée » trompeuse), échec + replanification,
// refus du livreur, messagerie par livraison (visibilité par rôle,
// idempotence), et idempotence de la synchro du circuit.
// ---------------------------------------------------------------------------

import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { PrismaClient } from '@prisma/client';
import { hashCode } from '../src/auth.js';

process.env.NODE_ENV = 'test';

const urlBase = new URL(process.env.DATABASE_URL ?? 'postgresql://koroboro:koroboro@localhost:5432/koroboro_test');
const nomBaseDefaut = urlBase.pathname.replace(/^\//, '') || 'koroboro_test';
const nomBaseTest = `${nomBaseDefaut}_${process.pid}_${Date.now().toString(36)}`;
const urlTest = new URL(urlBase);
urlTest.pathname = `/${nomBaseTest}`;
process.env.DATABASE_URL = urlTest.toString();
const urlMaintenance = new URL(urlBase);
urlMaintenance.pathname = '/postgres';

const racineServeur = fileURLToPath(new URL('..', import.meta.url));

const adminBase = new PrismaClient({ datasources: { db: { url: urlMaintenance.toString() } } });
await adminBase.$executeRawUnsafe(`CREATE DATABASE "${nomBaseTest}"`);
await adminBase.$disconnect();

execSync('npx prisma db push --skip-generate', {
  cwd: racineServeur,
  stdio: 'pipe',
  env: { ...process.env, DATABASE_URL: urlTest.toString() },
});

const { app } = await import('../src/index.js');

const prisma = new PrismaClient({ datasources: { db: { url: urlTest.toString() } } });

let base = '';
let serveur: ReturnType<typeof app.listen>;
let tokenBoutiquier = '';
let tokenBoutiquier109 = '';
let tokenAdmin = '';
let tokenLivreur = '';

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

const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

let compteurCle = 0;
/** Une action de synchro avec une clé d'idempotence unique. */
async function sync(token: string, type: string, payload: Record<string, unknown>, cle?: string) {
  compteurCle += 1;
  return api('/api/sync', {
    methode: 'POST',
    entetes: bearer(token),
    corps: { idempotenceKey: cle ?? `CIR-${compteurCle}`, type, payload },
  });
}

/** Crée une commande boutiquier (ESPECES, 1 × Riz Gambiaka = 22 500 FCFA). */
async function creerCommande(id: string) {
  const r = await api('/api/commandes', {
    methode: 'POST',
    entetes: bearer(tokenBoutiquier),
    corps: { id, boutiqueId: 'B104', lignes: [{ produitId: 'P01', quantite: 1 }], paiement: 'ESPECES' },
  });
  assert.equal(r.statut, 201, `création ${id} : ${r.texte}`);
  return r;
}

async function statutCommande(id: string) {
  const commande = await prisma.commande.findUnique({ where: { id } });
  return commande?.statut;
}

/** Avance une commande jusqu'à EN_ROUTE par le circuit (admin + livreur). */
async function jusquEnRoute(id: string) {
  await creerCommande(id);
  assert.equal((await sync(tokenAdmin, 'commande_validee', { commandeId: id })).statut, 200);
  assert.equal((await sync(tokenAdmin, 'commande_preparee', { commandeId: id })).statut, 200);
  assert.equal(
    (await sync(tokenAdmin, 'commande_assignee', { commandeId: id, livreur: 'Livreur Test', jour: 'Aujourd’hui' })).statut,
    200,
  );
  assert.equal((await sync(tokenLivreur, 'commande_acceptee', { commandeId: id })).statut, 200);
  assert.equal((await sync(tokenLivreur, 'commande_retiree', { commandeId: id })).statut, 200);
  assert.equal(await statutCommande(id), 'EN_ROUTE');
}

before(async () => {
  await prisma.boutique.create({
    data: { id: 'B104', nom: 'Boutique Exemple #104', gerant: 'Gérant Exemple', telephone: '00 00 00 00', quartier: 'Kalaban Coura', statut: 'ACTIVE' },
  });
  await prisma.boutique.create({
    data: { id: 'B109', nom: 'Boutique Exemple #109', gerant: 'Gérante Exemple', telephone: '00 00 00 00', quartier: 'Sébénikoro', statut: 'ACTIVE' },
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
      { telephone: '+22300000004', email: 'boutiquier109@koroboro.example', codeHash, role: 'BOUTIQUIER', nom: 'Boutiquier 109', boutiqueId: 'B109' },
      { telephone: '+22300000002', email: 'admin@koroboro.example', codeHash, role: 'ADMIN', nom: 'Admin Test' },
      { telephone: '+22300000003', codeHash, role: 'LIVREUR', nom: 'Livreur Test', quartier: 'Kalaban Coura' },
    ],
  });

  serveur = app.listen(0);
  await new Promise<void>((resolve) => serveur.once('listening', resolve));
  const adresse = serveur.address();
  const port = typeof adresse === 'object' && adresse ? adresse.port : 0;
  base = `http://127.0.0.1:${port}`;

  for (const [identifiant, cible] of [
    [{ telephone: '+22300000001' }, 'boutiquier'],
    [{ telephone: '+22300000004' }, 'boutiquier109'],
    [{ email: 'admin@koroboro.example' }, 'admin'],
    [{ telephone: '+22300000003' }, 'livreur'],
  ] as const) {
    const r = await api('/api/auth/verifier-code', { methode: 'POST', corps: { ...identifiant, code: '1234' } });
    assert.equal(r.statut, 200, `connexion ${JSON.stringify(identifiant)} : ${r.texte}`);
    const token = (r.json as Record<string, unknown>).token as string;
    if (cible === 'boutiquier') tokenBoutiquier = token;
    if (cible === 'boutiquier109') tokenBoutiquier109 = token;
    if (cible === 'admin') tokenAdmin = token;
    if (cible === 'livreur') tokenLivreur = token;
  }
});

after(async () => {
  await new Promise<void>((resolve) => serveur.close(() => resolve()));
  await prisma.$disconnect();
  const adminFin = new PrismaClient({ datasources: { db: { url: urlMaintenance.toString() } } });
  await adminFin.$executeRawUnsafe(
    `SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '${nomBaseTest}' AND pid <> pg_backend_pid()`,
  );
  await adminFin.$executeRawUnsafe(`DROP DATABASE IF EXISTS "${nomBaseTest}"`);
  await adminFin.$disconnect();
});

test('circuit nominal complet via synchro : EN_ATTENTE → CONFIRMEE → PREPAREE → ASSIGNEE → ACCEPTEE → EN_ROUTE → LIVREE → RECEPTIONNEE', async () => {
  await creerCommande('KB-CIR-001');
  assert.equal(await statutCommande('KB-CIR-001'), 'EN_ATTENTE');

  const validee = await sync(tokenAdmin, 'commande_validee', { commandeId: 'KB-CIR-001' });
  assert.equal(validee.statut, 200);
  assert.equal((validee.json as Record<string, unknown>).statut, 'ok');
  assert.equal(await statutCommande('KB-CIR-001'), 'CONFIRMEE');

  const preparee = await sync(tokenAdmin, 'commande_preparee', { commandeId: 'KB-CIR-001' });
  assert.equal(preparee.statut, 200);
  assert.equal(await statutCommande('KB-CIR-001'), 'PREPAREE');

  const assignee = await sync(tokenAdmin, 'commande_assignee', { commandeId: 'KB-CIR-001', livreur: 'Livreur Test', jour: 'Aujourd’hui' });
  assert.equal(assignee.statut, 200);
  assert.equal(await statutCommande('KB-CIR-001'), 'ASSIGNEE');
  const apresAssignation = await prisma.commande.findUnique({ where: { id: 'KB-CIR-001' } });
  assert.equal(apresAssignation?.livreur, 'Livreur Test');

  const acceptee = await sync(tokenLivreur, 'commande_acceptee', { commandeId: 'KB-CIR-001' });
  assert.equal(acceptee.statut, 200);
  assert.equal(await statutCommande('KB-CIR-001'), 'ACCEPTEE');

  const retiree = await sync(tokenLivreur, 'commande_retiree', { commandeId: 'KB-CIR-001' });
  assert.equal(retiree.statut, 200);
  assert.equal(await statutCommande('KB-CIR-001'), 'EN_ROUTE');

  const livree = await sync(tokenLivreur, 'livraison', { commandeId: 'KB-CIR-001', moyen: 'ESPECES', montantEncaisse: 22500 });
  assert.equal(livree.statut, 200);
  assert.equal(await statutCommande('KB-CIR-001'), 'LIVREE');

  const reception = await api('/api/commandes/KB-CIR-001/reception', {
    methode: 'POST',
    entetes: bearer(tokenBoutiquier),
    corps: { lignes: [{ produitId: 'P01', quantiteRecue: 1 }] },
  });
  assert.equal(reception.statut, 200, reception.texte);
  // Côté serveur, la commande reste LIVREE après réception (« réceptionnée »
  // est un état local mobile) — la réception est prouvée par le marqueur
  // receptionneeLe sur la fiche Livraison.
  assert.equal(await statutCommande('KB-CIR-001'), 'LIVREE');
  const livraisonRecue = await prisma.livraison.findUnique({ where: { commandeId: 'KB-CIR-001' } });
  assert.ok(livraisonRecue?.receptionneeLe, 'marqueur de réception absent');
  // Une deuxième réception est refusée (409, garde anti-doublon).
  const reception2 = await api('/api/commandes/KB-CIR-001/reception', {
    methode: 'POST',
    entetes: bearer(tokenBoutiquier),
    corps: { lignes: [{ produitId: 'P01', quantiteRecue: 1 }] },
  });
  assert.equal(reception2.statut, 409);
});

test('circuit nominal via endpoints REST (admin + livreur)', async () => {
  await creerCommande('KB-CIR-002');
  const preparerTropTot = await api('/api/commandes/KB-CIR-002/preparer', { methode: 'POST', entetes: bearer(tokenAdmin) });
  assert.equal(preparerTropTot.statut, 422);

  const priseEnCompte = await api('/api/commandes/KB-CIR-002/prise-en-compte', { methode: 'POST', entetes: bearer(tokenAdmin) });
  assert.equal(priseEnCompte.statut, 200, priseEnCompte.texte);
  assert.equal(await statutCommande('KB-CIR-002'), 'CONFIRMEE');

  const preparer = await api('/api/commandes/KB-CIR-002/preparer', { methode: 'POST', entetes: bearer(tokenAdmin) });
  assert.equal(preparer.statut, 200);
  assert.equal(await statutCommande('KB-CIR-002'), 'PREPAREE');

  const assigner = await api('/api/commandes/KB-CIR-002/assigner', {
    methode: 'POST',
    entetes: bearer(tokenAdmin),
    corps: { livreur: 'Livreur Test', jour: 'Aujourd’hui' },
  });
  assert.equal(assigner.statut, 200);
  assert.equal(await statutCommande('KB-CIR-002'), 'ASSIGNEE');

  const accepter = await api('/api/commandes/KB-CIR-002/accepter', { methode: 'POST', entetes: bearer(tokenLivreur) });
  assert.equal(accepter.statut, 200);
  assert.equal(await statutCommande('KB-CIR-002'), 'ACCEPTEE');

  const retirer = await api('/api/commandes/KB-CIR-002/retirer', { methode: 'POST', entetes: bearer(tokenLivreur) });
  assert.equal(retirer.statut, 200);
  assert.equal(await statutCommande('KB-CIR-002'), 'EN_ROUTE');
});

test('transitions illégales -> 422 et rôles interdits -> 403', async () => {
  await creerCommande('KB-CIR-003');
  // Assigner une commande encore en attente : impossible.
  const assignerTropTot = await sync(tokenAdmin, 'commande_assignee', { commandeId: 'KB-CIR-003', livreur: 'Livreur Test', jour: 'Aujourd’hui' });
  assert.equal(assignerTropTot.statut, 422);
  assert.equal((assignerTropTot.json as Record<string, unknown>).statut, 'erreur');
  assert.equal(await statutCommande('KB-CIR-003'), 'EN_ATTENTE');
  // Accepter une commande non assignée : impossible.
  const accepterTropTot = await sync(tokenLivreur, 'commande_acceptee', { commandeId: 'KB-CIR-003' });
  assert.equal(accepterTropTot.statut, 422);
  // Le boutiquier ne peut pas valider une commande (via /api/sync, toute
  // erreur métier — rôle compris — revient en 422 avec un message).
  const validerBoutiquier = await sync(tokenBoutiquier, 'commande_validee', { commandeId: 'KB-CIR-003' });
  assert.equal(validerBoutiquier.statut, 422);
  assert.match(String((validerBoutiquier.json as Record<string, unknown>).message), /admin/);
  // Le livreur ne peut pas assigner.
  const assignerLivreur = await sync(tokenLivreur, 'commande_assignee', { commandeId: 'KB-CIR-003', livreur: 'Livreur Test', jour: 'Aujourd’hui' });
  assert.equal(assignerLivreur.statut, 422);
  assert.match(String((assignerLivreur.json as Record<string, unknown>).message), /admin/);
  // Endpoint REST : le boutiquier ne peut pas assigner (403).
  const assignerRest = await api('/api/commandes/KB-CIR-003/assigner', {
    methode: 'POST',
    entetes: bearer(tokenBoutiquier),
    corps: { livreur: 'Livreur Test', jour: 'Aujourd’hui' },
  });
  assert.equal(assignerRest.statut, 403);
  // Accepter avec un mauvais livreur : le nom est vérifié quand il est connu.
  await sync(tokenAdmin, 'commande_validee', { commandeId: 'KB-CIR-003' });
  await sync(tokenAdmin, 'commande_assignee', { commandeId: 'KB-CIR-003', livreur: 'Autre Livreur', jour: 'Aujourd’hui' });
  const accepterMauvais = await sync(tokenLivreur, 'commande_acceptee', { commandeId: 'KB-CIR-003' });
  assert.equal(accepterMauvais.statut, 422);
  assert.equal(await statutCommande('KB-CIR-003'), 'ASSIGNEE');
});

test('livraison partielle -> LIVREE_PARTIELLE, la réception conserve la partielle', async () => {
  await jusquEnRoute('KB-CIR-004');
  const partielle = await sync(tokenLivreur, 'livraison', {
    commandeId: 'KB-CIR-004',
    moyen: 'ESPECES',
    montantEncaisse: 10000,
    motifEcart: 'Produit manquant',
    partielle: true,
  });
  assert.equal(partielle.statut, 200, partielle.texte);
  assert.equal(await statutCommande('KB-CIR-004'), 'LIVREE_PARTIELLE');
  const livraison = await prisma.livraison.findFirst({ where: { commandeId: 'KB-CIR-004' } });
  assert.equal(livraison?.montantEncaisse, 10000);
  // La réception du boutiquier ne transforme pas la partielle en « livrée ».
  const reception = await api('/api/commandes/KB-CIR-004/reception', {
    methode: 'POST',
    entetes: bearer(tokenBoutiquier),
    corps: { lignes: [{ produitId: 'P01', quantiteRecue: 1 }] },
  });
  assert.equal(reception.statut, 200, reception.texte);
  assert.equal(await statutCommande('KB-CIR-004'), 'LIVREE_PARTIELLE');
});

test('échec de livraison -> ECHEC_LIVRAISON + signalement, puis replanification admin', async () => {
  await jusquEnRoute('KB-CIR-005');
  const echec = await sync(tokenLivreur, 'echec_livraison', { commandeId: 'KB-CIR-005', motif: 'Client absent', note: 'Le gérant revient à 15h' });
  assert.equal(echec.statut, 200, echec.texte);
  assert.equal(await statutCommande('KB-CIR-005'), 'ECHEC_LIVRAISON');
  const commande = await prisma.commande.findUnique({ where: { id: 'KB-CIR-005' } });
  assert.equal(commande?.motifEchec, 'Client absent');
  const signalements = await prisma.signalement.findMany({ where: { commandeId: 'KB-CIR-005' } });
  assert.equal(signalements.length, 1);
  assert.match(signalements[0].message, /Client absent/);
  // Une commande en échec ne peut plus être livrée : il faut replanifier.
  const livrerEchec = await sync(tokenLivreur, 'livraison', { commandeId: 'KB-CIR-005', moyen: 'ESPECES', montantEncaisse: 22500 });
  assert.equal(livrerEchec.statut, 422);
  const replanifiee = await sync(tokenAdmin, 'commande_replanifiee', { commandeId: 'KB-CIR-005' });
  assert.equal(replanifiee.statut, 200);
  assert.equal(await statutCommande('KB-CIR-005'), 'CONFIRMEE');
  // Endpoint REST d'échec + replanification.
  await sync(tokenAdmin, 'commande_assignee', { commandeId: 'KB-CIR-005', livreur: 'Livreur Test', jour: 'Aujourd’hui' });
  await sync(tokenLivreur, 'commande_acceptee', { commandeId: 'KB-CIR-005' });
  const echecRest = await api('/api/commandes/KB-CIR-005/echec', {
    methode: 'POST',
    entetes: bearer(tokenLivreur),
    corps: { motif: 'Adresse introuvable' },
  });
  assert.equal(echecRest.statut, 200);
  assert.equal(await statutCommande('KB-CIR-005'), 'ECHEC_LIVRAISON');
  const replanifierRest = await api('/api/commandes/KB-CIR-005/replanifier', { methode: 'POST', entetes: bearer(tokenAdmin) });
  assert.equal(replanifierRest.statut, 200);
  assert.equal(await statutCommande('KB-CIR-005'), 'CONFIRMEE');
});

test('refus du livreur : retour à l’admin pour réassignation + signalement', async () => {
  await creerCommande('KB-CIR-006');
  await sync(tokenAdmin, 'commande_validee', { commandeId: 'KB-CIR-006' });
  await sync(tokenAdmin, 'commande_assignee', { commandeId: 'KB-CIR-006', livreur: 'Livreur Test', jour: 'Aujourd’hui' });
  const refus = await sync(tokenLivreur, 'commande_refusee_livreur', { commandeId: 'KB-CIR-006', motif: 'Tournée déjà pleine' });
  assert.equal(refus.statut, 200, refus.texte);
  assert.equal(await statutCommande('KB-CIR-006'), 'CONFIRMEE');
  const signalements = await prisma.signalement.findMany({ where: { commandeId: 'KB-CIR-006' } });
  assert.equal(signalements.length, 1);
  assert.match(signalements[0].message, /Tournée déjà pleine/);
  // Endpoint REST de refus.
  await sync(tokenAdmin, 'commande_assignee', { commandeId: 'KB-CIR-006', livreur: 'Livreur Test', jour: 'Aujourd’hui' });
  const refusRest = await api('/api/commandes/KB-CIR-006/refuser-livraison', {
    methode: 'POST',
    entetes: bearer(tokenLivreur),
    corps: { motif: 'Moto en panne' },
  });
  assert.equal(refusRest.statut, 200);
  assert.equal(await statutCommande('KB-CIR-006'), 'CONFIRMEE');
});

test('messagerie : fil par livraison, visibilité par rôle, idempotence', async () => {
  await jusquEnRoute('KB-CIR-007');
  const envoi = await api('/api/commandes/KB-CIR-007/messages', {
    methode: 'POST',
    entetes: bearer(tokenLivreur),
    corps: { texte: 'Je suis devant la boutique, le gérant est absent.', idempotenceKey: 'MSG-CIR-007-1' },
  });
  assert.equal(envoi.statut, 201, envoi.texte);
  // Même clé d'idempotence : pas de second message (200, même id).
  const doublon = await api('/api/commandes/KB-CIR-007/messages', {
    methode: 'POST',
    entetes: bearer(tokenLivreur),
    corps: { texte: 'Je suis devant la boutique, le gérant est absent.', idempotenceKey: 'MSG-CIR-007-1' },
  });
  assert.equal(doublon.statut, 200);
  assert.equal((doublon.json as Record<string, unknown>).id, (envoi.json as Record<string, unknown>).id);
  const messages = await prisma.messageLivraison.findMany({ where: { commandeId: 'KB-CIR-007' } });
  assert.equal(messages.length, 1);
  assert.equal(messages[0].auteurRole, 'LIVREUR');
  // L'admin et le boutiquier de la commande voient le fil.
  const filAdmin = await api('/api/commandes/KB-CIR-007/messages', { entetes: bearer(tokenAdmin) });
  assert.equal(filAdmin.statut, 200);
  assert.equal((filAdmin.json as unknown[]).length, 1);
  const filBoutiquier = await api('/api/commandes/KB-CIR-007/messages', { entetes: bearer(tokenBoutiquier) });
  assert.equal(filBoutiquier.statut, 200);
  assert.equal((filBoutiquier.json as unknown[]).length, 1);
  // Le boutiquier d'une AUTRE boutique ne voit pas le fil.
  const filAutre = await api('/api/commandes/KB-CIR-007/messages', { entetes: bearer(tokenBoutiquier109) });
  assert.equal(filAutre.statut, 403);
  // Message trop long : refusé (400 côté REST).
  const tropLong = await api('/api/commandes/KB-CIR-007/messages', {
    methode: 'POST',
    entetes: bearer(tokenAdmin),
    corps: { texte: 'x'.repeat(501) },
  });
  assert.equal(tropLong.statut, 400);
  // Via la synchro : même messageId envoyé deux fois -> un seul message.
  const viaSync1 = await sync(tokenAdmin, 'message_livraison', {
    commandeId: 'KB-CIR-007',
    texte: 'Merci, on replanifie la livraison.',
    messageId: 'MSG-CIR-007-2',
  });
  assert.equal(viaSync1.statut, 200);
  const viaSync2 = await sync(tokenAdmin, 'message_livraison', {
    commandeId: 'KB-CIR-007',
    texte: 'Merci, on replanifie la livraison.',
    messageId: 'MSG-CIR-007-2',
  });
  assert.equal(viaSync2.statut, 200);
  assert.equal((viaSync2.json as Record<string, unknown>).dejaExistante, true);
  assert.equal((await prisma.messageLivraison.findMany({ where: { commandeId: 'KB-CIR-007' } })).length, 2);
  // Le tirage (pull) renvoie les messages visibles pour le rôle.
  const pullLivreur = await api('/api/sync/pull', { entetes: bearer(tokenLivreur) });
  assert.equal(pullLivreur.statut, 200);
  const messagesPull = (pullLivreur.json as Record<string, unknown>).messages as unknown[];
  assert.ok(Array.isArray(messagesPull));
  assert.ok(messagesPull.some((m) => (m as Record<string, unknown>).commandeId === 'KB-CIR-007'));
  const pullAutre = await api('/api/sync/pull', { entetes: bearer(tokenBoutiquier109) });
  const messagesAutre = (pullAutre.json as Record<string, unknown>).messages as unknown[];
  assert.ok(!messagesAutre.some((m) => (m as Record<string, unknown>).commandeId === 'KB-CIR-007'));
});

test('synchro du circuit idempotente : même clé deux fois -> une seule transition', async () => {
  await creerCommande('KB-CIR-008');
  const cle = 'CIR-008-VAL';
  const r1 = await sync(tokenAdmin, 'commande_validee', { commandeId: 'KB-CIR-008' }, cle);
  assert.equal(r1.statut, 200);
  const r2 = await sync(tokenAdmin, 'commande_validee', { commandeId: 'KB-CIR-008' }, cle);
  assert.equal(r2.statut, 200);
  assert.equal((r2.json as Record<string, unknown>).dejaExistante, true);
  assert.equal(await statutCommande('KB-CIR-008'), 'CONFIRMEE');
});
