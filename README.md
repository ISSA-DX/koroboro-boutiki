# Koroboro Boutiki

**Supply-ordering app for neighbourhood grocery shops in Mali — React/TypeScript/Capacitor with an Express/Prisma backend.**

Koroboro Boutiki helps small grocery shops order stock from one central supplier through a simple mobile experience designed for entry-level phones and unstable networks. It includes separate workflows for shop owners, administrators, delivery drivers and field staff.

**My role:** product design and full-stack development, including role-based access, ordering workflows and Android releases.  
**Stack:** React, TypeScript, Vite, Capacitor, Node.js, Express, Prisma.  
**Status:** MVP, Android releases to v0.9.10. Payments are simulated; real merchant accounts are not connected yet.

The detailed French project history and release notes are preserved below.

---

# Koroboro Boutiki — Application MVP (phase finale, 2026-12-05)

Application d'approvisionnement des boutiques de quartier du Mali (« koroboro
boutiki ») : une seule source centrale approvisionne les petites épiceries de
quartier, regroupées dans une application simple, pensée pour le terrain
(téléphones d'entrée de gamme, réseau instable, paiement à la livraison en
espèces ou en mobile money).

**Application séparée et neuve — ce n'est pas un module de Yobou.**
Voir `DECISIONS.md` pour les décisions du projet (dont le contournement de la
règle J+90 décidé par Issa le 2026-12-05, et D16 phase finale).

Version : **0.9.3** (mobile `package.json`, `android/app/build.gradle`
`versionName "0.9.3"`, `versionCode 15`, `applicationId com.koroboro.boutiki`).

## Nouveautés 0.9.3 (2026-12-08, D46 — connexion, démarrage et inscription refaits, demande d'Issa)

- **Connexion « comme une vraie app »** : hero avec le logo Koroboro, cartes de rôle avec icône SVG + description (Admin, Ma boutique, Livreur, Animateur), indicateur « Étape 1 sur 2 / 2 sur 2 », carte de formulaire, pastille « En ligne / Hors ligne », état de chargement « Connexion en cours… ». Aucun changement de comportement : admin e-mail uniquement, boutique téléphone ou e-mail, livreur/animateur téléphone + code personnel.
- **Première ouverture après installation** : splash avec le logo (1,5 s), puis 3 écrans de présentation (ce que fait l'app, pour qui, comment ça marche) avec « Passer » et « Commencer » ; la présentation n'apparaît qu'une fois, re-voyable depuis la connexion (« Revoir la présentation »).
- **Inscription d'un nouveau compte** : boutiquier (nom, gérant, téléphone, quartier, repère, moyen de paiement par défaut — mêmes champs que la création admin D41), livreur / animateur (nom, téléphone, quartier) ; pas d'auto-inscription admin. Chaque inscription crée une demande en attente : l'admin la vérifie dans « Comptes en attente » (toutes les informations saisies), approuve (une seule approbation suffit — le compte devient connectable) ou refuse avec un motif obligatoire, visible par le demandeur à sa prochaine connexion. Tant que l'admin n'a pas approuvé : « Votre compte est en attente de vérification par l'admin ».
- **Guides par rôle restylés** dans le même langage (hero, carte d'étape, pastille numérotée) ; contenu inchangé.
- **Tests** : mobile 231/231, serveur 95/95, build web 0 erreur. Détail : `VERIFICATION-093-CONNEXION.md` et `DECISIONS.md` § D46.

## Nouveautés 0.9.2 (2026-12-08, D45 — carte produit refaite, demande d'Issa)

- **Carte d'information du produit refaite, partout** (catalogue boutiquier, catalogue admin, aperçu d'ajout, fiche détail) : photo plus haute avec les badges posés dessus (« Promo −10 % », « ◆ Nouveau »), prix final puis prix barré sur une ligne, une seule mention « l'unité », statut avec point de couleur (vert / ambre / rouge), pastille « À commander : 3 » sur une ligne, cartes de hauteur égale avec le compteur épinglé en bas.
- **Compteur + / − redessiné** : icônes SVG (trait net 2,5 px) centrées par flexbox — le − ne flotte plus, le + n'est plus petit ni décalé ; variante compacte en pilule sur la carte produit, compteur géant inchangé ailleurs.
- **Tests** : mobile 219/219, serveur 95/95, build web 0 erreur. Détail : `VERIFICATION-092-CARTE-PRODUIT.md` et `DECISIONS.md` § D45.

## Nouveautés 0.9.1 (2026-12-08, cinq chantiers — retours de test d'Issa sur la 0.9.0)

### D40 — Visibilité livreur : les nouveautés 0.9.0 doivent se voir dès l'ouverture

- **Cause du problème** : le travail 0.9.0 du livreur était bien dans l'APK, mais invisible à l'ouverture — la file « Commandes reçues » ne s'affichait que si une commande était assignée (aucune dans la graine), et la carte n'apparaissait qu'après le démarrage de la tournée (ou dans le détail d'un arrêt).
- **« Commandes reçues » toujours visible** : la section s'affiche même vide, avec un état vide clair (« Aucune commande reçue pour le moment — l'admin vous assignera des commandes ici ») ; dès qu'une commande est assignée, elle apparaît avec accepter / refuser.
- **Graine : 4 commandes assignées** (fusion D40 + D42) : KB-2026-0142 Ibrahim Diallo (B109, Sébénikoro, 27 300 FCFA Orange Money), KB-2026-0143 Seydou Keïta (B112, Badalabougou, 24 300 FCFA espèces), KB-2026-0144 Moussa Traoré (B106, Kalaban Coura, 41 000 FCFA espèces), KB-2026-0145 Moussa Traoré (B109, Sébénikoro, 30 800 FCFA Orange Money). Numéros sous le compteur (150) ; le tableau de bord admin passe à 11 commandes (B106 1 en cours, B109 3 en cours, B112 2 en cours).
- **Carte GPS visible dès l'ouverture** : aperçu de la carte (arrêts du jour, Bamako, prochain arrêt + heure estimée) en haut de « Ma tournée du jour », en mode compact ; la carte complète reste dans le détail d'un arrêt.
- **Repères « Nouveau »** : pastille discrète sur les sections 0.9.0 du livreur (Commandes reçues, carte, messagerie).

### D41 — Moyen de paiement par défaut du boutiquier

- **Création du compte boutiquier (admin)** : formulaire « Créer un compte boutiquier » dans « Boutiques affiliées » avec le choix obligatoire du **moyen de paiement par défaut** — Orange Money / Moov Money / Wave / Carte bancaire / **Espèces (proposé par défaut)**. Le numéro saisi sert uniquement à construire le libellé masqué, puis il est jeté. La boutique naît « en attente » ; après approbation, le boutiquier se connecte avec son numéro + code 1234 (démo).
- **Affichage du défaut** : fiche boutique admin (« Moyen de paiement par défaut »), « Ma boutique » du boutiquier (ligne dédiée + pastille « Par défaut »), « Paiements & registre » par boutique.
- **Changement par le boutiquier** : bouton « Définir par défaut » sur chaque moyen enregistré dans « Mes moyens de paiement » ; retirer le moyen par défaut fait retomber le défaut sur « Espèces ».
- **Demande à l'admin** : le boutiquier peut « Demander le changement à l'admin » (une seule demande en attente à la fois) ; l'admin l'applique ou la refuse avec un motif dans « Paiements & registre » ; le boutiquier suit le statut. L'admin peut aussi changer directement le défaut depuis la fiche boutique.
- **Graine EXEMPLE** : B104 a pour défaut Orange Money `••• •• 01` ; les autres boutiques ont « Espèces ».
- **Sécurité** : seul le masqué est accepté et stocké — donnée brute refusée avec 422, aucun numéro complet, PIN ou CVV.

### D42 — Isolation des comptes livreurs : chaque livreur ne voit que SON compte

- **3 comptes livreurs EXEMPLE distincts** (codes personnels distincts) :

  | Livreur | Téléphone | Code personnel | Tournée (EXEMPLE) |
  |---|---|---|---|
  | Moussa Traoré | +223 00 00 00 03 | 1234 | Kalaban Coura |
  | Ibrahim Diallo | +223 00 00 00 05 | 5678 | Sébénikoro |
  | Seydou Keïta | +223 00 00 00 06 | 9012 | Badalabougou |

  Chaque livreur se connecte avec SON téléphone + SON code ; le code d'un autre livreur est refusé. La session porte son identité (« Connecté : … » sur « Ma tournée du jour », « Ma caisse », « Mes tournées passées »).
