-- v0.5.0 (suite) : nouvelle valeur par défaut, dans une migration séparée
-- (PostgreSQL n'utilise une valeur d'enum ajoutée qu'après sa validation).
-- Les commandes existantes gardent leur statut.
ALTER TABLE "Commande" ALTER COLUMN "statut" SET DEFAULT 'EN_ATTENTE';
