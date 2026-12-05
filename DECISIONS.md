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