- **Isolation réelle, local ET serveur** : le livreur ne voit que SES tournées, SES commandes reçues, SES paiements, SES gains et SES messages. 4 trous serveur bouchés (refuser / retirer / échec de livraison et messages n'avaient aucun contrôle de propriété) — tentative sur la commande d'un collègue = 403 (REST) ou statut `erreur` (synchro). Les notifications peuvent être adressées à UN livreur.
- **Ce qui ne change pas** : un seul bouton « Se déconnecter » rouge en pied de chaque écran ; les autres comptes de test et leurs codes sont inchangés.

### D43 — Bouton « Ajouter le produit » introuvable

- **Le bouton existait mais ne se voyait pas** : il s'appelait « Ajouter au catalogue », tout en bas d'un long formulaire, sous les miniatures de photos. Il s'appelle désormais **« Ajouter le produit »**.
- **Barre d'action collante** : le bouton reste visible sans défiler, au-dessus de la navigation basse et du bouton « + » central — il n'est plus recouvert.
- **Validation claire** : si un champ obligatoire manque, le tap affiche un message précis juste au-dessus du bouton et le champ en cause est entouré de rouge — jamais un silence, jamais un bouton invisible.
- **Flux inchangé** : après l'ajout, la carte récapitulative avec « Allouer le stock de départ » et l'état « Nouveau — pas encore en stock » par boutique.

### D44 — Remise (discount) directement sur la fiche produit

- **Section « Promotion / remise »** sur le formulaire d'ajout ET d'édition d'un produit — « Sans remise » / « Remise en % » / « Montant fixe (FCFA) », valeur, dates de validité (facultatives : 30 jours par défaut), aperçu en direct du prix remisé (prix barré + pastille Promo). Même moteur que la section « Promotions » de l'admin : la remise créée sur une fiche apparaît dans « Promotions », et inversement.
- **Bornes élargies** : remise en % de 1 à 99, montant fixe de 1 FCFA au moins et inférieur au prix — partout, dans les deux sens de création.
- **Affichage** : carte produit du catalogue admin (pastille + prix barré), fiche détail boutiquier (nouvelle carte « Prix ») ; catalogue, panier et confirmation déjà couverts par le moteur 0.9.0.

### Tests 0.9.1 (fusionnés — voir `VERIFICATION-091-MERGE.md`)

- Mobile et serveur verts sur l'arbre fusionné, build web 0 erreur, `tsc` propre, `cap sync ios` OK.
- Détail par chantier : `DECISIONS.md` D40, D41, D42, D43, D44.
- **APK** : non publié — la mise en ligne attend la revue du parent.

## Nouveautés 0.9.0 (2026-12-08, cinq chantiers — demande d'Issa, en staging)

### Paiements + promotions (D35)

- **Promotions** : l'admin crée une promotion (produit, remise en % de 1 à 90 ou montant fixe ≥ 100 FCFA et inférieur au prix, période de validité) depuis « Promotions » ; elle s'applique dans le catalogue (prix barré + badge « Promo −10 % »), le panier (sous-total, remises, total à payer) et la confirmation ; le serveur recalcule les prix remisés à la création de la commande (source de vérité) et stocke sous-total, remise et promotions appliquées ; le minimum de commande (20 000 FCFA, EXEMPLE) s'applique au total remisé. La plus grosse remise gagne si plusieurs promotions se chevauchent ; un produit n'est jamais gratuit (remise fixe < prix).
- **Moyens de paiement enregistrés (boutiquier)** : nouvel écran « Mes moyens de paiement » — Orange Money, Moov Money, Wave (numéro malien à 8 chiffres) et carte bancaire (numéro vérifié par Luhn, réseau détecté Visa/Mastercard, expiration MM/AA, **jamais de CVV ni de code PIN demandé**). Seul l'affichage masqué est conservé (`+223 ••• •• 01`, carte `•••• 1234`) ; le numéro complet n'entre jamais dans l'app, la base ni la file de synchro (le serveur refuse toute donnée brute avec 422). Écran de paiement : le moyen enregistré apparaît sous le moyen correspondant.
- **Vue admin « Paiements & registre »** : moyens enregistrés par boutique (masqués), vue de règlement (totaux reçus par moyen et par boutique), registre des transactions — référence, type, boutique, moyen, montant, statut, horodatage et journal d'audit extensible. Toutes les opérations d'argent y laissent une trace : paiement de commande (`TRX-<commandeId>`), encaissement à la livraison (`TRX-LIV-…`), remise d'espèces (`TRX-RC-…`), remboursement de crédit (`TRX-RMB-…`).
- **Carte bancaire, 5ᵉ moyen de paiement** : ajoutée partout (commande, paiement, livraison, finances admin) derrière l'adaptateur de simulation, étiquetée SIMULATION comme les autres moyens.
- **Confidentialité (APDP)** : le registre ne porte jamais de nom de client — le cahier de crédit reste 100 % privé (boutique + montant seulement).
- **Fournisseur simulé** : tant qu'Issa n'a pas fourni les comptes marchands et les clés, tous les paiements restent simulés et étiquetés SIMULATION. Recommandation (recherche vérifiée, `PAIEMENTS-ARCHITECTURE.md`) : **CinetPay en premier** (Orange + Moov + carte en une intégration), puis Wave direct (ou Kori), puis Orange direct, Moov direct en dernier (pas de portail développeur public).

### Page détail produit (D36)

- **Correctif « Voir le détail »** : dans « Mon inventaire », le bouton ne semblait rien ouvrir — le panneau de détail était rendu en ligne tout en bas de la liste, invisible sans défiler. Il ouvre désormais une vraie page plein écran (bouton « ← Retour à l'inventaire »), avec : stock actuel (quantité, jauge, jours restants, quantité suggérée, péremption, seuils), ventes (aujourd'hui, 14 jours, quantité restante), achat (dernières commandes : n°, date, quantité, prix unitaire, total, grossiste, statut, paiement), livraison (trace : livreur + statut + date par commande, réceptions).
- **Graphique « Ventes par semaine »** : 8 semaines en barres verticales (CSS seul, même langage que les graphiques admin), semaine en cours en or, semaine la plus forte et tendance (en hausse / en baisse / stable). Répartition EXEMPLE estimée à partir des ventes 14 jours (étiquetée comme telle) : les 2 dernières semaines totalisent exactement les ventes 14 jours.
- **Tous les produits, y compris les nouveaux** : rien n'est codé en dur par produit — tout est calculé à partir des données du magasin. Un produit ajouté par l'admin a sa page détail fonctionnelle dès sa création (état vide propre : aucune vente, graphique à 0, stock = stock de départ alloué ou 0), puis les chiffres se remplissent avec les ventes et réceptions.

### Sécurité (D37)

- **Code 1234 interdit en production** et codes hachés en scrypt (sel aléatoire par compte, migration transparente des anciens hachés) ; secret de session de 32 caractères au moins en production.
- **Limitation de débit** : 10 tentatives / 15 min sur l'authentification (le code n'a que 4 chiffres), 600 appels / 15 min sur l'API ; en-têtes de sécurité, CORS à liste blanche, corps JSON limité.
- **Cloisonnement renforcé** : le livreur ne voit que ses propres tournées (commandes, tournées, paiements) ; l'animateur sans quartier ne voit rien ; le paramètre `boutiqueId` ne lève plus le filtre quartier des diagnostics ; la synchro refuse les mauvais rôles (livraison, visite, signalement) ; le retour idempotent d'une commande vérifie la boutique.
- **Validation et bornes** : quantités, montants et longueurs de textes plafonnés sur commandes, stock, crédit, diagnostics et signalements ; catalogue et prix exigent désormais une session.
- **Démo locale verrouillée** : quand un serveur est configuré, le repli hors ligne (code 1234) est interdit et le code n'est plus affiché ; sauvegarde Android désactivée (`allowBackup=false`), trafic clair interdit, CSP dans la WebView.

### Circuit livreur (D39)

- **Circuit complet Boutiquier → Admin → Livreur** : statut de commande partagé (envoyée → validée → préparée → assignée → acceptée → en livraison → livrée / livrée (partielle) / échec → confirmée), mêmes libellés partout ; validation admin, préparation, assignation au livreur (règles : disponible, quartier, charge de la tournée), file de réception livreur (accepter / refuser avec motif), retrait au stock central, livraison totale ou partielle, échec structuré avec replanification, confirmation boutiquier, règlement et rapprochement des espèces.
- **Pilotage admin des livraisons du jour** : en cours, en attente d'acceptation, échecs à replanifier, incidents, espèces attendues / encaissées / remises / à rapprocher ; relance du livreur depuis une commande assignée.
- **Carte GPS du Mali** : Leaflet + OpenStreetMap (sans clé API), centrée sur Bamako, arrêts de la tournée, position du livreur, itinéraire tracé + heure estimée d'arrivée ; adresse cliquable → itinéraire dans l'app + navigation externe ; repli hors ligne (quartier + repère + téléphone + Appeler).
- **Messagerie par livraison** : fil livreur ↔ admin ↔ boutiquier de la commande, horodaté, dans la file offline (envoi dès le retour du réseau, sans doublon).
- **Interface livreur façon Uber Eats (flux et clarté seulement)** : une commande = une grande carte (boutique, quartier + repère + téléphone, articles, montant à encaisser, statut, une seule action principale) ; trajet en deux jambes (retrait au stock central → livraison boutique) ; gains du jour. Tout adapté au Mali : français, FCFA, Orange Money / Moov / Wave / espèces, adresses quartier + repère + téléphone.

