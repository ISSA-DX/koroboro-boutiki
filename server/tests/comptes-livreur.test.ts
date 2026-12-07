// ---------------------------------------------------------------------------
// Tests d'isolation des comptes livreurs 0.9.1 (D42) — Koroboro Boutiki
// ---------------------------------------------------------------------------
// Lance avec : npm test   (tsx --test tests/)
// Base PostgreSQL temporaire propre au processus (jamais koroboro_dev),
// comme circuit-livreur.test.ts. Couvre : 3 comptes livreurs distincts
// avec leurs propres codes (le code d'un autre livreur est refusé),
// cloisonnement des lectures (commandes, tournées, paiements, messages,
// notifications) et des écritures (accepter, refuser, retirer, échec,
// confirmation de livraison et message via synchro) — un livreur ne
// touche jamais aux données d'un collègue (403 / statut 'erreur').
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
let tokenMoussa = '';
let tokenIbrahim = '';
let tokenSeydou = '';
let tokenAdmin = '';
let paiementIbrahimId = '';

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

async function creerCommande(id: string, donnees: { boutiqueId: string; quartier: string; total: number; paiement: 'ESPECES' | 'ORANGE_MONEY'; statut: 'ASSIGNEE' | 'ACCEPTEE' | 'EN_ROUTE'; livreur: string }) {
  const commande = await prisma.commande.create({
    data: {
      id,
      boutiqueId: donnees.boutiqueId,
      quartier: donnees.quartier,
      total: donnees.total,
      paiement: donnees.paiement,
      statut: donnees.statut,
      grossiste: 'Grossiste Exemple',
      livreur: donnees.livreur,
      creeLe: new Date('2026-12-05T10:00:00Z'),
      lignes: { create: [{ produitId: 'P01', quantite: 1, prix: donnees.total }] },
    },
  });
  return commande;
}

