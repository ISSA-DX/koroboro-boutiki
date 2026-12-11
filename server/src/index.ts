// ---------------------------------------------------------------------------
// Serveur API Koroboro Boutiki — phase 2 : synchro, auth téléphone + code,
// paiements (simulation étiquetée), WhatsApp (liens, côté mobile), et
// endpoints manquants (réception, stock, diagnostics, signalements,
// publication de prix, finances, notifications).
// ---------------------------------------------------------------------------
// Authentification (voir docs/AUTH.md) :
//   1. Token de session (Bearer) : téléphone OU e-mail + code à 4
//      chiffres — POST /api/auth/demander-code puis
//      POST /api/auth/verifier-code. Admin : e-mail professionnel
//      uniquement ; livreur/animateur : téléphone uniquement ;
//      boutiquier : téléphone ou e-mail (v0.3.0, voir docs/AUTH.md).
//      En dev, le code de test est 1234 (JAMAIS en production).
//   2. En-têtes X-Koroboro-* : DEV SEULEMENT, refusés en production.
// Règles de confidentialité appliquées ici (CDC §7.4, DECISIONS.md D7/D8) :
//   - prix d'achat et marges : admin seul ;
//   - cahier de crédit : boutiquier propriétaire seul (sauvegarde serveur
//     seulement, jamais partagé) ;
//   - livreur : sa tournée et les montants à encaisser seulement —
//     une commande déjà payée (mobile money) n'apparaît JAMAIS
//     « À encaisser » (montantAEncaisser = 0, voir lib/commandes.ts) ;
//   - l'admin ne voit JAMAIS les prix de vente au détail du boutiquier
//     ni son cahier : ces données n'existent pas dans la base (aucun
//     champ « prix de détail »), et /api/finances ne renvoie que des
//     agrégats du réseau (CA gros, marge gros) — jamais par boutique
//     au détail.
// ---------------------------------------------------------------------------

import express, { type NextFunction, type Request, type Response } from 'express';
import { PrismaClient } from '@prisma/client';
import { codeDevAutorise, codeDevInterdit, emettreSession, hashCode, verifierCodeStocke, verifierSession } from './auth.js';
import { corsAutorise, entetesSecurite, identifiantAuth, limiteurDebit, MONTANT_MAX_FCFA } from './lib/securite.js';
import { adaptateurPour, libelleStatutPaiement } from './lib/payments.js';
import {
  COMMANDE_MINIMALE_FCFA,
  accepterCommande,
  assignerCommande,
  avecPaiement,
  confirmerReception,
  creerCommande,
  creerMessageLivraison,
  erreurMetier,
  listerMessages,
  montantAEncaisser,
  replanifierCommande,
  retirerCommande,
  refuserLivraison,
  signalerEchecLivraison,
  type ErreurMetier,
} from './lib/commandes.js';
import {
  creerPromotionServeur,
  prixVentePublieServeur,
  type TypePromotionServeur,
} from './lib/promotions.js';
import { validerChargeMoyen } from './lib/moyens.js';
import {
  creerBoutiqueAvecDefaut,
  creerDemandeChangement,
  definirMoyenDefautBoutique,
  serialiserDemande,
  serialiserMoyenDefaut,
  traiterDemandeChangement,
} from './lib/moyen-defaut.js';
import { enregistrerTransaction, serialiserTransaction } from './lib/transactions.js';
import { traiterAction, normaliserMotifSignalement, type ActionSyncRecue } from './lib/sync.js';
import { boutiquesDuProduit, creerProduit, modifierProduit, produitVisible, retirerProduit } from './lib/catalogue.js';
import { calculerInventaireBoutique } from './lib/inventaire.js';
import { calculerStocks, jourCourant } from './lib/stock.js';
import {
  contientSecretPaiement, deciderRetourServeur, demandesProduit098, montant098Valide,
  propositions098, reconciliation098, remises098, retours098, validerImageProduit, validerRetour,
} from './lib/operations098.js';

const prisma = new PrismaClient();
export const app = express();
// v0.9.0 (D37) : pas de bannière serveur, en-têtes de sécurité et CORS à
// liste blanche sur chaque réponse ; corps JSON limité à 200 Ko.
app.disable('x-powered-by');
app.use(entetesSecurite);
app.use(corsAutorise);
app.use(express.json({ limit: '200kb' }));
// Corps JSON mal formé -> 400 JSON (jamais la page d'erreur HTML d'Express).
app.use((err: Error, _req: Request, res: Response, next: NextFunction) => {
  if (err instanceof SyntaxError) {
    res.status(400).json({ erreur: 'Corps de requête invalide (JSON attendu).' });
    return;
  }
  next(err);
});

const PORT = Number(process.env.PORT ?? 3001);

// v0.9.0 (D37) : limitation de débit — le code personnel n'a que 4
// chiffres, sans limite un attaquant peut tout essayer (10 000 codes).
// Auth : 10 tentatives / 15 min par identifiant ; API : 600 appels /
// 15 min par adresse. Désactivée en test (voir lib/securite.ts).
const limiteurAuth = limiteurDebit({
  nom: 'auth',
  fenetreMs: 15 * 60 * 1000,
  max: 10,
  cle: identifiantAuth,
  message: 'Trop de tentatives de connexion — réessayez dans 15 minutes.',
});
const limiteurApi = limiteurDebit({
  nom: 'api',
  fenetreMs: 15 * 60 * 1000,
  max: 600,
  message: 'Trop de requêtes — réessayez plus tard.',
});
app.use('/api/auth', limiteurAuth);
app.use('/api', limiteurApi);

type RoleHeader = 'BOUTIQUIER' | 'ADMIN' | 'LIVREUR' | 'ANIMATEUR';
const ROLES: RoleHeader[] = ['BOUTIQUIER', 'ADMIN', 'LIVREUR', 'ANIMATEUR'];

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      role?: RoleHeader;
      boutiqueId?: string;
      quartier?: string;
      nom?: string;
      telephone?: string;
      /** E-mail professionnel de session (connexion par e-mail, v0.3.0). */
      email?: string;
      /** Vrai si l'identité vient d'un token de session (pas des en-têtes dev). */
      sessionAuthentifiee?: boolean;
    }
  }
}

/** Lit l'identité : token Bearer d'abord, en-têtes dev ensuite (dev seulement). */
function lireIdentite(req: Request, res: Response, next: NextFunction) {
  const auth = req.header('Authorization');
  if (auth?.startsWith('Bearer ')) {
    const session = verifierSession(auth.slice('Bearer '.length));
    if (session) {
      req.role = session.role;
      req.boutiqueId = session.boutiqueId ?? undefined;
      req.quartier = session.quartier ?? undefined;
      req.nom = session.nom;
      req.telephone = session.telephone;
      req.email = session.email;
      req.sessionAuthentifiee = true;
      next();
      return;
    }
    res.status(401).json({ erreur: 'Session invalide ou expirée — reconnectez-vous.' });
    return;
  }
  // DEV SEULEMENT : en-têtes de rôle (refusés en production).
  if (process.env.NODE_ENV === 'production') {
    next();
    return;
  }
  const role = req.header('X-Koroboro-Role');
  if (role && (ROLES as string[]).includes(role)) {
    req.role = role as RoleHeader;
  }
  req.boutiqueId = req.header('X-Koroboro-Boutique');
  req.quartier = req.header('X-Koroboro-Quartier');
  req.email = req.header('X-Koroboro-Email');
  next();
}

function exigerRole(...roles: RoleHeader[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.role) {
      res.status(401).json({ erreur: 'Non connecté — envoyez un token Bearer (ou X-Koroboro-Role, dev seulement).' });
      return;
    }
    if (!roles.includes(req.role)) {
      res.status(403).json({ erreur: 'Ce rôle ne peut pas voir ces données.' });
      return;
    }
    next();
  };
}

/** Enveloppe les erreurs métier (statut HTTP porté par l'erreur). */
function gererErreur(res: Response, e: unknown) {
  const err = e as ErreurMetier;
  if (err.statutHttp) {
    res.status(err.statutHttp).json({ erreur: err.message, total: err.total, minimum: err.minimum });
    return;
  }
  console.error(e);
  res.status(500).json({ erreur: 'Erreur serveur.' });
}

app.use(lireIdentite);

// v0.5.0 — cloisonnement par boutique : un boutiquier n'agit QUE sur sa
// boutique. Un boutiquier sans boutique rattachée (token ancien, en-têtes
// dev incomplets) est refusé partout, sauf santé et authentification —
// sinon les filtres « si boutiqueId alors… » laisseraient tout passer.
const COMPTE_NON_RATTACHE =
  'Ce compte boutiquier n’est rattaché à aucune boutique — contactez l’équipe Koroboro Boutiki.';
app.use((req, res, next) => {
  if (req.role === 'BOUTIQUIER' && !req.boutiqueId && !req.path.startsWith('/api/auth') && req.path !== '/api/health') {
    res.status(403).json({ erreur: COMPTE_NON_RATTACHE });
    return;
  }
  next();
});

app.get('/api/health', (_req, res) => {
  res.json({
    statut: 'ok',
    service: 'koroboro-boutiki-server',
    version: '0.9.0',
    horodatage: new Date().toISOString(),
  });
});

// --- Authentification téléphone OU e-mail + code ---------------------------
// Règles d'identifiant (v0.3.0, voir docs/AUTH.md) :
//   - ADMIN : e-mail professionnel uniquement (pas de téléphone) ;
//   - LIVREUR / ANIMATEUR : téléphone uniquement (pas d'e-mail) ;
//   - BOUTIQUIER : téléphone OU e-mail personnel.
// L'e-mail est cherché sans tenir compte de la casse (minuscules +
// espaces rognés). La réponse de session renvoie `email` quand le
// compte en a un (le mobile le lit).

/** Cherche l'utilisateur par téléphone ou par e-mail (insensible à la casse). */
async function trouverUtilisateur(telephone?: string, email?: string) {
  if (telephone) {
    return prisma.user.findUnique({ where: { telephone }, include: { boutique: true } });
  }
  if (email) {
    const normalise = email.trim().toLowerCase();
    const exact = await prisma.user.findFirst({ where: { email: normalise }, include: { boutique: true } });
    if (exact) return exact;
    // Repli insensible à la casse (l'égalité SQLite est sensible à la casse).
    const tous = await prisma.user.findMany({ include: { boutique: true } });
    return tous.find((u) => u.email?.toLowerCase() === normalise) ?? null;
  }
  return null;
}

/** Renvoie le message de refus si l'identifiant ne convient pas au rôle, sinon null. */
function verifierRegleIdentifiant(role: string, parEmail: boolean): string | null {
  if (role === 'ADMIN' && !parEmail) return 'La connexion admin se fait par e-mail professionnel uniquement.';
  if ((role === 'LIVREUR' || role === 'ANIMATEUR') && parEmail) return 'Ce compte se connecte par numéro de téléphone.';
  return null;
}