### Préparation iOS (D38)

- **Projet iOS vérifié et corrigé** : bundle id `com.koroboro.boutiki`, versions corrigées 1.0/1 → **0.9.0 / build 12** (elles n'avaient jamais été mises à jour), région `fr` dans `Info.plist`, aucune permission demandée (ni caméra, ni micro, ni localisation).
- **Icônes iOS** : les 11 PNG AppIcon étaient en RGBA — Apple refuse une icône 1024 avec canal alpha. Aplaties en RGB, pixels strictement identiques ; badge KB officiel complet, rien de coupé (vérifié visuellement).
- **Schéma Xcode partagé** : `App.xcscheme` créé (il n'en existait aucun — `xcodebuild -scheme App` échouait).
- **Workflow CI iOS** : `.github/workflows/ios.yml` (runner macOS, build simulateur non signé, aucun secret) — détecte les erreurs de compilation iOS ; ne produit pas d'IPA. Non déclenché (pas de push GitHub dans ce chantier).
- **Limite honnête** : pas de Mac/Xcode sur la machine Linux — le build iOS réel n'a pas pu être vérifié localement ; la CI macOS le vérifiera au premier déclenchement. Détail et checklist TestFlight : `IOS-README.md`.

- **Tests (fusion 0.9.0, vérifiés 2026-12-08)** : mobile 178/178 (124 de base + 21 paiements + 5 détail + 4 sécurité + 24 circuit livreur), serveur 73/73 (44 + 8 + 13 + 8), build web 0 erreur, `tsc` serveur propre. Détail par chantier : `DECISIONS.md` D35, D36, D37, D38, D39 et `VERIFICATION-090-MERGE.md`.
- **APK** : non publié — la mise en ligne attend la revue d'Issa (et la vérification du travail de Claude sur le repo).

## Nouveautés 0.8.0 (2026-12-08, plateforme Admin : tableau de bord réseau — demande d'Issa, en staging)

- **Tableau de bord réseau façon SerQ** : filtre par quartier (Tous / Kalaban Coura / Sébénikoro / Badalabougou) — tout le tableau de bord suit le filtre (KPI, commandes par boutique, anneau, graphiques, alertes) ; KPI repensés (pastille icône, liseré coloré par ton) + 2 nouvelles cartes : « Ventes 14 j — Total réseau » et « Crédit clients dû ».
- **Nouvelle section « Vue réseau »** : donut « Ventes par type de produit — 14 jours », barre empilée « Commandes par statut », classement « Top boutiques » (ventes 14 j), et bouton « Partager le récapitulatif réseau » (texte court à copier pour WhatsApp, mêmes chiffres que le tableau de bord).
- **Cartes de pilotage** : tournée du jour (arrêts livrés, montants), crédit clients (total réseau, plus gros dû), équipe terrain (visites animateur à faire, diagnostics remontés) — avec boutons vers Tournées, Finances, Notifications.
- **Bouton d'action central « + »** dans la navigation basse admin (façon « Quick Book » SerQ) : ouvre directement le formulaire « Ajouter un produit ».
- **Décision d'Issa (2026-12-08) enregistrée en D34** : les produits « Nouveau » restent commandables (comportement inchangé de l'app ; le prototype disait le contraire).
- **Correction** : l'id de tournée en double est corrigé — tournée du jour `T-2026-12-12` (Samedi 12 déc. 2026), tournée passée `T-2026-12-05` ; test d'archive mis à jour.
- **Choix notés (instruction d'Issa « tout ce qui est logique, normal et opérable »)** : pas de filtre de période 7 j / 30 j (les données EXEMPLE ne couvrent que 14 jours — inventer une tendance serait faux) ; pas de recherche dans l'onglet Boutiques (5 boutiques seulement — le filtre quartier du tableau de bord suffit) ; le récapitulatif se copie pour WhatsApp (pas d'envoi direct, comme le bon de préparation).
- **Tests** : mobile 124/124 (117 + 7 nouveaux), serveur 44/44, build web 0 erreur. Détail : `DECISIONS.md` D34.
- **APK** : non publié — la mise en ligne attend la revue d'Issa (et la vérification du travail de Claude sur le repo).

## Nouveautés 0.7.0 (2026-12-08, design v2 « Comptoir » — PARTIE A : thème + coque app, en staging)

- **Thème v2 « Comptoir » (boutiquier seulement)** : police Plus Jakarta Sans embarquée (27 Ko, hors ligne, scopée à `.espace-boutiquier` — l'admin D30, le livreur et l'animateur gardent la police système), fond papier `#FBF8F1`, tokens or/ombres/rayons, chiffres tabulaires sur montants et quantités.
- **Zone sûre corrigée (bug v2)** : l'en-tête s'appuie sur l'inset natif du téléphone (`env(safe-area-inset-top)`, `viewport-fit=cover` déjà dans `index.html`) — pas de fausse barre de statut ; rien ne peut passer sous la barre du système.
- **Fond Mali animé** : trois motifs (bogolan, indigo, Dogon, opacité ~7 %), médaillons tournants, lueur chaude, dérive lente, parallaxe au scroll et onde dorée au tap — boutiquier seulement, coupé par `prefers-reduced-motion`. Les cartes restent blanches et opaques.
- **En-tête cliquable** : logo + nom ramènent à l'accueil du rôle.
- **Déconnexion en bottom sheet** : le bouton du pied (texte inchangé, un seul) ouvre une feuille « Se déconnecter ? » avec « Oui, se déconnecter » (rouge) et « Annuler ».
- **Mode « Gros caractères »** : corps 18 px, titres 29 px, boutons 19 px, appliqué au démarrage quand le réglage est activé dans « Ma boutique ».
- **Contrat de classes pour les écrans v2** : tiroir-caisse, cartes matin, jauge, tuiles, compteurs, actions rapides, feuille, états vides, toast, pastille « Nouveau », bandeau simulation, code OTP, carte client, panier collant, progression — voir `DECISIONS.md` D33.
- **Limite connue** : les écrans boutiquier v2 eux-mêmes arrivent dans la PARTIE B (autre agent, en parallèle) ; démo hors ligne inchangée.
- **Tests** : typecheck `tsc --noEmit` 0 erreur ; tests existants non modifiés. Détail : `DECISIONS.md` D33.
- **APK** : non publié — la mise en ligne attend la revue d'Issa (et la vérification du travail de Claude sur le repo).

## Nouveautés 0.3.0 (2026-12-05, retour du test d'Issa sur la 0.2.0)

- **Déconnexion bien visible** : gros bouton rouge « Se déconnecter »
  (56 dp) dans l'en-tête de tous les rôles + en bas de chaque accueil ;
  un appui, hors ligne aussi, retour à l'écran d'entrée.
- **Tableau de bord admin (A01)** : une carte par boutique (les 5) —
  stock par produit (quantité + pastille mot + couleur, photos),
  commandes en cours/livrées, ventes détail estimées 14 jours
  (EXEMPLE), crédit clients en total dû seulement ; donut « Santé du
  stock du réseau » + barres de ventes par boutique.
- **Allocations** : depuis la carte boutique, l'admin alloue des
  produits (quantités recommandées pré-remplies, modifiables) ; le
  livreur voit l'allocation dans sa tournée (« J'ai pris en charge ») ;
  synchronisée par l'action `allocation` (FIFO, idempotente).
- **Performances boutiquier** : carte « Mes performances » sur
  l'accueil (stock, commandes, ventes, crédit) — mêmes chiffres que le
  tableau de bord admin pour la même boutique.
- **Connexion par rôle, deux écrans séparés** : écran d'entrée (Admin /
  Ma boutique / Livreur / Animateur) puis écrans distincts. Admin =
  e-mail professionnel uniquement (admin@koroboro.example, EXEMPLE) ;
  boutiquier = téléphone ou e-mail personnel ; livreur/animateur =
  téléphone uniquement. Code 1234 (dev seulement).
- **Guide de première utilisation** : 3 écrans par rôle au premier
  lancement (passable, « Revoir le guide » dans le menu).
- **Design à vendre (F)** : design system premium (même palette,
  logo KB inchangé), ombres, animations, photos produits sur le
  tableau de bord ; contrôle visuel 24/24 à 360 px
  (`.final-build/visual/v03-01` à `v03-11`).
- **Décentralisé mais connecté** (D17), **boutiques existantes
  d'abord** (D19), **iOS en phase avec Android** (D20). Détail :
  `DECISIONS.md` D17–D20.

## Nouveautés 0.4.0 (2026-12-05, retour du test d'Issa sur la 0.3.0)

- **« Mon inventaire » (boutiquier)** : la plateforme d'inventaire du
  gérant de boutique — toutes les références du magasin avec les
  quantités restantes (photos, unités kg / sachets / cartons / pièces),
  les ventes du jour, les commandes faites, en suivi temps réel.
  Journal des ventes du jour (2–3 appuis, décrémente le stock),
  comptage (compté contre attendu, écart en toutes lettres, motifs
  réception / vente / casse / périmé), détail par produit (jours
  restants, quantité suggérée — couverture 7 jours, fenêtre 14 jours,
  seuils 3 jours ambre / 1 jour rouge, EXEMPLE). Une seule source de
  vérité partagée avec le tableau de bord admin (D21).
- **Vue temps réel admin** : le tableau de bord montre désormais le
  stock vivant par produit et par boutique, les ventes du jour par
  boutique et les alertes — les mêmes chiffres que « Mon inventaire »
  du boutiquier. L'admin décide les livraisons depuis cette vue
  (bouton « Allouer » inchangé).
- **Synchro inventaire** : nouvelles actions FIFO idempotentes
  `daily_sale`, `stock_count`, `stock_adjust` (file hors ligne,
  `dejaExistante` en cas de renvoi) ; `GET /api/sync/pull` renvoie
  aussi l'inventaire par boutique. Détail : `docs/SYNC.md`.
- **PostgreSQL** : le serveur passe de SQLite à PostgreSQL
  (migration `20261205160000_v040_postgres`). Développement local via
  `docker-compose` (`server/docker-compose.yml`). Aucune URL de serveur
  en dur. L'hébergement (Postgres gratuit Render) reste à provisionner
  par Issa — étapes exactes dans `docs/POSTGRES.md` (dont
  l'avertissement : la base gratuite Render expire, prévoir `pg_dump`).
- **Connexion admin repensée** : le champ e-mail professionnel est
  désormais un vrai champ pro (hauteur 56 dp, libellé + aide,
  validation en direct avec message lisible, bouton d'effacement,
  états de focus/erreur). Même habillage pour l'identifiant boutique
  et le téléphone terrain. Cause trouvée : le CSS global ne
  stylisait que les champs `text`/`number` — les champs `email`/`tel`/
  `password` tombaient sur le style navigateur par défaut.
- **Tests** : serveur 35/35, mobile 62/62 ; builds 0 erreur ;
  contrôle visuel à 360 px des écrans de connexion (12/12) et de
  l'inventaire + tableau de bord temps réel (12/12).

## Nouveautés 0.4.1 (2026-12-06, retour du test d'Issa sur la 0.4.0)

- **Commandes par boutique (admin)** : le nombre de commandes affiché
  sur le tableau de bord n'est plus un seul total global (« Commandes
  du jour », supprimé) : une nouvelle carte « Commandes par boutique »
  donne, pour chaque boutique, ses propres chiffres (« X en cours ·
  Y livrée(s) »), calculés avec le même helper partagé
  `performanceBoutique` que les cartes boutiques et que
  « Mes performances » du boutiquier — les trois écrans montrent les
  mêmes nombres. Le seul total qui reste est étiqueté explicitement
  « Total réseau (toutes boutiques) », sous le détail par boutique.
- **Déconnexion admin** : sur le tableau de bord admin, il n'y a plus
  qu'un seul bouton « Se déconnecter » — le gros bouton rouge en bas
  de la page (56 dp, un appui, hors ligne). Le bouton de l'en-tête est
  supprimé sur cet écran uniquement ; les autres rôles et les autres
  écrans admin gardent le bouton d'en-tête, inchangés.
- **Tests** : serveur 35/35 (inchangé), mobile 64/64 (62 avant + 3
  nouveaux − 1 retiré du test d'en-tête, qui ne couvre plus l'admin
  sur le tableau de bord) ; builds 0 erreur. Détail : `DECISIONS.md`
  D22.

## Nouveautés 0.6.0 (2026-12-08, plateforme Livreur — demande d'Issa, en staging)

- **Tournée : liste compacte + détail d'arrêt** : un arrêt à la fois — la liste montre le statut, le montant et l'adresse ; le détail s'ouvre au tap avec les produits, l'encaissement et le signalement. Barre de progression, pastille « Prochain arrêt », total de la tournée en grand.
- **Adresse + téléphone + « Appeler »** : chaque arrêt montre l'adresse descriptive de la boutique (EXEMPLE) et un bouton « Appeler » vers son téléphone (EXEMPLE).
- **Allocations filtrées** : le livreur ne voit que ses allocations, pour la tournée du jour.
- **Livraison partielle** : chaque produit est vérifié (Livré / Manquant / Abîmé) ; seuls les produits livrés sont encaissés ; un signalement part automatiquement à l'admin pour les produits non livrés. Aucun changement serveur (la règle 422 écart-sans-motif est respectée avec « Produit manquant »).
- **Signalement en grandes cartes** : les motifs sont des boutons à toucher (plus de menu déroulant). Photo toujours impossible dans cette maquette.
- **Caisse : remise des espèces** : « J'ai remis les espèces à l'admin » avec le reste à remettre et l'historique des remises du jour (action locale, visible sur ce téléphone seulement).
- **Historique réel** : la tournée terminée est archivée et apparaît dans l'historique avec son détail ; total du mois en haut.
- **Guide du livreur** : 3 écrans à la première ouverture, re-voyable depuis l'onglet « File ».
- **Limite connue** : démo hors ligne inchangée ; la remise de caisse n'est pas synchronisée (pas d'endpoint serveur).
- **Tests** : mobile 109/109 (97 de base + 12 nouveaux), serveur 44/44 (43 de base + 1 nouveau), build web 0 erreur. Détail : `DECISIONS.md` D32.
- **APK** : non publié — la mise en ligne attend la revue d'Issa (et la vérification du travail de Claude sur le repo).