before(async () => {
  await prisma.boutique.createMany({
    data: [
      { id: 'B104', nom: 'Boutique Exemple #104', gerant: 'Gérant Exemple', telephone: '00 00 00 00', quartier: 'Kalaban Coura', statut: 'ACTIVE' },
      { id: 'B109', nom: 'Boutique Exemple #109', gerant: 'Gérante Exemple', telephone: '00 00 00 00', quartier: 'Sébénikoro', statut: 'ACTIVE' },
      { id: 'B112', nom: 'Boutique Exemple #112', gerant: 'Gérant Exemple', telephone: '00 00 00 00', quartier: 'Badalabougou', statut: 'ACTIVE' },
    ],
  });
  await prisma.produit.create({
    data: { id: 'P01', nom: 'Riz Gambiaka 50 kg', categorie: 'Céréales', formatLivraison: 'Sac', formatVente: 'Au kilo' },
  });
  await prisma.user.createMany({
    data: [
      { telephone: '+22300000002', email: 'admin@koroboro.example', codeHash: hashCode('1234'), role: 'ADMIN', nom: 'Admin Test' },
      { telephone: '+22300000003', codeHash: hashCode('1234'), role: 'LIVREUR', nom: 'Moussa Traoré', quartier: 'Kalaban Coura' },
      { telephone: '+22300000005', codeHash: hashCode('5678'), role: 'LIVREUR', nom: 'Ibrahim Diallo', quartier: 'Sébénikoro' },
      { telephone: '+22300000006', codeHash: hashCode('9012'), role: 'LIVREUR', nom: 'Seydou Keïta', quartier: 'Badalabougou' },
    ],
  });

  // Commandes : une par livreur (assignée / acceptée / en route).
  await creerCommande('KB-ISO-M1', { boutiqueId: 'B104', quartier: 'Kalaban Coura', total: 52000, paiement: 'ESPECES', statut: 'EN_ROUTE', livreur: 'Moussa Traoré' });
  await creerCommande('KB-ISO-I1', { boutiqueId: 'B109', quartier: 'Sébénikoro', total: 27300, paiement: 'ORANGE_MONEY', statut: 'ASSIGNEE', livreur: 'Ibrahim Diallo' });
  await creerCommande('KB-ISO-I2', { boutiqueId: 'B109', quartier: 'Sébénikoro', total: 27300, paiement: 'ORANGE_MONEY', statut: 'ASSIGNEE', livreur: 'Ibrahim Diallo' });
  await creerCommande('KB-ISO-I3', { boutiqueId: 'B109', quartier: 'Sébénikoro', total: 27300, paiement: 'ORANGE_MONEY', statut: 'ASSIGNEE', livreur: 'Ibrahim Diallo' });
  await creerCommande('KB-ISO-I4', { boutiqueId: 'B109', quartier: 'Sébénikoro', total: 27300, paiement: 'ORANGE_MONEY', statut: 'ACCEPTEE', livreur: 'Ibrahim Diallo' });
  await creerCommande('KB-ISO-I5', { boutiqueId: 'B109', quartier: 'Sébénikoro', total: 27300, paiement: 'ORANGE_MONEY', statut: 'EN_ROUTE', livreur: 'Ibrahim Diallo' });
  await creerCommande('KB-ISO-I6', { boutiqueId: 'B109', quartier: 'Sébénikoro', total: 27300, paiement: 'ORANGE_MONEY', statut: 'EN_ROUTE', livreur: 'Ibrahim Diallo' });
  await creerCommande('KB-ISO-S1', { boutiqueId: 'B112', quartier: 'Badalabougou', total: 24300, paiement: 'ESPECES', statut: 'ASSIGNEE', livreur: 'Seydou Keïta' });
  const paiementIbrahim = await prisma.paiement.create({
    data: { commandeId: 'KB-ISO-I1', moyen: 'ORANGE_MONEY', montant: 27300, statut: 'SIMULATION_PAYE', simulation: true, reference: 'OM-SIM-KB-ISO-I1' },
  });
  paiementIbrahimId = paiementIbrahim.id;

  // Tournées : une par livreur.
  const tourneeMoussa = await prisma.tournee.create({
    data: { jour: new Date('2026-12-12T08:00:00Z'), quartier: 'Kalaban Coura', livreur: 'Moussa Traoré', grossiste: 'Grossiste Exemple' },
  });
  const tourneeIbrahim = await prisma.tournee.create({
    data: { jour: new Date('2026-12-12T08:00:00Z'), quartier: 'Sébénikoro', livreur: 'Ibrahim Diallo', grossiste: 'Grossiste Exemple' },
  });
  const tourneeSeydou = await prisma.tournee.create({
    data: { jour: new Date('2026-12-12T08:00:00Z'), quartier: 'Badalabougou', livreur: 'Seydou Keïta', grossiste: 'Grossiste Exemple' },
  });
  await prisma.livraison.createMany({
    data: [
      { commandeId: 'KB-ISO-M1', tourneeId: tourneeMoussa.id, statut: 'A_LIVRER' },
      { commandeId: 'KB-ISO-I1', tourneeId: tourneeIbrahim.id, statut: 'A_LIVRER' },
      { commandeId: 'KB-ISO-S1', tourneeId: tourneeSeydou.id, statut: 'A_LIVRER' },
    ],
  });

  serveur = app.listen(0);
  await new Promise<void>((resolve) => serveur.once('listening', resolve));
  const adresse = serveur.address();
  const port = typeof adresse === 'object' && adresse ? adresse.port : 0;
  base = `http://127.0.0.1:${port}`;

  for (const [identifiant, code, cible] of [
    [{ telephone: '+22300000003' }, '1234', 'moussa'],
    [{ telephone: '+22300000005' }, '5678', 'ibrahim'],
    [{ telephone: '+22300000006' }, '9012', 'seydou'],
    [{ email: 'admin@koroboro.example' }, '1234', 'admin'],
  ] as const) {
    const r = await api('/api/auth/verifier-code', { methode: 'POST', corps: { ...identifiant, code } });
    assert.equal(r.statut, 200, `connexion ${JSON.stringify(identifiant)} : ${r.texte}`);
    const token = (r.json as Record<string, unknown>).token as string;
    if (cible === 'moussa') tokenMoussa = token;
    if (cible === 'ibrahim') tokenIbrahim = token;
    if (cible === 'seydou') tokenSeydou = token;
    if (cible === 'admin') tokenAdmin = token;
  }
});

after(async () => {
  if (serveur) {
    await new Promise<void>((resolve) => serveur.close(() => resolve()));
  }
  await prisma.$disconnect();
  const adminFin = new PrismaClient({ datasources: { db: { url: urlMaintenance.toString() } } });
  await adminFin.$executeRawUnsafe(
    `SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '${nomBaseTest}' AND pid <> pg_backend_pid()`,
  );
  await adminFin.$executeRawUnsafe(`DROP DATABASE IF EXISTS "${nomBaseTest}"`);
  await adminFin.$disconnect();
});

