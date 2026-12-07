-- v0.9.1 (moyen de paiement par défaut du boutiquier, D41) : colonnes du
-- défaut sur Boutique (type + référence masquée seulement) et table des
-- demandes de changement (boutiquier → admin).
-- NOTE : comme les migrations précédentes, ces ALTER suivent le patron du
-- dépôt ; les tests utilisent `prisma db push` (le schéma fait foi). Le
-- `migrate deploy` historique reste à réparer/baseliner (migration
-- 20261205004241_init, SQLite DDL).
ALTER TABLE "Boutique" ADD COLUMN IF NOT EXISTS "moyenDefautType" "MoyenPaiement";
ALTER TABLE "Boutique" ADD COLUMN IF NOT EXISTS "moyenDefautLabelMasque" TEXT;
ALTER TABLE "Boutique" ADD COLUMN IF NOT EXISTS "moyenDefautDerniersChiffres" TEXT;
ALTER TABLE "Boutique" ADD COLUMN IF NOT EXISTS "moyenDefautMoyenId" TEXT;
ALTER TABLE "Boutique" ADD COLUMN IF NOT EXISTS "adresse" TEXT;

CREATE TABLE IF NOT EXISTS "DemandeChangementMoyen" (
    "id" TEXT NOT NULL,
    "boutiqueId" TEXT NOT NULL,
    "type" "MoyenPaiement" NOT NULL,
    "labelMasque" TEXT NOT NULL,
    "derniersChiffres" TEXT NOT NULL,
    "moyenId" TEXT,
    "reseau" TEXT,
    "titulaire" TEXT,
    "statut" TEXT NOT NULL DEFAULT 'EN_ATTENTE',
    "motifRefus" TEXT,
    "creeLe" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "traiteLe" TIMESTAMP(3),
    "traitePar" TEXT,

    CONSTRAINT "DemandeChangementMoyen_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "DemandeChangementMoyen_boutiqueId_idx" ON "DemandeChangementMoyen"("boutiqueId");
CREATE INDEX IF NOT EXISTS "DemandeChangementMoyen_statut_idx" ON "DemandeChangementMoyen"("statut");

ALTER TABLE "DemandeChangementMoyen" ADD CONSTRAINT "DemandeChangementMoyen_boutiqueId_fkey" FOREIGN KEY ("boutiqueId") REFERENCES "Boutique"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