## Nouveautés 0.5.0 (2026-12-07, fiabilisation du flux admin + graphiques « Ventes & stock »)

- **Statut « Nouveau » unifié** : un produit ajouté par l'admin et jamais reçu s'affiche partout « Nouveau — pas encore en stock » (ambre) — accueil boutiquier, « Mon inventaire », « Stock en temps réel », fiche boutique, tableau de bord — et ne compte plus comme une rupture (KPI « Alertes rupture », anneau « Santé du stock », alertes par quartier). Il reste « à surveiller » tant qu'aucun stock n'est alloué. Le statut « Nouveau » dure jusqu'à la première réception du produit en boutique (décision d'Issa n° 5).
- **Graphiques « Ventes & stock »** : nouvelle section du tableau de bord admin, 3 vues en barres horizontales — A « Par boutique » (ventes 14 j, classées, bascule FCFA/unités, total réseau), E « Par produit » (réseau, classées, détail par boutique au tap), D « Stock par boutique » (petits multiples, top 5 urgents, barre = jours de stock restants, quantité à commander) — vue par défaut : D. Anneau « Santé du stock » conservé, dénominateur corrigé (produits visibles, plus 16 codé en dur).
- **Ajout de produit amélioré** : carte récapitulative après l'ajout (« Visible par : #104, #105 — Nouveau — pas encore en stock ») avec bouton « Allouer le stock de départ » (ouvre la fiche de la première boutique concernée, formulaire d'allocation pré-rempli) ; raccourci « + Ajouter un produit » dans « À traiter aujourd'hui » ; filtre « Voir comme » par boutique dans le catalogue. Stock de départ par bouton vers l'allocation, pas de champ dans le formulaire (décision d'Issa n° 1). Prix par boutique repoussé à plus tard (décision n° 2).
- **Validations alignées** : prix de vente ≥ 1 000 FCFA partout (ajout mobile, serveur, publication), prix d'achat strictement inférieur au prix de vente partout, nom ≥ 3 lettres partout. Un produit à 500 F ne bloque plus la publication ; un achat égal à la vente n'échoue plus à la synchronisation.
- **Correctif `quantiteRecommandee`** : la quantité recommandée utilise désormais la consommation propre à chaque boutique (plus celle de B104 pour tout le monde).
- **Limite connue** : démo hors ligne inchangée — un produit ajouté sur un téléphone admin n'atteint pas les autres téléphones sans serveur hébergé.
- **Tests** : mobile 97/97, serveur 43/43, build web 0 erreur. Détail : `DECISIONS.md` D31.
- **APK** : le build APK est bloqué dans la machine de développement (Gradle : « Could not receive a message from the daemon ») — la release `v0.5.0-android` attend un build réalisé ailleurs (workflow GitHub Actions « Build APK Android (debug) », comme pour la 0.4.4).

## Nouveautés 0.4.4 (2026-12-06, fusion de la PR #2 de Claude — phase 2)

- **Modifier toute la fiche d'un produit** : dans l'onglet admin « Produits », chaque produit propose « Modifier la fiche » — nom, type, format livré, format vendu, ventes estimées par semaine, photo et boutiques qui le voient (toutes ou une sélection). Vaut pour les produits de départ comme pour ceux ajoutés par l'admin. Refus clair si le nom est déjà pris. Les prix restent dans le brouillon puis la publication datée et journalisée (règle CDC n° 6).
- **Retirer / remettre un produit** : « Retirer du catalogue » avec confirmation sur place (« Oui, retirer » / « Non, garder ») — le produit disparaît pour toutes les boutiques (catalogue, stock, commande) ; les commandes passées gardent leurs lignes. Une carte « Produits retirés » permet de le remettre. Côté serveur, retrait = `actif = false`, rien n'est effacé ; un produit retiré n'est plus servi ni commandable (409). Admin seul (403 sinon).
- **Limite connue** : un autre téléphone admin ne reçoit pas encore les modifications ni les retraits faits ailleurs (le tirage n'ajoute que les produits nouveaux) — démo hors ligne, pas de serveur hébergé.
- **Tests** : mobile 85/85 (vérifié après fusion de main 0.4.3), build web 0 erreur. Serveur : voir `DECISIONS.md` D29.
- **APK** : le build APK est bloqué dans la machine de développement (Gradle : « Could not receive a message from the daemon ») — la release `v0.4.4-android` attend un build réalisé ailleurs (workflow GitHub Actions « Build APK Android (debug) », comme pour la 0.4.3). Détail : `DECISIONS.md` D29.

## Nouveautés 0.4.3 (2026-12-06, refonte design de l'espace admin)

- **Espace admin au niveau pro** : l'espace admin ressemble désormais à un vrai outil de gestion, présentable à un homme d'affaires — fond papier chaud, chaque écran s'ouvre sur un bandeau héro vert profond à liseré or avec le sur-titre « ESPACE ADMIN » et un décor bogolan discret, cartes blanches à ombre douce, KPI en cartes à liseré or, lignes aérées. Identité conservée : vert profond `#14532d`, or `#f59e0b`, logo officiel inchangé.
- **Design seulement, rien ne change côté fonctionnel** : aucun texte, aucune donnée, aucune action, aucun flux modifié — « Commandes par boutique » par boutique conservée, un seul bouton « Se déconnecter » (gros bouton rouge du pied de page), démo hors ligne inchangée. `AdminCatalogue.tsx` et `App.tsx` ne sont pas touchés. Détail : `DECISIONS.md` D30.
- **Toutes les plateformes** : le code est web partagé (React + Vite + Capacitor) — la même build sert Android et iOS (`npx cap sync` vérifié des deux côtés). Pas de version web iPhone (refusée par Issa). Connexion admin et tous les flux vérifiés à 360 px sur navigateur réel (login admin, prise en compte, ajout de produit, allocation, déconnexion + reconnexion).
- **Tests** : mobile 79/79, build web 0 erreur. Serveur non modifié par cette version (tests serveur non relancés ici, base PostgreSQL locale indisponible au moment de la vérification).
- **APK** : le build APK est bloqué dans la machine de développement (Gradle : « Could not receive a message from the daemon ») — la release `v0.4.3-android` attend un build réalisé ailleurs.

## Nouveautés 0.4.2 (2026-12-06, fusion de la PR #1 de Claude)

- **Accès boutiquier cloisonné** : après la connexion, le boutiquier
  n'a plus le choix entre toutes les boutiques — l'écran
  « Choisissez votre boutique » est supprimé et la connexion ouvre
  directement sa propre boutique ; un compte sans boutique voit une
  erreur et n'entre pas. Côté serveur, un boutiquier sans boutique
  n'obtient pas de session et est refusé sur toute l'API, et `/api/sync`
  limite ses commandes, son crédit, son stock et ses réceptions à sa
  boutique. Seul l'admin voit tout le réseau.
- **Accueil boutiquier en parcours guidé** : présentation de la boutique
  et de sa semaine, puis étape 1 « Mon stock aujourd'hui » (compteurs
  et graphique en barres par produit : stock restant, quantité à
  commander, objectif 7 jours), étape 2 « Préparer ma commande »
  (montant à payer par produit en FCFA et total à la livraison, panier
  pré-rempli), étape 3 « Suivre ma commande » (frise Envoyée → Reçue
  par Koroboro → En route → Livrée).
- **Commande « en attente » et prise en compte admin** : une commande
  envoyée est désormais `en_attente` ; l'admin la voit dans « Nouvelles
  commandes reçues » et « Prendre acte » la passe en « Confirmée »,
  ce que le boutiquier voit (« Reçue par Koroboro »).
- **L'admin ajoute des produits depuis l'interface** : onglet
  « Produits » (ex-« Prix »), bouton « + Ajouter un produit » —
  nom, type, formats, prix de vente et d'achat (marge affichée),
  ventes estimées par semaine, photo, et « visible par » toutes les
  boutiques ou une sélection. Le produit rejoint aussitôt le catalogue
  des boutiques concernées (pastille « Nouveau — pas encore en stock »).
  Pour l'instant, après création, seuls le prix et la rupture se
  modifient ; la modification complète et le retrait viendront après
  (phase 2 de Claude, nouvelle branche).
- **Déconnexion en bas de chaque page** : « Se déconnecter » quitte
  l'en-tête et passe en bas de chaque page, une seule fois, pour tous
  les rôles — gros bouton rouge (56 dp, un appui, hors ligne). Le
  tableau de bord admin n'a donc ni bouton en haut, ni bouton propre
  en bas de sa carte, mais le bouton unique du pied de page. La carte
  « Commandes par boutique » de la 0.4.1 est conservée, et
  « Commandes du jour » reste supprimé.
- **Migrations** : 3 nouvelles migrations Prisma (`20261206120000` et
  `20261206120100` : statut `EN_ATTENTE` des commandes ;
  `20261206130000` : colonnes `Produit.boutiques` et
  `Produit.ventesSemaine`), additives et sûres. Sur un serveur hébergé,
  les appliquer après la fusion avec `npx prisma migrate deploy`
  (aucun serveur hébergé pour l'instant ; la démo hors ligne n'est
  pas concernée).
- **Tests** : serveur 40/40, mobile 79/79 ; builds 0 erreur. Détail :
  `DECISIONS.md` D23–D28.

## Arborescence

```
koroboro-boutiki-app/
├── DECISIONS.md            Décisions du projet (J+90, défauts à confirmer, périmètre…)
├── README.md               Ce fichier
├── .github/workflows/android.yml   Build APK debug sur GitHub Actions
├── docs/                   SYNC.md, PAIEMENTS.md, WHATSAPP.md, AUTH.md
├── apps/mobile/            Application mobile (Vite + React + TypeScript + Capacitor)
│   ├── src/
│   │   ├── data/seed.ts    Données EXEMPLE : 16 références, 5 boutiques, 4 commandes…
│   │   ├── lib/store.ts    Persistance locale + file d'actions hors ligne
│   │   ├── lib/adminStore.ts  Brouillon / publication des prix (admin)
│   │   ├── components/ui.tsx  Design system v2 (pastilles de stock, bandeaux…)
│   │   └── screens/        Écrans par rôle (Boutiquier / Admin / Livreur / Animateur)
│   ├── tests/fonctionnel.test.tsx  Tests fonctionnels (vitest + jsdom)
│   ├── resources/          Logo officiel (icon.png, splash.png, adaptative)
│   ├── android/            Projet Android (Capacitor)
│   └── ios/                Projet iOS (Capacitor — build sur macOS/Xcode)
└── server/                 API (Express + Prisma, PostgreSQL — voir docs/POSTGRES.md)
    ├── prisma/schema.prisma  User / Boutique / Produit / Prix / Commande /
    │                         LigneCommande / Livraison / Allocation /
    │                         MouvementStock / CompteClient /
    │                         TransactionCredit / VisiteAnimateur
    ├── tests/api.test.ts   Tests API (node:test)
    └── src/                index.ts (API), seed.ts (données EXEMPLE), auth.ts
```

## Lancer le projet

### Prérequis

Node.js 20+ et npm. Pour Android : JDK 21 + SDK Android (voir « Android »).
**Aucun Java / SDK Android requis pour le web et le serveur.**

### 1. Serveur API

```bash
cd server
cp .env.example .env
npm install
docker compose up -d            # Postgres 16 local (koroboro_dev)
npx prisma generate
npx prisma migrate deploy       # applique les migrations (dont v0.4.0 Postgres)
npm run db:seed                      # données EXEMPLE
npm run dev                          # http://localhost:3001
```

Détail : `docs/POSTGRES.md` (dev local, tests, hébergement Render).

Vérification : `curl http://localhost:3001/api/health` → `{"statut":"ok",...}`.

### 2. Application mobile (web)

```bash
cd apps/mobile
npm install
npm run dev                          # http://localhost:5173 (proxy /api → :3001)
npm run build                        # build de production (dist/)
npx vite preview --port 4173         # servir le build (sans API : repli démo)
```

En développement, les appels `/api` sont proxifiés vers le serveur local
(port 3001, voir `vite.config.ts`). **En production (APK)**, l'URL de l'API
se règle par la variable `VITE_API_URL` au moment du build ; sans API
joignable, l'application bascule sur le **repli démo locale** (code 1234,
données EXEMPLE) au lieu d'afficher une erreur serveur.

