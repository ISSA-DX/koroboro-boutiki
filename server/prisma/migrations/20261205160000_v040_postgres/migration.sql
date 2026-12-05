-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('BOUTIQUIER', 'ADMIN', 'LIVREUR', 'ANIMATEUR');

-- CreateEnum
CREATE TYPE "StatutBoutique" AS ENUM ('ACTIVE', 'EN_ATTENTE');

-- CreateEnum
CREATE TYPE "StatutCommande" AS ENUM ('CONFIRMEE', 'PREPAREE', 'EN_ROUTE', 'LIVREE');

-- CreateEnum
CREATE TYPE "MoyenPaiement" AS ENUM ('ESPECES', 'ORANGE_MONEY', 'MOOV_MONEY', 'WAVE');

-- CreateEnum
CREATE TYPE "StatutLivraison" AS ENUM ('A_LIVRER', 'LIVREE', 'PROBLEME');

-- CreateEnum
CREATE TYPE "TypeMouvementStock" AS ENUM ('RECEPTION', 'VENTE', 'PERIME', 'CASSE', 'ACHAT_AILLEURS', 'COMPTAGE');

-- CreateEnum
CREATE TYPE "StatutVisite" AS ENUM ('A_FAIRE', 'FAITE');

-- CreateEnum
CREATE TYPE "StatutPaiement" AS ENUM ('EN_ATTENTE', 'SIMULATION_PAYE', 'PAYE', 'ECHEC');

-- CreateEnum
CREATE TYPE "StatutSignalement" AS ENUM ('OUVERT', 'TRAITE');