/** Émet la session et construit le corps de réponse d'authentification. */
function ouvrirSession(user: NonNullable<Awaited<ReturnType<typeof trouverUtilisateur>>>, message: string) {
  const token = emettreSession({
    telephone: user.telephone ?? undefined,
    email: user.email ?? undefined,
    role: user.role,
    nom: user.nom,
    boutiqueId: user.boutiqueId,
    quartier: user.quartier ?? user.boutique?.quartier ?? null,
  });
  return {
    token,
    role: user.role,
    nom: user.nom,
    boutiqueId: user.boutiqueId,
    quartier: user.quartier ?? user.boutique?.quartier ?? null,
    ...(user.email ? { email: user.email } : {}),
    message,
  };
}

// Étape 1 : demander un code. En développement, le code de test est 1234
// (renvoyé dans la réponse, DEV SEULEMENT). En production, le code doit
// être envoyé par SMS (téléphone) ou par e-mail via un fournisseur agréé
// — sans fournisseur configuré, l'endpoint répond 503 (voir docs/AUTH.md).
app.post('/api/auth/demander-code', async (req, res) => {
  const { telephone, email } = req.body as { telephone?: string; email?: string };
  if (!telephone && !email) {
    res.status(400).json({ erreur: 'Numéro de téléphone ou e-mail professionnel requis.' });
    return;
  }
  const user = await trouverUtilisateur(telephone, email);
  if (!user) {
    // Ne pas révéler si l'identifiant existe ou non.
    res.json({ message: 'Si cet identifiant est enregistré, un code vient d’être envoyé.' });
    return;
  }
  if (codeDevAutorise()) {
    res.json({
      message: 'Mode développement : le code de test est 1234. Aucun SMS ni e-mail envoyé.',
      dev: true,
      codeDev: '1234',
    });
    return;
  }
  res.status(503).json({ erreur: 'Envoi de code non configuré — fournisseur SMS / e-mail à brancher (voir docs/AUTH.md).' });
});

// Étape 2 : vérifier le code -> session (token Bearer, 7 jours).
app.post('/api/auth/verifier-code', async (req, res) => {
  const { telephone, email, code } = req.body as { telephone?: string; email?: string; code?: string };
  if ((!telephone && !email) || !code) {
    res.status(400).json({ erreur: 'Numéro de téléphone ou e-mail professionnel, et code personnel requis.' });
    return;
  }
  const parEmail = !!email;
  const user = await trouverUtilisateur(telephone, email);
  if (user) {
    const refus = verifierRegleIdentifiant(user.role, parEmail);
    if (refus) {
      res.status(400).json({ erreur: refus });
      return;
    }
  }
  // v0.9.0 (D37) : le code de démonstration 1234 ne fonctionne jamais en
  // production ; le haché est vérifié en scrypt (ancien format sha256
  // migré à la volée après une connexion réussie).
  if (codeDevInterdit(code)) {
    res.status(401).json({ erreur: 'Identifiant ou code incorrect.' });
    return;
  }
  const verif = user ? verifierCodeStocke(code, user.codeHash) : { ok: false, ancienFormat: false };
  if (!user || !verif.ok) {
    res.status(401).json({ erreur: 'Identifiant ou code incorrect.' });
    return;
  }
  if (verif.ancienFormat) {
    await prisma.user.update({ where: { id: user.id }, data: { codeHash: hashCode(code) } }).catch(() => undefined);
  }
  if (user.role === 'BOUTIQUIER' && !user.boutiqueId) {
    res.status(403).json({ erreur: COMPTE_NON_RATTACHE });
    return;
  }
  res.json(ouvrirSession(user, 'Session ouverte pour 7 jours.'));
});

// Compatibilité socle phase 1 : même vérification, renvoie aussi le token.
app.post('/api/auth/login', async (req, res) => {
  const { telephone, email, code } = req.body as { telephone?: string; email?: string; code?: string };
  if ((!telephone && !email) || !code) {
    res.status(400).json({ erreur: 'Numéro de téléphone ou e-mail professionnel, et code personnel requis.' });
    return;
  }
  const parEmail = !!email;
  const user = await trouverUtilisateur(telephone, email);
  if (user) {
    const refus = verifierRegleIdentifiant(user.role, parEmail);
    if (refus) {
      res.status(400).json({ erreur: refus });
      return;
    }
  }
  if (codeDevInterdit(code)) {
    res.status(401).json({ erreur: 'Identifiant ou code incorrect.' });
    return;
  }
  const verif = user ? verifierCodeStocke(code, user.codeHash) : { ok: false, ancienFormat: false };
  if (!user || !verif.ok) {
    res.status(401).json({ erreur: 'Identifiant ou code incorrect.' });
    return;
  }
  if (verif.ancienFormat) {
    await prisma.user.update({ where: { id: user.id }, data: { codeHash: hashCode(code) } }).catch(() => undefined);
  }
  if (user.role === 'BOUTIQUIER' && !user.boutiqueId) {
    res.status(403).json({ erreur: COMPTE_NON_RATTACHE });
    return;
  }
  res.json(ouvrirSession(user, 'Connexion réussie — utilisez le token Bearer pour les appels suivants.'));
});

// --- Catalogue et liste de prix ---------------------------------------------
// v0.9.0 (D37) : lecture réservée aux sessions authentifiées (n'importe
// quel rôle) — le catalogue n'est plus servi aux anonymes.
app.get('/api/produits', exigerRole('BOUTIQUIER', 'ADMIN', 'LIVREUR', 'ANIMATEUR'), async (req, res) => {
  const liste = await prisma.listePrix.findFirst({ orderBy: { valideDu: 'desc' } });
  if (!liste) {
    res.json([]);
    return;
  }
  const prix = await prisma.prix.findMany({
    where: { listeId: liste.id },
    include: { produit: true },
    orderBy: { produit: { nom: 'asc' } },
  });
  const admin = req.role === 'ADMIN';
  res.json(
    prix.filter((p) => p.produit.actif && produitVisible(p.produit, req.role, req.boutiqueId)).map((p) => ({
      id: p.produit.id,
      nom: p.produit.nom,
      categorie: p.produit.categorie,
      formatLivraison: p.produit.formatLivraison,
      formatVente: p.produit.formatVente,
      image: p.produit.image,
      enStock: p.enStock,
      prixVente: p.prixVente,
      // Prix d'achat : admin seul (CDC §7.4).
      ...(admin ? { prixAchat: p.prixAchat } : {}),
      boutiques: boutiquesDuProduit(p.produit),
      liste: { id: liste.id, label: liste.label, valideDu: liste.valideDu, valideAu: liste.valideAu },
    })),
  );
});

// --- Ajout de produit (admin, v0.5.0) : sans coder, depuis l'interface ------
// Corps : { produitId?, nom, categorie, formatLivraison, formatVente?,
// prixVente, prixAchat, ventesSemaine?, image?, boutiques?: string[] }
// boutiques vide ou absent = toutes les boutiques.
app.post('/api/produits', exigerRole('ADMIN'), async (req, res) => {
  try {
    const { produit, dejaExistant } = await creerProduit(prisma, req.body ?? {});
    res.status(dejaExistant ? 200 : 201).json({ ...produit, boutiques: boutiquesDuProduit(produit), dejaExistant });
  } catch (e) {
    gererErreur(res, e);
  }
});

// --- Modification complète et retrait d'un produit (admin, phase 2) --------
app.patch('/api/produits/:id', exigerRole('ADMIN'), async (req, res) => {
  try {
    const produit = await modifierProduit(prisma, String(req.params.id), req.body ?? {});
    res.json({ ...produit, boutiques: boutiquesDuProduit(produit) });
  } catch (e) {
    gererErreur(res, e);
  }
});

// Corps : { retire?: boolean } — true (défaut) retire, false remet au catalogue.
app.post('/api/produits/:id/retrait', exigerRole('ADMIN'), async (req, res) => {
  try {
    const retire = (req.body as { retire?: unknown } | undefined)?.retire !== false;
    const produit = await retirerProduit(prisma, String(req.params.id), retire);
    res.json({ id: produit.id, nom: produit.nom, actif: produit.actif });
  } catch (e) {
    gererErreur(res, e);
  }
});

app.get('/api/prix', exigerRole('BOUTIQUIER', 'ADMIN', 'LIVREUR', 'ANIMATEUR'), async (req, res) => {
  const listes = await prisma.listePrix.findMany({
    orderBy: { valideDu: 'desc' },
    include: { prix: { include: { produit: true } } },
  });
  const admin = req.role === 'ADMIN';
  res.json(
    listes.map((l) => ({
      id: l.id,
      label: l.label,
      valideDu: l.valideDu,
      valideAu: l.valideAu,
      publieLe: l.publieLe,
      prix: l.prix.filter((p) => p.produit.actif && produitVisible(p.produit, req.role, req.boutiqueId)).map((p) => ({
        produitId: p.produitId,
        nom: p.produit.nom,
        prixVente: p.prixVente,
        ...(admin ? { prixAchat: p.prixAchat } : {}),
        enStock: p.enStock,
      })),
    })),
  );
});

// --- Publication de liste de prix (admin, A04/A05) ---------------------------
app.post('/api/prix/publier', exigerRole('ADMIN'), async (req, res) => {
  try {
    const { label, valideDu, valideAu, prix } = req.body as {
      label?: string;
      valideDu: string;
      valideAu: string;
      prix: { produitId: string; prixVente: number; prixAchat: number; enStock?: boolean }[];
    };
    if (!valideDu || !valideAu || !Array.isArray(prix) || prix.length === 0) {
      res.status(400).json({ erreur: 'Dates de validité et au moins un prix requis.' });
      return;
    }
    if (label !== undefined && (typeof label !== 'string' || label.length > 120)) {
      res.status(400).json({ erreur: 'Libellé trop long (120 caractères au plus).' });
      return;
    }
    const du = new Date(valideDu);
    const au = new Date(valideAu);
    if (Number.isNaN(du.getTime()) || Number.isNaN(au.getTime()) || au <= du) {
      res.status(400).json({ erreur: 'Dates de validité invalides.' });
      return;
    }
    for (const p of prix) {
      if (
        !p.produitId ||
        !Number.isInteger(p.prixVente) ||
        p.prixVente <= 0 ||
        p.prixVente > MONTANT_MAX_FCFA ||
        !Number.isInteger(p.prixAchat) ||
        p.prixAchat < 0 ||
        p.prixAchat > MONTANT_MAX_FCFA
      ) {
        res.status(400).json({ erreur: `Prix invalide pour ${p.produitId}.` });
        return;
      }
      const existe = await prisma.produit.findUnique({ where: { id: p.produitId } });
      if (!existe) {
        res.status(404).json({ erreur: `Produit introuvable : ${p.produitId}.` });
        return;
      }
    }
    const liste = await prisma.listePrix.create({
      data: {
        label: label ?? `Liste de prix du ${du.toLocaleDateString('fr-FR')}`,
        valideDu: du,
        valideAu: au,
        publiePar: req.nom ?? 'Admin',
        prix: {
          create: prix.map((p) => ({
            produitId: p.produitId,
            prixVente: p.prixVente,
            prixAchat: p.prixAchat,
            enStock: p.enStock ?? true,
          })),
        },
      },
      include: { prix: { include: { produit: true } } },
    });
    res.status(201).json(liste);
  } catch (e) {
    gererErreur(res, e);
  }
});