### 3. Tests

```bash
cd server && npm test        # 35 tests API (Postgres local requis)
cd apps/mobile && npm test   # 62 tests fonctionnels (vitest + jsdom)
```

### 4. Android / iOS (Capacitor)

```bash
cd apps/mobile
npm run build
npx cap sync                         # copie dist/ + resources/ vers android/ et ios/
npx cap open android                 # Android Studio
npx cap open ios                     # Xcode sur macOS
```

Les icônes et le splash se régénèrent depuis `resources/` :

```bash
npx @capacitor/assets generate
```

Note : `npx cap init` n'est pas nécessaire — `capacitor.config.ts` existe déjà
(appId `com.koroboro.boutiki`, nom, `webDir: dist`).

## Identifiants de test (développement seulement)

Écran d'entrée : **Admin** (e-mail professionnel uniquement) ou
**Ma boutique** (téléphone ou e-mail personnel), **Livreur** /
**Animateur** (téléphone uniquement). **Code `1234` pour tous les
comptes de test, en développement seulement.**

| Identifiant | Rôle | Portée |
|---|---|---|
| admin@koroboro.example (EXEMPLE) | Admin central | Tout le réseau du pilote |
| +223 00 00 00 01 **ou** boutiquier@koroboro.example (EXEMPLE) | Boutiquier | Boutique Exemple #104 (Kalaban Coura) |
| +223 00 00 00 03 | Livreur | Tournée Kalaban Coura |
| +223 00 00 00 04 | Animateur | Quartier Kalaban Coura |

