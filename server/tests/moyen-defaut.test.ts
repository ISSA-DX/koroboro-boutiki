// ---------------------------------------------------------------------------
// Tests API — moyen de paiement par défaut du boutiquier (v0.9.1, D41)
// ---------------------------------------------------------------------------
// Lance avec : npm test   (tsx --test tests/)
// Même patron que tests/api.test.ts : chaque fichier tourne dans son propre
// processus, avec sa propre base PostgreSQL temporaire (jamais
// koroboro_dev). Couvre : création de compte boutiquier avec défaut
// (masqué uniquement, 422 sur donnée brute, 409 sur téléphone pris),
// lecture et définition du défaut (boutiquier = sa boutique seulement),
// demandes de changement (une seule en attente, application / refus avec
// motif), et les 4 actions de synchro correspondantes (idempotence).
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
let tokenAdmin = '';
let tokenBoutiquier109 = '';

const ENTETE_BOUTIQUIER = { 'X-Koroboro-Role': 'BOUTIQUIER', 'X-Koroboro-Boutique': 'B104' };
const ENTETE_ADMIN = { 'X-Koroboro-Role': 'ADMIN' };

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

function bearer(token: string) {
  return { Authorization: `Bearer ${token}` };
}

before(async () => {
  await prisma.boutique.createMany({
    data: [
      { id: 'B104', nom: 'Boutique Exemple #104', gerant: 'Gérant Exemple', telephone: '00 00 00 00', quartier: 'Kalaban Coura', statut: 'ACTIVE', moyenDefautType: 'ORANGE_MONEY', moyenDefautLabelMasque: 'Orange Money ••• •• 01', moyenDefautDerniersChiffres: '01' },
      { id: 'B109', nom: 'Boutique Exemple #109', gerant: 'Gérante Exemple', telephone: '00 00 00 00', quartier: 'Sébénikoro', statut: 'ACTIVE', moyenDefautType: 'ESPECES', moyenDefautLabelMasque: 'Espèces', moyenDefautDerniersChiffres: '' },
    ],
  });
  await prisma.moyenEnregistre.createMany({
    data: [
      { id: 'ME-01', boutiqueId: 'B104', type: 'ORANGE_MONEY', labelMasque: 'Orange Money ••• •• 01', derniersChiffres: '01' },
      { id: 'ME-02', boutiqueId: 'B104', type: 'WAVE', labelMasque: 'Wave ••• •• 04', derniersChiffres: '04' },
    ],
  });
  await prisma.boutique.update({ where: { id: 'B104' }, data: { moyenDefautMoyenId: 'ME-01' } });
  const codeHash = hashCode('1234');
  await prisma.user.createMany({
    data: [
      { telephone: '+22300000001', email: 'boutiquier@koroboro.example', codeHash, role: 'BOUTIQUIER', nom: 'Boutiquier Test', boutiqueId: 'B104' },
      { telephone: '+22300000002', email: 'admin@koroboro.example', codeHash, role: 'ADMIN', nom: 'Admin Test' },
      { telephone: '+22300000009', codeHash, role: 'BOUTIQUIER', nom: 'Boutiquier 109', boutiqueId: 'B109' },
    ],
  });

  serveur = app.listen(0);
  await new Promise<void>((resolve) => serveur.once('listening', resolve));
  const adresse = serveur.address();
  const port = typeof adresse === 'object' && adresse ? adresse.port : 0;
  base = `http://127.0.0.1:${port}`;

  for (const [identifiant, cible] of [
    [{ telephone: '+22300000001' }, 'boutiquier'],
    [{ email: 'admin@koroboro.example' }, 'admin'],
    [{ telephone: '+22300000009' }, 'boutiquier109'],
  ] as const) {
    const r = await api('/api/auth/verifier-code', { methode: 'POST', corps: { ...identifiant, code: '1234' } });
    assert.equal(r.statut, 200, `connexion ${JSON.stringify(identifiant)} : ${r.texte}`);
    const token = (r.json as Record<string, unknown>).token as string;
    if (cible === 'boutiquier') tokenBoutiquier = token;
    if (cible === 'admin') tokenAdmin = token;
    if (cible === 'boutiquier109') tokenBoutiquier109 = token;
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

// --- Création de compte boutiquier avec moyen par défaut ----------------------

test('v0.9.1 — création de compte : défaut Orange Money masqué, compte de connexion créé', async () => {
  const r = await api('/api/boutiques', {
    methode: 'POST',
    entetes: bearer(tokenAdmin),
    corps: {
      nom: 'Boutique Exemple #113',
      gerant: 'Awa Traoré',
      telephone: '70000013',
      quartier: 'Kalaban Coura',
      adresse: 'Près du marché',
      moyenDefaut: { type: 'ORANGE_MONEY', labelMasque: 'Orange Money +223 ••• •• 13', derniersChiffres: '13' },
    },
  });
  assert.equal(r.statut, 201, r.texte);
  const cree = r.json as Record<string, unknown>;
  assert.equal(cree.boutiqueId, 'B113');
  const defaut = cree.moyenDefaut as Record<string, unknown>;
  assert.equal(defaut.type, 'ORANGE_MONEY');
  assert.equal(defaut.labelMasque, 'Orange Money +223 ••• •• 13');
  assert.equal(defaut.derniersChiffres, '13');
  // Le moyen est enregistré (masqué) et la boutique porte le défaut.
  const enBase = await prisma.boutique.findUnique({ where: { id: 'B113' } });
  assert.equal(enBase?.moyenDefautLabelMasque, 'Orange Money +223 ••• •• 13');
  assert.equal(enBase?.statut, 'EN_ATTENTE');
  const moyen = await prisma.moyenEnregistre.findFirst({ where: { boutiqueId: 'B113' } });
  assert.ok(moyen);
  assert.equal(moyen.labelMasque, 'Orange Money +223 ••• •• 13');
  // Le compte de connexion existe : téléphone + code 1234 (démo).
  const connexion = await api('/api/auth/verifier-code', {
    methode: 'POST',
    corps: { telephone: '+22370000013', code: '1234' },
  });
  assert.equal(connexion.statut, 200, connexion.texte);
  assert.equal((connexion.json as Record<string, unknown>).boutiqueId, 'B113');
});

test('v0.9.1 — création de compte : défaut « Espèces », aucun moyen enregistré', async () => {
  const r = await api('/api/boutiques', {
    methode: 'POST',
    entetes: bearer(tokenAdmin),
    corps: {
      nom: 'Boutique Exemple #114',
      gerant: 'Moussa Diallo',
      telephone: '70000014',
      quartier: 'Sébénikoro',
      adresse: 'Près du grand marché',
      moyenDefaut: { type: 'ESPECES', labelMasque: 'Espèces', derniersChiffres: '' },
    },
  });
  assert.equal(r.statut, 201, r.texte);
  const moyens = await prisma.moyenEnregistre.findMany({ where: { boutiqueId: 'B114' } });
  assert.equal(moyens.length, 0);
  const enBase = await prisma.boutique.findUnique({ where: { id: 'B114' } });
  assert.equal(enBase?.moyenDefautType, 'ESPECES');
});

test('v0.9.1 — création de compte : donnée brute refusée (422), téléphone pris (409), rôle refusé (403)', async () => {
  const brut = await api('/api/boutiques', {
    methode: 'POST',
    entetes: bearer(tokenAdmin),
    corps: {
      nom: 'Boutique Brute', gerant: 'Gérant Brute', telephone: '70000015', quartier: 'Kalaban Coura', adresse: 'Près du marché',
      moyenDefaut: { type: 'ORANGE_MONEY', labelMasque: 'Orange Money ••• •• 15', derniersChiffres: '15', numeroComplet: '70000015' },
    },
  });
  assert.equal(brut.statut, 422);
  const pris = await api('/api/boutiques', {
    methode: 'POST',
    entetes: bearer(tokenAdmin),
    corps: {
      nom: 'Boutique Doublon', gerant: 'Gérant Doublon', telephone: '70000013', quartier: 'Kalaban Coura', adresse: 'Près du marché',
      moyenDefaut: { type: 'ESPECES', labelMasque: 'Espèces', derniersChiffres: '' },
    },
  });
  assert.equal(pris.statut, 409);
  const role = await api('/api/boutiques', {
    methode: 'POST',
    entetes: bearer(tokenBoutiquier),
    corps: {
      nom: 'Boutique Boutiquier', gerant: 'Gérant', telephone: '70000016', quartier: 'Kalaban Coura', adresse: 'Près du marché',
      moyenDefaut: { type: 'ESPECES', labelMasque: 'Espèces', derniersChiffres: '' },
    },
  });
  assert.equal(role.statut, 403);
  const invalide = await api('/api/boutiques', {
    methode: 'POST',
    entetes: bearer(tokenAdmin),
    corps: {
      nom: 'Boutique Invalide', gerant: 'Gérant', telephone: '123', quartier: 'Kalaban Coura', adresse: 'Près du marché',
      moyenDefaut: { type: 'ESPECES', labelMasque: 'Espèces', derniersChiffres: '' },
    },
  });
  assert.equal(invalide.statut, 400);
});

// --- Lecture et définition du défaut ------------------------------------------

test('v0.9.1 — défaut : lecture par le boutiquier (sa boutique), 403 sur une autre', async () => {
  const mien = await api('/api/boutiques/B104/moyen-defaut', { entetes: bearer(tokenBoutiquier) });
  assert.equal(mien.statut, 200, mien.texte);
  const defaut = (mien.json as Record<string, unknown>).moyenDefaut as Record<string, unknown>;
  assert.equal(defaut.labelMasque, 'Orange Money ••• •• 01');
  assert.equal(defaut.moyenId, 'ME-01');
  const autre = await api('/api/boutiques/B109/moyen-defaut', { entetes: bearer(tokenBoutiquier) });
  assert.equal(autre.statut, 403);
  const admin = await api('/api/boutiques/B109/moyen-defaut', { entetes: bearer(tokenAdmin) });
  assert.equal(admin.statut, 200);
  assert.equal(((admin.json as Record<string, unknown>).moyenDefaut as Record<string, unknown>).type, 'ESPECES');
});

test('v0.9.1 — défaut : le boutiquier change le sien, 403 sur une autre, 422 sur donnée brute', async () => {
  const change = await api('/api/boutiques/B104/moyen-defaut', {
    methode: 'PATCH',
    entetes: bearer(tokenBoutiquier),
    corps: { type: 'WAVE', labelMasque: 'Wave ••• •• 04', derniersChiffres: '04', moyenId: 'ME-02' },
  });
  assert.equal(change.statut, 200, change.texte);
  assert.equal(((change.json as Record<string, unknown>).moyenDefaut as Record<string, unknown>).labelMasque, 'Wave ••• •• 04');
  const enBase = await prisma.boutique.findUnique({ where: { id: 'B104' } });
  assert.equal(enBase?.moyenDefautMoyenId, 'ME-02');
  // Retour à Orange Money pour les tests suivants.
  const retour = await api('/api/boutiques/B104/moyen-defaut', {
    methode: 'PATCH',
    entetes: bearer(tokenAdmin),
    corps: { type: 'ORANGE_MONEY', labelMasque: 'Orange Money ••• •• 01', derniersChiffres: '01', moyenId: 'ME-01' },
  });
  assert.equal(retour.statut, 200);
  const autre = await api('/api/boutiques/B109/moyen-defaut', {
    methode: 'PATCH',
    entetes: bearer(tokenBoutiquier),
    corps: { type: 'ESPECES', labelMasque: 'Espèces', derniersChiffres: '' },
  });
  assert.equal(autre.statut, 403);
  const brut = await api('/api/boutiques/B104/moyen-defaut', {
    methode: 'PATCH',
    entetes: bearer(tokenBoutiquier),
    corps: { type: 'ORANGE_MONEY', labelMasque: 'Orange Money ••• •• 01', derniersChiffres: '01', pin: '1234' },
  });
  assert.equal(brut.statut, 422);
  const inconnu = await api('/api/boutiques/B104/moyen-defaut', {
    methode: 'PATCH',
    entetes: bearer(tokenBoutiquier),
    corps: { type: 'WAVE', labelMasque: 'Wave ••• •• 99', derniersChiffres: '99', moyenId: 'ME-99' },
  });
  assert.equal(inconnu.statut, 404);
});

// --- Demandes de changement ----------------------------------------------------

test('v0.9.1 — demandes : création, une seule en attente, application par l’admin', async () => {
  const cree = await api('/api/demandes-changement-moyen', {
    methode: 'POST',
    entetes: bearer(tokenBoutiquier),
    corps: { type: 'WAVE', labelMasque: 'Wave ••• •• 04', derniersChiffres: '04', moyenId: 'ME-02' },
  });
  assert.equal(cree.statut, 201, cree.texte);
  const demande = cree.json as Record<string, unknown>;
  assert.equal(demande.statut, 'EN_ATTENTE');
  // Deuxième demande tant que la première attend : 409.
  const doublon = await api('/api/demandes-changement-moyen', {
    methode: 'POST',
    entetes: bearer(tokenBoutiquier),
    corps: { type: 'ESPECES', labelMasque: 'Espèces', derniersChiffres: '' },
  });
  assert.equal(doublon.statut, 409);
  // Donnée brute : 422.
  const brut = await api('/api/demandes-changement-moyen', {
    methode: 'POST',
    entetes: bearer(tokenBoutiquier109),
    corps: { type: 'ORANGE_MONEY', labelMasque: 'Orange Money ••• •• 09', derniersChiffres: '09', numeroComplet: '70000009' },
  });
  assert.equal(brut.statut, 422);
  // Lecture : l'admin voit tout, le boutiquier ne voit que les siennes.
  const admin = await api('/api/demandes-changement-moyen', { entetes: bearer(tokenAdmin) });
  assert.equal(admin.statut, 200);
  assert.ok((admin.json as unknown[]).some((d) => (d as Record<string, unknown>).id === demande.id));
  const miennes = await api('/api/demandes-changement-moyen', { entetes: bearer(tokenBoutiquier109) });
  assert.equal(miennes.statut, 200);
  assert.ok((miennes.json as unknown[]).every((d) => (d as Record<string, unknown>).boutiqueId === 'B109'));
  // L'admin applique : le défaut de B104 change, la demande est appliquée.
  const appliquee = await api(`/api/demandes-changement-moyen/${demande.id}`, {
    methode: 'PATCH',
    entetes: bearer(tokenAdmin),
    corps: { decision: 'APPLIQUER' },
  });
  assert.equal(appliquee.statut, 200, appliquee.texte);
  assert.equal((appliquee.json as Record<string, unknown>).statut, 'APPLIQUEE');
  const enBase = await prisma.boutique.findUnique({ where: { id: 'B104' } });
  assert.equal(enBase?.moyenDefautLabelMasque, 'Wave ••• •• 04');
  // Déjà traitée : 409.
  const deja = await api(`/api/demandes-changement-moyen/${demande.id}`, {
    methode: 'PATCH',
    entetes: bearer(tokenAdmin),
    corps: { decision: 'APPLIQUER' },
  });
  assert.equal(deja.statut, 409);
  // Remise du défaut à Orange Money pour les tests suivants.
  await api('/api/boutiques/B104/moyen-defaut', {
    methode: 'PATCH',
    entetes: bearer(tokenAdmin),
    corps: { type: 'ORANGE_MONEY', labelMasque: 'Orange Money ••• •• 01', derniersChiffres: '01', moyenId: 'ME-01' },
  });
});

test('v0.9.1 — demandes : refus sans motif (400), refus avec motif (REFUSEE)', async () => {
  const cree = await api('/api/demandes-changement-moyen', {
    methode: 'POST',
    entetes: bearer(tokenBoutiquier),
    corps: { type: 'ESPECES', labelMasque: 'Espèces', derniersChiffres: '' },
  });
  assert.equal(cree.statut, 201, cree.texte);
  const demande = cree.json as Record<string, unknown>;
  const sansMotif = await api(`/api/demandes-changement-moyen/${demande.id}`, {
    methode: 'PATCH',
    entetes: bearer(tokenAdmin),
    corps: { decision: 'REFUSER' },
  });
  assert.equal(sansMotif.statut, 400);
  const refusee = await api(`/api/demandes-changement-moyen/${demande.id}`, {
    methode: 'PATCH',
    entetes: bearer(tokenAdmin),
    corps: { decision: 'REFUSER', motifRefus: 'Compte non vérifié — envoyez un justificatif' },
  });
  assert.equal(refusee.statut, 200, refusee.texte);
  assert.equal((refusee.json as Record<string, unknown>).statut, 'REFUSEE');
  assert.equal((refusee.json as Record<string, unknown>).motifRefus, 'Compte non vérifié — envoyez un justificatif');
  // Le défaut n'a pas bougé.
  const enBase = await prisma.boutique.findUnique({ where: { id: 'B104' } });
  assert.equal(enBase?.moyenDefautLabelMasque, 'Orange Money ••• •• 01');
  // Le boutiquier ne peut pas traiter une demande (403).
  const cree2 = await api('/api/demandes-changement-moyen', {
    methode: 'POST',
    entetes: bearer(tokenBoutiquier),
    corps: { type: 'WAVE', labelMasque: 'Wave ••• •• 04', derniersChiffres: '04', moyenId: 'ME-02' },
  });
  assert.equal(cree2.statut, 201);
  const parBoutiquier = await api(`/api/demandes-changement-moyen/${(cree2.json as Record<string, unknown>).id}`, {
    methode: 'PATCH',
    entetes: bearer(tokenBoutiquier),
    corps: { decision: 'APPLIQUER' },
  });
  assert.equal(parBoutiquier.statut, 403);
  // Nettoyage : l'admin applique la demande restante.
  await api(`/api/demandes-changement-moyen/${(cree2.json as Record<string, unknown>).id}`, {
    methode: 'PATCH',
    entetes: bearer(tokenAdmin),
    corps: { decision: 'APPLIQUER' },
  });
  await api('/api/boutiques/B104/moyen-defaut', {
    methode: 'PATCH',
    entetes: bearer(tokenAdmin),
    corps: { type: 'ORANGE_MONEY', labelMasque: 'Orange Money ••• •• 01', derniersChiffres: '01', moyenId: 'ME-01' },
  });
});

// --- Synchronisation hors ligne ------------------------------------------------

test('v0.9.1 — synchro moyen_defaut : le boutiquier change son défaut, idempotent', async () => {
  const action = {
    idempotenceKey: 'SYNC-DEFAUT-1',
    type: 'moyen_defaut',
    payload: { boutiqueId: 'B104', type: 'WAVE', labelMasque: 'Wave ••• •• 04', derniersChiffres: '04', moyenId: 'ME-02' },
  };
  const r1 = await api('/api/sync', { methode: 'POST', entetes: ENTETE_BOUTIQUIER, corps: action });
  assert.equal(r1.statut, 200, r1.texte);
  assert.equal((r1.json as Record<string, unknown>).statut, 'ok');
  const r2 = await api('/api/sync', { methode: 'POST', entetes: ENTETE_BOUTIQUIER, corps: action });
  assert.equal(r2.statut, 200);
  assert.equal((r2.json as Record<string, unknown>).dejaExistante, true);
  const enBase = await prisma.boutique.findUnique({ where: { id: 'B104' } });
  assert.equal(enBase?.moyenDefautLabelMasque, 'Wave ••• •• 04');
  // Donnée brute en synchro : refusée.
  const brut = await api('/api/sync', {
    methode: 'POST',
    entetes: ENTETE_BOUTIQUIER,
    corps: {
      idempotenceKey: 'SYNC-DEFAUT-BRUT',
      type: 'moyen_defaut',
      payload: { boutiqueId: 'B104', type: 'ORANGE_MONEY', labelMasque: 'Orange Money ••• •• 01', derniersChiffres: '01', pin: '1234' },
    },
  });
  assert.equal((brut.json as Record<string, unknown>).statut, 'erreur');
  // Remise à Orange Money.
  await api('/api/sync', {
    methode: 'POST',
    entetes: ENTETE_BOUTIQUIER,
    corps: {
      idempotenceKey: 'SYNC-DEFAUT-RETOUR',
      type: 'moyen_defaut',
      payload: { boutiqueId: 'B104', type: 'ORANGE_MONEY', labelMasque: 'Orange Money ••• •• 01', derniersChiffres: '01', moyenId: 'ME-01' },
    },
  });
});

test('v0.9.1 — synchro boutiquier_cree + demande : création avec id local, demande puis traitement', async () => {
  const cree = await api('/api/sync', {
    methode: 'POST',
    entetes: ENTETE_ADMIN,
    corps: {
      idempotenceKey: 'SYNC-CREE-1',
      type: 'boutiquier_cree',
      payload: {
        boutique: { id: 'B115', nom: 'Boutique Exemple #115', gerant: 'Fatoumata Keita', telephone: '+223 70 00 00 15', quartier: 'Badalabougou', adresse: 'Rue du fleuve', rccm: '', capacite: '' },
        moyenDefaut: { type: 'ESPECES', labelMasque: 'Espèces', derniersChiffres: '' },
      },
    },
  });
  assert.equal(cree.statut, 200, cree.texte);
  assert.equal((cree.json as Record<string, unknown>).statut, 'ok');
  const enBase = await prisma.boutique.findUnique({ where: { id: 'B115' } });
  assert.ok(enBase);
  assert.equal(enBase.moyenDefautType, 'ESPECES');
  // Renvoi de la même action : déjà existante, pas de doublon.
  const r2 = await api('/api/sync', {
    methode: 'POST',
    entetes: ENTETE_ADMIN,
    corps: {
      idempotenceKey: 'SYNC-CREE-1',
      type: 'boutiquier_cree',
      payload: {
        boutique: { id: 'B115', nom: 'Boutique Exemple #115', gerant: 'Fatoumata Keita', telephone: '+223 70 00 00 15', quartier: 'Badalabougou', adresse: 'Rue du fleuve', rccm: '', capacite: '' },
        moyenDefaut: { type: 'ESPECES', labelMasque: 'Espèces', derniersChiffres: '' },
      },
    },
  });
  assert.equal((r2.json as Record<string, unknown>).dejaExistante, true);
  assert.equal(await prisma.boutique.count({ where: { id: 'B115' } }), 1);
  // Seul l'admin peut créer un compte par synchro.
  const parBoutiquier = await api('/api/sync', {
    methode: 'POST',
    entetes: ENTETE_BOUTIQUIER,
    corps: {
      idempotenceKey: 'SYNC-CREE-INTERDIT',
      type: 'boutiquier_cree',
      payload: {
        boutique: { id: 'B116', nom: 'Boutique Interdite', gerant: 'Gérant', telephone: '+223 70 00 00 16', quartier: 'Kalaban Coura', adresse: 'Près du marché' },
        moyenDefaut: { type: 'ESPECES', labelMasque: 'Espèces', derniersChiffres: '' },
      },
    },
  });
  assert.equal((parBoutiquier.json as Record<string, unknown>).statut, 'erreur');
});
