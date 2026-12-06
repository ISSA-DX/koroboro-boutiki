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
import { emettreSession, hashCode, verifierSession, codeDevAutorise } from './auth.js';
import { adaptateurPour, libelleStatutPaiement } from './lib/payments.js';
import {
  COMMANDE_MINIMALE_FCFA,
  avecPaiement,
  confirmerReception,
  creerCommande,
  erreurMetier,
  montantAEncaisser,
  type ErreurMetier,
} from './lib/commandes.js';
import { traiterAction, type ActionSyncRecue } from './lib/sync.js';
import { boutiquesDuProduit, creerProduit, modifierProduit, produitVisible, retirerProduit } from './lib/catalogue.js';
import { calculerInventaireBoutique } from './lib/inventaire.js';
import { calculerStocks, jourCourant } from './lib/stock.js';

const prisma = new PrismaClient();
export const app = express();
app.use(express.json());

const PORT = Number(process.env.PORT ?? 3001);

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
    version: '0.4.0',
    base: 'PostgreSQL',
    horodatage: new Date().toISOString(),
    auth: 'token Bearer (téléphone ou e-mail + code) ; en-têtes X-Koroboro-* en dev seulement',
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
  if (!user || user.codeHash !== hashCode(code)) {
    res.status(401).json({ erreur: 'Identifiant ou code incorrect.' });
    return;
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
  if (!user || user.codeHash !== hashCode(code)) {
    res.status(401).json({ erreur: 'Identifiant ou code incorrect.' });
    return;
  }
  if (user.role === 'BOUTIQUIER' && !user.boutiqueId) {
    res.status(403).json({ erreur: COMPTE_NON_RATTACHE });
    return;
  }
  res.json(ouvrirSession(user, 'Connexion réussie — utilisez le token Bearer pour les appels suivants.'));
});

// --- Catalogue et liste de prix ---------------------------------------------
app.get('/api/produits', async (req, res) => {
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

app.get('/api/prix', async (req, res) => {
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
    const du = new Date(valideDu);
    const au = new Date(valideAu);
    if (Number.isNaN(du.getTime()) || Number.isNaN(au.getTime()) || au <= du) {
      res.status(400).json({ erreur: 'Dates de validité invalides.' });
      return;
    }
    for (const p of prix) {
      if (!p.produitId || !Number.isInteger(p.prixVente) || p.prixVente <= 0 || !Number.isInteger(p.prixAchat) || p.prixAchat < 0) {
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
  if (req.role === 'ANIMATEUR' && req.quartier) {
    ou.quartier = req.quartier;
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
    include: { lignes: { include: { produit: true } }, boutique: true, livraison: true, paiementDetail: true },
  });
  if (!commande) {
    res.status(404).json({ erreur: 'Commande introuvable.' });
    return;
  }
  if (req.role === 'BOUTIQUIER' && req.boutiqueId !== commande.boutiqueId) {
    res.status(403).json({ erreur: 'Cette commande appartient à une autre boutique.' });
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
    const { commandeId, moyen } = req.body as { commandeId: string; moyen: 'ESPECES' | 'ORANGE_MONEY' | 'MOOV_MONEY' | 'WAVE' };
    if (!commandeId || !moyen || !['ESPECES', 'ORANGE_MONEY', 'MOOV_MONEY', 'WAVE'].includes(moyen)) {
      res.status(400).json({ erreur: 'Commande et moyen de paiement requis (ESPECES, ORANGE_MONEY, MOOV_MONEY, WAVE).' });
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
    include: { commande: true },
  });
  if (!paiement) {
    res.status(404).json({ erreur: 'Paiement introuvable.' });
    return;
  }
  if (req.role === 'BOUTIQUIER' && req.boutiqueId && paiement.commande.boutiqueId !== req.boutiqueId) {
    res.status(403).json({ erreur: 'Ce paiement appartient à une autre boutique.' });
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

// --- Boutiques (admin + animateur de quartier) -------------------------------
app.get('/api/boutiques', exigerRole('ADMIN', 'ANIMATEUR'), async (req, res) => {
  const ou: Record<string, unknown> = {};
  if (req.role === 'ANIMATEUR' && req.quartier) ou.quartier = req.quartier;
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
app.get('/api/tournees', exigerRole('LIVREUR', 'ADMIN'), async (_req, res) => {
  const tournees = await prisma.tournee.findMany({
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
  if (req.role === 'ANIMATEUR' && req.quartier) {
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
  const visite = await prisma.visiteAnimateur.findUnique({ where: { id: String(req.params.id) } });
  if (!visite) {
    res.status(404).json({ erreur: 'Visite introuvable.' });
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
  if (req.role === 'ANIMATEUR' && req.quartier) {
    const boutiques = await prisma.boutique.findMany({ where: { quartier: req.quartier }, select: { id: true } });
    ou.boutiqueId = { in: boutiques.map((b) => b.id) };
  }
  if (typeof req.query.boutiqueId === 'string') ou.boutiqueId = req.query.boutiqueId;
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
    if (req.role === 'ANIMATEUR' && req.quartier && boutique.quartier !== req.quartier) {
      res.status(403).json({ erreur: 'Cette boutique n’est pas dans votre quartier.' });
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
    const s = await prisma.signalement.create({
      data: {
        commandeId: commandeId ?? null,
        livreur: req.nom ?? 'Livreur',
        type,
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
  // Visibilité : la notification s'adresse à mon rôle, ou à ma boutique,
  // ou à tout le monde (ni rôle ni boutique).
  const visibles = notifications.filter(
    (n) =>
      (!n.role && !n.boutiqueId) ||
      (n.role === req.role) ||
      (n.boutiqueId && req.boutiqueId && n.boutiqueId === req.boutiqueId),
  );
  res.json(visibles);
});

app.post('/api/notifications', exigerRole('ADMIN'), async (req, res) => {
  try {
    const { role, boutiqueId, titre, message } = req.body as {
      role?: RoleHeader;
      boutiqueId?: string;
      titre: string;
      message: string;
    };
    if (!titre || !message) {
      res.status(400).json({ erreur: 'Titre et message requis.' });
      return;
    }
    if (role && !(ROLES as string[]).includes(role)) {
      res.status(400).json({ erreur: `Rôle invalide : ${role}.` });
      return;
    }
    const n = await prisma.notification.create({
      data: { role: role ?? null, boutiqueId: boutiqueId ?? null, titre, message },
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
  if (n.boutiqueId && req.boutiqueId && n.boutiqueId !== req.boutiqueId) {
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
  if (req.role === 'ANIMATEUR' && req.quartier) ouCommandes.quartier = req.quartier;
  const commandes = await prisma.commande.findMany({
    where: ouCommandes,
    include: { lignes: { include: { produit: true } }, boutique: true, paiementDetail: true },
    orderBy: { creeLe: 'desc' },
    take: 100,
  });
  const tournees =
    req.role === 'LIVREUR' || req.role === 'ADMIN'
      ? await prisma.tournee.findMany({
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