L'ancien compte admin par téléphone (+223 00 00 00 02) est refusé
depuis la 0.3.0 : la connexion admin se fait par e-mail professionnel
uniquement. Détail : `docs/AUTH.md`.

**Authentification API :** token Bearer (téléphone + code, 7 jours —
voir `docs/AUTH.md`). En développement seulement, les en-têtes
`X-Koroboro-Role` (`BOUTIQUIER`, `ADMIN`, `LIVREUR`, `ANIMATEUR`),
`X-Koroboro-Boutique` (id boutique, ex. `B104`),
`X-Koroboro-Quartier` (ex. `Kalaban Coura`) restent acceptés ; en
production, seul le token compte.

## Endpoints API

| Méthode | Route | Rôle |
|---|---|---|
| GET | `/api/health` | public |
| POST | `/api/auth/demander-code` | public (code 1234 en dev seulement) |
| POST | `/api/auth/verifier-code` | public → session Bearer |
| POST | `/api/auth/login` | public (comptes de test, renvoie aussi le token) |
| GET | `/api/produits` | tous (prix d'achat : admin seul) |
| GET | `/api/prix` | tous (prix d'achat : admin seul) |
| POST | `/api/prix/publier` | admin |
| GET | `/api/commandes` | tous (filtré par rôle) |
| GET | `/api/commandes/:id` | boutiquier / admin / livreur |
| POST | `/api/commandes` | boutiquier (minimum 20 000 FCFA EXEMPLE) |
| POST | `/api/commandes/:id/reception` | boutiquier (réception par produit) |
| GET/POST | `/api/stock/mouvements` | boutiquier / admin (quantités seulement) |
| POST | `/api/paiements/initier` | boutiquier (simulation étiquetée) |
| GET | `/api/paiements/:id` | boutiquier / admin / livreur |
| POST | `/api/paiements/webhook` | opérateur (501 : non branché) |
| GET | `/api/boutiques` | admin / animateur (son quartier) |
| GET | `/api/tournees` | livreur / admin |
| GET | `/api/credits` | boutiquier propriétaire seul |
| GET | `/api/visites` | animateur / admin |
| POST | `/api/visites/:id/faite` | animateur |
| GET/POST | `/api/diagnostics` | animateur / admin |
| GET/POST | `/api/signalements` | livreur / admin |
| GET | `/api/finances` | admin (agrégats seulement) |
| GET/POST | `/api/notifications` | tous / admin |
| POST | `/api/sync` | tous (une action de la file, idempotente) |
| GET | `/api/sync/etat`, `/api/sync/pull` | tous (données à jour) |
| GET | `/api/inventaire` | admin (résumé par boutique : ruptures, alertes, ventes du jour) |
| GET | `/api/inventaire/:boutiqueId` | admin / boutiquier propriétaire (stock par produit, ventes du jour, jours restants, quantité suggérée) |

`/api/sync` renvoie **422 pour toute erreur métier** (écart sans motif, visite
inconnue, rôle non autorisé…). Protocole complet : `docs/SYNC.md`.

## Ce que fait le MVP (état phase finale, 2026-12-05)

### Socle + 4 rôles

- **4 rôles** avec navigation par onglets et écrans : boutiquier (Accueil,
  Catalogue, Cahier, Commandes, Ma boutique), admin (Accueil, Commandes, Prix,
  Tournées, Boutiques, Menu), livreur (Tournée, Caisse, Historique, File),
  animateur (Visites, Quartier, File).
- **Design system v2** : vert profond `#14532D`, ambre `#F59E0B`, boutons
  56 dp, français simple, typographie système, pastilles de stock avec mot
  écrit + couleur (jamais couleur seule). Navigation basse 11 px à 360 px
  (libellés sans débordement).
- **Persistance locale** (localStorage) : commandes et cahier de crédit
  conservés sur le téléphone ; **file d'actions hors ligne** avec statut
  (en attente d'envoi / envoyé / erreur), envoi automatique au retour du
  réseau, date de dernière synchronisation affichée ; bascule « Simuler le
  mode hors ligne » pour essayer la file.
- **Données EXEMPLE étiquetées** : 16 références du catalogue avec prix
  fictifs datés (liste valable du 05 au 12 déc. 2026), 5 boutiques fictives,
  4 commandes graine KB-2026-0146 à KB-2026-0149, 1 tournée, 2 crédits
  clients fictifs, 4 visites V1–V4. Aucune donnée réelle inventée.
- **Règles métier du prototype corrigé** : cycle 7 étapes, stock en jours
  (couverture 7 jours, fenêtre 14 jours, seuils 3 jours ambre / 1 jour rouge),
  fenêtre de commande jusqu'à vendredi 18h, livraison samedi, commande
  minimale 20 000 FCFA, plafond crédit 350 000 FCFA — toutes marquées
  « EXEMPLE — à confirmer » par Issa.
- **Logo officiel** fourni par Issa (KB + bogolan vert/or) : icône adaptative
  Android (cadrage 58 dp vérifié en masque circulaire), jeu d'icônes iOS,
  splash, identité dans l'application (symbole seul aux petites tailles,
  logo complet sur fonds clairs). Voir `DECISIONS.md` D10 et
  `branding/README.md`. Icônes vérifiées **byte à byte** contre la livraison
  (iOS AppIcon-1024 SHA-256 `2be348a3…c6c5cb2`, Android adaptatif 432 px
  `40a7e1da…5ffe0`, legacy 192 px `048cd2be…3ef96e`).

### Boutiquier

- **Connexion (B01/T01)** : téléphone +223 + code personnel à 4 chiffres
  (`1234` en dev, documenté), puis choix de la boutique (B112 « En attente
  d'affiliation » non sélectionnable). Déconnexion depuis l'en-tête. Si le
  serveur est injoignable ou en erreur (5xx, réponse inutilisable), repli
  démo locale ; seul un code faux vérifié par le serveur (401) affiche une
  erreur.
- **Catalogue + panier (B04/B07)** : recherche insensible aux accents,
  catégories, saisie de quantité directe (+/−), « Tout commander
  (le nécessaire) » (remise au niveau de 7 jours de stock, EXEMPLE), contrôle
  du minimum 20 000 FCFA avec montant manquant affiché, fenêtre jusqu'à
  vendredi 18h et livraison samedi affichées, choix du paiement au panier
  (espèces, Orange Money, Moov Money, Wave). Le catalogue sert les prix
  **du serveur d'abord, puis les prix publiés par l'admin, puis la graine
  EXEMPLE** — le brouillon admin n'est jamais servi. Défilement de page
  (aucune zone de défilement interne), boutons +/− 48 px cliquables à 360 px.
- **Confirmation (B09)** : « Commande envoyée ! » (fond vert), numéro en
  gros, montant, jour de livraison, « Voir ma commande » ; variante hors
  ligne « En attente d'internet ». Le choix du paiement est branché sur
  B09 (la création de commande a déjà initié le paiement côté serveur ;
  un 409 « déjà payée » n'est pas une erreur : l'écran relit la commande
  et affiche son état réel). **Après l'envoi, le panier est vide
  immédiatement** (aucune carte « Mon panier », aucune quantité) et il n'y
  a pas de toast qui persiste. La commande en cours sur l'accueil est
  **la plus récente** (tri par numéro décroissant), jamais une ancienne.
- **Mon stock (B20–B24, sans B25)** : résumé 3 chiffres, filtres (Tout / À
  surveiller / En rupture / Péremption proche), tri « Plus urgent d'abord »,
  détail produit (B21 : jours restants, phrase de consommation, quantité
  suggérée, péremption), saisie (B22 : Compter / Entrée / Sortie avec motifs
  réception, vente, casse, périmé et confirmation en une phrase), historique
  des mouvements (B23, quantités seules, correction = nouveau mouvement).
- **Réception détaillée (B26)** : conforme / abîmé par ligne, manquant
  calculé, seul le conforme entre en stock, écarts journalisés.
- **Historique + « Recommander » (B11/B12)** : remise dans le panier aux prix
  de la liste en vigueur, compteur de réachats du pilote (signal J+90,
  seuil 3 EXEMPLE). Historique trié de la plus récente à la plus ancienne.
- **Cahier de crédit (B13/B14)** : liste + ajout avec plafond 350 000 FCFA
  (EXEMPLE, refus visible), fiche client (remboursement partiel, « Soldé »
  en 2 temps avec confirmation et journal, relance WhatsApp par lien wa.me
  préparé, sans envoi API).
- **Notifications (B16)** : liste simple (prix publiés, livraison, alertes
  stock), « Tout marquer comme lu ».
- **Règles appliquées** : prix figés à la commande (liste datée), paiement
  respecté partout (une commande mobile money n'apparaît jamais
  « À encaisser »), aucun prix d'achat ni marge côté boutiquier, toutes les
  actions de terrain passent par la file hors ligne (commande, crédit,
  remboursement, stock, réception) avec statut et synchronisation. IDs de
  commande uniques : graine jusqu'à KB-2026-0149, compteur à 150, boucle
  anti-collision (un id déjà pris est décalé, jamais écrasé).

### Admin

- **A01 Tableau de bord** : commandes du jour, boutiques actives, alertes
  rupture par quartier, marge du jour, écarts d'encaissement et de réception.
- **A02/A03 Commandes** : filtres (boutique, statut, quartier), validation
  et refus en masse (cases à cocher), regroupement par quartier.
- **A04/A05 Liste de prix** : brouillon (prix de vente + prix d'achat admin
  seul, marge en direct, ±500 F), publication seule qui change le prix vu
  par le boutiquier, journal des publications, aperçu « vu par le
  boutiquier », dates de validité par liste.
- **A06/A07 Tournées** : création (livreur, grossiste, jour, commandes
  validées, ordre des arrêts modifiable, quantités recommandées par
  boutique), bon de préparation consolidé par référence et par quartier,
  partage WhatsApp (texte à copier, aucun numéro réel).
- **A09 Fiche boutique** : conditions, ce qui lui manque, historique des
  visites, diagnostic remonté du terrain, approbation d'un dossier.
- **A11 Finances** : marge par commande et globale, recettes par moyen de
  paiement, coûts, prélèvement État 1 %, rapprochement attendu/encaissé
  avec alerte, taux de rupture, 5 critères d'arrêt J+90.
- **A12 Fournisseurs & litiges** : grossistes (EXEMPLE), registre des
  litiges (colis abîmé/manquant) suivi jusqu'à clôture.
- **A13 Notifications** : nouvelles commandes, alertes stock, écarts,
  litiges, diagnostics, dossiers en attente — avec lecture/non-lu.
- **Confidentialité (D8)** : rappel affiché sur les écrans admin — l'admin
  ne voit jamais le prix de vente au détail du boutiquier, ni sa marge de
  revente, ni son cahier de crédit.
- **Admin en ligne uniquement** : sans internet, les actions admin sont
  bloquées (pas de file hors ligne côté admin) ; les brouillons restent
  modifiables. État admin persisté localement (`koroboro-boutiki-admin-v1`).

### Livreur et animateur

- **Livreur** : tournée du jour (L01/L06 — arrêts dans l'ordre, quantités
  recommandées par boutique, confirmation par produit, code de réception ou
  nom de la personne qui a reçu), encaissement (L02 — montant réellement
  encaissé saisi ; une commande payée par Orange Money / Moov Money / Wave
  n'apparaît jamais « À encaisser » ni en espèces dans la caisse ; écart
  enregistré avec motif), signalement de problème (L03 — motif + texte,
  visible par l'admin ; photo impossible dans cette maquette), caisse du
  jour et historique des tournées (L04 — totaux séparés espèces / mobile
  money).
- **Animateur** : mes visites (N02 — planifier, reporter), compte rendu
  (N03) et diagnostic des manques (N04/B02 — 5 manques : stock, prix,
  crédit, local, autre + actions convenues + compte rendu, visible par
  l'admin en A09), tableau de bord du quartier (N01 — alertes de rupture
  par boutique, boutiques sans commande depuis 2 semaines, signal de
  réachat) et aide à la commande (N05 — le boutiquier confirme toujours
  lui-même).
- **File hors ligne** : onglet « File » pour le livreur et l'animateur :
  chaque action de terrain passe par la file (`src/lib/store.ts`) avec
  statut et synchronisation au retour du réseau. Les charges sont
  attachées à la synchronisation : `livraison` (commandeId, moyen,
  montant encaissé, motif d'écart), `signalement` (commandeId, type,
  message), `diagnostic` (boutiqueId, produits manquants, note),
  `visite` (visiteId V1–V4). Restent locales, sans endpoint serveur :
  visite reportée, visite planifiée par l'animateur, action `tournee`.
  Protocole : `docs/SYNC.md` §3.

### Synchronisation, auth, paiements, WhatsApp

- **Synchronisation réelle mobile ↔ serveur** : la file d'actions hors
  ligne part une par une (FIFO) sur `POST /api/sync`, avec clé
  d'idempotence côté serveur (aucun doublon, reprise sur échec) ; le
  mobile tire les données à jour (`GET /api/sync/pull` : prix publiés,
  commandes validées, tournées) avec la date de dernière
  synchronisation affichée. Protocole : `docs/SYNC.md`.
- **Authentification téléphone + code** : `POST /api/auth/demander-code`
  puis `POST /api/auth/verifier-code` → session par token Bearer
  (7 jours) et par rôle. Code de test `1234` en développement
  seulement. Détail : `docs/AUTH.md`.
- **Paiements** : interface unique + adaptateurs par opérateur
  (`server/src/lib/payments.ts`), Orange Money d'abord (défaut Q1),
  puis Moov Money, Wave, espèces à la livraison. **Simulation
  clairement étiquetée** tant que l'intégration réelle n'est pas
  branchée (aucune clé, aucune URL réelle) ; une commande payée (même
  en simulation) n'apparaît jamais « À encaisser » chez le livreur.
  Écran mobile : `apps/mobile/src/screens/Paiement.tsx`.
  Point d'intégration : `docs/PAIEMENTS.md`.
- **WhatsApp** : module partagé `apps/mobile/src/lib/whatsapp.ts`
  (liens wa.me, messages pré-remplis : partage de commande, bon au
  grossiste, relance crédit ; numéro EXEMPLE étiqueté). Aucun envoi
  API sans clés — voir `docs/WHATSAPP.md`.

### Tests (phase finale)

- **Serveur : 35/35** (`server/tests/api.test.ts`, Postgres) — minimum
  422, rupture 409, idempotence, confidentialité, paiement simulé,
  écart d'encaissement, + 5 tests de synchro (signalement, diagnostic,
  visite V3 idempotente, livraison mobile money, graine V1–V4) et
  + 7 tests v0.4.0 (daily_sale création + idempotence + stock
  insuffisant, stock_count avec/sans écart, stock_adjust CASSE ± motif
  + rôles refusés, inventaire par boutique et global, pull inventaire).
- **Mobile : 64/64** (`apps/mobile/tests/fonctionnel.test.tsx`, vitest +
  jsdom) — cycle 7 étapes, pastilles de stock, quantité suggérée 7 jours,
  paiement respecté, plafond crédit 350 000 FCFA, prix publiés, catalogue
  sur prix serveur, unicité des IDs (compteur 150, anti-collision),
  réception détaillée, mouvements de stock, charges livreur/animateur,
  ChoixPaiement 409, **panier vidé après commande** et **commande en cours
  = la plus récente**, + 18 tests v0.4.0 (vente du jour + charge
  daily_sale, refus de sur-vente, comptage + écart, ajustement casse ±
  motif, écran inventaire, tableau de bord temps réel, pull inventaire),
  + 3 tests v0.4.1 (commandes par boutique, un seul bouton de
  déconnexion sur le tableau de bord admin, en-tête conservé sur les
  autres écrans admin) et −1 (le test d'en-tête ne couvre plus l'admin
  sur le tableau de bord).
- **Vérification visuelle** : 12 captures à 360 px (connexion, accueil,
  catalogue haut/bas, panier, confirmation B09, commandes, accueil après
  commande, catalogue après commande, stock, admin accueil/prix) +
  12 contrôles automatisés (géométrie des boutons +, défilement, panier
  vidé, commande en cours) — tous passés. Script :
  `.final-build/visual/captures.mjs` (Playwright, Chromium headless).
  En v0.4.0 : + 12 contrôles à 360 px sur les écrans de connexion
  repensés (`.final-build/visual/verif-connexion-v04.mjs`) et + 12 sur
  « Mon inventaire » + tableau de bord temps réel
  (`.final-build/visual/verif-inventaire-v04.mjs`) — tous passés, y
  compris un parcours complet d'enregistrement d'une vente.
- Builds : mobile et serveur à **0 erreur**.

## Android

**L'APK n'a pas pu être compilé dans la VM de développement Muse.**
Cause exacte : le sandbox intercepte les connexions TCP brutes des processus
JVM — le daemon Gradle ne reçoit jamais la requête de build
(`DaemonConnectionException`, `IllegalArgumentException: Unexpected type tag
109 found` ; un client Java vers un serveur local reçoit le texte
« muse: Other TCP connections is turned off for this assistant »). JDK 17,
SDK Android (plateforme 35, build-tools 35.0.0) et Gradle 8.11.1 ont été
installés et vérifiés dans la VM, mais **aucun build Gradle local n'est
possible ici**. Ce n'est pas un problème de code ni de téléchargement.

**Alternative : GitHub Actions** (workflow `.github/workflows/android.yml`,
comme pour Yobou). Étapes :

1. Créer le dépôt GitHub (ex. `ISSA-DX/koroboro-boutiki`) et pousser ce
   projet (il n'est pas encore un dépôt git, pas de remote).
2. Déclencher le workflow manuellement (onglet Actions → « Build APK Android
   (debug) » → Run workflow) ou pousser un tag `v*` (ex. `v0.4.2-android`).
3. Télécharger l'artefact `koroboro-boutiki-debug-apk` (`app-debug.apk`).
4. Vérifier l'APK comme pour Yobou avant de l'envoyer : package
   `com.koroboro.boutiki`, `versionCode 5`, `versionName 0.4.2`, taille,
   SHA-256, et icône launcher = logo KB (comparer aux fichiers de
   `~/workspace/koroboro-logo-delivery/`).

L'APK debug est signé avec la clé debug générée par Gradle — il suffit
pour les tests sur le Pixel 9a d'Issa. **Désinstaller toute version
précédente avant d'installer** (signature debug). Une version release
signée avec le vrai keystore viendra plus tard (keystore à créer par
Issa, jamais commité).

## iOS

Projet `ios/` complet et synchronisé (`npx cap sync`) : icônes AppIcon
(20 → 1024, badge KB complet, sans canal alpha), splash (3 PNG
2732×2732 + LaunchScreen), build web copié dans
`ios/App/App/public/`, schéma Xcode `App` partagé, version **0.9.0 /
build 12**, aucune permission demandée. Workflow CI
`.github/workflows/ios.yml` (runner macOS, build simulateur non signé,
aucun secret). **Un IPA ne peut pas être compilé sur Linux — macOS +
Xcode requis.** Détail et checklist TestFlight : `IOS-README.md`. Sur
Mac :

```bash
cd apps/mobile
npm install
npm run build
npx cap sync
npx cap open ios        # ouvre ios/App/App.xcworkspace dans Xcode
```

Puis dans Xcode : choisir l'équipe de signature (Apple Developer), le
schéma `App`, Product → Archive, puis distribuer via TestFlight ou en
export Ad Hoc. Aucun IPA n'existe pour l'instant.

## Ce que le MVP ne fait PAS encore

- Recommandations automatiques de commande (Marche 3 du design v2).
- Paiements réels (voir ci-dessous), SMS en production.
- Visite reportée / visite planifiée par l'animateur / action `tournee` :
  pas d'endpoint serveur, ces actions restent locales.

## Limites connues

- **APK** : build local impossible dans la VM Muse (voir « Android ») —
  passer par GitHub Actions.
- **iOS** : projet préparé mais ne compile pas sur Linux — build sur
  macOS avec Xcode.
- **Authentification** : session par token Bearer (téléphone + code,
  7 jours) ; en-têtes de rôle en dev seulement. Avant tout pilote réel :
  SMS + bcrypt/argon2 + secret de session fort (voir `docs/AUTH.md` §5).
  Code de test `1234` = développement seulement.
- **Base de données** : PostgreSQL depuis la 0.4.0 (dev local via
  docker-compose, `docs/POSTGRES.md`) ; l'hébergement du serveur
  (Postgres gratuit Render) reste à provisionner par Issa.
- **Paiements** : confirmation à la livraison seulement (espèces, Orange
  Money, Moov Money, Wave). Les mobile money sont des **simulations
  étiquetées** tant que l'intégration opérateur n'est pas branchée
  (voir `docs/PAIEMENTS.md` §4) ; aucune carte bancaire (règle CDC).
  Le webhook opérateur renvoie 501 (non branché).
- **WhatsApp** : module partagé `apps/mobile/src/lib/whatsapp.ts`
  (liens wa.me, messages pré-remplis) ; l'envoi se fait depuis le
  compte de l'utilisateur (aucun numéro inventé, numéro EXEMPLE
  étiqueté). Pas d'API WhatsApp Business sans clés Meta
  (voir `docs/WHATSAPP.md`).
- **Vérification sur téléphone réel non faite** : icône launcher et splash
  vérifiés en rendu masqué et byte à byte, mais pas encore vus sur le
  Pixel 9a d'Issa.

## Ce qu'il reste à faire (après la phase finale)

| Point | Qui doit agir |
|---|---|
| Créer le dépôt GitHub, pousser le code, lancer le workflow APK | Issa (ou Muse avec accès GitHub) |
| Vérifier l'APK sur le Pixel 9a (icône, splash, parcours complet) | Issa |
| Clés marchandes Orange Money / Moov Money / Wave (comptes réels) | Issa |
| SMS en production (envoi du code) + secret de session fort | Issa (choix du fournisseur) |
| Provisionnement du Postgres hébergé (Render gratuit, étapes dans docs/POSTGRES.md) | Issa (décision — code migré en 0.4.0) |
| Keystore de signature release Android | Issa (à créer, jamais commité) |
| Compte Apple Developer + build IPA sur Mac | Issa |
| Confirmer les valeurs EXEMPLE (couverture 7 j, seuils 3/1 j, minimum 20 000 FCFA, plafond crédit 350 000 FCFA, fenêtre vendredi 18h / samedi) | Issa |
| Décisions D2/D8 en attente (voir `DECISIONS.md`) | Issa |

## Références

- Cahier des charges MVP v1.0 (4 déc. 2026) — `~/workspace/your_files/cahier-des-charges-koroboro-boutiki-mvp/`
- Prototype corrigé d'Issa (logique 243/243) — `~/workspace/koroboro-design-full/prototype-issa-v2-corrige.html`
- Design v2 + spec Android/iOS — `~/workspace/koroboro-design-full/`
- Business plan — `~/workspace/your_files/business-plan-koroboro-boutiki-mali/`
- Fichier d'origine d'Issa — `~/workspace/user/files/prototype_interactif_logique_op_rationnelle_6_rqyb.html` (**ne pas modifier**)
