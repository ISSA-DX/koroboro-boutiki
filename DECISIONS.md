# Décisions — Koroboro Boutiki (application MVP)

Document vivant des décisions du projet. Chaque décision indique qui l'a prise,
quand, et ce qu'il reste à confirmer.

## D1 — Contournement de la règle J+90 (décision d'Issa, 2026-12-05)

**Décision :** le code du MVP démarre maintenant, sans attendre le pilote manuel
de 90 jours prévu par le business plan (§20) et le cahier des charges (§11).

**Contexte :** le cahier des charges MVP v1.0 (4 déc. 2026) et le business plan
prévoyaient qu'aucun code ne soit écrit pendant les 90 premiers jours du pilote
manuel (WhatsApp, grossistes existants, transporteurs tiers), afin de mesurer la
demande réelle avant d'investir dans le code. Le 2026-12-05, Issa a explicitement
demandé de construire le MVP complet maintenant (« full MVP first »).

**Conséquence :** la porte J+90 est levée par décision explicite d'Issa. Le pilote
manuel et le développement du MVP avancent en parallèle. Les critères d'arrêt du
pilote (moins de 30 boutiques actives après 2 mois, marge par commande inférieure
au coût de livraison, plus de 10 % de commandes en rupture ou en retard) restent
valables et seront mesurés par l'application.

## D2 — Défauts appliqués en attendant confirmation d'Issa (2026-12-05)

Valeurs reprises du prototype corrigé d'Issa (243/243 tests). Elles sont affichées
dans l'application avec la mention **« EXEMPLE — à confirmer »** et ne sont pas
des décisions définitives.

| Paramètre | Valeur appliquée | Source |
|---|---|---|
| Couverture de stock cible | 7 jours | Prototype corrigé, défaut proposé |
| Fenêtre de consommation moyenne | 14 jours | Prototype corrigé, défaut proposé |
| Seuil d'alerte ambre | 3 jours de stock restants | Prototype corrigé, défaut proposé |
| Seuil d'alerte rouge | 1 jour de stock restant | Prototype corrigé, défaut proposé |
| Fenêtre de commande | Jusqu'à vendredi 18h | Prototype corrigé |
| Jour de livraison | Samedi | Prototype corrigé |
| Commande minimale par boutique | 20 000 FCFA | Prototype corrigé (montant EXEMPLE) |

**À confirmer par Issa :** ces 7 valeurs, ainsi que le quartier pilote, le nom de
l'enseigne, le capital du pilote et le partenaire financier agréé (annexe B du
business plan).

## D3 — Application séparée, pas un module Yobou (décision validée, CDC §1.4)

Koroboro Boutiki est une application neuve et séparée. Elle partage avec Yobou la
base technique recommandée (React + Vite + Capacitor, Express + Prisma), ce qui
laisse ouverte la possibilité d'un rapprochement futur, sans créer de dépendance
au démarrage. Aucun code Yobou n'est réutilisé tel quel ; la logique métier est
reprise du prototype corrigé d'Issa, pas de Yobou.

## D4 — Périmètre du MVP (CDC §3)

**Dans le MVP :** catalogue 16 références avec prix FCFA datés, commande groupée
par boutique/quartier/fenêtre fixe, paiement espèces et mobile money à la
livraison, suivi de livraison (confirmée → préparée → en route → livrée),
historique des commandes, cahier de crédit digital, gestion des boutiques et des
tournées par l'admin, liste de prix hebdomadaire datée, stock de base boutiquier
(B20/B22/B26 partiels, sans recommandations automatiques).

**Exclus du MVP (Marches 2/3) :** recommandations automatiques de commande (B25),
crédit stock digital (BNPL, Phase 3), uniformisation de l'enseigne (Phase 2),
hub/flotte propre (Phase 3), produits frais, application grand public (B2C).

## D5 — Données EXEMPLE, aucune donnée réelle inventée (2026-12-05)

Toutes les données du socle sont étiquetées **EXEMPLE** : 16 prix fictifs datés
(liste valable du 05 au 12 déc. 2026), 3 boutiques fictives (noms « Boutique
Exemple #104/#109/#112 », quartiers réels du pilote cités dans le prototype
d'Issa : Kalaban Coura, Sébénikoro, Badalabougou), 1 commande graine
KB-2026-0147, 1 tournée, 2 crédits clients fictifs, 2 visites. Aucun vrai nom,
numéro de téléphone, adresse ou prix réel n'est inventé. Les numéros affichés
sont « 00 00 00 00 (exemple) ».

## D6 — Principes directeurs repris du CDC (§2)

1. Hors ligne d'abord, données minimales.
2. Français simple, gros boutons (56 dp), photos des produits.
3. Prix en FCFA, toujours datés — jamais un prix sans sa liste de référence.
4. Pas de carte bancaire : espèces et mobile money (Orange Money, Moov Money, Wave) à la livraison uniquement.
5. WhatsApp en appui au démarrage (relance crédit préparée par le boutiquier depuis son propre compte).
6. Aucun texte en songhaï inventé — français uniquement tant qu'Issa n'a pas fourni les libellés mot pour mot.
7. Le crédit de voisinage est un actif : digitalisé, jamais supprimé ni contourné.
8. Aucune donnée de client final sans consentement (loi malienne n° 2013-015, APDP).
9. Le réseau ne recouvre jamais directement auprès des familles.

## D7 — Règles de confidentialité par rôle (CDC §7.4)

| Rôle | Voit | Ne voit jamais |
|---|---|---|
| Boutiquier | Son catalogue de quartier, ses commandes, son cahier de crédit, sa boutique | Les autres boutiques, les prix d'achat, les marges |
| Livreur | Sa tournée du jour, les montants à encaisser | Prix d'achat, marges, cahiers de crédit, autres tournées |
| Animateur | Les boutiques de son quartier, visites et diagnostics | Les marges du réseau, les autres quartiers |
| Admin | L'ensemble du réseau du pilote | — |

Le serveur applique ces règles : les prix d'achat (`buyPrice`) et les marges ne
sont servis qu'au rôle admin.

## D8 — Décisions implicites du prototype d'Issa, à confirmer explicitement

Reprises de la relecture du 2026-12-05 (questions Q1–Q9) :

- **Q1** — Orange Money en premier opérateur mobile money, puis Moov Money et Wave (les 4 moyens sont prévus au MVP, paiement à la livraison).
- **Q2** — Le livreur a un compte applicatif simple (tournée du jour, encaissements, signalements).
- **Q3** — L'animateur a un parcours séparé (rôle propre), et non une vue limitée de l'app admin — **contredit le défaut du CDC §4d, à confirmer par Issa**.
- **Q4** — Stock de base au MVP, recommandations automatiques en Marche 3.
- **Q6** — Seuils d'alerte en **jours de stock** (3 jours ambre / 1 jour rouge), pas en quantités fixes.
- **Q8/Q9** — L'admin ne voit jamais les prix de vente au détail du boutiquier ni son cahier de crédit ; les sorties de stock sont en quantités seulement, pas une caisse.

## D9 — Base technique (CDC §8)

- Mobile : Vite + React + TypeScript, Capacitor (Android + iOS), appId `com.koroboro.boutiki`, nom « Koroboro Boutiki ».
- Serveur : Express + Prisma, SQLite en développement (PostgreSQL prévu en production, à décider — voir CDC §7.5, hébergement à préciser).
- Persistance locale : localStorage + file d'actions hors ligne avec statut ; date de dernière synchronisation affichée.
- Design : design v2 — vert profond `#14532D`, ambre `#F59E0B`, boutons 56 dp, typographie système (Roboto Android / San Francisco iOS), statuts toujours exprimés par un mot écrit + une couleur, jamais la couleur seule.

## D10 — Logo officiel reçu d'Issa et intégré (2026-12-05)

Logo officiel fourni par Issa : `~/workspace/user/files/1000378308_8_u1wj.jpg`
(1024×1024 JPEG, SHA-256 `b9d1c88f…9d04b`) — carré arrondi, vert profond +
motif bogolan doré, monogramme « KB » avec une flèche traversant le B,
« KOROBORO BOUTIKI / APPROVISIONNEMENT & GESTION ». Copie conforme conservée :
`apps/mobile/resources/logo-officiel.jpg` et `branding/koroboro-logo-officiel.jpg`
(voir `branding/README.md` : mesures, couleurs, règles d'usage — **ne pas
modifier l'original**).

Déclinaisons préparées par l'agent logo (`~/workspace/koroboro-logo-delivery/`,
`INTEGRATION.md`) et intégrées dans le socle :

- **Icône adaptative Android** : symbole KB seul, **cadrage 58 dp sur une
  couche de 108 dp** (232 px sur 432 px), coins extérieurs transparents, fond
  couleur unie `#14532D` (`@color/koroboro_vert`). Cadrage vérifié en masque
  circulaire Ø72 dp (Pixel) : KB, flèche et losanges entiers et lisibles.
  Les avant-plans provisoires du socle (symbole trop grand, coupé en cercle)
  ont été remplacés. Fichiers : `android/app/src/main/res/mipmap-*/`,
  `mipmap-anydpi-v26/ic_launcher*.xml`, `values/colors.xml`.
- **Icônes legacy Android** (48–192 px) + `resources/store-icon-512.png`
  (Play Store).
- **iOS** : jeu `AppIcon.appiconset` complet (11 tailles, fond vert plein).
- **Splash** : `resources/splash.png` (2732×2732, source `@capacitor/assets`),
  `resources/android-splash-portrait/landscape.png`,
  `resources/ios-splash-portrait/landscape.png`, `public/splash.png` (web).
  Plugin `@capacitor/splash-screen` installé, config dans `capacitor.config.ts`
  (`backgroundColor: #14532d`, pas de spinner).
- **Dans l'application** : logo complet transparent
  (`public/logo-koroboro-boutiki.png`, fonds clairs uniquement) sur l'écran de
  choix du rôle ; symbole seul transparent (`public/images/logo-symbole.png`)
  dans l'en-tête ; favicon `public/favicon.png`.
- **Ressources régénérées** avec `npx @capacitor/assets generate` à partir de
  `resources/` (123 icônes Android, 10 iOS, 7 PWA), puis écrasées par les
  fichiers exacts de la livraison pour l'adaptative et l'AppIcon iOS.

Vérification restante sur téléphone (phase finale) : installer l'APK sur le
Pixel 9a, regarder l'icône en masque circulaire, ouvrir l'app (splash vert,
symbole centré, rien de coupé en portrait comme en paysage).

## D11 — Build Android / iOS (2026-12-05)

- Aucun Java / SDK Android installé sur cette machine : le projet Android est
  préparé (`android/` ajouté par Capacitor) mais l'APK ne peut pas être compilé
  ici. Le build APK sera traité en phase finale, sur une machine avec Android
  Studio ou via une CI (GitHub Actions).
- Le projet iOS est préparé (`ios/` ajouté par Capacitor) mais ne peut pas
  compiler sur Linux : build à faire sur macOS avec Xcode.

## D12 — Écrans métier livreur et animateur, phase 2 (2026-12-05)

- **Règle d'or encaissement (implémentée)** : reprise du prototype corrigé
  (action `driver-deliver`) — une commande payée par Orange Money / Moov
  Money / Wave est déjà payée : le livreur n'encaisse rien, la livraison
  n'apparaît jamais « À encaisser » et son montant ne finit jamais en
  espèces dans la caisse. Seules les espèces à la livraison sont à
  encaisser, avec le montant réellement encaissé saisi et l'écart (attendu
  − encaissé) enregistré avec un motif simple (Remise accordée / Produit
  manquant / Autre), signalé à l'admin (A11). La commande confirme aussi
  la réception par produit (L02/L06) et un code de réception (4 chiffres)
  ou le nom de la personne qui a reçu.
- **5 manques du diagnostic (N04/B02)** : appliqués tels que demandés pour
  cette phase — stock, prix, crédit, local, autre (+ remarque courte par
  manque, actions convenues, compte rendu). **Écart avec le prototype
  corrigé**, qui listait stock / équipement / présentation / formation /
  trésorerie : à confirmer par Issa (la liste du prototype reste
  documentée dans `seed.ts` en commentaire du type).
- **Photo de signalement (L03)** : impossible dans cette maquette — le
  formulaire le dit explicitement et demande une description en texte ; la
  prise de photo avec l'appareil sera ajoutée en phase suivante.
- **Contrat local admin** (phase 1, file simulée) : `store.ts` persiste
  `livraisons` (L02, avec `montantEncaisse: null` pour le mobile money),
  `signalements` (L03) et `diagnostics` (N04) ; chaque enregistrement est
  aussi tracé dans la file hors ligne (`enregistrerAction`) pour la
  synchronisation. L'admin les lira en A07/A13 (signalements), A09
  (diagnostics) et A11 (écarts d'encaissement).
- **Synchronisation réelle (file avec charge utile)** : le répartiteur
  serveur (`server/src/lib/sync.ts`) accepte déjà les types `livraison`,
  `signalement`, `diagnostic` et `visite` sur POST /api/sync, et les
  endpoints /api/diagnostics, /api/signalements, /api/visites existent.
  Les actions de terrain sont malgré tout enregistrées SANS charge utile
  pour l'instant : les identifiants démo ajoutés côté mobile (B105/B106,
  KB-2026-0148/0149, V1–V4) n'existent pas dans la graine serveur (seuls
  B104 et KB-2026-0147 y sont), et le handler `livraison` calcule le
  montant encaissé depuis le total de la commande — il ignore le montant
  réellement encaissé et l'écart. Brancher les charges demande
  l'alignement des graines serveur + le support de l'écart côté serveur
  (rapprochement A11).
  **Mise à jour phase 2 (synchro)** : les deux blocages sont levés côté
  serveur — graines alignées (B105/B106, KB-2026-0146/0148/0149, V3/V4)
  et écart supporté (`montantEncaisse` + `motifEcart`, écart sans motif
  → 422) ; voir D15. Le branchement des charges côté mobile reste à
  faire par les écrans livreur/animateur.
- **Numérotation des commandes** : la graine mobile va désormais jusqu'à
  KB-2026-0149. Si `nextOrderSeq` est réintroduit dans `store.ts`, il doit
  démarrer à 150 (et non 148) pour éviter qu'une nouvelle commande du
  boutiquier écrase KB-2026-0148.
- **Travail en parallèle** : pendant cette phase, `store.ts` et `App.tsx`
  ont été réécrits en entier par l'agent boutiquier (écrasant les ajouts
  livreur/animateur) ; les ajouts ont été réappliqués par-dessus sans
  toucher aux champs boutiquier. Les agents suivants doivent modifier ces
  deux fichiers partagés par petites touches additives, jamais par
  réécriture complète.

## D13 — Écrans métier admin, phase 2 (2026-12-05)

- Écrans admin construits : A01, A02/A03 (+ validation en masse et bon de
  préparation A07), A04/A05 (brouillon / publication / journal / aperçu),
  A06/A07 (création de tournées), A09 (fiche boutique), A11 (finances,
  rapprochement, 5 critères J+90), A12 (fournisseurs & litiges), A13
  (notifications). Navigation : barre basse 5 destinations + onglet « Menu »
  (spec v2 : max 5 destinations + tiroir/menu).
- **Admin en ligne uniquement** : les actions admin supposent l'admin en
  ligne ; hors ligne elles sont bloquées, jamais mises en file (les
  brouillons de prix restent modifiables localement).
- **Données admin séparées** : les commandes graine admin
  (`src/data/admin.ts`, KB-2026-0201/0202/0203) ne sont jamais écrites dans
  le magasin général — le boutiquier ne voit que ses propres commandes.
  Les décisions admin (statuts, tournées, prix publiés, litiges, coûts)
  sont persistées dans `koroboro-boutiki-admin-v1` (localStorage).
- **Point de branchement prix** : `prixPublie(produitId, admin)` dans
  `src/lib/adminStore.ts` donne le prix publié (seul visible par le
  boutiquier). Le catalogue boutiquier lit encore les prix graine de
  `seed.ts` : le basculer sur `prixPublie()` est un suivi à faire côté
  boutiquier, en une ligne, sans changer les écrans admin.
- **Vérification** : `tsc` — 0 erreur sur les fichiers admin
  (`Admin.tsx`, `admin.ts`, `adminStore.ts`, `App.tsx`, `seed.ts`) ;
  `vite build` — bundle OK. Le `npm run build` complet (tsc -b) échoue
  encore à cause d'erreurs dans les écrans boutiquier/livreur/animateur en
  cours de construction par les autres agents — hors périmètre admin.

## D14 — Écrans métier boutiquier, phase 2 (2026-12-05)

- Écrans boutiquier construits : B01/T01 (téléphone +223 + code 1234 en dev,
  puis choix de la boutique), B04/B07 (catalogue : recherche sans accents,
  saisie directe, « Tout commander (le nécessaire) », minimum 20 000 FCFA
  avec montant manquant, paiement au panier), B09 (confirmation, variante
  hors ligne « En attente d'internet »), B20–B24 (stock de base, sans B25 —
  Marche 3, exclue du MVP), B26 (réception détaillée : seul le conforme
  entre en stock), B11/B12 (historique + « Recommander », compteur de
  réachats signal J+90, seuil 3 EXEMPLE), B13/B14 (cahier : plafond
  350 000 FCFA EXEMPLE, « Soldé » en 2 temps avec journal, relance WhatsApp
  par lien wa.me préparé), B16 (notifications simples).
- **Nouveaux défauts EXEMPLE (à confirmer par Issa)** : plafond du carnet
  de crédit 350 000 FCFA, seuil de réachats J+90 = 3, code dev 1234.
- **Règle de paiement** : seuls les espèces sont « à encaisser » ; une
  commande Orange Money / Moov Money / Wave ne s'affiche jamais ainsi.
- **Stock vivant** : `store.ts` porte désormais le stock par produit, le
  panier, les mouvements, les écarts de réception, le journal de crédit, les
  notifications et le compteur de réachats — fusionné avec le magasin de
  synchronisation réelle (session, file FIFO, `POST /api/sync`) sans le
  casser ; les champs livreur (`livraisons`, `signalements`,
  `tourneeDemarree`, `tourneeTermineeLe`) et animateur (`visitesFaites`,
  `visitesReportees`, `diagnostics`, `visitesAjoutees`) ont été ajoutés au
  même `EtatLocal` pour que tout le projet compile ensemble.
- **Suivi** : basculer le catalogue boutiquier sur `prixPublie()` de
  `adminStore.ts` pour que les prix publiés par l'admin soient ceux que voit
  le boutiquier (D13) — comportement identique tant que rien n'est publié.
- **Vérification** : `npm run build` (tsc -b + vite build) — 0 erreur ;
  aperçu du bundle servi en local (HTTP 200).

## D15 — Synchronisation, auth, paiements et WhatsApp, phase 2 (2026-12-05)

- **Synchronisation réelle** : file mobile FIFO, une action à la fois sur
  `POST /api/sync`, idempotence par `idempotenceKey` (table `ActionSync`,
  résultat stocké, second envoi sans ré-exécution) ; pull par
  `GET /api/sync/pull` (prix publiés, commandes du rôle, tournées) et
  `GET /api/sync/etat`. Protocole : `docs/SYNC.md`. Les méthodes du
  store (`ajouterCommande`, `enregistrerMouvement`,
  `appliquerReception`) envoient leur charge utile ; les actions de
  terrain livreur/animateur restent sans charge pour l'instant (D12).
- **Auth téléphone + code** : `POST /api/auth/demander-code` puis
  `POST /api/auth/verifier-code` → token Bearer HMAC, 7 jours, par
  rôle. Code `1234` en développement seulement, jamais en production.
  Le sélecteur libre de rôle reste en mode démo étiqueté. L'écran
  `Connexion.tsx` vérifie le code sur le serveur quand on est en
  ligne, avec repli démo locale hors ligne. En-têtes `X-Koroboro-*`
  refusés en production. Détail : `docs/AUTH.md`.
- **Paiements** : interface unique + adaptateurs (`server/src/lib/
  payments.ts`), Orange Money d'abord (défaut Q1). **Simulation
  clairement étiquetée** (statut `SIMULATION_PAYE`, bandeau à
  l'écran) tant que l'intégration réelle n'est pas branchée ; aucune
  clé, aucune URL réelle inventée. Règle de cohérence appliquée côté
  serveur : commande payée (vraiment ou en simulation) → montant à
  encaisser 0 chez le livreur. Point d'intégration :
  `docs/PAIEMENTS.md` (clés marchandes, URL de callback à obtenir).
- **WhatsApp** : module partagé `apps/mobile/src/lib/whatsapp.ts`
  (liens wa.me, messages pré-remplis, numéro EXEMPLE étiqueté).
  Aucun envoi API sans clés — ce qu'il manquerait pour l'API WhatsApp
  Business : `docs/WHATSAPP.md`.
- **Écart d'encaissement (D12, levé)** : le répartiteur `livraison`
  accepte désormais `montantEncaisse` + `motifEcart` (écart sans
  motif → 422) ; les colonnes `Commande.montantEncaisse` /
  `motifEcart` existent côté serveur (rapprochement A11).
- **Alignement des graines (D12, levé)** : la graine serveur contient
  désormais B105/B106, les commandes KB-2026-0146/0148/0149 (avec
  leurs fiches Paiement), la tournée à 3 arrêts et les visites V3/V4
  — mêmes identifiants que les graines mobiles.
- **Fichiers partagés** : `store.ts` et `App.tsx` ont été modifiés
  plusieurs fois par les agents en parallèle ; la fusion finale a été
  faite par petites touches additives (champs et méthodes des écrans
  métier restaurés, sans réécriture destructive). Les agents suivants
  gardent cette règle (D12).
- **Vérification** : serveur `npm run build` 0 erreur, `npm test`
  18/18 ; mobile `npm run build` 0 erreur ; endpoints vérifiés par
  curl (voir rapport phase 2).

## D16 — Phase finale (2026-12-05)

- **Finitions de câblage** : (a) catalogue boutiquier sur prix publiés
  `prixPublie()` ET prix serveur (`donneesServeur.prix`) quand en ligne —
  le brouillon admin n'est jamais servi ; (b) écran ChoixPaiement branché
  sur la confirmation B09 (409 « déjà payée » relu via
  `GET /api/commandes/:id`, pas une erreur) ; (c) charges `livraison` /
  `signalement` / `diagnostic` / `visite` attachées dans les écrans
  livreur/animateur (visites graine V1–V4 avec ids explicites côté
  serveur ; les 5 manques N04 sont des ids de catégorie, stockés tels
  quels en JSON) ; (d) unicité des IDs : graine jusqu'à KB-2026-0149,
  `nextOrderSeq` initial 150, garde-fou à la lecture, boucle
  anti-collision (un id déjà pris est décalé, jamais écrasé).
- **Tests** : serveur 23/23 (18 + 5 synchro : signalement, diagnostic,
  visite V3 idempotente, livraison mobile money, graine V1–V4) ;
  mobile 25/25 (vitest + jsdom, `apps/mobile/tests/fonctionnel.test.tsx`).
  `/api/sync` renvoie 422 pour toute erreur métier.
- **APK Android — bloqué par l'environnement, aucun APK produit** :
  JDK Temurin 17.0.21.1, SDK Android (plateforme 35, build-tools 35.0.0)
  et Gradle 8.11.1 installés et vérifiés dans la VM, mais le sandbox
  intercepte le TCP loopback de la JVM (daemon Gradle :
  `Unexpected type tag 109 found` ; un client Java vers un serveur local
  reçoit « muse: Other TCP connections is turned off for this assistant »).
  **Alternative : build via GitHub Actions**
  (`.github/workflows/android.yml` : Node 20, JDK 17, setup-android,
  `npm ci` + `npm run build` + `npx cap sync` + `./gradlew assembleDebug`,
  artefact `app-debug.apk`, déclenchement `workflow_dispatch` ou tag
  `v*`). Le projet n'est pas encore un dépôt git — créer le dépôt
  (ex. `ISSA-DX/koroboro-boutiki`) et pousser le code avant de lancer
  le workflow. `versionName "0.2.0"`, `versionCode 1`.
- **iOS** : projet synchronisé (`npx cap sync`), icônes AppIcon (15
  tailles) + splash en place, vérifiés byte à byte contre la livraison
  (AppIcon-1024 SHA-256 `2be348a3…c6c5cb2`). IPA impossible sur Linux
  (macOS/Xcode requis, commandes dans le README).
- **Correctif auth** : le build web servi sans API recevait une page HTML
  200 (ou une 500 du preview) pour `/api/auth/verifier-code` et affichait
  « Numéro ou code incorrect » ; `verifierCode` valide désormais la
  réponse et l'écran bascule sur le repli démo locale (code 1234) quand
  le serveur est injoignable ou en erreur — seul le 401 (code faux
  vérifié) affiche une erreur.
- **Retour navigateur (prototype v2) — 3 points vérifiés dans le MVP** :
  (1) panier vidé après commande : **non reproduit** — `ajouterCommande`
  vide le panier, aucun toast ni panier flottant dans le MVP (vérifié par
  2 tests + parcours navigateur : carte « Mon panier » absente,
  quantités à 0) ; (2) listes / boutons + à 360 px : **non reproduit** —
  défilement de page (pas de zone interne), aucune carte collante, boutons
  + 48 px mesurés dans la largeur, bouton + du dernier produit cliquable,
  bas de page dégagé (padding 120 px) ; défaut adjacent trouvé et
  corrigé : libellés de la navigation basse qui se touchaient à 360 px
  (12 px → 11 px) ; (3) commande en cours obsolète : **reproduit puis
  corrigé** — l'accueil prenait la première commande non terminée dans
  l'ordre du tableau (ancienne après un tirage serveur) ; il prend
  désormais la plus récente (tri par numéro décroissant), idem pour
  l'historique « Mes commandes » ; test de régression ajouté.
- **Vérification visuelle** : 12 captures à 360 px + 12 contrôles
  automatisés, tous passés (script
  `.final-build/visual/captures.mjs`, Playwright). Écrans vus :
  connexion, accueil, catalogue, panier, confirmation B09, commandes,
  accueil après commande, catalogue après commande, stock, admin
  accueil/prix. Non vérifié visuellement : icône launcher et splash sur
  le Pixel 9a d'Issa (à faire après l'APK CI).

## D17 — Décentralisé mais connecté (2026-12-05, retour test d'Issa sur la 0.2.0)

- **Ce que « décentralisé » veut dire ici** : chaque boutique et l'admin
  gardent leurs propres données en local et travaillent hors ligne
  (local-first par rôle). Personne ne dépend du serveur pour travailler :
  le boutiquier commande, suit son stock et tient son cahier sans
  réseau ; l'admin voit son tableau de bord, prépare ses allocations
  et ses tournées sans réseau. Quand le réseau revient, la file FIFO
  (docs/SYNC.md) envoie les actions une par une, sans doublon, et le
  tirage (GET /api/sync/pull) rapporte les données à jour.
- **Ce que l'admin agrège, ce qu'il ne possède pas** : l'admin voit, par
  boutique, des signaux agrégés nécessaires aux décisions
  d'approvisionnement — quantités de stock par produit (avec alertes
  jours restants), commandes (nombre + total FCFA), ventes détail
  estimées sur 14 jours (EXEMPLE) et **le total dû du crédit clients,
  en un seul chiffre par boutique**. Il ne voit JAMAIS le détail du
  cahier de crédit (noms des clients, montants par client, journal),
  ni le prix de vente au détail du boutiquier, ni sa marge de revente
  (règle D8, loi APDP). Le cahier reste la propriété du boutiquier ;
  le total dû partagé est un signal d'approvisionnement (une boutique
  dont les clients doivent beaucoup vend à crédit : elle a besoin de
  stock), pas un outil de recouvrement — le réseau ne recouvre jamais.
  **À confirmer par Issa** : le partage du total dû (un chiffre) est
  nouveau en 0.3.0 ; s'il le refuse, l'admin ne verra que
  « crédit non partagé » et les décisions se feront sur stock +
  commandes seulement.
- **D'où viennent les chiffres du tableau de bord** : une seule fonction
  de calcul partagée (`performanceBoutique`, data/admin.ts) sert
  l'accueil boutiquier et le tableau de bord admin — les deux écrans
  montrent les mêmes nombres pour la même boutique. Les ventes détail
  et les stocks des boutiques autres que B104 sont des graines EXEMPLE
  (VENTES_BOUTIQUE_14J, STOCKS_DECLARES, CREDITS_PAR_BOUTIQUE) en
  attendant des déclarations réelles ; B104 utilise ses données
  vivantes (stock suivi, commandes, cahier).
- **Allocations** : l'admin alloue des produits à une boutique depuis
  son tableau de bord ; l'allocation est enregistrée localement, mise
  en file de synchro (action `allocation`, FIFO, idempotente) et devient
  un élément de livraison prévu que le livreur voit dans sa tournée.
  Sur un second appareil, le livreur la voit après tirage
  (GET /api/sync/pull renvoie les allocations en cours, filtrées par
  rôle) ; en démonstration sur un seul appareil, il la voit via le
  stockage local partagé.
- **Limite honnête (v0.3.0)** : la décentralisation est réelle en
  local et par la file, mais tant qu'il n'y a pas de serveur hébergé,
  deux téléphones ne se parlent pas — chaque appareil reste une île
  avec ses propres données (c'est le mode démo locale de la 0.2.0, qui
  continue). Le serveur hébergé + PostgreSQL restent à décider.

## D19 — On démarre avec les boutiques qui existent déjà (2026-12-05)

- **Hypothèse de mise sur le marché (v0.3.0)** : l'entreprise travaille
  pour l'instant avec des boutiques EXISTANTES. L'application embarque
  ces boutiques (inscription + approbation admin, fiche boutique A09)
  et met leurs produits sur l'application, pour faire tourner les
  opérations de la boutique efficacement : commandes groupées,
  stock suivi, réceptions, crédit clients tenu, tournées de livraison.
- **Ce que cela exclut pour l'instant** : la création de nouvelles
  boutiques par Koroboro Boutiki (pas de boutiques « à nous » au
  pilote), et la prospection de boutiques inexistantes. Si Issa veut
  plus tard ouvrir des boutiques neuves, c'est une décision à part
  (enseigne, capital, emplacements — voir le business plan, annexe B).
- **Conséquence produit** : l'écran d'inscription / approbation des
  boutiques existantes (A08/A09) est prioritaire sur tout parcours de
  « création de boutique » ; les données graine du pilote sont des
  boutiques existantes de quartier (Kalaban Coura, Sébénikoro,
  Badalabougou — EXEMPLE).

## D20 — iOS reste en phase avec Android à chaque version (2026-12-05)

- **Règle** : le code web partagé (apps/mobile/src) est le même pour
  Android et iOS ; chaque version (dont la 0.3.0) est synchronisée sur
  les deux projets (`npx cap sync android` + `npx cap sync ios`) avant
  livraison, et les fichiers générés modifiés sont inclus dans le plan
  de téléversement. L'icône, le splash et le logo sont identiques sur
  les deux plateformes.
- **Ce qu'il manque pour un vrai IPA** : un compte Apple Developer
  (à créer par Issa), puis, sur un Mac avec Xcode (ou un runner macOS
  en CI) : identités de signature + profils de provisionnement dans
  Xcode, et un build TestFlight. Rien d'autre n'est demandé à Issa
  pour l'instant. Aucun IPA ne peut être produit sous Linux (ni dans
  cette VM, ni sur GitHub Actions Linux) — c'est une limite connue,
  pas un défaut du code.

## D18 — Version 0.3.0 : retour du test d'Issa sur la 0.2.0 (2026-12-05)

- **Déclencheur** : Issa a testé la 0.2.0 sur son Pixel 9a, connecté en
  admin, et a remonté 5 points (déconnexion introuvable, pas de tableau
  de bord par boutique, allocation depuis le tableau de bord,
  performance du boutiquier à refléter chez l'admin, décentralisation)
  + connexion par rôle (admin par e-mail, boutiquier téléphone ou
  e-mail) + deux écrans de connexion séparés + guide de première
  utilisation + exigence de design « à vendre » (F). Voir D17 (décentra-
  lisation), D19 (boutiques existantes), D20 (iOS en phase).
- **Déconnexion (1)** : bouton rouge bien visible (#b91c1c, 56 dp,
  « Se déconnecter ») dans l'en-tête de tous les rôles + bouton pleine
  largeur en bas de chaque accueil. Un appui, hors ligne aussi, retour
  à l'écran d'entrée, session effacée.
- **Tableau de bord admin A01 (2)** : une carte par boutique (les 5),
  stock par produit (quantité + pastille mot + couleur, photos),
  commandes en cours/livrées (nombre + total FCFA), ventes détail
  estimées 14 jours (EXEMPLE), crédit clients en TOTAL DÛ seulement
  (jamais de noms — D8/D17). Donut « Santé du stock du réseau » +
  barres de ventes par boutique (SVG/CSS, sans dépendance).
- **Allocation (3)** : depuis la carte boutique, quantités recommandées
  pré remplies et modifiables, livreur + jour choisis, enregistrée en
  local + mise en file `allocation` (FIFO, idempotente, contrat :
  { allocationId, boutiqueId, lignes[{produitId, quantite}], jour,
  livreur, grossiste }) ; le livreur la voit dans sa tournée
  (« Allocations prévues par l'admin », bouton « J'ai pris en charge »
  local). Le tirage serveur renvoie aussi les allocations en cours,
  filtrées par rôle.
- **Performance boutiquier (4)** : carte « Mes performances » sur
  l'accueil boutiquier (stock, commandes, ventes détail 14 j, crédit) ;
  même fonction `performanceBoutique` que le tableau de bord admin —
  les deux écrans montrent les mêmes nombres pour B104.
- **Connexion par rôle (A/D)** : écran d'entrée (Admin / Ma boutique /
  Livreur / Animateur) puis écrans séparés. Admin = e-mail uniquement
  (admin@koroboro.example, EXEMPLE) — un numéro est refusé avec le
  message « La connexion admin se fait par e-mail professionnel
  uniquement. » Boutiquier = téléphone (+223 00 00 00 01) ou e-mail
  personnel (boutiquier@koroboro.example). Livreur/animateur =
  téléphone uniquement. Mêmes règles côté serveur (400) et mobile.
  Code de test 1234 partout (dev seulement).
- **Guide (B)** : 3 écrans par rôle au premier lancement (admin :
  tableau de bord / stock par boutique / allocation ; boutiquier :
  commander / stock + réception / crédit), passable, « Revoir le
  guide » dans le menu admin et sous la carte performances.
- **Design (F)** : design system premium (même palette #14532D +
  #F59E0B, logo KB inchangé), ombres, animations d'entrée et de
  confirmation, anneaux de focus, `prefers-reduced-motion`, photos
  produits sur le tableau de bord. Contrôle visuel à 360 px : 24/24
  contrôles passent (captures `.final-build/visual/v03-01` à
  `v03-11`). Défaut trouvé et corrigé : les chiffres KPI cassaient en
  milieu de mot et élargissaient la page à 432 px — KPI en une colonne
  sous 480 px. Restes honnêtes : tableau de bord très long (5
  boutiques × 16 lignes, inhérent) ; placeholder de recherche tronqué
  à 360 px ; barre de navigation fixe visible au milieu des captures
  pleine page (artefact de capture) ; pas de skeleton (données
  locales, instantanées).
- **Correctif de synchro trouvé par les tests** : `synchroniserMaintenant`
  réécrivait un instantané périmé de la file et effaçait les actions
  ajoutées pendant une synchro en cours. Corrigé par fusion fonction-
  nelle (les actions connues prennent leur statut de synchro, celles
  ajoutées pendant sont conservées). Rien à changer côté serveur.
- **iOS (E)** : `npx cap sync android` + `npx cap sync ios` après les
  changements ; les dossiers générés sont gitignorés et régénérés par
  la CI — rien à téléverser pour eux. `MARKETING_VERSION` iOS vaut 1.0,
  pas 0.2.0 : inchangée.
- **Workflow** : le fichier local `.github/workflows/android.yml` est
  désormais byte-identique à main (JDK 21 + paquets explicites,
  SHA-256 52f17b26…) — rien à téléverser pour lui.
- **Vérification** : mobile `npm run build` 0 erreur, `npm test`
  44/44 (25 avant + 19) ; serveur `npm run build` 0 erreur,
  `npm test` 28/28 (23 avant + 5). Migration
  `20261205140000_v030_allocations_email` appliquée (deploy) sur dev.db.
- **Version** : 0.3.0, versionCode 2. Comptes de test inchangés pour
  livreur/animateur (téléphone + code 1234).

## D21 — Version 0.4.0 : inventaire boutiquier, vue temps réel admin, PostgreSQL, connexion admin repensée (2026-12-05)

- **Déclencheur** : Issa a testé la 0.3.0 (appel vocal, 2026-12-05
  ~16:04 JST) et a demandé : (1) une plateforme d'inventaire dédiée
  au gérant de boutique — tous les produits du magasin avec quantités
  restantes, ventes du jour, commandes faites, suivi temps réel
  partagé avec la page admin, vue différente, finalité différente ;
  (2) PostgreSQL pour capturer toute l'activité dans une seule base
  et prédire les prochaines commandes / livraisons ; (3) repenser
  l'UI/UX du champ e-mail admin sur l'écran de connexion.
- **« Mon inventaire » (boutiquier)** : écran de détail (pas un 6e
  onglet) — ventes du jour (journal + enregistrement en 2–3 appuis,
  décrémente le stock), stock complet (16 références, photos,
  quantités restantes en unités de vente, pastille mot + couleur,
  jours restants, quantité suggérée), comptage (compté contre attendu,
  écart en toutes lettres), ajustements (casse / périmé / réception /
  achat ailleurs, motif obligatoire pour casse et périmé). Règles D2
  réutilisées (couverture 7 jours, fenêtre 14 jours, seuils 3/1 jours,
  EXEMPLE). Une seule source de vérité : l'aide partagée
  `inventaireBoutique` (data/admin.ts) sert l'écran boutiquier et le
  tableau de bord admin — les deux montrent les mêmes chiffres pour
  la même boutique.
- **Vue temps réel admin** : section « Stock en temps réel » dans
  AccueilAdmin — stock vivant par produit et par boutique, ventes du
  jour par boutique, alertes ; préfère les données tirées du serveur
  (`GET /api/sync/pull` → `inventaire`) quand elles existent, sinon
  stock vivant local (B104) et stocks déclarés EXEMPLE (autres
  boutiques). L'admin décide les livraisons depuis cette vue (bouton
  « Allouer » inchangé). La confidentialité D8/D17 est inchangée :
  quantités et alertes seulement, jamais de prix de vente au détail,
  de marge ni de détail du cahier de crédit.
- **Synchro inventaire** : nouvelles actions FIFO idempotentes
  `daily_sale` {boutiqueId, produitId, quantite, jour},
  `stock_count` {boutiqueId, lignes[{produitId, quantiteComptee}],
  jour}, `stock_adjust` {boutiqueId, produitId, type
  CASSE|PERIME|RECEPTION|ACHAT_AILLEURS, quantite, motif?} (motif
  requis pour CASSE/PERIME → 422 sinon ; stock insuffisant → 409 ;
  boutiquier d'une autre boutique → 403). Nouveaux modèles
  `VenteJour` et `Comptage`. Convention COMPTAGE : « mise à jour » —
  le mouvement porte la quantité comptée et le stock est remplacé
  par cette quantité (reprise du mobile, mode `compte`) ; seuls les
  écarts créent un mouvement. `CASSE` ajouté à l'énumération
  `TypeMouvementStock` (la casse passait jusque-là pour du `PERIME`
  avec motif « casse »). Endpoints `GET /api/inventaire` (admin) et
  `GET /api/inventaire/:boutiqueId` (admin / boutiquier propriétaire).
  Détail : `docs/SYNC.md` §3/§4/§7.
- **PostgreSQL** : fournisseur Prisma `sqlite` → `postgresql`,
  migration `20261205160000_v040_postgres` (schéma complet, 389
  lignes, générée par `prisma migrate diff --from-empty
  --to-schema-datamodel`). Dev local : `docker-compose`
  (`server/docker-compose.yml`, Postgres 16, identifiants dev-only
  étiquetés). Piège documenté (`docs/POSTGRES.md`) : `migrate deploy`
  sur une base qui a connu les migrations SQLite exige d'abord un
  `prisma migrate resolve --applied` **par migration** (plusieurs
  `--applied` dans un seul appel n'en marquent qu'un seul). Aucune
  URL de serveur en dur nulle part (vérifié par grep). **Hébergement
  non provisionné** : la base gratuite Render expire (30 jours selon
  la doc en vigueur, à vérifier à la création) — sans passage au plan
  payant, les données sont perdues ; prévoir `pg_dump`. Étapes
  exactes dans `docs/POSTGRES.md` §3 — décision à Issa.
- **Connexion admin repensée** : cause trouvée — le CSS global ne
  stylisait que les champs `text`/`number` ; les champs `email`/`tel`/
  `password` tombaient sur le style navigateur par défaut (sans
  hauteur 56 dp ni bordures). Corrigé : sélecteur étendu + composant
  partagé `ChampSaisie` (libellé, aide, bouton d'effacement,
  validation en direct avec message lisible, états focus/erreur),
  appliqué à l'e-mail admin, à l'identifiant boutique, au téléphone
  terrain (pastille +223 conservée) et au code personnel. Contrôle
  visuel à 360 px : 12/12 (champ 56 px, coins 12 px, erreur en ligne,
  effacement, pas de débordement).
- **Vérification** : mobile `npm run build` 0 erreur, `npm test`
  62/62 (44 avant + 18) ; serveur `npm run build` 0 erreur,
  `npm test` 35/35 (28 avant + 7) contre Postgres local installé
  dans la VM (apt, PostgreSQL 16). Contrôle visuel inventaire +
  temps réel à 360 px : 12/12, parcours complet d'une vente vérifié
  dans le navigateur.
- **Version** : 0.4.0, versionCode 3. iOS `MARKETING_VERSION` reste
  1.0 (inchangée, comme en 0.3.0). Comptes de test inchangés.

## D22 — Version 0.4.1 : commandes par boutique, un seul bouton de déconnexion admin (2026-12-06)

- **Déclencheur** : Issa a testé la 0.4.0 sur son Pixel 9a, connecté en
  admin, et a remonté 2 points : (1) le nombre de commandes affiché doit
  être par boutique, pas un seul total global, pour comprendre et éviter
  toute confusion ; (2) deux boutons « Se déconnecter » sur le tableau
  de bord admin (en haut et en bas) — supprimer celui du haut, garder
  celui du bas.
- **Commandes par boutique (1)** : le KPI global « Commandes du jour »
  est supprimé du tableau de bord. Nouvelle carte « Commandes par
  boutique » : une ligne par boutique (« X en cours · Y livrée(s) »)
  calculée avec le même helper partagé `performanceBoutique`
  (data/admin.ts) que les cartes boutiques et que « Mes performances »
  du boutiquier — les trois écrans montrent les mêmes chiffres pour la
  même boutique. Le seul total qui reste est étiqueté explicitement
  « Total réseau (toutes boutiques) », sous le détail par boutique, avec
  le nombre en attente de validation. Aucune autre fonctionnalité
  ajoutée ; les cartes boutiques affichent déjà leurs propres chiffres
  et sont inchangées.
- **Déconnexion admin (2)** : le bouton d'en-tête de `App.tsx` est
  masqué uniquement quand l'admin est sur son tableau de bord
  (`role === 'admin' && ongletActif === 'accueil'`). Le gros bouton
  rouge du bas du tableau de bord (56 dp, un appui, hors ligne) est le
  seul « Se déconnecter » de cet écran. Les autres rôles et les autres
  écrans admin gardent le bouton d'en-tête, inchangés.
- **Vérification** : mobile `npm run build` 0 erreur, `npm test` 64/64
  (62 avant + 3 nouveaux − 1 retiré du test.each de l'en-tête, qui ne
  couvre plus l'admin sur le tableau de bord) ; serveur `npm run build`
  0 erreur, `npm test` 35/35 (inchangé, aucune modification serveur —
  le Postgres local de la VM avait été arrêté entre la 0.4.0 et cette
  version : réinstallé/redémarré via apt pour faire tourner la suite,
  rôle `koroboro` / base `koroboro_dev` recréés selon docs/POSTGRES.md).
- **Version** : 0.4.1, versionCode 4. iOS `MARKETING_VERSION` reste 1.0
  (inchangée). Comptes de test inchangés.

## D23 — Structure et doublons (2026-12-06, branche `design/structure-et-doublons`, PR #1)

Un sujet = un écran, un bouton par action. Fait sur cette branche :

- **Déconnexion** : voir D27 — le bouton unique « Se déconnecter » est en bas de chaque page pour tous les rôles (la version initiale de la PR mettait un seul bouton dans l'en-tête, ce qui a été changé à la demande d'Issa).
- **Accueil boutiquier** : une seule entrée stock (« Mon inventaire ») ; « Voir mon stock » retiré de la carte Alertes ; galerie photo en double retirée de « Mes performances » ; liste de prix fusionnée dans le bandeau du cycle ; carte « File d'attente » masquée quand elle est vide ; « Revoir le guide » déplacé dans « Ma boutique ». Icône distincte pour « Ma boutique » (⚑).
- **Tableau de bord admin** : « À traiter aujourd'hui » en tête ; le stock en temps réel et les cartes par boutique quittent l'accueil (15 580 px → 3 280 px à 360 px).
- **Onglet Boutiques** : une seule liste, qui fusionne le stock en temps réel et la liste des boutiques ; l'allocation et le détail stock/commandes/crédit sont dans la fiche boutique ; la carte « Diagnostic remonté du terrain » (doublon de « Ce qui lui manque ») est retirée.

Étude de structure complète (cycle hebdo, paliers de franchise, modèle de données cible) : document « Étude — Structure de l'application Koroboro Boutiki ».

## D24 — Un boutiquier ne voit que sa boutique (2026-12-06, demande d'Issa, PR #1)

Un compte boutiquier est rattaché à **une** boutique et n'ouvre que celle-ci ; l'admin voit toutes les boutiques (inventaire, stock, livraisons).

- **Mobile** : l'écran « Choisissez votre boutique » (qui listait les 5 boutiques après la connexion) est supprimé. La connexion ouvre directement la boutique du compte (`COMPTES_TEST[].boutiqueId` en démo, `boutiqueId` de la session serveur sinon). Un compte sans boutique voit un message d'erreur et n'entre pas.
- **Serveur** : un boutiquier sans boutique rattachée n'obtient pas de session (403) et est refusé sur toute l'API (hors santé et authentification) — les filtres « si boutiqueId alors… » ne peuvent plus laisser passer toutes les données. Dans `/api/sync`, les actions `commande`, `credit`, `remboursement`, `stock` et `reception` d'un boutiquier ne visent que sa boutique (403 sinon) ; le cahier de crédit reste écrit par le boutiquier seul.
- **Tests** : serveur 37/37 (2 ajoutés, qui échouent sans le correctif), mobile 67/67.

## D25 — Accueil boutiquier en parcours guidé (2026-12-06, demande d'Issa, PR #1)

L'accueil du boutiquier suit un ordre logique, une étape après l'autre :

1. **Présentation** : boutique, gérant, quartier, niveau (Membre, EXEMPLE), 3 chiffres (produits suivis, commandes en cours, jour de livraison) et la consigne de la semaine en une phrase.
2. **Étape 1 — Mon stock aujourd'hui** : 3 compteurs (En stock / À surveiller / Urgent), puis un graphique en barres **par produit** : partie pleine = stock restant, partie hachurée = quantité à commander, barre entière = objectif de 7 jours (8 produits les plus urgents, « Voir les 16 produits » pour le reste). Un produit non commandable garde son vide en gris. Le mot écrit accompagne toujours la couleur.
3. **Étape 2 — Préparer ma commande** : graphique en barres du **montant à payer par produit** (FCFA, échelle commune, quantité × prix) et le total à payer à la livraison ; « Préparer ma commande » remplit le panier et ouvre le catalogue, où le boutiquier vérifie puis envoie.
4. **Étape 3 — Suivre ma commande** : frise Envoyée → Reçue par Koroboro → En route → Livrée.

**Côté admin** : carte « Nouvelles commandes reçues » en tête du tableau de bord ; « Prendre acte » passe la commande en « Confirmée », et le boutiquier voit « Reçue par Koroboro ».

**Statut « en attente »** : une commande envoyée est désormais `en_attente` (avant : directement `confirmee`, donc l'admin ne la voyait jamais à valider). Serveur : valeur `EN_ATTENTE` ajoutée à `StatutCommande` (migrations `20261206120000` et `20261206120100`, appliquées après les `migrate resolve` de `docs/POSTGRES.md`), statut par défaut des nouvelles commandes, et `POST /api/commandes/:id/prise-en-compte` (admin, idempotent). Les actions admin du mobile restent locales comme avant (pas encore envoyées au serveur).

## D26 — L'admin ajoute des produits depuis l'interface (2026-12-06, demande d'Issa, PR #1)

Onglet admin « Produits » (ex-« Prix ») : bouton **« + Ajouter un produit »** en tête, sans toucher au code.

- **Formulaire** : nom, type (existant ou nouveau), format de livraison, format de vente, prix de vente, prix d'achat (admin seul, marge affichée), ventes estimées par semaine (pour les jours de stock et la quantité suggérée), photo (prise sur le téléphone, réduite à 256 px, ou reprise du catalogue), et **visible par** : toutes les boutiques, ou une sélection de boutiques cochées.
- **Effet** : le produit rejoint aussitôt le catalogue partagé (`lib/catalogue.ts`, sauvegardé sur l'appareil) ; le boutiquier ne voit que les produits ouverts à sa boutique (catalogue, stock, graphiques, commande), avec la pastille « Nouveau — pas encore en stock ». Les tableaux admin (performance, inventaire, alertes) ne comptent un produit que pour les boutiques qui l'ont.
- **Serveur** : colonnes `Produit.boutiques` (JSON d'ids, null = toutes) et `Produit.ventesSemaine` (migration `20261206130000`). Ajout par `POST /api/produits` ou par l'action de synchronisation `produit` (admin seul, 403 sinon, idempotente) ; le prix entre dans la liste en vigueur. `/api/produits`, `/api/prix`, `/api/sync/pull`, l'inventaire et la création de commande filtrent pour le boutiquier (commande d'un produit réservé à une autre boutique → 403).
- **Liste** : une ligne compacte par produit (photo, prix publié, marge, pastilles « Toutes les boutiques » / « Boutiques : … », « Ajouté par l'admin », « Rupture », « Brouillon modifié »), recherche et filtres par type ; prix et rupture s'ouvrent au toucher.
- **Pas encore** : modifier ou retirer un produit après coup (seuls prix et rupture se changent), changer sa liste de boutiques.
- **Tests** : serveur 40/40, mobile 73/73 (comptes de la branche PR #1 avant fusion finale).

## D27 — « Se déconnecter » en bas de chaque page (2026-12-06, demande d'Issa, PR #1)

« Se déconnecter » quitte l'en-tête et passe **en bas de chaque page**, juste au-dessus de la barre de navigation, une seule fois et pour tous les rôles. L'en-tête ne garde que le logo et le nom. Le bouton reprend le style de D22 (gros bouton rouge, 56 dp, un appui, hors ligne) et remplace le bouton du bas propre au tableau de bord admin : un seul « Se déconnecter » par écran, partout — le tableau de bord admin n'a donc ni bouton en haut, ni bouton propre en bas de sa carte, mais le bouton unique du pied de page.
## D28 — Version 0.4.2 : fusion finale de la PR #1 (2026-12-06)

Fusion locale de la PR #1 (branche `design/structure-et-doublons`, tête
gelée `e14356d`, 10 commits) dans `main` 0.4.1, avec l'autorisation
explicite d'Issa de fusionner et tester le code sur la machine.

- **Conflits résolus (4)** : `DECISIONS.md`, `App.tsx`, `Admin.tsx`,
  `fonctionnel.test.tsx`. `App.tsx` : l'en-tête ne porte plus aucun
  bouton (côté PR) ; `Admin.tsx` : la prise en compte `prendreActe`
  (côté PR) rejoint le code 0.4.1, carte « Commandes par boutique »
  conservée ; `DECISIONS.md` : D22 (0.4.1) conservée, entrées PR
  renumérotées D23–D27 (le second « D25 » de la PR, sur l'ajout de
  produits, devient D26, et la déconnexion en bas de page devient D27),
  la mention « un seul bouton dans l'en-tête » de la D23 initiale étant
  corrigée pour le comportement réel fusionné ; tests : le test
  d'en-tête prend la version PR (4 rôles, nom générique), le
  comportement fusionné étant couvert par le test v0.5.0 (un seul
  bouton, en bas, dans le pied de page).
- **Déconnexion** : un seul « Se déconnecter » par écran, en bas de
  page (pied de page de `App.tsx`, gros bouton rouge 56 dp), pour tous
  les rôles — le tableau de bord admin n'a donc ni bouton en haut, ni
  bouton propre en bas de sa carte. Vérifié : aucun écran ne montre
  deux boutons, aucun n'en montre zéro.
- **Contenu fusionné** : accès boutiquier cloisonné (D24), parcours
  guidé + graphiques par produit (D25), ajout de produits par l'admin
  (D26), statut `en_attente` + prise en compte (D25), nettoyage des
  accueils et « À traiter » (D23), déconnexion en bas (D27).
- **Migrations** : `20261206120000` (valeur `EN_ATTENTE`), `20261206120100`
  (défaut `EN_ATTENTE`), `20261206130000` (colonnes `Produit.boutiques`,
  `Produit.ventesSemaine`) — additives, existants inchangés. Sur un
  serveur hébergé, appliquer après la fusion :
  `npx prisma migrate deploy`. Aucun serveur hébergé pour l'instant ;
  la démo hors ligne (APK) n'est pas concernée.
- **Vérification** : mobile `npm run build` 0 erreur, `npm test` 79/79 ;
  serveur `npm run build` 0 erreur, `npm test` 40/40 (Postgres local ;
  rôle `koroboro` / base `koroboro_dev` recréés dans la VM, mot de passe
  `koroboro`, `DATABASE_URL` locale mise en forme canonique sans
  guillemets). Grep : « Commandes du jour » 0 occurrence,
  « Commandes par boutique » présent, « Choisissez votre boutique » 0
  occurrence.
- **Version** : 0.4.2, versionCode 5. Tag de release : `v0.4.2-android`.

## D29 — Phase 2 : modifier toute la fiche d'un produit, le retirer, le remettre (2026-12-06, demande d'Issa, PR #2)

Dans l'onglet admin « Produits », chaque produit ouvert propose maintenant, en plus des prix et de la rupture :

- **« Modifier la fiche »** : nom, type, format livré, format vendu, ventes estimées par semaine, photo et boutiques qui le voient (toutes ou une sélection). Vaut pour les produits de départ comme pour ceux ajoutés par l'admin. Refus clair si le nom est déjà pris. Les **prix** restent dans le brouillon puis la publication datée et journalisée (règle CDC n° 6), juste au-dessus dans la même carte.
- **« Retirer du catalogue »**, avec confirmation sur place (« Oui, retirer » / « Non, garder ») : le produit disparaît pour toutes les boutiques (catalogue, stock, commande) ; les commandes passées gardent leurs lignes. Une carte « Produits retirés » permet de le **remettre**.
- **Mobile** : modifications et retraits sauvegardés sur l'appareil (`koroboro-boutiki-catalogue-modifs-v1`) et envoyés par la file de synchronisation (actions `produit_modif`, `produit_retrait`).
- **Serveur** : `PATCH /api/produits/:id` et `POST /api/produits/:id/retrait` (`{ retire: false }` pour remettre), mêmes actions en synchro ; admin seul (403 sinon). Retrait = `actif = false`, rien n'est effacé ; un produit retiré n'est plus servi (`/api/produits`, `/api/prix`, `/api/sync/pull`, inventaire) ni commandable (409).
- **Limite connue** : un autre téléphone admin ne reçoit pas encore les modifications ni les retraits faits ailleurs (le tirage n'ajoute que les produits nouveaux).
- **Tests** : serveur 42/42, mobile 85/85 — vérifiés par Muse sur l'arbre fusionné avec main 0.4.3 (2026-12-06, Postgres 16 local ; mobile vitest 85/85, serveur node --test 42/42, dont les 2 tests phase 2).
- **Version** : 0.4.4, versionCode 7. Tag de release : `v0.4.4-android`.

## D30 — Espace admin : refonte design pro (2026-12-06, demande d'Issa)

Demande d'Issa : l'espace admin doit ressembler à un vrai outil de gestion,
présentable à un homme d'affaires malien — « très parfait et créatif », pas
amateur. Refonte visuelle uniquement (design, pas de fonctionnel), sur
toutes les plateformes : le code est web partagé (React + Vite + Capacitor),
la même build sert Android et iOS (`npx cap sync`) — pas de version web
iPhone, refusée par Issa (D20).

- **Numérotation** : cette entrée est D30 parce que la PR #2 (phase 2,
  modification complète + retrait des produits, branche
  `phase2/produits-modifier-retirer`, tête `9d2e82f`) prendra D29 à sa
  fusion — son entrée « D26 — Phase 2 » doit être renumérotée D29 (voir
  rapport de vérification PR #2 du 2026-12-06). Ordre décidé par Issa le
  2026-12-06 : « On attend le redesign, on rebase après » — le design
  part d'abord (sur main 0.4.2), la PR #2 est rebasée une fois sur
  l'admin redesigné, après que le design a atterri. Ne pas fusionner ni
  rebaser la PR #2 avant.
- **Ce qui change (visuel seulement)** : fond papier chaud `#f7f5f0` sur
  les écrans admin ; chaque titre d'écran devient un bandeau héro vert
  profond dégradé, liseré or, sur-titre « ESPACE ADMIN » (en CSS `::before`,
  aucun texte ajouté au DOM) et décor bogolan discret en filigrane ;
  cartes blanches à ombre douce, liseré vert, liseré or sur les cartes
  prioritaires (« À traiter aujourd'hui », « Commandes par boutique »,
  santé du stock) ; titres de section avec pastille or ; KPI en cartes à
  liseré or, libellé en petites capitales, valeur 30 px ; lignes
  « Commandes par boutique » aérées, total réseau en fond vert clair ;
  lignes de stock à vignettes 48 px ; boutons secondaires blancs à
  bordure verte. Identité conservée : vert profond `#14532d`, or `#f59e0b`,
  logo officiel inchangé.
- **Implémentation** : tout le visuel est scopé sous `.espace-admin`
  (racine de chaque écran admin) dans `apps/mobile/src/theme.css` (section
  « Espace admin — design pro ») ; `apps/mobile/src/screens/Admin.tsx` ne
  reçoit que des ajouts de noms de classe (18 remplacements, vérifiés un
  par un) ; `AdminCatalogue.tsx` n'est pas touché ; `App.tsx` (en-tête,
  pied de page, déconnexion) n'est pas touché. Les styles en ligne du
  composant `Kpi` et des blocs « Stock en temps réel » sont déplacés en
  classes CSS, valeurs identiques.
- **Garanties** : aucun texte, aucune donnée, aucune action, aucun flux
  modifié ; « Commandes par boutique » par boutique conservée, aucun
  retour du total global « Commandes du jour » ; exactement UN bouton
  « Se déconnecter » (gros bouton rouge du pied de page, tous rôles) ;
  démo hors ligne inchangée (aucune URL serveur, paiements simulés,
  WhatsApp en liens wa.me). Tests : mobile 79/79, serveur 40/40.
- **Plateformes (connexion + fonctionnement)** : la connexion admin
  (e-mail seul `admin@koroboro.example`, code 1234, session 7 jours en
  `localStorage`) et tous les flux admin (tableau de bord, « Prendre
  acte », catalogue et ajout de produit, allocations, déconnexion unique)
  sont du code web partagé, sans appel natif — la même build `dist/`
  est copiée par `cap sync` dans Android et iOS (vérifié : le CSS
  compilé contient 29 occurrences de `espace-admin` des deux côtés).
  Vérification navigateur réel à 360 px (login admin, prise en compte,
  ajout de produit, allocation, déconnexion + reconnexion) : voir le
  rapport de contrôle visuel dans `koroboro-boutiki-admin-design/
  visual-check/` (32 captures ; 2 défauts trouvés et corrigés :
  débordement Finances J+90 — `flex-wrap` des lignes admin ;
  titre héro « Fournisseurs & litiges » — padding droit 76 px ;
  revérifiés 360 px / 0 débordement dans `visual-check/recheck-fixes/`).
  iOS : pas de Mac ni de compte Apple Developer — pas de compilation
  Xcode ni de test sur appareil ; restent impossibles tant que le
  compte Apple Developer n'existe pas (D20). Police système
  (San Francisco iOS / Roboto Android), safe-area via
  `env(safe-area-inset-bottom)`, tap-highlight iOS neutralisé dans
  l'espace admin.
- **Version** : 0.4.3, versionCode 6. Tag de release : `v0.4.3-android` (décision d'Issa le 2026-12-06 : le design sort seul en 0.4.3 ; la 0.5.0 combinée PR #2 + design n'est plus d'actualité — la PR #2 sera rebasée après et prendra le numéro suivant).

## D31 — Tableau de bord admin : fiabilisation du flux produit + graphiques « Ventes & stock » (2026-12-07, demande d'Issa)

Demande d'Issa (2026-12-07) : retravailler la partie Admin, en priorité
l'ajout de produits — ciblage par boutique, toutes les informations
nécessaires, produit visible sur la plateforme du boutiquier y compris
dans les visualisations, avec son statut. Analyse préalable :
`koroboro-boutiki-admin-graphs/analyse-ajout-produit-admin.md` (8 manques
priorisés) et `ANALYSE-ET-PROPOSITION.md` (vues A + E + D). Décisions
d'Issa avant construction : stock de départ par bouton vers l'allocation
(n° 1), prix par boutique PLUS TARD (n° 2), statut « Nouveau » jusqu'à la
première réception en boutique (n° 5), ordre en deux étapes 0.5.0 puis
0.6.0 (n° 7). Les décisions n° 3 (ajout en masse), n° 4 (champs
supplémentaires) et n° 6 (variantes) restent ouvertes pour la 0.6.0.

- **Statut « Nouveau » unifié (A4, P0)** : le cas `ajouteParAdmin &&
  stock 0` est appliqué dans `pastilleStockBoutique` (`data/admin.ts`,
  comme `pastilleStock` côté boutiquier) ; un produit « Nouveau » ne
  compte plus comme une rupture dans `performanceBoutique`, dans
  `inventaireBoutique` ni dans `alertesRuptureParQuartier` (il y passe
  en « à surveiller ») ; il reste compté en alerte (ambre) — dans
  l'anneau il tombe donc en « À surveiller », pas en « En stock ».
  `pastilleStockBoutique` ne dit plus « En stock · Infinity jours »
  quand un produit n'a aucune vente estimée. `stockPourAdmin`
  (`Admin.tsx`) renvoie 0 (et non null) pour un produit ajouté par
  l'admin et visible par la boutique : la fiche boutique affiche elle
  aussi « Nouveau — pas encore en stock », et le produit figure dans
  les recommandations d'allocation de chaque boutique concernée.
- **Anneau « Santé du stock » (A5)** : le dénominateur n'est plus 16
  codé en dur mais `PRODUITS.length` filtré par `estVisible`, par
  boutique.
- **Validations alignées (A9, P1)** : prix de vente ≥ 1 000 FCFA
  partout (ajout mobile `verifierNouveauProduit`, serveur
  `creerProduit`, publication — qui l'exigeait déjà), prix d'achat
  strictement inférieur au prix de vente partout (mobile : `>=`
  refusé ; serveur : déjà strict), nom ≥ 3 lettres partout (mobile
  déjà, serveur `creerProduit` / `modifierProduit` : 2 → 3).
- **Confirmation par boutique + stock de départ (A7, C1)** : après
  l'ajout, une carte récapitulative liste les boutiques concernées
  avec l'état « Nouveau — pas encore en stock » et un bouton
  « Allouer le stock de départ » (ouvre la fiche de la première
  boutique concernée, onglet Boutiques, formulaire d'allocation
  pré-rempli avec la quantité suggérée) ; raccourci
  « + Ajouter un produit » dans « À traiter aujourd'hui » (ouvre
  l'onglet Produits, formulaire ouvert) ; filtre « Voir comme »
  (Toutes / #104 / #105 / …) dans le catalogue. Intentions de
  navigation ponctuelles dans `App.tsx` (une seule utilisation
  chacune, consommées au montage).
- **Correctif `quantiteRecommandee` (A12)** : la quantité recommandée
  utilise la consommation propre à chaque boutique
  (`joursRestantsBoutique` / `ventes14jPour`) au lieu de celle de B104 ;
  la signature devient `quantiteRecommandee(boutiqueId, produit,
  stock)` (deux appels mis à jour : fiche boutique, tournées).
  Commentaires `v0.5.0` → `0.4.2` (`AdminCatalogue.tsx`,
  `lib/catalogue.ts`, `server/src/lib/catalogue.ts`) (C11).
- **Nouvelle section « Ventes & stock »** (tableau de bord, composant
  `GraphiquesAdmin`, helpers purs `lib/graphiques-admin.ts`) : 3 vues en
  barres horizontales — A « Par boutique » (ventes 14 j, classées,
  bascule FCFA/unités, total réseau), E « Par produit » (réseau,
  classées, détail par boutique au tap), D « Stock par boutique »
  (petits multiples, top 5 urgents, barre = jours de stock restants,
  couleur = alerte, quantité à commander) — vue par défaut : D. La
  carte « Ventes détail » est remplacée par cette section ; l'anneau
  « Santé du stock » est conservé. Aucune donnée nouvelle (mêmes
  helpers et mêmes données EXEMPLE).
- **Garanties** : « Commandes par boutique » par boutique conservée ;
  un seul bouton « Se déconnecter » ; admin e-mail seul ; paiements
  simulés étiquetés ; démo hors ligne inchangée (un produit ajouté sur
  un téléphone n'atteint pas les autres sans serveur hébergé).
- **Tests** : mobile 97/97 (85 de base + 12 nouveaux), serveur 43/43
  (42 de base + 1 nouveau), build web 0 erreur.
- **Version** : 0.5.0, versionCode 8. Tag de release : `v0.5.0-android`.

## D32 — Plateforme Livreur : tournée, livraison partielle, caisse, historique, guide (2026-12-08, demande d'Issa)

**Contexte :** Issa a demandé de travailler la plateforme Livreur en parallèle
du redesign Boutiquier. Audit du parcours livreur (spec v2 §4.3, L01–L06) :
la tournée affichait tous les arrêts dépliés avec leurs formulaires complets
sur une seule page très longue, sans adresse ni téléphone par arrêt, sans
bouton « Appeler », avec les allocations de tous les livreurs et de tous les
jours ; une livraison partielle (produit manquant / abîmé) n'avait pas de
parcours — le livreur devait soit tout confirmer, soit signaler un problème
qui bloquait la livraison ; la caisse n'avait pas de remise des espèces à
l'admin ; l'historique était figé (graine EXEMPLE) et la tournée terminée
disparaissait ; le livreur n'avait pas de guide de première ouverture.

**Décision :** améliorations de développement 0.6.0, dans la copie de travail
`koroboro-boutiki-livreur-060-staging` (arbre 0.5.0 vérifié, main 3bdac08).
Aucun upload GitHub, aucune PR — la mise en ligne attend la revue d'Issa
(et la vérification du travail de Claude sur le repo).

- **Tournée : liste compacte + détail d'arrêt (L01/L02)** : un arrêt à la
  fois — la liste montre le statut, le montant et l'adresse ; le détail
  s'ouvre au tap (« Ouvrir l'arrêt » / « Voir le détail ») avec les
  produits, l'encaissement et le signalement. Barre de progression
  (« X arrêt(s) sur Y livré(s) ») et pastille « Prochain arrêt » sur le
  premier arrêt non résolu. Total de la tournée affiché en grand.
- **Adresse + téléphone + « Appeler » (L01)** : chaque boutique a une
  adresse descriptive EXEMPLE (`Boutique.adresse` — « Près du marché de… »)
  affichée sur l'arrêt, et un lien `tel:+223…` vers son téléphone EXEMPLE.
- **Allocations filtrées** : le livreur ne voit que SES allocations, pour
  la tournée du jour (même livreur, même jour) — plus celles des autres
  livreurs ni des autres jours.
- **Livraison partielle (L02/L06)** : chaque produit est vérifié
  (Livré / Manquant / Abîmé, bouton « Tout livré ») ; seuls les produits
  livrés sont encaissés (valeur livrée = Σ prix × quantité des lignes
  livrées) ; un signalement part automatiquement à l'admin pour les
  produits non livrés (motif « Produit manquant » ou « Colis abîmé »).
  Charge `livraison` : `montantEncaisse` = valeur livrée et
  `motifEcart` = « Produit manquant » par défaut (requis côté serveur
  quand le montant diffère du total) — la règle 422 existante est
  respectée, aucun changement serveur.
- **Signalement en grandes cartes (L03)** : les 8 motifs sont des boutons
  à toucher (plus de menu déroulant), avec la précision en texte.
  Photo : toujours impossible dans cette maquette (prise de photo avec
  l'appareil = phase suivante).
- **Caisse : remise des espèces (L02)** : bouton « J'ai remis les espèces
  à l'admin » avec le montant, le reste à remettre et l'historique des
  remises du jour. Action locale `remise_caisse` (sans charge serveur —
  aucun endpoint de remise côté serveur) ; la remise n'est visible que
  sur ce téléphone tant qu'il n'y a pas de serveur hébergé.
- **Historique réel (L04)** : la tournée terminée est archivée
  (`tourneesPassees` dans l'état local, persisté) et apparaît dans
  l'historique avec son détail (arrêts, montants, problèmes) ; total du
  mois en haut ; détail d'une tournée au tap.
- **Guide du livreur** : 3 écrans à la première ouverture (tournée,
  livrer/encaisser, signaler/remettre), re-voyable depuis l'onglet
  « File » (« Revoir le guide du livreur »).
- **Garanties** : « Commandes par boutique » conservée ; un seul bouton
  « Se déconnecter » ; le livreur ne voit toujours ni les prix d'achat,
  ni les marges, ni les cahiers de crédit ; paiements simulés étiquetés ;
  démo hors ligne inchangée.
- **Tests** : mobile 109/109 (97 de base + 12 nouveaux), serveur 44/44
  (43 de base + 1 nouveau : livraison partielle acceptée côté serveur),
  build web 0 erreur.
- **Version** : 0.6.0, versionCode 9. Tag de release prévu : `v0.6.0-android`
  (après revue d'Issa).

## D33 — Design v2 « Comptoir » — PARTIE A : thème + coque app, boutiquier 0.7.0 (2026-12-08, demande d'Issa)

**Contexte :** le redesign boutiquier v2 PRO (« Comptoir ») a été livré comme
prototype interactif (`koroboro-boutiki-boutiquier-design/prototype-v2.html`,
DESIGN-SYSTEM.md §12, ANALYSE-ET-PROPOSITION.md §8) : Plus Jakarta Sans,
fond Mali animé, zone sûre corrigée, bottom sheets, nouvelles classes de
composants. La PARTIE A porte le thème et la coque dans l'app ; la PARTIE B
(écrans boutiquier, autre agent, en parallèle) utilise les classes définies
ici telles quelles. Arbre de travail `koroboro-boutiki-design-v2-070-staging`
(copie 0.6.0 livreur). Aucun upload GitHub, aucune PR — la mise en ligne
attend la revue d'Issa (et la vérification du travail de Claude sur le repo).

**Décision :** implémentation 0.7.0, thème + coque seulement — aucun écran
`apps/mobile/src/screens/*.tsx` touché, aucun changement `server/`, aucun
test modifié.

- **Police** : `plus-jakarta-sans.woff2` (27 Ko, embarqué, hors ligne)
  copié dans `apps/mobile/public/fonts/`, `@font-face` dans `theme.css`
  (url `/fonts/plus-jakarta-sans.woff2`). Police scopée à
  `.espace-boutiquier` : l'admin D30, le livreur et l'animateur gardent la
  police système. Chiffres tabulaires (`tabular-nums`) sur montants et
  quantités ; fond papier `#FBF8F1` sous `.espace-boutiquier`.
- **Tokens v2** (scopés boutiquier) : `--papier #FBF8F1`, `--or #D97706`,
  `--vert-doux #F0FDF4`, 4 ombres (`--ombre`, `--ombre-md`, `--ombre-forte`,
  `--ombre-flottante`), rayons `--r-lg 26px` / `--r-sm 12px`.
- **Contrat de classes** (nouvelles, pour la PARTIE B) : `.tiroir`,
  `.tiroir-montant`, `.carte-matin`, `.carte-matin-numero`, `.jauge`,
  `.jauge-remplissage`, `.jauge-ok`, `.jauge-ambre`, `.jauge-rouge`,
  `.grille-tuiles`, `.tuile`, `.tuile-choisie`, `.compteur`, `.compteur-btn`,
  `.compteur-valeur`, `.actions-rapides`, `.action-rapide`, `.feuille`,
  `.voile`, `.feuille-poignee`, `.etat-vide`, `.toast`, `.pastille-nouveau`
  (bordure pointillée or), `.bandeau-simulation` (noir/or), `.code-cases`,
  `.code-case`, `.carte-client`, `.avatar-client`, `.panier-collant`,
  `.progression`, `.barre-progression`, `.gros-caracteres` (corps 18 px,
  titres 29 px, boutons 19 px). Toutes définies ; les formes imbriquées du
  prototype (`.tiroir .montant`, `.tuile.choisie`, `.compteur button`,
  `.code-chiffres input`…) sont stylées aussi, en alias.
- **Zone sûre (bug v2, ANALYSE §8.1)** : le prototype corrigeait le bug avec
  une barre de statut simulée de 48 px en flux normal dans son cadre
  téléphone — impossible dans la vraie app, qui n'a pas de fausse barre.
  Ici `.entete-app` prend `padding-top: calc(10px +
  env(safe-area-inset-top, 0px))` ; `index.html` a déjà
  `viewport-fit=cover`. Sur un appareil sans encoche l'inset vaut 0 et le
  10 px de respiration reste ; rien ne peut passer sous la barre de statut
  du système.
- **Fond Mali (ANALYSE §8.2)** : les 3 couches SVG data-URI du prototype
  (bogolan losanges verts, indigo vagues bleues, Dogon zigzags ocre,
  opacité ~7 %) sont reprises à l'identique, mais en `position: fixed` sur
  la fenêtre (le prototype les avait en `absolute` dans le cadre 390×824) ;
  2 médaillons (`.medaillon`, rotation 140 s / 170 s), lueur ambre/indigo,
  dérive lente 70–95 s, frise bogolan 26 s. Parallaxe au scroll (facteurs
  0,05 / 0,10 / 0,15, `requestAnimationFrame`, `transform` uniquement) et
  onde dorée au tap (`.onde`, 0,7 s, `pointerdown`) — rendus seulement quand
  `role === 'boutiquier'`. `prefers-reduced-motion` coupe tout. Les cartes
  restent blanches et opaques.
- **En-tête cliquable** : logo + nom ramènent à l'accueil du rôle
  (`setOnglet('accueil')` + `setDetail(null)`), tous rôles.
- **Déconnexion en bottom sheet** : nouveau composant `Feuille` dans
  `components/ui.tsx` (voile + feuille + poignée, « Oui, se déconnecter »
  rouge + « Annuler ») ; le bouton du pied (texte « Se déconnecter »
  inchangé) ouvre la feuille, la confirmation appelle la déconnexion
  existante. Un seul bouton « Se déconnecter » dans le pied (D27 conservé).
- **Gros caractères** : `main.tsx` applique `gros-caracteres` sur
  `document.documentElement` au démarrage si `localStorage
  'koroboro-gros-caracteres' === '1'` (réglage posé par « Ma boutique »,
  PARTIE B).
- **Écarts au contrat de classes** : `.panier-collant` et `.progression` /
  `.barre-progression` n'existent pas dans le prototype (le prototype
  montre le récapitulatif du panier en carte verte en bas de l'écran panier
  et utilise `.barre-progres` + `<i>`) — ils sont définis ici dans le même
  langage visuel (panier collant vert, piste 8 px) ; `.pastille-nouveau`
  utilise une bordure pointillée or `#D97706` (le prototype mettait
  `#92400e`) ; les médaillons/lueur/onde du prototype s'appelaient
  `.fm-medaillon` / `.fm-lueur` / `.ondes` — les noms du contrat
  (`.medaillon`, `.lueur`, `.onde`) sont utilisés, les anciens noms restent
  en alias CSS. La « respiration » du fond au changement d'écran (`.respire`,
  950 ms) est définie en CSS mais non déclenchée (PARTIE B, si besoin).
- **Garanties** : aucune classe existante renommée ; styles admin
  (`.espace-admin`), livreur, animateur inchangés ; démo hors ligne
  inchangée ; paiements simulés étiquetés.
- **Tests** : typecheck `tsc --noEmit` 0 erreur (les tests existants ne
  sont pas modifiés ; le build final est fait par le parent).
- **Version** : 0.7.0, versionCode 10. Tag de release prévu : `v0.7.0-android`
  (après revue d'Issa).

## D34 — Plateforme Admin : tableau de bord réseau façon SerQ (2026-12-08, demande d'Issa)

Demande d'Issa (message + image de référence SerQ, 2026-12-08) : retravailler
la plateforme admin en parallèle — plus de fonctionnalités et de capacités
pour gérer et visualiser facilement, et une amélioration considérable de
l'interface comme celle de l'image (dashboard SerQ : navigation latérale,
cartes KPI avec tendances, graphique de tendances, donut, filtres, tableaux
propres ; app mobile avec hero, catégories, navigation basse à bouton
central). Instruction générale d'Issa : « Ajoutez tout ce qui est logique,
normal et opérable » — ne pas bloquer sur les choix en attente ; les vraies
informations (vrais noms, produits, prix) seront collectées plus tard.

- **Tableau de bord réseau (nouveau)** : filtre par quartier (Tous /
  Kalaban Coura / Sébénikoro / Badalabougou) en puces sous le titre — tout
  le tableau de bord suit le filtre (KPI, « Commandes par boutique »,
  anneau « Santé du stock », section « Ventes & stock », alertes). Le
  filtre ne fait que découper les mêmes données EXEMPLE.
- **KPI repensés façon SerQ** : pastille icône, valeur 26 px, liseré coloré
  par ton (vert / or / rouge / bleu) ; 2 nouvelles cartes : « Ventes 14 j
  — Total réseau » (FCFA + unités) et « Crédit clients dû » (total réseau
  + nombre de clients). Les 5 KPI existants sont conservés.
- **Nouvelle section « Vue réseau »** (composant `VueReseauAdmin`,
  helpers purs `lib/tableau-bord-admin.ts`) : donut « Ventes par type de
  produit — 14 jours » (SVG, même patron que l'anneau), barre empilée
  « Commandes par statut » (7 statuts, légende avec effectifs),
  classement « Top boutiques » (ventes 14 j, rang 1/2/3 doré), bouton
  « Partager le récapitulatif réseau » (texte court à copier pour
  WhatsApp, mêmes chiffres que le tableau de bord — pas d'envoi direct,
  comme le bon de préparation).
- **Cartes de pilotage** (composant `CartesPilotageAdmin`) : tournée du
  jour (arrêts livrés/total, montants), crédit clients (total réseau, plus
  gros dû), équipe terrain (visites animateur à faire, diagnostics
  remontés) — avec boutons vers Tournées, Finances, Notifications.
- **Bouton d'action central « + »** dans la navigation basse admin
  (façon « Quick Book » SerQ, cercle or surélevé, admin seulement) : ouvre
  directement le formulaire « Ajouter un produit » (même intention que le
  raccourci du tableau de bord, 0.5.0).
- **Bouton « Voir les dossiers en attente »** dans « À traiter
  aujourd'hui » quand une boutique est en attente (B112).
- **Décision d'Issa (2026-12-08)** : les produits « Nouveau » restent
  commandables (comportement inchangé de l'app ; le prototype disait
  qu'ils ne se commandent pas — tranché par Issa en faveur de la
  commande).
- **Correction** : id de tournée en double corrigé — tournée du jour
  `T-2026-12-12` (Samedi 12 déc. 2026), tournée passée `T-2026-12-05` ;
  le test d'archive attend désormais `T-2026-12-12`.
- **Choix notés (instruction « logique, normal et opérable »)** : pas de
  filtre de période 7 j / 30 j — les données EXEMPLE ne couvrent que
  14 jours, une tendance hebdomadaire serait inventée ; pas de recherche
  dans l'onglet Boutiques (5 boutiques seulement — le filtre quartier du
  tableau de bord suffit) ; le donut par type et le classement utilisent
  les ventes 14 j existantes, aucune donnée nouvelle.
- **Garanties** : identité D30 conservée (bandeau vert + « ESPACE ADMIN »
  doré, frise bogolan, papier chaud) ; « Commandes par boutique » par
  boutique conservée ; le seul total réseau s'appelle « Total réseau » ;
  un seul bouton « Se déconnecter » ; démo hors ligne inchangée ;
  paiements simulés étiquetés ; admin, livreur, animateur et boutiquier
  hors tableau de bord inchangés (le bouton central est admin seulement).
- **Tests** : mobile 124/124 (117 + 7 nouveaux : helpers, vue réseau,
  filtre quartier, récapitulatif, bouton central), serveur 44/44, build
  web 0 erreur.
- **Version** : 0.8.0, versionCode 11. Tag de release prévu : `v0.8.0-android`
  (après revue d'Issa).

## D35 — Paiements + promotions (2026-12-08, demande d'Issa)

Demande d'Issa (2026-12-08) : intégrer les moyens de paiement sur chaque
opération qui en demande ; donner au boutiquier l'option d'enregistrer sa
carte bancaire et ses comptes Orange Money, Mobicash, Wave ; l'admin doit
avoir un accès sécurisé à ces informations enregistrées (masquées) et
recevoir les paiements de commandes sur le compte de l'entreprise ;
enregistrer toutes les transactions en détail et de façon sécurisée ;
promotions sur les produits, choisies par l'admin et visibles dans les
listes de commande. Architecture complète : `PAIEMENTS-ARCHITECTURE.md`.

- **Promotions (moteur)** : l'admin crée une promotion (produit, remise
  en % de 1 à 90 ou montant fixe ≥ 100 FCFA et inférieur au prix, période
  de validité) ; elle s'applique au catalogue, au panier et à la
  confirmation. Le serveur recalcule les prix remisés à la création de la
  commande (source de vérité) et stocke sous-total, remise et promotions
  appliquées ; le minimum de commande (20 000 FCFA, EXEMPLE) s'applique
  au total remisé. La plus grosse remise gagne en cas de chevauchement ;
  un produit n'est jamais gratuit (remise fixe < prix, prix final ≥ 1).
- **Moyens de paiement enregistrés** : le boutiquier enregistre Orange
  Money, Moov Money, Wave (numéro malien à 8 chiffres) et carte bancaire
  (Luhn, réseau Visa/Mastercard détecté, expiration MM/AA ; **jamais de
  CVV ni de code PIN demandé**). Seul l'affichage masqué est conservé
  (`+223 ••• •• 01`, carte `•••• 1234`) : le numéro complet n'entre
  jamais dans l'app, la base ni la file de synchro ; le serveur refuse
  toute donnée brute (numéro, PIN, CVV) avec 422, et le schéma ne
  possède aucune colonne pour la stocker. La tokenisation carte reste
  côté prestataire de paiement, en production seulement.
- **Vue admin « Paiements & registre »** : moyens enregistrés par
  boutique (masqués), vue de règlement (totaux reçus par moyen et par
  boutique), registre des transactions (référence, type, boutique,
  moyen, montant, statut, horodatage, journal d'audit). Références :
  `TRX-<commandeId>` (paiement de commande), `TRX-LIV-<commandeId>`
  (encaissement à la livraison), `TRX-RC-<id>` (remise d'espèces),
  `TRX-RMB-<id>` (remboursement de crédit). Le journal s'enrichit à
  chaque étape (création puis initiation du paiement) sans doublon.
- **Carte bancaire, 5ᵉ moyen** : ajoutée partout (commande, paiement,
  livraison, finances admin) derrière l'adaptateur de simulation,
  étiquetée SIMULATION comme les autres moyens.
- **Confidentialité (APDP)** : le registre ne porte jamais de nom de
  client — le cahier de crédit reste 100 % privé (boutique + montant
  seulement) ; le remboursement de crédit est tracé sans nom.
- **Promotions admin local-first (écart délibéré, à valider par Issa)** :
  contrairement à la règle stricte « admin en ligne seulement » appliquée
  aux coûts, la création d'une promotion est d'abord locale (la démo
  fonctionne sans serveur) puis poussée au serveur au mieux (best-effort
  POST/PATCH, avec une note si le serveur ne répond pas). Le serveur
  reste la source de vérité au moment de la commande.
- **Recommandation fournisseurs (recherche vérifiée, voir
  `PAIEMENTS-ARCHITECTURE.md`)** : **CinetPay en premier** (Orange +
  Moov + carte en une seule intégration), puis Wave direct (ou Kori si
  ses frais sont compétitifs), puis Orange direct, Moov direct en
  dernier (aucun portail développeur public trouvé). Aucune clé réelle
  n'est inventée : les appels réels restent derrière le fournisseur
  « simulé » étiqueté SIMULATION tant qu'Issa n'a pas fourni les comptes
  marchands et les clés.
- **Tests** : mobile 145/145 (124 + 21 nouveaux : moteur de promotions,
  masquage/Luhn, enregistrement masqué, registre, écrans admin),
  serveur 52/52 (44 + 8 nouveaux : promotions CRUD + validation,
  moyens masqués + 422, carte SIMULATION, registre, pull promotions),
  build web 0 erreur.
- **Version** : 0.9.0, versionCode 12. Tag de release prévu :
  `v0.9.0-android` (après revue d'Issa).

## D36 — Page détail produit boutiquier (0.9.0, 2026-12-08, bug signalé par Issa + graphique hebdo)

- **Bug** : dans « Mon inventaire », « Voir le détail » ne semblait rien ouvrir. Cause : le bouton mettait à jour un état local et `<DetailInventaire>` était rendu EN LIGNE à la fin de la liste des produits — sur téléphone le panneau apparaissait tout en bas, invisible sans faire défiler toute la liste. Capture d'Issa : cartes Thé Achoura, Huile Dinor 20 L, Lait Nido 2,5 kg.
- **Correction** : « Voir le détail » (carte ou bouton) ouvre une VRAIE PAGE plein écran (`detail-produit`, même patron que les vues de détail B09/B14/B16/B20–B26, bouton « ← Retour à l'inventaire ») ; le panneau en ligne est supprimé.
- **Contenu de la page** : stock actuel (quantité, jauge, jours restants, quantité suggérée, péremption, seuils) ; ventes (aujourd'hui, 14 jours, quantité restante) ; achat (dernières commandes du produit : n°, date, quantité, prix unitaire, total, grossiste, statut, paiement) ; livraison (trace : commande → livreur + statut + date, réceptions avec date) ; graphique « Ventes par semaine » (8 semaines, barres verticales CSS seules, même langage que les graphiques admin, semaine en cours en or, semaine la plus forte, tendance hausse/baisse/stable).
- **Graphique hebdo — honnêteté des données** : les données EXEMPLE ne contiennent pas de relevés hebdomadaires bruts. La répartition est une ESTIMATION déterministe calculée à partir des ventes 14 jours (`ventesHebdoPour`, data/admin.ts), étiquetée comme telle à l'écran ; les 2 dernières semaines totalisent exactement les ventes 14 jours, donc le graphique est cohérent avec les chiffres de la page. D34 rappelait qu'une tendance hebdomadaire serait inventée : ici elle est affichée comme estimation, jamais comme des relevés réels (demande explicite d'Issa).
- **Tous les produits, y compris les nouveaux (précision d'Issa)** : rien n'est codé en dur par produit — tout est calculé à partir des données du magasin pour le produit affiché. Un produit ajouté par l'admin depuis l'interface a sa page détail fonctionnelle dès sa création : état vide propre (« Aucune vente enregistrée pour le moment », graphique à 0, stock = stock de départ alloué ou 0, pastille « Nouveau ») ; les chiffres se remplissent au fur et à mesure des ventes et réceptions. Le helper retourne que des 0 quand les ventes 14 jours valent 0 (le décalage des semaines 1–6 ne crée jamais de ventes à partir de rien).
- **Montants** : la liste de l'inventaire reste en quantités seules ; la page détail montre aussi les montants de SES propres achats (commandes passées : prix unitaire, total), demandés par Issa.
- **Tests** : mobile 129/129 (124 + 5 nouveaux : helper hebdo et cohérence 14 j, navigation « Voir le détail » sans panneau en ligne, page détail P02 avec graphique, achat + livraison P01, produit admin à l'état vide), serveur inchangé, build web 0 erreur.
- **Version** : 0.9.0, versionCode 12. Tag de release prévu : `v0.9.0-android` (après revue d'Issa).

## D37 — Sécurité 0.9.0 (2026-12-08, demande d'Issa : « résous tous les problèmes de vulnérabilité »)

- **Code 1234 interdit en production** : le code de démonstration, documenté publiquement, ne fonctionne jamais quand `NODE_ENV=production` (refus 401 générique sur `/api/auth/verifier-code` et `/api/auth/login`). En production, les codes doivent être des codes à usage unique émis par SMS — le seed 1234 ne doit jamais être un code réel.
- **Hachage des codes en scrypt** : `hashCode()` produit désormais `scrypt:<sel aléatoire>:<dérivé>` (Node `crypto.scryptSync`, sel 16 o par compte). Les anciens hachés sha256 à sel fixe (bases de développement) restent acceptés et sont migrés vers scrypt à la première connexion réussie.
- **Secret de session** : `KOROBORO_SESSION_SECRET` doit faire 32 caractères au moins en production (erreur au démarrage sinon) ; en dev, le secret fixe documenté reste accepté.
- **Limitation de débit** : `/api/auth/*` — 10 tentatives / 15 min par identifiant (le code n'a que 4 chiffres) ; API — 600 appels / 15 min par adresse. En mémoire, par instance (désactivée en test) ; un déploiement multi-instances exigera un limiteur partagé (Redis).
- **En-têtes de sécurité** : `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, `Cross-Origin-Resource-Policy`, CSP `default-src 'none'` ; `X-Powered-By` désactivé ; CORS à liste blanche (origines Capacitor + dev local + `KOROBORO_CORS_ORIGINS`) ; corps JSON limité à 200 Ko ; JSON mal formé -> 400 JSON (jamais de page HTML).
- **Catalogue authentifié** : `GET /api/produits` et `GET /api/prix` exigent désormais une session (n'importe quel rôle) — ils étaient servis aux anonymes.
- **Livreur cloisonné** : `GET /api/commandes`, `GET /api/commandes/:id`, `GET /api/tournees`, `GET /api/paiements/:id` et le `pull` de synchro ne montrent au livreur que ses propres tournées (par son nom) — avant, il listait toutes les commandes et toutes les tournées du réseau.
- **Animateur sans quartier ne voit rien** : boutiques, visites, diagnostics, commandes et `pull` renvoient `[]` au lieu de tout le réseau ; `GET /api/diagnostics?boutiqueId=` ne lève plus le filtre quartier (403 hors quartier).
- **Synchro : rôles manquants ajoutés** : `livraison` = livreur ou admin ; `visite` = animateur (son quartier) ou admin ; `signalement` = livreur seul ; `diagnostic` = contrôle quartier aussi côté synchro (il n'existait que côté REST). `moyen` d'encaissement validé contre la liste fermée (avant, un cast sans contrôle terminait en 500).
- **Retour idempotent vérifié** : une commande retrouvée par `id` ou `idempotenceKey` n'est renvoyée que si elle appartient à la boutique qui commande (403 sinon) — un boutiquier ne lit plus la commande d'une autre boutique en devinant son identifiant.
- **Validation et bornes** : lignes de commande validées (produit, quantité entière 1–100 000, sans doublon, moyen fermé, total plafonné à 100 000 000 FCFA) ; bornes sur quantités, montants de crédit (10 000 000 FCFA), prix (plafond), longueurs de textes (nom 120, note/message 500, titre 120) ; produit vérifié avant un mouvement de stock (404 au lieu de 500) ; types de signalement normalisés (codes historiques `CLIENT_ABSENT`… -> libellés français).
- **Notifications** : une notification ciblée par rôle ne se montre qu'à ce rôle (avant, la boutique correspondante suffisait) ; on ne marque lue que ses propres notifications.
- **Démo locale verrouillée** : quand une URL d'API est configurée (`VITE_API_URL` au build), le repli démo hors ligne (code 1234) est interdit et le code n'est plus affiché à l'écran — sinon n'importe qui ouvrirait n'importe quel rôle hors ligne avec le code public, serveur hébergé ou pas. Sans serveur configuré (APK de démonstration actuelle), le comportement est inchangé.
- **Android** : `android:allowBackup="false"` (le token de session ne part plus en sauvegarde système) et `android:usesCleartextTraffic="false"` explicite (targetSdk 35 l'interdisait déjà par défaut).
- **WebView** : méta CSP dans `index.html` (`default-src 'self'`, `frame-src 'none'`, `object-src 'none'`, `connect-src` ouvert en http/https car l'URL du serveur n'est connue qu'au build).
- **Token en clair dans le localStorage** : limite connue, documentée dans le code (`lib/store.ts`) — la WebView Capacitor est cloisonnée à l'app et la sauvegarde est désactivée, mais ce n'est pas un coffre chiffré. Durcissement prévu : `@capacitor/secure-storage` (Keystore/Keychain), avant le premier déploiement avec des données réelles.
- **Dépendances** : `npm audit` bloqué dans la VM (endpoint refusé par la politique du registre) ; vérifié par `npm outdated` : tout est à la version « Wanted » (Express 4.22.3, Vite 6.4.6, React 19.3.1, Prisma 6.19.3). Montées majeures notées, non faites ici (Express 5, Prisma 7, Capacitor 9, Vite 8 — migrations à planifier séparément).
- **Tests** : mobile 128/128 (124 + 4 nouveaux : garde démo, wa.me, CSP, manifeste), serveur 57/57 (44 + 13 nouveaux : `tests/securite.test.ts`), build web 0 erreur. Détail : `VERIFICATION-090-SECURITE.md`.
- **Version** : 0.9.0, versionCode 12. Tag de release prévu : `v0.9.0-android` (après revue d'Issa et fusion des trois chantiers 0.9.0 : paiements, détail produit, sécurité).
- **Reste à faire côté Issa** : secret `KOROBORO_SESSION_SECRET` (32 caractères au moins) et `KOROBORO_CORS_ORIGINS` à définir sur le serveur hébergé ; keystore de release pour signer l'APK autrement qu'en debug ; `@capacitor/secure-storage` avant les données réelles ; comptes marchands et clés opérateurs pour les paiements réels (chantier séparé).

## D38 — Préparation iOS 0.9.0 (2026-12-08, demande d'Issa : « travailler aussi pour la version iOS »)

- **Constat** : le projet natif iOS existait (`apps/mobile/ios/`, Capacitor 7.4.0)
  mais n'avait jamais été aligné sur les versions Android : `MARKETING_VERSION`
  1.0 et `CURRENT_PROJECT_VERSION` 1 depuis le début, aucun schéma Xcode
  partagé (`xcodebuild -scheme App` impossible), icônes en RGBA (Apple
  refuse une icône App Store 1024 avec canal alpha), région `en`.
- **Corrections** : versions iOS 0.9.0 / build 12 (Debug + Release) ;
  11 PNG AppIcon aplatis en RGB, pixels strictement identiques (alpha 255
  partout, vérifié) — badge KB officiel complet, rien de coupé, identique
  à `resources/icon.png` ; schéma `App.xcscheme` créé (cible App,
  `504EC3031FED79650016851F`) ; région `fr` dans `Info.plist` ;
  `package.json` mobile 0.8.0 → 0.9.0.
- **Vérifié** : bundle id `com.koroboro.boutiki` ; cible iOS 14.0 (minimum
  Capacitor 7) ; iPhone + iPad ; `capacitor.config.ts` cohérent (webDir
  dist, fond `#14532d`) ; Splash.imageset + LaunchScreen présents ;
  **aucune permission** demandée dans Info.plist (ni caméra, ni micro, ni
  localisation, ni contacts — l'appareil photo viendra avec une phase
  ultérieure, il faudra alors ajouter `NSCameraUsageDescription`) ;
  `npx cap sync ios` testé sous Linux (assets copiés, config régénérée,
  `pod install` et nettoyage Xcode ignorés faute de CocoaPods/Xcode) ;
  `npm run build` 0 erreur (avertissement chunk > 500 Ko pré-existant).
- **Workflow CI iOS** : `.github/workflows/ios.yml` (runner macOS, build
  simulateur non signé, `CODE_SIGNING_ALLOWED=NO`, aucun secret) —
  déclenchement manuel ou tag `v*`. Il détecte les erreurs de compilation
  iOS ; il ne produit PAS d'IPA. Non déclenché (pas de push GitHub).
- **Limite honnête** : pas de Mac/Xcode sur la machine Linux — le build
  iOS réel n'a pas pu être vérifié localement ; la CI macOS le vérifiera
  au premier déclenchement. Aucun IPA, aucun test TestFlight possible
  avant le compte Apple Developer d'Issa (99 $/an). Checklist exacte
  dans `IOS-README.md`.
- **Périmètre** : aucune modification Android, aucune fonctionnalité
  (paiements, détail, sécurité : autres chantiers 0.9.0, fusionnés
  séparément). Le code web étant partagé, les fonctionnalités 0.9.0
  s'appliquent à iOS automatiquement une fois fusionnées.
- **Tests** : mobile 124/124 (base 0.8.0), build web 0 erreur.
- **Version** : 0.9.0, build iOS 12. Tag de release iOS prévu :
  `v0.9.0-ios` (après revue d'Issa, déclenche le workflow simulateur).

## D39 — Circuit livreur 0.9.0 : commande → livraison compatible entre Boutiquier, Admin et Livreur (2026-12-08, demande d'Issa)

- **Contexte** : Issa veut que la plateforme Livreur reçoive les commandes du boutiquier et les livre, à travers la plateforme Admin — un flux complet et opérable « comme un vrai business », avec carte GPS du Mali, messagerie entre les trois rôles, et une interface livreur claire (modèle Uber Eats pour le flux et la lisibilité seulement ; l'environnement, c'est le Mali).
- **Audit (12 manques, voir `VERIFICATION-090-LIVREUR.md` §1)** : pas de modèle de statut partagé ; validation admin locale seulement ; pas d'assignation au livreur (nom en texte libre, tournées locales) ; livreur sans acceptation/refus ni retrait ; livraison partielle invisible (statut « livrée ») ; pas d'échec de livraison ni replanification ; réception boutiquier écrasée par le tirage ; caisse non rapprochée ; pas de carte GPS ; pas de messagerie ; pas de pilotage des livraisons ; pas de règles d'assignation.
- **Modèle de statut PARTAGÉ** (`lib/circuit.ts`, `data/seed.ts`, serveur `StatutCommande`) : envoyée → validée par l'admin → préparée → assignée au livreur → acceptée → en livraison → livrée / livrée (partielle) / échec de livraison → confirmée (réception boutiquier). Mêmes libellés partout (`libelleStatut`, `tonStatut`) : boutiquier, admin et livreur lisent le même mot ; frise boutiquier en 5 étapes (Envoyée → Reçue par Koroboro → Assignée au livreur → En route → Livrée).
- **Circuit complet** : validation admin (en_attente → confirmee, action `commande_validee` en file, au lieu de « En route » en local) ; préparation (confirmee → preparee) ; assignation admin avec règles (livreur disponible, quartier couvert, charge < 8 arrêts — `livreursEligibles`, raison affichée quand inéligible) ; file de réception livreur (accepter / refuser avec motif, retour à l'admin) ; retrait au stock central (acceptee → en_route, jambe 1) ; livraison totale/partielle (partielle → `livree_partielle`, jamais « livrée » trompeuse) ; échec structuré (5 motifs : Client absent / Adresse introuvable / Refus de réception / Boutique fermée / Autre) + replanification admin (echec → confirmee) ; confirmation boutiquier (réception) ; règlement des espèces (remise de caisse + rapprochement attendu/encaissé/remis/à rapprocher dans le pilotage admin).
- **Offline** : chaque transition met en file une action avec charge (FIFO idempotente, `idempotenceKey`) — une livraison faite hors ligne remonte dès le retour du réseau, sans doublon. Deux protections au tirage : la réception locale survit (`receptionnee` ne redevient pas « livrée ») et une commande avec une action du circuit en file garde son statut local tant que l'action n'est pas partie. Messages idempotents par `messageId`, fusion sans doublon (par id, puis par commande + auteur + texte).
- **Carte GPS du Mali** : Leaflet + tuiles OpenStreetMap (libre, sans clé API), centrée sur Bamako (12.6392, -8.0029) ; arrêts numérotés de la tournée, position du livreur (EXEMPLE), itinéraire tracé à vol d'oiseau (EXEMPLE) + heure estimée d'arrivée (25 km/h en ville, min 5 min) ; adresse cliquable → itinéraire dans l'app + bouton « Ouvrir la navigation » (lien Google Maps standard, sans clé). Hors ligne : repli propre — liste des arrêts avec quartier + repère + téléphone + « Appeler ».
- **Messagerie** : fil par livraison (livreur ↔ admin ↔ boutiquier de la commande), horodatée, 500 caractères max, dans la file offline ; visible par les trois rôles concernés (pull filtré par rôle côté serveur, `MessageLivraison`).
- **Design livreur (Uber Eats, flux et clarté seulement)** : une commande = une grande carte (boutique, quartier + repère + téléphone, résumé des articles, montant à encaisser, statut, une seule action principale à la fois) ; deux jambes visibles (retrait stock central → livraison boutique) ; gains du jour sur la tournée. Adresses maliennes : quartier + repère + téléphone, bouton « Appeler » à portée ; tout en français, FCFA, Orange Money / Moov / Wave / espèces ; aucune adresse, devise ou repère japonais/australien dans le circuit (voir `VERIFICATION-090-LIVREUR.md` § « Contexte Mali »).
- **Ce qui change pour les écrans existants** : validation admin ne met plus « En route » directement ; la validation en masse admin n'exige plus d'être en ligne (mise en file) ; le statut « livrée » d'une livraison partielle devient « livrée (partielle) » ; libellés de statut unifiés via `lib/circuit.ts` (`statutCommandeLabel`, `statutLabel`).
- **Ce qui ne change pas** : un seul bouton « Se déconnecter » rouge en pied de chaque écran ; numéros de commande par boutique ; jamais « Commandes du jour » ; règle d'or espèces/mobile money ; paiements simulés étiquetés (les comptes marchands réels attendent le chantier paiements) ; données EXEMPLE étiquetées, rien de réel inventé.
- **Tests** : voir `VERIFICATION-090-LIVREUR.md` § « Tests » (circuit complet nominal + partiel + échec + hors ligne, carte, messagerie, flux accepter → itinéraire → récupéré → livré).
- **Version** : 0.9.0, versionCode 12.

## D40 — Visibilité livreur 0.9.1 : les nouveautés 0.9.0 doivent se voir dès l'ouverture (2026-12-08, correctif demandé par Issa après installation de la 0.9.0)

- **Contexte** : Issa a installé la 0.9.0 et ne voit aucun changement sur la plateforme livreur. Vérification : le travail est bien dans l'APK (Livreur.tsx +322 lignes, chaînes « Commandes reçues », « Colis récupéré », « Pilotage des livraisons », Leaflet présents), mais les nouveautés sont invisibles à l'ouverture — la file « Commandes reçues » ne s'affichait que si `commandesRecues.length > 0` (aucune commande assignée dans la graine), la carte était cachée derrière le démarrage de la tournée et dans le détail d'un arrêt, la messagerie dans le détail d'une livraison.
- **« Commandes reçues » toujours visible** (`screens/Livreur.tsx`) : la section s'affiche même vide, avec un état vide clair (« Aucune commande reçue pour le moment — l'admin vous assignera des commandes ici ») et le compteur entre parenthèses seulement quand il y a des commandes.
- **Graine : 2 commandes assignées** (`data/seed.ts`, COMMANDES_GRAINE) : KB-2026-0144 (Boutique Exemple #106, Kalaban Coura, Riz + Huile, 41 000 FCFA, espèces) et KB-2026-0145 (Boutique Exemple #109, Sébénikoro, Sucre + Thé Achoura, 30 800 FCFA, Orange Money), statut `assignee`, livreur « Livreur Exemple », créées le 05 déc. 2026. Numéros 0144/0145 choisis SOUS le compteur (150) : la séquence des nouvelles commandes, le garde-fou `nextOrderSeq` et tous les tests de numérotation restent intacts (le max de la graine reste 149). Conséquence assumée : le tableau de bord admin passe de 7 à 9 commandes (B106 0 → 1 en cours, B109 1 → 2 en cours) — tests mis à jour en conséquence.
- **Carte GPS visible dès l'ouverture** : nouvel aperçu en haut de « Ma tournée du jour » (`CarteLivraison` en mode `compact` : carte + prochain arrêt + heure estimée, sans le titre interne ni la liste des arrêts déjà listés comme cartes en dessous). L'ancien bloc `{tourneeDemarree && <CarteLivraison/>}` est supprimé pour ne pas afficher deux fois la même carte ; la carte complète (titre + liste) reste dans le détail d'un arrêt. La carte se recharge (remount par `key`) quand la tournée change (acceptation, livraison) pour que les marqueurs restent à jour.
- **Repères « Nouveau »** : pastille discrète `.pastille-nouveau` (existante, theme.css) sur les sections 0.9.0 du livreur — « Commandes reçues », « Carte de ma tournée », « Messages — commande … » (`FilMessages.tsx`).
- **Ce qui ne change pas** : le circuit livreur (statuts, transitions, file offline), les règles d'assignation, la messagerie, le repli hors ligne ; un seul bouton « Se déconnecter » rouge en pied de chaque écran ; données EXEMPLE étiquetées, rien de réel inventé.
- **Tests** : mobile 182/182 (178 fonctionnel dont 4 nouveaux 0.9.1 + 4 sécurité), serveur 73/73, build web 0 erreur. Vérification complète : `VERIFICATION-091-VISIBILITE.md`.
- **Version** : 0.9.1, versionCode 13 (Android), build iOS 13, MARKETING_VERSION iOS 0.9.1.

## D4 — Périmètre du MVP (CDC §3)

**Dans le MVP :** catalogue 16 références avec prix FCFA datés, commande groupée
par boutique/quartier/fenêtre fixe, paiement espèces et mobile money à la
livraison, suivi de livraison (confirmée → préparée → en route → livrée),
historique des commandes, cahier de crédit digital, gestion des boutiques et des
tournées par l'admin, liste de prix hebdomadaire datée, stock de base boutiquier
(B20/B22/B26 partiels, sans recommandations automatiques).

**Exclus du MVP (Marches 2/3) :** recommandations automatiques de commande (B25),
crédit stock digital (BNPL, Phase 3), uniformisation de l'enseigne (Phase 2),
hub/flotte propre (Phase 3), produits frais, application grand public (B2C).

## D5 — Données EXEMPLE, aucune donnée réelle inventée (2026-12-05)

Toutes les données du socle sont étiquetées **EXEMPLE** : 16 prix fictifs datés
(liste valable du 05 au 12 déc. 2026), 3 boutiques fictives (noms « Boutique
Exemple #104/#109/#112 », quartiers réels du pilote cités dans le prototype
d'Issa : Kalaban Coura, Sébénikoro, Badalabougou), 1 commande graine
KB-2026-0147, 1 tournée, 2 crédits clients fictifs, 2 visites. Aucun vrai nom,
numéro de téléphone, adresse ou prix réel n'est inventé. Les numéros affichés
sont « 00 00 00 00 (exemple) ».

## D6 — Principes directeurs repris du CDC (§2)

1. Hors ligne d'abord, données minimales.
2. Français simple, gros boutons (56 dp), photos des produits.
3. Prix en FCFA, toujours datés — jamais un prix sans sa liste de référence.
4. Pas de carte bancaire : espèces et mobile money (Orange Money, Moov Money, Wave) à la livraison uniquement.
5. WhatsApp en appui au démarrage (relance crédit préparée par le boutiquier depuis son propre compte).
6. Aucun texte en songhaï inventé — français uniquement tant qu'Issa n'a pas fourni les libellés mot pour mot.
7. Le crédit de voisinage est un actif : digitalisé, jamais supprimé ni contourné.
8. Aucune donnée de client final sans consentement (loi malienne n° 2013-015, APDP).
9. Le réseau ne recouvre jamais directement auprès des familles.

## D7 — Règles de confidentialité par rôle (CDC §7.4)

| Rôle | Voit | Ne voit jamais |
|---|---|---|
| Boutiquier | Son catalogue de quartier, ses commandes, son cahier de crédit, sa boutique | Les autres boutiques, les prix d'achat, les marges |
| Livreur | Sa tournée du jour, les montants à encaisser | Prix d'achat, marges, cahiers de crédit, autres tournées |
| Animateur | Les boutiques de son quartier, visites et diagnostics | Les marges du réseau, les autres quartiers |
| Admin | L'ensemble du réseau du pilote | — |

Le serveur applique ces règles : les prix d'achat (`buyPrice`) et les marges ne
sont servis qu'au rôle admin.

## D8 — Décisions implicites du prototype d'Issa, à confirmer explicitement

Reprises de la relecture du 2026-12-05 (questions Q1–Q9) :

- **Q1** — Orange Money en premier opérateur mobile money, puis Moov Money et Wave (les 4 moyens sont prévus au MVP, paiement à la livraison).
- **Q2** — Le livreur a un compte applicatif simple (tournée du jour, encaissements, signalements).
- **Q3** — L'animateur a un parcours séparé (rôle propre), et non une vue limitée de l'app admin — **contredit le défaut du CDC §4d, à confirmer par Issa**.
- **Q4** — Stock de base au MVP, recommandations automatiques en Marche 3.
- **Q6** — Seuils d'alerte en **jours de stock** (3 jours ambre / 1 jour rouge), pas en quantités fixes.
- **Q8/Q9** — L'admin ne voit jamais les prix de vente au détail du boutiquier ni son cahier de crédit ; les sorties de stock sont en quantités seulement, pas une caisse.

## D9 — Base technique (CDC §8)

- Mobile : Vite + React + TypeScript, Capacitor (Android + iOS), appId `com.koroboro.boutiki`, nom « Koroboro Boutiki ».
- Serveur : Express + Prisma, SQLite en développement (PostgreSQL prévu en production, à décider — voir CDC §7.5, hébergement à préciser).
- Persistance locale : localStorage + file d'actions hors ligne avec statut ; date de dernière synchronisation affichée.
- Design : design v2 — vert profond `#14532D`, ambre `#F59E0B`, boutons 56 dp, typographie système (Roboto Android / San Francisco iOS), statuts toujours exprimés par un mot écrit + une couleur, jamais la couleur seule.

## D10 — Logo officiel reçu d'Issa et intégré (2026-12-05)

Logo officiel fourni par Issa : `~/workspace/user/files/1000378308_8_u1wj.jpg`
(1024×1024 JPEG, SHA-256 `b9d1c88f…9d04b`) — carré arrondi, vert profond +
motif bogolan doré, monogramme « KB » avec une flèche traversant le B,
« KOROBORO BOUTIKI / APPROVISIONNEMENT & GESTION ». Copie conforme conservée :
`apps/mobile/resources/logo-officiel.jpg` et `branding/koroboro-logo-officiel.jpg`
(voir `branding/README.md` : mesures, couleurs, règles d'usage — **ne pas
modifier l'original**).

Déclinaisons préparées par l'agent logo (`~/workspace/koroboro-logo-delivery/`,
`INTEGRATION.md`) et intégrées dans le socle :

- **Icône adaptative Android** : symbole KB seul, **cadrage 58 dp sur une
  couche de 108 dp** (232 px sur 432 px), coins extérieurs transparents, fond
  couleur unie `#14532D` (`@color/koroboro_vert`). Cadrage vérifié en masque
  circulaire Ø72 dp (Pixel) : KB, flèche et losanges entiers et lisibles.
  Les avant-plans provisoires du socle (symbole trop grand, coupé en cercle)
  ont été remplacés. Fichiers : `android/app/src/main/res/mipmap-*/`,
  `mipmap-anydpi-v26/ic_launcher*.xml`, `values/colors.xml`.
- **Icônes legacy Android** (48–192 px) + `resources/store-icon-512.png`
  (Play Store).
- **iOS** : jeu `AppIcon.appiconset` complet (11 tailles, fond vert plein).
- **Splash** : `resources/splash.png` (2732×2732, source `@capacitor/assets`),
  `resources/android-splash-portrait/landscape.png`,
  `resources/ios-splash-portrait/landscape.png`, `public/splash.png` (web).
  Plugin `@capacitor/splash-screen` installé, config dans `capacitor.config.ts`
  (`backgroundColor: #14532d`, pas de spinner).
- **Dans l'application** : logo complet transparent
  (`public/logo-koroboro-boutiki.png`, fonds clairs uniquement) sur l'écran de
  choix du rôle ; symbole seul transparent (`public/images/logo-symbole.png`)
  dans l'en-tête ; favicon `public/favicon.png`.
- **Ressources régénérées** avec `npx @capacitor/assets generate` à partir de
  `resources/` (123 icônes Android, 10 iOS, 7 PWA), puis écrasées par les
  fichiers exacts de la livraison pour l'adaptative et l'AppIcon iOS.

Vérification restante sur téléphone (phase finale) : installer l'APK sur le
Pixel 9a, regarder l'icône en masque circulaire, ouvrir l'app (splash vert,
symbole centré, rien de coupé en portrait comme en paysage).

## D11 — Build Android / iOS (2026-12-05)

- Aucun Java / SDK Android installé sur cette machine : le projet Android est
  préparé (`android/` ajouté par Capacitor) mais l'APK ne peut pas être compilé
  ici. Le build APK sera traité en phase finale, sur une machine avec Android
  Studio ou via une CI (GitHub Actions).
- Le projet iOS est préparé (`ios/` ajouté par Capacitor) mais ne peut pas
  compiler sur Linux : build à faire sur macOS avec Xcode.

## D12 — Écrans métier livreur et animateur, phase 2 (2026-12-05)

- **Règle d'or encaissement (implémentée)** : reprise du prototype corrigé
  (action `driver-deliver`) — une commande payée par Orange Money / Moov
  Money / Wave est déjà payée : le livreur n'encaisse rien, la livraison
  n'apparaît jamais « À encaisser » et son montant ne finit jamais en
  espèces dans la caisse. Seules les espèces à la livraison sont à
  encaisser, avec le montant réellement encaissé saisi et l'écart (attendu
  − encaissé) enregistré avec un motif simple (Remise accordée / Produit
  manquant / Autre), signalé à l'admin (A11). La commande confirme aussi
  la réception par produit (L02/L06) et un code de réception (4 chiffres)
  ou le nom de la personne qui a reçu.
- **5 manques du diagnostic (N04/B02)** : appliqués tels que demandés pour
  cette phase — stock, prix, crédit, local, autre (+ remarque courte par
  manque, actions convenues, compte rendu). **Écart avec le prototype
  corrigé**, qui listait stock / équipement / présentation / formation /
  trésorerie : à confirmer par Issa (la liste du prototype reste
  documentée dans `seed.ts` en commentaire du type).
- **Photo de signalement (L03)** : impossible dans cette maquette — le
  formulaire le dit explicitement et demande une description en texte ; la
  prise de photo avec l'appareil sera ajoutée en phase suivante.
- **Contrat local admin** (phase 1, file simulée) : `store.ts` persiste
  `livraisons` (L02, avec `montantEncaisse: null` pour le mobile money),
  `signalements` (L03) et `diagnostics` (N04) ; chaque enregistrement est
  aussi tracé dans la file hors ligne (`enregistrerAction`) pour la
  synchronisation. L'admin les lira en A07/A13 (signalements), A09
  (diagnostics) et A11 (écarts d'encaissement).
- **Synchronisation réelle (file avec charge utile)** : le répartiteur
  serveur (`server/src/lib/sync.ts`) accepte déjà les types `livraison`,
  `signalement`, `diagnostic` et `visite` sur POST /api/sync, et les
  endpoints /api/diagnostics, /api/signalements, /api/visites existent.
  Les actions de terrain sont malgré tout enregistrées SANS charge utile
  pour l'instant : les identifiants démo ajoutés côté mobile (B105/B106,
  KB-2026-0148/0149, V1–V4) n'existent pas dans la graine serveur (seuls
  B104 et KB-2026-0147 y sont), et le handler `livraison` calcule le
  montant encaissé depuis le total de la commande — il ignore le montant
  réellement encaissé et l'écart. Brancher les charges demande
  l'alignement des graines serveur + le support de l'écart côté serveur
  (rapprochement A11).
  **Mise à jour phase 2 (synchro)** : les deux blocages sont levés côté
  serveur — graines alignées (B105/B106, KB-2026-0146/0148/0149, V3/V4)
  et écart supporté (`montantEncaisse` + `motifEcart`, écart sans motif
  → 422) ; voir D15. Le branchement des charges côté mobile reste à
  faire par les écrans livreur/animateur.
- **Numérotation des commandes** : la graine mobile va désormais jusqu'à
  KB-2026-0149. Si `nextOrderSeq` est réintroduit dans `store.ts`, il doit
  démarrer à 150 (et non 148) pour éviter qu'une nouvelle commande du
  boutiquier écrase KB-2026-0148.
- **Travail en parallèle** : pendant cette phase, `store.ts` et `App.tsx`
  ont été réécrits en entier par l'agent boutiquier (écrasant les ajouts
  livreur/animateur) ; les ajouts ont été réappliqués par-dessus sans
  toucher aux champs boutiquier. Les agents suivants doivent modifier ces
  deux fichiers partagés par petites touches additives, jamais par
  réécriture complète.

## D13 — Écrans métier admin, phase 2 (2026-12-05)

- Écrans admin construits : A01, A02/A03 (+ validation en masse et bon de
  préparation A07), A04/A05 (brouillon / publication / journal / aperçu),
  A06/A07 (création de tournées), A09 (fiche boutique), A11 (finances,
  rapprochement, 5 critères J+90), A12 (fournisseurs & litiges), A13
  (notifications). Navigation : barre basse 5 destinations + onglet « Menu »
  (spec v2 : max 5 destinations + tiroir/menu).
- **Admin en ligne uniquement** : les actions admin supposent l'admin en
  ligne ; hors ligne elles sont bloquées, jamais mises en file (les
  brouillons de prix restent modifiables localement).
- **Données admin séparées** : les commandes graine admin
  (`src/data/admin.ts`, KB-2026-0201/0202/0203) ne sont jamais écrites dans
  le magasin général — le boutiquier ne voit que ses propres commandes.
  Les décisions admin (statuts, tournées, prix publiés, litiges, coûts)
  sont persistées dans `koroboro-boutiki-admin-v1` (localStorage).
- **Point de branchement prix** : `prixPublie(produitId, admin)` dans
  `src/lib/adminStore.ts` donne le prix publié (seul visible par le
  boutiquier). Le catalogue boutiquier lit encore les prix graine de
  `seed.ts` : le basculer sur `prixPublie()` est un suivi à faire côté
  boutiquier, en une ligne, sans changer les écrans admin.
- **Vérification** : `tsc` — 0 erreur sur les fichiers admin
  (`Admin.tsx`, `admin.ts`, `adminStore.ts`, `App.tsx`, `seed.ts`) ;
  `vite build` — bundle OK. Le `npm run build` complet (tsc -b) échoue
  encore à cause d'erreurs dans les écrans boutiquier/livreur/animateur en
  cours de construction par les autres agents — hors périmètre admin.

## D14 — Écrans métier boutiquier, phase 2 (2026-12-05)

- Écrans boutiquier construits : B01/T01 (téléphone +223 + code 1234 en dev,
  puis choix de la boutique), B04/B07 (catalogue : recherche sans accents,
  saisie directe, « Tout commander (le nécessaire) », minimum 20 000 FCFA
  avec montant manquant, paiement au panier), B09 (confirmation, variante
  hors ligne « En attente d'internet »), B20–B24 (stock de base, sans B25 —
  Marche 3, exclue du MVP), B26 (réception détaillée : seul le conforme
  entre en stock), B11/B12 (historique + « Recommander », compteur de
  réachats signal J+90, seuil 3 EXEMPLE), B13/B14 (cahier : plafond
  350 000 FCFA EXEMPLE, « Soldé » en 2 temps avec journal, relance WhatsApp
  par lien wa.me préparé), B16 (notifications simples).
- **Nouveaux défauts EXEMPLE (à confirmer par Issa)** : plafond du carnet
  de crédit 350 000 FCFA, seuil de réachats J+90 = 3, code dev 1234.
- **Règle de paiement** : seuls les espèces sont « à encaisser » ; une
  commande Orange Money / Moov Money / Wave ne s'affiche jamais ainsi.
- **Stock vivant** : `store.ts` porte désormais le stock par produit, le
  panier, les mouvements, les écarts de réception, le journal de crédit, les
  notifications et le compteur de réachats — fusionné avec le magasin de
  synchronisation réelle (session, file FIFO, `POST /api/sync`) sans le
  casser ; les champs livreur (`livraisons`, `signalements`,
  `tourneeDemarree`, `tourneeTermineeLe`) et animateur (`visitesFaites`,
  `visitesReportees`, `diagnostics`, `visitesAjoutees`) ont été ajoutés au
  même `EtatLocal` pour que tout le projet compile ensemble.
- **Suivi** : basculer le catalogue boutiquier sur `prixPublie()` de
  `adminStore.ts` pour que les prix publiés par l'admin soient ceux que voit
  le boutiquier (D13) — comportement identique tant que rien n'est publié.
- **Vérification** : `npm run build` (tsc -b + vite build) — 0 erreur ;
  aperçu du bundle servi en local (HTTP 200).

## D15 — Synchronisation, auth, paiements et WhatsApp, phase 2 (2026-12-05)

- **Synchronisation réelle** : file mobile FIFO, une action à la fois sur
  `POST /api/sync`, idempotence par `idempotenceKey` (table `ActionSync`,
  résultat stocké, second envoi sans ré-exécution) ; pull par
  `GET /api/sync/pull` (prix publiés, commandes du rôle, tournées) et
  `GET /api/sync/etat`. Protocole : `docs/SYNC.md`. Les méthodes du
  store (`ajouterCommande`, `enregistrerMouvement`,
  `appliquerReception`) envoient leur charge utile ; les actions de
  terrain livreur/animateur restent sans charge pour l'instant (D12).
- **Auth téléphone + code** : `POST /api/auth/demander-code` puis
  `POST /api/auth/verifier-code` → token Bearer HMAC, 7 jours, par
  rôle. Code `1234` en développement seulement, jamais en production.
  Le sélecteur libre de rôle reste en mode démo étiqueté. L'écran
  `Connexion.tsx` vérifie le code sur le serveur quand on est en
  ligne, avec repli démo locale hors ligne. En-têtes `X-Koroboro-*`
  refusés en production. Détail : `docs/AUTH.md`.
- **Paiements** : interface unique + adaptateurs (`server/src/lib/
  payments.ts`), Orange Money d'abord (défaut Q1). **Simulation
  clairement étiquetée** (statut `SIMULATION_PAYE`, bandeau à
  l'écran) tant que l'intégration réelle n'est pas branchée ; aucune
  clé, aucune URL réelle inventée. Règle de cohérence appliquée côté
  serveur : commande payée (vraiment ou en simulation) → montant à
  encaisser 0 chez le livreur. Point d'intégration :
  `docs/PAIEMENTS.md` (clés marchandes, URL de callback à obtenir).
- **WhatsApp** : module partagé `apps/mobile/src/lib/whatsapp.ts`
  (liens wa.me, messages pré-remplis, numéro EXEMPLE étiqueté).
  Aucun envoi API sans clés — ce qu'il manquerait pour l'API WhatsApp
  Business : `docs/WHATSAPP.md`.
- **Écart d'encaissement (D12, levé)** : le répartiteur `livraison`
  accepte désormais `montantEncaisse` + `motifEcart` (écart sans
  motif → 422) ; les colonnes `Commande.montantEncaisse` /
  `motifEcart` existent côté serveur (rapprochement A11).
- **Alignement des graines (D12, levé)** : la graine serveur contient
  désormais B105/B106, les commandes KB-2026-0146/0148/0149 (avec
  leurs fiches Paiement), la tournée à 3 arrêts et les visites V3/V4
  — mêmes identifiants que les graines mobiles.
- **Fichiers partagés** : `store.ts` et `App.tsx` ont été modifiés
  plusieurs fois par les agents en parallèle ; la fusion finale a été
  faite par petites touches additives (champs et méthodes des écrans
  métier restaurés, sans réécriture destructive). Les agents suivants
  gardent cette règle (D12).
- **Vérification** : serveur `npm run build` 0 erreur, `npm test`
  18/18 ; mobile `npm run build` 0 erreur ; endpoints vérifiés par
  curl (voir rapport phase 2).

## D16 — Phase finale (2026-12-05)

- **Finitions de câblage** : (a) catalogue boutiquier sur prix publiés
  `prixPublie()` ET prix serveur (`donneesServeur.prix`) quand en ligne —
  le brouillon admin n'est jamais servi ; (b) écran ChoixPaiement branché
  sur la confirmation B09 (409 « déjà payée » relu via
  `GET /api/commandes/:id`, pas une erreur) ; (c) charges `livraison` /
  `signalement` / `diagnostic` / `visite` attachées dans les écrans
  livreur/animateur (visites graine V1–V4 avec ids explicites côté
  serveur ; les 5 manques N04 sont des ids de catégorie, stockés tels
  quels en JSON) ; (d) unicité des IDs : graine jusqu'à KB-2026-0149,
  `nextOrderSeq` initial 150, garde-fou à la lecture, boucle
  anti-collision (un id déjà pris est décalé, jamais écrasé).
- **Tests** : serveur 23/23 (18 + 5 synchro : signalement, diagnostic,
  visite V3 idempotente, livraison mobile money, graine V1–V4) ;
  mobile 25/25 (vitest + jsdom, `apps/mobile/tests/fonctionnel.test.tsx`).
  `/api/sync` renvoie 422 pour toute erreur métier.
- **APK Android — bloqué par l'environnement, aucun APK produit** :
  JDK Temurin 17.0.21.1, SDK Android (plateforme 35, build-tools 35.0.0)
  et Gradle 8.11.1 installés et vérifiés dans la VM, mais le sandbox
  intercepte le TCP loopback de la JVM (daemon Gradle :
  `Unexpected type tag 109 found` ; un client Java vers un serveur local
  reçoit « muse: Other TCP connections is turned off for this assistant »).
  **Alternative : build via GitHub Actions**
  (`.github/workflows/android.yml` : Node 20, JDK 17, setup-android,
  `npm ci` + `npm run build` + `npx cap sync` + `./gradlew assembleDebug`,
  artefact `app-debug.apk`, déclenchement `workflow_dispatch` ou tag
  `v*`). Le projet n'est pas encore un dépôt git — créer le dépôt
  (ex. `ISSA-DX/koroboro-boutiki`) et pousser le code avant de lancer
  le workflow. `versionName "0.2.0"`, `versionCode 1`.
- **iOS** : projet synchronisé (`npx cap sync`), icônes AppIcon (15
  tailles) + splash en place, vérifiés byte à byte contre la livraison
  (AppIcon-1024 SHA-256 `2be348a3…c6c5cb2`). IPA impossible sur Linux
  (macOS/Xcode requis, commandes dans le README).
- **Correctif auth** : le build web servi sans API recevait une page HTML
  200 (ou une 500 du preview) pour `/api/auth/verifier-code` et affichait
  « Numéro ou code incorrect » ; `verifierCode` valide désormais la
  réponse et l'écran bascule sur le repli démo locale (code 1234) quand
  le serveur est injoignable ou en erreur — seul le 401 (code faux
  vérifié) affiche une erreur.
- **Retour navigateur (prototype v2) — 3 points vérifiés dans le MVP** :
  (1) panier vidé après commande : **non reproduit** — `ajouterCommande`
  vide le panier, aucun toast ni panier flottant dans le MVP (vérifié par
  2 tests + parcours navigateur : carte « Mon panier » absente,
  quantités à 0) ; (2) listes / boutons + à 360 px : **non reproduit** —
  défilement de page (pas de zone interne), aucune carte collante, boutons
  + 48 px mesurés dans la largeur, bouton + du dernier produit cliquable,
  bas de page dégagé (padding 120 px) ; défaut adjacent trouvé et
  corrigé : libellés de la navigation basse qui se touchaient à 360 px
  (12 px → 11 px) ; (3) commande en cours obsolète : **reproduit puis
  corrigé** — l'accueil prenait la première commande non terminée dans
  l'ordre du tableau (ancienne après un tirage serveur) ; il prend
  désormais la plus récente (tri par numéro décroissant), idem pour
  l'historique « Mes commandes » ; test de régression ajouté.
- **Vérification visuelle** : 12 captures à 360 px + 12 contrôles
  automatisés, tous passés (script
  `.final-build/visual/captures.mjs`, Playwright). Écrans vus :
  connexion, accueil, catalogue, panier, confirmation B09, commandes,
  accueil après commande, catalogue après commande, stock, admin
  accueil/prix. Non vérifié visuellement : icône launcher et splash sur
  le Pixel 9a d'Issa (à faire après l'APK CI).

## D17 — Décentralisé mais connecté (2026-12-05, retour test d'Issa sur la 0.2.0)

- **Ce que « décentralisé » veut dire ici** : chaque boutique et l'admin
  gardent leurs propres données en local et travaillent hors ligne
  (local-first par rôle). Personne ne dépend du serveur pour travailler :
  le boutiquier commande, suit son stock et tient son cahier sans
  réseau ; l'admin voit son tableau de bord, prépare ses allocations
  et ses tournées sans réseau. Quand le réseau revient, la file FIFO
  (docs/SYNC.md) envoie les actions une par une, sans doublon, et le
  tirage (GET /api/sync/pull) rapporte les données à jour.
- **Ce que l'admin agrège, ce qu'il ne possède pas** : l'admin voit, par
  boutique, des signaux agrégés nécessaires aux décisions
  d'approvisionnement — quantités de stock par produit (avec alertes
  jours restants), commandes (nombre + total FCFA), ventes détail
  estimées sur 14 jours (EXEMPLE) et **le total dû du crédit clients,
  en un seul chiffre par boutique**. Il ne voit JAMAIS le détail du
  cahier de crédit (noms des clients, montants par client, journal),
  ni le prix de vente au détail du boutiquier, ni sa marge de revente
  (règle D8, loi APDP). Le cahier reste la propriété du boutiquier ;
  le total dû partagé est un signal d'approvisionnement (une boutique
  dont les clients doivent beaucoup vend à crédit : elle a besoin de
  stock), pas un outil de recouvrement — le réseau ne recouvre jamais.
  **À confirmer par Issa** : le partage du total dû (un chiffre) est
  nouveau en 0.3.0 ; s'il le refuse, l'admin ne verra que
  « crédit non partagé » et les décisions se feront sur stock +
  commandes seulement.
- **D'où viennent les chiffres du tableau de bord** : une seule fonction
  de calcul partagée (`performanceBoutique`, data/admin.ts) sert
  l'accueil boutiquier et le tableau de bord admin — les deux écrans
  montrent les mêmes nombres pour la même boutique. Les ventes détail
  et les stocks des boutiques autres que B104 sont des graines EXEMPLE
  (VENTES_BOUTIQUE_14J, STOCKS_DECLARES, CREDITS_PAR_BOUTIQUE) en
  attendant des déclarations réelles ; B104 utilise ses données
  vivantes (stock suivi, commandes, cahier).
- **Allocations** : l'admin alloue des produits à une boutique depuis
  son tableau de bord ; l'allocation est enregistrée localement, mise
  en file de synchro (action `allocation`, FIFO, idempotente) et devient
  un élément de livraison prévu que le livreur voit dans sa tournée.
  Sur un second appareil, le livreur la voit après tirage
  (GET /api/sync/pull renvoie les allocations en cours, filtrées par
  rôle) ; en démonstration sur un seul appareil, il la voit via le
  stockage local partagé.
- **Limite honnête (v0.3.0)** : la décentralisation est réelle en
  local et par la file, mais tant qu'il n'y a pas de serveur hébergé,
  deux téléphones ne se parlent pas — chaque appareil reste une île
  avec ses propres données (c'est le mode démo locale de la 0.2.0, qui
  continue). Le serveur hébergé + PostgreSQL restent à décider.

## D19 — On démarre avec les boutiques qui existent déjà (2026-12-05)

- **Hypothèse de mise sur le marché (v0.3.0)** : l'entreprise travaille
  pour l'instant avec des boutiques EXISTANTES. L'application embarque
  ces boutiques (inscription + approbation admin, fiche boutique A09)
  et met leurs produits sur l'application, pour faire tourner les
  opérations de la boutique efficacement : commandes groupées,
  stock suivi, réceptions, crédit clients tenu, tournées de livraison.
- **Ce que cela exclut pour l'instant** : la création de nouvelles
  boutiques par Koroboro Boutiki (pas de boutiques « à nous » au
  pilote), et la prospection de boutiques inexistantes. Si Issa veut
  plus tard ouvrir des boutiques neuves, c'est une décision à part
  (enseigne, capital, emplacements — voir le business plan, annexe B).
- **Conséquence produit** : l'écran d'inscription / approbation des
  boutiques existantes (A08/A09) est prioritaire sur tout parcours de
  « création de boutique » ; les données graine du pilote sont des
  boutiques existantes de quartier (Kalaban Coura, Sébénikoro,
  Badalabougou — EXEMPLE).

## D20 — iOS reste en phase avec Android à chaque version (2026-12-05)

- **Règle** : le code web partagé (apps/mobile/src) est le même pour
  Android et iOS ; chaque version (dont la 0.3.0) est synchronisée sur
  les deux projets (`npx cap sync android` + `npx cap sync ios`) avant
  livraison, et les fichiers générés modifiés sont inclus dans le plan
  de téléversement. L'icône, le splash et le logo sont identiques sur
  les deux plateformes.
- **Ce qu'il manque pour un vrai IPA** : un compte Apple Developer
  (à créer par Issa), puis, sur un Mac avec Xcode (ou un runner macOS
  en CI) : identités de signature + profils de provisionnement dans
  Xcode, et un build TestFlight. Rien d'autre n'est demandé à Issa
  pour l'instant. Aucun IPA ne peut être produit sous Linux (ni dans
  cette VM, ni sur GitHub Actions Linux) — c'est une limite connue,
  pas un défaut du code.

## D18 — Version 0.3.0 : retour du test d'Issa sur la 0.2.0 (2026-12-05)

- **Déclencheur** : Issa a testé la 0.2.0 sur son Pixel 9a, connecté en
  admin, et a remonté 5 points (déconnexion introuvable, pas de tableau
  de bord par boutique, allocation depuis le tableau de bord,
  performance du boutiquier à refléter chez l'admin, décentralisation)
  + connexion par rôle (admin par e-mail, boutiquier téléphone ou
  e-mail) + deux écrans de connexion séparés + guide de première
  utilisation + exigence de design « à vendre » (F). Voir D17 (décentra-
  lisation), D19 (boutiques existantes), D20 (iOS en phase).
- **Déconnexion (1)** : bouton rouge bien visible (#b91c1c, 56 dp,
  « Se déconnecter ») dans l'en-tête de tous les rôles + bouton pleine
  largeur en bas de chaque accueil. Un appui, hors ligne aussi, retour
  à l'écran d'entrée, session effacée.
- **Tableau de bord admin A01 (2)** : une carte par boutique (les 5),
  stock par produit (quantité + pastille mot + couleur, photos),
  commandes en cours/livrées (nombre + total FCFA), ventes détail
  estimées 14 jours (EXEMPLE), crédit clients en TOTAL DÛ seulement
  (jamais de noms — D8/D17). Donut « Santé du stock du réseau » +
  barres de ventes par boutique (SVG/CSS, sans dépendance).
- **Allocation (3)** : depuis la carte boutique, quantités recommandées
  pré remplies et modifiables, livreur + jour choisis, enregistrée en
  local + mise en file `allocation` (FIFO, idempotente, contrat :
  { allocationId, boutiqueId, lignes[{produitId, quantite}], jour,
  livreur, grossiste }) ; le livreur la voit dans sa tournée
  (« Allocations prévues par l'admin », bouton « J'ai pris en charge »
  local). Le tirage serveur renvoie aussi les allocations en cours,
  filtrées par rôle.
- **Performance boutiquier (4)** : carte « Mes performances » sur
  l'accueil boutiquier (stock, commandes, ventes détail 14 j, crédit) ;
  même fonction `performanceBoutique` que le tableau de bord admin —
  les deux écrans montrent les mêmes nombres pour B104.
- **Connexion par rôle (A/D)** : écran d'entrée (Admin / Ma boutique /
  Livreur / Animateur) puis écrans séparés. Admin = e-mail uniquement
  (admin@koroboro.example, EXEMPLE) — un numéro est refusé avec le
  message « La connexion admin se fait par e-mail professionnel
  uniquement. » Boutiquier = téléphone (+223 00 00 00 01) ou e-mail
  personnel (boutiquier@koroboro.example). Livreur/animateur =
  téléphone uniquement. Mêmes règles côté serveur (400) et mobile.
  Code de test 1234 partout (dev seulement).
- **Guide (B)** : 3 écrans par rôle au premier lancement (admin :
  tableau de bord / stock par boutique / allocation ; boutiquier :
  commander / stock + réception / crédit), passable, « Revoir le
  guide » dans le menu admin et sous la carte performances.
- **Design (F)** : design system premium (même palette #14532D +
  #F59E0B, logo KB inchangé), ombres, animations d'entrée et de
  confirmation, anneaux de focus, `prefers-reduced-motion`, photos
  produits sur le tableau de bord. Contrôle visuel à 360 px : 24/24
  contrôles passent (captures `.final-build/visual/v03-01` à
  `v03-11`). Défaut trouvé et corrigé : les chiffres KPI cassaient en
  milieu de mot et élargissaient la page à 432 px — KPI en une colonne
  sous 480 px. Restes honnêtes : tableau de bord très long (5
  boutiques × 16 lignes, inhérent) ; placeholder de recherche tronqué
  à 360 px ; barre de navigation fixe visible au milieu des captures
  pleine page (artefact de capture) ; pas de skeleton (données
  locales, instantanées).
- **Correctif de synchro trouvé par les tests** : `synchroniserMaintenant`
  réécrivait un instantané périmé de la file et effaçait les actions
  ajoutées pendant une synchro en cours. Corrigé par fusion fonction-
  nelle (les actions connues prennent leur statut de synchro, celles
  ajoutées pendant sont conservées). Rien à changer côté serveur.
- **iOS (E)** : `npx cap sync android` + `npx cap sync ios` après les
  changements ; les dossiers générés sont gitignorés et régénérés par
  la CI — rien à téléverser pour eux. `MARKETING_VERSION` iOS vaut 1.0,
  pas 0.2.0 : inchangée.
- **Workflow** : le fichier local `.github/workflows/android.yml` est
  désormais byte-identique à main (JDK 21 + paquets explicites,
  SHA-256 52f17b26…) — rien à téléverser pour lui.
- **Vérification** : mobile `npm run build` 0 erreur, `npm test`
  44/44 (25 avant + 19) ; serveur `npm run build` 0 erreur,
  `npm test` 28/28 (23 avant + 5). Migration
  `20261205140000_v030_allocations_email` appliquée (deploy) sur dev.db.
- **Version** : 0.3.0, versionCode 2. Comptes de test inchangés pour
  livreur/animateur (téléphone + code 1234).

## D21 — Version 0.4.0 : inventaire boutiquier, vue temps réel admin, PostgreSQL, connexion admin repensée (2026-12-05)

- **Déclencheur** : Issa a testé la 0.3.0 (appel vocal, 2026-12-05
  ~16:04 JST) et a demandé : (1) une plateforme d'inventaire dédiée
  au gérant de boutique — tous les produits du magasin avec quantités
  restantes, ventes du jour, commandes faites, suivi temps réel
  partagé avec la page admin, vue différente, finalité différente ;
  (2) PostgreSQL pour capturer toute l'activité dans une seule base
  et prédire les prochaines commandes / livraisons ; (3) repenser
  l'UI/UX du champ e-mail admin sur l'écran de connexion.
- **« Mon inventaire » (boutiquier)** : écran de détail (pas un 6e
  onglet) — ventes du jour (journal + enregistrement en 2–3 appuis,
  décrémente le stock), stock complet (16 références, photos,
  quantités restantes en unités de vente, pastille mot + couleur,
  jours restants, quantité suggérée), comptage (compté contre attendu,
  écart en toutes lettres), ajustements (casse / périmé / réception /
  achat ailleurs, motif obligatoire pour casse et périmé). Règles D2
  réutilisées (couverture 7 jours, fenêtre 14 jours, seuils 3/1 jours,
  EXEMPLE). Une seule source de vérité : l'aide partagée
  `inventaireBoutique` (data/admin.ts) sert l'écran boutiquier et le
  tableau de bord admin — les deux montrent les mêmes chiffres pour
  la même boutique.
- **Vue temps réel admin** : section « Stock en temps réel » dans
  AccueilAdmin — stock vivant par produit et par boutique, ventes du
  jour par boutique, alertes ; préfère les données tirées du serveur
  (`GET /api/sync/pull` → `inventaire`) quand elles existent, sinon
  stock vivant local (B104) et stocks déclarés EXEMPLE (autres
  boutiques). L'admin décide les livraisons depuis cette vue (bouton
  « Allouer » inchangé). La confidentialité D8/D17 est inchangée :
  quantités et alertes seulement, jamais de prix de vente au détail,
  de marge ni de détail du cahier de crédit.
- **Synchro inventaire** : nouvelles actions FIFO idempotentes
  `daily_sale` {boutiqueId, produitId, quantite, jour},
  `stock_count` {boutiqueId, lignes[{produitId, quantiteComptee}],
  jour}, `stock_adjust` {boutiqueId, produitId, type
  CASSE|PERIME|RECEPTION|ACHAT_AILLEURS, quantite, motif?} (motif
  requis pour CASSE/PERIME → 422 sinon ; stock insuffisant → 409 ;
  boutiquier d'une autre boutique → 403). Nouveaux modèles
  `VenteJour` et `Comptage`. Convention COMPTAGE : « mise à jour » —
  le mouvement porte la quantité comptée et le stock est remplacé
  par cette quantité (reprise du mobile, mode `compte`) ; seuls les
  écarts créent un mouvement. `CASSE` ajouté à l'énumération
  `TypeMouvementStock` (la casse passait jusque-là pour du `PERIME`
  avec motif « casse »). Endpoints `GET /api/inventaire` (admin) et
  `GET /api/inventaire/:boutiqueId` (admin / boutiquier propriétaire).
  Détail : `docs/SYNC.md` §3/§4/§7.
- **PostgreSQL** : fournisseur Prisma `sqlite` → `postgresql`,
  migration `20261205160000_v040_postgres` (schéma complet, 389
  lignes, générée par `prisma migrate diff --from-empty
  --to-schema-datamodel`). Dev local : `docker-compose`
  (`server/docker-compose.yml`, Postgres 16, identifiants dev-only
  étiquetés). Piège documenté (`docs/POSTGRES.md`) : `migrate deploy`
  sur une base qui a connu les migrations SQLite exige d'abord un
  `prisma migrate resolve --applied` **par migration** (plusieurs
  `--applied` dans un seul appel n'en marquent qu'un seul). Aucune
  URL de serveur en dur nulle part (vérifié par grep). **Hébergement
  non provisionné** : la base gratuite Render expire (30 jours selon
  la doc en vigueur, à vérifier à la création) — sans passage au plan
  payant, les données sont perdues ; prévoir `pg_dump`. Étapes
  exactes dans `docs/POSTGRES.md` §3 — décision à Issa.
- **Connexion admin repensée** : cause trouvée — le CSS global ne
  stylisait que les champs `text`/`number` ; les champs `email`/`tel`/
  `password` tombaient sur le style navigateur par défaut (sans
  hauteur 56 dp ni bordures). Corrigé : sélecteur étendu + composant
  partagé `ChampSaisie` (libellé, aide, bouton d'effacement,
  validation en direct avec message lisible, états focus/erreur),
  appliqué à l'e-mail admin, à l'identifiant boutique, au téléphone
  terrain (pastille +223 conservée) et au code personnel. Contrôle
  visuel à 360 px : 12/12 (champ 56 px, coins 12 px, erreur en ligne,
  effacement, pas de débordement).
- **Vérification** : mobile `npm run build` 0 erreur, `npm test`
  62/62 (44 avant + 18) ; serveur `npm run build` 0 erreur,
  `npm test` 35/35 (28 avant + 7) contre Postgres local installé
  dans la VM (apt, PostgreSQL 16). Contrôle visuel inventaire +
  temps réel à 360 px : 12/12, parcours complet d'une vente vérifié
  dans le navigateur.
- **Version** : 0.4.0, versionCode 3. iOS `MARKETING_VERSION` reste
  1.0 (inchangée, comme en 0.3.0). Comptes de test inchangés.

## D22 — Version 0.4.1 : commandes par boutique, un seul bouton de déconnexion admin (2026-12-06)

- **Déclencheur** : Issa a testé la 0.4.0 sur son Pixel 9a, connecté en
  admin, et a remonté 2 points : (1) le nombre de commandes affiché doit
  être par boutique, pas un seul total global, pour comprendre et éviter
  toute confusion ; (2) deux boutons « Se déconnecter » sur le tableau
  de bord admin (en haut et en bas) — supprimer celui du haut, garder
  celui du bas.
- **Commandes par boutique (1)** : le KPI global « Commandes du jour »
  est supprimé du tableau de bord. Nouvelle carte « Commandes par
  boutique » : une ligne par boutique (« X en cours · Y livrée(s) »)
  calculée avec le même helper partagé `performanceBoutique`
  (data/admin.ts) que les cartes boutiques et que « Mes performances »
  du boutiquier — les trois écrans montrent les mêmes chiffres pour la
  même boutique. Le seul total qui reste est étiqueté explicitement
  « Total réseau (toutes boutiques) », sous le détail par boutique, avec
  le nombre en attente de validation. Aucune autre fonctionnalité
  ajoutée ; les cartes boutiques affichent déjà leurs propres chiffres
  et sont inchangées.
- **Déconnexion admin (2)** : le bouton d'en-tête de `App.tsx` est
  masqué uniquement quand l'admin est sur son tableau de bord
  (`role === 'admin' && ongletActif === 'accueil'`). Le gros bouton
  rouge du bas du tableau de bord (56 dp, un appui, hors ligne) est le
  seul « Se déconnecter » de cet écran. Les autres rôles et les autres
  écrans admin gardent le bouton d'en-tête, inchangés.
- **Vérification** : mobile `npm run build` 0 erreur, `npm test` 64/64
  (62 avant + 3 nouveaux − 1 retiré du test.each de l'en-tête, qui ne
  couvre plus l'admin sur le tableau de bord) ; serveur `npm run build`
  0 erreur, `npm test` 35/35 (inchangé, aucune modification serveur —
  le Postgres local de la VM avait été arrêté entre la 0.4.0 et cette
  version : réinstallé/redémarré via apt pour faire tourner la suite,
  rôle `koroboro` / base `koroboro_dev` recréés selon docs/POSTGRES.md).
- **Version** : 0.4.1, versionCode 4. iOS `MARKETING_VERSION` reste 1.0
  (inchangée). Comptes de test inchangés.

## D23 — Structure et doublons (2026-12-06, branche `design/structure-et-doublons`, PR #1)

Un sujet = un écran, un bouton par action. Fait sur cette branche :

- **Déconnexion** : voir D27 — le bouton unique « Se déconnecter » est en bas de chaque page pour tous les rôles (la version initiale de la PR mettait un seul bouton dans l'en-tête, ce qui a été changé à la demande d'Issa).
- **Accueil boutiquier** : une seule entrée stock (« Mon inventaire ») ; « Voir mon stock » retiré de la carte Alertes ; galerie photo en double retirée de « Mes performances » ; liste de prix fusionnée dans le bandeau du cycle ; carte « File d'attente » masquée quand elle est vide ; « Revoir le guide » déplacé dans « Ma boutique ». Icône distincte pour « Ma boutique » (⚑).
- **Tableau de bord admin** : « À traiter aujourd'hui » en tête ; le stock en temps réel et les cartes par boutique quittent l'accueil (15 580 px → 3 280 px à 360 px).
- **Onglet Boutiques** : une seule liste, qui fusionne le stock en temps réel et la liste des boutiques ; l'allocation et le détail stock/commandes/crédit sont dans la fiche boutique ; la carte « Diagnostic remonté du terrain » (doublon de « Ce qui lui manque ») est retirée.

Étude de structure complète (cycle hebdo, paliers de franchise, modèle de données cible) : document « Étude — Structure de l'application Koroboro Boutiki ».

## D24 — Un boutiquier ne voit que sa boutique (2026-12-06, demande d'Issa, PR #1)

Un compte boutiquier est rattaché à **une** boutique et n'ouvre que celle-ci ; l'admin voit toutes les boutiques (inventaire, stock, livraisons).

- **Mobile** : l'écran « Choisissez votre boutique » (qui listait les 5 boutiques après la connexion) est supprimé. La connexion ouvre directement la boutique du compte (`COMPTES_TEST[].boutiqueId` en démo, `boutiqueId` de la session serveur sinon). Un compte sans boutique voit un message d'erreur et n'entre pas.
- **Serveur** : un boutiquier sans boutique rattachée n'obtient pas de session (403) et est refusé sur toute l'API (hors santé et authentification) — les filtres « si boutiqueId alors… » ne peuvent plus laisser passer toutes les données. Dans `/api/sync`, les actions `commande`, `credit`, `remboursement`, `stock` et `reception` d'un boutiquier ne visent que sa boutique (403 sinon) ; le cahier de crédit reste écrit par le boutiquier seul.
- **Tests** : serveur 37/37 (2 ajoutés, qui échouent sans le correctif), mobile 67/67.

## D25 — Accueil boutiquier en parcours guidé (2026-12-06, demande d'Issa, PR #1)

L'accueil du boutiquier suit un ordre logique, une étape après l'autre :

1. **Présentation** : boutique, gérant, quartier, niveau (Membre, EXEMPLE), 3 chiffres (produits suivis, commandes en cours, jour de livraison) et la consigne de la semaine en une phrase.
2. **Étape 1 — Mon stock aujourd'hui** : 3 compteurs (En stock / À surveiller / Urgent), puis un graphique en barres **par produit** : partie pleine = stock restant, partie hachurée = quantité à commander, barre entière = objectif de 7 jours (8 produits les plus urgents, « Voir les 16 produits » pour le reste). Un produit non commandable garde son vide en gris. Le mot écrit accompagne toujours la couleur.
3. **Étape 2 — Préparer ma commande** : graphique en barres du **montant à payer par produit** (FCFA, échelle commune, quantité × prix) et le total à payer à la livraison ; « Préparer ma commande » remplit le panier et ouvre le catalogue, où le boutiquier vérifie puis envoie.
4. **Étape 3 — Suivre ma commande** : frise Envoyée → Reçue par Koroboro → En route → Livrée.

**Côté admin** : carte « Nouvelles commandes reçues » en tête du tableau de bord ; « Prendre acte » passe la commande en « Confirmée », et le boutiquier voit « Reçue par Koroboro ».

**Statut « en attente »** : une commande envoyée est désormais `en_attente` (avant : directement `confirmee`, donc l'admin ne la voyait jamais à valider). Serveur : valeur `EN_ATTENTE` ajoutée à `StatutCommande` (migrations `20261206120000` et `20261206120100`, appliquées après les `migrate resolve` de `docs/POSTGRES.md`), statut par défaut des nouvelles commandes, et `POST /api/commandes/:id/prise-en-compte` (admin, idempotent). Les actions admin du mobile restent locales comme avant (pas encore envoyées au serveur).

## D26 — L'admin ajoute des produits depuis l'interface (2026-12-06, demande d'Issa, PR #1)

Onglet admin « Produits » (ex-« Prix ») : bouton **« + Ajouter un produit »** en tête, sans toucher au code.

- **Formulaire** : nom, type (existant ou nouveau), format de livraison, format de vente, prix de vente, prix d'achat (admin seul, marge affichée), ventes estimées par semaine (pour les jours de stock et la quantité suggérée), photo (prise sur le téléphone, réduite à 256 px, ou reprise du catalogue), et **visible par** : toutes les boutiques, ou une sélection de boutiques cochées.
- **Effet** : le produit rejoint aussitôt le catalogue partagé (`lib/catalogue.ts`, sauvegardé sur l'appareil) ; le boutiquier ne voit que les produits ouverts à sa boutique (catalogue, stock, graphiques, commande), avec la pastille « Nouveau — pas encore en stock ». Les tableaux admin (performance, inventaire, alertes) ne comptent un produit que pour les boutiques qui l'ont.
- **Serveur** : colonnes `Produit.boutiques` (JSON d'ids, null = toutes) et `Produit.ventesSemaine` (migration `20261206130000`). Ajout par `POST /api/produits` ou par l'action de synchronisation `produit` (admin seul, 403 sinon, idempotente) ; le prix entre dans la liste en vigueur. `/api/produits`, `/api/prix`, `/api/sync/pull`, l'inventaire et la création de commande filtrent pour le boutiquier (commande d'un produit réservé à une autre boutique → 403).
- **Liste** : une ligne compacte par produit (photo, prix publié, marge, pastilles « Toutes les boutiques » / « Boutiques : … », « Ajouté par l'admin », « Rupture », « Brouillon modifié »), recherche et filtres par type ; prix et rupture s'ouvrent au toucher.
- **Pas encore** : modifier ou retirer un produit après coup (seuls prix et rupture se changent), changer sa liste de boutiques.
- **Tests** : serveur 40/40, mobile 73/73 (comptes de la branche PR #1 avant fusion finale).

## D27 — « Se déconnecter » en bas de chaque page (2026-12-06, demande d'Issa, PR #1)

« Se déconnecter » quitte l'en-tête et passe **en bas de chaque page**, juste au-dessus de la barre de navigation, une seule fois et pour tous les rôles. L'en-tête ne garde que le logo et le nom. Le bouton reprend le style de D22 (gros bouton rouge, 56 dp, un appui, hors ligne) et remplace le bouton du bas propre au tableau de bord admin : un seul « Se déconnecter » par écran, partout — le tableau de bord admin n'a donc ni bouton en haut, ni bouton propre en bas de sa carte, mais le bouton unique du pied de page.
## D28 — Version 0.4.2 : fusion finale de la PR #1 (2026-12-06)

Fusion locale de la PR #1 (branche `design/structure-et-doublons`, tête
gelée `e14356d`, 10 commits) dans `main` 0.4.1, avec l'autorisation
explicite d'Issa de fusionner et tester le code sur la machine.

- **Conflits résolus (4)** : `DECISIONS.md`, `App.tsx`, `Admin.tsx`,
  `fonctionnel.test.tsx`. `App.tsx` : l'en-tête ne porte plus aucun
  bouton (côté PR) ; `Admin.tsx` : la prise en compte `prendreActe`
  (côté PR) rejoint le code 0.4.1, carte « Commandes par boutique »
  conservée ; `DECISIONS.md` : D22 (0.4.1) conservée, entrées PR
  renumérotées D23–D27 (le second « D25 » de la PR, sur l'ajout de
  produits, devient D26, et la déconnexion en bas de page devient D27),
  la mention « un seul bouton dans l'en-tête » de la D23 initiale étant
  corrigée pour le comportement réel fusionné ; tests : le test
  d'en-tête prend la version PR (4 rôles, nom générique), le
  comportement fusionné étant couvert par le test v0.5.0 (un seul
  bouton, en bas, dans le pied de page).
- **Déconnexion** : un seul « Se déconnecter » par écran, en bas de
  page (pied de page de `App.tsx`, gros bouton rouge 56 dp), pour tous
  les rôles — le tableau de bord admin n'a donc ni bouton en haut, ni
  bouton propre en bas de sa carte. Vérifié : aucun écran ne montre
  deux boutons, aucun n'en montre zéro.
- **Contenu fusionné** : accès boutiquier cloisonné (D24), parcours
  guidé + graphiques par produit (D25), ajout de produits par l'admin
  (D26), statut `en_attente` + prise en compte (D25), nettoyage des
  accueils et « À traiter » (D23), déconnexion en bas (D27).
- **Migrations** : `20261206120000` (valeur `EN_ATTENTE`), `20261206120100`
  (défaut `EN_ATTENTE`), `20261206130000` (colonnes `Produit.boutiques`,
  `Produit.ventesSemaine`) — additives, existants inchangés. Sur un
  serveur hébergé, appliquer après la fusion :
  `npx prisma migrate deploy`. Aucun serveur hébergé pour l'instant ;
  la démo hors ligne (APK) n'est pas concernée.
- **Vérification** : mobile `npm run build` 0 erreur, `npm test` 79/79 ;
  serveur `npm run build` 0 erreur, `npm test` 40/40 (Postgres local ;
  rôle `koroboro` / base `koroboro_dev` recréés dans la VM, mot de passe
  `koroboro`, `DATABASE_URL` locale mise en forme canonique sans
  guillemets). Grep : « Commandes du jour » 0 occurrence,
  « Commandes par boutique » présent, « Choisissez votre boutique » 0
  occurrence.
- **Version** : 0.4.2, versionCode 5. Tag de release : `v0.4.2-android`.

## D29 — Phase 2 : modifier toute la fiche d'un produit, le retirer, le remettre (2026-12-06, demande d'Issa, PR #2)

Dans l'onglet admin « Produits », chaque produit ouvert propose maintenant, en plus des prix et de la rupture :

- **« Modifier la fiche »** : nom, type, format livré, format vendu, ventes estimées par semaine, photo et boutiques qui le voient (toutes ou une sélection). Vaut pour les produits de départ comme pour ceux ajoutés par l'admin. Refus clair si le nom est déjà pris. Les **prix** restent dans le brouillon puis la publication datée et journalisée (règle CDC n° 6), juste au-dessus dans la même carte.
- **« Retirer du catalogue »**, avec confirmation sur place (« Oui, retirer » / « Non, garder ») : le produit disparaît pour toutes les boutiques (catalogue, stock, commande) ; les commandes passées gardent leurs lignes. Une carte « Produits retirés » permet de le **remettre**.
- **Mobile** : modifications et retraits sauvegardés sur l'appareil (`koroboro-boutiki-catalogue-modifs-v1`) et envoyés par la file de synchronisation (actions `produit_modif`, `produit_retrait`).
- **Serveur** : `PATCH /api/produits/:id` et `POST /api/produits/:id/retrait` (`{ retire: false }` pour remettre), mêmes actions en synchro ; admin seul (403 sinon). Retrait = `actif = false`, rien n'est effacé ; un produit retiré n'est plus servi (`/api/produits`, `/api/prix`, `/api/sync/pull`, inventaire) ni commandable (409).
- **Limite connue** : un autre téléphone admin ne reçoit pas encore les modifications ni les retraits faits ailleurs (le tirage n'ajoute que les produits nouveaux).
- **Tests** : serveur 42/42, mobile 85/85 — vérifiés par Muse sur l'arbre fusionné avec main 0.4.3 (2026-12-06, Postgres 16 local ; mobile vitest 85/85, serveur node --test 42/42, dont les 2 tests phase 2).
- **Version** : 0.4.4, versionCode 7. Tag de release : `v0.4.4-android`.

## D30 — Espace admin : refonte design pro (2026-12-06, demande d'Issa)

Demande d'Issa : l'espace admin doit ressembler à un vrai outil de gestion,
présentable à un homme d'affaires malien — « très parfait et créatif », pas
amateur. Refonte visuelle uniquement (design, pas de fonctionnel), sur
toutes les plateformes : le code est web partagé (React + Vite + Capacitor),
la même build sert Android et iOS (`npx cap sync`) — pas de version web
iPhone, refusée par Issa (D20).

- **Numérotation** : cette entrée est D30 parce que la PR #2 (phase 2,
  modification complète + retrait des produits, branche
  `phase2/produits-modifier-retirer`, tête `9d2e82f`) prendra D29 à sa
  fusion — son entrée « D26 — Phase 2 » doit être renumérotée D29 (voir
  rapport de vérification PR #2 du 2026-12-06). Ordre décidé par Issa le
  2026-12-06 : « On attend le redesign, on rebase après » — le design
  part d'abord (sur main 0.4.2), la PR #2 est rebasée une fois sur
  l'admin redesigné, après que le design a atterri. Ne pas fusionner ni
  rebaser la PR #2 avant.
- **Ce qui change (visuel seulement)** : fond papier chaud `#f7f5f0` sur
  les écrans admin ; chaque titre d'écran devient un bandeau héro vert
  profond dégradé, liseré or, sur-titre « ESPACE ADMIN » (en CSS `::before`,
  aucun texte ajouté au DOM) et décor bogolan discret en filigrane ;
  cartes blanches à ombre douce, liseré vert, liseré or sur les cartes
  prioritaires (« À traiter aujourd'hui », « Commandes par boutique »,
  santé du stock) ; titres de section avec pastille or ; KPI en cartes à
  liseré or, libellé en petites capitales, valeur 30 px ; lignes
  « Commandes par boutique » aérées, total réseau en fond vert clair ;
  lignes de stock à vignettes 48 px ; boutons secondaires blancs à
  bordure verte. Identité conservée : vert profond `#14532d`, or `#f59e0b`,
  logo officiel inchangé.
- **Implémentation** : tout le visuel est scopé sous `.espace-admin`
  (racine de chaque écran admin) dans `apps/mobile/src/theme.css` (section
  « Espace admin — design pro ») ; `apps/mobile/src/screens/Admin.tsx` ne
  reçoit que des ajouts de noms de classe (18 remplacements, vérifiés un
  par un) ; `AdminCatalogue.tsx` n'est pas touché ; `App.tsx` (en-tête,
  pied de page, déconnexion) n'est pas touché. Les styles en ligne du
  composant `Kpi` et des blocs « Stock en temps réel » sont déplacés en
  classes CSS, valeurs identiques.
- **Garanties** : aucun texte, aucune donnée, aucune action, aucun flux
  modifié ; « Commandes par boutique » par boutique conservée, aucun
  retour du total global « Commandes du jour » ; exactement UN bouton
  « Se déconnecter » (gros bouton rouge du pied de page, tous rôles) ;
  démo hors ligne inchangée (aucune URL serveur, paiements simulés,
  WhatsApp en liens wa.me). Tests : mobile 79/79, serveur 40/40.
- **Plateformes (connexion + fonctionnement)** : la connexion admin
  (e-mail seul `admin@koroboro.example`, code 1234, session 7 jours en
  `localStorage`) et tous les flux admin (tableau de bord, « Prendre
  acte », catalogue et ajout de produit, allocations, déconnexion unique)
  sont du code web partagé, sans appel natif — la même build `dist/`
  est copiée par `cap sync` dans Android et iOS (vérifié : le CSS
  compilé contient 29 occurrences de `espace-admin` des deux côtés).
  Vérification navigateur réel à 360 px (login admin, prise en compte,
  ajout de produit, allocation, déconnexion + reconnexion) : voir le
  rapport de contrôle visuel dans `koroboro-boutiki-admin-design/
  visual-check/` (32 captures ; 2 défauts trouvés et corrigés :
  débordement Finances J+90 — `flex-wrap` des lignes admin ;
  titre héro « Fournisseurs & litiges » — padding droit 76 px ;
  revérifiés 360 px / 0 débordement dans `visual-check/recheck-fixes/`).
  iOS : pas de Mac ni de compte Apple Developer — pas de compilation
  Xcode ni de test sur appareil ; restent impossibles tant que le
  compte Apple Developer n'existe pas (D20). Police système
  (San Francisco iOS / Roboto Android), safe-area via
  `env(safe-area-inset-bottom)`, tap-highlight iOS neutralisé dans
  l'espace admin.
- **Version** : 0.4.3, versionCode 6. Tag de release : `v0.4.3-android` (décision d'Issa le 2026-12-06 : le design sort seul en 0.4.3 ; la 0.5.0 combinée PR #2 + design n'est plus d'actualité — la PR #2 sera rebasée après et prendra le numéro suivant).

## D31 — Tableau de bord admin : fiabilisation du flux produit + graphiques « Ventes & stock » (2026-12-07, demande d'Issa)

Demande d'Issa (2026-12-07) : retravailler la partie Admin, en priorité
l'ajout de produits — ciblage par boutique, toutes les informations
nécessaires, produit visible sur la plateforme du boutiquier y compris
dans les visualisations, avec son statut. Analyse préalable :
`koroboro-boutiki-admin-graphs/analyse-ajout-produit-admin.md` (8 manques
priorisés) et `ANALYSE-ET-PROPOSITION.md` (vues A + E + D). Décisions
d'Issa avant construction : stock de départ par bouton vers l'allocation
(n° 1), prix par boutique PLUS TARD (n° 2), statut « Nouveau » jusqu'à la
première réception en boutique (n° 5), ordre en deux étapes 0.5.0 puis
0.6.0 (n° 7). Les décisions n° 3 (ajout en masse), n° 4 (champs
supplémentaires) et n° 6 (variantes) restent ouvertes pour la 0.6.0.

- **Statut « Nouveau » unifié (A4, P0)** : le cas `ajouteParAdmin &&
  stock 0` est appliqué dans `pastilleStockBoutique` (`data/admin.ts`,
  comme `pastilleStock` côté boutiquier) ; un produit « Nouveau » ne
  compte plus comme une rupture dans `performanceBoutique`, dans
  `inventaireBoutique` ni dans `alertesRuptureParQuartier` (il y passe
  en « à surveiller ») ; il reste compté en alerte (ambre) — dans
  l'anneau il tombe donc en « À surveiller », pas en « En stock ».
  `pastilleStockBoutique` ne dit plus « En stock · Infinity jours »
  quand un produit n'a aucune vente estimée. `stockPourAdmin`
  (`Admin.tsx`) renvoie 0 (et non null) pour un produit ajouté par
  l'admin et visible par la boutique : la fiche boutique affiche elle
  aussi « Nouveau — pas encore en stock », et le produit figure dans
  les recommandations d'allocation de chaque boutique concernée.
- **Anneau « Santé du stock » (A5)** : le dénominateur n'est plus 16
  codé en dur mais `PRODUITS.length` filtré par `estVisible`, par
  boutique.
- **Validations alignées (A9, P1)** : prix de vente ≥ 1 000 FCFA
  partout (ajout mobile `verifierNouveauProduit`, serveur
  `creerProduit`, publication — qui l'exigeait déjà), prix d'achat
  strictement inférieur au prix de vente partout (mobile : `>=`
  refusé ; serveur : déjà strict), nom ≥ 3 lettres partout (mobile
  déjà, serveur `creerProduit` / `modifierProduit` : 2 → 3).
- **Confirmation par boutique + stock de départ (A7, C1)** : après
  l'ajout, une carte récapitulative liste les boutiques concernées
  avec l'état « Nouveau — pas encore en stock » et un bouton
  « Allouer le stock de départ » (ouvre la fiche de la première
  boutique concernée, onglet Boutiques, formulaire d'allocation
  pré-rempli avec la quantité suggérée) ; raccourci
  « + Ajouter un produit » dans « À traiter aujourd'hui » (ouvre
  l'onglet Produits, formulaire ouvert) ; filtre « Voir comme »
  (Toutes / #104 / #105 / …) dans le catalogue. Intentions de
  navigation ponctuelles dans `App.tsx` (une seule utilisation
  chacune, consommées au montage).
- **Correctif `quantiteRecommandee` (A12)** : la quantité recommandée
  utilise la consommation propre à chaque boutique
  (`joursRestantsBoutique` / `ventes14jPour`) au lieu de celle de B104 ;
  la signature devient `quantiteRecommandee(boutiqueId, produit,
  stock)` (deux appels mis à jour : fiche boutique, tournées).
  Commentaires `v0.5.0` → `0.4.2` (`AdminCatalogue.tsx`,
  `lib/catalogue.ts`, `server/src/lib/catalogue.ts`) (C11).
- **Nouvelle section « Ventes & stock »** (tableau de bord, composant
  `GraphiquesAdmin`, helpers purs `lib/graphiques-admin.ts`) : 3 vues en
  barres horizontales — A « Par boutique » (ventes 14 j, classées,
  bascule FCFA/unités, total réseau), E « Par produit » (réseau,
  classées, détail par boutique au tap), D « Stock par boutique »
  (petits multiples, top 5 urgents, barre = jours de stock restants,
  couleur = alerte, quantité à commander) — vue par défaut : D. La
  carte « Ventes détail » est remplacée par cette section ; l'anneau
  « Santé du stock » est conservé. Aucune donnée nouvelle (mêmes
  helpers et mêmes données EXEMPLE).
- **Garanties** : « Commandes par boutique » par boutique conservée ;
  un seul bouton « Se déconnecter » ; admin e-mail seul ; paiements
  simulés étiquetés ; démo hors ligne inchangée (un produit ajouté sur
  un téléphone n'atteint pas les autres sans serveur hébergé).
- **Tests** : mobile 97/97 (85 de base + 12 nouveaux), serveur 43/43
  (42 de base + 1 nouveau), build web 0 erreur.
- **Version** : 0.5.0, versionCode 8. Tag de release : `v0.5.0-android`.

## D32 — Plateforme Livreur : tournée, livraison partielle, caisse, historique, guide (2026-12-08, demande d'Issa)

**Contexte :** Issa a demandé de travailler la plateforme Livreur en parallèle
du redesign Boutiquier. Audit du parcours livreur (spec v2 §4.3, L01–L06) :
la tournée affichait tous les arrêts dépliés avec leurs formulaires complets
sur une seule page très longue, sans adresse ni téléphone par arrêt, sans
bouton « Appeler », avec les allocations de tous les livreurs et de tous les
jours ; une livraison partielle (produit manquant / abîmé) n'avait pas de
parcours — le livreur devait soit tout confirmer, soit signaler un problème
qui bloquait la livraison ; la caisse n'avait pas de remise des espèces à
l'admin ; l'historique était figé (graine EXEMPLE) et la tournée terminée
disparaissait ; le livreur n'avait pas de guide de première ouverture.

**Décision :** améliorations de développement 0.6.0, dans la copie de travail
`koroboro-boutiki-livreur-060-staging` (arbre 0.5.0 vérifié, main 3bdac08).
Aucun upload GitHub, aucune PR — la mise en ligne attend la revue d'Issa
(et la vérification du travail de Claude sur le repo).

- **Tournée : liste compacte + détail d'arrêt (L01/L02)** : un arrêt à la
  fois — la liste montre le statut, le montant et l'adresse ; le détail
  s'ouvre au tap (« Ouvrir l'arrêt » / « Voir le détail ») avec les
  produits, l'encaissement et le signalement. Barre de progression
  (« X arrêt(s) sur Y livré(s) ») et pastille « Prochain arrêt » sur le
  premier arrêt non résolu. Total de la tournée affiché en grand.
- **Adresse + téléphone + « Appeler » (L01)** : chaque boutique a une
  adresse descriptive EXEMPLE (`Boutique.adresse` — « Près du marché de… »)
  affichée sur l'arrêt, et un lien `tel:+223…` vers son téléphone EXEMPLE.
- **Allocations filtrées** : le livreur ne voit que SES allocations, pour
  la tournée du jour (même livreur, même jour) — plus celles des autres
  livreurs ni des autres jours.
- **Livraison partielle (L02/L06)** : chaque produit est vérifié
  (Livré / Manquant / Abîmé, bouton « Tout livré ») ; seuls les produits
  livrés sont encaissés (valeur livrée = Σ prix × quantité des lignes
  livrées) ; un signalement part automatiquement à l'admin pour les
  produits non livrés (motif « Produit manquant » ou « Colis abîmé »).
  Charge `livraison` : `montantEncaisse` = valeur livrée et
  `motifEcart` = « Produit manquant » par défaut (requis côté serveur
  quand le montant diffère du total) — la règle 422 existante est
  respectée, aucun changement serveur.
- **Signalement en grandes cartes (L03)** : les 8 motifs sont des boutons
  à toucher (plus de menu déroulant), avec la précision en texte.
  Photo : toujours impossible dans cette maquette (prise de photo avec
  l'appareil = phase suivante).
- **Caisse : remise des espèces (L02)** : bouton « J'ai remis les espèces
  à l'admin » avec le montant, le reste à remettre et l'historique des
  remises du jour. Action locale `remise_caisse` (sans charge serveur —
  aucun endpoint de remise côté serveur) ; la remise n'est visible que
  sur ce téléphone tant qu'il n'y a pas de serveur hébergé.
- **Historique réel (L04)** : la tournée terminée est archivée
  (`tourneesPassees` dans l'état local, persisté) et apparaît dans
  l'historique avec son détail (arrêts, montants, problèmes) ; total du
  mois en haut ; détail d'une tournée au tap.
- **Guide du livreur** : 3 écrans à la première ouverture (tournée,
  livrer/encaisser, signaler/remettre), re-voyable depuis l'onglet
  « File » (« Revoir le guide du livreur »).
- **Garanties** : « Commandes par boutique » conservée ; un seul bouton
  « Se déconnecter » ; le livreur ne voit toujours ni les prix d'achat,
  ni les marges, ni les cahiers de crédit ; paiements simulés étiquetés ;
  démo hors ligne inchangée.
- **Tests** : mobile 109/109 (97 de base + 12 nouveaux), serveur 44/44
  (43 de base + 1 nouveau : livraison partielle acceptée côté serveur),
  build web 0 erreur.
- **Version** : 0.6.0, versionCode 9. Tag de release prévu : `v0.6.0-android`
  (après revue d'Issa).

## D33 — Design v2 « Comptoir » — PARTIE A : thème + coque app, boutiquier 0.7.0 (2026-12-08, demande d'Issa)

**Contexte :** le redesign boutiquier v2 PRO (« Comptoir ») a été livré comme
prototype interactif (`koroboro-boutiki-boutiquier-design/prototype-v2.html`,
DESIGN-SYSTEM.md §12, ANALYSE-ET-PROPOSITION.md §8) : Plus Jakarta Sans,
fond Mali animé, zone sûre corrigée, bottom sheets, nouvelles classes de
composants. La PARTIE A porte le thème et la coque dans l'app ; la PARTIE B
(écrans boutiquier, autre agent, en parallèle) utilise les classes définies
ici telles quelles. Arbre de travail `koroboro-boutiki-design-v2-070-staging`
(copie 0.6.0 livreur). Aucun upload GitHub, aucune PR — la mise en ligne
attend la revue d'Issa (et la vérification du travail de Claude sur le repo).

**Décision :** implémentation 0.7.0, thème + coque seulement — aucun écran
`apps/mobile/src/screens/*.tsx` touché, aucun changement `server/`, aucun
test modifié.

- **Police** : `plus-jakarta-sans.woff2` (27 Ko, embarqué, hors ligne)
  copié dans `apps/mobile/public/fonts/`, `@font-face` dans `theme.css`
  (url `/fonts/plus-jakarta-sans.woff2`). Police scopée à
  `.espace-boutiquier` : l'admin D30, le livreur et l'animateur gardent la
  police système. Chiffres tabulaires (`tabular-nums`) sur montants et
  quantités ; fond papier `#FBF8F1` sous `.espace-boutiquier`.
- **Tokens v2** (scopés boutiquier) : `--papier #FBF8F1`, `--or #D97706`,
  `--vert-doux #F0FDF4`, 4 ombres (`--ombre`, `--ombre-md`, `--ombre-forte`,
  `--ombre-flottante`), rayons `--r-lg 26px` / `--r-sm 12px`.
- **Contrat de classes** (nouvelles, pour la PARTIE B) : `.tiroir`,
  `.tiroir-montant`, `.carte-matin`, `.carte-matin-numero`, `.jauge`,
  `.jauge-remplissage`, `.jauge-ok`, `.jauge-ambre`, `.jauge-rouge`,
  `.grille-tuiles`, `.tuile`, `.tuile-choisie`, `.compteur`, `.compteur-btn`,
  `.compteur-valeur`, `.actions-rapides`, `.action-rapide`, `.feuille`,
  `.voile`, `.feuille-poignee`, `.etat-vide`, `.toast`, `.pastille-nouveau`
  (bordure pointillée or), `.bandeau-simulation` (noir/or), `.code-cases`,
  `.code-case`, `.carte-client`, `.avatar-client`, `.panier-collant`,
  `.progression`, `.barre-progression`, `.gros-caracteres` (corps 18 px,
  titres 29 px, boutons 19 px). Toutes définies ; les formes imbriquées du
  prototype (`.tiroir .montant`, `.tuile.choisie`, `.compteur button`,
  `.code-chiffres input`…) sont stylées aussi, en alias.
- **Zone sûre (bug v2, ANALYSE §8.1)** : le prototype corrigeait le bug avec
  une barre de statut simulée de 48 px en flux normal dans son cadre
  téléphone — impossible dans la vraie app, qui n'a pas de fausse barre.
  Ici `.entete-app` prend `padding-top: calc(10px +
  env(safe-area-inset-top, 0px))` ; `index.html` a déjà
  `viewport-fit=cover`. Sur un appareil sans encoche l'inset vaut 0 et le
  10 px de respiration reste ; rien ne peut passer sous la barre de statut
  du système.
- **Fond Mali (ANALYSE §8.2)** : les 3 couches SVG data-URI du prototype
  (bogolan losanges verts, indigo vagues bleues, Dogon zigzags ocre,
  opacité ~7 %) sont reprises à l'identique, mais en `position: fixed` sur
  la fenêtre (le prototype les avait en `absolute` dans le cadre 390×824) ;
  2 médaillons (`.medaillon`, rotation 140 s / 170 s), lueur ambre/indigo,
  dérive lente 70–95 s, frise bogolan 26 s. Parallaxe au scroll (facteurs
  0,05 / 0,10 / 0,15, `requestAnimationFrame`, `transform` uniquement) et
  onde dorée au tap (`.onde`, 0,7 s, `pointerdown`) — rendus seulement quand
  `role === 'boutiquier'`. `prefers-reduced-motion` coupe tout. Les cartes
  restent blanches et opaques.
- **En-tête cliquable** : logo + nom ramènent à l'accueil du rôle
  (`setOnglet('accueil')` + `setDetail(null)`), tous rôles.
- **Déconnexion en bottom sheet** : nouveau composant `Feuille` dans
  `components/ui.tsx` (voile + feuille + poignée, « Oui, se déconnecter »
  rouge + « Annuler ») ; le bouton du pied (texte « Se déconnecter »
  inchangé) ouvre la feuille, la confirmation appelle la déconnexion
  existante. Un seul bouton « Se déconnecter » dans le pied (D27 conservé).
- **Gros caractères** : `main.tsx` applique `gros-caracteres` sur
  `document.documentElement` au démarrage si `localStorage
  'koroboro-gros-caracteres' === '1'` (réglage posé par « Ma boutique »,
  PARTIE B).
- **Écarts au contrat de classes** : `.panier-collant` et `.progression` /
  `.barre-progression` n'existent pas dans le prototype (le prototype
  montre le récapitulatif du panier en carte verte en bas de l'écran panier
  et utilise `.barre-progres` + `<i>`) — ils sont définis ici dans le même
  langage visuel (panier collant vert, piste 8 px) ; `.pastille-nouveau`
  utilise une bordure pointillée or `#D97706` (le prototype mettait
  `#92400e`) ; les médaillons/lueur/onde du prototype s'appelaient
  `.fm-medaillon` / `.fm-lueur` / `.ondes` — les noms du contrat
  (`.medaillon`, `.lueur`, `.onde`) sont utilisés, les anciens noms restent
  en alias CSS. La « respiration » du fond au changement d'écran (`.respire`,
  950 ms) est définie en CSS mais non déclenchée (PARTIE B, si besoin).
- **Garanties** : aucune classe existante renommée ; styles admin
  (`.espace-admin`), livreur, animateur inchangés ; démo hors ligne
  inchangée ; paiements simulés étiquetés.
- **Tests** : typecheck `tsc --noEmit` 0 erreur (les tests existants ne
  sont pas modifiés ; le build final est fait par le parent).
- **Version** : 0.7.0, versionCode 10. Tag de release prévu : `v0.7.0-android`
  (après revue d'Issa).

## D34 — Plateforme Admin : tableau de bord réseau façon SerQ (2026-12-08, demande d'Issa)

Demande d'Issa (message + image de référence SerQ, 2026-12-08) : retravailler
la plateforme admin en parallèle — plus de fonctionnalités et de capacités
pour gérer et visualiser facilement, et une amélioration considérable de
l'interface comme celle de l'image (dashboard SerQ : navigation latérale,
cartes KPI avec tendances, graphique de tendances, donut, filtres, tableaux
propres ; app mobile avec hero, catégories, navigation basse à bouton
central). Instruction générale d'Issa : « Ajoutez tout ce qui est logique,
normal et opérable » — ne pas bloquer sur les choix en attente ; les vraies
informations (vrais noms, produits, prix) seront collectées plus tard.

- **Tableau de bord réseau (nouveau)** : filtre par quartier (Tous /
  Kalaban Coura / Sébénikoro / Badalabougou) en puces sous le titre — tout
  le tableau de bord suit le filtre (KPI, « Commandes par boutique »,
  anneau « Santé du stock », section « Ventes & stock », alertes). Le
  filtre ne fait que découper les mêmes données EXEMPLE.
- **KPI repensés façon SerQ** : pastille icône, valeur 26 px, liseré coloré
  par ton (vert / or / rouge / bleu) ; 2 nouvelles cartes : « Ventes 14 j
  — Total réseau » (FCFA + unités) et « Crédit clients dû » (total réseau
  + nombre de clients). Les 5 KPI existants sont conservés.
- **Nouvelle section « Vue réseau »** (composant `VueReseauAdmin`,
  helpers purs `lib/tableau-bord-admin.ts`) : donut « Ventes par type de
  produit — 14 jours » (SVG, même patron que l'anneau), barre empilée
  « Commandes par statut » (7 statuts, légende avec effectifs),
  classement « Top boutiques » (ventes 14 j, rang 1/2/3 doré), bouton
  « Partager le récapitulatif réseau » (texte court à copier pour
  WhatsApp, mêmes chiffres que le tableau de bord — pas d'envoi direct,
  comme le bon de préparation).
- **Cartes de pilotage** (composant `CartesPilotageAdmin`) : tournée du
  jour (arrêts livrés/total, montants), crédit clients (total réseau, plus
  gros dû), équipe terrain (visites animateur à faire, diagnostics
  remontés) — avec boutons vers Tournées, Finances, Notifications.
- **Bouton d'action central « + »** dans la navigation basse admin
  (façon « Quick Book » SerQ, cercle or surélevé, admin seulement) : ouvre
  directement le formulaire « Ajouter un produit » (même intention que le
  raccourci du tableau de bord, 0.5.0).
- **Bouton « Voir les dossiers en attente »** dans « À traiter
  aujourd'hui » quand une boutique est en attente (B112).
- **Décision d'Issa (2026-12-08)** : les produits « Nouveau » restent
  commandables (comportement inchangé de l'app ; le prototype disait
  qu'ils ne se commandent pas — tranché par Issa en faveur de la
  commande).
- **Correction** : id de tournée en double corrigé — tournée du jour
  `T-2026-12-12` (Samedi 12 déc. 2026), tournée passée `T-2026-12-05` ;
  le test d'archive attend désormais `T-2026-12-12`.
- **Choix notés (instruction « logique, normal et opérable »)** : pas de
  filtre de période 7 j / 30 j — les données EXEMPLE ne couvrent que
  14 jours, une tendance hebdomadaire serait inventée ; pas de recherche
  dans l'onglet Boutiques (5 boutiques seulement — le filtre quartier du
  tableau de bord suffit) ; le donut par type et le classement utilisent
  les ventes 14 j existantes, aucune donnée nouvelle.
- **Garanties** : identité D30 conservée (bandeau vert + « ESPACE ADMIN »
  doré, frise bogolan, papier chaud) ; « Commandes par boutique » par
  boutique conservée ; le seul total réseau s'appelle « Total réseau » ;
  un seul bouton « Se déconnecter » ; démo hors ligne inchangée ;
  paiements simulés étiquetés ; admin, livreur, animateur et boutiquier
  hors tableau de bord inchangés (le bouton central est admin seulement).
- **Tests** : mobile 124/124 (117 + 7 nouveaux : helpers, vue réseau,
  filtre quartier, récapitulatif, bouton central), serveur 44/44, build
  web 0 erreur.
- **Version** : 0.8.0, versionCode 11. Tag de release prévu : `v0.8.0-android`
  (après revue d'Issa).

## D35 — Paiements + promotions (2026-12-08, demande d'Issa)

Demande d'Issa (2026-12-08) : intégrer les moyens de paiement sur chaque
opération qui en demande ; donner au boutiquier l'option d'enregistrer sa
carte bancaire et ses comptes Orange Money, Mobicash, Wave ; l'admin doit
avoir un accès sécurisé à ces informations enregistrées (masquées) et
recevoir les paiements de commandes sur le compte de l'entreprise ;
enregistrer toutes les transactions en détail et de façon sécurisée ;
promotions sur les produits, choisies par l'admin et visibles dans les
listes de commande. Architecture complète : `PAIEMENTS-ARCHITECTURE.md`.

- **Promotions (moteur)** : l'admin crée une promotion (produit, remise
  en % de 1 à 90 ou montant fixe ≥ 100 FCFA et inférieur au prix, période
  de validité) ; elle s'applique au catalogue, au panier et à la
  confirmation. Le serveur recalcule les prix remisés à la création de la
  commande (source de vérité) et stocke sous-total, remise et promotions
  appliquées ; le minimum de commande (20 000 FCFA, EXEMPLE) s'applique
  au total remisé. La plus grosse remise gagne en cas de chevauchement ;
  un produit n'est jamais gratuit (remise fixe < prix, prix final ≥ 1).
- **Moyens de paiement enregistrés** : le boutiquier enregistre Orange
  Money, Moov Money, Wave (numéro malien à 8 chiffres) et carte bancaire
  (Luhn, réseau Visa/Mastercard détecté, expiration MM/AA ; **jamais de
  CVV ni de code PIN demandé**). Seul l'affichage masqué est conservé
  (`+223 ••• •• 01`, carte `•••• 1234`) : le numéro complet n'entre
  jamais dans l'app, la base ni la file de synchro ; le serveur refuse
  toute donnée brute (numéro, PIN, CVV) avec 422, et le schéma ne
  possède aucune colonne pour la stocker. La tokenisation carte reste
  côté prestataire de paiement, en production seulement.
- **Vue admin « Paiements & registre »** : moyens enregistrés par
  boutique (masqués), vue de règlement (totaux reçus par moyen et par
  boutique), registre des transactions (référence, type, boutique,
  moyen, montant, statut, horodatage, journal d'audit). Références :
  `TRX-<commandeId>` (paiement de commande), `TRX-LIV-<commandeId>`
  (encaissement à la livraison), `TRX-RC-<id>` (remise d'espèces),
  `TRX-RMB-<id>` (remboursement de crédit). Le journal s'enrichit à
  chaque étape (création puis initiation du paiement) sans doublon.
- **Carte bancaire, 5ᵉ moyen** : ajoutée partout (commande, paiement,
  livraison, finances admin) derrière l'adaptateur de simulation,
  étiquetée SIMULATION comme les autres moyens.
- **Confidentialité (APDP)** : le registre ne porte jamais de nom de
  client — le cahier de crédit reste 100 % privé (boutique + montant
  seulement) ; le remboursement de crédit est tracé sans nom.
- **Promotions admin local-first (écart délibéré, à valider par Issa)** :
  contrairement à la règle stricte « admin en ligne seulement » appliquée
  aux coûts, la création d'une promotion est d'abord locale (la démo
  fonctionne sans serveur) puis poussée au serveur au mieux (best-effort
  POST/PATCH, avec une note si le serveur ne répond pas). Le serveur
  reste la source de vérité au moment de la commande.
- **Recommandation fournisseurs (recherche vérifiée, voir
  `PAIEMENTS-ARCHITECTURE.md`)** : **CinetPay en premier** (Orange +
  Moov + carte en une seule intégration), puis Wave direct (ou Kori si
  ses frais sont compétitifs), puis Orange direct, Moov direct en
  dernier (aucun portail développeur public trouvé). Aucune clé réelle
  n'est inventée : les appels réels restent derrière le fournisseur
  « simulé » étiqueté SIMULATION tant qu'Issa n'a pas fourni les comptes
  marchands et les clés.
- **Tests** : mobile 145/145 (124 + 21 nouveaux : moteur de promotions,
  masquage/Luhn, enregistrement masqué, registre, écrans admin),
  serveur 52/52 (44 + 8 nouveaux : promotions CRUD + validation,
  moyens masqués + 422, carte SIMULATION, registre, pull promotions),
  build web 0 erreur.
- **Version** : 0.9.0, versionCode 12. Tag de release prévu :
  `v0.9.0-android` (après revue d'Issa).

## D36 — Page détail produit boutiquier (0.9.0, 2026-12-08, bug signalé par Issa + graphique hebdo)

- **Bug** : dans « Mon inventaire », « Voir le détail » ne semblait rien ouvrir. Cause : le bouton mettait à jour un état local et `<DetailInventaire>` était rendu EN LIGNE à la fin de la liste des produits — sur téléphone le panneau apparaissait tout en bas, invisible sans faire défiler toute la liste. Capture d'Issa : cartes Thé Achoura, Huile Dinor 20 L, Lait Nido 2,5 kg.
- **Correction** : « Voir le détail » (carte ou bouton) ouvre une VRAIE PAGE plein écran (`detail-produit`, même patron que les vues de détail B09/B14/B16/B20–B26, bouton « ← Retour à l'inventaire ») ; le panneau en ligne est supprimé.
- **Contenu de la page** : stock actuel (quantité, jauge, jours restants, quantité suggérée, péremption, seuils) ; ventes (aujourd'hui, 14 jours, quantité restante) ; achat (dernières commandes du produit : n°, date, quantité, prix unitaire, total, grossiste, statut, paiement) ; livraison (trace : commande → livreur + statut + date, réceptions avec date) ; graphique « Ventes par semaine » (8 semaines, barres verticales CSS seules, même langage que les graphiques admin, semaine en cours en or, semaine la plus forte, tendance hausse/baisse/stable).
- **Graphique hebdo — honnêteté des données** : les données EXEMPLE ne contiennent pas de relevés hebdomadaires bruts. La répartition est une ESTIMATION déterministe calculée à partir des ventes 14 jours (`ventesHebdoPour`, data/admin.ts), étiquetée comme telle à l'écran ; les 2 dernières semaines totalisent exactement les ventes 14 jours, donc le graphique est cohérent avec les chiffres de la page. D34 rappelait qu'une tendance hebdomadaire serait inventée : ici elle est affichée comme estimation, jamais comme des relevés réels (demande explicite d'Issa).
- **Tous les produits, y compris les nouveaux (précision d'Issa)** : rien n'est codé en dur par produit — tout est calculé à partir des données du magasin pour le produit affiché. Un produit ajouté par l'admin depuis l'interface a sa page détail fonctionnelle dès sa création : état vide propre (« Aucune vente enregistrée pour le moment », graphique à 0, stock = stock de départ alloué ou 0, pastille « Nouveau ») ; les chiffres se remplissent au fur et à mesure des ventes et réceptions. Le helper retourne que des 0 quand les ventes 14 jours valent 0 (le décalage des semaines 1–6 ne crée jamais de ventes à partir de rien).
- **Montants** : la liste de l'inventaire reste en quantités seules ; la page détail montre aussi les montants de SES propres achats (commandes passées : prix unitaire, total), demandés par Issa.
- **Tests** : mobile 129/129 (124 + 5 nouveaux : helper hebdo et cohérence 14 j, navigation « Voir le détail » sans panneau en ligne, page détail P02 avec graphique, achat + livraison P01, produit admin à l'état vide), serveur inchangé, build web 0 erreur.
- **Version** : 0.9.0, versionCode 12. Tag de release prévu : `v0.9.0-android` (après revue d'Issa).

## D37 — Sécurité 0.9.0 (2026-12-08, demande d'Issa : « résous tous les problèmes de vulnérabilité »)

- **Code 1234 interdit en production** : le code de démonstration, documenté publiquement, ne fonctionne jamais quand `NODE_ENV=production` (refus 401 générique sur `/api/auth/verifier-code` et `/api/auth/login`). En production, les codes doivent être des codes à usage unique émis par SMS — le seed 1234 ne doit jamais être un code réel.
- **Hachage des codes en scrypt** : `hashCode()` produit désormais `scrypt:<sel aléatoire>:<dérivé>` (Node `crypto.scryptSync`, sel 16 o par compte). Les anciens hachés sha256 à sel fixe (bases de développement) restent acceptés et sont migrés vers scrypt à la première connexion réussie.
- **Secret de session** : `KOROBORO_SESSION_SECRET` doit faire 32 caractères au moins en production (erreur au démarrage sinon) ; en dev, le secret fixe documenté reste accepté.
- **Limitation de débit** : `/api/auth/*` — 10 tentatives / 15 min par identifiant (le code n'a que 4 chiffres) ; API — 600 appels / 15 min par adresse. En mémoire, par instance (désactivée en test) ; un déploiement multi-instances exigera un limiteur partagé (Redis).
- **En-têtes de sécurité** : `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, `Cross-Origin-Resource-Policy`, CSP `default-src 'none'` ; `X-Powered-By` désactivé ; CORS à liste blanche (origines Capacitor + dev local + `KOROBORO_CORS_ORIGINS`) ; corps JSON limité à 200 Ko ; JSON mal formé -> 400 JSON (jamais de page HTML).
- **Catalogue authentifié** : `GET /api/produits` et `GET /api/prix` exigent désormais une session (n'importe quel rôle) — ils étaient servis aux anonymes.
- **Livreur cloisonné** : `GET /api/commandes`, `GET /api/commandes/:id`, `GET /api/tournees`, `GET /api/paiements/:id` et le `pull` de synchro ne montrent au livreur que ses propres tournées (par son nom) — avant, il listait toutes les commandes et toutes les tournées du réseau.
- **Animateur sans quartier ne voit rien** : boutiques, visites, diagnostics, commandes et `pull` renvoient `[]` au lieu de tout le réseau ; `GET /api/diagnostics?boutiqueId=` ne lève plus le filtre quartier (403 hors quartier).
- **Synchro : rôles manquants ajoutés** : `livraison` = livreur ou admin ; `visite` = animateur (son quartier) ou admin ; `signalement` = livreur seul ; `diagnostic` = contrôle quartier aussi côté synchro (il n'existait que côté REST). `moyen` d'encaissement validé contre la liste fermée (avant, un cast sans contrôle terminait en 500).
- **Retour idempotent vérifié** : une commande retrouvée par `id` ou `idempotenceKey` n'est renvoyée que si elle appartient à la boutique qui commande (403 sinon) — un boutiquier ne lit plus la commande d'une autre boutique en devinant son identifiant.
- **Validation et bornes** : lignes de commande validées (produit, quantité entière 1–100 000, sans doublon, moyen fermé, total plafonné à 100 000 000 FCFA) ; bornes sur quantités, montants de crédit (10 000 000 FCFA), prix (plafond), longueurs de textes (nom 120, note/message 500, titre 120) ; produit vérifié avant un mouvement de stock (404 au lieu de 500) ; types de signalement normalisés (codes historiques `CLIENT_ABSENT`… -> libellés français).
- **Notifications** : une notification ciblée par rôle ne se montre qu'à ce rôle (avant, la boutique correspondante suffisait) ; on ne marque lue que ses propres notifications.
- **Démo locale verrouillée** : quand une URL d'API est configurée (`VITE_API_URL` au build), le repli démo hors ligne (code 1234) est interdit et le code n'est plus affiché à l'écran — sinon n'importe qui ouvrirait n'importe quel rôle hors ligne avec le code public, serveur hébergé ou pas. Sans serveur configuré (APK de démonstration actuelle), le comportement est inchangé.
- **Android** : `android:allowBackup="false"` (le token de session ne part plus en sauvegarde système) et `android:usesCleartextTraffic="false"` explicite (targetSdk 35 l'interdisait déjà par défaut).
- **WebView** : méta CSP dans `index.html` (`default-src 'self'`, `frame-src 'none'`, `object-src 'none'`, `connect-src` ouvert en http/https car l'URL du serveur n'est connue qu'au build).
- **Token en clair dans le localStorage** : limite connue, documentée dans le code (`lib/store.ts`) — la WebView Capacitor est cloisonnée à l'app et la sauvegarde est désactivée, mais ce n'est pas un coffre chiffré. Durcissement prévu : `@capacitor/secure-storage` (Keystore/Keychain), avant le premier déploiement avec des données réelles.
- **Dépendances** : `npm audit` bloqué dans la VM (endpoint refusé par la politique du registre) ; vérifié par `npm outdated` : tout est à la version « Wanted » (Express 4.22.3, Vite 6.4.6, React 19.3.1, Prisma 6.19.3). Montées majeures notées, non faites ici (Express 5, Prisma 7, Capacitor 9, Vite 8 — migrations à planifier séparément).
- **Tests** : mobile 128/128 (124 + 4 nouveaux : garde démo, wa.me, CSP, manifeste), serveur 57/57 (44 + 13 nouveaux : `tests/securite.test.ts`), build web 0 erreur. Détail : `VERIFICATION-090-SECURITE.md`.
- **Version** : 0.9.0, versionCode 12. Tag de release prévu : `v0.9.0-android` (après revue d'Issa et fusion des trois chantiers 0.9.0 : paiements, détail produit, sécurité).
- **Reste à faire côté Issa** : secret `KOROBORO_SESSION_SECRET` (32 caractères au moins) et `KOROBORO_CORS_ORIGINS` à définir sur le serveur hébergé ; keystore de release pour signer l'APK autrement qu'en debug ; `@capacitor/secure-storage` avant les données réelles ; comptes marchands et clés opérateurs pour les paiements réels (chantier séparé).

## D38 — Préparation iOS 0.9.0 (2026-12-08, demande d'Issa : « travailler aussi pour la version iOS »)

- **Constat** : le projet natif iOS existait (`apps/mobile/ios/`, Capacitor 7.4.0)
  mais n'avait jamais été aligné sur les versions Android : `MARKETING_VERSION`
  1.0 et `CURRENT_PROJECT_VERSION` 1 depuis le début, aucun schéma Xcode
  partagé (`xcodebuild -scheme App` impossible), icônes en RGBA (Apple
  refuse une icône App Store 1024 avec canal alpha), région `en`.
- **Corrections** : versions iOS 0.9.0 / build 12 (Debug + Release) ;
  11 PNG AppIcon aplatis en RGB, pixels strictement identiques (alpha 255
  partout, vérifié) — badge KB officiel complet, rien de coupé, identique
  à `resources/icon.png` ; schéma `App.xcscheme` créé (cible App,
  `504EC3031FED79650016851F`) ; région `fr` dans `Info.plist` ;
  `package.json` mobile 0.8.0 → 0.9.0.
- **Vérifié** : bundle id `com.koroboro.boutiki` ; cible iOS 14.0 (minimum
  Capacitor 7) ; iPhone + iPad ; `capacitor.config.ts` cohérent (webDir
  dist, fond `#14532d`) ; Splash.imageset + LaunchScreen présents ;
  **aucune permission** demandée dans Info.plist (ni caméra, ni micro, ni
  localisation, ni contacts — l'appareil photo viendra avec une phase
  ultérieure, il faudra alors ajouter `NSCameraUsageDescription`) ;
  `npx cap sync ios` testé sous Linux (assets copiés, config régénérée,
  `pod install` et nettoyage Xcode ignorés faute de CocoaPods/Xcode) ;
  `npm run build` 0 erreur (avertissement chunk > 500 Ko pré-existant).
- **Workflow CI iOS** : `.github/workflows/ios.yml` (runner macOS, build
  simulateur non signé, `CODE_SIGNING_ALLOWED=NO`, aucun secret) —
  déclenchement manuel ou tag `v*`. Il détecte les erreurs de compilation
  iOS ; il ne produit PAS d'IPA. Non déclenché (pas de push GitHub).
- **Limite honnête** : pas de Mac/Xcode sur la machine Linux — le build
  iOS réel n'a pas pu être vérifié localement ; la CI macOS le vérifiera
  au premier déclenchement. Aucun IPA, aucun test TestFlight possible
  avant le compte Apple Developer d'Issa (99 $/an). Checklist exacte
  dans `IOS-README.md`.
- **Périmètre** : aucune modification Android, aucune fonctionnalité
  (paiements, détail, sécurité : autres chantiers 0.9.0, fusionnés
  séparément). Le code web étant partagé, les fonctionnalités 0.9.0
  s'appliquent à iOS automatiquement une fois fusionnées.
- **Tests** : mobile 124/124 (base 0.8.0), build web 0 erreur.
- **Version** : 0.9.0, build iOS 12. Tag de release iOS prévu :
  `v0.9.0-ios` (après revue d'Issa, déclenche le workflow simulateur).

## D39 — Circuit livreur 0.9.0 : commande → livraison compatible entre Boutiquier, Admin et Livreur (2026-12-08, demande d'Issa)

- **Contexte** : Issa veut que la plateforme Livreur reçoive les commandes du boutiquier et les livre, à travers la plateforme Admin — un flux complet et opérable « comme un vrai business », avec carte GPS du Mali, messagerie entre les trois rôles, et une interface livreur claire (modèle Uber Eats pour le flux et la lisibilité seulement ; l'environnement, c'est le Mali).
- **Audit (12 manques, voir `VERIFICATION-090-LIVREUR.md` §1)** : pas de modèle de statut partagé ; validation admin locale seulement ; pas d'assignation au livreur (nom en texte libre, tournées locales) ; livreur sans acceptation/refus ni retrait ; livraison partielle invisible (statut « livrée ») ; pas d'échec de livraison ni replanification ; réception boutiquier écrasée par le tirage ; caisse non rapprochée ; pas de carte GPS ; pas de messagerie ; pas de pilotage des livraisons ; pas de règles d'assignation.
- **Modèle de statut PARTAGÉ** (`lib/circuit.ts`, `data/seed.ts`, serveur `StatutCommande`) : envoyée → validée par l'admin → préparée → assignée au livreur → acceptée → en livraison → livrée / livrée (partielle) / échec de livraison → confirmée (réception boutiquier). Mêmes libellés partout (`libelleStatut`, `tonStatut`) : boutiquier, admin et livreur lisent le même mot ; frise boutiquier en 5 étapes (Envoyée → Reçue par Koroboro → Assignée au livreur → En route → Livrée).
- **Circuit complet** : validation admin (en_attente → confirmee, action `commande_validee` en file, au lieu de « En route » en local) ; préparation (confirmee → preparee) ; assignation admin avec règles (livreur disponible, quartier couvert, charge < 8 arrêts — `livreursEligibles`, raison affichée quand inéligible) ; file de réception livreur (accepter / refuser avec motif, retour à l'admin) ; retrait au stock central (acceptee → en_route, jambe 1) ; livraison totale/partielle (partielle → `livree_partielle`, jamais « livrée » trompeuse) ; échec structuré (5 motifs : Client absent / Adresse introuvable / Refus de réception / Boutique fermée / Autre) + replanification admin (echec → confirmee) ; confirmation boutiquier (réception) ; règlement des espèces (remise de caisse + rapprochement attendu/encaissé/remis/à rapprocher dans le pilotage admin).
- **Offline** : chaque transition met en file une action avec charge (FIFO idempotente, `idempotenceKey`) — une livraison faite hors ligne remonte dès le retour du réseau, sans doublon. Deux protections au tirage : la réception locale survit (`receptionnee` ne redevient pas « livrée ») et une commande avec une action du circuit en file garde son statut local tant que l'action n'est pas partie. Messages idempotents par `messageId`, fusion sans doublon (par id, puis par commande + auteur + texte).
- **Carte GPS du Mali** : Leaflet + tuiles OpenStreetMap (libre, sans clé API), centrée sur Bamako (12.6392, -8.0029) ; arrêts numérotés de la tournée, position du livreur (EXEMPLE), itinéraire tracé à vol d'oiseau (EXEMPLE) + heure estimée d'arrivée (25 km/h en ville, min 5 min) ; adresse cliquable → itinéraire dans l'app + bouton « Ouvrir la navigation » (lien Google Maps standard, sans clé). Hors ligne : repli propre — liste des arrêts avec quartier + repère + téléphone + « Appeler ».
- **Messagerie** : fil par livraison (livreur ↔ admin ↔ boutiquier de la commande), horodatée, 500 caractères max, dans la file offline ; visible par les trois rôles concernés (pull filtré par rôle côté serveur, `MessageLivraison`).
- **Design livreur (Uber Eats, flux et clarté seulement)** : une commande = une grande carte (boutique, quartier + repère + téléphone, résumé des articles, montant à encaisser, statut, une seule action principale à la fois) ; deux jambes visibles (retrait stock central → livraison boutique) ; gains du jour sur la tournée. Adresses maliennes : quartier + repère + téléphone, bouton « Appeler » à portée ; tout en français, FCFA, Orange Money / Moov / Wave / espèces ; aucune adresse, devise ou repère japonais/australien dans le circuit (voir `VERIFICATION-090-LIVREUR.md` § « Contexte Mali »).
- **Ce qui change pour les écrans existants** : validation admin ne met plus « En route » directement ; la validation en masse admin n'exige plus d'être en ligne (mise en file) ; le statut « livrée » d'une livraison partielle devient « livrée (partielle) » ; libellés de statut unifiés via `lib/circuit.ts` (`statutCommandeLabel`, `statutLabel`).
- **Ce qui ne change pas** : un seul bouton « Se déconnecter » rouge en pied de chaque écran ; numéros de commande par boutique ; jamais « Commandes du jour » ; règle d'or espèces/mobile money ; paiements simulés étiquetés (les comptes marchands réels attendent le chantier paiements) ; données EXEMPLE étiquetées, rien de réel inventé.
- **Tests** : voir `VERIFICATION-090-LIVREUR.md` § « Tests » (circuit complet nominal + partiel + échec + hors ligne, carte, messagerie, flux accepter → itinéraire → récupéré → livré).
- **Version** : 0.9.0, versionCode 12.

## D41 — Moyen de paiement par défaut du boutiquier (2026-12-08, demande d'Issa)

- **Contexte** : à la création d'un compte Boutiquier, on choisit l'option de paiement enregistrée par défaut ; elle apparaît sur les informations du boutiquier. Ensuite le boutiquier peut la changer lui-même, ou demander le changement auprès de l'admin.
- **Modèle** : `MoyenDefaut` (mobile, `data/seed.ts`) et colonnes `moyenDefautType / moyenDefautLabelMasque / moyenDefautDerniersChiffres / moyenDefautMoyenId` (serveur, `Boutique`) — type + référence **masquée seulement**. `moyenId` relie le défaut à un moyen enregistré (absent pour « Espèces »). Migration `20261208120000_v091_moyen_defaut` (table `DemandeChangementMoyen` + champ `adresse` ajouté à `Boutique`, qui manquait côté serveur). Sécurité D37 inchangée : validation masquée uniquement (`validerMoyenDefaut`, `validerChargeMoyen`), donnée brute refusée 422, aucune colonne pour un numéro complet, un PIN ou un CVV.
- **Création du compte (admin)** : `CreationBoutiquierAdmin` dans « Boutiques affiliées » — nom, gérant, téléphone du compte (8 chiffres, sert de connexion), quartier, repère, RCCM/capacité facultatifs, et « Moyen de paiement par défaut » obligatoire : Orange Money / Moov Money / Wave / Carte bancaire / **« Espèces » proposé par défaut** (choix d'Issa laissé ouvert : Espèces est la valeur par défaut proposée ; il peut demander un autre défaut à la création). Pour un compte mobile money, l'admin saisit le numéro (8 chiffres) ; pour une carte, les 4 derniers chiffres + réseau choisi (Visa/Mastercard/Autre carte) + titulaire facultatif — le numéro saisi sert à construire le libellé masqué, puis il est jeté. La boutique naît « en_attente » (approbation admin ensuite) ; le compte de connexion est créé côté serveur (téléphone + code 1234 de démonstration, comme les comptes graine) et apparaît dans la liste des comptes de test de l'écran de connexion démo (`comptesAjoutes` dans le store, `EcranConnexionBoutique`). Le défaut électronique est aussi enregistré comme moyen de la boutique (masqué) pour que le boutiquier le retrouve dans « Mes moyens de paiement ».
- **Affichage** : fiche boutique admin (carte « Moyen de paiement par défaut », `MoyenDefautFicheAdmin`) et « Ma boutique » du boutiquier (ligne dédiée + pastille « Par défaut ») ; « Paiements & registre » affiche le défaut par boutique (« Par défaut : … »).
- **Changement direct** : boutiquier — bouton « Définir par défaut » sur chaque moyen enregistré dans « Mes moyens de paiement » (`magasin.definirMoyenDefaut`) ; admin — chips des moyens enregistrés + « Espèces » sur la fiche boutique. Retirer le moyen par défaut fait retomber le défaut sur « Espèces » (jamais de défaut vers un moyen retiré).
- **Demande à l'admin** : le boutiquier choisit le nouveau moyen et envoie (`magasin.demanderChangementMoyen`) ; une seule demande en attente par boutique à la fois. L'admin la traite dans « Paiements & registre » : **Appliquer** (le défaut change ; le moyen est enregistré s'il ne l'était pas) ou **Refuser avec un motif obligatoire** (visible par le boutiquier). Le boutiquier voit le statut de sa demande (en attente / appliquée / refusée + motif).
- **Serveur** : logique partagée `lib/moyen-defaut.ts` (REST + synchro) — `POST /api/boutiques` (admin), `GET/PATCH /api/boutiques/:id/moyen-defaut` (admin, ou boutiquier de sa propre boutique — 403 sinon), `POST/GET /api/demandes-changement-moyen`, `PATCH /api/demandes-changement-moyen/:id` (admin, décision APPLIQUER/REFUSER, motif obligatoire pour refuser, 409 si déjà traitée). Actions de synchro `boutiquier_cree` (id local B113… repris tel quel, idempotence), `moyen_defaut`, `demande_changement_moyen`, `demande_changement_moyen_traitee` (FIFO idempotentes, `lib/sync.ts`).
- **Graine EXEMPLE** : B104 a pour défaut Orange Money `••• •• 01` (ME-01) ; B105/B106/B109/B112 ont « Espèces ». Seed serveur : moyens ME-01/ME-02 pour B104 + défauts (nettoyage ajouté pour `moyenEnregistre`, `demandeChangementMoyen` et `transaction`, qui référencent les boutiques).
- **Point d'attention (conception)** : le téléphone du compte boutiquier est à la fois l'identifiant de connexion et (souvent) le numéro du compte mobile money. Il est légitimement stocké comme identifiant (comme `EtatLocal.telephone` déjà persisté à la connexion) — la règle « jamais de numéro complet » porte sur le **moyen de paiement** : le moyen enregistré et la charge de synchro ne portent que le masqué (label + 2/4 derniers chiffres). Le test de création vérifie cette distinction explicitement.
- **Tests** : mobile 192/192 (14 nouveaux D41 : validation, construction masquée, graine, affichage, changement direct, demande + application/refus, registre admin, création Orange Money / Espèces / refusée, retrait du défaut, fiche admin, demande via l'écran), serveur 82/82 (9 nouveaux, `tests/moyen-defaut.test.ts` : création + connexion, 422/409/403, lecture/définition du défaut, demandes, synchro idempotente), build web 0 erreur, `tsc` serveur propre.
- **Version** : 0.9.1, versionCode 13.

## D4 — Périmètre du MVP (CDC §3)

**Dans le MVP :** catalogue 16 références avec prix FCFA datés, commande groupée
par boutique/quartier/fenêtre fixe, paiement espèces et mobile money à la
livraison, suivi de livraison (confirmée → préparée → en route → livrée),
historique des commandes, cahier de crédit digital, gestion des boutiques et des
tournées par l'admin, liste de prix hebdomadaire datée, stock de base boutiquier
(B20/B22/B26 partiels, sans recommandations automatiques).

**Exclus du MVP (Marches 2/3) :** recommandations automatiques de commande (B25),
crédit stock digital (BNPL, Phase 3), uniformisation de l'enseigne (Phase 2),
hub/flotte propre (Phase 3), produits frais, application grand public (B2C).

## D5 — Données EXEMPLE, aucune donnée réelle inventée (2026-12-05)

Toutes les données du socle sont étiquetées **EXEMPLE** : 16 prix fictifs datés
(liste valable du 05 au 12 déc. 2026), 3 boutiques fictives (noms « Boutique
Exemple #104/#109/#112 », quartiers réels du pilote cités dans le prototype
d'Issa : Kalaban Coura, Sébénikoro, Badalabougou), 1 commande graine
KB-2026-0147, 1 tournée, 2 crédits clients fictifs, 2 visites. Aucun vrai nom,
numéro de téléphone, adresse ou prix réel n'est inventé. Les numéros affichés
sont « 00 00 00 00 (exemple) ».

## D6 — Principes directeurs repris du CDC (§2)

1. Hors ligne d'abord, données minimales.
2. Français simple, gros boutons (56 dp), photos des produits.
3. Prix en FCFA, toujours datés — jamais un prix sans sa liste de référence.
4. Pas de carte bancaire : espèces et mobile money (Orange Money, Moov Money, Wave) à la livraison uniquement.
5. WhatsApp en appui au démarrage (relance crédit préparée par le boutiquier depuis son propre compte).
6. Aucun texte en songhaï inventé — français uniquement tant qu'Issa n'a pas fourni les libellés mot pour mot.
7. Le crédit de voisinage est un actif : digitalisé, jamais supprimé ni contourné.
8. Aucune donnée de client final sans consentement (loi malienne n° 2013-015, APDP).
9. Le réseau ne recouvre jamais directement auprès des familles.

## D7 — Règles de confidentialité par rôle (CDC §7.4)

| Rôle | Voit | Ne voit jamais |
|---|---|---|
| Boutiquier | Son catalogue de quartier, ses commandes, son cahier de crédit, sa boutique | Les autres boutiques, les prix d'achat, les marges |
| Livreur | Sa tournée du jour, les montants à encaisser | Prix d'achat, marges, cahiers de crédit, autres tournées |
| Animateur | Les boutiques de son quartier, visites et diagnostics | Les marges du réseau, les autres quartiers |
| Admin | L'ensemble du réseau du pilote | — |

Le serveur applique ces règles : les prix d'achat (`buyPrice`) et les marges ne
sont servis qu'au rôle admin.

## D8 — Décisions implicites du prototype d'Issa, à confirmer explicitement

Reprises de la relecture du 2026-12-05 (questions Q1–Q9) :

- **Q1** — Orange Money en premier opérateur mobile money, puis Moov Money et Wave (les 4 moyens sont prévus au MVP, paiement à la livraison).
- **Q2** — Le livreur a un compte applicatif simple (tournée du jour, encaissements, signalements).
- **Q3** — L'animateur a un parcours séparé (rôle propre), et non une vue limitée de l'app admin — **contredit le défaut du CDC §4d, à confirmer par Issa**.
- **Q4** — Stock de base au MVP, recommandations automatiques en Marche 3.
- **Q6** — Seuils d'alerte en **jours de stock** (3 jours ambre / 1 jour rouge), pas en quantités fixes.
- **Q8/Q9** — L'admin ne voit jamais les prix de vente au détail du boutiquier ni son cahier de crédit ; les sorties de stock sont en quantités seulement, pas une caisse.

## D9 — Base technique (CDC §8)

- Mobile : Vite + React + TypeScript, Capacitor (Android + iOS), appId `com.koroboro.boutiki`, nom « Koroboro Boutiki ».
- Serveur : Express + Prisma, SQLite en développement (PostgreSQL prévu en production, à décider — voir CDC §7.5, hébergement à préciser).
- Persistance locale : localStorage + file d'actions hors ligne avec statut ; date de dernière synchronisation affichée.
- Design : design v2 — vert profond `#14532D`, ambre `#F59E0B`, boutons 56 dp, typographie système (Roboto Android / San Francisco iOS), statuts toujours exprimés par un mot écrit + une couleur, jamais la couleur seule.

## D10 — Logo officiel reçu d'Issa et intégré (2026-12-05)

Logo officiel fourni par Issa : `~/workspace/user/files/1000378308_8_u1wj.jpg`
(1024×1024 JPEG, SHA-256 `b9d1c88f…9d04b`) — carré arrondi, vert profond +
motif bogolan doré, monogramme « KB » avec une flèche traversant le B,
« KOROBORO BOUTIKI / APPROVISIONNEMENT & GESTION ». Copie conforme conservée :
`apps/mobile/resources/logo-officiel.jpg` et `branding/koroboro-logo-officiel.jpg`
(voir `branding/README.md` : mesures, couleurs, règles d'usage — **ne pas
modifier l'original**).

Déclinaisons préparées par l'agent logo (`~/workspace/koroboro-logo-delivery/`,
`INTEGRATION.md`) et intégrées dans le socle :

- **Icône adaptative Android** : symbole KB seul, **cadrage 58 dp sur une
  couche de 108 dp** (232 px sur 432 px), coins extérieurs transparents, fond
  couleur unie `#14532D` (`@color/koroboro_vert`). Cadrage vérifié en masque
  circulaire Ø72 dp (Pixel) : KB, flèche et losanges entiers et lisibles.
  Les avant-plans provisoires du socle (symbole trop grand, coupé en cercle)
  ont été remplacés. Fichiers : `android/app/src/main/res/mipmap-*/`,
  `mipmap-anydpi-v26/ic_launcher*.xml`, `values/colors.xml`.
- **Icônes legacy Android** (48–192 px) + `resources/store-icon-512.png`
  (Play Store).
- **iOS** : jeu `AppIcon.appiconset` complet (11 tailles, fond vert plein).
- **Splash** : `resources/splash.png` (2732×2732, source `@capacitor/assets`),
  `resources/android-splash-portrait/landscape.png`,
  `resources/ios-splash-portrait/landscape.png`, `public/splash.png` (web).
  Plugin `@capacitor/splash-screen` installé, config dans `capacitor.config.ts`
  (`backgroundColor: #14532d`, pas de spinner).
- **Dans l'application** : logo complet transparent
  (`public/logo-koroboro-boutiki.png`, fonds clairs uniquement) sur l'écran de
  choix du rôle ; symbole seul transparent (`public/images/logo-symbole.png`)
  dans l'en-tête ; favicon `public/favicon.png`.
- **Ressources régénérées** avec `npx @capacitor/assets generate` à partir de
  `resources/` (123 icônes Android, 10 iOS, 7 PWA), puis écrasées par les
  fichiers exacts de la livraison pour l'adaptative et l'AppIcon iOS.

Vérification restante sur téléphone (phase finale) : installer l'APK sur le
Pixel 9a, regarder l'icône en masque circulaire, ouvrir l'app (splash vert,
symbole centré, rien de coupé en portrait comme en paysage).

## D11 — Build Android / iOS (2026-12-05)

- Aucun Java / SDK Android installé sur cette machine : le projet Android est
  préparé (`android/` ajouté par Capacitor) mais l'APK ne peut pas être compilé
  ici. Le build APK sera traité en phase finale, sur une machine avec Android
  Studio ou via une CI (GitHub Actions).
- Le projet iOS est préparé (`ios/` ajouté par Capacitor) mais ne peut pas
  compiler sur Linux : build à faire sur macOS avec Xcode.

## D12 — Écrans métier livreur et animateur, phase 2 (2026-12-05)

- **Règle d'or encaissement (implémentée)** : reprise du prototype corrigé
  (action `driver-deliver`) — une commande payée par Orange Money / Moov
  Money / Wave est déjà payée : le livreur n'encaisse rien, la livraison
  n'apparaît jamais « À encaisser » et son montant ne finit jamais en
  espèces dans la caisse. Seules les espèces à la livraison sont à
  encaisser, avec le montant réellement encaissé saisi et l'écart (attendu
  − encaissé) enregistré avec un motif simple (Remise accordée / Produit
  manquant / Autre), signalé à l'admin (A11). La commande confirme aussi
  la réception par produit (L02/L06) et un code de réception (4 chiffres)
  ou le nom de la personne qui a reçu.
- **5 manques du diagnostic (N04/B02)** : appliqués tels que demandés pour
  cette phase — stock, prix, crédit, local, autre (+ remarque courte par
  manque, actions convenues, compte rendu). **Écart avec le prototype
  corrigé**, qui listait stock / équipement / présentation / formation /
  trésorerie : à confirmer par Issa (la liste du prototype reste
  documentée dans `seed.ts` en commentaire du type).
- **Photo de signalement (L03)** : impossible dans cette maquette — le
  formulaire le dit explicitement et demande une description en texte ; la
  prise de photo avec l'appareil sera ajoutée en phase suivante.
- **Contrat local admin** (phase 1, file simulée) : `store.ts` persiste
  `livraisons` (L02, avec `montantEncaisse: null` pour le mobile money),
  `signalements` (L03) et `diagnostics` (N04) ; chaque enregistrement est
  aussi tracé dans la file hors ligne (`enregistrerAction`) pour la
  synchronisation. L'admin les lira en A07/A13 (signalements), A09
  (diagnostics) et A11 (écarts d'encaissement).
- **Synchronisation réelle (file avec charge utile)** : le répartiteur
  serveur (`server/src/lib/sync.ts`) accepte déjà les types `livraison`,
  `signalement`, `diagnostic` et `visite` sur POST /api/sync, et les
  endpoints /api/diagnostics, /api/signalements, /api/visites existent.
  Les actions de terrain sont malgré tout enregistrées SANS charge utile
  pour l'instant : les identifiants démo ajoutés côté mobile (B105/B106,
  KB-2026-0148/0149, V1–V4) n'existent pas dans la graine serveur (seuls
  B104 et KB-2026-0147 y sont), et le handler `livraison` calcule le
  montant encaissé depuis le total de la commande — il ignore le montant
  réellement encaissé et l'écart. Brancher les charges demande
  l'alignement des graines serveur + le support de l'écart côté serveur
  (rapprochement A11).
  **Mise à jour phase 2 (synchro)** : les deux blocages sont levés côté
  serveur — graines alignées (B105/B106, KB-2026-0146/0148/0149, V3/V4)
  et écart supporté (`montantEncaisse` + `motifEcart`, écart sans motif
  → 422) ; voir D15. Le branchement des charges côté mobile reste à
  faire par les écrans livreur/animateur.
- **Numérotation des commandes** : la graine mobile va désormais jusqu'à
  KB-2026-0149. Si `nextOrderSeq` est réintroduit dans `store.ts`, il doit
  démarrer à 150 (et non 148) pour éviter qu'une nouvelle commande du
  boutiquier écrase KB-2026-0148.
- **Travail en parallèle** : pendant cette phase, `store.ts` et `App.tsx`
  ont été réécrits en entier par l'agent boutiquier (écrasant les ajouts
  livreur/animateur) ; les ajouts ont été réappliqués par-dessus sans
  toucher aux champs boutiquier. Les agents suivants doivent modifier ces
  deux fichiers partagés par petites touches additives, jamais par
  réécriture complète.

## D13 — Écrans métier admin, phase 2 (2026-12-05)

- Écrans admin construits : A01, A02/A03 (+ validation en masse et bon de
  préparation A07), A04/A05 (brouillon / publication / journal / aperçu),
  A06/A07 (création de tournées), A09 (fiche boutique), A11 (finances,
  rapprochement, 5 critères J+90), A12 (fournisseurs & litiges), A13
  (notifications). Navigation : barre basse 5 destinations + onglet « Menu »
  (spec v2 : max 5 destinations + tiroir/menu).
- **Admin en ligne uniquement** : les actions admin supposent l'admin en
  ligne ; hors ligne elles sont bloquées, jamais mises en file (les
  brouillons de prix restent modifiables localement).
- **Données admin séparées** : les commandes graine admin
  (`src/data/admin.ts`, KB-2026-0201/0202/0203) ne sont jamais écrites dans
  le magasin général — le boutiquier ne voit que ses propres commandes.
  Les décisions admin (statuts, tournées, prix publiés, litiges, coûts)
  sont persistées dans `koroboro-boutiki-admin-v1` (localStorage).
- **Point de branchement prix** : `prixPublie(produitId, admin)` dans
  `src/lib/adminStore.ts` donne le prix publié (seul visible par le
  boutiquier). Le catalogue boutiquier lit encore les prix graine de
  `seed.ts` : le basculer sur `prixPublie()` est un suivi à faire côté
  boutiquier, en une ligne, sans changer les écrans admin.
- **Vérification** : `tsc` — 0 erreur sur les fichiers admin
  (`Admin.tsx`, `admin.ts`, `adminStore.ts`, `App.tsx`, `seed.ts`) ;
  `vite build` — bundle OK. Le `npm run build` complet (tsc -b) échoue
  encore à cause d'erreurs dans les écrans boutiquier/livreur/animateur en
  cours de construction par les autres agents — hors périmètre admin.

## D14 — Écrans métier boutiquier, phase 2 (2026-12-05)

- Écrans boutiquier construits : B01/T01 (téléphone +223 + code 1234 en dev,
  puis choix de la boutique), B04/B07 (catalogue : recherche sans accents,
  saisie directe, « Tout commander (le nécessaire) », minimum 20 000 FCFA
  avec montant manquant, paiement au panier), B09 (confirmation, variante
  hors ligne « En attente d'internet »), B20–B24 (stock de base, sans B25 —
  Marche 3, exclue du MVP), B26 (réception détaillée : seul le conforme
  entre en stock), B11/B12 (historique + « Recommander », compteur de
  réachats signal J+90, seuil 3 EXEMPLE), B13/B14 (cahier : plafond
  350 000 FCFA EXEMPLE, « Soldé » en 2 temps avec journal, relance WhatsApp
  par lien wa.me préparé), B16 (notifications simples).
- **Nouveaux défauts EXEMPLE (à confirmer par Issa)** : plafond du carnet
  de crédit 350 000 FCFA, seuil de réachats J+90 = 3, code dev 1234.
- **Règle de paiement** : seuls les espèces sont « à encaisser » ; une
  commande Orange Money / Moov Money / Wave ne s'affiche jamais ainsi.
- **Stock vivant** : `store.ts` porte désormais le stock par produit, le
  panier, les mouvements, les écarts de réception, le journal de crédit, les
  notifications et le compteur de réachats — fusionné avec le magasin de
  synchronisation réelle (session, file FIFO, `POST /api/sync`) sans le
  casser ; les champs livreur (`livraisons`, `signalements`,
  `tourneeDemarree`, `tourneeTermineeLe`) et animateur (`visitesFaites`,
  `visitesReportees`, `diagnostics`, `visitesAjoutees`) ont été ajoutés au
  même `EtatLocal` pour que tout le projet compile ensemble.
- **Suivi** : basculer le catalogue boutiquier sur `prixPublie()` de
  `adminStore.ts` pour que les prix publiés par l'admin soient ceux que voit
  le boutiquier (D13) — comportement identique tant que rien n'est publié.
- **Vérification** : `npm run build` (tsc -b + vite build) — 0 erreur ;
  aperçu du bundle servi en local (HTTP 200).

## D15 — Synchronisation, auth, paiements et WhatsApp, phase 2 (2026-12-05)

- **Synchronisation réelle** : file mobile FIFO, une action à la fois sur
  `POST /api/sync`, idempotence par `idempotenceKey` (table `ActionSync`,
  résultat stocké, second envoi sans ré-exécution) ; pull par
  `GET /api/sync/pull` (prix publiés, commandes du rôle, tournées) et
  `GET /api/sync/etat`. Protocole : `docs/SYNC.md`. Les méthodes du
  store (`ajouterCommande`, `enregistrerMouvement`,
  `appliquerReception`) envoient leur charge utile ; les actions de
  terrain livreur/animateur restent sans charge pour l'instant (D12).
- **Auth téléphone + code** : `POST /api/auth/demander-code` puis
  `POST /api/auth/verifier-code` → token Bearer HMAC, 7 jours, par
  rôle. Code `1234` en développement seulement, jamais en production.
  Le sélecteur libre de rôle reste en mode démo étiqueté. L'écran
  `Connexion.tsx` vérifie le code sur le serveur quand on est en
  ligne, avec repli démo locale hors ligne. En-têtes `X-Koroboro-*`
  refusés en production. Détail : `docs/AUTH.md`.
- **Paiements** : interface unique + adaptateurs (`server/src/lib/
  payments.ts`), Orange Money d'abord (défaut Q1). **Simulation
  clairement étiquetée** (statut `SIMULATION_PAYE`, bandeau à
  l'écran) tant que l'intégration réelle n'est pas branchée ; aucune
  clé, aucune URL réelle inventée. Règle de cohérence appliquée côté
  serveur : commande payée (vraiment ou en simulation) → montant à
  encaisser 0 chez le livreur. Point d'intégration :
  `docs/PAIEMENTS.md` (clés marchandes, URL de callback à obtenir).
- **WhatsApp** : module partagé `apps/mobile/src/lib/whatsapp.ts`
  (liens wa.me, messages pré-remplis, numéro EXEMPLE étiqueté).
  Aucun envoi API sans clés — ce qu'il manquerait pour l'API WhatsApp
  Business : `docs/WHATSAPP.md`.
- **Écart d'encaissement (D12, levé)** : le répartiteur `livraison`
  accepte désormais `montantEncaisse` + `motifEcart` (écart sans
  motif → 422) ; les colonnes `Commande.montantEncaisse` /
  `motifEcart` existent côté serveur (rapprochement A11).
- **Alignement des graines (D12, levé)** : la graine serveur contient
  désormais B105/B106, les commandes KB-2026-0146/0148/0149 (avec
  leurs fiches Paiement), la tournée à 3 arrêts et les visites V3/V4
  — mêmes identifiants que les graines mobiles.
- **Fichiers partagés** : `store.ts` et `App.tsx` ont été modifiés
  plusieurs fois par les agents en parallèle ; la fusion finale a été
  faite par petites touches additives (champs et méthodes des écrans
  métier restaurés, sans réécriture destructive). Les agents suivants
  gardent cette règle (D12).
- **Vérification** : serveur `npm run build` 0 erreur, `npm test`
  18/18 ; mobile `npm run build` 0 erreur ; endpoints vérifiés par
  curl (voir rapport phase 2).

## D16 — Phase finale (2026-12-05)

- **Finitions de câblage** : (a) catalogue boutiquier sur prix publiés
  `prixPublie()` ET prix serveur (`donneesServeur.prix`) quand en ligne —
  le brouillon admin n'est jamais servi ; (b) écran ChoixPaiement branché
  sur la confirmation B09 (409 « déjà payée » relu via
  `GET /api/commandes/:id`, pas une erreur) ; (c) charges `livraison` /
  `signalement` / `diagnostic` / `visite` attachées dans les écrans
  livreur/animateur (visites graine V1–V4 avec ids explicites côté
  serveur ; les 5 manques N04 sont des ids de catégorie, stockés tels
  quels en JSON) ; (d) unicité des IDs : graine jusqu'à KB-2026-0149,
  `nextOrderSeq` initial 150, garde-fou à la lecture, boucle
  anti-collision (un id déjà pris est décalé, jamais écrasé).
- **Tests** : serveur 23/23 (18 + 5 synchro : signalement, diagnostic,
  visite V3 idempotente, livraison mobile money, graine V1–V4) ;
  mobile 25/25 (vitest + jsdom, `apps/mobile/tests/fonctionnel.test.tsx`).
  `/api/sync` renvoie 422 pour toute erreur métier.
- **APK Android — bloqué par l'environnement, aucun APK produit** :
  JDK Temurin 17.0.21.1, SDK Android (plateforme 35, build-tools 35.0.0)
  et Gradle 8.11.1 installés et vérifiés dans la VM, mais le sandbox
  intercepte le TCP loopback de la JVM (daemon Gradle :
  `Unexpected type tag 109 found` ; un client Java vers un serveur local
  reçoit « muse: Other TCP connections is turned off for this assistant »).
  **Alternative : build via GitHub Actions**
  (`.github/workflows/android.yml` : Node 20, JDK 17, setup-android,
  `npm ci` + `npm run build` + `npx cap sync` + `./gradlew assembleDebug`,
  artefact `app-debug.apk`, déclenchement `workflow_dispatch` ou tag
  `v*`). Le projet n'est pas encore un dépôt git — créer le dépôt
  (ex. `ISSA-DX/koroboro-boutiki`) et pousser le code avant de lancer
  le workflow. `versionName "0.2.0"`, `versionCode 1`.
- **iOS** : projet synchronisé (`npx cap sync`), icônes AppIcon (15
  tailles) + splash en place, vérifiés byte à byte contre la livraison
  (AppIcon-1024 SHA-256 `2be348a3…c6c5cb2`). IPA impossible sur Linux
  (macOS/Xcode requis, commandes dans le README).
- **Correctif auth** : le build web servi sans API recevait une page HTML
  200 (ou une 500 du preview) pour `/api/auth/verifier-code` et affichait
  « Numéro ou code incorrect » ; `verifierCode` valide désormais la
  réponse et l'écran bascule sur le repli démo locale (code 1234) quand
  le serveur est injoignable ou en erreur — seul le 401 (code faux
  vérifié) affiche une erreur.
- **Retour navigateur (prototype v2) — 3 points vérifiés dans le MVP** :
  (1) panier vidé après commande : **non reproduit** — `ajouterCommande`
  vide le panier, aucun toast ni panier flottant dans le MVP (vérifié par
  2 tests + parcours navigateur : carte « Mon panier » absente,
  quantités à 0) ; (2) listes / boutons + à 360 px : **non reproduit** —
  défilement de page (pas de zone interne), aucune carte collante, boutons
  + 48 px mesurés dans la largeur, bouton + du dernier produit cliquable,
  bas de page dégagé (padding 120 px) ; défaut adjacent trouvé et
  corrigé : libellés de la navigation basse qui se touchaient à 360 px
  (12 px → 11 px) ; (3) commande en cours obsolète : **reproduit puis
  corrigé** — l'accueil prenait la première commande non terminée dans
  l'ordre du tableau (ancienne après un tirage serveur) ; il prend
  désormais la plus récente (tri par numéro décroissant), idem pour
  l'historique « Mes commandes » ; test de régression ajouté.
- **Vérification visuelle** : 12 captures à 360 px + 12 contrôles
  automatisés, tous passés (script
  `.final-build/visual/captures.mjs`, Playwright). Écrans vus :
  connexion, accueil, catalogue, panier, confirmation B09, commandes,
  accueil après commande, catalogue après commande, stock, admin
  accueil/prix. Non vérifié visuellement : icône launcher et splash sur
  le Pixel 9a d'Issa (à faire après l'APK CI).

## D17 — Décentralisé mais connecté (2026-12-05, retour test d'Issa sur la 0.2.0)

- **Ce que « décentralisé » veut dire ici** : chaque boutique et l'admin
  gardent leurs propres données en local et travaillent hors ligne
  (local-first par rôle). Personne ne dépend du serveur pour travailler :
  le boutiquier commande, suit son stock et tient son cahier sans
  réseau ; l'admin voit son tableau de bord, prépare ses allocations
  et ses tournées sans réseau. Quand le réseau revient, la file FIFO
  (docs/SYNC.md) envoie les actions une par une, sans doublon, et le
  tirage (GET /api/sync/pull) rapporte les données à jour.
- **Ce que l'admin agrège, ce qu'il ne possède pas** : l'admin voit, par
  boutique, des signaux agrégés nécessaires aux décisions
  d'approvisionnement — quantités de stock par produit (avec alertes
  jours restants), commandes (nombre + total FCFA), ventes détail
  estimées sur 14 jours (EXEMPLE) et **le total dû du crédit clients,
  en un seul chiffre par boutique**. Il ne voit JAMAIS le détail du
  cahier de crédit (noms des clients, montants par client, journal),
  ni le prix de vente au détail du boutiquier, ni sa marge de revente
  (règle D8, loi APDP). Le cahier reste la propriété du boutiquier ;
  le total dû partagé est un signal d'approvisionnement (une boutique
  dont les clients doivent beaucoup vend à crédit : elle a besoin de
  stock), pas un outil de recouvrement — le réseau ne recouvre jamais.
  **À confirmer par Issa** : le partage du total dû (un chiffre) est
  nouveau en 0.3.0 ; s'il le refuse, l'admin ne verra que
  « crédit non partagé » et les décisions se feront sur stock +
  commandes seulement.
- **D'où viennent les chiffres du tableau de bord** : une seule fonction
  de calcul partagée (`performanceBoutique`, data/admin.ts) sert
  l'accueil boutiquier et le tableau de bord admin — les deux écrans
  montrent les mêmes nombres pour la même boutique. Les ventes détail
  et les stocks des boutiques autres que B104 sont des graines EXEMPLE
  (VENTES_BOUTIQUE_14J, STOCKS_DECLARES, CREDITS_PAR_BOUTIQUE) en
  attendant des déclarations réelles ; B104 utilise ses données
  vivantes (stock suivi, commandes, cahier).
- **Allocations** : l'admin alloue des produits à une boutique depuis
  son tableau de bord ; l'allocation est enregistrée localement, mise
  en file de synchro (action `allocation`, FIFO, idempotente) et devient
  un élément de livraison prévu que le livreur voit dans sa tournée.
  Sur un second appareil, le livreur la voit après tirage
  (GET /api/sync/pull renvoie les allocations en cours, filtrées par
  rôle) ; en démonstration sur un seul appareil, il la voit via le
  stockage local partagé.
- **Limite honnête (v0.3.0)** : la décentralisation est réelle en
  local et par la file, mais tant qu'il n'y a pas de serveur hébergé,
  deux téléphones ne se parlent pas — chaque appareil reste une île
  avec ses propres données (c'est le mode démo locale de la 0.2.0, qui
  continue). Le serveur hébergé + PostgreSQL restent à décider.

## D19 — On démarre avec les boutiques qui existent déjà (2026-12-05)

- **Hypothèse de mise sur le marché (v0.3.0)** : l'entreprise travaille
  pour l'instant avec des boutiques EXISTANTES. L'application embarque
  ces boutiques (inscription + approbation admin, fiche boutique A09)
  et met leurs produits sur l'application, pour faire tourner les
  opérations de la boutique efficacement : commandes groupées,
  stock suivi, réceptions, crédit clients tenu, tournées de livraison.
- **Ce que cela exclut pour l'instant** : la création de nouvelles
  boutiques par Koroboro Boutiki (pas de boutiques « à nous » au
  pilote), et la prospection de boutiques inexistantes. Si Issa veut
  plus tard ouvrir des boutiques neuves, c'est une décision à part
  (enseigne, capital, emplacements — voir le business plan, annexe B).
- **Conséquence produit** : l'écran d'inscription / approbation des
  boutiques existantes (A08/A09) est prioritaire sur tout parcours de
  « création de boutique » ; les données graine du pilote sont des
  boutiques existantes de quartier (Kalaban Coura, Sébénikoro,
  Badalabougou — EXEMPLE).

## D20 — iOS reste en phase avec Android à chaque version (2026-12-05)

- **Règle** : le code web partagé (apps/mobile/src) est le même pour
  Android et iOS ; chaque version (dont la 0.3.0) est synchronisée sur
  les deux projets (`npx cap sync android` + `npx cap sync ios`) avant
  livraison, et les fichiers générés modifiés sont inclus dans le plan
  de téléversement. L'icône, le splash et le logo sont identiques sur
  les deux plateformes.
- **Ce qu'il manque pour un vrai IPA** : un compte Apple Developer
  (à créer par Issa), puis, sur un Mac avec Xcode (ou un runner macOS
  en CI) : identités de signature + profils de provisionnement dans
  Xcode, et un build TestFlight. Rien d'autre n'est demandé à Issa
  pour l'instant. Aucun IPA ne peut être produit sous Linux (ni dans
  cette VM, ni sur GitHub Actions Linux) — c'est une limite connue,
  pas un défaut du code.

## D18 — Version 0.3.0 : retour du test d'Issa sur la 0.2.0 (2026-12-05)

- **Déclencheur** : Issa a testé la 0.2.0 sur son Pixel 9a, connecté en
  admin, et a remonté 5 points (déconnexion introuvable, pas de tableau
  de bord par boutique, allocation depuis le tableau de bord,
  performance du boutiquier à refléter chez l'admin, décentralisation)
  + connexion par rôle (admin par e-mail, boutiquier téléphone ou
  e-mail) + deux écrans de connexion séparés + guide de première
  utilisation + exigence de design « à vendre » (F). Voir D17 (décentra-
  lisation), D19 (boutiques existantes), D20 (iOS en phase).
- **Déconnexion (1)** : bouton rouge bien visible (#b91c1c, 56 dp,
  « Se déconnecter ») dans l'en-tête de tous les rôles + bouton pleine
  largeur en bas de chaque accueil. Un appui, hors ligne aussi, retour
  à l'écran d'entrée, session effacée.
- **Tableau de bord admin A01 (2)** : une carte par boutique (les 5),
  stock par produit (quantité + pastille mot + couleur, photos),
  commandes en cours/livrées (nombre + total FCFA), ventes détail
  estimées 14 jours (EXEMPLE), crédit clients en TOTAL DÛ seulement
  (jamais de noms — D8/D17). Donut « Santé du stock du réseau » +
  barres de ventes par boutique (SVG/CSS, sans dépendance).
- **Allocation (3)** : depuis la carte boutique, quantités recommandées
  pré remplies et modifiables, livreur + jour choisis, enregistrée en
  local + mise en file `allocation` (FIFO, idempotente, contrat :
  { allocationId, boutiqueId, lignes[{produitId, quantite}], jour,
  livreur, grossiste }) ; le livreur la voit dans sa tournée
  (« Allocations prévues par l'admin », bouton « J'ai pris en charge »
  local). Le tirage serveur renvoie aussi les allocations en cours,
  filtrées par rôle.
- **Performance boutiquier (4)** : carte « Mes performances » sur
  l'accueil boutiquier (stock, commandes, ventes détail 14 j, crédit) ;
  même fonction `performanceBoutique` que le tableau de bord admin —
  les deux écrans montrent les mêmes nombres pour B104.
- **Connexion par rôle (A/D)** : écran d'entrée (Admin / Ma boutique /
  Livreur / Animateur) puis écrans séparés. Admin = e-mail uniquement
  (admin@koroboro.example, EXEMPLE) — un numéro est refusé avec le
  message « La connexion admin se fait par e-mail professionnel
  uniquement. » Boutiquier = téléphone (+223 00 00 00 01) ou e-mail
  personnel (boutiquier@koroboro.example). Livreur/animateur =
  téléphone uniquement. Mêmes règles côté serveur (400) et mobile.
  Code de test 1234 partout (dev seulement).
- **Guide (B)** : 3 écrans par rôle au premier lancement (admin :
  tableau de bord / stock par boutique / allocation ; boutiquier :
  commander / stock + réception / crédit), passable, « Revoir le
  guide » dans le menu admin et sous la carte performances.
- **Design (F)** : design system premium (même palette #14532D +
  #F59E0B, logo KB inchangé), ombres, animations d'entrée et de
  confirmation, anneaux de focus, `prefers-reduced-motion`, photos
  produits sur le tableau de bord. Contrôle visuel à 360 px : 24/24
  contrôles passent (captures `.final-build/visual/v03-01` à
  `v03-11`). Défaut trouvé et corrigé : les chiffres KPI cassaient en
  milieu de mot et élargissaient la page à 432 px — KPI en une colonne
  sous 480 px. Restes honnêtes : tableau de bord très long (5
  boutiques × 16 lignes, inhérent) ; placeholder de recherche tronqué
  à 360 px ; barre de navigation fixe visible au milieu des captures
  pleine page (artefact de capture) ; pas de skeleton (données
  locales, instantanées).
- **Correctif de synchro trouvé par les tests** : `synchroniserMaintenant`
  réécrivait un instantané périmé de la file et effaçait les actions
  ajoutées pendant une synchro en cours. Corrigé par fusion fonction-
  nelle (les actions connues prennent leur statut de synchro, celles
  ajoutées pendant sont conservées). Rien à changer côté serveur.
- **iOS (E)** : `npx cap sync android` + `npx cap sync ios` après les
  changements ; les dossiers générés sont gitignorés et régénérés par
  la CI — rien à téléverser pour eux. `MARKETING_VERSION` iOS vaut 1.0,
  pas 0.2.0 : inchangée.
- **Workflow** : le fichier local `.github/workflows/android.yml` est
  désormais byte-identique à main (JDK 21 + paquets explicites,
  SHA-256 52f17b26…) — rien à téléverser pour lui.
- **Vérification** : mobile `npm run build` 0 erreur, `npm test`
  44/44 (25 avant + 19) ; serveur `npm run build` 0 erreur,
  `npm test` 28/28 (23 avant + 5). Migration
  `20261205140000_v030_allocations_email` appliquée (deploy) sur dev.db.
- **Version** : 0.3.0, versionCode 2. Comptes de test inchangés pour
  livreur/animateur (téléphone + code 1234).

## D21 — Version 0.4.0 : inventaire boutiquier, vue temps réel admin, PostgreSQL, connexion admin repensée (2026-12-05)

- **Déclencheur** : Issa a testé la 0.3.0 (appel vocal, 2026-12-05
  ~16:04 JST) et a demandé : (1) une plateforme d'inventaire dédiée
  au gérant de boutique — tous les produits du magasin avec quantités
  restantes, ventes du jour, commandes faites, suivi temps réel
  partagé avec la page admin, vue différente, finalité différente ;
  (2) PostgreSQL pour capturer toute l'activité dans une seule base
  et prédire les prochaines commandes / livraisons ; (3) repenser
  l'UI/UX du champ e-mail admin sur l'écran de connexion.
- **« Mon inventaire » (boutiquier)** : écran de détail (pas un 6e
  onglet) — ventes du jour (journal + enregistrement en 2–3 appuis,
  décrémente le stock), stock complet (16 références, photos,
  quantités restantes en unités de vente, pastille mot + couleur,
  jours restants, quantité suggérée), comptage (compté contre attendu,
  écart en toutes lettres), ajustements (casse / périmé / réception /
  achat ailleurs, motif obligatoire pour casse et périmé). Règles D2
  réutilisées (couverture 7 jours, fenêtre 14 jours, seuils 3/1 jours,
  EXEMPLE). Une seule source de vérité : l'aide partagée
  `inventaireBoutique` (data/admin.ts) sert l'écran boutiquier et le
  tableau de bord admin — les deux montrent les mêmes chiffres pour
  la même boutique.
- **Vue temps réel admin** : section « Stock en temps réel » dans
  AccueilAdmin — stock vivant par produit et par boutique, ventes du
  jour par boutique, alertes ; préfère les données tirées du serveur
  (`GET /api/sync/pull` → `inventaire`) quand elles existent, sinon
  stock vivant local (B104) et stocks déclarés EXEMPLE (autres
  boutiques). L'admin décide les livraisons depuis cette vue (bouton
  « Allouer » inchangé). La confidentialité D8/D17 est inchangée :
  quantités et alertes seulement, jamais de prix de vente au détail,
  de marge ni de détail du cahier de crédit.
- **Synchro inventaire** : nouvelles actions FIFO idempotentes
  `daily_sale` {boutiqueId, produitId, quantite, jour},
  `stock_count` {boutiqueId, lignes[{produitId, quantiteComptee}],
  jour}, `stock_adjust` {boutiqueId, produitId, type
  CASSE|PERIME|RECEPTION|ACHAT_AILLEURS, quantite, motif?} (motif
  requis pour CASSE/PERIME → 422 sinon ; stock insuffisant → 409 ;
  boutiquier d'une autre boutique → 403). Nouveaux modèles
  `VenteJour` et `Comptage`. Convention COMPTAGE : « mise à jour » —
  le mouvement porte la quantité comptée et le stock est remplacé
  par cette quantité (reprise du mobile, mode `compte`) ; seuls les
  écarts créent un mouvement. `CASSE` ajouté à l'énumération
  `TypeMouvementStock` (la casse passait jusque-là pour du `PERIME`
  avec motif « casse »). Endpoints `GET /api/inventaire` (admin) et
  `GET /api/inventaire/:boutiqueId` (admin / boutiquier propriétaire).
  Détail : `docs/SYNC.md` §3/§4/§7.
- **PostgreSQL** : fournisseur Prisma `sqlite` → `postgresql`,
  migration `20261205160000_v040_postgres` (schéma complet, 389
  lignes, générée par `prisma migrate diff --from-empty
  --to-schema-datamodel`). Dev local : `docker-compose`
  (`server/docker-compose.yml`, Postgres 16, identifiants dev-only
  étiquetés). Piège documenté (`docs/POSTGRES.md`) : `migrate deploy`
  sur une base qui a connu les migrations SQLite exige d'abord un
  `prisma migrate resolve --applied` **par migration** (plusieurs
  `--applied` dans un seul appel n'en marquent qu'un seul). Aucune
  URL de serveur en dur nulle part (vérifié par grep). **Hébergement
  non provisionné** : la base gratuite Render expire (30 jours selon
  la doc en vigueur, à vérifier à la création) — sans passage au plan
  payant, les données sont perdues ; prévoir `pg_dump`. Étapes
  exactes dans `docs/POSTGRES.md` §3 — décision à Issa.
- **Connexion admin repensée** : cause trouvée — le CSS global ne
  stylisait que les champs `text`/`number` ; les champs `email`/`tel`/
  `password` tombaient sur le style navigateur par défaut (sans
  hauteur 56 dp ni bordures). Corrigé : sélecteur étendu + composant
  partagé `ChampSaisie` (libellé, aide, bouton d'effacement,
  validation en direct avec message lisible, états focus/erreur),
  appliqué à l'e-mail admin, à l'identifiant boutique, au téléphone
  terrain (pastille +223 conservée) et au code personnel. Contrôle
  visuel à 360 px : 12/12 (champ 56 px, coins 12 px, erreur en ligne,
  effacement, pas de débordement).
- **Vérification** : mobile `npm run build` 0 erreur, `npm test`
  62/62 (44 avant + 18) ; serveur `npm run build` 0 erreur,
  `npm test` 35/35 (28 avant + 7) contre Postgres local installé
  dans la VM (apt, PostgreSQL 16). Contrôle visuel inventaire +
  temps réel à 360 px : 12/12, parcours complet d'une vente vérifié
  dans le navigateur.
- **Version** : 0.4.0, versionCode 3. iOS `MARKETING_VERSION` reste
  1.0 (inchangée, comme en 0.3.0). Comptes de test inchangés.

## D22 — Version 0.4.1 : commandes par boutique, un seul bouton de déconnexion admin (2026-12-06)

- **Déclencheur** : Issa a testé la 0.4.0 sur son Pixel 9a, connecté en
  admin, et a remonté 2 points : (1) le nombre de commandes affiché doit
  être par boutique, pas un seul total global, pour comprendre et éviter
  toute confusion ; (2) deux boutons « Se déconnecter » sur le tableau
  de bord admin (en haut et en bas) — supprimer celui du haut, garder
  celui du bas.
- **Commandes par boutique (1)** : le KPI global « Commandes du jour »
  est supprimé du tableau de bord. Nouvelle carte « Commandes par
  boutique » : une ligne par boutique (« X en cours · Y livrée(s) »)
  calculée avec le même helper partagé `performanceBoutique`
  (data/admin.ts) que les cartes boutiques et que « Mes performances »
  du boutiquier — les trois écrans montrent les mêmes chiffres pour la
  même boutique. Le seul total qui reste est étiqueté explicitement
  « Total réseau (toutes boutiques) », sous le détail par boutique, avec
  le nombre en attente de validation. Aucune autre fonctionnalité
  ajoutée ; les cartes boutiques affichent déjà leurs propres chiffres
  et sont inchangées.
- **Déconnexion admin (2)** : le bouton d'en-tête de `App.tsx` est
  masqué uniquement quand l'admin est sur son tableau de bord
  (`role === 'admin' && ongletActif === 'accueil'`). Le gros bouton
  rouge du bas du tableau de bord (56 dp, un appui, hors ligne) est le
  seul « Se déconnecter » de cet écran. Les autres rôles et les autres
  écrans admin gardent le bouton d'en-tête, inchangés.
- **Vérification** : mobile `npm run build` 0 erreur, `npm test` 64/64
  (62 avant + 3 nouveaux − 1 retiré du test.each de l'en-tête, qui ne
  couvre plus l'admin sur le tableau de bord) ; serveur `npm run build`
  0 erreur, `npm test` 35/35 (inchangé, aucune modification serveur —
  le Postgres local de la VM avait été arrêté entre la 0.4.0 et cette
  version : réinstallé/redémarré via apt pour faire tourner la suite,
  rôle `koroboro` / base `koroboro_dev` recréés selon docs/POSTGRES.md).
- **Version** : 0.4.1, versionCode 4. iOS `MARKETING_VERSION` reste 1.0
  (inchangée). Comptes de test inchangés.

## D23 — Structure et doublons (2026-12-06, branche `design/structure-et-doublons`, PR #1)

Un sujet = un écran, un bouton par action. Fait sur cette branche :

- **Déconnexion** : voir D27 — le bouton unique « Se déconnecter » est en bas de chaque page pour tous les rôles (la version initiale de la PR mettait un seul bouton dans l'en-tête, ce qui a été changé à la demande d'Issa).
- **Accueil boutiquier** : une seule entrée stock (« Mon inventaire ») ; « Voir mon stock » retiré de la carte Alertes ; galerie photo en double retirée de « Mes performances » ; liste de prix fusionnée dans le bandeau du cycle ; carte « File d'attente » masquée quand elle est vide ; « Revoir le guide » déplacé dans « Ma boutique ». Icône distincte pour « Ma boutique » (⚑).
- **Tableau de bord admin** : « À traiter aujourd'hui » en tête ; le stock en temps réel et les cartes par boutique quittent l'accueil (15 580 px → 3 280 px à 360 px).
- **Onglet Boutiques** : une seule liste, qui fusionne le stock en temps réel et la liste des boutiques ; l'allocation et le détail stock/commandes/crédit sont dans la fiche boutique ; la carte « Diagnostic remonté du terrain » (doublon de « Ce qui lui manque ») est retirée.

Étude de structure complète (cycle hebdo, paliers de franchise, modèle de données cible) : document « Étude — Structure de l'application Koroboro Boutiki ».

## D24 — Un boutiquier ne voit que sa boutique (2026-12-06, demande d'Issa, PR #1)

Un compte boutiquier est rattaché à **une** boutique et n'ouvre que celle-ci ; l'admin voit toutes les boutiques (inventaire, stock, livraisons).

- **Mobile** : l'écran « Choisissez votre boutique » (qui listait les 5 boutiques après la connexion) est supprimé. La connexion ouvre directement la boutique du compte (`COMPTES_TEST[].boutiqueId` en démo, `boutiqueId` de la session serveur sinon). Un compte sans boutique voit un message d'erreur et n'entre pas.
- **Serveur** : un boutiquier sans boutique rattachée n'obtient pas de session (403) et est refusé sur toute l'API (hors santé et authentification) — les filtres « si boutiqueId alors… » ne peuvent plus laisser passer toutes les données. Dans `/api/sync`, les actions `commande`, `credit`, `remboursement`, `stock` et `reception` d'un boutiquier ne visent que sa boutique (403 sinon) ; le cahier de crédit reste écrit par le boutiquier seul.
- **Tests** : serveur 37/37 (2 ajoutés, qui échouent sans le correctif), mobile 67/67.

## D25 — Accueil boutiquier en parcours guidé (2026-12-06, demande d'Issa, PR #1)

L'accueil du boutiquier suit un ordre logique, une étape après l'autre :

1. **Présentation** : boutique, gérant, quartier, niveau (Membre, EXEMPLE), 3 chiffres (produits suivis, commandes en cours, jour de livraison) et la consigne de la semaine en une phrase.
2. **Étape 1 — Mon stock aujourd'hui** : 3 compteurs (En stock / À surveiller / Urgent), puis un graphique en barres **par produit** : partie pleine = stock restant, partie hachurée = quantité à commander, barre entière = objectif de 7 jours (8 produits les plus urgents, « Voir les 16 produits » pour le reste). Un produit non commandable garde son vide en gris. Le mot écrit accompagne toujours la couleur.
3. **Étape 2 — Préparer ma commande** : graphique en barres du **montant à payer par produit** (FCFA, échelle commune, quantité × prix) et le total à payer à la livraison ; « Préparer ma commande » remplit le panier et ouvre le catalogue, où le boutiquier vérifie puis envoie.
4. **Étape 3 — Suivre ma commande** : frise Envoyée → Reçue par Koroboro → En route → Livrée.

**Côté admin** : carte « Nouvelles commandes reçues » en tête du tableau de bord ; « Prendre acte » passe la commande en « Confirmée », et le boutiquier voit « Reçue par Koroboro ».

**Statut « en attente »** : une commande envoyée est désormais `en_attente` (avant : directement `confirmee`, donc l'admin ne la voyait jamais à valider). Serveur : valeur `EN_ATTENTE` ajoutée à `StatutCommande` (migrations `20261206120000` et `20261206120100`, appliquées après les `migrate resolve` de `docs/POSTGRES.md`), statut par défaut des nouvelles commandes, et `POST /api/commandes/:id/prise-en-compte` (admin, idempotent). Les actions admin du mobile restent locales comme avant (pas encore envoyées au serveur).

## D26 — L'admin ajoute des produits depuis l'interface (2026-12-06, demande d'Issa, PR #1)

Onglet admin « Produits » (ex-« Prix ») : bouton **« + Ajouter un produit »** en tête, sans toucher au code.

- **Formulaire** : nom, type (existant ou nouveau), format de livraison, format de vente, prix de vente, prix d'achat (admin seul, marge affichée), ventes estimées par semaine (pour les jours de stock et la quantité suggérée), photo (prise sur le téléphone, réduite à 256 px, ou reprise du catalogue), et **visible par** : toutes les boutiques, ou une sélection de boutiques cochées.
- **Effet** : le produit rejoint aussitôt le catalogue partagé (`lib/catalogue.ts`, sauvegardé sur l'appareil) ; le boutiquier ne voit que les produits ouverts à sa boutique (catalogue, stock, graphiques, commande), avec la pastille « Nouveau — pas encore en stock ». Les tableaux admin (performance, inventaire, alertes) ne comptent un produit que pour les boutiques qui l'ont.
- **Serveur** : colonnes `Produit.boutiques` (JSON d'ids, null = toutes) et `Produit.ventesSemaine` (migration `20261206130000`). Ajout par `POST /api/produits` ou par l'action de synchronisation `produit` (admin seul, 403 sinon, idempotente) ; le prix entre dans la liste en vigueur. `/api/produits`, `/api/prix`, `/api/sync/pull`, l'inventaire et la création de commande filtrent pour le boutiquier (commande d'un produit réservé à une autre boutique → 403).
- **Liste** : une ligne compacte par produit (photo, prix publié, marge, pastilles « Toutes les boutiques » / « Boutiques : … », « Ajouté par l'admin », « Rupture », « Brouillon modifié »), recherche et filtres par type ; prix et rupture s'ouvrent au toucher.
- **Pas encore** : modifier ou retirer un produit après coup (seuls prix et rupture se changent), changer sa liste de boutiques.
- **Tests** : serveur 40/40, mobile 73/73 (comptes de la branche PR #1 avant fusion finale).

## D27 — « Se déconnecter » en bas de chaque page (2026-12-06, demande d'Issa, PR #1)

« Se déconnecter » quitte l'en-tête et passe **en bas de chaque page**, juste au-dessus de la barre de navigation, une seule fois et pour tous les rôles. L'en-tête ne garde que le logo et le nom. Le bouton reprend le style de D22 (gros bouton rouge, 56 dp, un appui, hors ligne) et remplace le bouton du bas propre au tableau de bord admin : un seul « Se déconnecter » par écran, partout — le tableau de bord admin n'a donc ni bouton en haut, ni bouton propre en bas de sa carte, mais le bouton unique du pied de page.
## D28 — Version 0.4.2 : fusion finale de la PR #1 (2026-12-06)

Fusion locale de la PR #1 (branche `design/structure-et-doublons`, tête
gelée `e14356d`, 10 commits) dans `main` 0.4.1, avec l'autorisation
explicite d'Issa de fusionner et tester le code sur la machine.

- **Conflits résolus (4)** : `DECISIONS.md`, `App.tsx`, `Admin.tsx`,
  `fonctionnel.test.tsx`. `App.tsx` : l'en-tête ne porte plus aucun
  bouton (côté PR) ; `Admin.tsx` : la prise en compte `prendreActe`
  (côté PR) rejoint le code 0.4.1, carte « Commandes par boutique »
  conservée ; `DECISIONS.md` : D22 (0.4.1) conservée, entrées PR
  renumérotées D23–D27 (le second « D25 » de la PR, sur l'ajout de
  produits, devient D26, et la déconnexion en bas de page devient D27),
  la mention « un seul bouton dans l'en-tête » de la D23 initiale étant
  corrigée pour le comportement réel fusionné ; tests : le test
  d'en-tête prend la version PR (4 rôles, nom générique), le
  comportement fusionné étant couvert par le test v0.5.0 (un seul
  bouton, en bas, dans le pied de page).
- **Déconnexion** : un seul « Se déconnecter » par écran, en bas de
  page (pied de page de `App.tsx`, gros bouton rouge 56 dp), pour tous
  les rôles — le tableau de bord admin n'a donc ni bouton en haut, ni
  bouton propre en bas de sa carte. Vérifié : aucun écran ne montre
  deux boutons, aucun n'en montre zéro.
- **Contenu fusionné** : accès boutiquier cloisonné (D24), parcours
  guidé + graphiques par produit (D25), ajout de produits par l'admin
  (D26), statut `en_attente` + prise en compte (D25), nettoyage des
  accueils et « À traiter » (D23), déconnexion en bas (D27).
- **Migrations** : `20261206120000` (valeur `EN_ATTENTE`), `20261206120100`
  (défaut `EN_ATTENTE`), `20261206130000` (colonnes `Produit.boutiques`,
  `Produit.ventesSemaine`) — additives, existants inchangés. Sur un
  serveur hébergé, appliquer après la fusion :
  `npx prisma migrate deploy`. Aucun serveur hébergé pour l'instant ;
  la démo hors ligne (APK) n'est pas concernée.
- **Vérification** : mobile `npm run build` 0 erreur, `npm test` 79/79 ;
  serveur `npm run build` 0 erreur, `npm test` 40/40 (Postgres local ;
  rôle `koroboro` / base `koroboro_dev` recréés dans la VM, mot de passe
  `koroboro`, `DATABASE_URL` locale mise en forme canonique sans
  guillemets). Grep : « Commandes du jour » 0 occurrence,
  « Commandes par boutique » présent, « Choisissez votre boutique » 0
  occurrence.
- **Version** : 0.4.2, versionCode 5. Tag de release : `v0.4.2-android`.

## D29 — Phase 2 : modifier toute la fiche d'un produit, le retirer, le remettre (2026-12-06, demande d'Issa, PR #2)

Dans l'onglet admin « Produits », chaque produit ouvert propose maintenant, en plus des prix et de la rupture :

- **« Modifier la fiche »** : nom, type, format livré, format vendu, ventes estimées par semaine, photo et boutiques qui le voient (toutes ou une sélection). Vaut pour les produits de départ comme pour ceux ajoutés par l'admin. Refus clair si le nom est déjà pris. Les **prix** restent dans le brouillon puis la publication datée et journalisée (règle CDC n° 6), juste au-dessus dans la même carte.
- **« Retirer du catalogue »**, avec confirmation sur place (« Oui, retirer » / « Non, garder ») : le produit disparaît pour toutes les boutiques (catalogue, stock, commande) ; les commandes passées gardent leurs lignes. Une carte « Produits retirés » permet de le **remettre**.
- **Mobile** : modifications et retraits sauvegardés sur l'appareil (`koroboro-boutiki-catalogue-modifs-v1`) et envoyés par la file de synchronisation (actions `produit_modif`, `produit_retrait`).
- **Serveur** : `PATCH /api/produits/:id` et `POST /api/produits/:id/retrait` (`{ retire: false }` pour remettre), mêmes actions en synchro ; admin seul (403 sinon). Retrait = `actif = false`, rien n'est effacé ; un produit retiré n'est plus servi (`/api/produits`, `/api/prix`, `/api/sync/pull`, inventaire) ni commandable (409).
- **Limite connue** : un autre téléphone admin ne reçoit pas encore les modifications ni les retraits faits ailleurs (le tirage n'ajoute que les produits nouveaux).
- **Tests** : serveur 42/42, mobile 85/85 — vérifiés par Muse sur l'arbre fusionné avec main 0.4.3 (2026-12-06, Postgres 16 local ; mobile vitest 85/85, serveur node --test 42/42, dont les 2 tests phase 2).
- **Version** : 0.4.4, versionCode 7. Tag de release : `v0.4.4-android`.

## D30 — Espace admin : refonte design pro (2026-12-06, demande d'Issa)

Demande d'Issa : l'espace admin doit ressembler à un vrai outil de gestion,
présentable à un homme d'affaires malien — « très parfait et créatif », pas
amateur. Refonte visuelle uniquement (design, pas de fonctionnel), sur
toutes les plateformes : le code est web partagé (React + Vite + Capacitor),
la même build sert Android et iOS (`npx cap sync`) — pas de version web
iPhone, refusée par Issa (D20).

- **Numérotation** : cette entrée est D30 parce que la PR #2 (phase 2,
  modification complète + retrait des produits, branche
  `phase2/produits-modifier-retirer`, tête `9d2e82f`) prendra D29 à sa
  fusion — son entrée « D26 — Phase 2 » doit être renumérotée D29 (voir
  rapport de vérification PR #2 du 2026-12-06). Ordre décidé par Issa le
  2026-12-06 : « On attend le redesign, on rebase après » — le design
  part d'abord (sur main 0.4.2), la PR #2 est rebasée une fois sur
  l'admin redesigné, après que le design a atterri. Ne pas fusionner ni
  rebaser la PR #2 avant.
- **Ce qui change (visuel seulement)** : fond papier chaud `#f7f5f0` sur
  les écrans admin ; chaque titre d'écran devient un bandeau héro vert
  profond dégradé, liseré or, sur-titre « ESPACE ADMIN » (en CSS `::before`,
  aucun texte ajouté au DOM) et décor bogolan discret en filigrane ;
  cartes blanches à ombre douce, liseré vert, liseré or sur les cartes
  prioritaires (« À traiter aujourd'hui », « Commandes par boutique »,
  santé du stock) ; titres de section avec pastille or ; KPI en cartes à
  liseré or, libellé en petites capitales, valeur 30 px ; lignes
  « Commandes par boutique » aérées, total réseau en fond vert clair ;
  lignes de stock à vignettes 48 px ; boutons secondaires blancs à
  bordure verte. Identité conservée : vert profond `#14532d`, or `#f59e0b`,
  logo officiel inchangé.
- **Implémentation** : tout le visuel est scopé sous `.espace-admin`
  (racine de chaque écran admin) dans `apps/mobile/src/theme.css` (section
  « Espace admin — design pro ») ; `apps/mobile/src/screens/Admin.tsx` ne
  reçoit que des ajouts de noms de classe (18 remplacements, vérifiés un
  par un) ; `AdminCatalogue.tsx` n'est pas touché ; `App.tsx` (en-tête,
  pied de page, déconnexion) n'est pas touché. Les styles en ligne du
  composant `Kpi` et des blocs « Stock en temps réel » sont déplacés en
  classes CSS, valeurs identiques.
- **Garanties** : aucun texte, aucune donnée, aucune action, aucun flux
  modifié ; « Commandes par boutique » par boutique conservée, aucun
  retour du total global « Commandes du jour » ; exactement UN bouton
  « Se déconnecter » (gros bouton rouge du pied de page, tous rôles) ;
  démo hors ligne inchangée (aucune URL serveur, paiements simulés,
  WhatsApp en liens wa.me). Tests : mobile 79/79, serveur 40/40.
- **Plateformes (connexion + fonctionnement)** : la connexion admin
  (e-mail seul `admin@koroboro.example`, code 1234, session 7 jours en
  `localStorage`) et tous les flux admin (tableau de bord, « Prendre
  acte », catalogue et ajout de produit, allocations, déconnexion unique)
  sont du code web partagé, sans appel natif — la même build `dist/`
  est copiée par `cap sync` dans Android et iOS (vérifié : le CSS
  compilé contient 29 occurrences de `espace-admin` des deux côtés).
  Vérification navigateur réel à 360 px (login admin, prise en compte,
  ajout de produit, allocation, déconnexion + reconnexion) : voir le
  rapport de contrôle visuel dans `koroboro-boutiki-admin-design/
  visual-check/` (32 captures ; 2 défauts trouvés et corrigés :
  débordement Finances J+90 — `flex-wrap` des lignes admin ;
  titre héro « Fournisseurs & litiges » — padding droit 76 px ;
  revérifiés 360 px / 0 débordement dans `visual-check/recheck-fixes/`).
  iOS : pas de Mac ni de compte Apple Developer — pas de compilation
  Xcode ni de test sur appareil ; restent impossibles tant que le
  compte Apple Developer n'existe pas (D20). Police système
  (San Francisco iOS / Roboto Android), safe-area via
  `env(safe-area-inset-bottom)`, tap-highlight iOS neutralisé dans
  l'espace admin.
- **Version** : 0.4.3, versionCode 6. Tag de release : `v0.4.3-android` (décision d'Issa le 2026-12-06 : le design sort seul en 0.4.3 ; la 0.5.0 combinée PR #2 + design n'est plus d'actualité — la PR #2 sera rebasée après et prendra le numéro suivant).

## D31 — Tableau de bord admin : fiabilisation du flux produit + graphiques « Ventes & stock » (2026-12-07, demande d'Issa)

Demande d'Issa (2026-12-07) : retravailler la partie Admin, en priorité
l'ajout de produits — ciblage par boutique, toutes les informations
nécessaires, produit visible sur la plateforme du boutiquier y compris
dans les visualisations, avec son statut. Analyse préalable :
`koroboro-boutiki-admin-graphs/analyse-ajout-produit-admin.md` (8 manques
priorisés) et `ANALYSE-ET-PROPOSITION.md` (vues A + E + D). Décisions
d'Issa avant construction : stock de départ par bouton vers l'allocation
(n° 1), prix par boutique PLUS TARD (n° 2), statut « Nouveau » jusqu'à la
première réception en boutique (n° 5), ordre en deux étapes 0.5.0 puis
0.6.0 (n° 7). Les décisions n° 3 (ajout en masse), n° 4 (champs
supplémentaires) et n° 6 (variantes) restent ouvertes pour la 0.6.0.

- **Statut « Nouveau » unifié (A4, P0)** : le cas `ajouteParAdmin &&
  stock 0` est appliqué dans `pastilleStockBoutique` (`data/admin.ts`,
  comme `pastilleStock` côté boutiquier) ; un produit « Nouveau » ne
  compte plus comme une rupture dans `performanceBoutique`, dans
  `inventaireBoutique` ni dans `alertesRuptureParQuartier` (il y passe
  en « à surveiller ») ; il reste compté en alerte (ambre) — dans
  l'anneau il tombe donc en « À surveiller », pas en « En stock ».
  `pastilleStockBoutique` ne dit plus « En stock · Infinity jours »
  quand un produit n'a aucune vente estimée. `stockPourAdmin`
  (`Admin.tsx`) renvoie 0 (et non null) pour un produit ajouté par
  l'admin et visible par la boutique : la fiche boutique affiche elle
  aussi « Nouveau — pas encore en stock », et le produit figure dans
  les recommandations d'allocation de chaque boutique concernée.
- **Anneau « Santé du stock » (A5)** : le dénominateur n'est plus 16
  codé en dur mais `PRODUITS.length` filtré par `estVisible`, par
  boutique.
- **Validations alignées (A9, P1)** : prix de vente ≥ 1 000 FCFA
  partout (ajout mobile `verifierNouveauProduit`, serveur
  `creerProduit`, publication — qui l'exigeait déjà), prix d'achat
  strictement inférieur au prix de vente partout (mobile : `>=`
  refusé ; serveur : déjà strict), nom ≥ 3 lettres partout (mobile
  déjà, serveur `creerProduit` / `modifierProduit` : 2 → 3).
- **Confirmation par boutique + stock de départ (A7, C1)** : après
  l'ajout, une carte récapitulative liste les boutiques concernées
  avec l'état « Nouveau — pas encore en stock » et un bouton
  « Allouer le stock de départ » (ouvre la fiche de la première
  boutique concernée, onglet Boutiques, formulaire d'allocation
  pré-rempli avec la quantité suggérée) ; raccourci
  « + Ajouter un produit » dans « À traiter aujourd'hui » (ouvre
  l'onglet Produits, formulaire ouvert) ; filtre « Voir comme »
  (Toutes / #104 / #105 / …) dans le catalogue. Intentions de
  navigation ponctuelles dans `App.tsx` (une seule utilisation
  chacune, consommées au montage).
- **Correctif `quantiteRecommandee` (A12)** : la quantité recommandée
  utilise la consommation propre à chaque boutique
  (`joursRestantsBoutique` / `ventes14jPour`) au lieu de celle de B104 ;
  la signature devient `quantiteRecommandee(boutiqueId, produit,
  stock)` (deux appels mis à jour : fiche boutique, tournées).
  Commentaires `v0.5.0` → `0.4.2` (`AdminCatalogue.tsx`,
  `lib/catalogue.ts`, `server/src/lib/catalogue.ts`) (C11).
- **Nouvelle section « Ventes & stock »** (tableau de bord, composant
  `GraphiquesAdmin`, helpers purs `lib/graphiques-admin.ts`) : 3 vues en
  barres horizontales — A « Par boutique » (ventes 14 j, classées,
  bascule FCFA/unités, total réseau), E « Par produit » (réseau,
  classées, détail par boutique au tap), D « Stock par boutique »
  (petits multiples, top 5 urgents, barre = jours de stock restants,
  couleur = alerte, quantité à commander) — vue par défaut : D. La
  carte « Ventes détail » est remplacée par cette section ; l'anneau
  « Santé du stock » est conservé. Aucune donnée nouvelle (mêmes
  helpers et mêmes données EXEMPLE).
- **Garanties** : « Commandes par boutique » par boutique conservée ;
  un seul bouton « Se déconnecter » ; admin e-mail seul ; paiements
  simulés étiquetés ; démo hors ligne inchangée (un produit ajouté sur
  un téléphone n'atteint pas les autres sans serveur hébergé).
- **Tests** : mobile 97/97 (85 de base + 12 nouveaux), serveur 43/43
  (42 de base + 1 nouveau), build web 0 erreur.
- **Version** : 0.5.0, versionCode 8. Tag de release : `v0.5.0-android`.

## D32 — Plateforme Livreur : tournée, livraison partielle, caisse, historique, guide (2026-12-08, demande d'Issa)

**Contexte :** Issa a demandé de travailler la plateforme Livreur en parallèle
du redesign Boutiquier. Audit du parcours livreur (spec v2 §4.3, L01–L06) :
la tournée affichait tous les arrêts dépliés avec leurs formulaires complets
sur une seule page très longue, sans adresse ni téléphone par arrêt, sans
bouton « Appeler », avec les allocations de tous les livreurs et de tous les
jours ; une livraison partielle (produit manquant / abîmé) n'avait pas de
parcours — le livreur devait soit tout confirmer, soit signaler un problème
qui bloquait la livraison ; la caisse n'avait pas de remise des espèces à
l'admin ; l'historique était figé (graine EXEMPLE) et la tournée terminée
disparaissait ; le livreur n'avait pas de guide de première ouverture.

**Décision :** améliorations de développement 0.6.0, dans la copie de travail
`koroboro-boutiki-livreur-060-staging` (arbre 0.5.0 vérifié, main 3bdac08).
Aucun upload GitHub, aucune PR — la mise en ligne attend la revue d'Issa
(et la vérification du travail de Claude sur le repo).

- **Tournée : liste compacte + détail d'arrêt (L01/L02)** : un arrêt à la
  fois — la liste montre le statut, le montant et l'adresse ; le détail
  s'ouvre au tap (« Ouvrir l'arrêt » / « Voir le détail ») avec les
  produits, l'encaissement et le signalement. Barre de progression
  (« X arrêt(s) sur Y livré(s) ») et pastille « Prochain arrêt » sur le
  premier arrêt non résolu. Total de la tournée affiché en grand.
- **Adresse + téléphone + « Appeler » (L01)** : chaque boutique a une
  adresse descriptive EXEMPLE (`Boutique.adresse` — « Près du marché de… »)
  affichée sur l'arrêt, et un lien `tel:+223…` vers son téléphone EXEMPLE.
- **Allocations filtrées** : le livreur ne voit que SES allocations, pour
  la tournée du jour (même livreur, même jour) — plus celles des autres
  livreurs ni des autres jours.
- **Livraison partielle (L02/L06)** : chaque produit est vérifié
  (Livré / Manquant / Abîmé, bouton « Tout livré ») ; seuls les produits
  livrés sont encaissés (valeur livrée = Σ prix × quantité des lignes
  livrées) ; un signalement part automatiquement à l'admin pour les
  produits non livrés (motif « Produit manquant » ou « Colis abîmé »).
  Charge `livraison` : `montantEncaisse` = valeur livrée et
  `motifEcart` = « Produit manquant » par défaut (requis côté serveur
  quand le montant diffère du total) — la règle 422 existante est
  respectée, aucun changement serveur.
- **Signalement en grandes cartes (L03)** : les 8 motifs sont des boutons
  à toucher (plus de menu déroulant), avec la précision en texte.
  Photo : toujours impossible dans cette maquette (prise de photo avec
  l'appareil = phase suivante).
- **Caisse : remise des espèces (L02)** : bouton « J'ai remis les espèces
  à l'admin » avec le montant, le reste à remettre et l'historique des
  remises du jour. Action locale `remise_caisse` (sans charge serveur —
  aucun endpoint de remise côté serveur) ; la remise n'est visible que
  sur ce téléphone tant qu'il n'y a pas de serveur hébergé.
- **Historique réel (L04)** : la tournée terminée est archivée
  (`tourneesPassees` dans l'état local, persisté) et apparaît dans
  l'historique avec son détail (arrêts, montants, problèmes) ; total du
  mois en haut ; détail d'une tournée au tap.
- **Guide du livreur** : 3 écrans à la première ouverture (tournée,
  livrer/encaisser, signaler/remettre), re-voyable depuis l'onglet
  « File » (« Revoir le guide du livreur »).
- **Garanties** : « Commandes par boutique » conservée ; un seul bouton
  « Se déconnecter » ; le livreur ne voit toujours ni les prix d'achat,
  ni les marges, ni les cahiers de crédit ; paiements simulés étiquetés ;
  démo hors ligne inchangée.
- **Tests** : mobile 109/109 (97 de base + 12 nouveaux), serveur 44/44
  (43 de base + 1 nouveau : livraison partielle acceptée côté serveur),
  build web 0 erreur.
- **Version** : 0.6.0, versionCode 9. Tag de release prévu : `v0.6.0-android`
  (après revue d'Issa).

## D33 — Design v2 « Comptoir » — PARTIE A : thème + coque app, boutiquier 0.7.0 (2026-12-08, demande d'Issa)

**Contexte :** le redesign boutiquier v2 PRO (« Comptoir ») a été livré comme
prototype interactif (`koroboro-boutiki-boutiquier-design/prototype-v2.html`,
DESIGN-SYSTEM.md §12, ANALYSE-ET-PROPOSITION.md §8) : Plus Jakarta Sans,
fond Mali animé, zone sûre corrigée, bottom sheets, nouvelles classes de
composants. La PARTIE A porte le thème et la coque dans l'app ; la PARTIE B
(écrans boutiquier, autre agent, en parallèle) utilise les classes définies
ici telles quelles. Arbre de travail `koroboro-boutiki-design-v2-070-staging`
(copie 0.6.0 livreur). Aucun upload GitHub, aucune PR — la mise en ligne
attend la revue d'Issa (et la vérification du travail de Claude sur le repo).

**Décision :** implémentation 0.7.0, thème + coque seulement — aucun écran
`apps/mobile/src/screens/*.tsx` touché, aucun changement `server/`, aucun
test modifié.

- **Police** : `plus-jakarta-sans.woff2` (27 Ko, embarqué, hors ligne)
  copié dans `apps/mobile/public/fonts/`, `@font-face` dans `theme.css`
  (url `/fonts/plus-jakarta-sans.woff2`). Police scopée à
  `.espace-boutiquier` : l'admin D30, le livreur et l'animateur gardent la
  police système. Chiffres tabulaires (`tabular-nums`) sur montants et
  quantités ; fond papier `#FBF8F1` sous `.espace-boutiquier`.
- **Tokens v2** (scopés boutiquier) : `--papier #FBF8F1`, `--or #D97706`,
  `--vert-doux #F0FDF4`, 4 ombres (`--ombre`, `--ombre-md`, `--ombre-forte`,
  `--ombre-flottante`), rayons `--r-lg 26px` / `--r-sm 12px`.
- **Contrat de classes** (nouvelles, pour la PARTIE B) : `.tiroir`,
  `.tiroir-montant`, `.carte-matin`, `.carte-matin-numero`, `.jauge`,
  `.jauge-remplissage`, `.jauge-ok`, `.jauge-ambre`, `.jauge-rouge`,
  `.grille-tuiles`, `.tuile`, `.tuile-choisie`, `.compteur`, `.compteur-btn`,
  `.compteur-valeur`, `.actions-rapides`, `.action-rapide`, `.feuille`,
  `.voile`, `.feuille-poignee`, `.etat-vide`, `.toast`, `.pastille-nouveau`
  (bordure pointillée or), `.bandeau-simulation` (noir/or), `.code-cases`,
  `.code-case`, `.carte-client`, `.avatar-client`, `.panier-collant`,
  `.progression`, `.barre-progression`, `.gros-caracteres` (corps 18 px,
  titres 29 px, boutons 19 px). Toutes définies ; les formes imbriquées du
  prototype (`.tiroir .montant`, `.tuile.choisie`, `.compteur button`,
  `.code-chiffres input`…) sont stylées aussi, en alias.
- **Zone sûre (bug v2, ANALYSE §8.1)** : le prototype corrigeait le bug avec
  une barre de statut simulée de 48 px en flux normal dans son cadre
  téléphone — impossible dans la vraie app, qui n'a pas de fausse barre.
  Ici `.entete-app` prend `padding-top: calc(10px +
  env(safe-area-inset-top, 0px))` ; `index.html` a déjà
  `viewport-fit=cover`. Sur un appareil sans encoche l'inset vaut 0 et le
  10 px de respiration reste ; rien ne peut passer sous la barre de statut
  du système.
- **Fond Mali (ANALYSE §8.2)** : les 3 couches SVG data-URI du prototype
  (bogolan losanges verts, indigo vagues bleues, Dogon zigzags ocre,
  opacité ~7 %) sont reprises à l'identique, mais en `position: fixed` sur
  la fenêtre (le prototype les avait en `absolute` dans le cadre 390×824) ;
  2 médaillons (`.medaillon`, rotation 140 s / 170 s), lueur ambre/indigo,
  dérive lente 70–95 s, frise bogolan 26 s. Parallaxe au scroll (facteurs
  0,05 / 0,10 / 0,15, `requestAnimationFrame`, `transform` uniquement) et
  onde dorée au tap (`.onde`, 0,7 s, `pointerdown`) — rendus seulement quand
  `role === 'boutiquier'`. `prefers-reduced-motion` coupe tout. Les cartes
  restent blanches et opaques.
- **En-tête cliquable** : logo + nom ramènent à l'accueil du rôle
  (`setOnglet('accueil')` + `setDetail(null)`), tous rôles.
- **Déconnexion en bottom sheet** : nouveau composant `Feuille` dans
  `components/ui.tsx` (voile + feuille + poignée, « Oui, se déconnecter »
  rouge + « Annuler ») ; le bouton du pied (texte « Se déconnecter »
  inchangé) ouvre la feuille, la confirmation appelle la déconnexion
  existante. Un seul bouton « Se déconnecter » dans le pied (D27 conservé).
- **Gros caractères** : `main.tsx` applique `gros-caracteres` sur
  `document.documentElement` au démarrage si `localStorage
  'koroboro-gros-caracteres' === '1'` (réglage posé par « Ma boutique »,
  PARTIE B).
- **Écarts au contrat de classes** : `.panier-collant` et `.progression` /
  `.barre-progression` n'existent pas dans le prototype (le prototype
  montre le récapitulatif du panier en carte verte en bas de l'écran panier
  et utilise `.barre-progres` + `<i>`) — ils sont définis ici dans le même
  langage visuel (panier collant vert, piste 8 px) ; `.pastille-nouveau`
  utilise une bordure pointillée or `#D97706` (le prototype mettait
  `#92400e`) ; les médaillons/lueur/onde du prototype s'appelaient
  `.fm-medaillon` / `.fm-lueur` / `.ondes` — les noms du contrat
  (`.medaillon`, `.lueur`, `.onde`) sont utilisés, les anciens noms restent
  en alias CSS. La « respiration » du fond au changement d'écran (`.respire`,
  950 ms) est définie en CSS mais non déclenchée (PARTIE B, si besoin).
- **Garanties** : aucune classe existante renommée ; styles admin
  (`.espace-admin`), livreur, animateur inchangés ; démo hors ligne
  inchangée ; paiements simulés étiquetés.
- **Tests** : typecheck `tsc --noEmit` 0 erreur (les tests existants ne
  sont pas modifiés ; le build final est fait par le parent).
- **Version** : 0.7.0, versionCode 10. Tag de release prévu : `v0.7.0-android`
  (après revue d'Issa).

## D34 — Plateforme Admin : tableau de bord réseau façon SerQ (2026-12-08, demande d'Issa)

Demande d'Issa (message + image de référence SerQ, 2026-12-08) : retravailler
la plateforme admin en parallèle — plus de fonctionnalités et de capacités
pour gérer et visualiser facilement, et une amélioration considérable de
l'interface comme celle de l'image (dashboard SerQ : navigation latérale,
cartes KPI avec tendances, graphique de tendances, donut, filtres, tableaux
propres ; app mobile avec hero, catégories, navigation basse à bouton
central). Instruction générale d'Issa : « Ajoutez tout ce qui est logique,
normal et opérable » — ne pas bloquer sur les choix en attente ; les vraies
informations (vrais noms, produits, prix) seront collectées plus tard.

- **Tableau de bord réseau (nouveau)** : filtre par quartier (Tous /
  Kalaban Coura / Sébénikoro / Badalabougou) en puces sous le titre — tout
  le tableau de bord suit le filtre (KPI, « Commandes par boutique »,
  anneau « Santé du stock », section « Ventes & stock », alertes). Le
  filtre ne fait que découper les mêmes données EXEMPLE.
- **KPI repensés façon SerQ** : pastille icône, valeur 26 px, liseré coloré
  par ton (vert / or / rouge / bleu) ; 2 nouvelles cartes : « Ventes 14 j
  — Total réseau » (FCFA + unités) et « Crédit clients dû » (total réseau
  + nombre de clients). Les 5 KPI existants sont conservés.
- **Nouvelle section « Vue réseau »** (composant `VueReseauAdmin`,
  helpers purs `lib/tableau-bord-admin.ts`) : donut « Ventes par type de
  produit — 14 jours » (SVG, même patron que l'anneau), barre empilée
  « Commandes par statut » (7 statuts, légende avec effectifs),
  classement « Top boutiques » (ventes 14 j, rang 1/2/3 doré), bouton
  « Partager le récapitulatif réseau » (texte court à copier pour
  WhatsApp, mêmes chiffres que le tableau de bord — pas d'envoi direct,
  comme le bon de préparation).
- **Cartes de pilotage** (composant `CartesPilotageAdmin`) : tournée du
  jour (arrêts livrés/total, montants), crédit clients (total réseau, plus
  gros dû), équipe terrain (visites animateur à faire, diagnostics
  remontés) — avec boutons vers Tournées, Finances, Notifications.
- **Bouton d'action central « + »** dans la navigation basse admin
  (façon « Quick Book » SerQ, cercle or surélevé, admin seulement) : ouvre
  directement le formulaire « Ajouter un produit » (même intention que le
  raccourci du tableau de bord, 0.5.0).
- **Bouton « Voir les dossiers en attente »** dans « À traiter
  aujourd'hui » quand une boutique est en attente (B112).
- **Décision d'Issa (2026-12-08)** : les produits « Nouveau » restent
  commandables (comportement inchangé de l'app ; le prototype disait
  qu'ils ne se commandent pas — tranché par Issa en faveur de la
  commande).
- **Correction** : id de tournée en double corrigé — tournée du jour
  `T-2026-12-12` (Samedi 12 déc. 2026), tournée passée `T-2026-12-05` ;
  le test d'archive attend désormais `T-2026-12-12`.
- **Choix notés (instruction « logique, normal et opérable »)** : pas de
  filtre de période 7 j / 30 j — les données EXEMPLE ne couvrent que
  14 jours, une tendance hebdomadaire serait inventée ; pas de recherche
  dans l'onglet Boutiques (5 boutiques seulement — le filtre quartier du
  tableau de bord suffit) ; le donut par type et le classement utilisent
  les ventes 14 j existantes, aucune donnée nouvelle.
- **Garanties** : identité D30 conservée (bandeau vert + « ESPACE ADMIN »
  doré, frise bogolan, papier chaud) ; « Commandes par boutique » par
  boutique conservée ; le seul total réseau s'appelle « Total réseau » ;
  un seul bouton « Se déconnecter » ; démo hors ligne inchangée ;
  paiements simulés étiquetés ; admin, livreur, animateur et boutiquier
  hors tableau de bord inchangés (le bouton central est admin seulement).
- **Tests** : mobile 124/124 (117 + 7 nouveaux : helpers, vue réseau,
  filtre quartier, récapitulatif, bouton central), serveur 44/44, build
  web 0 erreur.
- **Version** : 0.8.0, versionCode 11. Tag de release prévu : `v0.8.0-android`
  (après revue d'Issa).

## D35 — Paiements + promotions (2026-12-08, demande d'Issa)

Demande d'Issa (2026-12-08) : intégrer les moyens de paiement sur chaque
opération qui en demande ; donner au boutiquier l'option d'enregistrer sa
carte bancaire et ses comptes Orange Money, Mobicash, Wave ; l'admin doit
avoir un accès sécurisé à ces informations enregistrées (masquées) et
recevoir les paiements de commandes sur le compte de l'entreprise ;
enregistrer toutes les transactions en détail et de façon sécurisée ;
promotions sur les produits, choisies par l'admin et visibles dans les
listes de commande. Architecture complète : `PAIEMENTS-ARCHITECTURE.md`.

- **Promotions (moteur)** : l'admin crée une promotion (produit, remise
  en % de 1 à 90 ou montant fixe ≥ 100 FCFA et inférieur au prix, période
  de validité) ; elle s'applique au catalogue, au panier et à la
  confirmation. Le serveur recalcule les prix remisés à la création de la
  commande (source de vérité) et stocke sous-total, remise et promotions
  appliquées ; le minimum de commande (20 000 FCFA, EXEMPLE) s'applique
  au total remisé. La plus grosse remise gagne en cas de chevauchement ;
  un produit n'est jamais gratuit (remise fixe < prix, prix final ≥ 1).
- **Moyens de paiement enregistrés** : le boutiquier enregistre Orange
  Money, Moov Money, Wave (numéro malien à 8 chiffres) et carte bancaire
  (Luhn, réseau Visa/Mastercard détecté, expiration MM/AA ; **jamais de
  CVV ni de code PIN demandé**). Seul l'affichage masqué est conservé
  (`+223 ••• •• 01`, carte `•••• 1234`) : le numéro complet n'entre
  jamais dans l'app, la base ni la file de synchro ; le serveur refuse
  toute donnée brute (numéro, PIN, CVV) avec 422, et le schéma ne
  possède aucune colonne pour la stocker. La tokenisation carte reste
  côté prestataire de paiement, en production seulement.
- **Vue admin « Paiements & registre »** : moyens enregistrés par
  boutique (masqués), vue de règlement (totaux reçus par moyen et par
  boutique), registre des transactions (référence, type, boutique,
  moyen, montant, statut, horodatage, journal d'audit). Références :
  `TRX-<commandeId>` (paiement de commande), `TRX-LIV-<commandeId>`
  (encaissement à la livraison), `TRX-RC-<id>` (remise d'espèces),
  `TRX-RMB-<id>` (remboursement de crédit). Le journal s'enrichit à
  chaque étape (création puis initiation du paiement) sans doublon.
- **Carte bancaire, 5ᵉ moyen** : ajoutée partout (commande, paiement,
  livraison, finances admin) derrière l'adaptateur de simulation,
  étiquetée SIMULATION comme les autres moyens.
- **Confidentialité (APDP)** : le registre ne porte jamais de nom de
  client — le cahier de crédit reste 100 % privé (boutique + montant
  seulement) ; le remboursement de crédit est tracé sans nom.
- **Promotions admin local-first (écart délibéré, à valider par Issa)** :
  contrairement à la règle stricte « admin en ligne seulement » appliquée
  aux coûts, la création d'une promotion est d'abord locale (la démo
  fonctionne sans serveur) puis poussée au serveur au mieux (best-effort
  POST/PATCH, avec une note si le serveur ne répond pas). Le serveur
  reste la source de vérité au moment de la commande.
- **Recommandation fournisseurs (recherche vérifiée, voir
  `PAIEMENTS-ARCHITECTURE.md`)** : **CinetPay en premier** (Orange +
  Moov + carte en une seule intégration), puis Wave direct (ou Kori si
  ses frais sont compétitifs), puis Orange direct, Moov direct en
  dernier (aucun portail développeur public trouvé). Aucune clé réelle
  n'est inventée : les appels réels restent derrière le fournisseur
  « simulé » étiqueté SIMULATION tant qu'Issa n'a pas fourni les comptes
  marchands et les clés.
- **Tests** : mobile 145/145 (124 + 21 nouveaux : moteur de promotions,
  masquage/Luhn, enregistrement masqué, registre, écrans admin),
  serveur 52/52 (44 + 8 nouveaux : promotions CRUD + validation,
  moyens masqués + 422, carte SIMULATION, registre, pull promotions),
  build web 0 erreur.
- **Version** : 0.9.0, versionCode 12. Tag de release prévu :
  `v0.9.0-android` (après revue d'Issa).

## D36 — Page détail produit boutiquier (0.9.0, 2026-12-08, bug signalé par Issa + graphique hebdo)

- **Bug** : dans « Mon inventaire », « Voir le détail » ne semblait rien ouvrir. Cause : le bouton mettait à jour un état local et `<DetailInventaire>` était rendu EN LIGNE à la fin de la liste des produits — sur téléphone le panneau apparaissait tout en bas, invisible sans faire défiler toute la liste. Capture d'Issa : cartes Thé Achoura, Huile Dinor 20 L, Lait Nido 2,5 kg.
- **Correction** : « Voir le détail » (carte ou bouton) ouvre une VRAIE PAGE plein écran (`detail-produit`, même patron que les vues de détail B09/B14/B16/B20–B26, bouton « ← Retour à l'inventaire ») ; le panneau en ligne est supprimé.
- **Contenu de la page** : stock actuel (quantité, jauge, jours restants, quantité suggérée, péremption, seuils) ; ventes (aujourd'hui, 14 jours, quantité restante) ; achat (dernières commandes du produit : n°, date, quantité, prix unitaire, total, grossiste, statut, paiement) ; livraison (trace : commande → livreur + statut + date, réceptions avec date) ; graphique « Ventes par semaine » (8 semaines, barres verticales CSS seules, même langage que les graphiques admin, semaine en cours en or, semaine la plus forte, tendance hausse/baisse/stable).
- **Graphique hebdo — honnêteté des données** : les données EXEMPLE ne contiennent pas de relevés hebdomadaires bruts. La répartition est une ESTIMATION déterministe calculée à partir des ventes 14 jours (`ventesHebdoPour`, data/admin.ts), étiquetée comme telle à l'écran ; les 2 dernières semaines totalisent exactement les ventes 14 jours, donc le graphique est cohérent avec les chiffres de la page. D34 rappelait qu'une tendance hebdomadaire serait inventée : ici elle est affichée comme estimation, jamais comme des relevés réels (demande explicite d'Issa).
- **Tous les produits, y compris les nouveaux (précision d'Issa)** : rien n'est codé en dur par produit — tout est calculé à partir des données du magasin pour le produit affiché. Un produit ajouté par l'admin depuis l'interface a sa page détail fonctionnelle dès sa création : état vide propre (« Aucune vente enregistrée pour le moment », graphique à 0, stock = stock de départ alloué ou 0, pastille « Nouveau ») ; les chiffres se remplissent au fur et à mesure des ventes et réceptions. Le helper retourne que des 0 quand les ventes 14 jours valent 0 (le décalage des semaines 1–6 ne crée jamais de ventes à partir de rien).
- **Montants** : la liste de l'inventaire reste en quantités seules ; la page détail montre aussi les montants de SES propres achats (commandes passées : prix unitaire, total), demandés par Issa.
- **Tests** : mobile 129/129 (124 + 5 nouveaux : helper hebdo et cohérence 14 j, navigation « Voir le détail » sans panneau en ligne, page détail P02 avec graphique, achat + livraison P01, produit admin à l'état vide), serveur inchangé, build web 0 erreur.
- **Version** : 0.9.0, versionCode 12. Tag de release prévu : `v0.9.0-android` (après revue d'Issa).

## D37 — Sécurité 0.9.0 (2026-12-08, demande d'Issa : « résous tous les problèmes de vulnérabilité »)

- **Code 1234 interdit en production** : le code de démonstration, documenté publiquement, ne fonctionne jamais quand `NODE_ENV=production` (refus 401 générique sur `/api/auth/verifier-code` et `/api/auth/login`). En production, les codes doivent être des codes à usage unique émis par SMS — le seed 1234 ne doit jamais être un code réel.
- **Hachage des codes en scrypt** : `hashCode()` produit désormais `scrypt:<sel aléatoire>:<dérivé>` (Node `crypto.scryptSync`, sel 16 o par compte). Les anciens hachés sha256 à sel fixe (bases de développement) restent acceptés et sont migrés vers scrypt à la première connexion réussie.
- **Secret de session** : `KOROBORO_SESSION_SECRET` doit faire 32 caractères au moins en production (erreur au démarrage sinon) ; en dev, le secret fixe documenté reste accepté.
- **Limitation de débit** : `/api/auth/*` — 10 tentatives / 15 min par identifiant (le code n'a que 4 chiffres) ; API — 600 appels / 15 min par adresse. En mémoire, par instance (désactivée en test) ; un déploiement multi-instances exigera un limiteur partagé (Redis).
- **En-têtes de sécurité** : `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, `Cross-Origin-Resource-Policy`, CSP `default-src 'none'` ; `X-Powered-By` désactivé ; CORS à liste blanche (origines Capacitor + dev local + `KOROBORO_CORS_ORIGINS`) ; corps JSON limité à 200 Ko ; JSON mal formé -> 400 JSON (jamais de page HTML).
- **Catalogue authentifié** : `GET /api/produits` et `GET /api/prix` exigent désormais une session (n'importe quel rôle) — ils étaient servis aux anonymes.
- **Livreur cloisonné** : `GET /api/commandes`, `GET /api/commandes/:id`, `GET /api/tournees`, `GET /api/paiements/:id` et le `pull` de synchro ne montrent au livreur que ses propres tournées (par son nom) — avant, il listait toutes les commandes et toutes les tournées du réseau.
- **Animateur sans quartier ne voit rien** : boutiques, visites, diagnostics, commandes et `pull` renvoient `[]` au lieu de tout le réseau ; `GET /api/diagnostics?boutiqueId=` ne lève plus le filtre quartier (403 hors quartier).
- **Synchro : rôles manquants ajoutés** : `livraison` = livreur ou admin ; `visite` = animateur (son quartier) ou admin ; `signalement` = livreur seul ; `diagnostic` = contrôle quartier aussi côté synchro (il n'existait que côté REST). `moyen` d'encaissement validé contre la liste fermée (avant, un cast sans contrôle terminait en 500).
- **Retour idempotent vérifié** : une commande retrouvée par `id` ou `idempotenceKey` n'est renvoyée que si elle appartient à la boutique qui commande (403 sinon) — un boutiquier ne lit plus la commande d'une autre boutique en devinant son identifiant.
- **Validation et bornes** : lignes de commande validées (produit, quantité entière 1–100 000, sans doublon, moyen fermé, total plafonné à 100 000 000 FCFA) ; bornes sur quantités, montants de crédit (10 000 000 FCFA), prix (plafond), longueurs de textes (nom 120, note/message 500, titre 120) ; produit vérifié avant un mouvement de stock (404 au lieu de 500) ; types de signalement normalisés (codes historiques `CLIENT_ABSENT`… -> libellés français).
- **Notifications** : une notification ciblée par rôle ne se montre qu'à ce rôle (avant, la boutique correspondante suffisait) ; on ne marque lue que ses propres notifications.
- **Démo locale verrouillée** : quand une URL d'API est configurée (`VITE_API_URL` au build), le repli démo hors ligne (code 1234) est interdit et le code n'est plus affiché à l'écran — sinon n'importe qui ouvrirait n'importe quel rôle hors ligne avec le code public, serveur hébergé ou pas. Sans serveur configuré (APK de démonstration actuelle), le comportement est inchangé.
- **Android** : `android:allowBackup="false"` (le token de session ne part plus en sauvegarde système) et `android:usesCleartextTraffic="false"` explicite (targetSdk 35 l'interdisait déjà par défaut).
- **WebView** : méta CSP dans `index.html` (`default-src 'self'`, `frame-src 'none'`, `object-src 'none'`, `connect-src` ouvert en http/https car l'URL du serveur n'est connue qu'au build).
- **Token en clair dans le localStorage** : limite connue, documentée dans le code (`lib/store.ts`) — la WebView Capacitor est cloisonnée à l'app et la sauvegarde est désactivée, mais ce n'est pas un coffre chiffré. Durcissement prévu : `@capacitor/secure-storage` (Keystore/Keychain), avant le premier déploiement avec des données réelles.
- **Dépendances** : `npm audit` bloqué dans la VM (endpoint refusé par la politique du registre) ; vérifié par `npm outdated` : tout est à la version « Wanted » (Express 4.22.3, Vite 6.4.6, React 19.3.1, Prisma 6.19.3). Montées majeures notées, non faites ici (Express 5, Prisma 7, Capacitor 9, Vite 8 — migrations à planifier séparément).
- **Tests** : mobile 128/128 (124 + 4 nouveaux : garde démo, wa.me, CSP, manifeste), serveur 57/57 (44 + 13 nouveaux : `tests/securite.test.ts`), build web 0 erreur. Détail : `VERIFICATION-090-SECURITE.md`.
- **Version** : 0.9.0, versionCode 12. Tag de release prévu : `v0.9.0-android` (après revue d'Issa et fusion des trois chantiers 0.9.0 : paiements, détail produit, sécurité).
- **Reste à faire côté Issa** : secret `KOROBORO_SESSION_SECRET` (32 caractères au moins) et `KOROBORO_CORS_ORIGINS` à définir sur le serveur hébergé ; keystore de release pour signer l'APK autrement qu'en debug ; `@capacitor/secure-storage` avant les données réelles ; comptes marchands et clés opérateurs pour les paiements réels (chantier séparé).

## D38 — Préparation iOS 0.9.0 (2026-12-08, demande d'Issa : « travailler aussi pour la version iOS »)

- **Constat** : le projet natif iOS existait (`apps/mobile/ios/`, Capacitor 7.4.0)
  mais n'avait jamais été aligné sur les versions Android : `MARKETING_VERSION`
  1.0 et `CURRENT_PROJECT_VERSION` 1 depuis le début, aucun schéma Xcode
  partagé (`xcodebuild -scheme App` impossible), icônes en RGBA (Apple
  refuse une icône App Store 1024 avec canal alpha), région `en`.
- **Corrections** : versions iOS 0.9.0 / build 12 (Debug + Release) ;
  11 PNG AppIcon aplatis en RGB, pixels strictement identiques (alpha 255
  partout, vérifié) — badge KB officiel complet, rien de coupé, identique
  à `resources/icon.png` ; schéma `App.xcscheme` créé (cible App,
  `504EC3031FED79650016851F`) ; région `fr` dans `Info.plist` ;
  `package.json` mobile 0.8.0 → 0.9.0.
- **Vérifié** : bundle id `com.koroboro.boutiki` ; cible iOS 14.0 (minimum
  Capacitor 7) ; iPhone + iPad ; `capacitor.config.ts` cohérent (webDir
  dist, fond `#14532d`) ; Splash.imageset + LaunchScreen présents ;
  **aucune permission** demandée dans Info.plist (ni caméra, ni micro, ni
  localisation, ni contacts — l'appareil photo viendra avec une phase
  ultérieure, il faudra alors ajouter `NSCameraUsageDescription`) ;
  `npx cap sync ios` testé sous Linux (assets copiés, config régénérée,
  `pod install` et nettoyage Xcode ignorés faute de CocoaPods/Xcode) ;
  `npm run build` 0 erreur (avertissement chunk > 500 Ko pré-existant).
- **Workflow CI iOS** : `.github/workflows/ios.yml` (runner macOS, build
  simulateur non signé, `CODE_SIGNING_ALLOWED=NO`, aucun secret) —
  déclenchement manuel ou tag `v*`. Il détecte les erreurs de compilation
  iOS ; il ne produit PAS d'IPA. Non déclenché (pas de push GitHub).
- **Limite honnête** : pas de Mac/Xcode sur la machine Linux — le build
  iOS réel n'a pas pu être vérifié localement ; la CI macOS le vérifiera
  au premier déclenchement. Aucun IPA, aucun test TestFlight possible
  avant le compte Apple Developer d'Issa (99 $/an). Checklist exacte
  dans `IOS-README.md`.
- **Périmètre** : aucune modification Android, aucune fonctionnalité
  (paiements, détail, sécurité : autres chantiers 0.9.0, fusionnés
  séparément). Le code web étant partagé, les fonctionnalités 0.9.0
  s'appliquent à iOS automatiquement une fois fusionnées.
- **Tests** : mobile 124/124 (base 0.8.0), build web 0 erreur.
- **Version** : 0.9.0, build iOS 12. Tag de release iOS prévu :
  `v0.9.0-ios` (après revue d'Issa, déclenche le workflow simulateur).

## D39 — Circuit livreur 0.9.0 : commande → livraison compatible entre Boutiquier, Admin et Livreur (2026-12-08, demande d'Issa)

- **Contexte** : Issa veut que la plateforme Livreur reçoive les commandes du boutiquier et les livre, à travers la plateforme Admin — un flux complet et opérable « comme un vrai business », avec carte GPS du Mali, messagerie entre les trois rôles, et une interface livreur claire (modèle Uber Eats pour le flux et la lisibilité seulement ; l'environnement, c'est le Mali).
- **Audit (12 manques, voir `VERIFICATION-090-LIVREUR.md` §1)** : pas de modèle de statut partagé ; validation admin locale seulement ; pas d'assignation au livreur (nom en texte libre, tournées locales) ; livreur sans acceptation/refus ni retrait ; livraison partielle invisible (statut « livrée ») ; pas d'échec de livraison ni replanification ; réception boutiquier écrasée par le tirage ; caisse non rapprochée ; pas de carte GPS ; pas de messagerie ; pas de pilotage des livraisons ; pas de règles d'assignation.
- **Modèle de statut PARTAGÉ** (`lib/circuit.ts`, `data/seed.ts`, serveur `StatutCommande`) : envoyée → validée par l'admin → préparée → assignée au livreur → acceptée → en livraison → livrée / livrée (partielle) / échec de livraison → confirmée (réception boutiquier). Mêmes libellés partout (`libelleStatut`, `tonStatut`) : boutiquier, admin et livreur lisent le même mot ; frise boutiquier en 5 étapes (Envoyée → Reçue par Koroboro → Assignée au livreur → En route → Livrée).
- **Circuit complet** : validation admin (en_attente → confirmee, action `commande_validee` en file, au lieu de « En route » en local) ; préparation (confirmee → preparee) ; assignation admin avec règles (livreur disponible, quartier couvert, charge < 8 arrêts — `livreursEligibles`, raison affichée quand inéligible) ; file de réception livreur (accepter / refuser avec motif, retour à l'admin) ; retrait au stock central (acceptee → en_route, jambe 1) ; livraison totale/partielle (partielle → `livree_partielle`, jamais « livrée » trompeuse) ; échec structuré (5 motifs : Client absent / Adresse introuvable / Refus de réception / Boutique fermée / Autre) + replanification admin (echec → confirmee) ; confirmation boutiquier (réception) ; règlement des espèces (remise de caisse + rapprochement attendu/encaissé/remis/à rapprocher dans le pilotage admin).
- **Offline** : chaque transition met en file une action avec charge (FIFO idempotente, `idempotenceKey`) — une livraison faite hors ligne remonte dès le retour du réseau, sans doublon. Deux protections au tirage : la réception locale survit (`receptionnee` ne redevient pas « livrée ») et une commande avec une action du circuit en file garde son statut local tant que l'action n'est pas partie. Messages idempotents par `messageId`, fusion sans doublon (par id, puis par commande + auteur + texte).
- **Carte GPS du Mali** : Leaflet + tuiles OpenStreetMap (libre, sans clé API), centrée sur Bamako (12.6392, -8.0029) ; arrêts numérotés de la tournée, position du livreur (EXEMPLE), itinéraire tracé à vol d'oiseau (EXEMPLE) + heure estimée d'arrivée (25 km/h en ville, min 5 min) ; adresse cliquable → itinéraire dans l'app + bouton « Ouvrir la navigation » (lien Google Maps standard, sans clé). Hors ligne : repli propre — liste des arrêts avec quartier + repère + téléphone + « Appeler ».
- **Messagerie** : fil par livraison (livreur ↔ admin ↔ boutiquier de la commande), horodatée, 500 caractères max, dans la file offline ; visible par les trois rôles concernés (pull filtré par rôle côté serveur, `MessageLivraison`).
- **Design livreur (Uber Eats, flux et clarté seulement)** : une commande = une grande carte (boutique, quartier + repère + téléphone, résumé des articles, montant à encaisser, statut, une seule action principale à la fois) ; deux jambes visibles (retrait stock central → livraison boutique) ; gains du jour sur la tournée. Adresses maliennes : quartier + repère + téléphone, bouton « Appeler » à portée ; tout en français, FCFA, Orange Money / Moov / Wave / espèces ; aucune adresse, devise ou repère japonais/australien dans le circuit (voir `VERIFICATION-090-LIVREUR.md` § « Contexte Mali »).
- **Ce qui change pour les écrans existants** : validation admin ne met plus « En route » directement ; la validation en masse admin n'exige plus d'être en ligne (mise en file) ; le statut « livrée » d'une livraison partielle devient « livrée (partielle) » ; libellés de statut unifiés via `lib/circuit.ts` (`statutCommandeLabel`, `statutLabel`).
- **Ce qui ne change pas** : un seul bouton « Se déconnecter » rouge en pied de chaque écran ; numéros de commande par boutique ; jamais « Commandes du jour » ; règle d'or espèces/mobile money ; paiements simulés étiquetés (les comptes marchands réels attendent le chantier paiements) ; données EXEMPLE étiquetées, rien de réel inventé.
- **Tests** : voir `VERIFICATION-090-LIVREUR.md` § « Tests » (circuit complet nominal + partiel + échec + hors ligne, carte, messagerie, flux accepter → itinéraire → récupéré → livré).
- **Version** : 0.9.0, versionCode 12.

## D42 — Isolation des comptes livreurs 0.9.1 : chaque livreur ne voit que SON compte (2026-12-08, demande d'Issa)

- **Contexte** : Issa, après la 0.9.0 : « Chaque livreur doit se connecter uniquement à son compte. » Écart vérifié : le serveur 0.9.0 filtrait déjà par livreur (`req.nom`) sur commandes / paiements / tournées / messages, MAIS la démo n'avait qu'UN seul compte livreur (graine : téléphoneLocal `00000003`, « Livreur — tournée Kalaban Coura », code 1234 partagé). Tous les livreurs voyaient les mêmes données — l'isolation n'était pas réelle.
- **3 comptes livreurs EXEMPLE distincts** (`data/seed.ts` COMPTES_TEST, `server/src/seed.ts`) : Moussa Traoré +223 00 00 00 03 / code 1234 (garde le code de test établi), Kalaban Coura ; Ibrahim Diallo +223 00 00 00 05 / code 5678, Sébénikoro ; Seydou Keïta +223 00 00 00 06 / code 9012, Badalabougou. Codes personnels distincts par compte (`codePersonnel` mobile, hash scrypt par compte côté serveur) ; la session porte l'identité (nom) du livreur. `CODE_DEV` (1234) reste le code de démonstration pour les comptes sans code personnel (admin, boutiquier, animateur).
- **Connexion** (`screens/Connexion.tsx`) : `verifierCodePartage` accepte un `codeAttendu` — la vérification utilise le code personnel du compte quand il existe, sinon CODE_DEV ; le message d'erreur ne révèle jamais un code (« Code incorrect. Vérifiez votre code personnel. »). L'écran terrain (livreur + animateur) passe le code personnel du compte trouvé ; la carte des comptes de test affiche le code personnel sous chaque livreur et ne montre la ligne « code partagé » que pour les comptes sans code personnel. L'indice sous le champ code est neutre (« hors ligne, utilisez votre code personnel ») au lieu du texte 1234.
- **Isolation locale** (`lib/store.ts`, `screens/Livreur.tsx`, `data/seed.ts`) : `EtatLocal.nomConnecte` (défini à la connexion depuis `session.nom` ou le compte démo, effacé à la déconnexion, conservé par `reinitialiserDonneesExemple`, persisté par `charger()`). `tourneeConnectee(magasin)` choisit la tournée du livreur connecté (repli : tournée de Moussa quand aucun nom n'est connu — anciennes sessions, tests). Tournée, « Commandes reçues » (`commandesRecuesLivreur`), livraisons, signalements, remises de caisse, tournées passées et historique filtrés par livreur connecté ; les entrées anciennes sans champ `livreur` restent visibles (compatibilité). Garde locale `assigneeAUnAutre` dans `accepterCommande` / `refuserCommandeLivreur` / `retirerCommande` / `signalerEchecLivraison` (« Cette commande est assignée à … »). Les nouvelles livraisons / signalements / remises et l'archive de tournée sont étiquetés avec le nom du livreur. Les commandes créées par le boutiquier ont désormais `livreur: ''` (« Non assigné » à l'affichage, boutiquier et admin) au lieu du faux nom « Livreur Exemple » ; `sync.ts` suit le même repli vide.
- **Graine** (`data/seed.ts`, `data/admin.ts`) : 2 commandes assignées KB-2026-0142 (B109, Sébénikoro, Riz + Thé, 27 300 FCFA, Orange Money, Ibrahim Diallo) et KB-2026-0143 (B112, Badalabougou, Huile + Savon, 24 300 FCFA, espèces, Seydou Keïta) — numéros < 150, sous le compteur `nextOrderSeq` ; pas de collision avec les 0144/0145 du chantier visibilité D40. `TOURNEES` + `tourneePour(nom)` (une tournée par livreur ; `TOURNEE` gardée = celle de Moussa pour compatibilité). `LIVREURS_EXEMPLE` / `LIVREURS_INFO` renommés aux 3 noms réels (disponibilité inchangée : Seydou indisponible). `TourneePassee` / `LivraisonConfirmee` / `RemiseCaisse` / `SignalementLivreur` gagnent un champ optionnel `livreur` (passées : 05 déc. → Moussa, 28 nov. → Ibrahim). Serveur : 3 utilisateurs LIVREUR (hashes scrypt distincts), commandes 0142/0143 + paiements, 2 tournées + livraisons ; ordres 0146–0149 renommés Moussa Traoré.
- **Isolation serveur — trous bouchés** (`server/src/lib/commandes.ts`, `server/src/index.ts`, `server/src/lib/sync.ts`) : nouveau garde `verifierLivreurAssigne` (403 « Cette commande est assignée à … ») appliqué à `accepterCommande` (déjà couvert, refactorisé), `refuserLivraison`, `retirerCommande`, `signalerEchecLivraison` (ces trois n'avaient AUCUN contrôle de propriété — trou). `listerMessages` gagne le paramètre `livreurNom` et le contrôle 403 (aucun contrôle avant — trou) ; POST `/api/commandes/:id/messages` gagne le même contrôle (seul le contrôle boutique existait — trou). Synchro : `livraison` et `message_livraison` gagnent le contrôle de propriété (aucun avant — trous). Notifications : `Notification.livreurNom` (nouvelle migration `20261208093000_v091_livreur_comptes`) — GET filtré (`!livreurNom || livreurNom === req.nom || ADMIN`), POST admin accepte `livreurNom` (≤ 100 caractères), PATCH `/lue` contrôlé. Déjà correctement filtrés par `req.nom`, vérifiés sans changement : GET `/api/commandes` (liste), GET `/api/commandes/:id`, GET `/api/tournees`, GET `/api/paiements/:id`, GET/POST `/api/signalements`, GET `/api/sync/pull`.
- **Interface** : « Connecté : {nom} » sur « Ma tournée du jour », « Ma caisse », « Mes tournées passées ». Un seul bouton « Se déconnecter » rouge en pied de chaque écran (règle inchangée).
- **Tests** : mobile 185/185 (7 nouveaux dans `describe('v0.9.1: comptes livreurs isolés (D42)')` : 3 comptes/codes distincts ; `tourneePour` par livreur + repli ; `commandesRecuesLivreur` par livreur ; écrans Ibrahim / Seydou ; refus du code de Moussa sur le compte d'Ibrahim puis acceptation de 5678 + `nomConnecte` ; refus d'accepter la commande de Seydou en tant qu'Ibrahim). Tests existants mis à jour (assignation, pilotage admin, flux Uber Eats, historique — total du mois désormais par livreur : Moussa 48 500 FCFA, Ibrahim 31 000 FCFA). Serveur 82/82 : 9 nouveaux dans `server/tests/comptes-livreur.test.ts` (connexion croisée 401 ; lectures filtrées ; actions du circuit 403 ; paiement 403 ; notifications adressées ; synchro `erreur` HTTP 422). Build web 0 erreur ; `tsc` mobile et serveur propres. Vérification complète : `VERIFICATION-091-LIVREUR-COMPTES.md`.
- **Version** : 0.9.1, versionCode 13 (Android), build iOS 13, MARKETING_VERSION iOS 0.9.1.
- **Limite connue** : `npx prisma migrate deploy` reste en échec sur l'ancienne migration SQLite (20261205004241_init) — les tests utilisent `prisma db push` ; la réparation/baseline des migrations reste nécessaire avant tout déploiement hébergé.

## D4 — Périmètre du MVP (CDC §3)

**Dans le MVP :** catalogue 16 références avec prix FCFA datés, commande groupée
par boutique/quartier/fenêtre fixe, paiement espèces et mobile money à la
livraison, suivi de livraison (confirmée → préparée → en route → livrée),
historique des commandes, cahier de crédit digital, gestion des boutiques et des
tournées par l'admin, liste de prix hebdomadaire datée, stock de base boutiquier
(B20/B22/B26 partiels, sans recommandations automatiques).

**Exclus du MVP (Marches 2/3) :** recommandations automatiques de commande (B25),
crédit stock digital (BNPL, Phase 3), uniformisation de l'enseigne (Phase 2),
hub/flotte propre (Phase 3), produits frais, application grand public (B2C).

## D5 — Données EXEMPLE, aucune donnée réelle inventée (2026-12-05)

Toutes les données du socle sont étiquetées **EXEMPLE** : 16 prix fictifs datés
(liste valable du 05 au 12 déc. 2026), 3 boutiques fictives (noms « Boutique
Exemple #104/#109/#112 », quartiers réels du pilote cités dans le prototype
d'Issa : Kalaban Coura, Sébénikoro, Badalabougou), 1 commande graine
KB-2026-0147, 1 tournée, 2 crédits clients fictifs, 2 visites. Aucun vrai nom,
numéro de téléphone, adresse ou prix réel n'est inventé. Les numéros affichés
sont « 00 00 00 00 (exemple) ».

## D6 — Principes directeurs repris du CDC (§2)

1. Hors ligne d'abord, données minimales.
2. Français simple, gros boutons (56 dp), photos des produits.
3. Prix en FCFA, toujours datés — jamais un prix sans sa liste de référence.
4. Pas de carte bancaire : espèces et mobile money (Orange Money, Moov Money, Wave) à la livraison uniquement.
5. WhatsApp en appui au démarrage (relance crédit préparée par le boutiquier depuis son propre compte).
6. Aucun texte en songhaï inventé — français uniquement tant qu'Issa n'a pas fourni les libellés mot pour mot.
7. Le crédit de voisinage est un actif : digitalisé, jamais supprimé ni contourné.
8. Aucune donnée de client final sans consentement (loi malienne n° 2013-015, APDP).
9. Le réseau ne recouvre jamais directement auprès des familles.

## D7 — Règles de confidentialité par rôle (CDC §7.4)

| Rôle | Voit | Ne voit jamais |
|---|---|---|
| Boutiquier | Son catalogue de quartier, ses commandes, son cahier de crédit, sa boutique | Les autres boutiques, les prix d'achat, les marges |
| Livreur | Sa tournée du jour, les montants à encaisser | Prix d'achat, marges, cahiers de crédit, autres tournées |
| Animateur | Les boutiques de son quartier, visites et diagnostics | Les marges du réseau, les autres quartiers |
| Admin | L'ensemble du réseau du pilote | — |

Le serveur applique ces règles : les prix d'achat (`buyPrice`) et les marges ne
sont servis qu'au rôle admin.

## D8 — Décisions implicites du prototype d'Issa, à confirmer explicitement

Reprises de la relecture du 2026-12-05 (questions Q1–Q9) :

- **Q1** — Orange Money en premier opérateur mobile money, puis Moov Money et Wave (les 4 moyens sont prévus au MVP, paiement à la livraison).
- **Q2** — Le livreur a un compte applicatif simple (tournée du jour, encaissements, signalements).
- **Q3** — L'animateur a un parcours séparé (rôle propre), et non une vue limitée de l'app admin — **contredit le défaut du CDC §4d, à confirmer par Issa**.
- **Q4** — Stock de base au MVP, recommandations automatiques en Marche 3.
- **Q6** — Seuils d'alerte en **jours de stock** (3 jours ambre / 1 jour rouge), pas en quantités fixes.
- **Q8/Q9** — L'admin ne voit jamais les prix de vente au détail du boutiquier ni son cahier de crédit ; les sorties de stock sont en quantités seulement, pas une caisse.

## D9 — Base technique (CDC §8)

- Mobile : Vite + React + TypeScript, Capacitor (Android + iOS), appId `com.koroboro.boutiki`, nom « Koroboro Boutiki ».
- Serveur : Express + Prisma, SQLite en développement (PostgreSQL prévu en production, à décider — voir CDC §7.5, hébergement à préciser).
- Persistance locale : localStorage + file d'actions hors ligne avec statut ; date de dernière synchronisation affichée.
- Design : design v2 — vert profond `#14532D`, ambre `#F59E0B`, boutons 56 dp, typographie système (Roboto Android / San Francisco iOS), statuts toujours exprimés par un mot écrit + une couleur, jamais la couleur seule.

## D10 — Logo officiel reçu d'Issa et intégré (2026-12-05)

Logo officiel fourni par Issa : `~/workspace/user/files/1000378308_8_u1wj.jpg`
(1024×1024 JPEG, SHA-256 `b9d1c88f…9d04b`) — carré arrondi, vert profond +
motif bogolan doré, monogramme « KB » avec une flèche traversant le B,
« KOROBORO BOUTIKI / APPROVISIONNEMENT & GESTION ». Copie conforme conservée :
`apps/mobile/resources/logo-officiel.jpg` et `branding/koroboro-logo-officiel.jpg`
(voir `branding/README.md` : mesures, couleurs, règles d'usage — **ne pas
modifier l'original**).

Déclinaisons préparées par l'agent logo (`~/workspace/koroboro-logo-delivery/`,
`INTEGRATION.md`) et intégrées dans le socle :

- **Icône adaptative Android** : symbole KB seul, **cadrage 58 dp sur une
  couche de 108 dp** (232 px sur 432 px), coins extérieurs transparents, fond
  couleur unie `#14532D` (`@color/koroboro_vert`). Cadrage vérifié en masque
  circulaire Ø72 dp (Pixel) : KB, flèche et losanges entiers et lisibles.
  Les avant-plans provisoires du socle (symbole trop grand, coupé en cercle)
  ont été remplacés. Fichiers : `android/app/src/main/res/mipmap-*/`,
  `mipmap-anydpi-v26/ic_launcher*.xml`, `values/colors.xml`.
- **Icônes legacy Android** (48–192 px) + `resources/store-icon-512.png`
  (Play Store).
- **iOS** : jeu `AppIcon.appiconset` complet (11 tailles, fond vert plein).
- **Splash** : `resources/splash.png` (2732×2732, source `@capacitor/assets`),
  `resources/android-splash-portrait/landscape.png`,
  `resources/ios-splash-portrait/landscape.png`, `public/splash.png` (web).
  Plugin `@capacitor/splash-screen` installé, config dans `capacitor.config.ts`
  (`backgroundColor: #14532d`, pas de spinner).
- **Dans l'application** : logo complet transparent
  (`public/logo-koroboro-boutiki.png`, fonds clairs uniquement) sur l'écran de
  choix du rôle ; symbole seul transparent (`public/images/logo-symbole.png`)
  dans l'en-tête ; favicon `public/favicon.png`.
- **Ressources régénérées** avec `npx @capacitor/assets generate` à partir de
  `resources/` (123 icônes Android, 10 iOS, 7 PWA), puis écrasées par les
  fichiers exacts de la livraison pour l'adaptative et l'AppIcon iOS.

Vérification restante sur téléphone (phase finale) : installer l'APK sur le
Pixel 9a, regarder l'icône en masque circulaire, ouvrir l'app (splash vert,
symbole centré, rien de coupé en portrait comme en paysage).

## D11 — Build Android / iOS (2026-12-05)

- Aucun Java / SDK Android installé sur cette machine : le projet Android est
  préparé (`android/` ajouté par Capacitor) mais l'APK ne peut pas être compilé
  ici. Le build APK sera traité en phase finale, sur une machine avec Android
  Studio ou via une CI (GitHub Actions).
- Le projet iOS est préparé (`ios/` ajouté par Capacitor) mais ne peut pas
  compiler sur Linux : build à faire sur macOS avec Xcode.

## D12 — Écrans métier livreur et animateur, phase 2 (2026-12-05)

- **Règle d'or encaissement (implémentée)** : reprise du prototype corrigé
  (action `driver-deliver`) — une commande payée par Orange Money / Moov
  Money / Wave est déjà payée : le livreur n'encaisse rien, la livraison
  n'apparaît jamais « À encaisser » et son montant ne finit jamais en
  espèces dans la caisse. Seules les espèces à la livraison sont à
  encaisser, avec le montant réellement encaissé saisi et l'écart (attendu
  − encaissé) enregistré avec un motif simple (Remise accordée / Produit
  manquant / Autre), signalé à l'admin (A11). La commande confirme aussi
  la réception par produit (L02/L06) et un code de réception (4 chiffres)
  ou le nom de la personne qui a reçu.
- **5 manques du diagnostic (N04/B02)** : appliqués tels que demandés pour
  cette phase — stock, prix, crédit, local, autre (+ remarque courte par
  manque, actions convenues, compte rendu). **Écart avec le prototype
  corrigé**, qui listait stock / équipement / présentation / formation /
  trésorerie : à confirmer par Issa (la liste du prototype reste
  documentée dans `seed.ts` en commentaire du type).
- **Photo de signalement (L03)** : impossible dans cette maquette — le
  formulaire le dit explicitement et demande une description en texte ; la
  prise de photo avec l'appareil sera ajoutée en phase suivante.
- **Contrat local admin** (phase 1, file simulée) : `store.ts` persiste
  `livraisons` (L02, avec `montantEncaisse: null` pour le mobile money),
  `signalements` (L03) et `diagnostics` (N04) ; chaque enregistrement est
  aussi tracé dans la file hors ligne (`enregistrerAction`) pour la
  synchronisation. L'admin les lira en A07/A13 (signalements), A09
  (diagnostics) et A11 (écarts d'encaissement).
- **Synchronisation réelle (file avec charge utile)** : le répartiteur
  serveur (`server/src/lib/sync.ts`) accepte déjà les types `livraison`,
  `signalement`, `diagnostic` et `visite` sur POST /api/sync, et les
  endpoints /api/diagnostics, /api/signalements, /api/visites existent.
  Les actions de terrain sont malgré tout enregistrées SANS charge utile
  pour l'instant : les identifiants démo ajoutés côté mobile (B105/B106,
  KB-2026-0148/0149, V1–V4) n'existent pas dans la graine serveur (seuls
  B104 et KB-2026-0147 y sont), et le handler `livraison` calcule le
  montant encaissé depuis le total de la commande — il ignore le montant
  réellement encaissé et l'écart. Brancher les charges demande
  l'alignement des graines serveur + le support de l'écart côté serveur
  (rapprochement A11).
  **Mise à jour phase 2 (synchro)** : les deux blocages sont levés côté
  serveur — graines alignées (B105/B106, KB-2026-0146/0148/0149, V3/V4)
  et écart supporté (`montantEncaisse` + `motifEcart`, écart sans motif
  → 422) ; voir D15. Le branchement des charges côté mobile reste à
  faire par les écrans livreur/animateur.
- **Numérotation des commandes** : la graine mobile va désormais jusqu'à
  KB-2026-0149. Si `nextOrderSeq` est réintroduit dans `store.ts`, il doit
  démarrer à 150 (et non 148) pour éviter qu'une nouvelle commande du
  boutiquier écrase KB-2026-0148.
- **Travail en parallèle** : pendant cette phase, `store.ts` et `App.tsx`
  ont été réécrits en entier par l'agent boutiquier (écrasant les ajouts
  livreur/animateur) ; les ajouts ont été réappliqués par-dessus sans
  toucher aux champs boutiquier. Les agents suivants doivent modifier ces
  deux fichiers partagés par petites touches additives, jamais par
  réécriture complète.

## D13 — Écrans métier admin, phase 2 (2026-12-05)

- Écrans admin construits : A01, A02/A03 (+ validation en masse et bon de
  préparation A07), A04/A05 (brouillon / publication / journal / aperçu),
  A06/A07 (création de tournées), A09 (fiche boutique), A11 (finances,
  rapprochement, 5 critères J+90), A12 (fournisseurs & litiges), A13
  (notifications). Navigation : barre basse 5 destinations + onglet « Menu »
  (spec v2 : max 5 destinations + tiroir/menu).
- **Admin en ligne uniquement** : les actions admin supposent l'admin en
  ligne ; hors ligne elles sont bloquées, jamais mises en file (les
  brouillons de prix restent modifiables localement).
- **Données admin séparées** : les commandes graine admin
  (`src/data/admin.ts`, KB-2026-0201/0202/0203) ne sont jamais écrites dans
  le magasin général — le boutiquier ne voit que ses propres commandes.
  Les décisions admin (statuts, tournées, prix publiés, litiges, coûts)
  sont persistées dans `koroboro-boutiki-admin-v1` (localStorage).
- **Point de branchement prix** : `prixPublie(produitId, admin)` dans
  `src/lib/adminStore.ts` donne le prix publié (seul visible par le
  boutiquier). Le catalogue boutiquier lit encore les prix graine de
  `seed.ts` : le basculer sur `prixPublie()` est un suivi à faire côté
  boutiquier, en une ligne, sans changer les écrans admin.
- **Vérification** : `tsc` — 0 erreur sur les fichiers admin
  (`Admin.tsx`, `admin.ts`, `adminStore.ts`, `App.tsx`, `seed.ts`) ;
  `vite build` — bundle OK. Le `npm run build` complet (tsc -b) échoue
  encore à cause d'erreurs dans les écrans boutiquier/livreur/animateur en
  cours de construction par les autres agents — hors périmètre admin.

## D14 — Écrans métier boutiquier, phase 2 (2026-12-05)

- Écrans boutiquier construits : B01/T01 (téléphone +223 + code 1234 en dev,
  puis choix de la boutique), B04/B07 (catalogue : recherche sans accents,
  saisie directe, « Tout commander (le nécessaire) », minimum 20 000 FCFA
  avec montant manquant, paiement au panier), B09 (confirmation, variante
  hors ligne « En attente d'internet »), B20–B24 (stock de base, sans B25 —
  Marche 3, exclue du MVP), B26 (réception détaillée : seul le conforme
  entre en stock), B11/B12 (historique + « Recommander », compteur de
  réachats signal J+90, seuil 3 EXEMPLE), B13/B14 (cahier : plafond
  350 000 FCFA EXEMPLE, « Soldé » en 2 temps avec journal, relance WhatsApp
  par lien wa.me préparé), B16 (notifications simples).
- **Nouveaux défauts EXEMPLE (à confirmer par Issa)** : plafond du carnet
  de crédit 350 000 FCFA, seuil de réachats J+90 = 3, code dev 1234.
- **Règle de paiement** : seuls les espèces sont « à encaisser » ; une
  commande Orange Money / Moov Money / Wave ne s'affiche jamais ainsi.
- **Stock vivant** : `store.ts` porte désormais le stock par produit, le
  panier, les mouvements, les écarts de réception, le journal de crédit, les
  notifications et le compteur de réachats — fusionné avec le magasin de
  synchronisation réelle (session, file FIFO, `POST /api/sync`) sans le
  casser ; les champs livreur (`livraisons`, `signalements`,
  `tourneeDemarree`, `tourneeTermineeLe`) et animateur (`visitesFaites`,
  `visitesReportees`, `diagnostics`, `visitesAjoutees`) ont été ajoutés au
  même `EtatLocal` pour que tout le projet compile ensemble.
- **Suivi** : basculer le catalogue boutiquier sur `prixPublie()` de
  `adminStore.ts` pour que les prix publiés par l'admin soient ceux que voit
  le boutiquier (D13) — comportement identique tant que rien n'est publié.
- **Vérification** : `npm run build` (tsc -b + vite build) — 0 erreur ;
  aperçu du bundle servi en local (HTTP 200).

## D15 — Synchronisation, auth, paiements et WhatsApp, phase 2 (2026-12-05)

- **Synchronisation réelle** : file mobile FIFO, une action à la fois sur
  `POST /api/sync`, idempotence par `idempotenceKey` (table `ActionSync`,
  résultat stocké, second envoi sans ré-exécution) ; pull par
  `GET /api/sync/pull` (prix publiés, commandes du rôle, tournées) et
  `GET /api/sync/etat`. Protocole : `docs/SYNC.md`. Les méthodes du
  store (`ajouterCommande`, `enregistrerMouvement`,
  `appliquerReception`) envoient leur charge utile ; les actions de
  terrain livreur/animateur restent sans charge pour l'instant (D12).
- **Auth téléphone + code** : `POST /api/auth/demander-code` puis
  `POST /api/auth/verifier-code` → token Bearer HMAC, 7 jours, par
  rôle. Code `1234` en développement seulement, jamais en production.
  Le sélecteur libre de rôle reste en mode démo étiqueté. L'écran
  `Connexion.tsx` vérifie le code sur le serveur quand on est en
  ligne, avec repli démo locale hors ligne. En-têtes `X-Koroboro-*`
  refusés en production. Détail : `docs/AUTH.md`.
- **Paiements** : interface unique + adaptateurs (`server/src/lib/
  payments.ts`), Orange Money d'abord (défaut Q1). **Simulation
  clairement étiquetée** (statut `SIMULATION_PAYE`, bandeau à
  l'écran) tant que l'intégration réelle n'est pas branchée ; aucune
  clé, aucune URL réelle inventée. Règle de cohérence appliquée côté
  serveur : commande payée (vraiment ou en simulation) → montant à
  encaisser 0 chez le livreur. Point d'intégration :
  `docs/PAIEMENTS.md` (clés marchandes, URL de callback à obtenir).
- **WhatsApp** : module partagé `apps/mobile/src/lib/whatsapp.ts`
  (liens wa.me, messages pré-remplis, numéro EXEMPLE étiqueté).
  Aucun envoi API sans clés — ce qu'il manquerait pour l'API WhatsApp
  Business : `docs/WHATSAPP.md`.
- **Écart d'encaissement (D12, levé)** : le répartiteur `livraison`
  accepte désormais `montantEncaisse` + `motifEcart` (écart sans
  motif → 422) ; les colonnes `Commande.montantEncaisse` /
  `motifEcart` existent côté serveur (rapprochement A11).
- **Alignement des graines (D12, levé)** : la graine serveur contient
  désormais B105/B106, les commandes KB-2026-0146/0148/0149 (avec
  leurs fiches Paiement), la tournée à 3 arrêts et les visites V3/V4
  — mêmes identifiants que les graines mobiles.
- **Fichiers partagés** : `store.ts` et `App.tsx` ont été modifiés
  plusieurs fois par les agents en parallèle ; la fusion finale a été
  faite par petites touches additives (champs et méthodes des écrans
  métier restaurés, sans réécriture destructive). Les agents suivants
  gardent cette règle (D12).
- **Vérification** : serveur `npm run build` 0 erreur, `npm test`
  18/18 ; mobile `npm run build` 0 erreur ; endpoints vérifiés par
  curl (voir rapport phase 2).

## D16 — Phase finale (2026-12-05)

- **Finitions de câblage** : (a) catalogue boutiquier sur prix publiés
  `prixPublie()` ET prix serveur (`donneesServeur.prix`) quand en ligne —
  le brouillon admin n'est jamais servi ; (b) écran ChoixPaiement branché
  sur la confirmation B09 (409 « déjà payée » relu via
  `GET /api/commandes/:id`, pas une erreur) ; (c) charges `livraison` /
  `signalement` / `diagnostic` / `visite` attachées dans les écrans
  livreur/animateur (visites graine V1–V4 avec ids explicites côté
  serveur ; les 5 manques N04 sont des ids de catégorie, stockés tels
  quels en JSON) ; (d) unicité des IDs : graine jusqu'à KB-2026-0149,
  `nextOrderSeq` initial 150, garde-fou à la lecture, boucle
  anti-collision (un id déjà pris est décalé, jamais écrasé).
- **Tests** : serveur 23/23 (18 + 5 synchro : signalement, diagnostic,
  visite V3 idempotente, livraison mobile money, graine V1–V4) ;
  mobile 25/25 (vitest + jsdom, `apps/mobile/tests/fonctionnel.test.tsx`).
  `/api/sync` renvoie 422 pour toute erreur métier.
- **APK Android — bloqué par l'environnement, aucun APK produit** :
  JDK Temurin 17.0.21.1, SDK Android (plateforme 35, build-tools 35.0.0)
  et Gradle 8.11.1 installés et vérifiés dans la VM, mais le sandbox
  intercepte le TCP loopback de la JVM (daemon Gradle :
  `Unexpected type tag 109 found` ; un client Java vers un serveur local
  reçoit « muse: Other TCP connections is turned off for this assistant »).
  **Alternative : build via GitHub Actions**
  (`.github/workflows/android.yml` : Node 20, JDK 17, setup-android,
  `npm ci` + `npm run build` + `npx cap sync` + `./gradlew assembleDebug`,
  artefact `app-debug.apk`, déclenchement `workflow_dispatch` ou tag
  `v*`). Le projet n'est pas encore un dépôt git — créer le dépôt
  (ex. `ISSA-DX/koroboro-boutiki`) et pousser le code avant de lancer
  le workflow. `versionName "0.2.0"`, `versionCode 1`.
- **iOS** : projet synchronisé (`npx cap sync`), icônes AppIcon (15
  tailles) + splash en place, vérifiés byte à byte contre la livraison
  (AppIcon-1024 SHA-256 `2be348a3…c6c5cb2`). IPA impossible sur Linux
  (macOS/Xcode requis, commandes dans le README).
- **Correctif auth** : le build web servi sans API recevait une page HTML
  200 (ou une 500 du preview) pour `/api/auth/verifier-code` et affichait
  « Numéro ou code incorrect » ; `verifierCode` valide désormais la
  réponse et l'écran bascule sur le repli démo locale (code 1234) quand
  le serveur est injoignable ou en erreur — seul le 401 (code faux
  vérifié) affiche une erreur.
- **Retour navigateur (prototype v2) — 3 points vérifiés dans le MVP** :
  (1) panier vidé après commande : **non reproduit** — `ajouterCommande`
  vide le panier, aucun toast ni panier flottant dans le MVP (vérifié par
  2 tests + parcours navigateur : carte « Mon panier » absente,
  quantités à 0) ; (2) listes / boutons + à 360 px : **non reproduit** —
  défilement de page (pas de zone interne), aucune carte collante, boutons
  + 48 px mesurés dans la largeur, bouton + du dernier produit cliquable,
  bas de page dégagé (padding 120 px) ; défaut adjacent trouvé et
  corrigé : libellés de la navigation basse qui se touchaient à 360 px
  (12 px → 11 px) ; (3) commande en cours obsolète : **reproduit puis
  corrigé** — l'accueil prenait la première commande non terminée dans
  l'ordre du tableau (ancienne après un tirage serveur) ; il prend
  désormais la plus récente (tri par numéro décroissant), idem pour
  l'historique « Mes commandes » ; test de régression ajouté.
- **Vérification visuelle** : 12 captures à 360 px + 12 contrôles
  automatisés, tous passés (script
  `.final-build/visual/captures.mjs`, Playwright). Écrans vus :
  connexion, accueil, catalogue, panier, confirmation B09, commandes,
  accueil après commande, catalogue après commande, stock, admin
  accueil/prix. Non vérifié visuellement : icône launcher et splash sur
  le Pixel 9a d'Issa (à faire après l'APK CI).

## D17 — Décentralisé mais connecté (2026-12-05, retour test d'Issa sur la 0.2.0)

- **Ce que « décentralisé » veut dire ici** : chaque boutique et l'admin
  gardent leurs propres données en local et travaillent hors ligne
  (local-first par rôle). Personne ne dépend du serveur pour travailler :
  le boutiquier commande, suit son stock et tient son cahier sans
  réseau ; l'admin voit son tableau de bord, prépare ses allocations
  et ses tournées sans réseau. Quand le réseau revient, la file FIFO
  (docs/SYNC.md) envoie les actions une par une, sans doublon, et le
  tirage (GET /api/sync/pull) rapporte les données à jour.
- **Ce que l'admin agrège, ce qu'il ne possède pas** : l'admin voit, par
  boutique, des signaux agrégés nécessaires aux décisions
  d'approvisionnement — quantités de stock par produit (avec alertes
  jours restants), commandes (nombre + total FCFA), ventes détail
  estimées sur 14 jours (EXEMPLE) et **le total dû du crédit clients,
  en un seul chiffre par boutique**. Il ne voit JAMAIS le détail du
  cahier de crédit (noms des clients, montants par client, journal),
  ni le prix de vente au détail du boutiquier, ni sa marge de revente
  (règle D8, loi APDP). Le cahier reste la propriété du boutiquier ;
  le total dû partagé est un signal d'approvisionnement (une boutique
  dont les clients doivent beaucoup vend à crédit : elle a besoin de
  stock), pas un outil de recouvrement — le réseau ne recouvre jamais.
  **À confirmer par Issa** : le partage du total dû (un chiffre) est
  nouveau en 0.3.0 ; s'il le refuse, l'admin ne verra que
  « crédit non partagé » et les décisions se feront sur stock +
  commandes seulement.
- **D'où viennent les chiffres du tableau de bord** : une seule fonction
  de calcul partagée (`performanceBoutique`, data/admin.ts) sert
  l'accueil boutiquier et le tableau de bord admin — les deux écrans
  montrent les mêmes nombres pour la même boutique. Les ventes détail
  et les stocks des boutiques autres que B104 sont des graines EXEMPLE
  (VENTES_BOUTIQUE_14J, STOCKS_DECLARES, CREDITS_PAR_BOUTIQUE) en
  attendant des déclarations réelles ; B104 utilise ses données
  vivantes (stock suivi, commandes, cahier).
- **Allocations** : l'admin alloue des produits à une boutique depuis
  son tableau de bord ; l'allocation est enregistrée localement, mise
  en file de synchro (action `allocation`, FIFO, idempotente) et devient
  un élément de livraison prévu que le livreur voit dans sa tournée.
  Sur un second appareil, le livreur la voit après tirage
  (GET /api/sync/pull renvoie les allocations en cours, filtrées par
  rôle) ; en démonstration sur un seul appareil, il la voit via le
  stockage local partagé.
- **Limite honnête (v0.3.0)** : la décentralisation est réelle en
  local et par la file, mais tant qu'il n'y a pas de serveur hébergé,
  deux téléphones ne se parlent pas — chaque appareil reste une île
  avec ses propres données (c'est le mode démo locale de la 0.2.0, qui
  continue). Le serveur hébergé + PostgreSQL restent à décider.

## D19 — On démarre avec les boutiques qui existent déjà (2026-12-05)

- **Hypothèse de mise sur le marché (v0.3.0)** : l'entreprise travaille
  pour l'instant avec des boutiques EXISTANTES. L'application embarque
  ces boutiques (inscription + approbation admin, fiche boutique A09)
  et met leurs produits sur l'application, pour faire tourner les
  opérations de la boutique efficacement : commandes groupées,
  stock suivi, réceptions, crédit clients tenu, tournées de livraison.
- **Ce que cela exclut pour l'instant** : la création de nouvelles
  boutiques par Koroboro Boutiki (pas de boutiques « à nous » au
  pilote), et la prospection de boutiques inexistantes. Si Issa veut
  plus tard ouvrir des boutiques neuves, c'est une décision à part
  (enseigne, capital, emplacements — voir le business plan, annexe B).
- **Conséquence produit** : l'écran d'inscription / approbation des
  boutiques existantes (A08/A09) est prioritaire sur tout parcours de
  « création de boutique » ; les données graine du pilote sont des
  boutiques existantes de quartier (Kalaban Coura, Sébénikoro,
  Badalabougou — EXEMPLE).

## D20 — iOS reste en phase avec Android à chaque version (2026-12-05)

- **Règle** : le code web partagé (apps/mobile/src) est le même pour
  Android et iOS ; chaque version (dont la 0.3.0) est synchronisée sur
  les deux projets (`npx cap sync android` + `npx cap sync ios`) avant
  livraison, et les fichiers générés modifiés sont inclus dans le plan
  de téléversement. L'icône, le splash et le logo sont identiques sur
  les deux plateformes.
- **Ce qu'il manque pour un vrai IPA** : un compte Apple Developer
  (à créer par Issa), puis, sur un Mac avec Xcode (ou un runner macOS
  en CI) : identités de signature + profils de provisionnement dans
  Xcode, et un build TestFlight. Rien d'autre n'est demandé à Issa
  pour l'instant. Aucun IPA ne peut être produit sous Linux (ni dans
  cette VM, ni sur GitHub Actions Linux) — c'est une limite connue,
  pas un défaut du code.

## D18 — Version 0.3.0 : retour du test d'Issa sur la 0.2.0 (2026-12-05)

- **Déclencheur** : Issa a testé la 0.2.0 sur son Pixel 9a, connecté en
  admin, et a remonté 5 points (déconnexion introuvable, pas de tableau
  de bord par boutique, allocation depuis le tableau de bord,
  performance du boutiquier à refléter chez l'admin, décentralisation)
  + connexion par rôle (admin par e-mail, boutiquier téléphone ou
  e-mail) + deux écrans de connexion séparés + guide de première
  utilisation + exigence de design « à vendre » (F). Voir D17 (décentra-
  lisation), D19 (boutiques existantes), D20 (iOS en phase).
- **Déconnexion (1)** : bouton rouge bien visible (#b91c1c, 56 dp,
  « Se déconnecter ») dans l'en-tête de tous les rôles + bouton pleine
  largeur en bas de chaque accueil. Un appui, hors ligne aussi, retour
  à l'écran d'entrée, session effacée.
- **Tableau de bord admin A01 (2)** : une carte par boutique (les 5),
  stock par produit (quantité + pastille mot + couleur, photos),
  commandes en cours/livrées (nombre + total FCFA), ventes détail
  estimées 14 jours (EXEMPLE), crédit clients en TOTAL DÛ seulement
  (jamais de noms — D8/D17). Donut « Santé du stock du réseau » +
  barres de ventes par boutique (SVG/CSS, sans dépendance).
- **Allocation (3)** : depuis la carte boutique, quantités recommandées
  pré remplies et modifiables, livreur + jour choisis, enregistrée en
  local + mise en file `allocation` (FIFO, idempotente, contrat :
  { allocationId, boutiqueId, lignes[{produitId, quantite}], jour,
  livreur, grossiste }) ; le livreur la voit dans sa tournée
  (« Allocations prévues par l'admin », bouton « J'ai pris en charge »
  local). Le tirage serveur renvoie aussi les allocations en cours,
  filtrées par rôle.
- **Performance boutiquier (4)** : carte « Mes performances » sur
  l'accueil boutiquier (stock, commandes, ventes détail 14 j, crédit) ;
  même fonction `performanceBoutique` que le tableau de bord admin —
  les deux écrans montrent les mêmes nombres pour B104.
- **Connexion par rôle (A/D)** : écran d'entrée (Admin / Ma boutique /
  Livreur / Animateur) puis écrans séparés. Admin = e-mail uniquement
  (admin@koroboro.example, EXEMPLE) — un numéro est refusé avec le
  message « La connexion admin se fait par e-mail professionnel
  uniquement. » Boutiquier = téléphone (+223 00 00 00 01) ou e-mail
  personnel (boutiquier@koroboro.example). Livreur/animateur =
  téléphone uniquement. Mêmes règles côté serveur (400) et mobile.
  Code de test 1234 partout (dev seulement).
- **Guide (B)** : 3 écrans par rôle au premier lancement (admin :
  tableau de bord / stock par boutique / allocation ; boutiquier :
  commander / stock + réception / crédit), passable, « Revoir le
  guide » dans le menu admin et sous la carte performances.
- **Design (F)** : design system premium (même palette #14532D +
  #F59E0B, logo KB inchangé), ombres, animations d'entrée et de
  confirmation, anneaux de focus, `prefers-reduced-motion`, photos
  produits sur le tableau de bord. Contrôle visuel à 360 px : 24/24
  contrôles passent (captures `.final-build/visual/v03-01` à
  `v03-11`). Défaut trouvé et corrigé : les chiffres KPI cassaient en
  milieu de mot et élargissaient la page à 432 px — KPI en une colonne
  sous 480 px. Restes honnêtes : tableau de bord très long (5
  boutiques × 16 lignes, inhérent) ; placeholder de recherche tronqué
  à 360 px ; barre de navigation fixe visible au milieu des captures
  pleine page (artefact de capture) ; pas de skeleton (données
  locales, instantanées).
- **Correctif de synchro trouvé par les tests** : `synchroniserMaintenant`
  réécrivait un instantané périmé de la file et effaçait les actions
  ajoutées pendant une synchro en cours. Corrigé par fusion fonction-
  nelle (les actions connues prennent leur statut de synchro, celles
  ajoutées pendant sont conservées). Rien à changer côté serveur.
- **iOS (E)** : `npx cap sync android` + `npx cap sync ios` après les
  changements ; les dossiers générés sont gitignorés et régénérés par
  la CI — rien à téléverser pour eux. `MARKETING_VERSION` iOS vaut 1.0,
  pas 0.2.0 : inchangée.
- **Workflow** : le fichier local `.github/workflows/android.yml` est
  désormais byte-identique à main (JDK 21 + paquets explicites,
  SHA-256 52f17b26…) — rien à téléverser pour lui.
- **Vérification** : mobile `npm run build` 0 erreur, `npm test`
  44/44 (25 avant + 19) ; serveur `npm run build` 0 erreur,
  `npm test` 28/28 (23 avant + 5). Migration
  `20261205140000_v030_allocations_email` appliquée (deploy) sur dev.db.
- **Version** : 0.3.0, versionCode 2. Comptes de test inchangés pour
  livreur/animateur (téléphone + code 1234).

## D21 — Version 0.4.0 : inventaire boutiquier, vue temps réel admin, PostgreSQL, connexion admin repensée (2026-12-05)

- **Déclencheur** : Issa a testé la 0.3.0 (appel vocal, 2026-12-05
  ~16:04 JST) et a demandé : (1) une plateforme d'inventaire dédiée
  au gérant de boutique — tous les produits du magasin avec quantités
  restantes, ventes du jour, commandes faites, suivi temps réel
  partagé avec la page admin, vue différente, finalité différente ;
  (2) PostgreSQL pour capturer toute l'activité dans une seule base
  et prédire les prochaines commandes / livraisons ; (3) repenser
  l'UI/UX du champ e-mail admin sur l'écran de connexion.
- **« Mon inventaire » (boutiquier)** : écran de détail (pas un 6e
  onglet) — ventes du jour (journal + enregistrement en 2–3 appuis,
  décrémente le stock), stock complet (16 références, photos,
  quantités restantes en unités de vente, pastille mot + couleur,
  jours restants, quantité suggérée), comptage (compté contre attendu,
  écart en toutes lettres), ajustements (casse / périmé / réception /
  achat ailleurs, motif obligatoire pour casse et périmé). Règles D2
  réutilisées (couverture 7 jours, fenêtre 14 jours, seuils 3/1 jours,
  EXEMPLE). Une seule source de vérité : l'aide partagée
  `inventaireBoutique` (data/admin.ts) sert l'écran boutiquier et le
  tableau de bord admin — les deux montrent les mêmes chiffres pour
  la même boutique.
- **Vue temps réel admin** : section « Stock en temps réel » dans
  AccueilAdmin — stock vivant par produit et par boutique, ventes du
  jour par boutique, alertes ; préfère les données tirées du serveur
  (`GET /api/sync/pull` → `inventaire`) quand elles existent, sinon
  stock vivant local (B104) et stocks déclarés EXEMPLE (autres
  boutiques). L'admin décide les livraisons depuis cette vue (bouton
  « Allouer » inchangé). La confidentialité D8/D17 est inchangée :
  quantités et alertes seulement, jamais de prix de vente au détail,
  de marge ni de détail du cahier de crédit.
- **Synchro inventaire** : nouvelles actions FIFO idempotentes
  `daily_sale` {boutiqueId, produitId, quantite, jour},
  `stock_count` {boutiqueId, lignes[{produitId, quantiteComptee}],
  jour}, `stock_adjust` {boutiqueId, produitId, type
  CASSE|PERIME|RECEPTION|ACHAT_AILLEURS, quantite, motif?} (motif
  requis pour CASSE/PERIME → 422 sinon ; stock insuffisant → 409 ;
  boutiquier d'une autre boutique → 403). Nouveaux modèles
  `VenteJour` et `Comptage`. Convention COMPTAGE : « mise à jour » —
  le mouvement porte la quantité comptée et le stock est remplacé
  par cette quantité (reprise du mobile, mode `compte`) ; seuls les
  écarts créent un mouvement. `CASSE` ajouté à l'énumération
  `TypeMouvementStock` (la casse passait jusque-là pour du `PERIME`
  avec motif « casse »). Endpoints `GET /api/inventaire` (admin) et
  `GET /api/inventaire/:boutiqueId` (admin / boutiquier propriétaire).
  Détail : `docs/SYNC.md` §3/§4/§7.
- **PostgreSQL** : fournisseur Prisma `sqlite` → `postgresql`,
  migration `20261205160000_v040_postgres` (schéma complet, 389
  lignes, générée par `prisma migrate diff --from-empty
  --to-schema-datamodel`). Dev local : `docker-compose`
  (`server/docker-compose.yml`, Postgres 16, identifiants dev-only
  étiquetés). Piège documenté (`docs/POSTGRES.md`) : `migrate deploy`
  sur une base qui a connu les migrations SQLite exige d'abord un
  `prisma migrate resolve --applied` **par migration** (plusieurs
  `--applied` dans un seul appel n'en marquent qu'un seul). Aucune
  URL de serveur en dur nulle part (vérifié par grep). **Hébergement
  non provisionné** : la base gratuite Render expire (30 jours selon
  la doc en vigueur, à vérifier à la création) — sans passage au plan
  payant, les données sont perdues ; prévoir `pg_dump`. Étapes
  exactes dans `docs/POSTGRES.md` §3 — décision à Issa.
- **Connexion admin repensée** : cause trouvée — le CSS global ne
  stylisait que les champs `text`/`number` ; les champs `email`/`tel`/
  `password` tombaient sur le style navigateur par défaut (sans
  hauteur 56 dp ni bordures). Corrigé : sélecteur étendu + composant
  partagé `ChampSaisie` (libellé, aide, bouton d'effacement,
  validation en direct avec message lisible, états focus/erreur),
  appliqué à l'e-mail admin, à l'identifiant boutique, au téléphone
  terrain (pastille +223 conservée) et au code personnel. Contrôle
  visuel à 360 px : 12/12 (champ 56 px, coins 12 px, erreur en ligne,
  effacement, pas de débordement).
- **Vérification** : mobile `npm run build` 0 erreur, `npm test`
  62/62 (44 avant + 18) ; serveur `npm run build` 0 erreur,
  `npm test` 35/35 (28 avant + 7) contre Postgres local installé
  dans la VM (apt, PostgreSQL 16). Contrôle visuel inventaire +
  temps réel à 360 px : 12/12, parcours complet d'une vente vérifié
  dans le navigateur.
- **Version** : 0.4.0, versionCode 3. iOS `MARKETING_VERSION` reste
  1.0 (inchangée, comme en 0.3.0). Comptes de test inchangés.

## D22 — Version 0.4.1 : commandes par boutique, un seul bouton de déconnexion admin (2026-12-06)

- **Déclencheur** : Issa a testé la 0.4.0 sur son Pixel 9a, connecté en
  admin, et a remonté 2 points : (1) le nombre de commandes affiché doit
  être par boutique, pas un seul total global, pour comprendre et éviter
  toute confusion ; (2) deux boutons « Se déconnecter » sur le tableau
  de bord admin (en haut et en bas) — supprimer celui du haut, garder
  celui du bas.
- **Commandes par boutique (1)** : le KPI global « Commandes du jour »
  est supprimé du tableau de bord. Nouvelle carte « Commandes par
  boutique » : une ligne par boutique (« X en cours · Y livrée(s) »)
  calculée avec le même helper partagé `performanceBoutique`
  (data/admin.ts) que les cartes boutiques et que « Mes performances »
  du boutiquier — les trois écrans montrent les mêmes chiffres pour la
  même boutique. Le seul total qui reste est étiqueté explicitement
  « Total réseau (toutes boutiques) », sous le détail par boutique, avec
  le nombre en attente de validation. Aucune autre fonctionnalité
  ajoutée ; les cartes boutiques affichent déjà leurs propres chiffres
  et sont inchangées.
- **Déconnexion admin (2)** : le bouton d'en-tête de `App.tsx` est
  masqué uniquement quand l'admin est sur son tableau de bord
  (`role === 'admin' && ongletActif === 'accueil'`). Le gros bouton
  rouge du bas du tableau de bord (56 dp, un appui, hors ligne) est le
  seul « Se déconnecter » de cet écran. Les autres rôles et les autres
  écrans admin gardent le bouton d'en-tête, inchangés.
- **Vérification** : mobile `npm run build` 0 erreur, `npm test` 64/64
  (62 avant + 3 nouveaux − 1 retiré du test.each de l'en-tête, qui ne
  couvre plus l'admin sur le tableau de bord) ; serveur `npm run build`
  0 erreur, `npm test` 35/35 (inchangé, aucune modification serveur —
  le Postgres local de la VM avait été arrêté entre la 0.4.0 et cette
  version : réinstallé/redémarré via apt pour faire tourner la suite,
  rôle `koroboro` / base `koroboro_dev` recréés selon docs/POSTGRES.md).
- **Version** : 0.4.1, versionCode 4. iOS `MARKETING_VERSION` reste 1.0
  (inchangée). Comptes de test inchangés.

## D23 — Structure et doublons (2026-12-06, branche `design/structure-et-doublons`, PR #1)

Un sujet = un écran, un bouton par action. Fait sur cette branche :

- **Déconnexion** : voir D27 — le bouton unique « Se déconnecter » est en bas de chaque page pour tous les rôles (la version initiale de la PR mettait un seul bouton dans l'en-tête, ce qui a été changé à la demande d'Issa).
- **Accueil boutiquier** : une seule entrée stock (« Mon inventaire ») ; « Voir mon stock » retiré de la carte Alertes ; galerie photo en double retirée de « Mes performances » ; liste de prix fusionnée dans le bandeau du cycle ; carte « File d'attente » masquée quand elle est vide ; « Revoir le guide » déplacé dans « Ma boutique ». Icône distincte pour « Ma boutique » (⚑).
- **Tableau de bord admin** : « À traiter aujourd'hui » en tête ; le stock en temps réel et les cartes par boutique quittent l'accueil (15 580 px → 3 280 px à 360 px).
- **Onglet Boutiques** : une seule liste, qui fusionne le stock en temps réel et la liste des boutiques ; l'allocation et le détail stock/commandes/crédit sont dans la fiche boutique ; la carte « Diagnostic remonté du terrain » (doublon de « Ce qui lui manque ») est retirée.

Étude de structure complète (cycle hebdo, paliers de franchise, modèle de données cible) : document « Étude — Structure de l'application Koroboro Boutiki ».

## D24 — Un boutiquier ne voit que sa boutique (2026-12-06, demande d'Issa, PR #1)

Un compte boutiquier est rattaché à **une** boutique et n'ouvre que celle-ci ; l'admin voit toutes les boutiques (inventaire, stock, livraisons).

- **Mobile** : l'écran « Choisissez votre boutique » (qui listait les 5 boutiques après la connexion) est supprimé. La connexion ouvre directement la boutique du compte (`COMPTES_TEST[].boutiqueId` en démo, `boutiqueId` de la session serveur sinon). Un compte sans boutique voit un message d'erreur et n'entre pas.
- **Serveur** : un boutiquier sans boutique rattachée n'obtient pas de session (403) et est refusé sur toute l'API (hors santé et authentification) — les filtres « si boutiqueId alors… » ne peuvent plus laisser passer toutes les données. Dans `/api/sync`, les actions `commande`, `credit`, `remboursement`, `stock` et `reception` d'un boutiquier ne visent que sa boutique (403 sinon) ; le cahier de crédit reste écrit par le boutiquier seul.
- **Tests** : serveur 37/37 (2 ajoutés, qui échouent sans le correctif), mobile 67/67.

## D25 — Accueil boutiquier en parcours guidé (2026-12-06, demande d'Issa, PR #1)

L'accueil du boutiquier suit un ordre logique, une étape après l'autre :

1. **Présentation** : boutique, gérant, quartier, niveau (Membre, EXEMPLE), 3 chiffres (produits suivis, commandes en cours, jour de livraison) et la consigne de la semaine en une phrase.
2. **Étape 1 — Mon stock aujourd'hui** : 3 compteurs (En stock / À surveiller / Urgent), puis un graphique en barres **par produit** : partie pleine = stock restant, partie hachurée = quantité à commander, barre entière = objectif de 7 jours (8 produits les plus urgents, « Voir les 16 produits » pour le reste). Un produit non commandable garde son vide en gris. Le mot écrit accompagne toujours la couleur.
3. **Étape 2 — Préparer ma commande** : graphique en barres du **montant à payer par produit** (FCFA, échelle commune, quantité × prix) et le total à payer à la livraison ; « Préparer ma commande » remplit le panier et ouvre le catalogue, où le boutiquier vérifie puis envoie.
4. **Étape 3 — Suivre ma commande** : frise Envoyée → Reçue par Koroboro → En route → Livrée.

**Côté admin** : carte « Nouvelles commandes reçues » en tête du tableau de bord ; « Prendre acte » passe la commande en « Confirmée », et le boutiquier voit « Reçue par Koroboro ».

**Statut « en attente »** : une commande envoyée est désormais `en_attente` (avant : directement `confirmee`, donc l'admin ne la voyait jamais à valider). Serveur : valeur `EN_ATTENTE` ajoutée à `StatutCommande` (migrations `20261206120000` et `20261206120100`, appliquées après les `migrate resolve` de `docs/POSTGRES.md`), statut par défaut des nouvelles commandes, et `POST /api/commandes/:id/prise-en-compte` (admin, idempotent). Les actions admin du mobile restent locales comme avant (pas encore envoyées au serveur).

## D26 — L'admin ajoute des produits depuis l'interface (2026-12-06, demande d'Issa, PR #1)

Onglet admin « Produits » (ex-« Prix ») : bouton **« + Ajouter un produit »** en tête, sans toucher au code.

- **Formulaire** : nom, type (existant ou nouveau), format de livraison, format de vente, prix de vente, prix d'achat (admin seul, marge affichée), ventes estimées par semaine (pour les jours de stock et la quantité suggérée), photo (prise sur le téléphone, réduite à 256 px, ou reprise du catalogue), et **visible par** : toutes les boutiques, ou une sélection de boutiques cochées.
- **Effet** : le produit rejoint aussitôt le catalogue partagé (`lib/catalogue.ts`, sauvegardé sur l'appareil) ; le boutiquier ne voit que les produits ouverts à sa boutique (catalogue, stock, graphiques, commande), avec la pastille « Nouveau — pas encore en stock ». Les tableaux admin (performance, inventaire, alertes) ne comptent un produit que pour les boutiques qui l'ont.
- **Serveur** : colonnes `Produit.boutiques` (JSON d'ids, null = toutes) et `Produit.ventesSemaine` (migration `20261206130000`). Ajout par `POST /api/produits` ou par l'action de synchronisation `produit` (admin seul, 403 sinon, idempotente) ; le prix entre dans la liste en vigueur. `/api/produits`, `/api/prix`, `/api/sync/pull`, l'inventaire et la création de commande filtrent pour le boutiquier (commande d'un produit réservé à une autre boutique → 403).
- **Liste** : une ligne compacte par produit (photo, prix publié, marge, pastilles « Toutes les boutiques » / « Boutiques : … », « Ajouté par l'admin », « Rupture », « Brouillon modifié »), recherche et filtres par type ; prix et rupture s'ouvrent au toucher.
- **Pas encore** : modifier ou retirer un produit après coup (seuls prix et rupture se changent), changer sa liste de boutiques.
- **Tests** : serveur 40/40, mobile 73/73 (comptes de la branche PR #1 avant fusion finale).

## D27 — « Se déconnecter » en bas de chaque page (2026-12-06, demande d'Issa, PR #1)

« Se déconnecter » quitte l'en-tête et passe **en bas de chaque page**, juste au-dessus de la barre de navigation, une seule fois et pour tous les rôles. L'en-tête ne garde que le logo et le nom. Le bouton reprend le style de D22 (gros bouton rouge, 56 dp, un appui, hors ligne) et remplace le bouton du bas propre au tableau de bord admin : un seul « Se déconnecter » par écran, partout — le tableau de bord admin n'a donc ni bouton en haut, ni bouton propre en bas de sa carte, mais le bouton unique du pied de page.
## D28 — Version 0.4.2 : fusion finale de la PR #1 (2026-12-06)

Fusion locale de la PR #1 (branche `design/structure-et-doublons`, tête
gelée `e14356d`, 10 commits) dans `main` 0.4.1, avec l'autorisation
explicite d'Issa de fusionner et tester le code sur la machine.

- **Conflits résolus (4)** : `DECISIONS.md`, `App.tsx`, `Admin.tsx`,
  `fonctionnel.test.tsx`. `App.tsx` : l'en-tête ne porte plus aucun
  bouton (côté PR) ; `Admin.tsx` : la prise en compte `prendreActe`
  (côté PR) rejoint le code 0.4.1, carte « Commandes par boutique »
  conservée ; `DECISIONS.md` : D22 (0.4.1) conservée, entrées PR
  renumérotées D23–D27 (le second « D25 » de la PR, sur l'ajout de
  produits, devient D26, et la déconnexion en bas de page devient D27),
  la mention « un seul bouton dans l'en-tête » de la D23 initiale étant
  corrigée pour le comportement réel fusionné ; tests : le test
  d'en-tête prend la version PR (4 rôles, nom générique), le
  comportement fusionné étant couvert par le test v0.5.0 (un seul
  bouton, en bas, dans le pied de page).
- **Déconnexion** : un seul « Se déconnecter » par écran, en bas de
  page (pied de page de `App.tsx`, gros bouton rouge 56 dp), pour tous
  les rôles — le tableau de bord admin n'a donc ni bouton en haut, ni
  bouton propre en bas de sa carte. Vérifié : aucun écran ne montre
  deux boutons, aucun n'en montre zéro.
- **Contenu fusionné** : accès boutiquier cloisonné (D24), parcours
  guidé + graphiques par produit (D25), ajout de produits par l'admin
  (D26), statut `en_attente` + prise en compte (D25), nettoyage des
  accueils et « À traiter » (D23), déconnexion en bas (D27).
- **Migrations** : `20261206120000` (valeur `EN_ATTENTE`), `20261206120100`
  (défaut `EN_ATTENTE`), `20261206130000` (colonnes `Produit.boutiques`,
  `Produit.ventesSemaine`) — additives, existants inchangés. Sur un
  serveur hébergé, appliquer après la fusion :
  `npx prisma migrate deploy`. Aucun serveur hébergé pour l'instant ;
  la démo hors ligne (APK) n'est pas concernée.
- **Vérification** : mobile `npm run build` 0 erreur, `npm test` 79/79 ;
  serveur `npm run build` 0 erreur, `npm test` 40/40 (Postgres local ;
  rôle `koroboro` / base `koroboro_dev` recréés dans la VM, mot de passe
  `koroboro`, `DATABASE_URL` locale mise en forme canonique sans
  guillemets). Grep : « Commandes du jour » 0 occurrence,
  « Commandes par boutique » présent, « Choisissez votre boutique » 0
  occurrence.
- **Version** : 0.4.2, versionCode 5. Tag de release : `v0.4.2-android`.

## D29 — Phase 2 : modifier toute la fiche d'un produit, le retirer, le remettre (2026-12-06, demande d'Issa, PR #2)

Dans l'onglet admin « Produits », chaque produit ouvert propose maintenant, en plus des prix et de la rupture :

- **« Modifier la fiche »** : nom, type, format livré, format vendu, ventes estimées par semaine, photo et boutiques qui le voient (toutes ou une sélection). Vaut pour les produits de départ comme pour ceux ajoutés par l'admin. Refus clair si le nom est déjà pris. Les **prix** restent dans le brouillon puis la publication datée et journalisée (règle CDC n° 6), juste au-dessus dans la même carte.
- **« Retirer du catalogue »**, avec confirmation sur place (« Oui, retirer » / « Non, garder ») : le produit disparaît pour toutes les boutiques (catalogue, stock, commande) ; les commandes passées gardent leurs lignes. Une carte « Produits retirés » permet de le **remettre**.
- **Mobile** : modifications et retraits sauvegardés sur l'appareil (`koroboro-boutiki-catalogue-modifs-v1`) et envoyés par la file de synchronisation (actions `produit_modif`, `produit_retrait`).
- **Serveur** : `PATCH /api/produits/:id` et `POST /api/produits/:id/retrait` (`{ retire: false }` pour remettre), mêmes actions en synchro ; admin seul (403 sinon). Retrait = `actif = false`, rien n'est effacé ; un produit retiré n'est plus servi (`/api/produits`, `/api/prix`, `/api/sync/pull`, inventaire) ni commandable (409).
- **Limite connue** : un autre téléphone admin ne reçoit pas encore les modifications ni les retraits faits ailleurs (le tirage n'ajoute que les produits nouveaux).
- **Tests** : serveur 42/42, mobile 85/85 — vérifiés par Muse sur l'arbre fusionné avec main 0.4.3 (2026-12-06, Postgres 16 local ; mobile vitest 85/85, serveur node --test 42/42, dont les 2 tests phase 2).
- **Version** : 0.4.4, versionCode 7. Tag de release : `v0.4.4-android`.

## D30 — Espace admin : refonte design pro (2026-12-06, demande d'Issa)

Demande d'Issa : l'espace admin doit ressembler à un vrai outil de gestion,
présentable à un homme d'affaires malien — « très parfait et créatif », pas
amateur. Refonte visuelle uniquement (design, pas de fonctionnel), sur
toutes les plateformes : le code est web partagé (React + Vite + Capacitor),
la même build sert Android et iOS (`npx cap sync`) — pas de version web
iPhone, refusée par Issa (D20).

- **Numérotation** : cette entrée est D30 parce que la PR #2 (phase 2,
  modification complète + retrait des produits, branche
  `phase2/produits-modifier-retirer`, tête `9d2e82f`) prendra D29 à sa
  fusion — son entrée « D26 — Phase 2 » doit être renumérotée D29 (voir
  rapport de vérification PR #2 du 2026-12-06). Ordre décidé par Issa le
  2026-12-06 : « On attend le redesign, on rebase après » — le design
  part d'abord (sur main 0.4.2), la PR #2 est rebasée une fois sur
  l'admin redesigné, après que le design a atterri. Ne pas fusionner ni
  rebaser la PR #2 avant.
- **Ce qui change (visuel seulement)** : fond papier chaud `#f7f5f0` sur
  les écrans admin ; chaque titre d'écran devient un bandeau héro vert
  profond dégradé, liseré or, sur-titre « ESPACE ADMIN » (en CSS `::before`,
  aucun texte ajouté au DOM) et décor bogolan discret en filigrane ;
  cartes blanches à ombre douce, liseré vert, liseré or sur les cartes
  prioritaires (« À traiter aujourd'hui », « Commandes par boutique »,
  santé du stock) ; titres de section avec pastille or ; KPI en cartes à
  liseré or, libellé en petites capitales, valeur 30 px ; lignes
  « Commandes par boutique » aérées, total réseau en fond vert clair ;
  lignes de stock à vignettes 48 px ; boutons secondaires blancs à
  bordure verte. Identité conservée : vert profond `#14532d`, or `#f59e0b`,
  logo officiel inchangé.
- **Implémentation** : tout le visuel est scopé sous `.espace-admin`
  (racine de chaque écran admin) dans `apps/mobile/src/theme.css` (section
  « Espace admin — design pro ») ; `apps/mobile/src/screens/Admin.tsx` ne
  reçoit que des ajouts de noms de classe (18 remplacements, vérifiés un
  par un) ; `AdminCatalogue.tsx` n'est pas touché ; `App.tsx` (en-tête,
  pied de page, déconnexion) n'est pas touché. Les styles en ligne du
  composant `Kpi` et des blocs « Stock en temps réel » sont déplacés en
  classes CSS, valeurs identiques.
- **Garanties** : aucun texte, aucune donnée, aucune action, aucun flux
  modifié ; « Commandes par boutique » par boutique conservée, aucun
  retour du total global « Commandes du jour » ; exactement UN bouton
  « Se déconnecter » (gros bouton rouge du pied de page, tous rôles) ;
  démo hors ligne inchangée (aucune URL serveur, paiements simulés,
  WhatsApp en liens wa.me). Tests : mobile 79/79, serveur 40/40.
- **Plateformes (connexion + fonctionnement)** : la connexion admin
  (e-mail seul `admin@koroboro.example`, code 1234, session 7 jours en
  `localStorage`) et tous les flux admin (tableau de bord, « Prendre
  acte », catalogue et ajout de produit, allocations, déconnexion unique)
  sont du code web partagé, sans appel natif — la même build `dist/`
  est copiée par `cap sync` dans Android et iOS (vérifié : le CSS
  compilé contient 29 occurrences de `espace-admin` des deux côtés).
  Vérification navigateur réel à 360 px (login admin, prise en compte,
  ajout de produit, allocation, déconnexion + reconnexion) : voir le
  rapport de contrôle visuel dans `koroboro-boutiki-admin-design/
  visual-check/` (32 captures ; 2 défauts trouvés et corrigés :
  débordement Finances J+90 — `flex-wrap` des lignes admin ;
  titre héro « Fournisseurs & litiges » — padding droit 76 px ;
  revérifiés 360 px / 0 débordement dans `visual-check/recheck-fixes/`).
  iOS : pas de Mac ni de compte Apple Developer — pas de compilation
  Xcode ni de test sur appareil ; restent impossibles tant que le
  compte Apple Developer n'existe pas (D20). Police système
  (San Francisco iOS / Roboto Android), safe-area via
  `env(safe-area-inset-bottom)`, tap-highlight iOS neutralisé dans
  l'espace admin.
- **Version** : 0.4.3, versionCode 6. Tag de release : `v0.4.3-android` (décision d'Issa le 2026-12-06 : le design sort seul en 0.4.3 ; la 0.5.0 combinée PR #2 + design n'est plus d'actualité — la PR #2 sera rebasée après et prendra le numéro suivant).

## D31 — Tableau de bord admin : fiabilisation du flux produit + graphiques « Ventes & stock » (2026-12-07, demande d'Issa)

Demande d'Issa (2026-12-07) : retravailler la partie Admin, en priorité
l'ajout de produits — ciblage par boutique, toutes les informations
nécessaires, produit visible sur la plateforme du boutiquier y compris
dans les visualisations, avec son statut. Analyse préalable :
`koroboro-boutiki-admin-graphs/analyse-ajout-produit-admin.md` (8 manques
priorisés) et `ANALYSE-ET-PROPOSITION.md` (vues A + E + D). Décisions
d'Issa avant construction : stock de départ par bouton vers l'allocation
(n° 1), prix par boutique PLUS TARD (n° 2), statut « Nouveau » jusqu'à la
première réception en boutique (n° 5), ordre en deux étapes 0.5.0 puis
0.6.0 (n° 7). Les décisions n° 3 (ajout en masse), n° 4 (champs
supplémentaires) et n° 6 (variantes) restent ouvertes pour la 0.6.0.

- **Statut « Nouveau » unifié (A4, P0)** : le cas `ajouteParAdmin &&
  stock 0` est appliqué dans `pastilleStockBoutique` (`data/admin.ts`,
  comme `pastilleStock` côté boutiquier) ; un produit « Nouveau » ne
  compte plus comme une rupture dans `performanceBoutique`, dans
  `inventaireBoutique` ni dans `alertesRuptureParQuartier` (il y passe
  en « à surveiller ») ; il reste compté en alerte (ambre) — dans
  l'anneau il tombe donc en « À surveiller », pas en « En stock ».
  `pastilleStockBoutique` ne dit plus « En stock · Infinity jours »
  quand un produit n'a aucune vente estimée. `stockPourAdmin`
  (`Admin.tsx`) renvoie 0 (et non null) pour un produit ajouté par
  l'admin et visible par la boutique : la fiche boutique affiche elle
  aussi « Nouveau — pas encore en stock », et le produit figure dans
  les recommandations d'allocation de chaque boutique concernée.
- **Anneau « Santé du stock » (A5)** : le dénominateur n'est plus 16
  codé en dur mais `PRODUITS.length` filtré par `estVisible`, par
  boutique.
- **Validations alignées (A9, P1)** : prix de vente ≥ 1 000 FCFA
  partout (ajout mobile `verifierNouveauProduit`, serveur
  `creerProduit`, publication — qui l'exigeait déjà), prix d'achat
  strictement inférieur au prix de vente partout (mobile : `>=`
  refusé ; serveur : déjà strict), nom ≥ 3 lettres partout (mobile
  déjà, serveur `creerProduit` / `modifierProduit` : 2 → 3).
- **Confirmation par boutique + stock de départ (A7, C1)** : après
  l'ajout, une carte récapitulative liste les boutiques concernées
  avec l'état « Nouveau — pas encore en stock » et un bouton
  « Allouer le stock de départ » (ouvre la fiche de la première
  boutique concernée, onglet Boutiques, formulaire d'allocation
  pré-rempli avec la quantité suggérée) ; raccourci
  « + Ajouter un produit » dans « À traiter aujourd'hui » (ouvre
  l'onglet Produits, formulaire ouvert) ; filtre « Voir comme »
  (Toutes / #104 / #105 / …) dans le catalogue. Intentions de
  navigation ponctuelles dans `App.tsx` (une seule utilisation
  chacune, consommées au montage).
- **Correctif `quantiteRecommandee` (A12)** : la quantité recommandée
  utilise la consommation propre à chaque boutique
  (`joursRestantsBoutique` / `ventes14jPour`) au lieu de celle de B104 ;
  la signature devient `quantiteRecommandee(boutiqueId, produit,
  stock)` (deux appels mis à jour : fiche boutique, tournées).
  Commentaires `v0.5.0` → `0.4.2` (`AdminCatalogue.tsx`,
  `lib/catalogue.ts`, `server/src/lib/catalogue.ts`) (C11).
- **Nouvelle section « Ventes & stock »** (tableau de bord, composant
  `GraphiquesAdmin`, helpers purs `lib/graphiques-admin.ts`) : 3 vues en
  barres horizontales — A « Par boutique » (ventes 14 j, classées,
  bascule FCFA/unités, total réseau), E « Par produit » (réseau,
  classées, détail par boutique au tap), D « Stock par boutique »
  (petits multiples, top 5 urgents, barre = jours de stock restants,
  couleur = alerte, quantité à commander) — vue par défaut : D. La
  carte « Ventes détail » est remplacée par cette section ; l'anneau
  « Santé du stock » est conservé. Aucune donnée nouvelle (mêmes
  helpers et mêmes données EXEMPLE).
- **Garanties** : « Commandes par boutique » par boutique conservée ;
  un seul bouton « Se déconnecter » ; admin e-mail seul ; paiements
  simulés étiquetés ; démo hors ligne inchangée (un produit ajouté sur
  un téléphone n'atteint pas les autres sans serveur hébergé).
- **Tests** : mobile 97/97 (85 de base + 12 nouveaux), serveur 43/43
  (42 de base + 1 nouveau), build web 0 erreur.
- **Version** : 0.5.0, versionCode 8. Tag de release : `v0.5.0-android`.

## D32 — Plateforme Livreur : tournée, livraison partielle, caisse, historique, guide (2026-12-08, demande d'Issa)

**Contexte :** Issa a demandé de travailler la plateforme Livreur en parallèle
du redesign Boutiquier. Audit du parcours livreur (spec v2 §4.3, L01–L06) :
la tournée affichait tous les arrêts dépliés avec leurs formulaires complets
sur une seule page très longue, sans adresse ni téléphone par arrêt, sans
bouton « Appeler », avec les allocations de tous les livreurs et de tous les
jours ; une livraison partielle (produit manquant / abîmé) n'avait pas de
parcours — le livreur devait soit tout confirmer, soit signaler un problème
qui bloquait la livraison ; la caisse n'avait pas de remise des espèces à
l'admin ; l'historique était figé (graine EXEMPLE) et la tournée terminée
disparaissait ; le livreur n'avait pas de guide de première ouverture.

**Décision :** améliorations de développement 0.6.0, dans la copie de travail
`koroboro-boutiki-livreur-060-staging` (arbre 0.5.0 vérifié, main 3bdac08).
Aucun upload GitHub, aucune PR — la mise en ligne attend la revue d'Issa
(et la vérification du travail de Claude sur le repo).

- **Tournée : liste compacte + détail d'arrêt (L01/L02)** : un arrêt à la
  fois — la liste montre le statut, le montant et l'adresse ; le détail
  s'ouvre au tap (« Ouvrir l'arrêt » / « Voir le détail ») avec les
  produits, l'encaissement et le signalement. Barre de progression
  (« X arrêt(s) sur Y livré(s) ») et pastille « Prochain arrêt » sur le
  premier arrêt non résolu. Total de la tournée affiché en grand.
- **Adresse + téléphone + « Appeler » (L01)** : chaque boutique a une
  adresse descriptive EXEMPLE (`Boutique.adresse` — « Près du marché de… »)
  affichée sur l'arrêt, et un lien `tel:+223…` vers son téléphone EXEMPLE.
- **Allocations filtrées** : le livreur ne voit que SES allocations, pour
  la tournée du jour (même livreur, même jour) — plus celles des autres
  livreurs ni des autres jours.
- **Livraison partielle (L02/L06)** : chaque produit est vérifié
  (Livré / Manquant / Abîmé, bouton « Tout livré ») ; seuls les produits
  livrés sont encaissés (valeur livrée = Σ prix × quantité des lignes
  livrées) ; un signalement part automatiquement à l'admin pour les
  produits non livrés (motif « Produit manquant » ou « Colis abîmé »).
  Charge `livraison` : `montantEncaisse` = valeur livrée et
  `motifEcart` = « Produit manquant » par défaut (requis côté serveur
  quand le montant diffère du total) — la règle 422 existante est
  respectée, aucun changement serveur.
- **Signalement en grandes cartes (L03)** : les 8 motifs sont des boutons
  à toucher (plus de menu déroulant), avec la précision en texte.
  Photo : toujours impossible dans cette maquette (prise de photo avec
  l'appareil = phase suivante).
- **Caisse : remise des espèces (L02)** : bouton « J'ai remis les espèces
  à l'admin » avec le montant, le reste à remettre et l'historique des
  remises du jour. Action locale `remise_caisse` (sans charge serveur —
  aucun endpoint de remise côté serveur) ; la remise n'est visible que
  sur ce téléphone tant qu'il n'y a pas de serveur hébergé.
- **Historique réel (L04)** : la tournée terminée est archivée
  (`tourneesPassees` dans l'état local, persisté) et apparaît dans
  l'historique avec son détail (arrêts, montants, problèmes) ; total du
  mois en haut ; détail d'une tournée au tap.
- **Guide du livreur** : 3 écrans à la première ouverture (tournée,
  livrer/encaisser, signaler/remettre), re-voyable depuis l'onglet
  « File » (« Revoir le guide du livreur »).
- **Garanties** : « Commandes par boutique » conservée ; un seul bouton
  « Se déconnecter » ; le livreur ne voit toujours ni les prix d'achat,
  ni les marges, ni les cahiers de crédit ; paiements simulés étiquetés ;
  démo hors ligne inchangée.
- **Tests** : mobile 109/109 (97 de base + 12 nouveaux), serveur 44/44
  (43 de base + 1 nouveau : livraison partielle acceptée côté serveur),
  build web 0 erreur.
- **Version** : 0.6.0, versionCode 9. Tag de release prévu : `v0.6.0-android`
  (après revue d'Issa).

## D33 — Design v2 « Comptoir » — PARTIE A : thème + coque app, boutiquier 0.7.0 (2026-12-08, demande d'Issa)

**Contexte :** le redesign boutiquier v2 PRO (« Comptoir ») a été livré comme
prototype interactif (`koroboro-boutiki-boutiquier-design/prototype-v2.html`,
DESIGN-SYSTEM.md §12, ANALYSE-ET-PROPOSITION.md §8) : Plus Jakarta Sans,
fond Mali animé, zone sûre corrigée, bottom sheets, nouvelles classes de
composants. La PARTIE A porte le thème et la coque dans l'app ; la PARTIE B
(écrans boutiquier, autre agent, en parallèle) utilise les classes définies
ici telles quelles. Arbre de travail `koroboro-boutiki-design-v2-070-staging`
(copie 0.6.0 livreur). Aucun upload GitHub, aucune PR — la mise en ligne
attend la revue d'Issa (et la vérification du travail de Claude sur le repo).

**Décision :** implémentation 0.7.0, thème + coque seulement — aucun écran
`apps/mobile/src/screens/*.tsx` touché, aucun changement `server/`, aucun
test modifié.

- **Police** : `plus-jakarta-sans.woff2` (27 Ko, embarqué, hors ligne)
  copié dans `apps/mobile/public/fonts/`, `@font-face` dans `theme.css`
  (url `/fonts/plus-jakarta-sans.woff2`). Police scopée à
  `.espace-boutiquier` : l'admin D30, le livreur et l'animateur gardent la
  police système. Chiffres tabulaires (`tabular-nums`) sur montants et
  quantités ; fond papier `#FBF8F1` sous `.espace-boutiquier`.
- **Tokens v2** (scopés boutiquier) : `--papier #FBF8F1`, `--or #D97706`,
  `--vert-doux #F0FDF4`, 4 ombres (`--ombre`, `--ombre-md`, `--ombre-forte`,
  `--ombre-flottante`), rayons `--r-lg 26px` / `--r-sm 12px`.
- **Contrat de classes** (nouvelles, pour la PARTIE B) : `.tiroir`,
  `.tiroir-montant`, `.carte-matin`, `.carte-matin-numero`, `.jauge`,
  `.jauge-remplissage`, `.jauge-ok`, `.jauge-ambre`, `.jauge-rouge`,
  `.grille-tuiles`, `.tuile`, `.tuile-choisie`, `.compteur`, `.compteur-btn`,
  `.compteur-valeur`, `.actions-rapides`, `.action-rapide`, `.feuille`,
  `.voile`, `.feuille-poignee`, `.etat-vide`, `.toast`, `.pastille-nouveau`
  (bordure pointillée or), `.bandeau-simulation` (noir/or), `.code-cases`,
  `.code-case`, `.carte-client`, `.avatar-client`, `.panier-collant`,
  `.progression`, `.barre-progression`, `.gros-caracteres` (corps 18 px,
  titres 29 px, boutons 19 px). Toutes définies ; les formes imbriquées du
  prototype (`.tiroir .montant`, `.tuile.choisie`, `.compteur button`,
  `.code-chiffres input`…) sont stylées aussi, en alias.
- **Zone sûre (bug v2, ANALYSE §8.1)** : le prototype corrigeait le bug avec
  une barre de statut simulée de 48 px en flux normal dans son cadre
  téléphone — impossible dans la vraie app, qui n'a pas de fausse barre.
  Ici `.entete-app` prend `padding-top: calc(10px +
  env(safe-area-inset-top, 0px))` ; `index.html` a déjà
  `viewport-fit=cover`. Sur un appareil sans encoche l'inset vaut 0 et le
  10 px de respiration reste ; rien ne peut passer sous la barre de statut
  du système.
- **Fond Mali (ANALYSE §8.2)** : les 3 couches SVG data-URI du prototype
  (bogolan losanges verts, indigo vagues bleues, Dogon zigzags ocre,
  opacité ~7 %) sont reprises à l'identique, mais en `position: fixed` sur
  la fenêtre (le prototype les avait en `absolute` dans le cadre 390×824) ;
  2 médaillons (`.medaillon`, rotation 140 s / 170 s), lueur ambre/indigo,
  dérive lente 70–95 s, frise bogolan 26 s. Parallaxe au scroll (facteurs
  0,05 / 0,10 / 0,15, `requestAnimationFrame`, `transform` uniquement) et
  onde dorée au tap (`.onde`, 0,7 s, `pointerdown`) — rendus seulement quand
  `role === 'boutiquier'`. `prefers-reduced-motion` coupe tout. Les cartes
  restent blanches et opaques.
- **En-tête cliquable** : logo + nom ramènent à l'accueil du rôle
  (`setOnglet('accueil')` + `setDetail(null)`), tous rôles.
- **Déconnexion en bottom sheet** : nouveau composant `Feuille` dans
  `components/ui.tsx` (voile + feuille + poignée, « Oui, se déconnecter »
  rouge + « Annuler ») ; le bouton du pied (texte « Se déconnecter »
  inchangé) ouvre la feuille, la confirmation appelle la déconnexion
  existante. Un seul bouton « Se déconnecter » dans le pied (D27 conservé).
- **Gros caractères** : `main.tsx` applique `gros-caracteres` sur
  `document.documentElement` au démarrage si `localStorage
  'koroboro-gros-caracteres' === '1'` (réglage posé par « Ma boutique »,
  PARTIE B).
- **Écarts au contrat de classes** : `.panier-collant` et `.progression` /
  `.barre-progression` n'existent pas dans le prototype (le prototype
  montre le récapitulatif du panier en carte verte en bas de l'écran panier
  et utilise `.barre-progres` + `<i>`) — ils sont définis ici dans le même
  langage visuel (panier collant vert, piste 8 px) ; `.pastille-nouveau`
  utilise une bordure pointillée or `#D97706` (le prototype mettait
  `#92400e`) ; les médaillons/lueur/onde du prototype s'appelaient
  `.fm-medaillon` / `.fm-lueur` / `.ondes` — les noms du contrat
  (`.medaillon`, `.lueur`, `.onde`) sont utilisés, les anciens noms restent
  en alias CSS. La « respiration » du fond au changement d'écran (`.respire`,
  950 ms) est définie en CSS mais non déclenchée (PARTIE B, si besoin).
- **Garanties** : aucune classe existante renommée ; styles admin
  (`.espace-admin`), livreur, animateur inchangés ; démo hors ligne
  inchangée ; paiements simulés étiquetés.
- **Tests** : typecheck `tsc --noEmit` 0 erreur (les tests existants ne
  sont pas modifiés ; le build final est fait par le parent).
- **Version** : 0.7.0, versionCode 10. Tag de release prévu : `v0.7.0-android`
  (après revue d'Issa).

## D34 — Plateforme Admin : tableau de bord réseau façon SerQ (2026-12-08, demande d'Issa)

Demande d'Issa (message + image de référence SerQ, 2026-12-08) : retravailler
la plateforme admin en parallèle — plus de fonctionnalités et de capacités
pour gérer et visualiser facilement, et une amélioration considérable de
l'interface comme celle de l'image (dashboard SerQ : navigation latérale,
cartes KPI avec tendances, graphique de tendances, donut, filtres, tableaux
propres ; app mobile avec hero, catégories, navigation basse à bouton
central). Instruction générale d'Issa : « Ajoutez tout ce qui est logique,
normal et opérable » — ne pas bloquer sur les choix en attente ; les vraies
informations (vrais noms, produits, prix) seront collectées plus tard.

- **Tableau de bord réseau (nouveau)** : filtre par quartier (Tous /
  Kalaban Coura / Sébénikoro / Badalabougou) en puces sous le titre — tout
  le tableau de bord suit le filtre (KPI, « Commandes par boutique »,
  anneau « Santé du stock », section « Ventes & stock », alertes). Le
  filtre ne fait que découper les mêmes données EXEMPLE.
- **KPI repensés façon SerQ** : pastille icône, valeur 26 px, liseré coloré
  par ton (vert / or / rouge / bleu) ; 2 nouvelles cartes : « Ventes 14 j
  — Total réseau » (FCFA + unités) et « Crédit clients dû » (total réseau
  + nombre de clients). Les 5 KPI existants sont conservés.
- **Nouvelle section « Vue réseau »** (composant `VueReseauAdmin`,
  helpers purs `lib/tableau-bord-admin.ts`) : donut « Ventes par type de
  produit — 14 jours » (SVG, même patron que l'anneau), barre empilée
  « Commandes par statut » (7 statuts, légende avec effectifs),
  classement « Top boutiques » (ventes 14 j, rang 1/2/3 doré), bouton
  « Partager le récapitulatif réseau » (texte court à copier pour
  WhatsApp, mêmes chiffres que le tableau de bord — pas d'envoi direct,
  comme le bon de préparation).
- **Cartes de pilotage** (composant `CartesPilotageAdmin`) : tournée du
  jour (arrêts livrés/total, montants), crédit clients (total réseau, plus
  gros dû), équipe terrain (visites animateur à faire, diagnostics
  remontés) — avec boutons vers Tournées, Finances, Notifications.
- **Bouton d'action central « + »** dans la navigation basse admin
  (façon « Quick Book » SerQ, cercle or surélevé, admin seulement) : ouvre
  directement le formulaire « Ajouter un produit » (même intention que le
  raccourci du tableau de bord, 0.5.0).
- **Bouton « Voir les dossiers en attente »** dans « À traiter
  aujourd'hui » quand une boutique est en attente (B112).
- **Décision d'Issa (2026-12-08)** : les produits « Nouveau » restent
  commandables (comportement inchangé de l'app ; le prototype disait
  qu'ils ne se commandent pas — tranché par Issa en faveur de la
  commande).
- **Correction** : id de tournée en double corrigé — tournée du jour
  `T-2026-12-12` (Samedi 12 déc. 2026), tournée passée `T-2026-12-05` ;
  le test d'archive attend désormais `T-2026-12-12`.
- **Choix notés (instruction « logique, normal et opérable »)** : pas de
  filtre de période 7 j / 30 j — les données EXEMPLE ne couvrent que
  14 jours, une tendance hebdomadaire serait inventée ; pas de recherche
  dans l'onglet Boutiques (5 boutiques seulement — le filtre quartier du
  tableau de bord suffit) ; le donut par type et le classement utilisent
  les ventes 14 j existantes, aucune donnée nouvelle.
- **Garanties** : identité D30 conservée (bandeau vert + « ESPACE ADMIN »
  doré, frise bogolan, papier chaud) ; « Commandes par boutique » par
  boutique conservée ; le seul total réseau s'appelle « Total réseau » ;
  un seul bouton « Se déconnecter » ; démo hors ligne inchangée ;
  paiements simulés étiquetés ; admin, livreur, animateur et boutiquier
  hors tableau de bord inchangés (le bouton central est admin seulement).
- **Tests** : mobile 124/124 (117 + 7 nouveaux : helpers, vue réseau,
  filtre quartier, récapitulatif, bouton central), serveur 44/44, build
  web 0 erreur.
- **Version** : 0.8.0, versionCode 11. Tag de release prévu : `v0.8.0-android`
  (après revue d'Issa).

## D35 — Paiements + promotions (2026-12-08, demande d'Issa)

Demande d'Issa (2026-12-08) : intégrer les moyens de paiement sur chaque
opération qui en demande ; donner au boutiquier l'option d'enregistrer sa
carte bancaire et ses comptes Orange Money, Mobicash, Wave ; l'admin doit
avoir un accès sécurisé à ces informations enregistrées (masquées) et
recevoir les paiements de commandes sur le compte de l'entreprise ;
enregistrer toutes les transactions en détail et de façon sécurisée ;
promotions sur les produits, choisies par l'admin et visibles dans les
listes de commande. Architecture complète : `PAIEMENTS-ARCHITECTURE.md`.

- **Promotions (moteur)** : l'admin crée une promotion (produit, remise
  en % de 1 à 90 ou montant fixe ≥ 100 FCFA et inférieur au prix, période
  de validité) ; elle s'applique au catalogue, au panier et à la
  confirmation. Le serveur recalcule les prix remisés à la création de la
  commande (source de vérité) et stocke sous-total, remise et promotions
  appliquées ; le minimum de commande (20 000 FCFA, EXEMPLE) s'applique
  au total remisé. La plus grosse remise gagne en cas de chevauchement ;
  un produit n'est jamais gratuit (remise fixe < prix, prix final ≥ 1).
- **Moyens de paiement enregistrés** : le boutiquier enregistre Orange
  Money, Moov Money, Wave (numéro malien à 8 chiffres) et carte bancaire
  (Luhn, réseau Visa/Mastercard détecté, expiration MM/AA ; **jamais de
  CVV ni de code PIN demandé**). Seul l'affichage masqué est conservé
  (`+223 ••• •• 01`, carte `•••• 1234`) : le numéro complet n'entre
  jamais dans l'app, la base ni la file de synchro ; le serveur refuse
  toute donnée brute (numéro, PIN, CVV) avec 422, et le schéma ne
  possède aucune colonne pour la stocker. La tokenisation carte reste
  côté prestataire de paiement, en production seulement.
- **Vue admin « Paiements & registre »** : moyens enregistrés par
  boutique (masqués), vue de règlement (totaux reçus par moyen et par
  boutique), registre des transactions (référence, type, boutique,
  moyen, montant, statut, horodatage, journal d'audit). Références :
  `TRX-<commandeId>` (paiement de commande), `TRX-LIV-<commandeId>`
  (encaissement à la livraison), `TRX-RC-<id>` (remise d'espèces),
  `TRX-RMB-<id>` (remboursement de crédit). Le journal s'enrichit à
  chaque étape (création puis initiation du paiement) sans doublon.
- **Carte bancaire, 5ᵉ moyen** : ajoutée partout (commande, paiement,
  livraison, finances admin) derrière l'adaptateur de simulation,
  étiquetée SIMULATION comme les autres moyens.
- **Confidentialité (APDP)** : le registre ne porte jamais de nom de
  client — le cahier de crédit reste 100 % privé (boutique + montant
  seulement) ; le remboursement de crédit est tracé sans nom.
- **Promotions admin local-first (écart délibéré, à valider par Issa)** :
  contrairement à la règle stricte « admin en ligne seulement » appliquée
  aux coûts, la création d'une promotion est d'abord locale (la démo
  fonctionne sans serveur) puis poussée au serveur au mieux (best-effort
  POST/PATCH, avec une note si le serveur ne répond pas). Le serveur
  reste la source de vérité au moment de la commande.
- **Recommandation fournisseurs (recherche vérifiée, voir
  `PAIEMENTS-ARCHITECTURE.md`)** : **CinetPay en premier** (Orange +
  Moov + carte en une seule intégration), puis Wave direct (ou Kori si
  ses frais sont compétitifs), puis Orange direct, Moov direct en
  dernier (aucun portail développeur public trouvé). Aucune clé réelle
  n'est inventée : les appels réels restent derrière le fournisseur
  « simulé » étiqueté SIMULATION tant qu'Issa n'a pas fourni les comptes
  marchands et les clés.
- **Tests** : mobile 145/145 (124 + 21 nouveaux : moteur de promotions,
  masquage/Luhn, enregistrement masqué, registre, écrans admin),
  serveur 52/52 (44 + 8 nouveaux : promotions CRUD + validation,
  moyens masqués + 422, carte SIMULATION, registre, pull promotions),
  build web 0 erreur.
- **Version** : 0.9.0, versionCode 12. Tag de release prévu :
  `v0.9.0-android` (après revue d'Issa).

## D36 — Page détail produit boutiquier (0.9.0, 2026-12-08, bug signalé par Issa + graphique hebdo)

- **Bug** : dans « Mon inventaire », « Voir le détail » ne semblait rien ouvrir. Cause : le bouton mettait à jour un état local et `<DetailInventaire>` était rendu EN LIGNE à la fin de la liste des produits — sur téléphone le panneau apparaissait tout en bas, invisible sans faire défiler toute la liste. Capture d'Issa : cartes Thé Achoura, Huile Dinor 20 L, Lait Nido 2,5 kg.
- **Correction** : « Voir le détail » (carte ou bouton) ouvre une VRAIE PAGE plein écran (`detail-produit`, même patron que les vues de détail B09/B14/B16/B20–B26, bouton « ← Retour à l'inventaire ») ; le panneau en ligne est supprimé.
- **Contenu de la page** : stock actuel (quantité, jauge, jours restants, quantité suggérée, péremption, seuils) ; ventes (aujourd'hui, 14 jours, quantité restante) ; achat (dernières commandes du produit : n°, date, quantité, prix unitaire, total, grossiste, statut, paiement) ; livraison (trace : commande → livreur + statut + date, réceptions avec date) ; graphique « Ventes par semaine » (8 semaines, barres verticales CSS seules, même langage que les graphiques admin, semaine en cours en or, semaine la plus forte, tendance hausse/baisse/stable).
- **Graphique hebdo — honnêteté des données** : les données EXEMPLE ne contiennent pas de relevés hebdomadaires bruts. La répartition est une ESTIMATION déterministe calculée à partir des ventes 14 jours (`ventesHebdoPour`, data/admin.ts), étiquetée comme telle à l'écran ; les 2 dernières semaines totalisent exactement les ventes 14 jours, donc le graphique est cohérent avec les chiffres de la page. D34 rappelait qu'une tendance hebdomadaire serait inventée : ici elle est affichée comme estimation, jamais comme des relevés réels (demande explicite d'Issa).
- **Tous les produits, y compris les nouveaux (précision d'Issa)** : rien n'est codé en dur par produit — tout est calculé à partir des données du magasin pour le produit affiché. Un produit ajouté par l'admin depuis l'interface a sa page détail fonctionnelle dès sa création : état vide propre (« Aucune vente enregistrée pour le moment », graphique à 0, stock = stock de départ alloué ou 0, pastille « Nouveau ») ; les chiffres se remplissent au fur et à mesure des ventes et réceptions. Le helper retourne que des 0 quand les ventes 14 jours valent 0 (le décalage des semaines 1–6 ne crée jamais de ventes à partir de rien).
- **Montants** : la liste de l'inventaire reste en quantités seules ; la page détail montre aussi les montants de SES propres achats (commandes passées : prix unitaire, total), demandés par Issa.
- **Tests** : mobile 129/129 (124 + 5 nouveaux : helper hebdo et cohérence 14 j, navigation « Voir le détail » sans panneau en ligne, page détail P02 avec graphique, achat + livraison P01, produit admin à l'état vide), serveur inchangé, build web 0 erreur.
- **Version** : 0.9.0, versionCode 12. Tag de release prévu : `v0.9.0-android` (après revue d'Issa).

## D37 — Sécurité 0.9.0 (2026-12-08, demande d'Issa : « résous tous les problèmes de vulnérabilité »)

- **Code 1234 interdit en production** : le code de démonstration, documenté publiquement, ne fonctionne jamais quand `NODE_ENV=production` (refus 401 générique sur `/api/auth/verifier-code` et `/api/auth/login`). En production, les codes doivent être des codes à usage unique émis par SMS — le seed 1234 ne doit jamais être un code réel.
- **Hachage des codes en scrypt** : `hashCode()` produit désormais `scrypt:<sel aléatoire>:<dérivé>` (Node `crypto.scryptSync`, sel 16 o par compte). Les anciens hachés sha256 à sel fixe (bases de développement) restent acceptés et sont migrés vers scrypt à la première connexion réussie.
- **Secret de session** : `KOROBORO_SESSION_SECRET` doit faire 32 caractères au moins en production (erreur au démarrage sinon) ; en dev, le secret fixe documenté reste accepté.
- **Limitation de débit** : `/api/auth/*` — 10 tentatives / 15 min par identifiant (le code n'a que 4 chiffres) ; API — 600 appels / 15 min par adresse. En mémoire, par instance (désactivée en test) ; un déploiement multi-instances exigera un limiteur partagé (Redis).
- **En-têtes de sécurité** : `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, `Cross-Origin-Resource-Policy`, CSP `default-src 'none'` ; `X-Powered-By` désactivé ; CORS à liste blanche (origines Capacitor + dev local + `KOROBORO_CORS_ORIGINS`) ; corps JSON limité à 200 Ko ; JSON mal formé -> 400 JSON (jamais de page HTML).
- **Catalogue authentifié** : `GET /api/produits` et `GET /api/prix` exigent désormais une session (n'importe quel rôle) — ils étaient servis aux anonymes.
- **Livreur cloisonné** : `GET /api/commandes`, `GET /api/commandes/:id`, `GET /api/tournees`, `GET /api/paiements/:id` et le `pull` de synchro ne montrent au livreur que ses propres tournées (par son nom) — avant, il listait toutes les commandes et toutes les tournées du réseau.
- **Animateur sans quartier ne voit rien** : boutiques, visites, diagnostics, commandes et `pull` renvoient `[]` au lieu de tout le réseau ; `GET /api/diagnostics?boutiqueId=` ne lève plus le filtre quartier (403 hors quartier).
- **Synchro : rôles manquants ajoutés** : `livraison` = livreur ou admin ; `visite` = animateur (son quartier) ou admin ; `signalement` = livreur seul ; `diagnostic` = contrôle quartier aussi côté synchro (il n'existait que côté REST). `moyen` d'encaissement validé contre la liste fermée (avant, un cast sans contrôle terminait en 500).
- **Retour idempotent vérifié** : une commande retrouvée par `id` ou `idempotenceKey` n'est renvoyée que si elle appartient à la boutique qui commande (403 sinon) — un boutiquier ne lit plus la commande d'une autre boutique en devinant son identifiant.
- **Validation et bornes** : lignes de commande validées (produit, quantité entière 1–100 000, sans doublon, moyen fermé, total plafonné à 100 000 000 FCFA) ; bornes sur quantités, montants de crédit (10 000 000 FCFA), prix (plafond), longueurs de textes (nom 120, note/message 500, titre 120) ; produit vérifié avant un mouvement de stock (404 au lieu de 500) ; types de signalement normalisés (codes historiques `CLIENT_ABSENT`… -> libellés français).
- **Notifications** : une notification ciblée par rôle ne se montre qu'à ce rôle (avant, la boutique correspondante suffisait) ; on ne marque lue que ses propres notifications.
- **Démo locale verrouillée** : quand une URL d'API est configurée (`VITE_API_URL` au build), le repli démo hors ligne (code 1234) est interdit et le code n'est plus affiché à l'écran — sinon n'importe qui ouvrirait n'importe quel rôle hors ligne avec le code public, serveur hébergé ou pas. Sans serveur configuré (APK de démonstration actuelle), le comportement est inchangé.
- **Android** : `android:allowBackup="false"` (le token de session ne part plus en sauvegarde système) et `android:usesCleartextTraffic="false"` explicite (targetSdk 35 l'interdisait déjà par défaut).
- **WebView** : méta CSP dans `index.html` (`default-src 'self'`, `frame-src 'none'`, `object-src 'none'`, `connect-src` ouvert en http/https car l'URL du serveur n'est connue qu'au build).
- **Token en clair dans le localStorage** : limite connue, documentée dans le code (`lib/store.ts`) — la WebView Capacitor est cloisonnée à l'app et la sauvegarde est désactivée, mais ce n'est pas un coffre chiffré. Durcissement prévu : `@capacitor/secure-storage` (Keystore/Keychain), avant le premier déploiement avec des données réelles.
- **Dépendances** : `npm audit` bloqué dans la VM (endpoint refusé par la politique du registre) ; vérifié par `npm outdated` : tout est à la version « Wanted » (Express 4.22.3, Vite 6.4.6, React 19.3.1, Prisma 6.19.3). Montées majeures notées, non faites ici (Express 5, Prisma 7, Capacitor 9, Vite 8 — migrations à planifier séparément).
- **Tests** : mobile 128/128 (124 + 4 nouveaux : garde démo, wa.me, CSP, manifeste), serveur 57/57 (44 + 13 nouveaux : `tests/securite.test.ts`), build web 0 erreur. Détail : `VERIFICATION-090-SECURITE.md`.
- **Version** : 0.9.0, versionCode 12. Tag de release prévu : `v0.9.0-android` (après revue d'Issa et fusion des trois chantiers 0.9.0 : paiements, détail produit, sécurité).
- **Reste à faire côté Issa** : secret `KOROBORO_SESSION_SECRET` (32 caractères au moins) et `KOROBORO_CORS_ORIGINS` à définir sur le serveur hébergé ; keystore de release pour signer l'APK autrement qu'en debug ; `@capacitor/secure-storage` avant les données réelles ; comptes marchands et clés opérateurs pour les paiements réels (chantier séparé).

## D38 — Préparation iOS 0.9.0 (2026-12-08, demande d'Issa : « travailler aussi pour la version iOS »)

- **Constat** : le projet natif iOS existait (`apps/mobile/ios/`, Capacitor 7.4.0)
  mais n'avait jamais été aligné sur les versions Android : `MARKETING_VERSION`
  1.0 et `CURRENT_PROJECT_VERSION` 1 depuis le début, aucun schéma Xcode
  partagé (`xcodebuild -scheme App` impossible), icônes en RGBA (Apple
  refuse une icône App Store 1024 avec canal alpha), région `en`.
- **Corrections** : versions iOS 0.9.0 / build 12 (Debug + Release) ;
  11 PNG AppIcon aplatis en RGB, pixels strictement identiques (alpha 255
  partout, vérifié) — badge KB officiel complet, rien de coupé, identique
  à `resources/icon.png` ; schéma `App.xcscheme` créé (cible App,
  `504EC3031FED79650016851F`) ; région `fr` dans `Info.plist` ;
  `package.json` mobile 0.8.0 → 0.9.0.
- **Vérifié** : bundle id `com.koroboro.boutiki` ; cible iOS 14.0 (minimum
  Capacitor 7) ; iPhone + iPad ; `capacitor.config.ts` cohérent (webDir
  dist, fond `#14532d`) ; Splash.imageset + LaunchScreen présents ;
  **aucune permission** demandée dans Info.plist (ni caméra, ni micro, ni
  localisation, ni contacts — l'appareil photo viendra avec une phase
  ultérieure, il faudra alors ajouter `NSCameraUsageDescription`) ;
  `npx cap sync ios` testé sous Linux (assets copiés, config régénérée,
  `pod install` et nettoyage Xcode ignorés faute de CocoaPods/Xcode) ;
  `npm run build` 0 erreur (avertissement chunk > 500 Ko pré-existant).
- **Workflow CI iOS** : `.github/workflows/ios.yml` (runner macOS, build
  simulateur non signé, `CODE_SIGNING_ALLOWED=NO`, aucun secret) —
  déclenchement manuel ou tag `v*`. Il détecte les erreurs de compilation
  iOS ; il ne produit PAS d'IPA. Non déclenché (pas de push GitHub).
- **Limite honnête** : pas de Mac/Xcode sur la machine Linux — le build
  iOS réel n'a pas pu être vérifié localement ; la CI macOS le vérifiera
  au premier déclenchement. Aucun IPA, aucun test TestFlight possible
  avant le compte Apple Developer d'Issa (99 $/an). Checklist exacte
  dans `IOS-README.md`.
- **Périmètre** : aucune modification Android, aucune fonctionnalité
  (paiements, détail, sécurité : autres chantiers 0.9.0, fusionnés
  séparément). Le code web étant partagé, les fonctionnalités 0.9.0
  s'appliquent à iOS automatiquement une fois fusionnées.
- **Tests** : mobile 124/124 (base 0.8.0), build web 0 erreur.
- **Version** : 0.9.0, build iOS 12. Tag de release iOS prévu :
  `v0.9.0-ios` (après revue d'Issa, déclenche le workflow simulateur).

## D39 — Circuit livreur 0.9.0 : commande → livraison compatible entre Boutiquier, Admin et Livreur (2026-12-08, demande d'Issa)

- **Contexte** : Issa veut que la plateforme Livreur reçoive les commandes du boutiquier et les livre, à travers la plateforme Admin — un flux complet et opérable « comme un vrai business », avec carte GPS du Mali, messagerie entre les trois rôles, et une interface livreur claire (modèle Uber Eats pour le flux et la lisibilité seulement ; l'environnement, c'est le Mali).
- **Audit (12 manques, voir `VERIFICATION-090-LIVREUR.md` §1)** : pas de modèle de statut partagé ; validation admin locale seulement ; pas d'assignation au livreur (nom en texte libre, tournées locales) ; livreur sans acceptation/refus ni retrait ; livraison partielle invisible (statut « livrée ») ; pas d'échec de livraison ni replanification ; réception boutiquier écrasée par le tirage ; caisse non rapprochée ; pas de carte GPS ; pas de messagerie ; pas de pilotage des livraisons ; pas de règles d'assignation.
- **Modèle de statut PARTAGÉ** (`lib/circuit.ts`, `data/seed.ts`, serveur `StatutCommande`) : envoyée → validée par l'admin → préparée → assignée au livreur → acceptée → en livraison → livrée / livrée (partielle) / échec de livraison → confirmée (réception boutiquier). Mêmes libellés partout (`libelleStatut`, `tonStatut`) : boutiquier, admin et livreur lisent le même mot ; frise boutiquier en 5 étapes (Envoyée → Reçue par Koroboro → Assignée au livreur → En route → Livrée).
- **Circuit complet** : validation admin (en_attente → confirmee, action `commande_validee` en file, au lieu de « En route » en local) ; préparation (confirmee → preparee) ; assignation admin avec règles (livreur disponible, quartier couvert, charge < 8 arrêts — `livreursEligibles`, raison affichée quand inéligible) ; file de réception livreur (accepter / refuser avec motif, retour à l'admin) ; retrait au stock central (acceptee → en_route, jambe 1) ; livraison totale/partielle (partielle → `livree_partielle`, jamais « livrée » trompeuse) ; échec structuré (5 motifs : Client absent / Adresse introuvable / Refus de réception / Boutique fermée / Autre) + replanification admin (echec → confirmee) ; confirmation boutiquier (réception) ; règlement des espèces (remise de caisse + rapprochement attendu/encaissé/remis/à rapprocher dans le pilotage admin).
- **Offline** : chaque transition met en file une action avec charge (FIFO idempotente, `idempotenceKey`) — une livraison faite hors ligne remonte dès le retour du réseau, sans doublon. Deux protections au tirage : la réception locale survit (`receptionnee` ne redevient pas « livrée ») et une commande avec une action du circuit en file garde son statut local tant que l'action n'est pas partie. Messages idempotents par `messageId`, fusion sans doublon (par id, puis par commande + auteur + texte).
- **Carte GPS du Mali** : Leaflet + tuiles OpenStreetMap (libre, sans clé API), centrée sur Bamako (12.6392, -8.0029) ; arrêts numérotés de la tournée, position du livreur (EXEMPLE), itinéraire tracé à vol d'oiseau (EXEMPLE) + heure estimée d'arrivée (25 km/h en ville, min 5 min) ; adresse cliquable → itinéraire dans l'app + bouton « Ouvrir la navigation » (lien Google Maps standard, sans clé). Hors ligne : repli propre — liste des arrêts avec quartier + repère + téléphone + « Appeler ».
- **Messagerie** : fil par livraison (livreur ↔ admin ↔ boutiquier de la commande), horodatée, 500 caractères max, dans la file offline ; visible par les trois rôles concernés (pull filtré par rôle côté serveur, `MessageLivraison`).
- **Design livreur (Uber Eats, flux et clarté seulement)** : une commande = une grande carte (boutique, quartier + repère + téléphone, résumé des articles, montant à encaisser, statut, une seule action principale à la fois) ; deux jambes visibles (retrait stock central → livraison boutique) ; gains du jour sur la tournée. Adresses maliennes : quartier + repère + téléphone, bouton « Appeler » à portée ; tout en français, FCFA, Orange Money / Moov / Wave / espèces ; aucune adresse, devise ou repère japonais/australien dans le circuit (voir `VERIFICATION-090-LIVREUR.md` § « Contexte Mali »).
- **Ce qui change pour les écrans existants** : validation admin ne met plus « En route » directement ; la validation en masse admin n'exige plus d'être en ligne (mise en file) ; le statut « livrée » d'une livraison partielle devient « livrée (partielle) » ; libellés de statut unifiés via `lib/circuit.ts` (`statutCommandeLabel`, `statutLabel`).
- **Ce qui ne change pas** : un seul bouton « Se déconnecter » rouge en pied de chaque écran ; numéros de commande par boutique ; jamais « Commandes du jour » ; règle d'or espèces/mobile money ; paiements simulés étiquetés (les comptes marchands réels attendent le chantier paiements) ; données EXEMPLE étiquetées, rien de réel inventé.
- **Tests** : voir `VERIFICATION-090-LIVREUR.md` § « Tests » (circuit complet nominal + partiel + échec + hors ligne, carte, messagerie, flux accepter → itinéraire → récupéré → livré).
- **Version** : 0.9.0, versionCode 12.

## D43 — Bouton « Ajouter le produit » introuvable (2026-12-08, retour de test d'Issa sur la 0.9.0)

- **Contexte** : Issa envoie une capture du formulaire d'ajout de produit (admin) : il ne voit pas le bouton pour ajouter le produit. Diagnostic vérifié : le bouton EXISTAIT mais (1) il s'appelait « Ajouter au catalogue » et non « Ajouter un produit », (2) il était tout en bas d'un long formulaire, sous les miniatures de photos — sur la capture les photos sont coupées en bas d'écran, Issa n'a pas défilé jusque-là, (3) le gros bouton « + » orange flottant recouvre la zone du bas, (4) le prix de vente est vide sur sa capture, donc un tap aurait affiché une erreur de validation au lieu d'ajouter.
- **Libellé** : le bouton s'appelle désormais « Ajouter le produit » — le libellé qu'Issa cherche. L'ancien libellé « Ajouter au catalogue » a disparu (tests mis à jour).
- **Barre d'action collante** (`screens/AdminCatalogue.tsx`, `.barre-action-ajout` dans `theme.css`, même patron que `.panier-collant`) : le bouton reste visible sans défiler — `position: sticky; bottom: calc(96px + env(safe-area-inset-bottom, 0px))`, au-dessus de la navigation basse (64 px + zone sûre) et du bouton « + » central admin qui dépasse de 22 px (haut à 86 px + zone sûre), avec 10 px de marge. Fond plein blanc pour couvrir les champs qui défilent dessous, bord supérieur + ombre, marges négatives pour joindre les bords de la carte. Le « + » n'est pas masqué : la marge suffit, et il reste utile pour rouvrir le formulaire depuis un autre onglet.
- **Validation claire** : nouveau `champRefusNouveauProduit` (`lib/catalogue.ts`, même ordre que `verifierNouveauProduit`) — le tap sur « Ajouter le produit » avec un champ obligatoire manquant affiche le message précis juste au-dessus du bouton (dans la barre collante, `role="alert"`) et met le champ en cause en évidence : classe `.champ-erreur` sur le libellé (bordure rouge + ombre rouge sur l'entrée ou la liste, libellé rouge, `aria-invalid`), y compris la liste « Type de produit », « Livré en » et le groupe « Visible par » (fieldset). L'erreur s'efface dès qu'on retouche un champ. Jamais un silence, jamais un bouton invisible.
- **Flux inchangé** : après l'ajout, la carte récapitulative avec « Allouer le stock de départ » et l'état « Nouveau — pas encore en stock » par boutique (décision d'Issa n° 1 : bouton, pas de champ de stock dans le formulaire) reste la même.
- **Tests** : mobile 182/182 (178 de base + 4 nouveaux D43 : champ en cause, bouton dans la barre collante + ancien libellé absent, formulaire incomplet → message précis + champ rouge → ajout complet avec confirmation, « Visible par » mis en évidence), serveur 73/73, build web 0 erreur.
- **Version** : 0.9.1, versionCode 13, build iOS 13.

## D4 — Périmètre du MVP (CDC §3)

**Dans le MVP :** catalogue 16 références avec prix FCFA datés, commande groupée
par boutique/quartier/fenêtre fixe, paiement espèces et mobile money à la
livraison, suivi de livraison (confirmée → préparée → en route → livrée),
historique des commandes, cahier de crédit digital, gestion des boutiques et des
tournées par l'admin, liste de prix hebdomadaire datée, stock de base boutiquier
(B20/B22/B26 partiels, sans recommandations automatiques).

**Exclus du MVP (Marches 2/3) :** recommandations automatiques de commande (B25),
crédit stock digital (BNPL, Phase 3), uniformisation de l'enseigne (Phase 2),
hub/flotte propre (Phase 3), produits frais, application grand public (B2C).

## D5 — Données EXEMPLE, aucune donnée réelle inventée (2026-12-05)

Toutes les données du socle sont étiquetées **EXEMPLE** : 16 prix fictifs datés
(liste valable du 05 au 12 déc. 2026), 3 boutiques fictives (noms « Boutique
Exemple #104/#109/#112 », quartiers réels du pilote cités dans le prototype
d'Issa : Kalaban Coura, Sébénikoro, Badalabougou), 1 commande graine
KB-2026-0147, 1 tournée, 2 crédits clients fictifs, 2 visites. Aucun vrai nom,
numéro de téléphone, adresse ou prix réel n'est inventé. Les numéros affichés
sont « 00 00 00 00 (exemple) ».

## D6 — Principes directeurs repris du CDC (§2)

1. Hors ligne d'abord, données minimales.
2. Français simple, gros boutons (56 dp), photos des produits.
3. Prix en FCFA, toujours datés — jamais un prix sans sa liste de référence.
4. Pas de carte bancaire : espèces et mobile money (Orange Money, Moov Money, Wave) à la livraison uniquement.
5. WhatsApp en appui au démarrage (relance crédit préparée par le boutiquier depuis son propre compte).
6. Aucun texte en songhaï inventé — français uniquement tant qu'Issa n'a pas fourni les libellés mot pour mot.
7. Le crédit de voisinage est un actif : digitalisé, jamais supprimé ni contourné.
8. Aucune donnée de client final sans consentement (loi malienne n° 2013-015, APDP).
9. Le réseau ne recouvre jamais directement auprès des familles.

## D7 — Règles de confidentialité par rôle (CDC §7.4)

| Rôle | Voit | Ne voit jamais |
|---|---|---|
| Boutiquier | Son catalogue de quartier, ses commandes, son cahier de crédit, sa boutique | Les autres boutiques, les prix d'achat, les marges |
| Livreur | Sa tournée du jour, les montants à encaisser | Prix d'achat, marges, cahiers de crédit, autres tournées |
| Animateur | Les boutiques de son quartier, visites et diagnostics | Les marges du réseau, les autres quartiers |
| Admin | L'ensemble du réseau du pilote | — |

Le serveur applique ces règles : les prix d'achat (`buyPrice`) et les marges ne
sont servis qu'au rôle admin.

## D8 — Décisions implicites du prototype d'Issa, à confirmer explicitement

Reprises de la relecture du 2026-12-05 (questions Q1–Q9) :

- **Q1** — Orange Money en premier opérateur mobile money, puis Moov Money et Wave (les 4 moyens sont prévus au MVP, paiement à la livraison).
- **Q2** — Le livreur a un compte applicatif simple (tournée du jour, encaissements, signalements).
- **Q3** — L'animateur a un parcours séparé (rôle propre), et non une vue limitée de l'app admin — **contredit le défaut du CDC §4d, à confirmer par Issa**.
- **Q4** — Stock de base au MVP, recommandations automatiques en Marche 3.
- **Q6** — Seuils d'alerte en **jours de stock** (3 jours ambre / 1 jour rouge), pas en quantités fixes.
- **Q8/Q9** — L'admin ne voit jamais les prix de vente au détail du boutiquier ni son cahier de crédit ; les sorties de stock sont en quantités seulement, pas une caisse.

## D9 — Base technique (CDC §8)

- Mobile : Vite + React + TypeScript, Capacitor (Android + iOS), appId `com.koroboro.boutiki`, nom « Koroboro Boutiki ».
- Serveur : Express + Prisma, SQLite en développement (PostgreSQL prévu en production, à décider — voir CDC §7.5, hébergement à préciser).
- Persistance locale : localStorage + file d'actions hors ligne avec statut ; date de dernière synchronisation affichée.
- Design : design v2 — vert profond `#14532D`, ambre `#F59E0B`, boutons 56 dp, typographie système (Roboto Android / San Francisco iOS), statuts toujours exprimés par un mot écrit + une couleur, jamais la couleur seule.

## D10 — Logo officiel reçu d'Issa et intégré (2026-12-05)

Logo officiel fourni par Issa : `~/workspace/user/files/1000378308_8_u1wj.jpg`
(1024×1024 JPEG, SHA-256 `b9d1c88f…9d04b`) — carré arrondi, vert profond +
motif bogolan doré, monogramme « KB » avec une flèche traversant le B,
« KOROBORO BOUTIKI / APPROVISIONNEMENT & GESTION ». Copie conforme conservée :
`apps/mobile/resources/logo-officiel.jpg` et `branding/koroboro-logo-officiel.jpg`
(voir `branding/README.md` : mesures, couleurs, règles d'usage — **ne pas
modifier l'original**).

Déclinaisons préparées par l'agent logo (`~/workspace/koroboro-logo-delivery/`,
`INTEGRATION.md`) et intégrées dans le socle :

- **Icône adaptative Android** : symbole KB seul, **cadrage 58 dp sur une
  couche de 108 dp** (232 px sur 432 px), coins extérieurs transparents, fond
  couleur unie `#14532D` (`@color/koroboro_vert`). Cadrage vérifié en masque
  circulaire Ø72 dp (Pixel) : KB, flèche et losanges entiers et lisibles.
  Les avant-plans provisoires du socle (symbole trop grand, coupé en cercle)
  ont été remplacés. Fichiers : `android/app/src/main/res/mipmap-*/`,
  `mipmap-anydpi-v26/ic_launcher*.xml`, `values/colors.xml`.
- **Icônes legacy Android** (48–192 px) + `resources/store-icon-512.png`
  (Play Store).
- **iOS** : jeu `AppIcon.appiconset` complet (11 tailles, fond vert plein).
- **Splash** : `resources/splash.png` (2732×2732, source `@capacitor/assets`),
  `resources/android-splash-portrait/landscape.png`,
  `resources/ios-splash-portrait/landscape.png`, `public/splash.png` (web).
  Plugin `@capacitor/splash-screen` installé, config dans `capacitor.config.ts`
  (`backgroundColor: #14532d`, pas de spinner).
- **Dans l'application** : logo complet transparent
  (`public/logo-koroboro-boutiki.png`, fonds clairs uniquement) sur l'écran de
  choix du rôle ; symbole seul transparent (`public/images/logo-symbole.png`)
  dans l'en-tête ; favicon `public/favicon.png`.
- **Ressources régénérées** avec `npx @capacitor/assets generate` à partir de
  `resources/` (123 icônes Android, 10 iOS, 7 PWA), puis écrasées par les
  fichiers exacts de la livraison pour l'adaptative et l'AppIcon iOS.

Vérification restante sur téléphone (phase finale) : installer l'APK sur le
Pixel 9a, regarder l'icône en masque circulaire, ouvrir l'app (splash vert,
symbole centré, rien de coupé en portrait comme en paysage).

## D11 — Build Android / iOS (2026-12-05)

- Aucun Java / SDK Android installé sur cette machine : le projet Android est
  préparé (`android/` ajouté par Capacitor) mais l'APK ne peut pas être compilé
  ici. Le build APK sera traité en phase finale, sur une machine avec Android
  Studio ou via une CI (GitHub Actions).
- Le projet iOS est préparé (`ios/` ajouté par Capacitor) mais ne peut pas
  compiler sur Linux : build à faire sur macOS avec Xcode.

## D12 — Écrans métier livreur et animateur, phase 2 (2026-12-05)

- **Règle d'or encaissement (implémentée)** : reprise du prototype corrigé
  (action `driver-deliver`) — une commande payée par Orange Money / Moov
  Money / Wave est déjà payée : le livreur n'encaisse rien, la livraison
  n'apparaît jamais « À encaisser » et son montant ne finit jamais en
  espèces dans la caisse. Seules les espèces à la livraison sont à
  encaisser, avec le montant réellement encaissé saisi et l'écart (attendu
  − encaissé) enregistré avec un motif simple (Remise accordée / Produit
  manquant / Autre), signalé à l'admin (A11). La commande confirme aussi
  la réception par produit (L02/L06) et un code de réception (4 chiffres)
  ou le nom de la personne qui a reçu.
- **5 manques du diagnostic (N04/B02)** : appliqués tels que demandés pour
  cette phase — stock, prix, crédit, local, autre (+ remarque courte par
  manque, actions convenues, compte rendu). **Écart avec le prototype
  corrigé**, qui listait stock / équipement / présentation / formation /
  trésorerie : à confirmer par Issa (la liste du prototype reste
  documentée dans `seed.ts` en commentaire du type).
- **Photo de signalement (L03)** : impossible dans cette maquette — le
  formulaire le dit explicitement et demande une description en texte ; la
  prise de photo avec l'appareil sera ajoutée en phase suivante.
- **Contrat local admin** (phase 1, file simulée) : `store.ts` persiste
  `livraisons` (L02, avec `montantEncaisse: null` pour le mobile money),
  `signalements` (L03) et `diagnostics` (N04) ; chaque enregistrement est
  aussi tracé dans la file hors ligne (`enregistrerAction`) pour la
  synchronisation. L'admin les lira en A07/A13 (signalements), A09
  (diagnostics) et A11 (écarts d'encaissement).
- **Synchronisation réelle (file avec charge utile)** : le répartiteur
  serveur (`server/src/lib/sync.ts`) accepte déjà les types `livraison`,
  `signalement`, `diagnostic` et `visite` sur POST /api/sync, et les
  endpoints /api/diagnostics, /api/signalements, /api/visites existent.
  Les actions de terrain sont malgré tout enregistrées SANS charge utile
  pour l'instant : les identifiants démo ajoutés côté mobile (B105/B106,
  KB-2026-0148/0149, V1–V4) n'existent pas dans la graine serveur (seuls
  B104 et KB-2026-0147 y sont), et le handler `livraison` calcule le
  montant encaissé depuis le total de la commande — il ignore le montant
  réellement encaissé et l'écart. Brancher les charges demande
  l'alignement des graines serveur + le support de l'écart côté serveur
  (rapprochement A11).
  **Mise à jour phase 2 (synchro)** : les deux blocages sont levés côté
  serveur — graines alignées (B105/B106, KB-2026-0146/0148/0149, V3/V4)
  et écart supporté (`montantEncaisse` + `motifEcart`, écart sans motif
  → 422) ; voir D15. Le branchement des charges côté mobile reste à
  faire par les écrans livreur/animateur.
- **Numérotation des commandes** : la graine mobile va désormais jusqu'à
  KB-2026-0149. Si `nextOrderSeq` est réintroduit dans `store.ts`, il doit
  démarrer à 150 (et non 148) pour éviter qu'une nouvelle commande du
  boutiquier écrase KB-2026-0148.
- **Travail en parallèle** : pendant cette phase, `store.ts` et `App.tsx`
  ont été réécrits en entier par l'agent boutiquier (écrasant les ajouts
  livreur/animateur) ; les ajouts ont été réappliqués par-dessus sans
  toucher aux champs boutiquier. Les agents suivants doivent modifier ces
  deux fichiers partagés par petites touches additives, jamais par
  réécriture complète.

## D13 — Écrans métier admin, phase 2 (2026-12-05)

- Écrans admin construits : A01, A02/A03 (+ validation en masse et bon de
  préparation A07), A04/A05 (brouillon / publication / journal / aperçu),
  A06/A07 (création de tournées), A09 (fiche boutique), A11 (finances,
  rapprochement, 5 critères J+90), A12 (fournisseurs & litiges), A13
  (notifications). Navigation : barre basse 5 destinations + onglet « Menu »
  (spec v2 : max 5 destinations + tiroir/menu).
- **Admin en ligne uniquement** : les actions admin supposent l'admin en
  ligne ; hors ligne elles sont bloquées, jamais mises en file (les
  brouillons de prix restent modifiables localement).
- **Données admin séparées** : les commandes graine admin
  (`src/data/admin.ts`, KB-2026-0201/0202/0203) ne sont jamais écrites dans
  le magasin général — le boutiquier ne voit que ses propres commandes.
  Les décisions admin (statuts, tournées, prix publiés, litiges, coûts)
  sont persistées dans `koroboro-boutiki-admin-v1` (localStorage).
- **Point de branchement prix** : `prixPublie(produitId, admin)` dans
  `src/lib/adminStore.ts` donne le prix publié (seul visible par le
  boutiquier). Le catalogue boutiquier lit encore les prix graine de
  `seed.ts` : le basculer sur `prixPublie()` est un suivi à faire côté
  boutiquier, en une ligne, sans changer les écrans admin.
- **Vérification** : `tsc` — 0 erreur sur les fichiers admin
  (`Admin.tsx`, `admin.ts`, `adminStore.ts`, `App.tsx`, `seed.ts`) ;
  `vite build` — bundle OK. Le `npm run build` complet (tsc -b) échoue
  encore à cause d'erreurs dans les écrans boutiquier/livreur/animateur en
  cours de construction par les autres agents — hors périmètre admin.

## D14 — Écrans métier boutiquier, phase 2 (2026-12-05)

- Écrans boutiquier construits : B01/T01 (téléphone +223 + code 1234 en dev,
  puis choix de la boutique), B04/B07 (catalogue : recherche sans accents,
  saisie directe, « Tout commander (le nécessaire) », minimum 20 000 FCFA
  avec montant manquant, paiement au panier), B09 (confirmation, variante
  hors ligne « En attente d'internet »), B20–B24 (stock de base, sans B25 —
  Marche 3, exclue du MVP), B26 (réception détaillée : seul le conforme
  entre en stock), B11/B12 (historique + « Recommander », compteur de
  réachats signal J+90, seuil 3 EXEMPLE), B13/B14 (cahier : plafond
  350 000 FCFA EXEMPLE, « Soldé » en 2 temps avec journal, relance WhatsApp
  par lien wa.me préparé), B16 (notifications simples).
- **Nouveaux défauts EXEMPLE (à confirmer par Issa)** : plafond du carnet
  de crédit 350 000 FCFA, seuil de réachats J+90 = 3, code dev 1234.
- **Règle de paiement** : seuls les espèces sont « à encaisser » ; une
  commande Orange Money / Moov Money / Wave ne s'affiche jamais ainsi.
- **Stock vivant** : `store.ts` porte désormais le stock par produit, le
  panier, les mouvements, les écarts de réception, le journal de crédit, les
  notifications et le compteur de réachats — fusionné avec le magasin de
  synchronisation réelle (session, file FIFO, `POST /api/sync`) sans le
  casser ; les champs livreur (`livraisons`, `signalements`,
  `tourneeDemarree`, `tourneeTermineeLe`) et animateur (`visitesFaites`,
  `visitesReportees`, `diagnostics`, `visitesAjoutees`) ont été ajoutés au
  même `EtatLocal` pour que tout le projet compile ensemble.
- **Suivi** : basculer le catalogue boutiquier sur `prixPublie()` de
  `adminStore.ts` pour que les prix publiés par l'admin soient ceux que voit
  le boutiquier (D13) — comportement identique tant que rien n'est publié.
- **Vérification** : `npm run build` (tsc -b + vite build) — 0 erreur ;
  aperçu du bundle servi en local (HTTP 200).

## D15 — Synchronisation, auth, paiements et WhatsApp, phase 2 (2026-12-05)

- **Synchronisation réelle** : file mobile FIFO, une action à la fois sur
  `POST /api/sync`, idempotence par `idempotenceKey` (table `ActionSync`,
  résultat stocké, second envoi sans ré-exécution) ; pull par
  `GET /api/sync/pull` (prix publiés, commandes du rôle, tournées) et
  `GET /api/sync/etat`. Protocole : `docs/SYNC.md`. Les méthodes du
  store (`ajouterCommande`, `enregistrerMouvement`,
  `appliquerReception`) envoient leur charge utile ; les actions de
  terrain livreur/animateur restent sans charge pour l'instant (D12).
- **Auth téléphone + code** : `POST /api/auth/demander-code` puis
  `POST /api/auth/verifier-code` → token Bearer HMAC, 7 jours, par
  rôle. Code `1234` en développement seulement, jamais en production.
  Le sélecteur libre de rôle reste en mode démo étiqueté. L'écran
  `Connexion.tsx` vérifie le code sur le serveur quand on est en
  ligne, avec repli démo locale hors ligne. En-têtes `X-Koroboro-*`
  refusés en production. Détail : `docs/AUTH.md`.
- **Paiements** : interface unique + adaptateurs (`server/src/lib/
  payments.ts`), Orange Money d'abord (défaut Q1). **Simulation
  clairement étiquetée** (statut `SIMULATION_PAYE`, bandeau à
  l'écran) tant que l'intégration réelle n'est pas branchée ; aucune
  clé, aucune URL réelle inventée. Règle de cohérence appliquée côté
  serveur : commande payée (vraiment ou en simulation) → montant à
  encaisser 0 chez le livreur. Point d'intégration :
  `docs/PAIEMENTS.md` (clés marchandes, URL de callback à obtenir).
- **WhatsApp** : module partagé `apps/mobile/src/lib/whatsapp.ts`
  (liens wa.me, messages pré-remplis, numéro EXEMPLE étiqueté).
  Aucun envoi API sans clés — ce qu'il manquerait pour l'API WhatsApp
  Business : `docs/WHATSAPP.md`.
- **Écart d'encaissement (D12, levé)** : le répartiteur `livraison`
  accepte désormais `montantEncaisse` + `motifEcart` (écart sans
  motif → 422) ; les colonnes `Commande.montantEncaisse` /
  `motifEcart` existent côté serveur (rapprochement A11).
- **Alignement des graines (D12, levé)** : la graine serveur contient
  désormais B105/B106, les commandes KB-2026-0146/0148/0149 (avec
  leurs fiches Paiement), la tournée à 3 arrêts et les visites V3/V4
  — mêmes identifiants que les graines mobiles.
- **Fichiers partagés** : `store.ts` et `App.tsx` ont été modifiés
  plusieurs fois par les agents en parallèle ; la fusion finale a été
  faite par petites touches additives (champs et méthodes des écrans
  métier restaurés, sans réécriture destructive). Les agents suivants
  gardent cette règle (D12).
- **Vérification** : serveur `npm run build` 0 erreur, `npm test`
  18/18 ; mobile `npm run build` 0 erreur ; endpoints vérifiés par
  curl (voir rapport phase 2).

## D16 — Phase finale (2026-12-05)

- **Finitions de câblage** : (a) catalogue boutiquier sur prix publiés
  `prixPublie()` ET prix serveur (`donneesServeur.prix`) quand en ligne —
  le brouillon admin n'est jamais servi ; (b) écran ChoixPaiement branché
  sur la confirmation B09 (409 « déjà payée » relu via
  `GET /api/commandes/:id`, pas une erreur) ; (c) charges `livraison` /
  `signalement` / `diagnostic` / `visite` attachées dans les écrans
  livreur/animateur (visites graine V1–V4 avec ids explicites côté
  serveur ; les 5 manques N04 sont des ids de catégorie, stockés tels
  quels en JSON) ; (d) unicité des IDs : graine jusqu'à KB-2026-0149,
  `nextOrderSeq` initial 150, garde-fou à la lecture, boucle
  anti-collision (un id déjà pris est décalé, jamais écrasé).
- **Tests** : serveur 23/23 (18 + 5 synchro : signalement, diagnostic,
  visite V3 idempotente, livraison mobile money, graine V1–V4) ;
  mobile 25/25 (vitest + jsdom, `apps/mobile/tests/fonctionnel.test.tsx`).
  `/api/sync` renvoie 422 pour toute erreur métier.
- **APK Android — bloqué par l'environnement, aucun APK produit** :
  JDK Temurin 17.0.21.1, SDK Android (plateforme 35, build-tools 35.0.0)
  et Gradle 8.11.1 installés et vérifiés dans la VM, mais le sandbox
  intercepte le TCP loopback de la JVM (daemon Gradle :
  `Unexpected type tag 109 found` ; un client Java vers un serveur local
  reçoit « muse: Other TCP connections is turned off for this assistant »).
  **Alternative : build via GitHub Actions**
  (`.github/workflows/android.yml` : Node 20, JDK 17, setup-android,
  `npm ci` + `npm run build` + `npx cap sync` + `./gradlew assembleDebug`,
  artefact `app-debug.apk`, déclenchement `workflow_dispatch` ou tag
  `v*`). Le projet n'est pas encore un dépôt git — créer le dépôt
  (ex. `ISSA-DX/koroboro-boutiki`) et pousser le code avant de lancer
  le workflow. `versionName "0.2.0"`, `versionCode 1`.
- **iOS** : projet synchronisé (`npx cap sync`), icônes AppIcon (15
  tailles) + splash en place, vérifiés byte à byte contre la livraison
  (AppIcon-1024 SHA-256 `2be348a3…c6c5cb2`). IPA impossible sur Linux
  (macOS/Xcode requis, commandes dans le README).
- **Correctif auth** : le build web servi sans API recevait une page HTML
  200 (ou une 500 du preview) pour `/api/auth/verifier-code` et affichait
  « Numéro ou code incorrect » ; `verifierCode` valide désormais la
  réponse et l'écran bascule sur le repli démo locale (code 1234) quand
  le serveur est injoignable ou en erreur — seul le 401 (code faux
  vérifié) affiche une erreur.
- **Retour navigateur (prototype v2) — 3 points vérifiés dans le MVP** :
  (1) panier vidé après commande : **non reproduit** — `ajouterCommande`
  vide le panier, aucun toast ni panier flottant dans le MVP (vérifié par
  2 tests + parcours navigateur : carte « Mon panier » absente,
  quantités à 0) ; (2) listes / boutons + à 360 px : **non reproduit** —
  défilement de page (pas de zone interne), aucune carte collante, boutons
  + 48 px mesurés dans la largeur, bouton + du dernier produit cliquable,
  bas de page dégagé (padding 120 px) ; défaut adjacent trouvé et
  corrigé : libellés de la navigation basse qui se touchaient à 360 px
  (12 px → 11 px) ; (3) commande en cours obsolète : **reproduit puis
  corrigé** — l'accueil prenait la première commande non terminée dans
  l'ordre du tableau (ancienne après un tirage serveur) ; il prend
  désormais la plus récente (tri par numéro décroissant), idem pour
  l'historique « Mes commandes » ; test de régression ajouté.
- **Vérification visuelle** : 12 captures à 360 px + 12 contrôles
  automatisés, tous passés (script
  `.final-build/visual/captures.mjs`, Playwright). Écrans vus :
  connexion, accueil, catalogue, panier, confirmation B09, commandes,
  accueil après commande, catalogue après commande, stock, admin
  accueil/prix. Non vérifié visuellement : icône launcher et splash sur
  le Pixel 9a d'Issa (à faire après l'APK CI).

## D17 — Décentralisé mais connecté (2026-12-05, retour test d'Issa sur la 0.2.0)

- **Ce que « décentralisé » veut dire ici** : chaque boutique et l'admin
  gardent leurs propres données en local et travaillent hors ligne
  (local-first par rôle). Personne ne dépend du serveur pour travailler :
  le boutiquier commande, suit son stock et tient son cahier sans
  réseau ; l'admin voit son tableau de bord, prépare ses allocations
  et ses tournées sans réseau. Quand le réseau revient, la file FIFO
  (docs/SYNC.md) envoie les actions une par une, sans doublon, et le
  tirage (GET /api/sync/pull) rapporte les données à jour.
- **Ce que l'admin agrège, ce qu'il ne possède pas** : l'admin voit, par
  boutique, des signaux agrégés nécessaires aux décisions
  d'approvisionnement — quantités de stock par produit (avec alertes
  jours restants), commandes (nombre + total FCFA), ventes détail
  estimées sur 14 jours (EXEMPLE) et **le total dû du crédit clients,
  en un seul chiffre par boutique**. Il ne voit JAMAIS le détail du
  cahier de crédit (noms des clients, montants par client, journal),
  ni le prix de vente au détail du boutiquier, ni sa marge de revente
  (règle D8, loi APDP). Le cahier reste la propriété du boutiquier ;
  le total dû partagé est un signal d'approvisionnement (une boutique
  dont les clients doivent beaucoup vend à crédit : elle a besoin de
  stock), pas un outil de recouvrement — le réseau ne recouvre jamais.
  **À confirmer par Issa** : le partage du total dû (un chiffre) est
  nouveau en 0.3.0 ; s'il le refuse, l'admin ne verra que
  « crédit non partagé » et les décisions se feront sur stock +
  commandes seulement.
- **D'où viennent les chiffres du tableau de bord** : une seule fonction
  de calcul partagée (`performanceBoutique`, data/admin.ts) sert
  l'accueil boutiquier et le tableau de bord admin — les deux écrans
  montrent les mêmes nombres pour la même boutique. Les ventes détail
  et les stocks des boutiques autres que B104 sont des graines EXEMPLE
  (VENTES_BOUTIQUE_14J, STOCKS_DECLARES, CREDITS_PAR_BOUTIQUE) en
  attendant des déclarations réelles ; B104 utilise ses données
  vivantes (stock suivi, commandes, cahier).
- **Allocations** : l'admin alloue des produits à une boutique depuis
  son tableau de bord ; l'allocation est enregistrée localement, mise
  en file de synchro (action `allocation`, FIFO, idempotente) et devient
  un élément de livraison prévu que le livreur voit dans sa tournée.
  Sur un second appareil, le livreur la voit après tirage
  (GET /api/sync/pull renvoie les allocations en cours, filtrées par
  rôle) ; en démonstration sur un seul appareil, il la voit via le
  stockage local partagé.
- **Limite honnête (v0.3.0)** : la décentralisation est réelle en
  local et par la file, mais tant qu'il n'y a pas de serveur hébergé,
  deux téléphones ne se parlent pas — chaque appareil reste une île
  avec ses propres données (c'est le mode démo locale de la 0.2.0, qui
  continue). Le serveur hébergé + PostgreSQL restent à décider.

## D19 — On démarre avec les boutiques qui existent déjà (2026-12-05)

- **Hypothèse de mise sur le marché (v0.3.0)** : l'entreprise travaille
  pour l'instant avec des boutiques EXISTANTES. L'application embarque
  ces boutiques (inscription + approbation admin, fiche boutique A09)
  et met leurs produits sur l'application, pour faire tourner les
  opérations de la boutique efficacement : commandes groupées,
  stock suivi, réceptions, crédit clients tenu, tournées de livraison.
- **Ce que cela exclut pour l'instant** : la création de nouvelles
  boutiques par Koroboro Boutiki (pas de boutiques « à nous » au
  pilote), et la prospection de boutiques inexistantes. Si Issa veut
  plus tard ouvrir des boutiques neuves, c'est une décision à part
  (enseigne, capital, emplacements — voir le business plan, annexe B).
- **Conséquence produit** : l'écran d'inscription / approbation des
  boutiques existantes (A08/A09) est prioritaire sur tout parcours de
  « création de boutique » ; les données graine du pilote sont des
  boutiques existantes de quartier (Kalaban Coura, Sébénikoro,
  Badalabougou — EXEMPLE).

## D20 — iOS reste en phase avec Android à chaque version (2026-12-05)

- **Règle** : le code web partagé (apps/mobile/src) est le même pour
  Android et iOS ; chaque version (dont la 0.3.0) est synchronisée sur
  les deux projets (`npx cap sync android` + `npx cap sync ios`) avant
  livraison, et les fichiers générés modifiés sont inclus dans le plan
  de téléversement. L'icône, le splash et le logo sont identiques sur
  les deux plateformes.
- **Ce qu'il manque pour un vrai IPA** : un compte Apple Developer
  (à créer par Issa), puis, sur un Mac avec Xcode (ou un runner macOS
  en CI) : identités de signature + profils de provisionnement dans
  Xcode, et un build TestFlight. Rien d'autre n'est demandé à Issa
  pour l'instant. Aucun IPA ne peut être produit sous Linux (ni dans
  cette VM, ni sur GitHub Actions Linux) — c'est une limite connue,
  pas un défaut du code.

## D18 — Version 0.3.0 : retour du test d'Issa sur la 0.2.0 (2026-12-05)

- **Déclencheur** : Issa a testé la 0.2.0 sur son Pixel 9a, connecté en
  admin, et a remonté 5 points (déconnexion introuvable, pas de tableau
  de bord par boutique, allocation depuis le tableau de bord,
  performance du boutiquier à refléter chez l'admin, décentralisation)
  + connexion par rôle (admin par e-mail, boutiquier téléphone ou
  e-mail) + deux écrans de connexion séparés + guide de première
  utilisation + exigence de design « à vendre » (F). Voir D17 (décentra-
  lisation), D19 (boutiques existantes), D20 (iOS en phase).
- **Déconnexion (1)** : bouton rouge bien visible (#b91c1c, 56 dp,
  « Se déconnecter ») dans l'en-tête de tous les rôles + bouton pleine
  largeur en bas de chaque accueil. Un appui, hors ligne aussi, retour
  à l'écran d'entrée, session effacée.
- **Tableau de bord admin A01 (2)** : une carte par boutique (les 5),
  stock par produit (quantité + pastille mot + couleur, photos),
  commandes en cours/livrées (nombre + total FCFA), ventes détail
  estimées 14 jours (EXEMPLE), crédit clients en TOTAL DÛ seulement
  (jamais de noms — D8/D17). Donut « Santé du stock du réseau » +
  barres de ventes par boutique (SVG/CSS, sans dépendance).
- **Allocation (3)** : depuis la carte boutique, quantités recommandées
  pré remplies et modifiables, livreur + jour choisis, enregistrée en
  local + mise en file `allocation` (FIFO, idempotente, contrat :
  { allocationId, boutiqueId, lignes[{produitId, quantite}], jour,
  livreur, grossiste }) ; le livreur la voit dans sa tournée
  (« Allocations prévues par l'admin », bouton « J'ai pris en charge »
  local). Le tirage serveur renvoie aussi les allocations en cours,
  filtrées par rôle.
- **Performance boutiquier (4)** : carte « Mes performances » sur
  l'accueil boutiquier (stock, commandes, ventes détail 14 j, crédit) ;
  même fonction `performanceBoutique` que le tableau de bord admin —
  les deux écrans montrent les mêmes nombres pour B104.
- **Connexion par rôle (A/D)** : écran d'entrée (Admin / Ma boutique /
  Livreur / Animateur) puis écrans séparés. Admin = e-mail uniquement
  (admin@koroboro.example, EXEMPLE) — un numéro est refusé avec le
  message « La connexion admin se fait par e-mail professionnel
  uniquement. » Boutiquier = téléphone (+223 00 00 00 01) ou e-mail
  personnel (boutiquier@koroboro.example). Livreur/animateur =
  téléphone uniquement. Mêmes règles côté serveur (400) et mobile.
  Code de test 1234 partout (dev seulement).
- **Guide (B)** : 3 écrans par rôle au premier lancement (admin :
  tableau de bord / stock par boutique / allocation ; boutiquier :
  commander / stock + réception / crédit), passable, « Revoir le
  guide » dans le menu admin et sous la carte performances.
- **Design (F)** : design system premium (même palette #14532D +
  #F59E0B, logo KB inchangé), ombres, animations d'entrée et de
  confirmation, anneaux de focus, `prefers-reduced-motion`, photos
  produits sur le tableau de bord. Contrôle visuel à 360 px : 24/24
  contrôles passent (captures `.final-build/visual/v03-01` à
  `v03-11`). Défaut trouvé et corrigé : les chiffres KPI cassaient en
  milieu de mot et élargissaient la page à 432 px — KPI en une colonne
  sous 480 px. Restes honnêtes : tableau de bord très long (5
  boutiques × 16 lignes, inhérent) ; placeholder de recherche tronqué
  à 360 px ; barre de navigation fixe visible au milieu des captures
  pleine page (artefact de capture) ; pas de skeleton (données
  locales, instantanées).
- **Correctif de synchro trouvé par les tests** : `synchroniserMaintenant`
  réécrivait un instantané périmé de la file et effaçait les actions
  ajoutées pendant une synchro en cours. Corrigé par fusion fonction-
  nelle (les actions connues prennent leur statut de synchro, celles
  ajoutées pendant sont conservées). Rien à changer côté serveur.
- **iOS (E)** : `npx cap sync android` + `npx cap sync ios` après les
  changements ; les dossiers générés sont gitignorés et régénérés par
  la CI — rien à téléverser pour eux. `MARKETING_VERSION` iOS vaut 1.0,
  pas 0.2.0 : inchangée.
- **Workflow** : le fichier local `.github/workflows/android.yml` est
  désormais byte-identique à main (JDK 21 + paquets explicites,
  SHA-256 52f17b26…) — rien à téléverser pour lui.
- **Vérification** : mobile `npm run build` 0 erreur, `npm test`
  44/44 (25 avant + 19) ; serveur `npm run build` 0 erreur,
  `npm test` 28/28 (23 avant + 5). Migration
  `20261205140000_v030_allocations_email` appliquée (deploy) sur dev.db.
- **Version** : 0.3.0, versionCode 2. Comptes de test inchangés pour
  livreur/animateur (téléphone + code 1234).

## D21 — Version 0.4.0 : inventaire boutiquier, vue temps réel admin, PostgreSQL, connexion admin repensée (2026-12-05)

- **Déclencheur** : Issa a testé la 0.3.0 (appel vocal, 2026-12-05
  ~16:04 JST) et a demandé : (1) une plateforme d'inventaire dédiée
  au gérant de boutique — tous les produits du magasin avec quantités
  restantes, ventes du jour, commandes faites, suivi temps réel
  partagé avec la page admin, vue différente, finalité différente ;
  (2) PostgreSQL pour capturer toute l'activité dans une seule base
  et prédire les prochaines commandes / livraisons ; (3) repenser
  l'UI/UX du champ e-mail admin sur l'écran de connexion.
- **« Mon inventaire » (boutiquier)** : écran de détail (pas un 6e
  onglet) — ventes du jour (journal + enregistrement en 2–3 appuis,
  décrémente le stock), stock complet (16 références, photos,
  quantités restantes en unités de vente, pastille mot + couleur,
  jours restants, quantité suggérée), comptage (compté contre attendu,
  écart en toutes lettres), ajustements (casse / périmé / réception /
  achat ailleurs, motif obligatoire pour casse et périmé). Règles D2
  réutilisées (couverture 7 jours, fenêtre 14 jours, seuils 3/1 jours,
  EXEMPLE). Une seule source de vérité : l'aide partagée
  `inventaireBoutique` (data/admin.ts) sert l'écran boutiquier et le
  tableau de bord admin — les deux montrent les mêmes chiffres pour
  la même boutique.
- **Vue temps réel admin** : section « Stock en temps réel » dans
  AccueilAdmin — stock vivant par produit et par boutique, ventes du
  jour par boutique, alertes ; préfère les données tirées du serveur
  (`GET /api/sync/pull` → `inventaire`) quand elles existent, sinon
  stock vivant local (B104) et stocks déclarés EXEMPLE (autres
  boutiques). L'admin décide les livraisons depuis cette vue (bouton
  « Allouer » inchangé). La confidentialité D8/D17 est inchangée :
  quantités et alertes seulement, jamais de prix de vente au détail,
  de marge ni de détail du cahier de crédit.
- **Synchro inventaire** : nouvelles actions FIFO idempotentes
  `daily_sale` {boutiqueId, produitId, quantite, jour},
  `stock_count` {boutiqueId, lignes[{produitId, quantiteComptee}],
  jour}, `stock_adjust` {boutiqueId, produitId, type
  CASSE|PERIME|RECEPTION|ACHAT_AILLEURS, quantite, motif?} (motif
  requis pour CASSE/PERIME → 422 sinon ; stock insuffisant → 409 ;
  boutiquier d'une autre boutique → 403). Nouveaux modèles
  `VenteJour` et `Comptage`. Convention COMPTAGE : « mise à jour » —
  le mouvement porte la quantité comptée et le stock est remplacé
  par cette quantité (reprise du mobile, mode `compte`) ; seuls les
  écarts créent un mouvement. `CASSE` ajouté à l'énumération
  `TypeMouvementStock` (la casse passait jusque-là pour du `PERIME`
  avec motif « casse »). Endpoints `GET /api/inventaire` (admin) et
  `GET /api/inventaire/:boutiqueId` (admin / boutiquier propriétaire).
  Détail : `docs/SYNC.md` §3/§4/§7.
- **PostgreSQL** : fournisseur Prisma `sqlite` → `postgresql`,
  migration `20261205160000_v040_postgres` (schéma complet, 389
  lignes, générée par `prisma migrate diff --from-empty
  --to-schema-datamodel`). Dev local : `docker-compose`
  (`server/docker-compose.yml`, Postgres 16, identifiants dev-only
  étiquetés). Piège documenté (`docs/POSTGRES.md`) : `migrate deploy`
  sur une base qui a connu les migrations SQLite exige d'abord un
  `prisma migrate resolve --applied` **par migration** (plusieurs
  `--applied` dans un seul appel n'en marquent qu'un seul). Aucune
  URL de serveur en dur nulle part (vérifié par grep). **Hébergement
  non provisionné** : la base gratuite Render expire (30 jours selon
  la doc en vigueur, à vérifier à la création) — sans passage au plan
  payant, les données sont perdues ; prévoir `pg_dump`. Étapes
  exactes dans `docs/POSTGRES.md` §3 — décision à Issa.
- **Connexion admin repensée** : cause trouvée — le CSS global ne
  stylisait que les champs `text`/`number` ; les champs `email`/`tel`/
  `password` tombaient sur le style navigateur par défaut (sans
  hauteur 56 dp ni bordures). Corrigé : sélecteur étendu + composant
  partagé `ChampSaisie` (libellé, aide, bouton d'effacement,
  validation en direct avec message lisible, états focus/erreur),
  appliqué à l'e-mail admin, à l'identifiant boutique, au téléphone
  terrain (pastille +223 conservée) et au code personnel. Contrôle
  visuel à 360 px : 12/12 (champ 56 px, coins 12 px, erreur en ligne,
  effacement, pas de débordement).
- **Vérification** : mobile `npm run build` 0 erreur, `npm test`
  62/62 (44 avant + 18) ; serveur `npm run build` 0 erreur,
  `npm test` 35/35 (28 avant + 7) contre Postgres local installé
  dans la VM (apt, PostgreSQL 16). Contrôle visuel inventaire +
  temps réel à 360 px : 12/12, parcours complet d'une vente vérifié
  dans le navigateur.
- **Version** : 0.4.0, versionCode 3. iOS `MARKETING_VERSION` reste
  1.0 (inchangée, comme en 0.3.0). Comptes de test inchangés.

## D22 — Version 0.4.1 : commandes par boutique, un seul bouton de déconnexion admin (2026-12-06)

- **Déclencheur** : Issa a testé la 0.4.0 sur son Pixel 9a, connecté en
  admin, et a remonté 2 points : (1) le nombre de commandes affiché doit
  être par boutique, pas un seul total global, pour comprendre et éviter
  toute confusion ; (2) deux boutons « Se déconnecter » sur le tableau
  de bord admin (en haut et en bas) — supprimer celui du haut, garder
  celui du bas.
- **Commandes par boutique (1)** : le KPI global « Commandes du jour »
  est supprimé du tableau de bord. Nouvelle carte « Commandes par
  boutique » : une ligne par boutique (« X en cours · Y livrée(s) »)
  calculée avec le même helper partagé `performanceBoutique`
  (data/admin.ts) que les cartes boutiques et que « Mes performances »
  du boutiquier — les trois écrans montrent les mêmes chiffres pour la
  même boutique. Le seul total qui reste est étiqueté explicitement
  « Total réseau (toutes boutiques) », sous le détail par boutique, avec
  le nombre en attente de validation. Aucune autre fonctionnalité
  ajoutée ; les cartes boutiques affichent déjà leurs propres chiffres
  et sont inchangées.
- **Déconnexion admin (2)** : le bouton d'en-tête de `App.tsx` est
  masqué uniquement quand l'admin est sur son tableau de bord
  (`role === 'admin' && ongletActif === 'accueil'`). Le gros bouton
  rouge du bas du tableau de bord (56 dp, un appui, hors ligne) est le
  seul « Se déconnecter » de cet écran. Les autres rôles et les autres
  écrans admin gardent le bouton d'en-tête, inchangés.
- **Vérification** : mobile `npm run build` 0 erreur, `npm test` 64/64
  (62 avant + 3 nouveaux − 1 retiré du test.each de l'en-tête, qui ne
  couvre plus l'admin sur le tableau de bord) ; serveur `npm run build`
  0 erreur, `npm test` 35/35 (inchangé, aucune modification serveur —
  le Postgres local de la VM avait été arrêté entre la 0.4.0 et cette
  version : réinstallé/redémarré via apt pour faire tourner la suite,
  rôle `koroboro` / base `koroboro_dev` recréés selon docs/POSTGRES.md).
- **Version** : 0.4.1, versionCode 4. iOS `MARKETING_VERSION` reste 1.0
  (inchangée). Comptes de test inchangés.

## D23 — Structure et doublons (2026-12-06, branche `design/structure-et-doublons`, PR #1)

Un sujet = un écran, un bouton par action. Fait sur cette branche :

- **Déconnexion** : voir D27 — le bouton unique « Se déconnecter » est en bas de chaque page pour tous les rôles (la version initiale de la PR mettait un seul bouton dans l'en-tête, ce qui a été changé à la demande d'Issa).
- **Accueil boutiquier** : une seule entrée stock (« Mon inventaire ») ; « Voir mon stock » retiré de la carte Alertes ; galerie photo en double retirée de « Mes performances » ; liste de prix fusionnée dans le bandeau du cycle ; carte « File d'attente » masquée quand elle est vide ; « Revoir le guide » déplacé dans « Ma boutique ». Icône distincte pour « Ma boutique » (⚑).
- **Tableau de bord admin** : « À traiter aujourd'hui » en tête ; le stock en temps réel et les cartes par boutique quittent l'accueil (15 580 px → 3 280 px à 360 px).
- **Onglet Boutiques** : une seule liste, qui fusionne le stock en temps réel et la liste des boutiques ; l'allocation et le détail stock/commandes/crédit sont dans la fiche boutique ; la carte « Diagnostic remonté du terrain » (doublon de « Ce qui lui manque ») est retirée.

Étude de structure complète (cycle hebdo, paliers de franchise, modèle de données cible) : document « Étude — Structure de l'application Koroboro Boutiki ».

## D24 — Un boutiquier ne voit que sa boutique (2026-12-06, demande d'Issa, PR #1)

Un compte boutiquier est rattaché à **une** boutique et n'ouvre que celle-ci ; l'admin voit toutes les boutiques (inventaire, stock, livraisons).

- **Mobile** : l'écran « Choisissez votre boutique » (qui listait les 5 boutiques après la connexion) est supprimé. La connexion ouvre directement la boutique du compte (`COMPTES_TEST[].boutiqueId` en démo, `boutiqueId` de la session serveur sinon). Un compte sans boutique voit un message d'erreur et n'entre pas.
- **Serveur** : un boutiquier sans boutique rattachée n'obtient pas de session (403) et est refusé sur toute l'API (hors santé et authentification) — les filtres « si boutiqueId alors… » ne peuvent plus laisser passer toutes les données. Dans `/api/sync`, les actions `commande`, `credit`, `remboursement`, `stock` et `reception` d'un boutiquier ne visent que sa boutique (403 sinon) ; le cahier de crédit reste écrit par le boutiquier seul.
- **Tests** : serveur 37/37 (2 ajoutés, qui échouent sans le correctif), mobile 67/67.

## D25 — Accueil boutiquier en parcours guidé (2026-12-06, demande d'Issa, PR #1)

L'accueil du boutiquier suit un ordre logique, une étape après l'autre :

1. **Présentation** : boutique, gérant, quartier, niveau (Membre, EXEMPLE), 3 chiffres (produits suivis, commandes en cours, jour de livraison) et la consigne de la semaine en une phrase.
2. **Étape 1 — Mon stock aujourd'hui** : 3 compteurs (En stock / À surveiller / Urgent), puis un graphique en barres **par produit** : partie pleine = stock restant, partie hachurée = quantité à commander, barre entière = objectif de 7 jours (8 produits les plus urgents, « Voir les 16 produits » pour le reste). Un produit non commandable garde son vide en gris. Le mot écrit accompagne toujours la couleur.
3. **Étape 2 — Préparer ma commande** : graphique en barres du **montant à payer par produit** (FCFA, échelle commune, quantité × prix) et le total à payer à la livraison ; « Préparer ma commande » remplit le panier et ouvre le catalogue, où le boutiquier vérifie puis envoie.
4. **Étape 3 — Suivre ma commande** : frise Envoyée → Reçue par Koroboro → En route → Livrée.

**Côté admin** : carte « Nouvelles commandes reçues » en tête du tableau de bord ; « Prendre acte » passe la commande en « Confirmée », et le boutiquier voit « Reçue par Koroboro ».

**Statut « en attente »** : une commande envoyée est désormais `en_attente` (avant : directement `confirmee`, donc l'admin ne la voyait jamais à valider). Serveur : valeur `EN_ATTENTE` ajoutée à `StatutCommande` (migrations `20261206120000` et `20261206120100`, appliquées après les `migrate resolve` de `docs/POSTGRES.md`), statut par défaut des nouvelles commandes, et `POST /api/commandes/:id/prise-en-compte` (admin, idempotent). Les actions admin du mobile restent locales comme avant (pas encore envoyées au serveur).

## D26 — L'admin ajoute des produits depuis l'interface (2026-12-06, demande d'Issa, PR #1)

Onglet admin « Produits » (ex-« Prix ») : bouton **« + Ajouter un produit »** en tête, sans toucher au code.

- **Formulaire** : nom, type (existant ou nouveau), format de livraison, format de vente, prix de vente, prix d'achat (admin seul, marge affichée), ventes estimées par semaine (pour les jours de stock et la quantité suggérée), photo (prise sur le téléphone, réduite à 256 px, ou reprise du catalogue), et **visible par** : toutes les boutiques, ou une sélection de boutiques cochées.
- **Effet** : le produit rejoint aussitôt le catalogue partagé (`lib/catalogue.ts`, sauvegardé sur l'appareil) ; le boutiquier ne voit que les produits ouverts à sa boutique (catalogue, stock, graphiques, commande), avec la pastille « Nouveau — pas encore en stock ». Les tableaux admin (performance, inventaire, alertes) ne comptent un produit que pour les boutiques qui l'ont.
- **Serveur** : colonnes `Produit.boutiques` (JSON d'ids, null = toutes) et `Produit.ventesSemaine` (migration `20261206130000`). Ajout par `POST /api/produits` ou par l'action de synchronisation `produit` (admin seul, 403 sinon, idempotente) ; le prix entre dans la liste en vigueur. `/api/produits`, `/api/prix`, `/api/sync/pull`, l'inventaire et la création de commande filtrent pour le boutiquier (commande d'un produit réservé à une autre boutique → 403).
- **Liste** : une ligne compacte par produit (photo, prix publié, marge, pastilles « Toutes les boutiques » / « Boutiques : … », « Ajouté par l'admin », « Rupture », « Brouillon modifié »), recherche et filtres par type ; prix et rupture s'ouvrent au toucher.
- **Pas encore** : modifier ou retirer un produit après coup (seuls prix et rupture se changent), changer sa liste de boutiques.
- **Tests** : serveur 40/40, mobile 73/73 (comptes de la branche PR #1 avant fusion finale).

## D27 — « Se déconnecter » en bas de chaque page (2026-12-06, demande d'Issa, PR #1)

« Se déconnecter » quitte l'en-tête et passe **en bas de chaque page**, juste au-dessus de la barre de navigation, une seule fois et pour tous les rôles. L'en-tête ne garde que le logo et le nom. Le bouton reprend le style de D22 (gros bouton rouge, 56 dp, un appui, hors ligne) et remplace le bouton du bas propre au tableau de bord admin : un seul « Se déconnecter » par écran, partout — le tableau de bord admin n'a donc ni bouton en haut, ni bouton propre en bas de sa carte, mais le bouton unique du pied de page.
## D28 — Version 0.4.2 : fusion finale de la PR #1 (2026-12-06)

Fusion locale de la PR #1 (branche `design/structure-et-doublons`, tête
gelée `e14356d`, 10 commits) dans `main` 0.4.1, avec l'autorisation
explicite d'Issa de fusionner et tester le code sur la machine.

- **Conflits résolus (4)** : `DECISIONS.md`, `App.tsx`, `Admin.tsx`,
  `fonctionnel.test.tsx`. `App.tsx` : l'en-tête ne porte plus aucun
  bouton (côté PR) ; `Admin.tsx` : la prise en compte `prendreActe`
  (côté PR) rejoint le code 0.4.1, carte « Commandes par boutique »
  conservée ; `DECISIONS.md` : D22 (0.4.1) conservée, entrées PR
  renumérotées D23–D27 (le second « D25 » de la PR, sur l'ajout de
  produits, devient D26, et la déconnexion en bas de page devient D27),
  la mention « un seul bouton dans l'en-tête » de la D23 initiale étant
  corrigée pour le comportement réel fusionné ; tests : le test
  d'en-tête prend la version PR (4 rôles, nom générique), le
  comportement fusionné étant couvert par le test v0.5.0 (un seul
  bouton, en bas, dans le pied de page).
- **Déconnexion** : un seul « Se déconnecter » par écran, en bas de
  page (pied de page de `App.tsx`, gros bouton rouge 56 dp), pour tous
  les rôles — le tableau de bord admin n'a donc ni bouton en haut, ni
  bouton propre en bas de sa carte. Vérifié : aucun écran ne montre
  deux boutons, aucun n'en montre zéro.
- **Contenu fusionné** : accès boutiquier cloisonné (D24), parcours
  guidé + graphiques par produit (D25), ajout de produits par l'admin
  (D26), statut `en_attente` + prise en compte (D25), nettoyage des
  accueils et « À traiter » (D23), déconnexion en bas (D27).
- **Migrations** : `20261206120000` (valeur `EN_ATTENTE`), `20261206120100`
  (défaut `EN_ATTENTE`), `20261206130000` (colonnes `Produit.boutiques`,
  `Produit.ventesSemaine`) — additives, existants inchangés. Sur un
  serveur hébergé, appliquer après la fusion :
  `npx prisma migrate deploy`. Aucun serveur hébergé pour l'instant ;
  la démo hors ligne (APK) n'est pas concernée.
- **Vérification** : mobile `npm run build` 0 erreur, `npm test` 79/79 ;
  serveur `npm run build` 0 erreur, `npm test` 40/40 (Postgres local ;
  rôle `koroboro` / base `koroboro_dev` recréés dans la VM, mot de passe
  `koroboro`, `DATABASE_URL` locale mise en forme canonique sans
  guillemets). Grep : « Commandes du jour » 0 occurrence,
  « Commandes par boutique » présent, « Choisissez votre boutique » 0
  occurrence.
- **Version** : 0.4.2, versionCode 5. Tag de release : `v0.4.2-android`.

## D29 — Phase 2 : modifier toute la fiche d'un produit, le retirer, le remettre (2026-12-06, demande d'Issa, PR #2)

Dans l'onglet admin « Produits », chaque produit ouvert propose maintenant, en plus des prix et de la rupture :

- **« Modifier la fiche »** : nom, type, format livré, format vendu, ventes estimées par semaine, photo et boutiques qui le voient (toutes ou une sélection). Vaut pour les produits de départ comme pour ceux ajoutés par l'admin. Refus clair si le nom est déjà pris. Les **prix** restent dans le brouillon puis la publication datée et journalisée (règle CDC n° 6), juste au-dessus dans la même carte.
- **« Retirer du catalogue »**, avec confirmation sur place (« Oui, retirer » / « Non, garder ») : le produit disparaît pour toutes les boutiques (catalogue, stock, commande) ; les commandes passées gardent leurs lignes. Une carte « Produits retirés » permet de le **remettre**.
- **Mobile** : modifications et retraits sauvegardés sur l'appareil (`koroboro-boutiki-catalogue-modifs-v1`) et envoyés par la file de synchronisation (actions `produit_modif`, `produit_retrait`).
- **Serveur** : `PATCH /api/produits/:id` et `POST /api/produits/:id/retrait` (`{ retire: false }` pour remettre), mêmes actions en synchro ; admin seul (403 sinon). Retrait = `actif = false`, rien n'est effacé ; un produit retiré n'est plus servi (`/api/produits`, `/api/prix`, `/api/sync/pull`, inventaire) ni commandable (409).
- **Limite connue** : un autre téléphone admin ne reçoit pas encore les modifications ni les retraits faits ailleurs (le tirage n'ajoute que les produits nouveaux).
- **Tests** : serveur 42/42, mobile 85/85 — vérifiés par Muse sur l'arbre fusionné avec main 0.4.3 (2026-12-06, Postgres 16 local ; mobile vitest 85/85, serveur node --test 42/42, dont les 2 tests phase 2).
- **Version** : 0.4.4, versionCode 7. Tag de release : `v0.4.4-android`.

## D30 — Espace admin : refonte design pro (2026-12-06, demande d'Issa)

Demande d'Issa : l'espace admin doit ressembler à un vrai outil de gestion,
présentable à un homme d'affaires malien — « très parfait et créatif », pas
amateur. Refonte visuelle uniquement (design, pas de fonctionnel), sur
toutes les plateformes : le code est web partagé (React + Vite + Capacitor),
la même build sert Android et iOS (`npx cap sync`) — pas de version web
iPhone, refusée par Issa (D20).

- **Numérotation** : cette entrée est D30 parce que la PR #2 (phase 2,
  modification complète + retrait des produits, branche
  `phase2/produits-modifier-retirer`, tête `9d2e82f`) prendra D29 à sa
  fusion — son entrée « D26 — Phase 2 » doit être renumérotée D29 (voir
  rapport de vérification PR #2 du 2026-12-06). Ordre décidé par Issa le
  2026-12-06 : « On attend le redesign, on rebase après » — le design
  part d'abord (sur main 0.4.2), la PR #2 est rebasée une fois sur
  l'admin redesigné, après que le design a atterri. Ne pas fusionner ni
  rebaser la PR #2 avant.
- **Ce qui change (visuel seulement)** : fond papier chaud `#f7f5f0` sur
  les écrans admin ; chaque titre d'écran devient un bandeau héro vert
  profond dégradé, liseré or, sur-titre « ESPACE ADMIN » (en CSS `::before`,
  aucun texte ajouté au DOM) et décor bogolan discret en filigrane ;
  cartes blanches à ombre douce, liseré vert, liseré or sur les cartes
  prioritaires (« À traiter aujourd'hui », « Commandes par boutique »,
  santé du stock) ; titres de section avec pastille or ; KPI en cartes à
  liseré or, libellé en petites capitales, valeur 30 px ; lignes
  « Commandes par boutique » aérées, total réseau en fond vert clair ;
  lignes de stock à vignettes 48 px ; boutons secondaires blancs à
  bordure verte. Identité conservée : vert profond `#14532d`, or `#f59e0b`,
  logo officiel inchangé.
- **Implémentation** : tout le visuel est scopé sous `.espace-admin`
  (racine de chaque écran admin) dans `apps/mobile/src/theme.css` (section
  « Espace admin — design pro ») ; `apps/mobile/src/screens/Admin.tsx` ne
  reçoit que des ajouts de noms de classe (18 remplacements, vérifiés un
  par un) ; `AdminCatalogue.tsx` n'est pas touché ; `App.tsx` (en-tête,
  pied de page, déconnexion) n'est pas touché. Les styles en ligne du
  composant `Kpi` et des blocs « Stock en temps réel » sont déplacés en
  classes CSS, valeurs identiques.
- **Garanties** : aucun texte, aucune donnée, aucune action, aucun flux
  modifié ; « Commandes par boutique » par boutique conservée, aucun
  retour du total global « Commandes du jour » ; exactement UN bouton
  « Se déconnecter » (gros bouton rouge du pied de page, tous rôles) ;
  démo hors ligne inchangée (aucune URL serveur, paiements simulés,
  WhatsApp en liens wa.me). Tests : mobile 79/79, serveur 40/40.
- **Plateformes (connexion + fonctionnement)** : la connexion admin
  (e-mail seul `admin@koroboro.example`, code 1234, session 7 jours en
  `localStorage`) et tous les flux admin (tableau de bord, « Prendre
  acte », catalogue et ajout de produit, allocations, déconnexion unique)
  sont du code web partagé, sans appel natif — la même build `dist/`
  est copiée par `cap sync` dans Android et iOS (vérifié : le CSS
  compilé contient 29 occurrences de `espace-admin` des deux côtés).
  Vérification navigateur réel à 360 px (login admin, prise en compte,
  ajout de produit, allocation, déconnexion + reconnexion) : voir le
  rapport de contrôle visuel dans `koroboro-boutiki-admin-design/
  visual-check/` (32 captures ; 2 défauts trouvés et corrigés :
  débordement Finances J+90 — `flex-wrap` des lignes admin ;
  titre héro « Fournisseurs & litiges » — padding droit 76 px ;
  revérifiés 360 px / 0 débordement dans `visual-check/recheck-fixes/`).
  iOS : pas de Mac ni de compte Apple Developer — pas de compilation
  Xcode ni de test sur appareil ; restent impossibles tant que le
  compte Apple Developer n'existe pas (D20). Police système
  (San Francisco iOS / Roboto Android), safe-area via
  `env(safe-area-inset-bottom)`, tap-highlight iOS neutralisé dans
  l'espace admin.
- **Version** : 0.4.3, versionCode 6. Tag de release : `v0.4.3-android` (décision d'Issa le 2026-12-06 : le design sort seul en 0.4.3 ; la 0.5.0 combinée PR #2 + design n'est plus d'actualité — la PR #2 sera rebasée après et prendra le numéro suivant).

## D31 — Tableau de bord admin : fiabilisation du flux produit + graphiques « Ventes & stock » (2026-12-07, demande d'Issa)

Demande d'Issa (2026-12-07) : retravailler la partie Admin, en priorité
l'ajout de produits — ciblage par boutique, toutes les informations
nécessaires, produit visible sur la plateforme du boutiquier y compris
dans les visualisations, avec son statut. Analyse préalable :
`koroboro-boutiki-admin-graphs/analyse-ajout-produit-admin.md` (8 manques
priorisés) et `ANALYSE-ET-PROPOSITION.md` (vues A + E + D). Décisions
d'Issa avant construction : stock de départ par bouton vers l'allocation
(n° 1), prix par boutique PLUS TARD (n° 2), statut « Nouveau » jusqu'à la
première réception en boutique (n° 5), ordre en deux étapes 0.5.0 puis
0.6.0 (n° 7). Les décisions n° 3 (ajout en masse), n° 4 (champs
supplémentaires) et n° 6 (variantes) restent ouvertes pour la 0.6.0.

- **Statut « Nouveau » unifié (A4, P0)** : le cas `ajouteParAdmin &&
  stock 0` est appliqué dans `pastilleStockBoutique` (`data/admin.ts`,
  comme `pastilleStock` côté boutiquier) ; un produit « Nouveau » ne
  compte plus comme une rupture dans `performanceBoutique`, dans
  `inventaireBoutique` ni dans `alertesRuptureParQuartier` (il y passe
  en « à surveiller ») ; il reste compté en alerte (ambre) — dans
  l'anneau il tombe donc en « À surveiller », pas en « En stock ».
  `pastilleStockBoutique` ne dit plus « En stock · Infinity jours »
  quand un produit n'a aucune vente estimée. `stockPourAdmin`
  (`Admin.tsx`) renvoie 0 (et non null) pour un produit ajouté par
  l'admin et visible par la boutique : la fiche boutique affiche elle
  aussi « Nouveau — pas encore en stock », et le produit figure dans
  les recommandations d'allocation de chaque boutique concernée.
- **Anneau « Santé du stock » (A5)** : le dénominateur n'est plus 16
  codé en dur mais `PRODUITS.length` filtré par `estVisible`, par
  boutique.
- **Validations alignées (A9, P1)** : prix de vente ≥ 1 000 FCFA
  partout (ajout mobile `verifierNouveauProduit`, serveur
  `creerProduit`, publication — qui l'exigeait déjà), prix d'achat
  strictement inférieur au prix de vente partout (mobile : `>=`
  refusé ; serveur : déjà strict), nom ≥ 3 lettres partout (mobile
  déjà, serveur `creerProduit` / `modifierProduit` : 2 → 3).
- **Confirmation par boutique + stock de départ (A7, C1)** : après
  l'ajout, une carte récapitulative liste les boutiques concernées
  avec l'état « Nouveau — pas encore en stock » et un bouton
  « Allouer le stock de départ » (ouvre la fiche de la première
  boutique concernée, onglet Boutiques, formulaire d'allocation
  pré-rempli avec la quantité suggérée) ; raccourci
  « + Ajouter un produit » dans « À traiter aujourd'hui » (ouvre
  l'onglet Produits, formulaire ouvert) ; filtre « Voir comme »
  (Toutes / #104 / #105 / …) dans le catalogue. Intentions de
  navigation ponctuelles dans `App.tsx` (une seule utilisation
  chacune, consommées au montage).
- **Correctif `quantiteRecommandee` (A12)** : la quantité recommandée
  utilise la consommation propre à chaque boutique
  (`joursRestantsBoutique` / `ventes14jPour`) au lieu de celle de B104 ;
  la signature devient `quantiteRecommandee(boutiqueId, produit,
  stock)` (deux appels mis à jour : fiche boutique, tournées).
  Commentaires `v0.5.0` → `0.4.2` (`AdminCatalogue.tsx`,
  `lib/catalogue.ts`, `server/src/lib/catalogue.ts`) (C11).
- **Nouvelle section « Ventes & stock »** (tableau de bord, composant
  `GraphiquesAdmin`, helpers purs `lib/graphiques-admin.ts`) : 3 vues en
  barres horizontales — A « Par boutique » (ventes 14 j, classées,
  bascule FCFA/unités, total réseau), E « Par produit » (réseau,
  classées, détail par boutique au tap), D « Stock par boutique »
  (petits multiples, top 5 urgents, barre = jours de stock restants,
  couleur = alerte, quantité à commander) — vue par défaut : D. La
  carte « Ventes détail » est remplacée par cette section ; l'anneau
  « Santé du stock » est conservé. Aucune donnée nouvelle (mêmes
  helpers et mêmes données EXEMPLE).
- **Garanties** : « Commandes par boutique » par boutique conservée ;
  un seul bouton « Se déconnecter » ; admin e-mail seul ; paiements
  simulés étiquetés ; démo hors ligne inchangée (un produit ajouté sur
  un téléphone n'atteint pas les autres sans serveur hébergé).
- **Tests** : mobile 97/97 (85 de base + 12 nouveaux), serveur 43/43
  (42 de base + 1 nouveau), build web 0 erreur.
- **Version** : 0.5.0, versionCode 8. Tag de release : `v0.5.0-android`.

## D32 — Plateforme Livreur : tournée, livraison partielle, caisse, historique, guide (2026-12-08, demande d'Issa)

**Contexte :** Issa a demandé de travailler la plateforme Livreur en parallèle
du redesign Boutiquier. Audit du parcours livreur (spec v2 §4.3, L01–L06) :
la tournée affichait tous les arrêts dépliés avec leurs formulaires complets
sur une seule page très longue, sans adresse ni téléphone par arrêt, sans
bouton « Appeler », avec les allocations de tous les livreurs et de tous les
jours ; une livraison partielle (produit manquant / abîmé) n'avait pas de
parcours — le livreur devait soit tout confirmer, soit signaler un problème
qui bloquait la livraison ; la caisse n'avait pas de remise des espèces à
l'admin ; l'historique était figé (graine EXEMPLE) et la tournée terminée
disparaissait ; le livreur n'avait pas de guide de première ouverture.

**Décision :** améliorations de développement 0.6.0, dans la copie de travail
`koroboro-boutiki-livreur-060-staging` (arbre 0.5.0 vérifié, main 3bdac08).
Aucun upload GitHub, aucune PR — la mise en ligne attend la revue d'Issa
(et la vérification du travail de Claude sur le repo).

- **Tournée : liste compacte + détail d'arrêt (L01/L02)** : un arrêt à la
  fois — la liste montre le statut, le montant et l'adresse ; le détail
  s'ouvre au tap (« Ouvrir l'arrêt » / « Voir le détail ») avec les
  produits, l'encaissement et le signalement. Barre de progression
  (« X arrêt(s) sur Y livré(s) ») et pastille « Prochain arrêt » sur le
  premier arrêt non résolu. Total de la tournée affiché en grand.
- **Adresse + téléphone + « Appeler » (L01)** : chaque boutique a une
  adresse descriptive EXEMPLE (`Boutique.adresse` — « Près du marché de… »)
  affichée sur l'arrêt, et un lien `tel:+223…` vers son téléphone EXEMPLE.
- **Allocations filtrées** : le livreur ne voit que SES allocations, pour
  la tournée du jour (même livreur, même jour) — plus celles des autres
  livreurs ni des autres jours.
- **Livraison partielle (L02/L06)** : chaque produit est vérifié
  (Livré / Manquant / Abîmé, bouton « Tout livré ») ; seuls les produits
  livrés sont encaissés (valeur livrée = Σ prix × quantité des lignes
  livrées) ; un signalement part automatiquement à l'admin pour les
  produits non livrés (motif « Produit manquant » ou « Colis abîmé »).
  Charge `livraison` : `montantEncaisse` = valeur livrée et
  `motifEcart` = « Produit manquant » par défaut (requis côté serveur
  quand le montant diffère du total) — la règle 422 existante est
  respectée, aucun changement serveur.
- **Signalement en grandes cartes (L03)** : les 8 motifs sont des boutons
  à toucher (plus de menu déroulant), avec la précision en texte.
  Photo : toujours impossible dans cette maquette (prise de photo avec
  l'appareil = phase suivante).
- **Caisse : remise des espèces (L02)** : bouton « J'ai remis les espèces
  à l'admin » avec le montant, le reste à remettre et l'historique des
  remises du jour. Action locale `remise_caisse` (sans charge serveur —
  aucun endpoint de remise côté serveur) ; la remise n'est visible que
  sur ce téléphone tant qu'il n'y a pas de serveur hébergé.
- **Historique réel (L04)** : la tournée terminée est archivée
  (`tourneesPassees` dans l'état local, persisté) et apparaît dans
  l'historique avec son détail (arrêts, montants, problèmes) ; total du
  mois en haut ; détail d'une tournée au tap.
- **Guide du livreur** : 3 écrans à la première ouverture (tournée,
  livrer/encaisser, signaler/remettre), re-voyable depuis l'onglet
  « File » (« Revoir le guide du livreur »).
- **Garanties** : « Commandes par boutique » conservée ; un seul bouton
  « Se déconnecter » ; le livreur ne voit toujours ni les prix d'achat,
  ni les marges, ni les cahiers de crédit ; paiements simulés étiquetés ;
  démo hors ligne inchangée.
- **Tests** : mobile 109/109 (97 de base + 12 nouveaux), serveur 44/44
  (43 de base + 1 nouveau : livraison partielle acceptée côté serveur),
  build web 0 erreur.
- **Version** : 0.6.0, versionCode 9. Tag de release prévu : `v0.6.0-android`
  (après revue d'Issa).

## D33 — Design v2 « Comptoir » — PARTIE A : thème + coque app, boutiquier 0.7.0 (2026-12-08, demande d'Issa)

**Contexte :** le redesign boutiquier v2 PRO (« Comptoir ») a été livré comme
prototype interactif (`koroboro-boutiki-boutiquier-design/prototype-v2.html`,
DESIGN-SYSTEM.md §12, ANALYSE-ET-PROPOSITION.md §8) : Plus Jakarta Sans,
fond Mali animé, zone sûre corrigée, bottom sheets, nouvelles classes de
composants. La PARTIE A porte le thème et la coque dans l'app ; la PARTIE B
(écrans boutiquier, autre agent, en parallèle) utilise les classes définies
ici telles quelles. Arbre de travail `koroboro-boutiki-design-v2-070-staging`
(copie 0.6.0 livreur). Aucun upload GitHub, aucune PR — la mise en ligne
attend la revue d'Issa (et la vérification du travail de Claude sur le repo).

**Décision :** implémentation 0.7.0, thème + coque seulement — aucun écran
`apps/mobile/src/screens/*.tsx` touché, aucun changement `server/`, aucun
test modifié.

- **Police** : `plus-jakarta-sans.woff2` (27 Ko, embarqué, hors ligne)
  copié dans `apps/mobile/public/fonts/`, `@font-face` dans `theme.css`
  (url `/fonts/plus-jakarta-sans.woff2`). Police scopée à
  `.espace-boutiquier` : l'admin D30, le livreur et l'animateur gardent la
  police système. Chiffres tabulaires (`tabular-nums`) sur montants et
  quantités ; fond papier `#FBF8F1` sous `.espace-boutiquier`.
- **Tokens v2** (scopés boutiquier) : `--papier #FBF8F1`, `--or #D97706`,
  `--vert-doux #F0FDF4`, 4 ombres (`--ombre`, `--ombre-md`, `--ombre-forte`,
  `--ombre-flottante`), rayons `--r-lg 26px` / `--r-sm 12px`.
- **Contrat de classes** (nouvelles, pour la PARTIE B) : `.tiroir`,
  `.tiroir-montant`, `.carte-matin`, `.carte-matin-numero`, `.jauge`,
  `.jauge-remplissage`, `.jauge-ok`, `.jauge-ambre`, `.jauge-rouge`,
  `.grille-tuiles`, `.tuile`, `.tuile-choisie`, `.compteur`, `.compteur-btn`,
  `.compteur-valeur`, `.actions-rapides`, `.action-rapide`, `.feuille`,
  `.voile`, `.feuille-poignee`, `.etat-vide`, `.toast`, `.pastille-nouveau`
  (bordure pointillée or), `.bandeau-simulation` (noir/or), `.code-cases`,
  `.code-case`, `.carte-client`, `.avatar-client`, `.panier-collant`,
  `.progression`, `.barre-progression`, `.gros-caracteres` (corps 18 px,
  titres 29 px, boutons 19 px). Toutes définies ; les formes imbriquées du
  prototype (`.tiroir .montant`, `.tuile.choisie`, `.compteur button`,
  `.code-chiffres input`…) sont stylées aussi, en alias.
- **Zone sûre (bug v2, ANALYSE §8.1)** : le prototype corrigeait le bug avec
  une barre de statut simulée de 48 px en flux normal dans son cadre
  téléphone — impossible dans la vraie app, qui n'a pas de fausse barre.
  Ici `.entete-app` prend `padding-top: calc(10px +
  env(safe-area-inset-top, 0px))` ; `index.html` a déjà
  `viewport-fit=cover`. Sur un appareil sans encoche l'inset vaut 0 et le
  10 px de respiration reste ; rien ne peut passer sous la barre de statut
  du système.
- **Fond Mali (ANALYSE §8.2)** : les 3 couches SVG data-URI du prototype
  (bogolan losanges verts, indigo vagues bleues, Dogon zigzags ocre,
  opacité ~7 %) sont reprises à l'identique, mais en `position: fixed` sur
  la fenêtre (le prototype les avait en `absolute` dans le cadre 390×824) ;
  2 médaillons (`.medaillon`, rotation 140 s / 170 s), lueur ambre/indigo,
  dérive lente 70–95 s, frise bogolan 26 s. Parallaxe au scroll (facteurs
  0,05 / 0,10 / 0,15, `requestAnimationFrame`, `transform` uniquement) et
  onde dorée au tap (`.onde`, 0,7 s, `pointerdown`) — rendus seulement quand
  `role === 'boutiquier'`. `prefers-reduced-motion` coupe tout. Les cartes
  restent blanches et opaques.
- **En-tête cliquable** : logo + nom ramènent à l'accueil du rôle
  (`setOnglet('accueil')` + `setDetail(null)`), tous rôles.
- **Déconnexion en bottom sheet** : nouveau composant `Feuille` dans
  `components/ui.tsx` (voile + feuille + poignée, « Oui, se déconnecter »
  rouge + « Annuler ») ; le bouton du pied (texte « Se déconnecter »
  inchangé) ouvre la feuille, la confirmation appelle la déconnexion
  existante. Un seul bouton « Se déconnecter » dans le pied (D27 conservé).
- **Gros caractères** : `main.tsx` applique `gros-caracteres` sur
  `document.documentElement` au démarrage si `localStorage
  'koroboro-gros-caracteres' === '1'` (réglage posé par « Ma boutique »,
  PARTIE B).
- **Écarts au contrat de classes** : `.panier-collant` et `.progression` /
  `.barre-progression` n'existent pas dans le prototype (le prototype
  montre le récapitulatif du panier en carte verte en bas de l'écran panier
  et utilise `.barre-progres` + `<i>`) — ils sont définis ici dans le même
  langage visuel (panier collant vert, piste 8 px) ; `.pastille-nouveau`
  utilise une bordure pointillée or `#D97706` (le prototype mettait
  `#92400e`) ; les médaillons/lueur/onde du prototype s'appelaient
  `.fm-medaillon` / `.fm-lueur` / `.ondes` — les noms du contrat
  (`.medaillon`, `.lueur`, `.onde`) sont utilisés, les anciens noms restent
  en alias CSS. La « respiration » du fond au changement d'écran (`.respire`,
  950 ms) est définie en CSS mais non déclenchée (PARTIE B, si besoin).
- **Garanties** : aucune classe existante renommée ; styles admin
  (`.espace-admin`), livreur, animateur inchangés ; démo hors ligne
  inchangée ; paiements simulés étiquetés.
- **Tests** : typecheck `tsc --noEmit` 0 erreur (les tests existants ne
  sont pas modifiés ; le build final est fait par le parent).
- **Version** : 0.7.0, versionCode 10. Tag de release prévu : `v0.7.0-android`
  (après revue d'Issa).

## D34 — Plateforme Admin : tableau de bord réseau façon SerQ (2026-12-08, demande d'Issa)

Demande d'Issa (message + image de référence SerQ, 2026-12-08) : retravailler
la plateforme admin en parallèle — plus de fonctionnalités et de capacités
pour gérer et visualiser facilement, et une amélioration considérable de
l'interface comme celle de l'image (dashboard SerQ : navigation latérale,
cartes KPI avec tendances, graphique de tendances, donut, filtres, tableaux
propres ; app mobile avec hero, catégories, navigation basse à bouton
central). Instruction générale d'Issa : « Ajoutez tout ce qui est logique,
normal et opérable » — ne pas bloquer sur les choix en attente ; les vraies
informations (vrais noms, produits, prix) seront collectées plus tard.

- **Tableau de bord réseau (nouveau)** : filtre par quartier (Tous /
  Kalaban Coura / Sébénikoro / Badalabougou) en puces sous le titre — tout
  le tableau de bord suit le filtre (KPI, « Commandes par boutique »,
  anneau « Santé du stock », section « Ventes & stock », alertes). Le
  filtre ne fait que découper les mêmes données EXEMPLE.
- **KPI repensés façon SerQ** : pastille icône, valeur 26 px, liseré coloré
  par ton (vert / or / rouge / bleu) ; 2 nouvelles cartes : « Ventes 14 j
  — Total réseau » (FCFA + unités) et « Crédit clients dû » (total réseau
  + nombre de clients). Les 5 KPI existants sont conservés.
- **Nouvelle section « Vue réseau »** (composant `VueReseauAdmin`,
  helpers purs `lib/tableau-bord-admin.ts`) : donut « Ventes par type de
  produit — 14 jours » (SVG, même patron que l'anneau), barre empilée
  « Commandes par statut » (7 statuts, légende avec effectifs),
  classement « Top boutiques » (ventes 14 j, rang 1/2/3 doré), bouton
  « Partager le récapitulatif réseau » (texte court à copier pour
  WhatsApp, mêmes chiffres que le tableau de bord — pas d'envoi direct,
  comme le bon de préparation).
- **Cartes de pilotage** (composant `CartesPilotageAdmin`) : tournée du
  jour (arrêts livrés/total, montants), crédit clients (total réseau, plus
  gros dû), équipe terrain (visites animateur à faire, diagnostics
  remontés) — avec boutons vers Tournées, Finances, Notifications.
- **Bouton d'action central « + »** dans la navigation basse admin
  (façon « Quick Book » SerQ, cercle or surélevé, admin seulement) : ouvre
  directement le formulaire « Ajouter un produit » (même intention que le
  raccourci du tableau de bord, 0.5.0).
- **Bouton « Voir les dossiers en attente »** dans « À traiter
  aujourd'hui » quand une boutique est en attente (B112).
- **Décision d'Issa (2026-12-08)** : les produits « Nouveau » restent
  commandables (comportement inchangé de l'app ; le prototype disait
  qu'ils ne se commandent pas — tranché par Issa en faveur de la
  commande).
- **Correction** : id de tournée en double corrigé — tournée du jour
  `T-2026-12-12` (Samedi 12 déc. 2026), tournée passée `T-2026-12-05` ;
  le test d'archive attend désormais `T-2026-12-12`.
- **Choix notés (instruction « logique, normal et opérable »)** : pas de
  filtre de période 7 j / 30 j — les données EXEMPLE ne couvrent que
  14 jours, une tendance hebdomadaire serait inventée ; pas de recherche
  dans l'onglet Boutiques (5 boutiques seulement — le filtre quartier du
  tableau de bord suffit) ; le donut par type et le classement utilisent
  les ventes 14 j existantes, aucune donnée nouvelle.
- **Garanties** : identité D30 conservée (bandeau vert + « ESPACE ADMIN »
  doré, frise bogolan, papier chaud) ; « Commandes par boutique » par
  boutique conservée ; le seul total réseau s'appelle « Total réseau » ;
  un seul bouton « Se déconnecter » ; démo hors ligne inchangée ;
  paiements simulés étiquetés ; admin, livreur, animateur et boutiquier
  hors tableau de bord inchangés (le bouton central est admin seulement).
- **Tests** : mobile 124/124 (117 + 7 nouveaux : helpers, vue réseau,
  filtre quartier, récapitulatif, bouton central), serveur 44/44, build
  web 0 erreur.
- **Version** : 0.8.0, versionCode 11. Tag de release prévu : `v0.8.0-android`
  (après revue d'Issa).

## D35 — Paiements + promotions (2026-12-08, demande d'Issa)

Demande d'Issa (2026-12-08) : intégrer les moyens de paiement sur chaque
opération qui en demande ; donner au boutiquier l'option d'enregistrer sa
carte bancaire et ses comptes Orange Money, Mobicash, Wave ; l'admin doit
avoir un accès sécurisé à ces informations enregistrées (masquées) et
recevoir les paiements de commandes sur le compte de l'entreprise ;
enregistrer toutes les transactions en détail et de façon sécurisée ;
promotions sur les produits, choisies par l'admin et visibles dans les
listes de commande. Architecture complète : `PAIEMENTS-ARCHITECTURE.md`.

- **Promotions (moteur)** : l'admin crée une promotion (produit, remise
  en % de 1 à 90 ou montant fixe ≥ 100 FCFA et inférieur au prix, période
  de validité) ; elle s'applique au catalogue, au panier et à la
  confirmation. Le serveur recalcule les prix remisés à la création de la
  commande (source de vérité) et stocke sous-total, remise et promotions
  appliquées ; le minimum de commande (20 000 FCFA, EXEMPLE) s'applique
  au total remisé. La plus grosse remise gagne en cas de chevauchement ;
  un produit n'est jamais gratuit (remise fixe < prix, prix final ≥ 1).
- **Moyens de paiement enregistrés** : le boutiquier enregistre Orange
  Money, Moov Money, Wave (numéro malien à 8 chiffres) et carte bancaire
  (Luhn, réseau Visa/Mastercard détecté, expiration MM/AA ; **jamais de
  CVV ni de code PIN demandé**). Seul l'affichage masqué est conservé
  (`+223 ••• •• 01`, carte `•••• 1234`) : le numéro complet n'entre
  jamais dans l'app, la base ni la file de synchro ; le serveur refuse
  toute donnée brute (numéro, PIN, CVV) avec 422, et le schéma ne
  possède aucune colonne pour la stocker. La tokenisation carte reste
  côté prestataire de paiement, en production seulement.
- **Vue admin « Paiements & registre »** : moyens enregistrés par
  boutique (masqués), vue de règlement (totaux reçus par moyen et par
  boutique), registre des transactions (référence, type, boutique,
  moyen, montant, statut, horodatage, journal d'audit). Références :
  `TRX-<commandeId>` (paiement de commande), `TRX-LIV-<commandeId>`
  (encaissement à la livraison), `TRX-RC-<id>` (remise d'espèces),
  `TRX-RMB-<id>` (remboursement de crédit). Le journal s'enrichit à
  chaque étape (création puis initiation du paiement) sans doublon.
- **Carte bancaire, 5ᵉ moyen** : ajoutée partout (commande, paiement,
  livraison, finances admin) derrière l'adaptateur de simulation,
  étiquetée SIMULATION comme les autres moyens.
- **Confidentialité (APDP)** : le registre ne porte jamais de nom de
  client — le cahier de crédit reste 100 % privé (boutique + montant
  seulement) ; le remboursement de crédit est tracé sans nom.
- **Promotions admin local-first (écart délibéré, à valider par Issa)** :
  contrairement à la règle stricte « admin en ligne seulement » appliquée
  aux coûts, la création d'une promotion est d'abord locale (la démo
  fonctionne sans serveur) puis poussée au serveur au mieux (best-effort
  POST/PATCH, avec une note si le serveur ne répond pas). Le serveur
  reste la source de vérité au moment de la commande.
- **Recommandation fournisseurs (recherche vérifiée, voir
  `PAIEMENTS-ARCHITECTURE.md`)** : **CinetPay en premier** (Orange +
  Moov + carte en une seule intégration), puis Wave direct (ou Kori si
  ses frais sont compétitifs), puis Orange direct, Moov direct en
  dernier (aucun portail développeur public trouvé). Aucune clé réelle
  n'est inventée : les appels réels restent derrière le fournisseur
  « simulé » étiqueté SIMULATION tant qu'Issa n'a pas fourni les comptes
  marchands et les clés.
- **Tests** : mobile 145/145 (124 + 21 nouveaux : moteur de promotions,
  masquage/Luhn, enregistrement masqué, registre, écrans admin),
  serveur 52/52 (44 + 8 nouveaux : promotions CRUD + validation,
  moyens masqués + 422, carte SIMULATION, registre, pull promotions),
  build web 0 erreur.
- **Version** : 0.9.0, versionCode 12. Tag de release prévu :
  `v0.9.0-android` (après revue d'Issa).

## D36 — Page détail produit boutiquier (0.9.0, 2026-12-08, bug signalé par Issa + graphique hebdo)

- **Bug** : dans « Mon inventaire », « Voir le détail » ne semblait rien ouvrir. Cause : le bouton mettait à jour un état local et `<DetailInventaire>` était rendu EN LIGNE à la fin de la liste des produits — sur téléphone le panneau apparaissait tout en bas, invisible sans faire défiler toute la liste. Capture d'Issa : cartes Thé Achoura, Huile Dinor 20 L, Lait Nido 2,5 kg.
- **Correction** : « Voir le détail » (carte ou bouton) ouvre une VRAIE PAGE plein écran (`detail-produit`, même patron que les vues de détail B09/B14/B16/B20–B26, bouton « ← Retour à l'inventaire ») ; le panneau en ligne est supprimé.
- **Contenu de la page** : stock actuel (quantité, jauge, jours restants, quantité suggérée, péremption, seuils) ; ventes (aujourd'hui, 14 jours, quantité restante) ; achat (dernières commandes du produit : n°, date, quantité, prix unitaire, total, grossiste, statut, paiement) ; livraison (trace : commande → livreur + statut + date, réceptions avec date) ; graphique « Ventes par semaine » (8 semaines, barres verticales CSS seules, même langage que les graphiques admin, semaine en cours en or, semaine la plus forte, tendance hausse/baisse/stable).
- **Graphique hebdo — honnêteté des données** : les données EXEMPLE ne contiennent pas de relevés hebdomadaires bruts. La répartition est une ESTIMATION déterministe calculée à partir des ventes 14 jours (`ventesHebdoPour`, data/admin.ts), étiquetée comme telle à l'écran ; les 2 dernières semaines totalisent exactement les ventes 14 jours, donc le graphique est cohérent avec les chiffres de la page. D34 rappelait qu'une tendance hebdomadaire serait inventée : ici elle est affichée comme estimation, jamais comme des relevés réels (demande explicite d'Issa).
- **Tous les produits, y compris les nouveaux (précision d'Issa)** : rien n'est codé en dur par produit — tout est calculé à partir des données du magasin pour le produit affiché. Un produit ajouté par l'admin depuis l'interface a sa page détail fonctionnelle dès sa création : état vide propre (« Aucune vente enregistrée pour le moment », graphique à 0, stock = stock de départ alloué ou 0, pastille « Nouveau ») ; les chiffres se remplissent au fur et à mesure des ventes et réceptions. Le helper retourne que des 0 quand les ventes 14 jours valent 0 (le décalage des semaines 1–6 ne crée jamais de ventes à partir de rien).
- **Montants** : la liste de l'inventaire reste en quantités seules ; la page détail montre aussi les montants de SES propres achats (commandes passées : prix unitaire, total), demandés par Issa.
- **Tests** : mobile 129/129 (124 + 5 nouveaux : helper hebdo et cohérence 14 j, navigation « Voir le détail » sans panneau en ligne, page détail P02 avec graphique, achat + livraison P01, produit admin à l'état vide), serveur inchangé, build web 0 erreur.
- **Version** : 0.9.0, versionCode 12. Tag de release prévu : `v0.9.0-android` (après revue d'Issa).

## D37 — Sécurité 0.9.0 (2026-12-08, demande d'Issa : « résous tous les problèmes de vulnérabilité »)

- **Code 1234 interdit en production** : le code de démonstration, documenté publiquement, ne fonctionne jamais quand `NODE_ENV=production` (refus 401 générique sur `/api/auth/verifier-code` et `/api/auth/login`). En production, les codes doivent être des codes à usage unique émis par SMS — le seed 1234 ne doit jamais être un code réel.
- **Hachage des codes en scrypt** : `hashCode()` produit désormais `scrypt:<sel aléatoire>:<dérivé>` (Node `crypto.scryptSync`, sel 16 o par compte). Les anciens hachés sha256 à sel fixe (bases de développement) restent acceptés et sont migrés vers scrypt à la première connexion réussie.
- **Secret de session** : `KOROBORO_SESSION_SECRET` doit faire 32 caractères au moins en production (erreur au démarrage sinon) ; en dev, le secret fixe documenté reste accepté.
- **Limitation de débit** : `/api/auth/*` — 10 tentatives / 15 min par identifiant (le code n'a que 4 chiffres) ; API — 600 appels / 15 min par adresse. En mémoire, par instance (désactivée en test) ; un déploiement multi-instances exigera un limiteur partagé (Redis).
- **En-têtes de sécurité** : `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, `Cross-Origin-Resource-Policy`, CSP `default-src 'none'` ; `X-Powered-By` désactivé ; CORS à liste blanche (origines Capacitor + dev local + `KOROBORO_CORS_ORIGINS`) ; corps JSON limité à 200 Ko ; JSON mal formé -> 400 JSON (jamais de page HTML).
- **Catalogue authentifié** : `GET /api/produits` et `GET /api/prix` exigent désormais une session (n'importe quel rôle) — ils étaient servis aux anonymes.
- **Livreur cloisonné** : `GET /api/commandes`, `GET /api/commandes/:id`, `GET /api/tournees`, `GET /api/paiements/:id` et le `pull` de synchro ne montrent au livreur que ses propres tournées (par son nom) — avant, il listait toutes les commandes et toutes les tournées du réseau.
- **Animateur sans quartier ne voit rien** : boutiques, visites, diagnostics, commandes et `pull` renvoient `[]` au lieu de tout le réseau ; `GET /api/diagnostics?boutiqueId=` ne lève plus le filtre quartier (403 hors quartier).
- **Synchro : rôles manquants ajoutés** : `livraison` = livreur ou admin ; `visite` = animateur (son quartier) ou admin ; `signalement` = livreur seul ; `diagnostic` = contrôle quartier aussi côté synchro (il n'existait que côté REST). `moyen` d'encaissement validé contre la liste fermée (avant, un cast sans contrôle terminait en 500).
- **Retour idempotent vérifié** : une commande retrouvée par `id` ou `idempotenceKey` n'est renvoyée que si elle appartient à la boutique qui commande (403 sinon) — un boutiquier ne lit plus la commande d'une autre boutique en devinant son identifiant.
- **Validation et bornes** : lignes de commande validées (produit, quantité entière 1–100 000, sans doublon, moyen fermé, total plafonné à 100 000 000 FCFA) ; bornes sur quantités, montants de crédit (10 000 000 FCFA), prix (plafond), longueurs de textes (nom 120, note/message 500, titre 120) ; produit vérifié avant un mouvement de stock (404 au lieu de 500) ; types de signalement normalisés (codes historiques `CLIENT_ABSENT`… -> libellés français).
- **Notifications** : une notification ciblée par rôle ne se montre qu'à ce rôle (avant, la boutique correspondante suffisait) ; on ne marque lue que ses propres notifications.
- **Démo locale verrouillée** : quand une URL d'API est configurée (`VITE_API_URL` au build), le repli démo hors ligne (code 1234) est interdit et le code n'est plus affiché à l'écran — sinon n'importe qui ouvrirait n'importe quel rôle hors ligne avec le code public, serveur hébergé ou pas. Sans serveur configuré (APK de démonstration actuelle), le comportement est inchangé.
- **Android** : `android:allowBackup="false"` (le token de session ne part plus en sauvegarde système) et `android:usesCleartextTraffic="false"` explicite (targetSdk 35 l'interdisait déjà par défaut).
- **WebView** : méta CSP dans `index.html` (`default-src 'self'`, `frame-src 'none'`, `object-src 'none'`, `connect-src` ouvert en http/https car l'URL du serveur n'est connue qu'au build).
- **Token en clair dans le localStorage** : limite connue, documentée dans le code (`lib/store.ts`) — la WebView Capacitor est cloisonnée à l'app et la sauvegarde est désactivée, mais ce n'est pas un coffre chiffré. Durcissement prévu : `@capacitor/secure-storage` (Keystore/Keychain), avant le premier déploiement avec des données réelles.
- **Dépendances** : `npm audit` bloqué dans la VM (endpoint refusé par la politique du registre) ; vérifié par `npm outdated` : tout est à la version « Wanted » (Express 4.22.3, Vite 6.4.6, React 19.3.1, Prisma 6.19.3). Montées majeures notées, non faites ici (Express 5, Prisma 7, Capacitor 9, Vite 8 — migrations à planifier séparément).
- **Tests** : mobile 128/128 (124 + 4 nouveaux : garde démo, wa.me, CSP, manifeste), serveur 57/57 (44 + 13 nouveaux : `tests/securite.test.ts`), build web 0 erreur. Détail : `VERIFICATION-090-SECURITE.md`.
- **Version** : 0.9.0, versionCode 12. Tag de release prévu : `v0.9.0-android` (après revue d'Issa et fusion des trois chantiers 0.9.0 : paiements, détail produit, sécurité).
- **Reste à faire côté Issa** : secret `KOROBORO_SESSION_SECRET` (32 caractères au moins) et `KOROBORO_CORS_ORIGINS` à définir sur le serveur hébergé ; keystore de release pour signer l'APK autrement qu'en debug ; `@capacitor/secure-storage` avant les données réelles ; comptes marchands et clés opérateurs pour les paiements réels (chantier séparé).

## D38 — Préparation iOS 0.9.0 (2026-12-08, demande d'Issa : « travailler aussi pour la version iOS »)

- **Constat** : le projet natif iOS existait (`apps/mobile/ios/`, Capacitor 7.4.0)
  mais n'avait jamais été aligné sur les versions Android : `MARKETING_VERSION`
  1.0 et `CURRENT_PROJECT_VERSION` 1 depuis le début, aucun schéma Xcode
  partagé (`xcodebuild -scheme App` impossible), icônes en RGBA (Apple
  refuse une icône App Store 1024 avec canal alpha), région `en`.
- **Corrections** : versions iOS 0.9.0 / build 12 (Debug + Release) ;
  11 PNG AppIcon aplatis en RGB, pixels strictement identiques (alpha 255
  partout, vérifié) — badge KB officiel complet, rien de coupé, identique
  à `resources/icon.png` ; schéma `App.xcscheme` créé (cible App,
  `504EC3031FED79650016851F`) ; région `fr` dans `Info.plist` ;
  `package.json` mobile 0.8.0 → 0.9.0.
- **Vérifié** : bundle id `com.koroboro.boutiki` ; cible iOS 14.0 (minimum
  Capacitor 7) ; iPhone + iPad ; `capacitor.config.ts` cohérent (webDir
  dist, fond `#14532d`) ; Splash.imageset + LaunchScreen présents ;
  **aucune permission** demandée dans Info.plist (ni caméra, ni micro, ni
  localisation, ni contacts — l'appareil photo viendra avec une phase
  ultérieure, il faudra alors ajouter `NSCameraUsageDescription`) ;
  `npx cap sync ios` testé sous Linux (assets copiés, config régénérée,
  `pod install` et nettoyage Xcode ignorés faute de CocoaPods/Xcode) ;
  `npm run build` 0 erreur (avertissement chunk > 500 Ko pré-existant).
- **Workflow CI iOS** : `.github/workflows/ios.yml` (runner macOS, build
  simulateur non signé, `CODE_SIGNING_ALLOWED=NO`, aucun secret) —
  déclenchement manuel ou tag `v*`. Il détecte les erreurs de compilation
  iOS ; il ne produit PAS d'IPA. Non déclenché (pas de push GitHub).
- **Limite honnête** : pas de Mac/Xcode sur la machine Linux — le build
  iOS réel n'a pas pu être vérifié localement ; la CI macOS le vérifiera
  au premier déclenchement. Aucun IPA, aucun test TestFlight possible
  avant le compte Apple Developer d'Issa (99 $/an). Checklist exacte
  dans `IOS-README.md`.
- **Périmètre** : aucune modification Android, aucune fonctionnalité
  (paiements, détail, sécurité : autres chantiers 0.9.0, fusionnés
  séparément). Le code web étant partagé, les fonctionnalités 0.9.0
  s'appliquent à iOS automatiquement une fois fusionnées.
- **Tests** : mobile 124/124 (base 0.8.0), build web 0 erreur.
- **Version** : 0.9.0, build iOS 12. Tag de release iOS prévu :
  `v0.9.0-ios` (après revue d'Issa, déclenche le workflow simulateur).

## D39 — Circuit livreur 0.9.0 : commande → livraison compatible entre Boutiquier, Admin et Livreur (2026-12-08, demande d'Issa)

- **Contexte** : Issa veut que la plateforme Livreur reçoive les commandes du boutiquier et les livre, à travers la plateforme Admin — un flux complet et opérable « comme un vrai business », avec carte GPS du Mali, messagerie entre les trois rôles, et une interface livreur claire (modèle Uber Eats pour le flux et la lisibilité seulement ; l'environnement, c'est le Mali).
- **Audit (12 manques, voir `VERIFICATION-090-LIVREUR.md` §1)** : pas de modèle de statut partagé ; validation admin locale seulement ; pas d'assignation au livreur (nom en texte libre, tournées locales) ; livreur sans acceptation/refus ni retrait ; livraison partielle invisible (statut « livrée ») ; pas d'échec de livraison ni replanification ; réception boutiquier écrasée par le tirage ; caisse non rapprochée ; pas de carte GPS ; pas de messagerie ; pas de pilotage des livraisons ; pas de règles d'assignation.
- **Modèle de statut PARTAGÉ** (`lib/circuit.ts`, `data/seed.ts`, serveur `StatutCommande`) : envoyée → validée par l'admin → préparée → assignée au livreur → acceptée → en livraison → livrée / livrée (partielle) / échec de livraison → confirmée (réception boutiquier). Mêmes libellés partout (`libelleStatut`, `tonStatut`) : boutiquier, admin et livreur lisent le même mot ; frise boutiquier en 5 étapes (Envoyée → Reçue par Koroboro → Assignée au livreur → En route → Livrée).
- **Circuit complet** : validation admin (en_attente → confirmee, action `commande_validee` en file, au lieu de « En route » en local) ; préparation (confirmee → preparee) ; assignation admin avec règles (livreur disponible, quartier couvert, charge < 8 arrêts — `livreursEligibles`, raison affichée quand inéligible) ; file de réception livreur (accepter / refuser avec motif, retour à l'admin) ; retrait au stock central (acceptee → en_route, jambe 1) ; livraison totale/partielle (partielle → `livree_partielle`, jamais « livrée » trompeuse) ; échec structuré (5 motifs : Client absent / Adresse introuvable / Refus de réception / Boutique fermée / Autre) + replanification admin (echec → confirmee) ; confirmation boutiquier (réception) ; règlement des espèces (remise de caisse + rapprochement attendu/encaissé/remis/à rapprocher dans le pilotage admin).
- **Offline** : chaque transition met en file une action avec charge (FIFO idempotente, `idempotenceKey`) — une livraison faite hors ligne remonte dès le retour du réseau, sans doublon. Deux protections au tirage : la réception locale survit (`receptionnee` ne redevient pas « livrée ») et une commande avec une action du circuit en file garde son statut local tant que l'action n'est pas partie. Messages idempotents par `messageId`, fusion sans doublon (par id, puis par commande + auteur + texte).
- **Carte GPS du Mali** : Leaflet + tuiles OpenStreetMap (libre, sans clé API), centrée sur Bamako (12.6392, -8.0029) ; arrêts numérotés de la tournée, position du livreur (EXEMPLE), itinéraire tracé à vol d'oiseau (EXEMPLE) + heure estimée d'arrivée (25 km/h en ville, min 5 min) ; adresse cliquable → itinéraire dans l'app + bouton « Ouvrir la navigation » (lien Google Maps standard, sans clé). Hors ligne : repli propre — liste des arrêts avec quartier + repère + téléphone + « Appeler ».
- **Messagerie** : fil par livraison (livreur ↔ admin ↔ boutiquier de la commande), horodatée, 500 caractères max, dans la file offline ; visible par les trois rôles concernés (pull filtré par rôle côté serveur, `MessageLivraison`).
- **Design livreur (Uber Eats, flux et clarté seulement)** : une commande = une grande carte (boutique, quartier + repère + téléphone, résumé des articles, montant à encaisser, statut, une seule action principale à la fois) ; deux jambes visibles (retrait stock central → livraison boutique) ; gains du jour sur la tournée. Adresses maliennes : quartier + repère + téléphone, bouton « Appeler » à portée ; tout en français, FCFA, Orange Money / Moov / Wave / espèces ; aucune adresse, devise ou repère japonais/australien dans le circuit (voir `VERIFICATION-090-LIVREUR.md` § « Contexte Mali »).
- **Ce qui change pour les écrans existants** : validation admin ne met plus « En route » directement ; la validation en masse admin n'exige plus d'être en ligne (mise en file) ; le statut « livrée » d'une livraison partielle devient « livrée (partielle) » ; libellés de statut unifiés via `lib/circuit.ts` (`statutCommandeLabel`, `statutLabel`).
- **Ce qui ne change pas** : un seul bouton « Se déconnecter » rouge en pied de chaque écran ; numéros de commande par boutique ; jamais « Commandes du jour » ; règle d'or espèces/mobile money ; paiements simulés étiquetés (les comptes marchands réels attendent le chantier paiements) ; données EXEMPLE étiquetées, rien de réel inventé.
- **Tests** : voir `VERIFICATION-090-LIVREUR.md` § « Tests » (circuit complet nominal + partiel + échec + hors ligne, carte, messagerie, flux accepter → itinéraire → récupéré → livré).
- **Version** : 0.9.0, versionCode 12.

## D44 — Remise (discount) directement sur la fiche produit, 0.9.1 (2026-12-08, demande d'Issa)

- **Contexte** : sur le formulaire d'ajout de produit, Issa ne voit pas comment faire un discount par rapport au prix. Vérification : les promotions EXISTENT en 0.9.0 (D35) mais seulement dans une section séparée du tableau de bord admin (« Promotions » → « Créer une promotion ») ; le formulaire d'ajout/édition de produit ne porte aucun champ de remise (0 occurrence de promotion/promo/remise dans `AdminCatalogue.tsx`). Issa s'attend — à juste titre — à définir la remise directement sur le produit.
- **Un seul système, pas deux** : la remise de la fiche produit réutilise le moteur de promotions 0.9.0 — même modèle `Promotion`, mêmes règles (la plus grosse remise gagne, un produit ne devient jamais gratuit), même validation, même liste. La remise créée sur une fiche apparaît dans la section « Promotions » de l'admin, et une remise créée dans « Promotions » est visible et modifiable sur la fiche du produit.
- **Section « Promotion / remise »** (`screens/AdminCatalogue.tsx`, composant `SectionRemiseProduit`, helpers `lib/promotions.ts`) : à la CRÉATION et à l'ÉDITION — « Sans remise » / « Remise en % » / « Montant fixe (FCFA) », valeur, dates de validité (début / fin, facultatives : sans changement, la remise vaut 30 jours — aujourd'hui → +30 jours), aperçu en direct « Prix actuel : ~~22 500~~ → prix remisé : 20 250 FCFA · Promo −10 % ». À l'édition, la remise en vigueur est pré-remplie ; un changement la désactive et la remplace (note affichée), « Sans remise » la supprime.
- **Bornes élargies (demande d'Issa)** : remise en % de **1 à 99** (au lieu de 1–90), montant fixe **1 FCFA au moins et inférieur au prix** (au lieu de 100 FCFA au moins) — appliquées partout, dans les deux sens de création : `validerPromotion` (mobile) et `validerPromotionServeur` (serveur) partagent la règle ; libellés et docs mis à jour (`PAIEMENTS-ARCHITECTURE.md`, `docs/SYNC.md`, schéma Prisma — commentaire seul, aucune migration).
- **Affichage** : aperçu du formulaire de création (prix barré + pastille Promo) ; carte produit du catalogue admin (pastille « Promo −10 % » + prix barré sur le prix publié, `screens/Admin.tsx`) ; fiche détail boutiquier (nouvelle carte « Prix » avec prix barré + pastille + période, `screens/Inventaire.tsx`) ; catalogue boutiquier, panier et confirmation déjà couverts par le moteur 0.9.0 (vérifiés par les tests).
- **Synchro sans course** : la remise voyage dans la charge des actions de synchro — `promotion` dans l'action `produit` (créée avec le produit, dans la même action, après `creerProduit` qui publie le prix), `promotionAction` (`{mode: 'creer', promotion, desactiverId?}` ou `{mode: 'desactiver', promotionId}`) dans l'action `produit_modif` (`server/src/lib/sync.ts`). Création unique côté serveur : `creerPromotionServeur` (`lib/promotions.ts`, utilisé aussi par POST `/api/promotions` — même validation, même réponse), `upsert` par l'id mobile (`PR-…`) pour l'idempotence, désactivation vérifiée sur le produit (`desactiverPromotionServeur`). Un refus de la promotion est signalé en note sans faire échouer l'action (le produit reste créé).
- **Ce qui ne change pas** : le moteur de promotions (application, panier, recalcul serveur à la commande) ; la section « Promotions » de l'admin (mêmes règles, nouveaux libellés de bornes) ; le flux d'ajout de produit (récapitulatif + « Allouer le stock de départ ») ; un seul bouton « Se déconnecter » ; données EXEMPLE étiquetées, rien de réel inventé.
- **Tests** : mobile 185/185 (178 de base + 7 nouveaux D44 : helpers, création % + charge de synchro, remise invalide rejetée, édition remplacement + suppression, carte admin, fiche détail), serveur 77/77 (73 + 4 nouveaux : nouvelles bornes POST, synchro produit + remise sans doublon, remplacement puis suppression, remise invalide refusée en note), build web 0 erreur, `tsc` serveur propre. Détail : `VERIFICATION-091-REMISE-PRODUIT.md`.
- **Version** : 0.9.1, versionCode 13.

## Fusion 0.9.1 — corrections de cohérence entre les 5 chantiers (2026-12-08)

- **D40 + D42 (commandes graine)** : les commandes KB-2026-0144/0145 (D40) étaient
  assignées à « Livreur Exemple » ; à la fusion elles sont assignées à **Moussa Traoré**
  (livreur D42), pour qu'elles apparaissent dans SA file « Commandes reçues ». Les
  commandes KB-2026-0142 (Ibrahim Diallo) et KB-2026-0143 (Seydou Keïta) coexistent
  sans collision. Conséquence sur les chiffres du tableau de bord admin : **7 → 11
  commandes** (et non 9 comme indiqué dans les notes D40/D42 prises séparément) —
  B106 1 en cours, B109 **3 en cours** / 1 livrée, B112 2 en cours.
- **D43 + D44 (AdminCatalogue.tsx)** : la section « Promotion / remise » (D44) est
  insérée juste avant le champ « Ventes estimées », qui garde sa mise en évidence
  d'erreur D43 (`champ-erreur`).
- **Versions** : 0.9.1 / versionCode 13 / build iOS 13 partout (les 5 chantiers
  portaient les mêmes valeurs — aucun conflit réel).
- **Tests fusionnés** : voir `VERIFICATION-091-MERGE.md`.

## D45 — Carte d'information du produit refaite : classique et moderne, partout (2026-12-08, demande d'Issa, capture d'écran 0.9.0)

- **Contexte** : Issa envoie une capture du catalogue boutiquier 0.9.0 (Riz Gambiaka 50 kg, Huile Dinor 20 L) et demande de retravailler le design de la carte d'information du produit « sur chaque plateforme concernée », « très classique et moderne et recherché ». Défauts visibles sur la capture : hauteurs de cartes inégales (la carte Riz est beaucoup plus haute que la carte Huile), « l'unité » répété deux fois, « (EXEMPLE) » qui flotte seul au milieu de la carte, « À commander : 3 pour 7 jours » en orange gras qui se coupe sur deux lignes, compteur géant (boutons 56 px, chiffre 30 px) qui domine la carte, pastille Promo dans le flux de texte (4 lignes de prix).
- **Une seule grammaire visuelle (« carte produit v3 »), appliquée aux 4 surfaces** : catalogue boutiquier (tuile, `screens/Boutiquier.tsx`), catalogue admin (ligne, `screens/Admin.tsx` `PrixAdmin`), aperçu d'ajout de produit (`screens/AdminCatalogue.tsx` `.apercu-produit`), fiche détail boutiquier (carte « Prix », `screens/Inventaire.tsx` `DetailProduitInventaire`). Partout : prix final d'abord, prix barré ensuite (plus petit, muet) ; une seule mention « l'unité » ; texte « Promo −10 % » conservé partout (les 3 tests existants qui l'assertent passent sans changement).
- **Tuile boutiquier** : photo plus haute (128 px au lieu de 104), badges posés SUR la photo — « Promo −10 % » en haut à gauche (pilule vert foncé), « ◆ Nouveau » en haut à droite — jamais dans le flux de texte ; nom 15 px (2 lignes max), format en légende sous le nom (« Sac · Au kilo et au bol de mesure »), bloc prix sur une ligne avec retour propre (flex-wrap : le prix barré passe dessous si la carte est étroite), légende unique « l'unité · (EXEMPLE) », statut avec point de couleur (vert > 3 jours, ambre ≤ 3 jours, rouge ≤ 1 jour, gris « Pas encore en stock » — mêmes seuils que la jauge), pastille « À commander : 3 » (une ligne, sans « pour 7 jours » — la couverture 7 jours est déjà expliquée au-dessus de la grille), compteur compact épinglé en bas de la carte (`margin-top: auto`) pour que toutes les cartes d'une rangée s'alignent. Carte en flex colonne, hauteur 100 %.
- **Compteur + / − redessiné (point prioritaire d'Issa)** : les glyphes texte « − » / « + » flottait (le − remontait, le + paraissait petit). Remplacés par des **icônes SVG** (`components/ui.tsx` `IconePlus` / `IconeMoins` : trait net 2,5 px, viewBox 24×24, `stroke-linecap` rond), centrées par flexbox avec hauteur de ligne neutre (`line-height: 0`). Les deux boutons ont la même zone de touch, la même taille et le même alignement vertical — vérifié visuellement par capture d'écran (zoom ×2) : le − désactivé (quantité 0) reste centré et aligné avec le +. Variante compacte pour la carte : pilule unique, boutons 40 px, icône 20 px, teintée vert clair quand la quantité > 0. Le compteur géant (56 px, icône 26 px) reste inchangé partout ailleurs (comptage, vente, réception, stock) — mêmes libellés accessibles « Diminuer / Augmenter … », aucun test existant touché.
- **Catalogue admin** : même ordre de prix (final puis barré) ; pastille « Promo −10 % » conservée dans la rangée de pastilles (la vignette 52 px est trop petite pour un badge photo). **Aperçu d'ajout** : prix final puis barré, pastille Promo sur sa propre ligne sous le prix. **Fiche détail** : carte « Prix » avec grand prix final (22 px), prix barré ensuite, légende « l'unité » (sans répéter (EXEMPLE), déjà dans l'en-tête de la page).
- **Ce qui ne change pas** : les règles métier (prix, remises, stock, suggestions, « Nouveau » jusqu'à la première réception), le moteur de promotions, le panier, la confirmation de commande, un seul bouton « Se déconnecter », les données EXEMPLE étiquetées ; le design v2 « Comptoir » (fond Mali animé, en-tête safe-area, compteurs géants hors carte) reste en place.
- **Vérification visuelle** : maquette statique (même balisage, même `theme.css`) capturée en headless Chromium à 390 px (téléphone) + zoom ×2 des compteurs — voir `VERIFICATION-092-CARTE-PRODUIT.md`. La capture confirme : cartes alignées, badges lisibles, prix propre, + et − parfaitement centrés.
- **Tests** : mobile 219/219 (214 de base 0.9.1 + 5 nouveaux D45 : badge Promo sur la photo, prix final avant barré, une seule légende « l'unité », statut à point + pastille « À commander », icônes SVG des compteurs, carte admin, fiche détail), serveur 95/95 (inchangé), build web 0 erreur, `tsc` mobile + serveur propres, `cap sync ios` OK. Détail : `VERIFICATION-092-CARTE-PRODUIT.md`.
- **Version** : 0.9.2, versionCode 14, build iOS 14.

## D46 — Connexion, démarrage et inscription refaits : « comme une vraie app » (2026-12-08, demande d'Issa, priorité)

- **Contexte** : Issa demande de travailler sur l'interface de connexion « comme une vraie app et commun aux app quand on veut se connecter en tant admin, boutiquier, livreur ou animateur. Je veux un design pro de l'App. » Puis il élargit : « travaille BEAUCOUP sur tout ce côté : téléchargement/installation, login ET enregistrement d'un nouveau compte. Excellent UI/UX pro, c'est la priorité. » Enfin il confirme le modèle d'inscription : chaque nouveau compte boutiquier ou livreur créé par inscription DOIT apparaître chez l'admin (liste « Comptes en attente », toutes les informations saisies), l'admin vérifie puis APPROUVE (ou refuse avec motif obligatoire) ; sans approbation, pas de connexion (« Votre compte est en attente de vérification par l'admin ») ; après approbation, connexion normale ; le refus avec motif est visible par le demandeur. Même principe que la création admin D41, étendu à l'auto-inscription.
- **Connexion (design v3, `screens/Connexion.tsx`)** : hero vert profond avec logo dans un badge blanc + nom + slogan ; cartes de rôle avec icône SVG + nom + description (Admin, Ma boutique en pleine largeur, Livreur et Animateur en grille) ; indicateur « Étape 1 sur 2 / 2 sur 2 » ; carte de formulaire ; pastille « En ligne / Hors ligne » ; bouton « Connexion en cours… » pendant la vérification ; comptes de test restylés (lignes lisibles) ; pied de page « Version 0.9.3 — connexion et inscription ». Les libellés accessibles des cartes de rôle restent exactement les noms de rôle (aria-label) pour les tests et les lecteurs d'écran. **Aucun changement de comportement** : admin e-mail uniquement, boutique téléphone ou e-mail, livreur/animateur téléphone + code personnel ; les 3 comptes livreurs et leur isolement, « Connecté: {nom} », code démo 1234, rate limiting et sécurité D37 inchangés.
- **Première ouverture (`screens/Demarrage.tsx`, `App.tsx`)** : splash plein écran vert avec le logo (1,5 s) puis 3 écrans de présentation sobres — ce que fait l'app, pour qui, comment ça marche — avec « Passer », points de progression cliquables, « Suivant » / « Commencer ». La présentation n'apparaît qu'une fois (drapeau localStorage `koroboro-boutiki-presentation-vue-v1`), re-voyable depuis la connexion (« Revoir la présentation »). Le téléchargement passe par la page GitHub (hors périmètre — on ne peut pas la redessiner) ; tout ce que l'utilisateur voit dès la première ouverture de l'app installée est ici.
- **Inscription (`screens/Inscription.tsx`, `lib/store.ts`, `data/seed.ts`)** : boutiquier (nom, gérant, téléphone, quartier, repère, moyen de paiement par défaut — mêmes champs et mêmes règles que la création admin D41, « Espèces » proposé par défaut, numéro jeté après construction du libellé masqué) ; livreur / animateur (nom, téléphone, quartier). Pas d'auto-inscription admin. Envoi → demande `DemandeInscription` « en attente » + écran de confirmation « Demande envoyée ! » avec récapitulatif. Le compte créé par approbation : boutiquier = même création que `creerBoutiquier` (boutique + compte + moyen par défaut) puis intégration au réseau en une seule approbation ; livreur / animateur = compte terrain + code personnel à 4 chiffres attribué par l'admin (unique pour le rôle). Validation : une seule demande en attente par numéro, numéro déjà utilisé refusé, motif de refus ≥ 3 caractères obligatoire.
- **Côté admin (`screens/Admin.tsx`, `App.tsx`)** : section « Comptes en attente » (onglet caché `demandes`) — chaque demande affiche toutes les informations saisies (nom, téléphone, quartier, repère, moyen de paiement par défaut masqué pour le boutiquier), le champ code personnel (livreur/animateur), le champ motif de refus, boutons « Approuver » / « Refuser » (approbation en ligne uniquement, comme « Approuver et intégrer ») ; liste des demandes traitées avec statut et motif. Carte « Comptes en attente » dans le Menu admin (compteur) + notification admin pour chaque demande en attente. Côté connexion, un numéro en attente affiche « Votre compte est en attente de vérification par l'admin » et un numéro refusé affiche le motif, au lieu de « numéro inconnu ».
- **Guides par rôle restylés (`screens/Guide.tsx`)** : hero, carte d'étape, pastille numérotée, points de progression — contenu des étapes inchangé.
- **Correction découverte en D46 (latente depuis D41)** : la connexion boutiquier vérifie `boutique.statut === 'active'`, mais l'approbation admin ne mettait à jour que `boutiquesApprouvees` (admin store) — jamais le statut de la boutique. Un boutiquier créé par l'admin puis approuvé restait donc bloqué à la connexion (« en attente d'affiliation »). Corrigé : l'approbation intègre la boutique (`integrerBoutique`, `lib/store.ts`) — son statut passe à « active » — que ce soit via « Approuver et intégrer » (`BoutiquesAdmin`) ou via l'approbation d'une demande d'inscription. Une seule approbation suffit, comme confirmé par Issa.
- **Limites connues (démo, à lever avec le serveur hébergé)** : les demandes d'inscription et les comptes terrain créés par approbation sont conservés localement sur le téléphone de l'admin (comme les comptes créés par l'admin D41) — une demande envoyée sur un autre téléphone n'y apparaît pas, et le compte approuvé sur le téléphone de l'admin n'est pas encore connu du serveur (pas de modèle serveur pour les demandes ; aucune action de synchro mise en file pour l'inscription). Le splash ne s'affiche qu'à la première ouverture (présentation non vue) ; les ouvertures suivantes vont directement à la connexion.
- **Tests** : mobile 231/231 (219 de base + 12 nouveaux D46 : sélection des 4 rôles, champs par rôle, messages d'erreur, statut en attente/refusé, parcours d'inscription boutiquier et livreur, approbation/refus admin, splash + présentation), serveur 95/95 (inchangé), build web 0 erreur, `tsc` mobile + serveur propres, `cap sync ios` OK. Détail : `VERIFICATION-093-CONNEXION.md`.
- **Version** : 0.9.3, versionCode 15, build iOS 15.