// --- Commandes ---------------------------------------------------------------
app.get('/api/commandes', exigerRole('BOUTIQUIER', 'ADMIN', 'LIVREUR', 'ANIMATEUR'), async (req, res) => {
  const ou: Record<string, unknown> = {};
  if (req.role === 'BOUTIQUIER') {
    if (!req.boutiqueId) {
      res.status(400).json({ erreur: 'Boutique manquante — connectez-vous avec votre compte boutiquier.' });
      return;
    }
    ou.boutiqueId = req.boutiqueId;
  }
  if (req.role === 'ANIMATEUR') {
    // v0.9.0 (D37) : un animateur sans quartier ne voit rien — avant,
    // l'absence de quartier levait le filtre et montrait tout le réseau.
    if (!req.quartier) {
      res.json([]);
      return;
    }
    ou.quartier = req.quartier;
  }
  if (req.role === 'LIVREUR') {
    // v0.9.0 (D37) : le livreur ne voit que les commandes de ses
    // tournées — avant, il listait toutes les commandes du réseau.
    if (!req.nom) {
      res.json([]);
      return;
    }
    ou.livraison = { tournee: { livreur: req.nom } };
  }
  const commandes = await prisma.commande.findMany({
    where: ou,
    include: { lignes: true, boutique: true, paiementDetail: true },
    orderBy: { creeLe: 'desc' },
  });
  res.json(commandes.map((c) => avecPaiement(c)));
});

app.get('/api/commandes/:id', exigerRole('BOUTIQUIER', 'ADMIN', 'LIVREUR'), async (req, res) => {
  const commandeId = String(req.params.id);
  const commande = await prisma.commande.findUnique({
    where: { id: commandeId },
    include: { lignes: { include: { produit: true } }, boutique: true, livraison: { include: { tournee: true } }, paiementDetail: true },
  });
  if (!commande) {
    res.status(404).json({ erreur: 'Commande introuvable.' });
    return;
  }
  if (req.role === 'BOUTIQUIER' && req.boutiqueId !== commande.boutiqueId) {
    res.status(403).json({ erreur: 'Cette commande appartient à une autre boutique.' });
    return;
  }
  // v0.9.0 (D37) : le livreur ne lit que les commandes de ses tournées.
  if (req.role === 'LIVREUR' && commande.livraison?.tournee?.livreur !== req.nom) {
    res.status(403).json({ erreur: 'Cette commande ne fait pas partie de vos tournées.' });
    return;
  }
  res.json(avecPaiement(commande));
});

app.post('/api/commandes', exigerRole('BOUTIQUIER'), async (req, res) => {
  try {
    const { id, idempotenceKey, boutiqueId, lignes, paiement } = req.body as {
      id?: string;
      idempotenceKey?: string;
      boutiqueId: string;
      lignes: { produitId: string; quantite: number }[];
      paiement: 'ESPECES' | 'ORANGE_MONEY' | 'MOOV_MONEY' | 'WAVE';
    };
    if (req.boutiqueId && boutiqueId !== req.boutiqueId) {
      res.status(403).json({ erreur: 'Vous ne pouvez commander que pour votre propre boutique.' });
      return;
    }
    const { commande, dejaExistante } = await creerCommande(prisma, { id, idempotenceKey, boutiqueId, lignes, paiement });
    res.status(dejaExistante ? 200 : 201).json({ ...avecPaiement(commande), dejaExistante });
  } catch (e) {
    gererErreur(res, e);
  }
});

// --- Réception par produit (B26) ---------------------------------------------
// v0.5.0 — l'admin prend acte d'une commande reçue : EN_ATTENTE -> CONFIRMEE.
// Idempotent : une commande déjà prise en compte n'est pas modifiée.
app.post('/api/commandes/:id/prise-en-compte', exigerRole('ADMIN'), async (req, res) => {
  const commande = await prisma.commande.findUnique({ where: { id: String(req.params.id) } });
  if (!commande) {
    res.status(404).json({ erreur: 'Commande introuvable.' });
    return;
  }
  if (commande.statut !== 'EN_ATTENTE') {
    res.json({ id: commande.id, statut: commande.statut, dejaPriseEnCompte: true });
    return;
  }
  const maj = await prisma.commande.update({ where: { id: commande.id }, data: { statut: 'CONFIRMEE' } });
  res.json({ id: maj.id, statut: maj.statut, dejaPriseEnCompte: false });
});

app.post('/api/commandes/:id/reception', exigerRole('BOUTIQUIER'), async (req, res) => {
  try {
    const commandeId = String(req.params.id);
    const { lignes } = req.body as { lignes: { produitId: string; quantiteRecue: number }[] };
    if (!req.boutiqueId) {
      res.status(400).json({ erreur: 'Boutique manquante — connectez-vous avec votre compte boutiquier.' });
      return;
    }
    const resultat = await confirmerReception(prisma, commandeId, req.boutiqueId, lignes);
    res.json(resultat);
  } catch (e) {
    gererErreur(res, e);
  }
});

// --- Circuit livreur 0.9.0 (D39) : assignation, acceptation, retrait, -------
// --- échec, replanification, messagerie liée à la livraison. -----------------
app.post('/api/commandes/:id/assigner', exigerRole('ADMIN'), async (req, res) => {
  try {
    const { livreur, jour } = req.body as { livreur?: string; jour?: string };
    if (typeof livreur !== 'string' || livreur.trim() === '') {
      res.status(400).json({ erreur: 'Nom du livreur requis pour assigner la commande.' });
      return;
    }
    const { commande } = await assignerCommande(prisma, { commandeId: String(req.params.id), livreur, jour });
    res.json(commande);
  } catch (e) {
    gererErreur(res, e);
  }
});

app.post('/api/commandes/:id/accepter', exigerRole('LIVREUR'), async (req, res) => {
  try {
    const { commande } = await accepterCommande(prisma, { commandeId: String(req.params.id), livreur: req.nom ?? null });
    res.json(commande);
  } catch (e) {
    gererErreur(res, e);
  }
});

app.post('/api/commandes/:id/preparer', exigerRole('ADMIN'), async (req, res) => {
  try {
    const commande = await prisma.commande.findUnique({ where: { id: String(req.params.id) } });
    if (!commande) {
      res.status(404).json({ erreur: 'Commande introuvable.' });
      return;
    }
    if (commande.statut !== 'CONFIRMEE') {
      res.status(422).json({ erreur: `Transition impossible : ${commande.statut} → PREPAREE.` });
      return;
    }
    const maj = await prisma.commande.update({ where: { id: commande.id }, data: { statut: 'PREPAREE' } });
    res.json(avecPaiement(maj));
  } catch (e) {
    gererErreur(res, e);
  }
});

app.post('/api/commandes/:id/refuser-livraison', exigerRole('LIVREUR'), async (req, res) => {
  try {
    const { motif } = req.body as { motif?: string };
    if (typeof motif !== 'string' || motif.trim() === '') {
      res.status(400).json({ erreur: 'Motif du refus requis.' });
      return;
    }
    const { commande } = await refuserLivraison(prisma, { commandeId: String(req.params.id), livreur: req.nom ?? null, motif });
    res.json(commande);
  } catch (e) {
    gererErreur(res, e);
  }
});

app.post('/api/commandes/:id/retirer', exigerRole('LIVREUR'), async (req, res) => {
  try {
    const { commande } = await retirerCommande(prisma, { commandeId: String(req.params.id), livreur: req.nom ?? null });
    res.json(commande);
  } catch (e) {
    gererErreur(res, e);
  }
});

app.post('/api/commandes/:id/echec', exigerRole('LIVREUR'), async (req, res) => {
  try {
    const { motif, note } = req.body as { motif?: string; note?: string };
    if (typeof motif !== 'string' || motif.trim() === '') {
      res.status(400).json({ erreur: 'Motif de l’échec requis.' });
      return;
    }
    const { commande } = await signalerEchecLivraison(prisma, {
      commandeId: String(req.params.id),
      livreur: req.nom ?? null,
      motif,
      note: typeof note === 'string' ? note : undefined,
    });
    res.json(commande);
  } catch (e) {
    gererErreur(res, e);
  }
});

app.post('/api/commandes/:id/replanifier', exigerRole('ADMIN'), async (req, res) => {
  try {
    const { commande } = await replanifierCommande(prisma, String(req.params.id));
    res.json(commande);
  } catch (e) {
    gererErreur(res, e);
  }
});

app.get('/api/commandes/:id/messages', exigerRole('BOUTIQUIER', 'ADMIN', 'LIVREUR'), async (req, res) => {
  try {
    const messages = await listerMessages(prisma, {
      commandeId: String(req.params.id),
      role: req.role ?? '',
      boutiqueId: req.boutiqueId,
      livreurNom: req.nom,
    });
    res.json(messages);
  } catch (e) {
    gererErreur(res, e);
  }
});

app.post('/api/commandes/:id/messages', exigerRole('BOUTIQUIER', 'ADMIN', 'LIVREUR'), async (req, res) => {
  try {
    const { texte } = req.body as { texte?: string };
    if (typeof texte !== 'string' || texte.trim() === '') {
      res.status(400).json({ erreur: 'Message vide.' });
      return;
    }
    const commande = await prisma.commande.findUnique({ where: { id: String(req.params.id) } });
    if (!commande) {
      res.status(404).json({ erreur: 'Commande introuvable.' });
      return;
    }
    if (req.role === 'BOUTIQUIER' && req.boutiqueId !== commande.boutiqueId) {
      res.status(403).json({ erreur: 'Ce fil appartient à une autre boutique.' });
      return;
    }
    // v0.9.1 (D42) : un livreur n'écrit que dans les fils de SES commandes.
    if (req.role === 'LIVREUR' && commande.livreur !== req.nom) {
      res.status(403).json({ erreur: 'Ce fil appartient à un autre livreur.' });
      return;
    }
    const { message, dejaExistant } = await creerMessageLivraison(prisma, {
      commandeId: String(req.params.id),
      auteurRole: req.role ?? '',
      auteurNom: req.nom ?? (req.role === 'ADMIN' ? 'Admin' : req.role === 'LIVREUR' ? 'Livreur' : 'Boutiquier'),
      texte,
      idempotenceKey: typeof (req.body as { idempotenceKey?: unknown }).idempotenceKey === 'string'
        ? (req.body as { idempotenceKey: string }).idempotenceKey
        : undefined,
    });
    res.status(dejaExistant ? 200 : 201).json(message);
  } catch (e) {
    gererErreur(res, e);
  }
});

