-- v0.5.0 : une commande envoyée par le boutiquier attend que l'admin en prenne acte.
ALTER TYPE "StatutCommande" ADD VALUE IF NOT EXISTS 'EN_ATTENTE' BEFORE 'CONFIRMEE';
