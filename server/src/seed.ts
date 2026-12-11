// ---------------------------------------------------------------------------
// Seed EXEMPLE — Koroboro Boutiki (serveur)
// ---------------------------------------------------------------------------
// Mêmes données que l'application mobile (apps/mobile/src/data/seed.ts) :
// 16 références du cœur d'assortiment avec prix EXEMPLE datés (liste
// LP-2026-1213, valable du 13 au 19 déc. 2026), 3 boutiques fictives,
// 1 commande graine KB-2026-0147, 1 tournée, 2 comptes de crédit fictifs,
// 2 visites. AUCUNE donnée réelle.
// Comptes de test (dev seulement, code 1234 pour tous) :
//   +223 00 00 00 01 — Boutiquier (Boutique Exemple #104)
//     — aussi joignable par e-mail : boutiquier@koroboro.example
//   +223 00 00 00 02 — Admin central — e-mail professionnel UNIQUEMENT :
//     admin@koroboro.example (connexion par téléphone refusée, v0.3.0)
//   +223 00 00 00 03 — Livreur (Kalaban Coura) — téléphone uniquement
//   +223 00 00 00 04 — Animateur (Kalaban Coura) — téléphone uniquement
// ---------------------------------------------------------------------------

import { PrismaClient } from '@prisma/client';
import { hashCode } from './auth.js';

const prisma = new PrismaClient();

const PRODUITS = [
  { id: 'P01', nom: 'Riz Gambiaka 50 kg', categorie: 'Céréales', formatLivraison: 'Sac', formatVente: 'Au kilo et au bol de mesure', image: '/images/produit-01-riz-gambiaka.png', prixVente: 22500, prixAchat: 20000, enStock: true },
  { id: 'P02', nom: 'Huile Dinor 20 L', categorie: 'Huiles', formatLivraison: 'Bidon', formatVente: 'Au litre, au demi-litre et au verre de mesure', image: '/images/produit-05-huile.png', prixVente: 18500, prixAchat: 16500, enStock: true },
  { id: 'P03', nom: 'Sucre Sukala 50 kg', categorie: 'Sucre', formatLivraison: 'Sac et carton de morceaux', formatVente: 'Au kilo, au sachet et à la pièce', image: '/images/produit-04-sucre.png', prixVente: 26000, prixAchat: 23500, enStock: true },
  { id: 'P04', nom: 'Lait Nido 2,5 kg', categorie: 'Laitiers', formatLivraison: 'Carton de boîtes et de sachets', formatVente: 'Boîte, sachet et mesure', image: '/images/produit-06-lait-poudre.png', prixVente: 11200, prixAchat: 10000, enStock: true },
  { id: 'P05', nom: 'Concentré Tomate 2,2 kg', categorie: 'Conserves', formatLivraison: 'Carton de boîtes', formatVente: 'Boîte et petite boîte', image: '/images/produit-07-tomate.png', prixVente: 3400, prixAchat: 3000, enStock: true },
  { id: 'P06', nom: 'Thé Achoura (carton 20)', categorie: 'Boissons', formatLivraison: 'Carton de paquets', formatVente: 'Paquet et petit paquet', image: '/images/produit-10-the-vert.png', prixVente: 4800, prixAchat: 4200, enStock: false },
  { id: 'P07', nom: 'Riz brisure importé 50 kg', categorie: 'Céréales', formatLivraison: 'Sac', formatVente: 'Au kilo et au bol de mesure', image: '/images/produit-02-riz-brisure.png', prixVente: 21000, prixAchat: 19000, enStock: true },
  { id: 'P08', nom: 'Riz parfumé 25 kg', categorie: 'Céréales', formatLivraison: 'Sac', formatVente: 'Au kilo et au paquet', image: '/images/produit-03-riz-parfume.png', prixVente: 16500, prixAchat: 14800, enStock: true },
  { id: 'P09', nom: 'Sardines (carton 50 boîtes)', categorie: 'Conserves', formatLivraison: 'Carton de boîtes', formatVente: 'À la boîte', image: '/images/produit-08-sardines.png', prixVente: 12500, prixAchat: 11200, enStock: true },
  { id: 'P10', nom: 'Cubes de bouillon (carton 24)', categorie: 'Conserves', formatLivraison: 'Carton et boîte de cubes', formatVente: 'À la pièce et au sachet', image: '/images/produit-09-cubes-bouillon.png', prixVente: 4800, prixAchat: 4300, enStock: true },
  { id: 'P11', nom: 'Café soluble (carton 6)', categorie: 'Boissons', formatLivraison: 'Carton de sachets et de bocaux', formatVente: 'Sachet individuel et bocal', image: '/images/produit-11-cafe-soluble.png', prixVente: 5400, prixAchat: 4800, enStock: true },
  { id: 'P12', nom: 'Farine de blé 25 kg', categorie: 'Céréales', formatLivraison: 'Sac', formatVente: 'Au kilo et au sachet', image: '/images/produit-12-farine.png', prixVente: 11500, prixAchat: 10300, enStock: true },
  { id: 'P13', nom: 'Pâtes alimentaires (carton 20)', categorie: 'Céréales', formatLivraison: 'Carton de paquets', formatVente: 'Paquet', image: '/images/produit-13-pates.png', prixVente: 6200, prixAchat: 5500, enStock: true },
  { id: 'P14', nom: 'Savon de ménage (carton 48)', categorie: 'Hygiène', formatLivraison: 'Carton de pains et de morceaux', formatVente: 'À la pièce', image: '/images/produit-14-savon.png', prixVente: 5800, prixAchat: 5200, enStock: true },
  { id: 'P15', nom: 'Lessive en poudre (carton 30)', categorie: 'Hygiène', formatLivraison: 'Carton de sachets', formatVente: 'Sachet et mesure', image: '/images/produit-15-lessive.png', prixVente: 4500, prixAchat: 4000, enStock: true },
  { id: 'P16', nom: 'Couches pour bébé (carton 4 paquets)', categorie: 'Hygiène', formatLivraison: 'Carton de paquets par taille', formatVente: 'Paquet et à la pièce selon les boutiques', image: '/images/produit-16-couches.png', prixVente: 9600, prixAchat: 8600, enStock: true },
];

