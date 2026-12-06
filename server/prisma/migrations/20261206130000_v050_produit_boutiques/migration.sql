-- v0.5.0 : l'admin ajoute des produits depuis l'interface et choisit les
-- boutiques qui les voient (null = toutes). Les produits existants restent
-- visibles partout.
ALTER TABLE "Produit" ADD COLUMN "boutiques" TEXT;
ALTER TABLE "Produit" ADD COLUMN "ventesSemaine" INTEGER;