// --- Mouvements de stock (B23 — quantités seulement, jamais de montants) -----
app.get('/api/stock/mouvements', exigerRole('BOUTIQUIER', 'ADMIN'), async (req, res) => {
  const ou: Record<string, unknown> = {};
  if (req.role === 'BOUTIQUIER') {
    if (!req.boutiqueId) {
      res.status(400).json({ erreur: 'Boutique manquante.' });
      return;
    }
    ou.boutiqueId = req.boutiqueId;
  }
  if (typeof req.query.boutiqueId === 'string' && req.role === 'ADMIN') ou.boutiqueId = req.query.boutiqueId;
  if (typeof req.query.produitId === 'string') ou.produitId = req.query.produitId;
  const mouvements = await prisma.mouvementStock.findMany({
    where: ou,
    include: { produit: true, boutique: true },
    orderBy: { creeLe: 'desc' },
    take: 200,
  });
  // Quantités seulement : aucun montant de vente n'est jamais renvoyé.
  res.json(mouvements.map((m) => ({
    id: m.id,
    boutiqueId: m.boutiqueId,
    boutiqueNom: m.boutique.nom,
    produitId: m.produitId,
    produitNom: m.produit.nom,
    type: m.type,
    quantite: m.quantite,
    motif: m.motif,
    creeLe: m.creeLe,
  })));
});

app.post('/api/stock/mouvements', exigerRole('BOUTIQUIER'), async (req, res) => {
  try {
    const { produitId, type, quantite, motif } = req.body as {
      produitId: string;
      type: string;
      quantite: number;
      motif?: string;
    };
    if (!req.boutiqueId) {
      res.status(400).json({ erreur: 'Boutique manquante.' });
      return;
    }
    const types = ['RECEPTION', 'VENTE', 'PERIME', 'CASSE', 'ACHAT_AILLEURS', 'COMPTAGE'];
    if (!types.includes(type)) {
      res.status(400).json({ erreur: `Type de mouvement invalide : ${type}.` });
      return;
    }
    if (!Number.isInteger(quantite) || quantite <= 0) {
      res.status(400).json({ erreur: 'Quantité invalide.' });
      return;
    }
    const produit = await prisma.produit.findUnique({ where: { id: produitId } });
    if (!produit) {
      res.status(404).json({ erreur: 'Produit introuvable.' });
      return;
    }
    const m = await prisma.mouvementStock.create({
      data: {
        boutiqueId: req.boutiqueId,
        produitId,
        type: type as 'RECEPTION' | 'VENTE' | 'PERIME' | 'CASSE' | 'ACHAT_AILLEURS' | 'COMPTAGE',
        quantite,
        motif: motif ?? null,
      },
    });
    res.status(201).json(m);
  } catch (e) {
    gererErreur(res, e);
  }
});

// --- Inventaire boutiquier (v0.4.0 — stock, jours restants, quantité
// suggérée, ventes du jour ; valeurs EXEMPLE DECISIONS.md D2) ------------
app.get('/api/inventaire/:boutiqueId', exigerRole('BOUTIQUIER', 'ADMIN'), async (req, res) => {
  try {
    const boutiqueId = String(req.params.boutiqueId);
    if (req.role === 'BOUTIQUIER' && req.boutiqueId !== boutiqueId) {
      res.status(403).json({ erreur: 'Vous ne pouvez voir l’inventaire que de votre propre boutique.' });
      return;
    }
    const boutique = await prisma.boutique.findUnique({ where: { id: boutiqueId } });
    if (!boutique) {
      res.status(404).json({ erreur: 'Boutique introuvable.' });
      return;
    }
    res.json(await calculerInventaireBoutique(prisma, boutiqueId));
  } catch (e) {
    gererErreur(res, e);
  }
});

app.get('/api/inventaire', exigerRole('ADMIN'), async (_req, res) => {
  try {
    const boutiques = await prisma.boutique.findMany({ orderBy: { id: 'asc' } });
    const resume = [];
    for (const b of boutiques) {
      const inv = await calculerInventaireBoutique(prisma, b.id);
      resume.push({
        boutiqueId: b.id,
        nom: b.nom,
        quartier: b.quartier,
        produitsEnRupture: inv.stock.filter((s) => s.alerte === 'rupture').length,
        produitsAAlerte: inv.stock.filter((s) => s.alerte === 'ambre' || s.alerte === 'rouge').length,
        ventesJourTotal: inv.totalVentesJour,
        stockTotal: inv.stock.reduce((s, l) => s + l.quantite, 0),
      });
    }
    res.json(resume);
  } catch (e) {
    gererErreur(res, e);
  }
});

// --- Paiements (simulation étiquetée, voir docs/PAIEMENTS.md) ---------------
app.post('/api/paiements/initier', exigerRole('BOUTIQUIER'), async (req, res) => {
  try {
    const { commandeId, moyen } = req.body as { commandeId: string; moyen: 'ESPECES' | 'ORANGE_MONEY' | 'MOOV_MONEY' | 'WAVE' | 'CARTE_BANCAIRE' };
    if (!commandeId || !moyen || !['ESPECES', 'ORANGE_MONEY', 'MOOV_MONEY', 'WAVE', 'CARTE_BANCAIRE'].includes(moyen)) {
      res.status(400).json({ erreur: 'Commande et moyen de paiement requis (ESPECES, ORANGE_MONEY, MOOV_MONEY, WAVE, CARTE_BANCAIRE).' });
      return;
    }
    const commande = await prisma.commande.findUnique({
      where: { id: commandeId },
      include: { paiementDetail: true },
    });
    if (!commande) {
      res.status(404).json({ erreur: 'Commande introuvable.' });
      return;
    }
    if (req.boutiqueId && commande.boutiqueId !== req.boutiqueId) {
      res.status(403).json({ erreur: 'Cette commande appartient à une autre boutique.' });
      return;
    }
    if (commande.paiementDetail?.statut === 'PAYE' || commande.paiementDetail?.statut === 'SIMULATION_PAYE') {
      res.status(409).json({ erreur: 'Cette commande est déjà payée.', paiement: commande.paiementDetail });
      return;
    }
    const adaptateur = adaptateurPour(moyen);
    const tentative = await adaptateur.initier(commandeId, commande.total);
    const paiement = await prisma.paiement.upsert({
      where: { commandeId },
      create: {
        commandeId,
        moyen,
        montant: commande.total,
        statut: tentative.statut,
        simulation: tentative.simulation,
        reference: tentative.reference,
      },
      update: {
        moyen,
        statut: tentative.statut,
        simulation: tentative.simulation,
        reference: tentative.reference,
      },
    });
    // v0.9.0 : le paiement entre (ou est mis à jour) dans le registre
    // des transactions — une seule ligne par commande (upsert par
    // référence TRX-<commandeId>).
    await enregistrerTransaction(prisma, {
      reference: `TRX-${commande.id}`,
      type: 'paiement_commande',
      commandeId: commande.id,
      boutiqueId: commande.boutiqueId,
      moyen,
      montant: commande.total,
      statut: tentative.statut,
      simulation: tentative.simulation,
      evenement: `Paiement ${tentative.statut === 'SIMULATION_PAYE' ? 'confirmé (SIMULATION)' : 'initié'} — ${moyen} — ${tentative.message}`,
    });
    res.status(201).json({
      ...paiement,
      libelle: libelleStatutPaiement(paiement.statut, paiement.simulation),
      message: tentative.message,
    });
  } catch (e) {
    gererErreur(res, e);
  }
});

app.get('/api/paiements/:id', exigerRole('BOUTIQUIER', 'ADMIN', 'LIVREUR'), async (req, res) => {
  const paiement = await prisma.paiement.findUnique({
    where: { id: String(req.params.id) },
    include: { commande: { include: { livraison: { include: { tournee: true } } } } },
  });
  if (!paiement) {
    res.status(404).json({ erreur: 'Paiement introuvable.' });
    return;
  }
  if (req.role === 'BOUTIQUIER' && req.boutiqueId && paiement.commande.boutiqueId !== req.boutiqueId) {
    res.status(403).json({ erreur: 'Ce paiement appartient à une autre boutique.' });
    return;
  }
  // v0.9.0 (D37) : le livreur ne lit que les paiements de ses tournées.
  if (req.role === 'LIVREUR' && paiement.commande.livraison?.tournee?.livreur !== req.nom) {
    res.status(403).json({ erreur: 'Ce paiement ne fait pas partie de vos tournées.' });
    return;
  }
  res.json({
    ...paiement,
    libelle: libelleStatutPaiement(paiement.statut, paiement.simulation),
    montantAEncaisser: montantAEncaisser(paiement.montant, paiement),
  });
});

// Webhook opérateur : NON branché en phase 2 (aucune clé, aucune URL
// réelle). Répond 501 tant que l'intégration n'est pas configurée —
// voir docs/PAIEMENTS.md pour le point d'intégration.
app.post('/api/paiements/webhook', async (_req, res) => {
  res.status(501).json({
    erreur: 'Webhook opérateur non configuré — intégration réelle à brancher (voir docs/PAIEMENTS.md).',
    simulation: true,
  });
});

// --- Promotions (v0.9.0) -----------------------------------------------------
app.get('/api/promotions', exigerRole('BOUTIQUIER', 'ADMIN', 'LIVREUR', 'ANIMATEUR'), async (_req, res) => {
  const promotions = await prisma.promotion.findMany({ include: { produit: true }, orderBy: { creeLe: 'desc' } });
  res.json(
    promotions.map((p) => ({
      id: p.id,
      produitId: p.produitId,
      produitNom: p.produit.nom,
      type: p.type,
      valeur: p.valeur,
      debut: p.debut.toISOString().slice(0, 10),
      fin: p.fin.toISOString().slice(0, 10),
      actif: p.actif,
      creeLe: p.creeLe,
      creePar: p.creePar,
    })),
  );
});

app.post('/api/promotions', exigerRole('ADMIN'), async (req, res) => {
  try {
    const { produitId, type, valeur, debut, fin } = req.body as {
      produitId?: unknown;
      type?: unknown;
      valeur?: unknown;
      debut?: unknown;
      fin?: unknown;
    };
    const produit = await prisma.produit.findUnique({ where: { id: String(produitId ?? '') } });
    if (!produit) {
      res.status(404).json({ erreur: 'Produit introuvable.' });
      return;
    }
    // Prix de vente en vigueur (pour borner une remise fixe).
    const prixVente = await prixVentePublieServeur(prisma, produit.id);
    if (type === 'MONTANT_FIXE' && prixVente <= 0) {
      res.status(409).json({ erreur: 'Aucun prix publié pour ce produit — la remise fixe ne peut pas être bornée.' });
      return;
    }
    const resultat = await creerPromotionServeur(
      prisma,
      {
        produitId: produit.id,
        type: type as TypePromotionServeur,
        valeur: Number(valeur),
        debut: String(debut),
        fin: String(fin),
        creePar: req.nom ?? 'Admin central',
      },
      prixVente,
    );
    if ('erreur' in resultat) {
      res.status(400).json({ erreur: resultat.erreur });
      return;
    }
    const creee = resultat.promotion;
    res.status(201).json({
      ...creee,
      debut: creee.debut.toISOString().slice(0, 10),
      fin: creee.fin.toISOString().slice(0, 10),
    });
  } catch (e) {
    gererErreur(res, e);
  }
});

