-- CreateTable
CREATE TABLE "Allocation" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "boutiqueId" TEXT NOT NULL,
    "lignes" TEXT NOT NULL,
    "jour" TEXT NOT NULL,
    "livreur" TEXT NOT NULL,
    "grossiste" TEXT,
    "statut" TEXT NOT NULL DEFAULT 'PREVUE',
    "creePar" TEXT NOT NULL,
    "creeLe" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Allocation_boutiqueId_fkey" FOREIGN KEY ("boutiqueId") REFERENCES "Boutique" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- AlterTable
ALTER TABLE "User" ADD COLUMN "email" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
