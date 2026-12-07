-- v0.9.1 (isolation des comptes livreurs, D42) : une notification peut
-- viser UN livreur nommément (livreurNom) — seul ce livreur la voit.
-- NOTE : les tests utilisent `prisma db push` (le schéma fait foi). Le
-- `migrate deploy` historique reste à réparer/baseliner (migration
-- 20261205004241_init, SQLite DDL).
ALTER TABLE "Notification" ADD COLUMN IF NOT EXISTS "livreurNom" TEXT;