app.patch('/api/promotions/:id', exigerRole('ADMIN'), async (req, res) => {
  const { actif } = req.body as { actif?: unknown };
  if (typeof actif !== 'boolean') {
    res.status(400).json({ erreur: 'Champ actif (vrai ou faux) requis.' });
    return;
  }
  const existante = await prisma.promotion.findUnique({ where: { id: String(req.params.id) } });
  if (!existante) {
    res.status(404).json({ erreur: 'Promotion introuvable.' });
    return;
  }
  const maj = await prisma.promotion.update({ where: { id: existante.id }, data: { actif } });
  res.json({
    ...maj,
    debut: maj.debut.toISOString().slice(0, 10),
    fin: maj.fin.toISOString().slice(0, 10),
  });
});

// --- Moyens de paiement enregistrés (v0.9.0) ----------------------------------
// Seul l'affichage masqué est accepté et renvoyé : aucun numéro complet,
// aucun PIN, aucun CVV ne passe ici (voir lib/moyens.ts).
app.get('/api/moyens-enregistres', exigerRole('BOUTIQUIER', 'ADMIN'), async (req, res) => {
  const ou: Record<string, unknown> = { actif: true };
  if (req.role === 'BOUTIQUIER' && req.boutiqueId) ou.boutiqueId = req.boutiqueId;
  const moyens = await prisma.moyenEnregistre.findMany({
    where: ou,
    include: { boutique: true },
    orderBy: { creeLe: 'desc' },
  });
  res.json(
    moyens.map((m) => ({
      id: m.id,
      boutiqueId: m.boutiqueId,
      boutiqueNom: m.boutique.nom,
      type: m.type,
      labelMasque: m.labelMasque,
      derniersChiffres: m.derniersChiffres,
      reseau: m.reseau,
      titulaire: m.titulaire,
      actif: m.actif,
      creeLe: m.creeLe,
    })),
  );
});

app.post('/api/moyens-enregistres', exigerRole('BOUTIQUIER'), async (req, res) => {
  try {
    const boutiqueId = req.boutiqueId;
    if (!boutiqueId) {
      res.status(403).json({ erreur: 'Ce compte boutiquier n’est rattaché à aucune boutique.' });
      return;
    }
    const { moyen, erreur, statutHttp } = validerChargeMoyen(req.body as Record<string, unknown>);
    if (erreur) {
      res.status(statutHttp ?? 400).json({ erreur });
      return;
    }
    const cree = await prisma.moyenEnregistre.create({
      data: {
        boutiqueId,
        type: moyen.type,
        labelMasque: moyen.labelMasque,
        derniersChiffres: moyen.derniersChiffres,
        reseau: moyen.reseau ?? null,
        titulaire: moyen.titulaire ?? null,
      },
    });
    res.status(201).json(cree);
  } catch (e) {
    gererErreur(res, e);
  }
});

app.delete('/api/moyens-enregistres/:id', exigerRole('BOUTIQUIER', 'ADMIN'), async (req, res) => {
  const existant = await prisma.moyenEnregistre.findUnique({ where: { id: String(req.params.id) } });
  if (!existant) {
    res.status(404).json({ erreur: 'Moyen de paiement introuvable.' });
    return;
  }
  if (req.role === 'BOUTIQUIER' && req.boutiqueId && existant.boutiqueId !== req.boutiqueId) {
    res.status(403).json({ erreur: 'Ce moyen de paiement appartient à une autre boutique.' });
    return;
  }
  await prisma.moyenEnregistre.update({ where: { id: existant.id }, data: { actif: false } });
  res.json({ ok: true, id: existant.id });
});

// --- Moyen de paiement par défaut du boutiquier (v0.9.1, D41) --------------
// Choisi à la création du compte, affiché sur les informations du
// boutiquier, modifiable par lui ou par l'admin (directement ou sur sa
// demande). Seul le masqué est accepté et stocké — une donnée bancaire
// brute est refusée (422), voir lib/moyens.ts et lib/moyen-defaut.ts.
app.post('/api/boutiques', exigerRole('ADMIN'), async (req, res) => {
  try {
    const corps = req.body as Record<string, unknown>;
    const moyenDefaut = (corps.moyenDefaut ?? {}) as Record<string, unknown>;
    const cree = await creerBoutiqueAvecDefaut(prisma, {
      nom: String(corps.nom ?? ''),
      gerant: String(corps.gerant ?? ''),
      telephone: String(corps.telephone ?? ''),
      quartier: String(corps.quartier ?? ''),
      adresse: String(corps.adresse ?? ''),
      rccm: typeof corps.rccm === 'string' ? corps.rccm : undefined,
      capacite: typeof corps.capacite === 'string' ? corps.capacite : undefined,
      moyenDefaut,
    });
    res.status(201).json(cree);
  } catch (e) {
    gererErreur(res, e);
  }
});

app.get('/api/boutiques/:id/moyen-defaut', exigerRole('ADMIN', 'BOUTIQUIER'), async (req, res) => {
  try {
    const boutiqueId = String(req.params.id);
    if (req.role === 'BOUTIQUIER' && req.boutiqueId !== boutiqueId) {
      res.status(403).json({ erreur: 'Vous ne pouvez voir que le moyen de paiement de votre propre boutique.' });
      return;
    }
    const boutique = await prisma.boutique.findUnique({ where: { id: boutiqueId } });
    if (!boutique) {
      res.status(404).json({ erreur: 'Boutique introuvable.' });
      return;
    }
    res.json({ boutiqueId, moyenDefaut: serialiserMoyenDefaut(boutique) });
  } catch (e) {
    gererErreur(res, e);
  }
});

app.patch('/api/boutiques/:id/moyen-defaut', exigerRole('ADMIN', 'BOUTIQUIER'), async (req, res) => {
  try {
    const boutiqueId = String(req.params.id);
    if (req.role === 'BOUTIQUIER' && req.boutiqueId !== boutiqueId) {
      res.status(403).json({ erreur: 'Vous ne pouvez changer que le moyen de paiement de votre propre boutique.' });
      return;
    }
    const miseAJour = await definirMoyenDefautBoutique(prisma, boutiqueId, req.body as Record<string, unknown>);
    res.json({ boutiqueId, moyenDefaut: serialiserMoyenDefaut(miseAJour) });
  } catch (e) {
    gererErreur(res, e);
  }
});

app.post('/api/demandes-changement-moyen', exigerRole('BOUTIQUIER'), async (req, res) => {
  try {
    const boutiqueId = req.boutiqueId;
    if (!boutiqueId) {
      res.status(403).json({ erreur: 'Ce compte boutiquier n’est rattaché à aucune boutique.' });
      return;
    }
    const demande = await creerDemandeChangement(prisma, boutiqueId, req.body as Record<string, unknown>);
    res.status(201).json(serialiserDemande(demande));
  } catch (e) {
    gererErreur(res, e);
  }
});

app.get('/api/demandes-changement-moyen', exigerRole('ADMIN', 'BOUTIQUIER'), async (req, res) => {
  try {
    const ou: Record<string, unknown> = {};
    if (req.role === 'BOUTIQUIER') {
      if (!req.boutiqueId) {
        res.status(403).json({ erreur: 'Ce compte boutiquier n’est rattaché à aucune boutique.' });
        return;
      }
      ou.boutiqueId = req.boutiqueId;
    }
    const demandes = await prisma.demandeChangementMoyen.findMany({
      where: ou,
      include: { boutique: true },
      orderBy: { creeLe: 'desc' },
    });
    res.json(demandes.map((d) => serialiserDemande(d, d.boutique.nom)));
  } catch (e) {
    gererErreur(res, e);
  }
});

app.patch('/api/demandes-changement-moyen/:id', exigerRole('ADMIN'), async (req, res) => {
  try {
    const corps = req.body as Record<string, unknown>;
    const traitee = await traiterDemandeChangement(
      prisma,
      String(req.params.id),
      String(corps.decision ?? ''),
      typeof corps.motifRefus === 'string' ? corps.motifRefus : undefined,
      req.nom ?? undefined,
    );
    res.json(serialiserDemande(traitee));
  } catch (e) {
    gererErreur(res, e);
  }
});

// --- Registre des transactions (v0.9.0, admin seul) ---------------------------
app.get('/api/transactions', exigerRole('ADMIN'), async (req, res) => {
  const ou: Record<string, unknown> = {};
  if (typeof req.query.boutiqueId === 'string' && req.query.boutiqueId) ou.boutiqueId = req.query.boutiqueId;
  if (typeof req.query.statut === 'string' && req.query.statut) ou.statut = req.query.statut;
  const lignes = await prisma.transaction.findMany({
    where: ou,
    include: { boutique: true },
    orderBy: { creeLe: 'desc' },
    take: 200,
  });
  res.json(lignes.map(serialiserTransaction));
});

app.get('/api/transactions/:reference', exigerRole('ADMIN'), async (req, res) => {
  const ligne = await prisma.transaction.findUnique({
    where: { reference: String(req.params.reference) },
    include: { boutique: true },
  });
  if (!ligne) {
    res.status(404).json({ erreur: 'Transaction introuvable.' });
    return;
  }
  res.json(serialiserTransaction(ligne));
});