test('connexion : chaque livreur avec SON code, le code d’un autre livreur est refusé', async () => {
  // Ibrahim avec le code de Moussa (1234) : refusé.
  const faux = await api('/api/auth/verifier-code', {
    methode: 'POST',
    corps: { telephone: '+22300000005', code: '1234' },
  });
  assert.equal(faux.statut, 401);
  // Moussa avec le code d'Ibrahim (5678) : refusé.
  const faux2 = await api('/api/auth/verifier-code', {
    methode: 'POST',
    corps: { telephone: '+22300000003', code: '5678' },
  });
  assert.equal(faux2.statut, 401);
  // Seydou avec un code au hasard : refusé.
  const faux3 = await api('/api/auth/verifier-code', {
    methode: 'POST',
    corps: { telephone: '+22300000006', code: '0000' },
  });
  assert.equal(faux3.statut, 401);
  // Les bons codes rouvrent chaque compte (nom dans la réponse).
  for (const [telephone, code, nom] of [
    ['+22300000003', '1234', 'Moussa Traoré'],
    ['+22300000005', '5678', 'Ibrahim Diallo'],
    ['+22300000006', '9012', 'Seydou Keïta'],
  ] as const) {
    const r = await api('/api/auth/verifier-code', { methode: 'POST', corps: { telephone, code } });
    assert.equal(r.statut, 200, `connexion ${telephone} : ${r.texte}`);
    assert.equal((r.json as Record<string, unknown>).nom, nom);
    assert.equal((r.json as Record<string, unknown>).role, 'LIVREUR');
  }
});

test('lecture commandes : Ibrahim ne voit que ses commandes', async () => {
  const r = await api('/api/commandes', { entetes: bearer(tokenIbrahim) });
  assert.equal(r.statut, 200);
  const commandes = r.json as { id: string; livreur: string }[];
  assert.ok(commandes.length >= 1);
  assert.ok(commandes.every((c) => c.livreur === 'Ibrahim Diallo'), `commandes d'un autre livreur visibles : ${JSON.stringify(commandes.map((c) => c.id))}`);
  assert.ok(commandes.some((c) => c.id === 'KB-ISO-I1'));
  assert.ok(!commandes.some((c) => c.id === 'KB-ISO-M1' || c.id === 'KB-ISO-S1'));
});

test('lecture commande par id : celle d’un collègue est refusée (403)', async () => {
  const refuse = await api('/api/commandes/KB-ISO-M1', { entetes: bearer(tokenIbrahim) });
  assert.equal(refuse.statut, 403);
  const ok = await api('/api/commandes/KB-ISO-I1', { entetes: bearer(tokenIbrahim) });
  assert.equal(ok.statut, 200);
  assert.equal((ok.json as Record<string, unknown>).id, 'KB-ISO-I1');
});

test('lecture tournées : Ibrahim ne voit que sa tournée', async () => {
  const r = await api('/api/tournees', { entetes: bearer(tokenIbrahim) });
  assert.equal(r.statut, 200);
  const tournees = r.json as { livreur: string; quartier: string }[];
  assert.equal(tournees.length, 1);
  assert.equal(tournees[0].livreur, 'Ibrahim Diallo');
  assert.equal(tournees[0].quartier, 'Sébénikoro');
  const rMoussa = await api('/api/tournees', { entetes: bearer(tokenMoussa) });
  assert.equal((rMoussa.json as { livreur: string }[]).length, 1);
  assert.equal((rMoussa.json as { livreur: string }[])[0].livreur, 'Moussa Traoré');
});

test('messages : un livreur ne lit ni n’écrit dans le fil d’un collègue', async () => {
  // Lecture du fil d'Ibrahim par Moussa : 403.
  const lectureRefusee = await api('/api/commandes/KB-ISO-I1/messages', { entetes: bearer(tokenMoussa) });
  assert.equal(lectureRefusee.statut, 403);
  // Écriture par Moussa dans le fil d'Ibrahim : 403.
  const ecritureRefusee = await api('/api/commandes/KB-ISO-I1/messages', {
    methode: 'POST',
    entetes: bearer(tokenMoussa),
    corps: { texte: 'Je passe prendre ce colis.' },
  });
  assert.equal(ecritureRefusee.statut, 403);
  // Ibrahim écrit dans son propre fil : 201, puis le relit.
  const ecriture = await api('/api/commandes/KB-ISO-I1/messages', {
    methode: 'POST',
    entetes: bearer(tokenIbrahim),
    corps: { texte: 'Bien reçu, je passe au stock central.' },
  });
  assert.equal(ecriture.statut, 201);
  const lecture = await api('/api/commandes/KB-ISO-I1/messages', { entetes: bearer(tokenIbrahim) });
  assert.equal(lecture.statut, 200);
  assert.ok((lecture.json as { texte: string }[]).some((m) => m.texte.includes('Bien reçu')));
});

