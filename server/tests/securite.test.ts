// ---------------------------------------------------------------------------
// Tests de sécurité — Koroboro Boutiki (v0.9.0, D37)
// ---------------------------------------------------------------------------
// Lance avec : npm test   (tsx --test tests/)
// Même harnais que api.test.ts : base PostgreSQL temporaire par processus.
// Couvre : en-têtes de sécurité et CORS, authentification obligatoire du
// catalogue, tokens expirés/falsifiés, code 1234 refusé en production,
// migration des hachés historiques vers scrypt, isolement inter-boutique
// (commandes, retour idempotent), filtrage livreur (commandes, tournées,
// paiements), animateur sans quartier, contrôles de rôle de la synchro
// (livraison, visite, signalement), bornes de validation, visibilité des
// notifications et JSON mal formé.
// ---------------------------------------------------------------------------

import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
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
let tokenB104 = '';
let tokenB109 = '';
let tokenAdmin = '';
let tokenLivreur = '';
let tokenAnimateur = '';
let tokenAnimateurSansQuartier = '';

async function api(
  chemin: string,
  options: { methode?: string; corps?: unknown; corpsBrut?: string; entetes?: Record<string, string> } = {},
) {
  const res = await fetch(`${base}${chemin}`, {
    method: options.methode ?? 'GET',
    headers: { 'Content-Type': 'application/json', ...(options.entetes ?? {}) },
    body: options.corpsBrut ?? (options.corps !== undefined ? JSON.stringify(options.corps) : undefined),
  });
  const texte = await res.text();
  let json: unknown = null;
  try {
    json = JSON.parse(texte);
  } catch {
    json = null;
  }
  return { statut: res.status, json: json as Record<string, unknown> | unknown[] | null, texte, entetes: res.headers };
}

const bearer = (t: string) => ({ Authorization: `Bearer ${t}` });