// --- Opérations 0.9.8 (EXEMPLE / SIMULÉ, état mémoire de démonstration) -----
app.get('/api/operations098/reconciliation', exigerRole('ADMIN'), (_req, res) => {
  res.json(reconciliation098());
});
app.post('/api/retours', exigerRole('BOUTIQUIER'), (req, res) => {
  // boutiqueId = session uniquement (jamais le corps) ; un boutiquier sans
  // boutique est déjà refusé par le garde-fou global ci-dessus.
  const r = validerRetour((req.body ?? {}) as Record<string, unknown>, req.boutiqueId);
  if (r.erreur || !r.retour) { res.status(contientSecretPaiement(req.body) ? 422 : 400).json({ erreur: r.erreur }); return; }
  const retour = { ...r.retour, id: `R-${retours098.length + 1}`, statut: 'demandee' as const, simulation: true as const };
  retours098.unshift(retour);
  res.status(201).json(retour);
});
app.get('/api/retours', exigerRole('ADMIN', 'BOUTIQUIER'), (req, res) => {
  res.json(req.role === 'ADMIN' ? retours098 : retours098.filter((r) => r.boutiqueId === req.boutiqueId));
});
app.patch('/api/retours/:id/decision', exigerRole('ADMIN'), (req, res) => {
  if (contientSecretPaiement(req.body)) { res.status(422).json({ erreur: 'Numéro de carte, PIN ou CVV refusé : masqué uniquement.' }); return; }
  const i = retours098.findIndex((r) => r.id === String(req.params.id));
  if (i < 0) { res.status(404).json({ erreur: 'Demande de retour introuvable.' }); return; }
  const r = deciderRetourServeur(retours098[i], (req.body ?? {}) as Record<string, unknown>);
  if (r.erreur || !r.retour) { res.status(400).json({ erreur: r.erreur }); return; }
  retours098[i] = r.retour;
  res.json(r.retour);
});
app.post('/api/remises-especes', exigerRole('LIVREUR'), (req, res) => {
  if (contientSecretPaiement(req.body)) { res.status(422).json({ erreur: 'Numéro de carte, PIN ou CVV refusé : masqué uniquement.' }); return; }
  const montant = req.body?.montant; const ecart = req.body?.ecart ?? 0;
  if (!montant098Valide(montant, 0) || !montant098Valide(ecart, 0)) {
    res.status(400).json({ erreur: 'Montant et écart en FCFA entiers, finis et plafonnés, requis.' }); return;
  }
  // Livreur = identité de session, jamais le corps de la requête.
  const remise = { id: `TRX-RMB-2026-1219-${String(remises098.length + 1).padStart(2, '0')}`,
    livreur: req.nom ?? 'Livreur (EXEMPLE)', montant: montant as number, ecart: ecart as number,
    statut: 'en_attente_admin' as const, simulation: true as const };
  remises098.unshift(remise);
  res.status(201).json(remise);
});
app.get('/api/remises-especes', exigerRole('ADMIN', 'LIVREUR'), (req, res) => {
  res.json(req.role === 'ADMIN' ? remises098 : remises098.filter((r) => r.livreur === req.nom));
});
app.patch('/api/remises-especes/:id/confirmer', exigerRole('ADMIN'), (req, res) => {
  const remise = remises098.find((r) => r.id === String(req.params.id));
  if (!remise) { res.status(404).json({ erreur: 'Remise introuvable.' }); return; }
  remise.statut = 'confirmee';
  res.json(remise);
});
app.post('/api/propositions-produit', exigerRole('BOUTIQUIER'), (req, res) => {
  if (contientSecretPaiement(req.body)) { res.status(422).json({ erreur: 'Numéro de carte, PIN ou CVV refusé : masqué uniquement.' }); return; }
  const image = validerImageProduit(req.body?.photo);
  if (image.erreur) { res.status(422).json({ erreur: image.erreur }); return; }
  const nom = String(req.body?.nom ?? '').trim(); const prix = req.body?.prix;
  if (nom.length < 3 || !montant098Valide(prix, 1000)) {
    res.status(400).json({ erreur: 'Nom (3 lettres minimum) et prix proposé (1 000 FCFA minimum, plafonné) requis.' }); return;
  }
  // Photo réellement conservée (bornée), boutiqueId de session uniquement.
  const proposition = { id: `PROP-${propositions098.length + 1}`, boutiqueId: req.boutiqueId as string,
    nom: nom.slice(0, 120), type: String(req.body?.type ?? 'Autre').slice(0, 60), prix: prix as number,
    photoReference: image.valeur ?? null, statut: 'en_attente_validation' as const };
  propositions098.unshift(proposition);
  res.status(201).json(proposition);
});
app.get('/api/propositions-produit', exigerRole('ADMIN', 'BOUTIQUIER'), (req, res) => {
  res.json(req.role === 'ADMIN' ? propositions098 : propositions098.filter((x) => x.boutiqueId === req.boutiqueId));
});
app.patch('/api/propositions-produit/:id/decision', exigerRole('ADMIN'), (req, res) => {
  if (contientSecretPaiement(req.body)) { res.status(422).json({ erreur: 'Numéro de carte, PIN ou CVV refusé : masqué uniquement.' }); return; }
  const proposition = propositions098.find((x) => x.id === String(req.params.id));
  if (!proposition) { res.status(404).json({ erreur: 'Proposition introuvable.' }); return; }
  if (proposition.statut !== 'en_attente_validation') { res.status(409).json({ erreur: 'Cette proposition a déjà été traitée.' }); return; }
  if (req.body?.decision === 'refuser') {
    const motifRefus = String(req.body?.motifRefus ?? '').trim();
    if (!motifRefus) { res.status(400).json({ erreur: 'Motif du refus obligatoire, visible par le boutiquier.' }); return; }
    proposition.statut = 'refusee'; proposition.motifRefus = motifRefus;
  } else if (req.body?.decision === 'approuver') {
    proposition.statut = 'approuvee';
  } else { res.status(400).json({ erreur: 'Décision invalide : approuver ou refuser.' }); return; }
  res.json(proposition);
});
app.post('/api/demandes-produit', exigerRole('BOUTIQUIER'), (req, res) => {
  if (contientSecretPaiement(req.body)) { res.status(422).json({ erreur: 'Numéro de carte, PIN ou CVV refusé : masqué uniquement.' }); return; }
  const image = validerImageProduit(req.body?.photo);
  if (image.erreur) { res.status(422).json({ erreur: image.erreur }); return; }
  // Photo réellement conservée (bornée), boutiqueId de session uniquement.
  const demande = { id: `DEM-${demandesProduit098.length + 1}`, boutiqueId: req.boutiqueId as string,
    nom: String(req.body?.nom ?? 'Produit photographié').slice(0, 120),
    precision: String(req.body?.precision ?? '').slice(0, 300), statut: 'en_attente' as const,
    photo: image.valeur ?? null };
  demandesProduit098.unshift(demande);
  res.status(201).json(demande);
});
app.get('/api/demandes-produit', exigerRole('ADMIN', 'BOUTIQUIER'), (req, res) => {
  res.json(req.role === 'ADMIN' ? demandesProduit098 : demandesProduit098.filter((x) => x.boutiqueId === req.boutiqueId));
});

// --- Boutiques (admin + animateur de quartier) -------------------------------
app.get('/api/boutiques', exigerRole('ADMIN', 'ANIMATEUR'), async (req, res) => {
  const ou: Record<string, unknown> = {};
  if (req.role === 'ANIMATEUR') {
    // v0.9.0 (D37) : sans quartier, l'animateur ne voit aucune boutique.
    if (!req.quartier) {
      res.json([]);
      return;
    }
    ou.quartier = req.quartier;
  }
  const boutiques = await prisma.boutique.findMany({
    where: ou,
    include: { _count: { select: { commandes: true, visites: true } } },
    orderBy: { id: 'asc' },
  });
  res.json(boutiques);
});

// --- Tournées (livreur + admin) ----------------------------------------------
// Chaque livraison porte `montantAEncaisser` : 0 si la commande est déjà
// payée (mobile money), sinon le total. Le livreur ne voit jamais les
// prix d'achat ni les marges.
app.get('/api/tournees', exigerRole('LIVREUR', 'ADMIN'), async (req, res) => {
  // v0.9.0 (D37) : le livreur ne voit que ses propres tournées — avant,
  // il recevait toutes les tournées du réseau (boutiques, montants).
  const tournees = await prisma.tournee.findMany({
    where: req.role === 'LIVREUR' ? { livreur: req.nom ?? '\0' } : {},
    include: {
      livraisons: {
        include: {
          commande: { include: { boutique: true, lignes: true, paiementDetail: true } },
        },
      },
    },
    orderBy: { jour: 'desc' },
  });
  res.json(
    tournees.map((t) => ({
      ...t,
      livraisons: t.livraisons.map((l) => ({
        ...l,
        commande: l.commande ? avecPaiement(l.commande) : null,
        montantAEncaisser: l.commande ? montantAEncaisser(l.commande.total, l.commande.paiementDetail) : 0,
      })),
    })),
  );
});

// --- Cahier de crédit : boutiquier propriétaire seul --------------------------
app.get('/api/credits', exigerRole('BOUTIQUIER'), async (req, res) => {
  if (!req.boutiqueId) {
    res.status(400).json({ erreur: 'Boutique manquante — connectez-vous avec votre compte boutiquier.' });
    return;
  }
  const comptes = await prisma.compteClient.findMany({
    where: { boutiqueId: req.boutiqueId },
    include: { transactions: { orderBy: { creeLe: 'desc' } } },
  });
  res.json(
    comptes.map((c) => ({
      id: c.id,
      client: c.client,
      telephone: c.telephone,
      dette: c.transactions.reduce((s, t) => s + t.montant, 0),
      transactions: c.transactions,
    })),
  );
});

// --- Visites animateur --------------------------------------------------------
app.get('/api/visites', exigerRole('ANIMATEUR', 'ADMIN'), async (req, res) => {
  const ou: Record<string, unknown> = {};
  if (req.role === 'ANIMATEUR') {
    if (!req.quartier) {
      res.json([]);
      return;
    }
    const boutiques = await prisma.boutique.findMany({ where: { quartier: req.quartier }, select: { id: true } });
    ou.boutiqueId = { in: boutiques.map((b) => b.id) };
  }
  const visites = await prisma.visiteAnimateur.findMany({
    where: ou,
    include: { boutique: true },
    orderBy: { creeLe: 'desc' },
  });
  res.json(visites);
});

app.post('/api/visites/:id/faite', exigerRole('ANIMATEUR'), async (req, res) => {
  const visite = await prisma.visiteAnimateur.findUnique({
    where: { id: String(req.params.id) },
    include: { boutique: true },
  });
  if (!visite) {
    res.status(404).json({ erreur: 'Visite introuvable.' });
    return;
  }
  // v0.9.0 (D37) : un animateur ne marque faites que les visites de son quartier.
  if (!req.quartier || visite.boutique.quartier !== req.quartier) {
    res.status(403).json({ erreur: 'Cette visite n’est pas dans votre quartier.' });
    return;
  }
  const maj = await prisma.visiteAnimateur.update({
    where: { id: visite.id },
    data: { statut: 'FAITE', faiteLe: new Date() },
  });
  res.json(maj);
});

// --- Diagnostics animateur (N04/B02) ------------------------------------------
app.get('/api/diagnostics', exigerRole('ANIMATEUR', 'ADMIN'), async (req, res) => {
  const ou: Record<string, unknown> = {};
  if (req.role === 'ANIMATEUR') {
    // v0.9.0 (D37) : sans quartier, aucun diagnostic ; et le paramètre
    // boutiqueId ne lève plus le filtre quartier (il le contournait).
    if (!req.quartier) {
      res.json([]);
      return;
    }
    const boutiques = await prisma.boutique.findMany({ where: { quartier: req.quartier }, select: { id: true } });
    const idsQuartier = new Set(boutiques.map((b) => b.id));
    if (typeof req.query.boutiqueId === 'string') {
      if (!idsQuartier.has(req.query.boutiqueId)) {
        res.status(403).json({ erreur: 'Cette boutique n’est pas dans votre quartier.' });
        return;
      }
      ou.boutiqueId = req.query.boutiqueId;
    } else {
      ou.boutiqueId = { in: [...idsQuartier] };
    }
  } else if (typeof req.query.boutiqueId === 'string') {
    ou.boutiqueId = req.query.boutiqueId;
  }
  const diagnostics = await prisma.diagnostic.findMany({
    where: ou,
    include: { boutique: true },
    orderBy: { creeLe: 'desc' },
    take: 200,
  });
  res.json(
    diagnostics.map((d) => ({
      id: d.id,
      boutiqueId: d.boutiqueId,
      boutiqueNom: d.boutique.nom,
      quartier: d.boutique.quartier,
      animateur: d.animateur,
      produitsManquants: JSON.parse(d.produitsManquants) as unknown,
      note: d.note,
      creeLe: d.creeLe,
    })),
  );
});