test('actions du circuit : accepter / refuser / retirer / échec sur la commande d’un collègue = 403', async () => {
  const accepter = await api('/api/commandes/KB-ISO-I1/accepter', { methode: 'POST', entetes: bearer(tokenMoussa) });
  assert.equal(accepter.statut, 403);
  const refuser = await api('/api/commandes/KB-ISO-I2/refuser-livraison', {
    methode: 'POST',
    entetes: bearer(tokenMoussa),
    corps: { motif: 'Tournée déjà pleine' },
  });
  assert.equal(refuser.statut, 403);
  const retirer = await api('/api/commandes/KB-ISO-I4/retirer', { methode: 'POST', entetes: bearer(tokenMoussa) });
  assert.equal(retirer.statut, 403);
  const echec = await api('/api/commandes/KB-ISO-I5/echec', {
    methode: 'POST',
    entetes: bearer(tokenMoussa),
    corps: { motif: 'Client absent' },
  });
  assert.equal(echec.statut, 403);
  // Le bon livreur, lui, accepte sa commande.
  const accepterOk = await api('/api/commandes/KB-ISO-I3/accepter', { methode: 'POST', entetes: bearer(tokenIbrahim) });
  assert.equal(accepterOk.statut, 200);
  assert.equal((accepterOk.json as Record<string, unknown>).statut, 'ACCEPTEE');
});

test('lecture paiement : celui de la commande d’un collègue est refusé (403)', async () => {
  const refuse = await api(`/api/paiements/${paiementIbrahimId}`, { entetes: bearer(tokenMoussa) });
  assert.equal(refuse.statut, 403);
  const ok = await api(`/api/paiements/${paiementIbrahimId}`, { entetes: bearer(tokenIbrahim) });
  assert.equal(ok.statut, 200);
});

test('notifications : une notification adressée à un livreur ne se montre qu’à lui', async () => {
  const creee = await api('/api/notifications', {
    methode: 'POST',
    entetes: bearer(tokenAdmin),
    corps: { role: 'LIVREUR', livreurNom: 'Ibrahim Diallo', titre: 'Rappel Sébénikoro', message: 'Passez au stock central avant 10h.' },
  });
  assert.equal(creee.statut, 201);
  const notifId = (creee.json as Record<string, unknown>).id as string;
  const vuesIbrahim = await api('/api/notifications', { entetes: bearer(tokenIbrahim) });
  assert.ok((vuesIbrahim.json as { id: string }[]).some((n) => n.id === notifId));
  const vuesMoussa = await api('/api/notifications', { entetes: bearer(tokenMoussa) });
  assert.ok(!(vuesMoussa.json as { id: string }[]).some((n) => n.id === notifId));
  // Moussa ne peut pas la marquer lue ; Ibrahim oui.
  const lueRefusee = await api(`/api/notifications/${notifId}/lue`, { methode: 'PATCH', entetes: bearer(tokenMoussa) });
  assert.equal(lueRefusee.statut, 403);
  const lueOk = await api(`/api/notifications/${notifId}/lue`, { methode: 'PATCH', entetes: bearer(tokenIbrahim) });
  assert.equal(lueOk.statut, 200);
  // Une notification « LIVREUR » sans destinataire reste visible par tous les livreurs.
  const diffusion = await api('/api/notifications', {
    methode: 'POST',
    entetes: bearer(tokenAdmin),
    corps: { role: 'LIVREUR', titre: 'Info réseau', message: 'Nouvelle liste de prix demain.' },
  });
  assert.equal(diffusion.statut, 201);
  const diffusionId = (diffusion.json as Record<string, unknown>).id as string;
  const vuesMoussa2 = await api('/api/notifications', { entetes: bearer(tokenMoussa) });
  assert.ok((vuesMoussa2.json as { id: string }[]).some((n) => n.id === diffusionId));
});

test('synchro : confirmer la livraison ou écrire dans le fil d’un collègue = erreur', async () => {
  const compteur = { n: 0 };
  const sync = (token: string, type: string, payload: Record<string, unknown>) => {
    compteur.n += 1;
    return api('/api/sync', {
      methode: 'POST',
      entetes: bearer(token),
      corps: { idempotenceKey: `ISO-${compteur.n}`, type, payload },
    });
  };
  // Moussa confirme la livraison d'Ibrahim (EN_ROUTE) : erreur (HTTP 422).
  const livraison = await sync(tokenMoussa, 'livraison', { commandeId: 'KB-ISO-I6' });
  assert.equal(livraison.statut, 422);
  assert.equal((livraison.json as { statut: string }).statut, 'erreur');
  // Moussa écrit dans le fil d'Ibrahim : erreur (HTTP 422).
  const message = await sync(tokenMoussa, 'message_livraison', { commandeId: 'KB-ISO-I1', texte: 'Je prends cette commande.' });
  assert.equal(message.statut, 422);
  assert.equal((message.json as { statut: string }).statut, 'erreur');
  // Ibrahim confirme sa propre livraison : ok.
  const livraisonOk = await sync(tokenIbrahim, 'livraison', { commandeId: 'KB-ISO-I6' });
  assert.equal(livraisonOk.statut, 200);
  assert.equal((livraisonOk.json as { statut: string }).statut, 'ok');
});