const BOUTIQUES = [
  { id: 'B104', nom: 'Boutique Exemple #104', gerant: 'Gérant Exemple', telephone: '00 00 00 00 (exemple)', quartier: 'Kalaban Coura', rccm: 'RCCM-EXEMPLE-104', statut: 'ACTIVE' as const, capacite: '18 m² · Stock sec' },
  { id: 'B105', nom: 'Boutique Exemple #105', gerant: 'Gérante Exemple', telephone: '00 00 00 00 (exemple)', quartier: 'Kalaban Coura', rccm: 'RCCM-EXEMPLE-105', statut: 'ACTIVE' as const, capacite: '15 m² · Stock sec' },
  { id: 'B106', nom: 'Boutique Exemple #106', gerant: 'Gérant Exemple', telephone: '00 00 00 00 (exemple)', quartier: 'Kalaban Coura', rccm: 'RCCM-EXEMPLE-106', statut: 'ACTIVE' as const, capacite: '20 m² · Stock sec' },
  { id: 'B109', nom: 'Boutique Exemple #109', gerant: 'Gérante Exemple', telephone: '00 00 00 00 (exemple)', quartier: 'Sébénikoro', rccm: 'RCCM-EXEMPLE-109', statut: 'ACTIVE' as const, capacite: '14 m² · Stock sec' },
  { id: 'B112', nom: 'Boutique Exemple #112', gerant: 'Gérant Exemple', telephone: '00 00 00 00 (exemple)', quartier: 'Badalabougou', rccm: 'RCCM-EXEMPLE-112', statut: 'EN_ATTENTE' as const, capacite: '22 m² · Zone Sud' },
];