app.post('/api/diagnostics', exigerRole('ANIMATEUR', 'ADMIN'), async (req, res) => {
  try {
    const { boutiqueId, produitsManquants, note } = req.body as {
      boutiqueId: string;
      produitsManquants: { produitId: string; motif?: string }[];
      note?: string;
    };
    if (!boutiqueId || !Array.isArray(produitsManquants) || produitsManquants.length === 0) {
      res.status(400).json({ erreur: 'Boutique et au moins un produit manquant requis.' });
      return;
    }
    const boutique = await prisma.boutique.findUnique({ where: { id: boutiqueId } });
    if (!boutique) {
      res.status(404).json({ erreur: 'Boutique introuvable.' });
      return;
    }
    // v0.9.0 (D37) : l'animateur sans quartier ne diagnostique rien.
    if (req.role === 'ANIMATEUR' && (!req.quartier || boutique.quartier !== req.quartier)) {
      res.status(403).json({ erreur: 'Cette boutique n’est pas dans votre quartier.' });
      return;
    }
    for (const p of produitsManquants as Record<string, unknown>[]) {
      if (!p || typeof p !== 'object' || typeof p.produitId !== 'string' || p.produitId === '') {
        res.status(400).json({ erreur: 'Chaque produit manquant doit porter un produitId.' });
        return;
      }
      if (p.motif !== undefined && (typeof p.motif !== 'string' || p.motif.length > 500)) {
        res.status(400).json({ erreur: 'Motif trop long (500 caractères au plus).' });
        return;
      }
    }
    if (note !== undefined && (typeof note !== 'string' || note.length > 500)) {
      res.status(400).json({ erreur: 'Note trop longue (500 caractères au plus).' });
      return;
    }
    const d = await prisma.diagnostic.create({
      data: {
        boutiqueId,
        animateur: req.nom ?? 'Animateur',
        produitsManquants: JSON.stringify(produitsManquants),
        note: note ?? null,
      },
    });
    res.status(201).json(d);
  } catch (e) {
    gererErreur(res, e);
  }
});

// --- Signalements livreur ------------------------------------------------------
app.get('/api/signalements', exigerRole('LIVREUR', 'ADMIN'), async (req, res) => {
  const ou: Record<string, unknown> = {};
  if (req.role === 'LIVREUR' && req.nom) ou.livreur = req.nom;
  const signalements = await prisma.signalement.findMany({
    where: ou,
    orderBy: { creeLe: 'desc' },
    take: 200,
  });
  res.json(signalements);
});

app.post('/api/signalements', exigerRole('LIVREUR'), async (req, res) => {
  try {
    const { commandeId, type, message } = req.body as { commandeId?: string; type: string; message: string };
    if (!type || !message) {
      res.status(400).json({ erreur: 'Type et message requis.' });
      return;
    }
    // v0.9.0 (D37) : le motif vient de la liste fermée de l'écran
    // livreur (MOTIFS_SIGNALEMENT) ; le message est plafonné ; la
    // commande visée, si elle est donnée, doit exister. Les codes
    // historiques (CLIENT_ABSENT…) sont normalisés vers le libellé.
    const motif = normaliserMotifSignalement(type);
    if (!motif) {
      res.status(400).json({ erreur: `Type de signalement invalide : ${type}.` });
      return;
    }
    if (message.length > 500) {
      res.status(400).json({ erreur: 'Message trop long (500 caractères au plus).' });
      return;
    }
    if (commandeId) {
      const commande = await prisma.commande.findUnique({ where: { id: commandeId } });
      if (!commande) {
        res.status(404).json({ erreur: 'Commande introuvable.' });
        return;
      }
    }
    const s = await prisma.signalement.create({
      data: {
        commandeId: commandeId ?? null,
        livreur: req.nom ?? 'Livreur',
        type: motif,
        message,
      },
    });
    res.status(201).json(s);
  } catch (e) {
    gererErreur(res, e);
  }
});

app.patch('/api/signalements/:id', exigerRole('ADMIN'), async (req, res) => {
  const { statut } = req.body as { statut: string };
  if (statut !== 'OUVERT' && statut !== 'TRAITE') {
    res.status(400).json({ erreur: 'Statut invalide (OUVERT ou TRAITE).' });
    return;
  }
  const s = await prisma.signalement.findUnique({ where: { id: String(req.params.id) } });
  if (!s) {
    res.status(404).json({ erreur: 'Signalement introuvable.' });
    return;
  }
  res.json(await prisma.signalement.update({ where: { id: s.id }, data: { statut: statut as 'OUVERT' | 'TRAITE' } }));
});

// --- Finances et marges (A11, admin seul, AGRÉGATS seulement) -----------------
// Ne renvoie JAMAIS de prix de vente au détail du boutiquier ni de cahier
// de crédit : ces données n'existent pas dans la base. La « marge » ici
// est la marge du réseau sur ses ventes aux boutiquiers
// (prix de vente gros − prix d'achat), agrégée par quartier.
app.get('/api/finances', exigerRole('ADMIN'), async (_req, res) => {
  const liste = await prisma.listePrix.findFirst({ orderBy: { valideDu: 'desc' } });
  const prixAchatParProduit = new Map<string, number>();
  if (liste) {
    const prix = await prisma.prix.findMany({ where: { listeId: liste.id } });
    for (const p of prix) prixAchatParProduit.set(p.produitId, p.prixAchat);
  }
  const commandes = await prisma.commande.findMany({
    include: { lignes: true },
    orderBy: { creeLe: 'desc' },
  });
  let chiffreAffaires = 0;
  let margeTotale = 0;
  const parQuartier = new Map<string, { chiffreAffaires: number; marge: number; commandes: number }>();
  for (const c of commandes) {
    chiffreAffaires += c.total;
    let margeCommande = 0;
    for (const l of c.lignes) {
      const achat = prixAchatParProduit.get(l.produitId);
      if (achat !== undefined) margeCommande += (l.prix - achat) * l.quantite;
    }
    margeTotale += margeCommande;
    const q = parQuartier.get(c.quartier) ?? { chiffreAffaires: 0, marge: 0, commandes: 0 };
    q.chiffreAffaires += c.total;
    q.marge += margeCommande;
    q.commandes += 1;
    parQuartier.set(c.quartier, q);
  }
  res.json({
    chiffreAffaires,
    margeTotale,
    nombreCommandes: commandes.length,
    listePrixId: liste?.id ?? null,
    parQuartier: [...parQuartier.entries()].map(([quartier, v]) => ({ quartier, ...v })),
    avertissement:
      'Agrégats du réseau uniquement. Aucun prix de vente au détail du boutiquier ni cahier de crédit n’est exposé ici.',
  });
});

// --- Notifications (B16/A13) ---------------------------------------------------
app.get('/api/notifications', exigerRole('BOUTIQUIER', 'ADMIN', 'LIVREUR', 'ANIMATEUR'), async (req, res) => {
  const notifications = await prisma.notification.findMany({
    orderBy: { creeLe: 'desc' },
    take: 100,
  });
  // Visibilité (v0.9.0, D37 ; v0.9.1, D42) : la notification s'adresse à
  // mon rôle (si elle en a un), à ma boutique (si elle en a une), à un
  // livreur nommément (si elle en a un — seul ce livreur la voit), ou à
  // tout le monde. Avant, une notification ciblée « ADMIN » + une boutique
  // se montrait aussi au boutiquier de cette boutique (le rôle était ignoré
  // dès que la boutique correspondait).
  const visibles = notifications.filter(
    (n) =>
      (!n.role || n.role === req.role) &&
      (!n.boutiqueId || n.boutiqueId === req.boutiqueId || req.role === 'ADMIN') &&
      (!n.livreurNom || n.livreurNom === req.nom || req.role === 'ADMIN'),
  );
  res.json(visibles);
});

app.post('/api/notifications', exigerRole('ADMIN'), async (req, res) => {
  try {
    const { role, boutiqueId, livreurNom, titre, message } = req.body as {
      role?: RoleHeader;
      boutiqueId?: string;
      livreurNom?: string;
      titre: string;
      message: string;
    };
    if (!titre || !message) {
      res.status(400).json({ erreur: 'Titre et message requis.' });
      return;
    }
    if (titre.length > 120 || message.length > 1000) {
      res.status(400).json({ erreur: 'Titre (120) ou message (1 000 caractères) trop long.' });
      return;
    }
    if (role && !(ROLES as string[]).includes(role)) {
      res.status(400).json({ erreur: `Rôle invalide : ${role}.` });
      return;
    }
    if (livreurNom !== undefined && (typeof livreurNom !== 'string' || livreurNom.trim() === '' || livreurNom.length > 100)) {
      res.status(400).json({ erreur: 'Nom de livreur destinataire invalide.' });
      return;
    }
    const n = await prisma.notification.create({
      data: { role: role ?? null, boutiqueId: boutiqueId ?? null, livreurNom: livreurNom?.trim() ?? null, titre, message },
    });
    res.status(201).json(n);
  } catch (e) {
    gererErreur(res, e);
  }
});

app.patch('/api/notifications/:id/lue', exigerRole('BOUTIQUIER', 'ADMIN', 'LIVREUR', 'ANIMATEUR'), async (req, res) => {
  const n = await prisma.notification.findUnique({ where: { id: String(req.params.id) } });
  if (!n) {
    res.status(404).json({ erreur: 'Notification introuvable.' });
    return;
  }
  // v0.9.0 (D37) : on ne marque lue que ses propres notifications.
  if (n.role && n.role !== req.role) {
    res.status(403).json({ erreur: 'Cette notification ne vous est pas adressée.' });
    return;
  }
  if (n.boutiqueId && req.boutiqueId && n.boutiqueId !== req.boutiqueId) {
    res.status(403).json({ erreur: 'Cette notification ne vous est pas adressée.' });
    return;
  }
  // v0.9.1 (D42) : une notification adressée à un livreur nommément ne
  // peut être marquée lue que par lui (l'admin garde la main).
  if (n.livreurNom && req.role !== 'ADMIN' && n.livreurNom !== req.nom) {
    res.status(403).json({ erreur: 'Cette notification ne vous est pas adressée.' });
    return;
  }
  res.json(await prisma.notification.update({ where: { id: n.id }, data: { lue: true } }));
});

// --- Synchronisation mobile <-> serveur (voir docs/SYNC.md) -------------------
// POST /api/sync : UNE action à la fois (FIFO côté mobile). Idempotence
// par `idempotenceKey` : un second envoi renvoie le résultat stocké.
app.post('/api/sync', exigerRole('BOUTIQUIER', 'ADMIN', 'LIVREUR', 'ANIMATEUR'), async (req, res) => {
  try {
    const action = req.body as ActionSyncRecue;
    if (!action || typeof action !== 'object' || !action.idempotenceKey || !action.type) {
      res.status(400).json({ erreur: 'Action invalide : idempotenceKey et type requis.' });
      return;
    }
    const resultat = await traiterAction(prisma, action, {
      role: req.role ?? '',
      boutiqueId: req.boutiqueId,
      quartier: req.quartier,
      nom: req.nom,
      telephone: req.telephone,
      email: req.email,
    });
    res.status(resultat.statut === 'ok' ? 200 : 422).json(resultat);
  } catch (e) {
    gererErreur(res, e);
  }
});