before(async () => {
  await prisma.boutique.createMany({
    data: [
      { id: 'B104', nom: 'Boutique Exemple #104', gerant: 'Gérant Exemple', telephone: '00 00 00 00', quartier: 'Kalaban Coura', statut: 'ACTIVE' },
      { id: 'B109', nom: 'Boutique Exemple #109', gerant: 'Gérante Exemple', telephone: '00 00 00 00', quartier: 'Sébénikoro', statut: 'ACTIVE' },
    ],
  });
  await prisma.produit.create({
    data: { id: 'P01', nom: 'Riz Gambiaka 50 kg', categorie: 'Céréales', formatLivraison: 'Sac', formatVente: 'Au kilo' },
  });
  const liste = await prisma.listePrix.create({
    data: { id: 'LP-TEST', label: 'Liste de test', valideDu: new Date('2026-12-05T00:00:00Z'), valideAu: new Date('2026-12-12T23:59:59Z'), publiePar: 'Test' },
  });
  await prisma.prix.create({
    data: { produitId: 'P01', listeId: liste.id, prixVente: 22500, prixAchat: 20000, enStock: true },
  });
  const codeHash = hashCode('1234');
  // Haché historique (sha256 à sel fixe) pour tester la migration scrypt.
  const codeHashHistorique = crypto.createHash('sha256').update('koroboro-dev:5678').digest('hex');
  await prisma.user.createMany({
    data: [
      { telephone: '+22300000001', email: 'boutiquier@koroboro.example', codeHash, role: 'BOUTIQUIER', nom: 'Boutiquier Test', boutiqueId: 'B104' },
      { telephone: '+22300000011', codeHash, role: 'BOUTIQUIER', nom: 'Boutiquier 109', boutiqueId: 'B109' },
      { telephone: '+22300000002', email: 'admin@koroboro.example', codeHash, role: 'ADMIN', nom: 'Admin Test' },
      { telephone: '+22300000003', codeHash, role: 'LIVREUR', nom: 'Livreur Test', quartier: 'Kalaban Coura' },
      { telephone: '+22300000004', codeHash, role: 'ANIMATEUR', nom: 'Animateur Test', quartier: 'Kalaban Coura' },
      { telephone: '+22300000005', codeHash, role: 'ANIMATEUR', nom: 'Animateur Sans Quartier' },
      { telephone: '+22300000006', codeHash: codeHashHistorique, role: 'BOUTIQUIER', nom: 'Boutiquier Historique', boutiqueId: 'B104' },
    ],
  });
  await prisma.commande.createMany({
    data: [
      { id: 'C-B104', boutiqueId: 'B104', quartier: 'Kalaban Coura', total: 22500, paiement: 'ESPECES', statut: 'EN_ATTENTE' },
      { id: 'C-B109', boutiqueId: 'B109', quartier: 'Sébénikoro', total: 22500, paiement: 'ESPECES', statut: 'EN_ATTENTE' },
    ],
  });
  await prisma.ligneCommande.createMany({
    data: [
      { commandeId: 'C-B104', produitId: 'P01', quantite: 1, prix: 22500 },
      { commandeId: 'C-B109', produitId: 'P01', quantite: 1, prix: 22500 },
    ],
  });
  await prisma.paiement.create({
    data: { commandeId: 'C-B109', moyen: 'ESPECES', montant: 22500, statut: 'EN_ATTENTE', simulation: true },
  });
  const tournee1 = await prisma.tournee.create({
    data: { jour: new Date(), quartier: 'Kalaban Coura', livreur: 'Livreur Test', grossiste: 'Grossiste Exemple' },
  });
  await prisma.tournee.create({
    data: { jour: new Date(), quartier: 'Sébénikoro', livreur: 'Autre Livreur', grossiste: 'Grossiste Exemple' },
  });
  await prisma.livraison.createMany({
    data: [
      { commandeId: 'C-B104', tourneeId: tournee1.id, statut: 'A_LIVRER' },
      { commandeId: 'C-B109', statut: 'A_LIVRER' },
    ],
  });
  await prisma.visiteAnimateur.create({
    data: { id: 'V-TEST-1', boutiqueId: 'B104', animateur: 'Animateur Test', motif: 'Visite de suivi', statut: 'A_FAIRE' },
  });
  await prisma.diagnostic.create({
    data: { boutiqueId: 'B109', animateur: 'Animateur Test', produitsManquants: JSON.stringify([{ produitId: 'P01' }]) },
  });
  await prisma.notification.create({
    data: { role: 'ADMIN', boutiqueId: 'B104', titre: 'Note admin', message: 'Réservée à l’admin.' },
  });

  serveur = app.listen(0);
  await new Promise<void>((resolve) => serveur.once('listening', resolve));
  const adresse = serveur.address();
  const port = typeof adresse === 'object' && adresse ? adresse.port : 0;
  base = `http://127.0.0.1:${port}`;

  for (const [identifiant, cible] of [
    [{ telephone: '+22300000001' }, 'b104'],
    [{ telephone: '+22300000011' }, 'b109'],
    [{ email: 'admin@koroboro.example' }, 'admin'],
    [{ telephone: '+22300000003' }, 'livreur'],
    [{ telephone: '+22300000004' }, 'animateur'],
    [{ telephone: '+22300000005' }, 'animateurSansQuartier'],
  ] as const) {
    const r = await api('/api/auth/verifier-code', { methode: 'POST', corps: { ...identifiant, code: '1234' } });
    assert.equal(r.statut, 200, `connexion ${JSON.stringify(identifiant)} : ${r.texte}`);
    const token = (r.json as Record<string, unknown>).token as string;
    if (cible === 'b104') tokenB104 = token;
    if (cible === 'b109') tokenB109 = token;
    if (cible === 'admin') tokenAdmin = token;
    if (cible === 'livreur') tokenLivreur = token;
    if (cible === 'animateur') tokenAnimateur = token;
    if (cible === 'animateurSansQuartier') tokenAnimateurSansQuartier = token;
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

test('sécurité : en-têtes de sécurité présents, X-Powered-By absent', async () => {
  const r = await api('/api/health');
  assert.equal(r.statut, 200);
  assert.equal(r.entetes.get('x-content-type-options'), 'nosniff');
  assert.equal(r.entetes.get('x-frame-options'), 'DENY');
  assert.match(r.entetes.get('content-security-policy') ?? '', /frame-ancestors 'none'/);
  assert.equal(r.entetes.get('x-powered-by'), null);
});

test('sécurité : CORS — origine non listée sans en-tête, origine locale autorisée', async () => {
  const refusee = await api('/api/health', { entetes: { Origin: 'https://evil.example' } });
  assert.equal(refusee.entetes.get('access-control-allow-origin'), null);
  const autorisee = await api('/api/health', { entetes: { Origin: 'https://localhost' } });
  assert.equal(autorisee.entetes.get('access-control-allow-origin'), 'https://localhost');
});

test('auth : catalogue et prix exigent une session (401 sans token)', async () => {
  assert.equal((await api('/api/produits')).statut, 401);
  assert.equal((await api('/api/prix')).statut, 401);
  assert.equal((await api('/api/produits', { entetes: bearer(tokenB104) })).statut, 200);
});

test('auth : token expiré et token falsifié -> 401', async () => {
  const secretDev = 'koroboro-dev-secret-NE-PAS-UTILISER-EN-PRODUCTION';
  const signer = (payload: Record<string, unknown>) => {
    const donnees = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
    const sig = crypto.createHmac('sha256', secretDev).update(donnees).digest('base64url');
    return `${donnees}.${sig}`;
  };
  const expire = signer({ telephone: '+22300000001', role: 'BOUTIQUIER', nom: 'Test', boutiqueId: 'B104', exp: Math.floor(Date.now() / 1000) - 60 });
  assert.equal((await api('/api/commandes', { entetes: bearer(expire) })).statut, 401);
  const falsifie = tokenB104.slice(0, -2) + 'xx';
  assert.equal((await api('/api/commandes', { entetes: bearer(falsifie) })).statut, 401);
});

test('auth : code 1234 refusé en production, haché historique migré vers scrypt', async () => {
  // Haché historique accepté en dev, migré à la connexion.
  const r = await api('/api/auth/verifier-code', { methode: 'POST', corps: { telephone: '+22300000006', code: '5678' } });
  assert.equal(r.statut, 200, r.texte);
  const user = await prisma.user.findUnique({ where: { telephone: '+22300000006' } });
  assert.ok(user?.codeHash.startsWith('scrypt:'), 'le haché doit être migré vers scrypt');
  // Code 1234 refusé en production (même avec un haché valide).
  const envAvant = process.env.NODE_ENV;
  const secretAvant = process.env.KOROBORO_SESSION_SECRET;
  process.env.NODE_ENV = 'production';
  process.env.KOROBORO_SESSION_SECRET = 'secret-de-test-production-32-caracteres-ok';
  try {
    const refuse = await api('/api/auth/verifier-code', { methode: 'POST', corps: { telephone: '+22300000001', code: '1234' } });
    assert.equal(refuse.statut, 401);
  } finally {
    process.env.NODE_ENV = envAvant;
    if (secretAvant === undefined) delete process.env.KOROBORO_SESSION_SECRET;
    else process.env.KOROBORO_SESSION_SECRET = secretAvant;
  }
});

test('isolement : boutiquier B104 ne lit pas la commande de B109', async () => {
  assert.equal((await api('/api/commandes/C-B104', { entetes: bearer(tokenB104) })).statut, 200);
  assert.equal((await api('/api/commandes/C-B109', { entetes: bearer(tokenB104) })).statut, 403);
  assert.equal((await api('/api/inventaire/B109', { entetes: bearer(tokenB104) })).statut, 403);
});

test('isolement : retour idempotent d’une commande d’une autre boutique -> 403', async () => {
  const r = await api('/api/sync', {
    methode: 'POST',
    entetes: bearer(tokenB104),
    corps: {
      idempotenceKey: 'SEC-TEST-1',
      type: 'commande',
      payload: { id: 'C-B109', boutiqueId: 'B104', lignes: [{ produitId: 'P01', quantite: 1 }], paiement: 'ESPECES' },
    },
  });
  assert.equal(r.statut, 422);
  assert.match(String((r.json as Record<string, unknown>).message), /autre boutique/);
});

test('livreur : ne voit que ses tournées (commandes, tournées, paiements)', async () => {
  const commandes = (await api('/api/commandes', { entetes: bearer(tokenLivreur) })).json as { id: string }[];
  assert.deepEqual(commandes.map((c) => c.id), ['C-B104']);
  const tournees = (await api('/api/tournees', { entetes: bearer(tokenLivreur) })).json as { livreur: string }[];
  assert.equal(tournees.length, 1);
  assert.equal(tournees[0].livreur, 'Livreur Test');
  assert.equal((await api('/api/commandes/C-B109', { entetes: bearer(tokenLivreur) })).statut, 403);
  const paiement = await prisma.paiement.findUnique({ where: { commandeId: 'C-B109' } });
  assert.equal((await api(`/api/paiements/${paiement?.id}`, { entetes: bearer(tokenLivreur) })).statut, 403);
  assert.equal((await api(`/api/paiements/${paiement?.id}`, { entetes: bearer(tokenAdmin) })).statut, 200);
});

test('animateur sans quartier ne voit rien ; boutiqueId ne lève pas le filtre quartier', async () => {
  assert.deepEqual((await api('/api/boutiques', { entetes: bearer(tokenAnimateurSansQuartier) })).json, []);
  assert.deepEqual((await api('/api/visites', { entetes: bearer(tokenAnimateurSansQuartier) })).json, []);
  assert.deepEqual((await api('/api/commandes', { entetes: bearer(tokenAnimateurSansQuartier) })).json, []);
  assert.equal((await api('/api/diagnostics?boutiqueId=B109', { entetes: bearer(tokenAnimateur) })).statut, 403);
  const diagnostics = (await api('/api/diagnostics', { entetes: bearer(tokenAnimateur) })).json as { boutiqueId: string }[];
  assert.ok(diagnostics.every((d) => d.boutiqueId !== 'B109'));
});

test('sync : livraison, visite et signalement refusés aux mauvais rôles', async () => {
  const livraison = await api('/api/sync', {
    methode: 'POST',
    entetes: bearer(tokenB104),
    corps: { idempotenceKey: 'SEC-TEST-2', type: 'livraison', payload: { commandeId: 'C-B104' } },
  });
  assert.equal(livraison.statut, 422);
  assert.match(String((livraison.json as Record<string, unknown>).message), /livreur/);
  const visite = await api('/api/sync', {
    methode: 'POST',
    entetes: bearer(tokenB104),
    corps: { idempotenceKey: 'SEC-TEST-3', type: 'visite', payload: { visiteId: 'V-TEST-1' } },
  });
  assert.equal(visite.statut, 422);
  assert.match(String((visite.json as Record<string, unknown>).message), /animateur/);
  const signalement = await api('/api/sync', {
    methode: 'POST',
    entetes: bearer(tokenB104),
    corps: { idempotenceKey: 'SEC-TEST-4', type: 'signalement', payload: { type: 'Retard', message: 'Test' } },
  });
  assert.equal(signalement.statut, 422);
  assert.match(String((signalement.json as Record<string, unknown>).message), /livreur/);
  const typeInvalide = await api('/api/sync', {
    methode: 'POST',
    entetes: bearer(tokenLivreur),
    corps: { idempotenceKey: 'SEC-TEST-5', type: 'signalement', payload: { type: 'PIRATE', message: 'Test' } },
  });
  assert.equal(typeInvalide.statut, 422);
  assert.match(String((typeInvalide.json as Record<string, unknown>).message), /invalide/);
  // Code historique accepté et normalisé vers le libellé français.
  const typeHistorique = await api('/api/sync', {
    methode: 'POST',
    entetes: bearer(tokenLivreur),
    corps: { idempotenceKey: 'SEC-TEST-6', type: 'signalement', payload: { type: 'CLIENT_ABSENT', message: 'Test', commandeId: 'C-B104' } },
  });
  assert.equal(typeHistorique.statut, 200);
  const sign = await prisma.signalement.findFirst({ where: { commandeId: 'C-B104' }, orderBy: { creeLe: 'desc' } });
  assert.equal(sign?.type, 'Client absent');
});

test('validation : quantités et moyens hors bornes rejetés', async () => {
  const trop = await api('/api/commandes', {
    methode: 'POST',
    entetes: bearer(tokenB104),
    corps: { boutiqueId: 'B104', lignes: [{ produitId: 'P01', quantite: 100001 }], paiement: 'ESPECES' },
  });
  assert.equal(trop.statut, 400);
  const double = await api('/api/commandes', {
    methode: 'POST',
    entetes: bearer(tokenB104),
    corps: {
      boutiqueId: 'B104',
      lignes: [
        { produitId: 'P01', quantite: 1 },
        { produitId: 'P01', quantite: 1 },
      ],
      paiement: 'ESPECES',
    },
  });
  assert.equal(double.statut, 400);
  const moyen = await api('/api/commandes', {
    methode: 'POST',
    entetes: bearer(tokenB104),
    corps: { boutiqueId: 'B104', lignes: [{ produitId: 'P01', quantite: 1 }], paiement: 'BITCOIN' },
  });
  assert.equal(moyen.statut, 400);
});

test('notifications : ciblée ADMIN + boutique invisible au boutiquier, marquage refusé', async () => {
  const vues = (await api('/api/notifications', { entetes: bearer(tokenB104) })).json as { titre: string }[];
  assert.ok(!vues.some((n) => n.titre === 'Note admin'));
  const vuesAdmin = (await api('/api/notifications', { entetes: bearer(tokenAdmin) })).json as { titre: string }[];
  assert.ok(vuesAdmin.some((n) => n.titre === 'Note admin'));
  const note = await prisma.notification.findFirst({ where: { titre: 'Note admin' } });
  assert.equal((await api(`/api/notifications/${note?.id}/lue`, { methode: 'PATCH', entetes: bearer(tokenB104) })).statut, 403);
});

test('sécurité : JSON mal formé -> 400 JSON, jamais de page HTML', async () => {
  const r = await api('/api/auth/verifier-code', { methode: 'POST', corpsBrut: '{invalide' });
  assert.equal(r.statut, 400);
  assert.equal(typeof (r.json as Record<string, unknown>).erreur, 'string');
  assert.ok(!r.texte.includes('<html>'));
});
