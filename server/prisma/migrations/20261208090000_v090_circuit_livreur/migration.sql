-- v0.9.0 (circuit livreur, D39) : statuts partagés du circuit commande → livraison
-- et fil de discussion par livraison.
-- NOTE : comme la migration v0.5.0, ces ALTER TYPE suivent le patron du dépôt ;
-- les tests utilisent `prisma db push` (le schéma fait foi). Le `migrate deploy`
-- historique reste à réparer/baseliner (migration 20261205004241_init, SQLite DDL).
ALTER TYPE "StatutCommande" ADD VALUE IF NOT EXISTS 'ASSIGNEE' AFTER 'PREPAREE';
ALTER TYPE "StatutCommande" ADD VALUE IF NOT EXISTS 'ACCEPTEE' AFTER 'ASSIGNEE';
ALTER TYPE "StatutCommande" ADD VALUE IF NOT EXISTS 'LIVREE_PARTIELLE' AFTER 'LIVREE';
ALTER TYPE "StatutCommande" ADD VALUE IF NOT EXISTS 'ECHEC_LIVRAISON' AFTER 'LIVREE_PARTIELLE';

ALTER TABLE "Commande" ADD COLUMN IF NOT EXISTS "motifEchec" TEXT;

CREATE TABLE IF NOT EXISTS "MessageLivraison" (
    "id" TEXT NOT NULL,
    "commandeId" TEXT NOT NULL,
    "auteurRole" TEXT NOT NULL,
    "auteurNom" TEXT NOT NULL,
    "texte" TEXT NOT NULL,
    "idempotenceKey" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "MessageLivraison_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "MessageLivraison_idempotenceKey_key" ON "MessageLivraison"("idempotenceKey");
CREATE INDEX IF NOT EXISTS "MessageLivraison_commandeId_idx" ON "MessageLivraison"("commandeId");

ALTER TABLE "MessageLivraison" ADD CONSTRAINT "MessageLivraison_commandeId_fkey"
    FOREIGN KEY ("commandeId") REFERENCES "Commande"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- v0.9.0 (D39) : la réception boutiquier a son propre marqueur sur la fiche
-- Livraison — sinon la garde « déjà réceptionnée » confondrait « livrée »
-- (par le livreur) et « reçue » (par le boutiquier).
ALTER TABLE "Livraison" ADD COLUMN IF NOT EXISTS "receptionneeLe" TIMESTAMP(3);
