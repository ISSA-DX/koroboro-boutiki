# PostgreSQL — Koroboro Boutiki (v0.4.0)

Depuis la v0.4.0, le serveur utilise **PostgreSQL** (fournisseur Prisma
`postgresql`). Avant (jusqu'à la v0.3.0), c'était SQLite en développement
(`dev.db`).

**Changement de fournisseur = nouvelle base.** La base SQLite de
développement n'est pas reprise : la migration v0.4.0
(`server/prisma/migrations/20261205160000_v040_postgres/migration.sql`)
recrée le schéma complet sur PostgreSQL (21 tables, dont les nouvelles
`VenteJour` et `Comptage`, et la valeur d'énumération `CASSE`). Les
données de démonstration sont recréées par le seed (`npm run db:seed`).
Aucune donnée réelle n'existait dans la base SQLite : rien n'est perdu.

## 1. Développement local

Prérequis : Docker (pour `docker compose`) ou un PostgreSQL installé
localement, et Node.js.

```bash
cd server
cp .env.example .env        # déjà fait en local ; valeurs DEV uniquement
docker compose up -d        # démarre postgres:16-alpine sur le port 5432
```

La base de développement est `koroboro_dev` (utilisateur / mot de passe
`koroboro` / `koroboro` — **valeurs de développement local uniquement**,
jamais en production ; voir `server/docker-compose.yml`).

### Première mise en place (base vide)

Les migrations antérieures à la v0.4.0 sont des migrations SQLite : elles
ne peuvent pas s'exécuter sur PostgreSQL, mais leur contenu est repris
dans la migration v0.4.0 (schéma complet). Sur une base PostgreSQL vide,
on les marque donc comme appliquées **sans les exécuter**, puis on
déploie la migration v0.4.0 :

```bash
cd server
# Une commande par migration (un seul --applied par appel) :
npx prisma migrate resolve --applied 20261205004241_init
npx prisma migrate resolve --applied 20261205120000_phase2_sync_paiements_whatsapp
npx prisma migrate resolve --applied 20261205130000_phase2_ecart_encaissement
npx prisma migrate resolve --applied 20261205140000_v030_allocations_email
# Puis la migration v0.4.0 (la seule réellement exécutée) :
npx prisma migrate deploy
# Données de démonstration, puis serveur :
npm run db:seed
npm run dev
```

Après cette première mise en place, les montées de version suivantes se
font avec le seul `npx prisma migrate deploy`.

Sans Docker (PostgreSQL installé en local, par exemple via `apt-get
install -y postgresql`) : créer l'utilisateur et la base avec les mêmes
valeurs que dans `docker-compose.yml` (`koroboro` / `koroboro` /
`koroboro_dev`), puis suivre les mêmes commandes `migrate resolve` /
`migrate deploy` ci-dessus.

## 2. Tests

Les tests (`server/tests/api.test.ts`, `npm test` côté serveur) utilisent
PostgreSQL, jamais la base de développement :

- `DATABASE_URL` d'environnement si elle est définie, sinon par défaut
  `postgresql://koroboro:koroboro@localhost:5432/koroboro_test`
  (valeurs de test locales uniquement) ;
- chaque fichier de test crée **sa propre base** (nom unique par
  processus, créée puis supprimée automatiquement) et y applique le
  schéma avec `prisma db push` — les tests ne touchent jamais à
  `koroboro_dev` ni à une base hébergée.

```bash
cd server
npm test          # lance les tests sur une base PostgreSQL temporaire
```

Prérequis : un PostgreSQL accessible en local avec un utilisateur
`koroboro` / `koroboro` autorisé à créer des bases (droit `CREATEDB`),
ou définir `DATABASE_URL` vers une base de test existante.

## 3. Hébergement — décision d'Issa

**La mise en production de la base hébergée n'est pas faite : c'est une
décision d'Issa.** Rien n'est provisionné, et aucune URL, aucun mot de
passe ni aucune clé hébergée n'existe dans le code ni dans ce document —
les seules valeurs présentes sont les valeurs locales de développement
(`koroboro` / `koroboro` / `localhost`).

Piste prévue (CDC §7.5) : **Render, offre PostgreSQL gratuite**. Étapes
exactes, à suivre dans le tableau de bord Render quand Issa donnera son
feu vert :

1. Se connecter au tableau de bord Render, puis **New + → PostgreSQL**.
2. Renseigner un nom (par exemple `koroboro-boutiki-db`), une base de
   données, un utilisateur, une région, et choisir le plan **Free**.
3. Cliquer **Create Database** et attendre le statut **Available**.
4. Sur la page de la base, copier **External Database URL** (c'est
   l'URL de connexion complète, avec le mot de passe généré par
   Render — ne jamais la coller dans le code, un document ou un
   message).
5. Dans le service web du serveur (Render → le service API), ouvrir
   **Environment**, ajouter la variable **`DATABASE_URL`** avec l'URL
   copiée à l'étape 4, puis **Save Changes** (le service redémarre).
6. Appliquer les migrations sur la base hébergée (depuis un terminal
   avec `DATABASE_URL` pointant vers l'URL copiée, ou via le
   **Shell** du service Render) :
   `npx prisma migrate deploy` (après les `migrate resolve --applied`
   du §1 si la base est vide — la première mise en place ne se fait
   qu'une fois).
7. Charger les données de démonstration si besoin : `npm run db:seed`
   (données EXEMPLE uniquement).

**Limites de l'offre gratuite à vérifier au moment de la création :**
la base PostgreSQL gratuite de Render **expire** (durée limitée —
Render l'a fixée à 30 jours en mai 2024, après 90 jours auparavant ;
vérifier la durée en vigueur et le tarif du plan payant suivant sur la
page de tarification Render avant de créer la base). Sans passage à un
plan payant, les données sont perdues à l'expiration : prévoir une
sauvegarde (`pg_dump`) avant l'échéance. Une seule base gratuite par
espace de travail. Pour une base qui doit durer, le plan payant (à
partir de 7 $/mois environ, vérifier le tarif en vigueur) est le choix
à décider avec Issa.

## 4. Aucune URL de serveur en dur dans le code

L'URL du serveur n'est écrite nulle part dans le code : le mobile la
lit depuis la variable d'environnement `VITE_API_URL` (définie avant
le build de l'APK ; en développement, le proxy Vite renvoie `/api`
vers `http://localhost:3001`), et le serveur lit sa base depuis
`DATABASE_URL`. Vérification (grep, 2026-12-05) :

```bash
# URLs http(s) dans server/src : une seule ligne — le message de
# démarrage sur http://localhost:${PORT} (pas une URL hébergée).
grep -rn "https\?://" server/src/ --include="*.ts"
# → server/src/index.ts:1136 : console.log(`... http://localhost:${PORT}`)

# Aucun domaine hébergé (onrender, render.com, .ml, …) dans
# server/src ni apps/mobile/src :
grep -rniE "onrender\.com|render\.com|[a-z0-9-]+\.(ml|com|net|org)/" \
  server/src apps/mobile/src --include="*.ts" --include="*.tsx"
# → (aucun résultat)

# Aucun DATABASE_URL écrit en dur dans le code :
grep -rn "DATABASE_URL" server/src apps/mobile/src
# → (aucun résultat)
```

Seuls `server/.env.example` et `server/docker-compose.yml` portent des
valeurs, et ce sont les valeurs locales de développement (`localhost`,
`koroboro` / `koroboro`) — jamais une URL hébergée.
