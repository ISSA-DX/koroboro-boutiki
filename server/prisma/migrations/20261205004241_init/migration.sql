-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "telephone" TEXT NOT NULL,
    "codeHash" TEXT NOT NULL,
    "role" TEXT NOT NULL,
    "nom" TEXT NOT NULL,
    "boutiqueId" TEXT,
    "quartier" TEXT,
    "creeLe" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "User_boutiqueId_fkey" FOREIGN KEY ("boutiqueId") REFERENCES "Boutique" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Boutique" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "nom" TEXT NOT NULL,
    "gerant" TEXT NOT NULL,
    "telephone" TEXT NOT NULL,
    "quartier" TEXT NOT NULL,
    "rccm" TEXT,
    "statut" TEXT NOT NULL DEFAULT 'EN_ATTENTE',
    "capacite" TEXT,
    "creeLe" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "Produit" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "nom" TEXT NOT NULL,
    "categorie" TEXT NOT NULL,
    "formatLivraison" TEXT NOT NULL,
    "formatVente" TEXT NOT NULL,
    "image" TEXT,
    "actif" BOOLEAN NOT NULL DEFAULT true
);

-- CreateTable
CREATE TABLE "ListePrix" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "label" TEXT NOT NULL,
    "valideDu" DATETIME NOT NULL,
    "valideAu" DATETIME NOT NULL,
    "publieLe" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "publiePar" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "Prix" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "produitId" TEXT NOT NULL,
    "listeId" TEXT NOT NULL,
    "prixVente" INTEGER NOT NULL,
    "prixAchat" INTEGER NOT NULL,
    "enStock" BOOLEAN NOT NULL DEFAULT true,
    CONSTRAINT "Prix_produitId_fkey" FOREIGN KEY ("produitId") REFERENCES "Produit" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Prix_listeId_fkey" FOREIGN KEY ("listeId") REFERENCES "ListePrix" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Commande" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "boutiqueId" TEXT NOT NULL,
    "quartier" TEXT NOT NULL,
    "total" INTEGER NOT NULL,
    "paiement" TEXT NOT NULL,
    "statut" TEXT NOT NULL DEFAULT 'CONFIRMEE',
    "grossiste" TEXT,
    "livreur" TEXT,
    "creeLe" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Commande_boutiqueId_fkey" FOREIGN KEY ("boutiqueId") REFERENCES "Boutique" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "LigneCommande" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "commandeId" TEXT NOT NULL,
    "produitId" TEXT NOT NULL,
    "quantite" INTEGER NOT NULL,
    "prix" INTEGER NOT NULL,
    CONSTRAINT "LigneCommande_commandeId_fkey" FOREIGN KEY ("commandeId") REFERENCES "Commande" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "LigneCommande_produitId_fkey" FOREIGN KEY ("produitId") REFERENCES "Produit" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Livraison" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "commandeId" TEXT NOT NULL,
    "tourneeId" TEXT,
    "statut" TEXT NOT NULL DEFAULT 'A_LIVRER',
    "montantEncaisse" INTEGER,
    "moyenEncaissement" TEXT,
    "probleme" TEXT,
    "livreeLe" DATETIME,
    CONSTRAINT "Livraison_commandeId_fkey" FOREIGN KEY ("commandeId") REFERENCES "Commande" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Livraison_tourneeId_fkey" FOREIGN KEY ("tourneeId") REFERENCES "Tournee" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Tournee" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "jour" DATETIME NOT NULL,
    "quartier" TEXT NOT NULL,
    "livreur" TEXT NOT NULL,
    "grossiste" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "MouvementStock" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "boutiqueId" TEXT NOT NULL,
    "produitId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "quantite" INTEGER NOT NULL,
    "motif" TEXT,
    "creeLe" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "MouvementStock_boutiqueId_fkey" FOREIGN KEY ("boutiqueId") REFERENCES "Boutique" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "MouvementStock_produitId_fkey" FOREIGN KEY ("produitId") REFERENCES "Produit" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "CompteClient" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "boutiqueId" TEXT NOT NULL,
    "client" TEXT NOT NULL,
    "telephone" TEXT,
    "creeLe" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CompteClient_boutiqueId_fkey" FOREIGN KEY ("boutiqueId") REFERENCES "Boutique" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "TransactionCredit" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "compteId" TEXT NOT NULL,
    "montant" INTEGER NOT NULL,
    "note" TEXT,
    "creeLe" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TransactionCredit_compteId_fkey" FOREIGN KEY ("compteId") REFERENCES "CompteClient" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "VisiteAnimateur" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "boutiqueId" TEXT NOT NULL,
    "animateur" TEXT NOT NULL,
    "motif" TEXT NOT NULL,
    "statut" TEXT NOT NULL DEFAULT 'A_FAIRE',
    "compteRendu" TEXT,
    "creeLe" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "faiteLe" DATETIME,
    CONSTRAINT "VisiteAnimateur_boutiqueId_fkey" FOREIGN KEY ("boutiqueId") REFERENCES "Boutique" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "User_telephone_key" ON "User"("telephone");

-- CreateIndex
CREATE UNIQUE INDEX "Prix_produitId_listeId_key" ON "Prix"("produitId", "listeId");

-- CreateIndex
CREATE UNIQUE INDEX "Livraison_commandeId_key" ON "Livraison"("commandeId");

-- CreateIndex
CREATE UNIQUE INDEX "CompteClient_boutiqueId_client_key" ON "CompteClient"("boutiqueId", "client");