async function main() {
  // Nettoyage (ordre : enfants d'abord).
  await prisma.paiement.deleteMany();
  await prisma.actionSync.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.diagnostic.deleteMany();
  await prisma.signalement.deleteMany();
  await prisma.transactionCredit.deleteMany();
  await prisma.compteClient.deleteMany();
  await prisma.livraison.deleteMany();
  await prisma.ligneCommande.deleteMany();
  await prisma.commande.deleteMany();
  await prisma.tournee.deleteMany();
  await prisma.visiteAnimateur.deleteMany();
  await prisma.venteJour.deleteMany();
  await prisma.comptage.deleteMany();
  await prisma.mouvementStock.deleteMany();
  await prisma.prix.deleteMany();
  await prisma.listePrix.deleteMany();
  await prisma.user.deleteMany();
  await prisma.produit.deleteMany();
  // v0.9.0/v0.9.1 : moyens enregistrés, demandes de changement et
  // transactions référencent les boutiques — à vider avant elles.
  await prisma.demandeChangementMoyen.deleteMany();
  await prisma.moyenEnregistre.deleteMany();
  await prisma.transaction.deleteMany();
  await prisma.boutique.deleteMany();

  for (const b of BOUTIQUES) {
    await prisma.boutique.create({ data: b });
  }
  // Moyens de paiement enregistrés EXEMPLE (v0.9.0, masqués uniquement) +
  // moyen par défaut de B104 (v0.9.1, D41) : Orange Money ••• •• 01.
  await prisma.moyenEnregistre.createMany({
    data: [
      { id: 'ME-01', boutiqueId: 'B104', type: 'ORANGE_MONEY', labelMasque: 'Orange Money ••• •• 01', derniersChiffres: '01' },
      { id: 'ME-02', boutiqueId: 'B104', type: 'WAVE', labelMasque: 'Wave ••• •• 04', derniersChiffres: '04' },
    ],
  });
  await prisma.boutique.update({
    where: { id: 'B104' },
    data: {
      moyenDefautType: 'ORANGE_MONEY',
      moyenDefautLabelMasque: 'Orange Money ••• •• 01',
      moyenDefautDerniersChiffres: '01',
      moyenDefautMoyenId: 'ME-01',
    },
  });
  await prisma.boutique.updateMany({
    where: { id: { in: ['B105', 'B106', 'B109', 'B112'] } },
    data: { moyenDefautType: 'ESPECES', moyenDefautLabelMasque: 'Espèces', moyenDefautDerniersChiffres: '' },
  });
  for (const p of PRODUITS) {
    const { prixVente, prixAchat, enStock, ...produit } = p;
    await prisma.produit.create({ data: produit });
  }

  const liste = await prisma.listePrix.create({
    data: {
      id: 'LP-2026-1213',
      label: 'Liste de prix de la semaine (EXEMPLE)',
      valideDu: new Date('2026-12-13T00:00:00Z'),
      valideAu: new Date('2026-12-19T23:59:59Z'),
      publiePar: 'Admin Exemple',
    },
  });
  for (const p of PRODUITS) {
    await prisma.prix.create({
      data: { produitId: p.id, listeId: liste.id, prixVente: p.prixVente, prixAchat: p.prixAchat, enStock: p.enStock },
    });
  }

  // Commandes graine — alignées sur les graines mobiles (KB-2026-0142 à
  // 0149) : 0146 livrée (Orange Money, simulation payée), 0147 en route
  // (espèces), 0148 en route (Orange Money, simulation payée, B105),
  // 0149 en route (Wave, simulation payée), 0142 assignée à Ibrahim
  // Diallo (Sébénikoro), 0143 assignée à Seydou Keïta (Badalabougou),
  // 0144 et 0145 assignées à Moussa Traoré (fusion 0.9.1, cohérence
  // D40+D42 : la file « Commandes reçues » de Moussa côté serveur).
  const commande = await prisma.commande.create({
    data: {
      id: 'KB-2026-0147',
      boutiqueId: 'B104',
      quartier: 'Kalaban Coura',
      total: 52000,
      paiement: 'ESPECES',
      statut: 'EN_ROUTE',
      grossiste: 'Grossiste Exemple',
      livreur: 'Moussa Traoré',
      creeLe: new Date('2026-12-05T09:15:00Z'),
      lignes: { create: [{ produitId: 'P03', quantite: 2, prix: 26000 }] },
    },
  });
  await prisma.paiement.create({
    data: { commandeId: commande.id, moyen: 'ESPECES', montant: 52000, statut: 'EN_ATTENTE', simulation: false, reference: 'ESPECES-KB-2026-0147' },
  });

  const c0146 = await prisma.commande.create({
    data: {
      id: 'KB-2026-0146',
      boutiqueId: 'B104',
      quartier: 'Kalaban Coura',
      total: 29300,
      paiement: 'ORANGE_MONEY',
      statut: 'LIVREE',
      grossiste: 'Grossiste Exemple',
      livreur: 'Moussa Traoré',
      creeLe: new Date('2026-11-28T10:40:00Z'),
      lignes: { create: [{ produitId: 'P01', quantite: 1, prix: 22500 }, { produitId: 'P05', quantite: 2, prix: 3400 }] },
    },
  });
  await prisma.paiement.create({
    data: { commandeId: c0146.id, moyen: 'ORANGE_MONEY', montant: 29300, statut: 'SIMULATION_PAYE', simulation: true, reference: 'OM-SIM-KB-2026-0146' },
  });

  const c0148 = await prisma.commande.create({
    data: {
      id: 'KB-2026-0148',
      boutiqueId: 'B105',
      quartier: 'Kalaban Coura',
      total: 41000,
      paiement: 'ORANGE_MONEY',
      statut: 'EN_ROUTE',
      grossiste: 'Grossiste Exemple',
      livreur: 'Moussa Traoré',
      creeLe: new Date('2026-12-05T09:40:00Z'),
      lignes: { create: [{ produitId: 'P01', quantite: 1, prix: 22500 }, { produitId: 'P02', quantite: 1, prix: 18500 }] },
    },
  });
  await prisma.paiement.create({
    data: { commandeId: c0148.id, moyen: 'ORANGE_MONEY', montant: 41000, statut: 'SIMULATION_PAYE', simulation: true, reference: 'OM-SIM-KB-2026-0148' },
  });

  const c0149 = await prisma.commande.create({
    data: {
      id: 'KB-2026-0149',
      boutiqueId: 'B104',
      quartier: 'Kalaban Coura',
      total: 26600,
      paiement: 'WAVE',
      statut: 'EN_ROUTE',
      grossiste: 'Grossiste Exemple',
      livreur: 'Moussa Traoré',
      creeLe: new Date('2026-12-05T10:05:00Z'),
      lignes: { create: [{ produitId: 'P04', quantite: 1, prix: 11200 }, { produitId: 'P10', quantite: 2, prix: 4800 }, { produitId: 'P14', quantite: 1, prix: 5800 }] },
    },
  });
  await prisma.paiement.create({
    data: { commandeId: c0149.id, moyen: 'WAVE', montant: 26600, statut: 'SIMULATION_PAYE', simulation: true, reference: 'WAVE-SIM-KB-2026-0149' },
  });

  // v0.9.1 (D42) : commandes assignées aux deux autres livreurs — chacun
  // ne voit que la sienne (tournée, file de réception, messages, caisse).
  const c0142 = await prisma.commande.create({
    data: {
      id: 'KB-2026-0142',
      boutiqueId: 'B109',
      quartier: 'Sébénikoro',
      total: 27300,
      paiement: 'ORANGE_MONEY',
      statut: 'ASSIGNEE',
      grossiste: 'Grossiste Exemple',
      livreur: 'Ibrahim Diallo',
      creeLe: new Date('2026-12-05T11:10:00Z'),
      lignes: { create: [{ produitId: 'P01', quantite: 1, prix: 22500 }, { produitId: 'P06', quantite: 1, prix: 4800 }] },
    },
  });
  await prisma.paiement.create({
    data: { commandeId: c0142.id, moyen: 'ORANGE_MONEY', montant: 27300, statut: 'EN_ATTENTE', simulation: false, reference: 'OM-KB-2026-0142' },
  });
  const c0143 = await prisma.commande.create({
    data: {
      id: 'KB-2026-0143',
      boutiqueId: 'B112',
      quartier: 'Badalabougou',
      total: 24300,
      paiement: 'ESPECES',
      statut: 'ASSIGNEE',
      grossiste: 'Grossiste Exemple',
      livreur: 'Seydou Keïta',
      creeLe: new Date('2026-12-05T11:25:00Z'),
      lignes: { create: [{ produitId: 'P02', quantite: 1, prix: 18500 }, { produitId: 'P14', quantite: 1, prix: 5800 }] },
    },
  });
  await prisma.paiement.create({
    data: { commandeId: c0143.id, moyen: 'ESPECES', montant: 24300, statut: 'EN_ATTENTE', simulation: false, reference: 'ESPECES-KB-2026-0143' },
  });

  // v0.9.1 (fusion D40+D42) : commandes assignées à Moussa Traoré — sa file
  // « Commandes reçues » côté serveur, comme côté mobile (graine mobile).
  const c0144 = await prisma.commande.create({
    data: {
      id: 'KB-2026-0144',
      boutiqueId: 'B106',
      quartier: 'Kalaban Coura',
      total: 41000,
      paiement: 'ESPECES',
      statut: 'ASSIGNEE',
      grossiste: 'Grossiste Exemple',
      livreur: 'Moussa Traoré',
      creeLe: new Date('2026-12-05T11:30:00Z'),
      lignes: { create: [{ produitId: 'P01', quantite: 1, prix: 22500 }, { produitId: 'P02', quantite: 1, prix: 18500 }] },
    },
  });
  await prisma.paiement.create({
    data: { commandeId: c0144.id, moyen: 'ESPECES', montant: 41000, statut: 'EN_ATTENTE', simulation: false, reference: 'ESPECES-KB-2026-0144' },
  });
  const c0145 = await prisma.commande.create({
    data: {
      id: 'KB-2026-0145',
      boutiqueId: 'B109',
      quartier: 'Sébénikoro',
      total: 30800,
      paiement: 'ORANGE_MONEY',
      statut: 'ASSIGNEE',
      grossiste: 'Grossiste Exemple',
      livreur: 'Moussa Traoré',
      creeLe: new Date('2026-12-05T11:45:00Z'),
      lignes: { create: [{ produitId: 'P03', quantite: 1, prix: 26000 }, { produitId: 'P06', quantite: 1, prix: 4800 }] },
    },
  });
  await prisma.paiement.create({
    data: { commandeId: c0145.id, moyen: 'ORANGE_MONEY', montant: 30800, statut: 'EN_ATTENTE', simulation: false, reference: 'OM-KB-2026-0145' },
  });

  const tournee = await prisma.tournee.create({
    data: {
      jour: new Date('2026-12-19T08:00:00Z'),
      quartier: 'Kalaban Coura',
      livreur: 'Moussa Traoré',
      grossiste: 'Grossiste Exemple',
    },
  });
  await prisma.livraison.create({
    data: { commandeId: commande.id, tourneeId: tournee.id, statut: 'A_LIVRER', montantEncaisse: null },
  });
  await prisma.livraison.create({
    data: { commandeId: c0148.id, tourneeId: tournee.id, statut: 'A_LIVRER', montantEncaisse: null },
  });
  await prisma.livraison.create({
    data: { commandeId: c0149.id, tourneeId: tournee.id, statut: 'A_LIVRER', montantEncaisse: null },
  });

  const tourneeIbrahim = await prisma.tournee.create({
    data: {
      jour: new Date('2026-12-19T08:00:00Z'),
      quartier: 'Sébénikoro',
      livreur: 'Ibrahim Diallo',
      grossiste: 'Grossiste Exemple',
    },
  });
  await prisma.livraison.create({
    data: { commandeId: c0142.id, tourneeId: tourneeIbrahim.id, statut: 'A_LIVRER', montantEncaisse: null },
  });
  const tourneeSeydou = await prisma.tournee.create({
    data: {
      jour: new Date('2026-12-19T08:00:00Z'),
      quartier: 'Badalabougou',
      livreur: 'Seydou Keïta',
      grossiste: 'Grossiste Exemple',
    },
  });
  await prisma.livraison.create({
    data: { commandeId: c0143.id, tourneeId: tourneeSeydou.id, statut: 'A_LIVRER', montantEncaisse: null },
  });

  // Cahier de crédit (EXEMPLE) : 2 clients fictifs.
  const c1 = await prisma.compteClient.create({
    data: { boutiqueId: 'B104', client: 'Cliente Exemple A', telephone: '00 00 00 00 (exemple)' },
  });
  await prisma.transactionCredit.create({
    data: { compteId: c1.id, montant: 7500, note: 'Crédit du 03 déc. (EXEMPLE)', creeLe: new Date('2026-12-03T10:00:00Z') },
  });
  const c2 = await prisma.compteClient.create({
    data: { boutiqueId: 'B104', client: 'Client Exemple B', telephone: '00 00 00 00 (exemple)' },
  });
  await prisma.transactionCredit.create({
    data: { compteId: c2.id, montant: 12000, note: 'Crédit du 04 déc. (EXEMPLE)', creeLe: new Date('2026-12-04T11:00:00Z') },
  });

  // Visites de l'animateur (EXEMPLE) — alignées sur les graines mobiles.
  // Ids explicites V1–V4 (et non cuid) : les actions 'visite' de la file
  // mobile (POST /api/sync) référencent ces ids — phase finale.
  await prisma.visiteAnimateur.create({
    data: { id: 'V1', boutiqueId: 'B104', animateur: 'Animateur Exemple', motif: 'Alerte stock bas (Huile Dinor)', statut: 'A_FAIRE' },
  });
  await prisma.visiteAnimateur.create({
    data: { id: 'V2', boutiqueId: 'B109', animateur: 'Animateur Exemple', motif: 'Suivi formation 3-taps', statut: 'FAITE', faiteLe: new Date('2026-12-04T15:00:00Z') },
  });
  await prisma.visiteAnimateur.create({
    data: { id: 'V3', boutiqueId: 'B105', animateur: 'Animateur Exemple', motif: 'Diagnostic des manques — nouvelle boutique', statut: 'A_FAIRE' },
  });
  await prisma.visiteAnimateur.create({
    data: { id: 'V4', boutiqueId: 'B106', animateur: 'Animateur Exemple', motif: 'Suivi — première commande', statut: 'A_FAIRE' },
  });

  // Stock et ventes du jour (v0.4.0, EXEMPLE) : B104 a reçu du stock,
  // a vendu 2 × P01 et 1 × P02 aujourd'hui, avec des ventes plus
  // anciennes pour la consommation moyenne sur 14 jours. Les
  // VenteJour et les mouvements VENTE sont cohérents (même quantité,
  // même jour) : l'inventaire de B104 n'est pas vide en démo.
  const jourSeed = new Date().toISOString().slice(0, 10);
  const ilYA = (jours: number) => new Date(Date.now() - jours * 24 * 3600 * 1000);
  await prisma.mouvementStock.createMany({
    data: [
      { boutiqueId: 'B104', produitId: 'P01', type: 'RECEPTION', quantite: 10, motif: 'Réception graine (EXEMPLE)', creeLe: ilYA(11) },
      { boutiqueId: 'B104', produitId: 'P02', type: 'RECEPTION', quantite: 5, motif: 'Réception graine (EXEMPLE)', creeLe: ilYA(11) },
      { boutiqueId: 'B104', produitId: 'P03', type: 'RECEPTION', quantite: 3, motif: 'Réception graine (EXEMPLE)', creeLe: ilYA(11) },
      { boutiqueId: 'B104', produitId: 'P01', type: 'VENTE', quantite: 2, motif: `Vente du jour ${ilYA(10).toISOString().slice(0, 10)}`, creeLe: ilYA(10) },
      { boutiqueId: 'B104', produitId: 'P01', type: 'VENTE', quantite: 2, motif: `Vente du jour ${ilYA(5).toISOString().slice(0, 10)}`, creeLe: ilYA(5) },
    ],
  });
  await prisma.venteJour.createMany({
    data: [
      { boutiqueId: 'B104', produitId: 'P01', quantite: 2, jour: jourSeed },
      { boutiqueId: 'B104', produitId: 'P02', quantite: 1, jour: jourSeed },
    ],
  });
  await prisma.mouvementStock.createMany({
    data: [
      { boutiqueId: 'B104', produitId: 'P01', type: 'VENTE', quantite: 2, motif: `Vente du jour ${jourSeed}` },
      { boutiqueId: 'B104', produitId: 'P02', type: 'VENTE', quantite: 1, motif: `Vente du jour ${jourSeed}` },
    ],
  });

  // Comptes de test (dev seulement — code 1234 pour les comptes sans code
  // personnel ; les livreurs ont chacun leur propre code, v0.9.1 D42).
  const codeHash = hashCode('1234');
  await prisma.user.createMany({
    data: [
      { telephone: '+22300000001', email: 'boutiquier@koroboro.example', codeHash, role: 'BOUTIQUIER', nom: 'Boutiquier Exemple', boutiqueId: 'B104' },
      { telephone: '+22300000002', email: 'admin@koroboro.example', codeHash, role: 'ADMIN', nom: 'Admin Exemple' },
      { telephone: '+22300000003', codeHash, role: 'LIVREUR', nom: 'Moussa Traoré', quartier: 'Kalaban Coura' },
      { telephone: '+22300000005', codeHash: hashCode('5678'), role: 'LIVREUR', nom: 'Ibrahim Diallo', quartier: 'Sébénikoro' },
      { telephone: '+22300000006', codeHash: hashCode('9012'), role: 'LIVREUR', nom: 'Seydou Keïta', quartier: 'Badalabougou' },
      { telephone: '+22300000004', codeHash, role: 'ANIMATEUR', nom: 'Animateur Exemple', quartier: 'Kalaban Coura' },
    ],
  });

  console.log('Seed EXEMPLE terminé : 16 produits, 5 boutiques, 1 liste de prix, 6 commandes, 3 tournées, 2 crédits, 4 visites, 6 comptes de test, stock + 2 ventes du jour (B104).');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