// État du serveur pour le mobile : horodatage de la dernière mise à jour
// (liste de prix publiée, dernière commande) — affiché après la synchro.
app.get('/api/sync/etat', exigerRole('BOUTIQUIER', 'ADMIN', 'LIVREUR', 'ANIMATEUR'), async (_req, res) => {
  const liste = await prisma.listePrix.findFirst({ orderBy: { valideDu: 'desc' } });
  const derniereCommande = await prisma.commande.findFirst({ orderBy: { creeLe: 'desc' } });
  const nombreCommandes = await prisma.commande.count();
  res.json({
    serveurHorodatage: new Date().toISOString(),
    listePrix: liste
      ? { id: liste.id, label: liste.label, valideDu: liste.valideDu, valideAu: liste.valideAu, publieLe: liste.publieLe }
      : null,
    derniereCommandeLe: derniereCommande?.creeLe ?? null,
    nombreCommandes,
    commandeMinimaleFcfa: COMMANDE_MINIMALE_FCFA,
  });
});

// Tirage des données à jour (pull) : prix publiés, commandes visibles
// pour le rôle, tournées, notifications non lues.
/** Réponse de GET /api/sync/pull (v0.4.0 : + `inventaire`). */
interface ReponsePull {
  serveurHorodatage: string;
  listePrix: { id: string; label: string; valideDu: Date; valideAu: Date; publieLe: Date } | null;
  prix: unknown[];
  commandes: unknown[];
  allocations: unknown[];
  tournees: unknown[];
  /** Inventaire par boutique visible : stock dérivé des mouvements
   * (Record produitId -> quantité) et ventes du jour (v0.4.0). */
  inventaire: { boutiqueId: string; stock: Record<string, number>; ventesJour: { produitId: string; quantite: number }[] }[];
  /** Promotions (v0.9.0) : le mobile applique celles qui sont actives
   *  et en période, sinon il utilise ses promotions locales. */
  promotions: unknown[];
  /** v0.9.0 (circuit livreur, D39) : messages des fils de livraison
   * visibles pour le rôle (admin : tout ; livreur : ses commandes ;
   * boutiquier : sa boutique seulement). */
  messages: unknown[];
}

app.get('/api/sync/pull', exigerRole('BOUTIQUIER', 'ADMIN', 'LIVREUR', 'ANIMATEUR'), async (req, res) => {
  const liste = await prisma.listePrix.findFirst({ orderBy: { valideDu: 'desc' } });
  const admin = req.role === 'ADMIN';
  let prix: unknown[] = [];
  if (liste) {
    const lignes = await prisma.prix.findMany({
      where: { listeId: liste.id },
      include: { produit: true },
      orderBy: { produit: { nom: 'asc' } },
    });
    prix = lignes.filter((p) => p.produit.actif && produitVisible(p.produit, req.role, req.boutiqueId)).map((p) => ({
      id: p.produit.id,
      nom: p.produit.nom,
      categorie: p.produit.categorie,
      formatLivraison: p.produit.formatLivraison,
      formatVente: p.produit.formatVente,
      image: p.produit.image,
      enStock: p.enStock,
      prixVente: p.prixVente,
      ...(admin ? { prixAchat: p.prixAchat } : {}),
      boutiques: boutiquesDuProduit(p.produit),
      ventesSemaine: p.produit.ventesSemaine,
    }));
  }
  const ouCommandes: Record<string, unknown> = {};
  if (req.role === 'BOUTIQUIER' && req.boutiqueId) ouCommandes.boutiqueId = req.boutiqueId;
  if (req.role === 'ANIMATEUR') {
    // v0.9.0 (D37) : sans quartier, aucune commande.
    if (!req.quartier) ouCommandes.boutiqueId = { in: [] };
    else ouCommandes.quartier = req.quartier;
  }
  if (req.role === 'LIVREUR') {
    // v0.9.0 (D37) : seulement les commandes de ses tournées.
    ouCommandes.livraison = { tournee: { livreur: req.nom ?? '\0' } };
  }
  const commandes = await prisma.commande.findMany({
    where: ouCommandes,
    include: { lignes: { include: { produit: true } }, boutique: true, paiementDetail: true },
    orderBy: { creeLe: 'desc' },
    take: 100,
  });
  const tournees =
    req.role === 'LIVREUR' || req.role === 'ADMIN'
      ? await prisma.tournee.findMany({
          // v0.9.0 (D37) : le livreur ne tire que ses propres tournées.
          where: req.role === 'LIVREUR' ? { livreur: req.nom ?? '\0' } : {},
          include: {
            livraisons: { include: { commande: { include: { boutique: true, lignes: true, paiementDetail: true } } } },
          },
          orderBy: { jour: 'desc' },
          take: 10,
        })
      : [];
  // Allocations (v0.3.0) : PREVUE ou EN_TOURNEE, filtrées par rôle —
  // ADMIN tout, LIVREUR tout (il les livre), BOUTIQUIER sa boutique,
  // ANIMATEUR les boutiques de son quartier.
  const allocationsBrutes = await prisma.allocation.findMany({
    where: { statut: { in: ['PREVUE', 'EN_TOURNEE'] } },
    include: { boutique: true },
    orderBy: { creeLe: 'desc' },
  });
  const allocationsVisibles = allocationsBrutes.filter((a) => {
    if (req.role === 'ADMIN' || req.role === 'LIVREUR') return true;
    if (req.role === 'BOUTIQUIER') return !!req.boutiqueId && a.boutiqueId === req.boutiqueId;
    if (req.role === 'ANIMATEUR') return !!req.quartier && a.boutique.quartier === req.quartier;
    return false;
  });
  const produits = await prisma.produit.findMany();
  const nomProduit = new Map(produits.map((p) => [p.id, p.nom]));
  const allocations = allocationsVisibles.map((a) => {
    let lignesBrutes: { produitId: string; quantite: number }[] = [];
    try {
      lignesBrutes = JSON.parse(a.lignes) as { produitId: string; quantite: number }[];
    } catch {
      lignesBrutes = [];
    }
    return {
      id: a.id,
      boutiqueId: a.boutiqueId,
      boutiqueNom: a.boutique.nom,
      quartier: a.boutique.quartier,
      lignes: lignesBrutes.map((l) => ({
        produitId: l.produitId,
        nom: nomProduit.get(l.produitId) ?? l.produitId,
        quantite: l.quantite,
      })),
      jour: a.jour,
      livreur: a.livreur,
      grossiste: a.grossiste,
      statut: a.statut,
    };
  });
  // Inventaire (v0.4.0) : stock dérivé des mouvements + ventes du jour,
  // filtré par rôle — ADMIN : toutes les boutiques ; LIVREUR : toutes
  // (il les livre) ; BOUTIQUIER : sa boutique seulement ; ANIMATEUR :
  // les boutiques de son quartier.
  const boutiquesInventaire = await prisma.boutique.findMany({ select: { id: true, quartier: true } });
  const boutiquesVisibles = boutiquesInventaire.filter((b) => {
    if (req.role === 'ADMIN' || req.role === 'LIVREUR') return true;
    if (req.role === 'BOUTIQUIER') return !!req.boutiqueId && b.id === req.boutiqueId;
    if (req.role === 'ANIMATEUR') return !!req.quartier && b.quartier === req.quartier;
    return false;
  });
  const inventaire: ReponsePull['inventaire'] = [];
  for (const b of boutiquesVisibles) {
    const mouvements = await prisma.mouvementStock.findMany({
      where: { boutiqueId: b.id },
      orderBy: [{ creeLe: 'asc' }, { id: 'asc' }],
    });
    const ventes = await prisma.venteJour.findMany({ where: { boutiqueId: b.id, jour: jourCourant() } });
    const ventesParProduit = new Map<string, number>();
    for (const v of ventes) {
      ventesParProduit.set(v.produitId, (ventesParProduit.get(v.produitId) ?? 0) + v.quantite);
    }
    inventaire.push({
      boutiqueId: b.id,
      stock: Object.fromEntries(calculerStocks(mouvements)),
      ventesJour: [...ventesParProduit.entries()].map(([produitId, quantite]) => ({ produitId, quantite })),
    });
  }
  const reponse: ReponsePull = {
    serveurHorodatage: new Date().toISOString(),
    listePrix: liste
      ? { id: liste.id, label: liste.label, valideDu: liste.valideDu, valideAu: liste.valideAu, publieLe: liste.publieLe }
      : null,
    prix,
    commandes: commandes.map((c) => avecPaiement(c)),
    allocations,
    tournees: tournees.map((t) => ({
      ...t,
      livraisons: t.livraisons.map((l) => ({
        ...l,
        commande: l.commande ? avecPaiement(l.commande) : null,
        montantAEncaisser: l.commande ? montantAEncaisser(l.commande.total, l.commande.paiementDetail) : 0,
      })),
    })),
    inventaire,
    // v0.9.0 : promotions actives (le mobile n'applique que celles en
    // période ; dates en AAAA-MM-JJ, comme côté mobile).
    promotions: (await prisma.promotion.findMany({ orderBy: { creeLe: 'desc' } })).map((p) => ({
      id: p.id,
      produitId: p.produitId,
      type: p.type,
      valeur: p.valeur,
      debut: p.debut.toISOString().slice(0, 10),
      fin: p.fin.toISOString().slice(0, 10),
      actif: p.actif,
      creeLe: p.creeLe.toISOString().slice(0, 10),
      creePar: p.creePar ?? 'Admin central',
    })),
    // v0.9.0 (circuit livreur, D39) : fils de discussion des livraisons,
    // filtrés par rôle — le boutiquier ne voit que les fils de sa boutique,
    // le livreur ceux de ses commandes assignées, l'admin tout.
    messages: await (async () => {
      const ouMessages: Record<string, unknown> = {};
      if (req.role === 'BOUTIQUIER') {
        if (!req.boutiqueId) return [];
        ouMessages.commande = { boutiqueId: req.boutiqueId };
      }
      if (req.role === 'LIVREUR' && req.nom) ouMessages.commande = { livreur: req.nom };
      return prisma.messageLivraison.findMany({
        where: ouMessages,
        orderBy: { creeLe: 'asc' },
        take: 200,
      });
    })(),
  };
  res.json(reponse);
});

app.use((_req, res) => {
  res.status(404).json({ erreur: 'Route introuvable.' });
});

if (process.env.NODE_ENV !== 'test') {
  app.listen(PORT, () => {
    console.log(`Koroboro Boutiki — serveur API sur http://localhost:${PORT}`);
    console.log('Santé : GET /api/health');
  });
}