-- CreateTable
CREATE TABLE "Paiement" (
    "id" TEXT NOT NULL,
    "commandeId" TEXT NOT NULL,
    "moyen" "MoyenPaiement" NOT NULL,
    "montant" INTEGER NOT NULL,
    "statut" "StatutPaiement" NOT NULL DEFAULT 'EN_ATTENTE',
    "simulation" BOOLEAN NOT NULL DEFAULT true,
    "reference" TEXT,
    "idempotenceKey" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "majLe" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Paiement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ActionSync" (
    "idempotenceKey" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "statut" TEXT NOT NULL,
    "resultat" TEXT NOT NULL,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ActionSync_pkey" PRIMARY KEY ("idempotenceKey")
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" TEXT NOT NULL,
    "role" "Role",
    "boutiqueId" TEXT,
    "titre" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "lue" BOOLEAN NOT NULL DEFAULT false,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Diagnostic" (
    "id" TEXT NOT NULL,
    "boutiqueId" TEXT NOT NULL,
    "animateur" TEXT NOT NULL,
    "produitsManquants" TEXT NOT NULL,
    "note" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Diagnostic_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Signalement" (
    "id" TEXT NOT NULL,
    "commandeId" TEXT,
    "livreur" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "statut" "StatutSignalement" NOT NULL DEFAULT 'OUVERT',
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Signalement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Allocation" (
    "id" TEXT NOT NULL,
    "boutiqueId" TEXT NOT NULL,
    "lignes" TEXT NOT NULL,
    "jour" TEXT NOT NULL,
    "livreur" TEXT NOT NULL,
    "grossiste" TEXT,
    "statut" TEXT NOT NULL DEFAULT 'PREVUE',
    "creePar" TEXT NOT NULL,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Allocation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "telephone" TEXT NOT NULL,
    "email" TEXT,
    "codeHash" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "nom" TEXT NOT NULL,
    "boutiqueId" TEXT,
    "quartier" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Boutique" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "gerant" TEXT NOT NULL,
    "telephone" TEXT NOT NULL,
    "quartier" TEXT NOT NULL,
    "rccm" TEXT,
    "statut" "StatutBoutique" NOT NULL DEFAULT 'EN_ATTENTE',
    "capacite" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Boutique_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Produit" (
    "id" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "categorie" TEXT NOT NULL,
    "formatLivraison" TEXT NOT NULL,
    "formatVente" TEXT NOT NULL,
    "image" TEXT,
    "actif" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Produit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ListePrix" (
    "id" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "valideDu" TIMESTAMP(3) NOT NULL,
    "valideAu" TIMESTAMP(3) NOT NULL,
    "publieLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "publiePar" TEXT NOT NULL,

    CONSTRAINT "ListePrix_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Prix" (
    "id" TEXT NOT NULL,
    "produitId" TEXT NOT NULL,
    "listeId" TEXT NOT NULL,
    "prixVente" INTEGER NOT NULL,
    "prixAchat" INTEGER NOT NULL,
    "enStock" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "Prix_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Commande" (
    "id" TEXT NOT NULL,
    "boutiqueId" TEXT NOT NULL,
    "quartier" TEXT NOT NULL,
    "total" INTEGER NOT NULL,
    "paiement" "MoyenPaiement" NOT NULL,
    "statut" "StatutCommande" NOT NULL DEFAULT 'CONFIRMEE',
    "grossiste" TEXT,
    "livreur" TEXT,
    "montantEncaisse" INTEGER,
    "motifEcart" TEXT,
    "idempotenceKey" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Commande_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LigneCommande" (
    "id" TEXT NOT NULL,
    "commandeId" TEXT NOT NULL,
    "produitId" TEXT NOT NULL,
    "quantite" INTEGER NOT NULL,
    "prix" INTEGER NOT NULL,

    CONSTRAINT "LigneCommande_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Livraison" (
    "id" TEXT NOT NULL,
    "commandeId" TEXT NOT NULL,
    "tourneeId" TEXT,
    "statut" "StatutLivraison" NOT NULL DEFAULT 'A_LIVRER',
    "montantEncaisse" INTEGER,
    "moyenEncaissement" "MoyenPaiement",
    "probleme" TEXT,
    "livreeLe" TIMESTAMP(3),

    CONSTRAINT "Livraison_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Tournee" (
    "id" TEXT NOT NULL,
    "jour" TIMESTAMP(3) NOT NULL,
    "quartier" TEXT NOT NULL,
    "livreur" TEXT NOT NULL,
    "grossiste" TEXT NOT NULL,

    CONSTRAINT "Tournee_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MouvementStock" (
    "id" TEXT NOT NULL,
    "boutiqueId" TEXT NOT NULL,
    "produitId" TEXT NOT NULL,
    "type" "TypeMouvementStock" NOT NULL,
    "quantite" INTEGER NOT NULL,
    "motif" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MouvementStock_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VenteJour" (
    "id" TEXT NOT NULL,
    "boutiqueId" TEXT NOT NULL,
    "produitId" TEXT NOT NULL,
    "quantite" INTEGER NOT NULL,
    "jour" TEXT NOT NULL,
    "idempotenceKey" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VenteJour_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Comptage" (
    "id" TEXT NOT NULL,
    "boutiqueId" TEXT NOT NULL,
    "lignes" TEXT NOT NULL,
    "jour" TEXT NOT NULL,
    "creePar" TEXT NOT NULL,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Comptage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CompteClient" (
    "id" TEXT NOT NULL,
    "boutiqueId" TEXT NOT NULL,
    "client" TEXT NOT NULL,
    "telephone" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CompteClient_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TransactionCredit" (
    "id" TEXT NOT NULL,
    "compteId" TEXT NOT NULL,
    "montant" INTEGER NOT NULL,
    "note" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TransactionCredit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VisiteAnimateur" (
    "id" TEXT NOT NULL,
    "boutiqueId" TEXT NOT NULL,
    "animateur" TEXT NOT NULL,
    "motif" TEXT NOT NULL,
    "statut" "StatutVisite" NOT NULL DEFAULT 'A_FAIRE',
    "compteRendu" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "faiteLe" TIMESTAMP(3),

    CONSTRAINT "VisiteAnimateur_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Paiement_commandeId_key" ON "Paiement"("commandeId");

-- CreateIndex
CREATE UNIQUE INDEX "Paiement_idempotenceKey_key" ON "Paiement"("idempotenceKey");

-- CreateIndex
CREATE UNIQUE INDEX "User_telephone_key" ON "User"("telephone");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Prix_produitId_listeId_key" ON "Prix"("produitId", "listeId");

-- CreateIndex
CREATE UNIQUE INDEX "Commande_idempotenceKey_key" ON "Commande"("idempotenceKey");

-- CreateIndex
CREATE UNIQUE INDEX "Livraison_commandeId_key" ON "Livraison"("commandeId");

-- CreateIndex
CREATE UNIQUE INDEX "VenteJour_idempotenceKey_key" ON "VenteJour"("idempotenceKey");

-- CreateIndex
CREATE UNIQUE INDEX "CompteClient_boutiqueId_client_key" ON "CompteClient"("boutiqueId", "client");

-- AddForeignKey
ALTER TABLE "Paiement" ADD CONSTRAINT "Paiement_commandeId_fkey" FOREIGN KEY ("commandeId") REFERENCES "Commande"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Diagnostic" ADD CONSTRAINT "Diagnostic_boutiqueId_fkey" FOREIGN KEY ("boutiqueId") REFERENCES "Boutique"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Allocation" ADD CONSTRAINT "Allocation_boutiqueId_fkey" FOREIGN KEY ("boutiqueId") REFERENCES "Boutique"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_boutiqueId_fkey" FOREIGN KEY ("boutiqueId") REFERENCES "Boutique"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Prix" ADD CONSTRAINT "Prix_produitId_fkey" FOREIGN KEY ("produitId") REFERENCES "Produit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Prix" ADD CONSTRAINT "Prix_listeId_fkey" FOREIGN KEY ("listeId") REFERENCES "ListePrix"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Commande" ADD CONSTRAINT "Commande_boutiqueId_fkey" FOREIGN KEY ("boutiqueId") REFERENCES "Boutique"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LigneCommande" ADD CONSTRAINT "LigneCommande_commandeId_fkey" FOREIGN KEY ("commandeId") REFERENCES "Commande"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LigneCommande" ADD CONSTRAINT "LigneCommande_produitId_fkey" FOREIGN KEY ("produitId") REFERENCES "Produit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Livraison" ADD CONSTRAINT "Livraison_commandeId_fkey" FOREIGN KEY ("commandeId") REFERENCES "Commande"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Livraison" ADD CONSTRAINT "Livraison_tourneeId_fkey" FOREIGN KEY ("tourneeId") REFERENCES "Tournee"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MouvementStock" ADD CONSTRAINT "MouvementStock_boutiqueId_fkey" FOREIGN KEY ("boutiqueId") REFERENCES "Boutique"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MouvementStock" ADD CONSTRAINT "MouvementStock_produitId_fkey" FOREIGN KEY ("produitId") REFERENCES "Produit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VenteJour" ADD CONSTRAINT "VenteJour_boutiqueId_fkey" FOREIGN KEY ("boutiqueId") REFERENCES "Boutique"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VenteJour" ADD CONSTRAINT "VenteJour_produitId_fkey" FOREIGN KEY ("produitId") REFERENCES "Produit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Comptage" ADD CONSTRAINT "Comptage_boutiqueId_fkey" FOREIGN KEY ("boutiqueId") REFERENCES "Boutique"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CompteClient" ADD CONSTRAINT "CompteClient_boutiqueId_fkey" FOREIGN KEY ("boutiqueId") REFERENCES "Boutique"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TransactionCredit" ADD CONSTRAINT "TransactionCredit_compteId_fkey" FOREIGN KEY ("compteId") REFERENCES "CompteClient"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VisiteAnimateur" ADD CONSTRAINT "VisiteAnimateur_boutiqueId_fkey" FOREIGN KEY ("boutiqueId") REFERENCES "Boutique"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

