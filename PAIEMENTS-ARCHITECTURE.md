# Paiements & promotions — Architecture 0.9.0 (Koroboro Boutiki)

Date : 2026-12-08. Version concernée : **0.9.0** (versionCode 12).
Statut : **SIMULATION ÉTIQUETÉE** — aucun argent ne bouge tant que les
intégrations réelles ne sont pas branchées (voir §6 : ce qu'Issa doit
obtenir). Ce document est la référence d'architecture pour les paiements
et les promotions ; le détail historique de la phase 2 reste dans
`docs/PAIEMENTS.md`.

## 1. Principes

1. **Une abstraction, un adaptateur par fournisseur.** Le code métier ne
   connaît que l'interface `FournisseurPaiement` (`initier`,
   `verifierStatut`, `gererWebhook`) ; chaque opérateur est un adaptateur
   remplaçable sans toucher aux écrans ni aux endpoints.
2. **L'argent va vers le compte marchand de l'entreprise.** Le boutiquier
   paie sa commande ; l'argent arrive sur le compte marchand Koroboro
   (admin). Le livreur n'encaisse plus que les espèces à la livraison.
3. **Tout est tracé.** Chaque opération d'argent crée une ligne du
   registre des transactions (référence unique, montant, statut,
   horodatage, journal d'audit) — visible par l'admin, traçable par
   commande et par boutique.
4. **Aucune donnée bancaire réelle dans l'app.** Voir §5 (règles
   absolues).

## 2. Moyens de paiement

| Moyen | Code mobile | Code serveur | Ordre à l'écran | État en 0.9.0 |
|---|---|---|---|---|
| Orange Money | `orange_money` | `ORANGE_MONEY` | 1er (défaut) | Simulation |
| Moov Money | `moov_money` | `MOOV_MONEY` | 2e | Simulation |
| Wave | `wave` | `WAVE` | 3e | Simulation |
| Carte bancaire | `carte_bancaire` | `CARTE_BANCAIRE` | 4e | Simulation |
| Espèces à la livraison | `especes` | `ESPECES` | 5e | Réel (pas de simulation) |

La carte bancaire est nouvelle en 0.9.0 : le boutiquier peut l'enregistrer
comme moyen de paiement, et payer une commande par carte. Tant que
l'agrégateur carte n'est pas branché, le paiement par carte est une
simulation étiquetée comme les mobile money.

## 3. Parcours

### 3.1 Le boutiquier enregistre ses moyens de paiement

Écran : « Ma boutique » → « Mes moyens de paiement ».

- **Mobile money (Orange / Moov / Wave)** : le boutiquier choisit
  l'opérateur et saisit son numéro (8 chiffres, Mali). Le numéro complet
  n'est **jamais conservé** : seuls les 2 derniers chiffres et le libellé
  masqué (`Orange Money ••• •• 01`) sont stockés, localement et sur le
  serveur. Le numéro complet sert uniquement à la vérification au moment
  de l'enregistrement, puis il est jeté.
- **Carte bancaire** : le boutiquier saisit le numéro, la date
  d'expiration et le titulaire dans un formulaire « prêt pour la
  tokenisation ». Le numéro complet et le CVV ne sont **jamais stockés** :
  seuls les 4 derniers chiffres (`•••• 1234`) et le réseau détecté
  (Visa / Mastercard / autre) sont conservés. En production, le numéro
  part directement vers le prestataire de paiement qui renvoie un
  **jeton (token)** — c'est ce jeton, jamais le numéro, qui est conservé
  côté Koroboro. En 0.9.0 (simulation), aucun appel réel n'est fait : le
  formulaire enregistre uniquement l'affichage masqué et indique
  clairement que la carte n'est pas encore reliée à un vrai prestataire.
- **Suppression** : le boutiquier peut retirer un moyen enregistré à tout
  moment (il devient inactif, jamais effacé de l'historique des
  transactions passées).
- **Hors ligne** : l'enregistrement part dans la file de synchronisation
  (action `moyen_paiement`, FIFO, idempotente) comme les autres actions
  du boutiquier ; il est visible immédiatement sur le téléphone.

### 3.2 Le boutiquier paie une commande

1. Au panier, il choisit le moyen. Si un moyen est enregistré pour cet
   opérateur, son libellé masqué s'affiche (« Compte enregistré :
   Orange Money ••• •• 01 »).
2. À la confirmation (B09), `ChoixPaiement` initie le paiement
   (`POST /api/paiements/initier`). La création de la commande a déjà
   initié le paiement côté serveur ; une seconde initiation renvoie 409
   « déjà payée » et l'écran relit l'état réel (comportement inchangé).
3. Le paiement aboutit sur le **compte marchand de l'entreprise**
   (admin). En simulation, le statut est `SIMULATION_PAYE`, la référence
   est préfixée `-SIM-`, et le bandeau SIMULATION s'affiche : aucun
   argent ne bouge.
4. Une ligne est ajoutée au registre des transactions (type
   `paiement_commande`, §4) — localement sur le téléphone et côté
   serveur.
5. Règle de cohérence (inchangée) : une commande payée (vraiment ou en
   simulation) n'apparaît **jamais** « À encaisser » chez le livreur ;
   `montantAEncaisser = 0`. Seules les espèces restent à encaisser.

### 3.3 L'admin voit, reçoit et contrôle

Écran admin : Menu → « Paiements & registre » (aussi lié depuis
« Finances & recettes »).

- **Moyens de paiement enregistrés, par boutique** : uniquement les
  libellés masqués (`+223 ••• •• 01`, `•••• 1234`) et le réseau. Aucun
  numéro complet n'est visible, ni stocké — il n'y a rien à « démasquer ».
- **Vue de règlement (ce qui est arrivé sur le compte entreprise)** :
  totaux reçus par moyen de paiement et par boutique (statuts `PAYE` /
  `SIMULATION_PAYE`), avec le total réseau. Les paiements en attente
  (espèces non encore encaissées) sont distingués des paiements reçus.
- **Registre des transactions** : toutes les opérations, avec référence,
  date, boutique, moyen, montant, statut, et le journal d'audit
  (événements horodatés : initiation, confirmation, encaissement,
  remise). Bouton « Actualiser (serveur) » pour rapatrier le registre
  serveur quand on est en ligne.

### 3.4 Promotions

L'admin crée une promotion : un produit, une remise **en % (1–99 %) ou
en montant fixe (1 FCFA minimum, toujours inférieure au prix)**,
une période de validité (début / fin), active ou non.

- **Application** : le prix remisé s'applique dans le catalogue
  (prix barré + badge « Promo −10 % » / « −500 FCFA »), le panier
  (remise par ligne, sous-total, remises, total à payer) et la
  confirmation (détail de la remise). Le minimum de commande
  (20 000 FCFA, EXEMPLE) se contrôle sur le **total à payer** (après
  remise).
- **Source de vérité** : le serveur. Le mobile affiche un aperçu ; à la
  création de la commande, le serveur **recalcule** la remise depuis
  ses propres promotions actives et fige le prix remisé ligne par ligne
  (`prixAvantPromotion`, `promotionId`), le sous-total, la remise totale
  et le total à payer. Une promotion expirée ou désactivée entre
  l'affichage et l'envoi ne s'applique pas.
- **Traçabilité** : la commande conserve `remise`, `sousTotal` et la
  liste `promotionsAppliquees` (promotion, produit, montant remisé) ;
  le registre des transactions porte le montant réellement payé.
- **Création** : admin en ligne uniquement (comme les autres actions
  admin) ; la promotion est créée sur le serveur et reprise dans le
  tirage (`GET /api/sync/pull`) pour tous les téléphones.
- **Remise sur la fiche produit (v0.9.1, D44)** : la remise se définit
  aussi directement sur le produit, à la création comme à l'édition
  (section « Promotion / remise » de la fiche) — même modèle, mêmes
  règles, même liste : la remise créée sur une fiche apparaît dans la
  section « Promotions » et inversement. Elle voyage vers le serveur
  dans la charge des actions de synchro `produit` / `produit_modif`
  (création atomique avec le produit, sans course) ; à l'édition,
  l'ancienne remise en vigueur est désactivée et remplacée.

## 4. Registre des transactions (modèle de données)

### Mobile (`TransactionRegistre`, `apps/mobile/src/data/seed.ts`)

```ts
interface EvenementJournal { date: string; evenement: string; }
interface TransactionRegistre {
  id: string;            // TRX-… (référence unique)
  reference: string;     // même valeur que id, affichée partout
  type: 'paiement_commande' | 'encaissement_livraison' | 'remise_especes' | 'remboursement_credit';
  commandeId?: string;
  boutiqueId: string;
  boutiqueNom: string;
  moyen: MoyenPaiement;  // especes | orange_money | moov_money | wave | carte_bancaire
  montant: number;       // FCFA, montant réellement payé / encaissé / remis
  statut: 'EN_ATTENTE' | 'PAYE' | 'SIMULATION_PAYE' | 'ECHEC';
  simulation: boolean;   // vrai tant que ce n'est pas un vrai débit opérateur
  date: string;
  journal: EvenementJournal[];  // audit : chaque étape horodatée
}
```

Types d'opérations enregistrées :

| Type | Quand | Montant |
|---|---|---|
| `paiement_commande` | paiement d'une commande initié/confirmé (mobile money simulé, carte simulée, espèces en attente) | total à payer de la commande |
| `encaissement_livraison` | le livreur confirme une livraison et encaisse des espèces | espèces réellement encaissées (0 si déjà payée en mobile money — aucune ligne dans ce cas) |
| `remise_especes` | le livreur remet ses espèces à l'admin (caisse du jour) | montant remis |
| `remboursement_credit` | un client du boutiquier rembourse son crédit (cahier) | montant remboursé — **sans le nom du client** (voir §5.3) |

### Serveur (`Transaction`, `server/prisma/schema.prisma`)

Mêmes champs (montant `Int`, statut `String`, `simulation Boolean`,
`journal Json` — tableau d'événements horodatés). Référence unique
`TRX-<commandeId>` pour un paiement de commande, `TRX-LIV-<commandeId>`
pour un encaissement à la livraison, `TRX-RMB-<id>` pour un
remboursement de crédit. Création idempotente (upsert par référence) :
un renvoi de synchronisation ne crée jamais de doublon.

### Autres modèles serveur (0.9.0)

- `Promotion` : produit, type (`POURCENTAGE` / `MONTANT_FIXE`), valeur,
  début, fin, active, créé par / le.
- `MoyenEnregistre` : boutique, type (moyen), `labelMasque`,
  `derniersChiffres` (2 pour un téléphone, 4 pour une carte), titulaire
  (facultatif), actif, créé le. **Aucune colonne pour un numéro complet,
  un PIN ou un CVV — le schéma lui-même rend le stockage impossible.**
- `Commande` : `remise Int` (0 par défaut), `promotionsAppliquees String?`
  (JSON : liste {promotionId, produitId, remise}).
- `MoyenPaiement` : ajout de `CARTE_BANCAIRE`.

## 5. RÈGLES DE SÉCURITÉ ABSOLUES

### 5.1 Jamais de donnée bancaire brute

- **Aucun numéro de carte complet, aucun code PIN, aucun CVV n'est
  JAMAIS stocké** — ni dans l'app, ni dans la base locale, ni dans la
  base serveur, ni dans les journaux, ni dans la file de synchronisation.
- La tokenisation est faite **par le prestataire de paiement
  uniquement** : en production, le numéro de carte part directement du
  téléphone vers le prestataire (page ou SDK sécurisé), qui renvoie un
  jeton ; seul le jeton est conservé. Koroboro ne voit jamais le numéro.
- Le serveur **refuse** toute charge contenant un numéro complet, un PIN
  ou un CVV (422 « Donnée bancaire brute refusée ») : la validation est
  dans le schéma (pas de colonne), dans la route (champs interdits
  rejetés) et dans le libellé d'API (seuls `type`, `derniersChiffres`,
  `titulaire` sont acceptés).
- **Affichage masqué uniquement** : téléphone `+223 ••• •• 01`
  (2 derniers chiffres), carte `•••• 1234` (4 derniers chiffres). Il
  n'existe aucun écran « voir le numéro complet ».

### 5.2 Aucune clé réelle inventée

- Aucun identifiant marchand, aucune clé API, aucun secret, aucune URL
  d'API réelle n'est codé dans le projet. Les adaptateurs réels restent
  des **adaptateurs de simulation** tant qu'Issa n'a pas fourni les
  comptes marchands et les clés (§6).
- Les clés, quand elles arriveront, vivront **en variables
  d'environnement côté serveur uniquement** (jamais dans le code, jamais
  dans l'app mobile, jamais dans le dépôt Git). Le webhook opérateur
  répond 501 tant qu'aucune intégration réelle n'est configurée, et sa
  signature devra être vérifiée avant toute prise en compte.
- Le bandeau **SIMULATION** reste affiché sur chaque paiement mobile
  money et carte tant que l'intégration réelle n'est pas branchée.

### 5.3 Confidentialité (APDP)

- Le cahier de crédit du boutiquier reste **100 % privé** : le nom et le
  téléphone du client ne quittent jamais le téléphone du boutiquier
  pour le registre. Le registre ne porte que la boutique et le montant.
  La sauvegarde serveur du cahier (déjà existante) reste visible par le
  seul boutiquier propriétaire, jamais par le réseau.
- L'admin voit les moyens de paiement **masqués** des boutiques et les
  totaux de règlement — jamais un numéro complet, jamais un client du
  cahier.

## 6. Ce qu'Issa doit obtenir — par fournisseur

Recherche vérifiée le 2026-12-08 (sources citées ; ce qui n'est pas
publié est marqué « non publié »). Les tarifs cités datent d'octobre
2026 et sont révisables : **à confirmer par écrit au moment de la
signature**.

### 6.1 Recommandation : brancher en premier CinetPay, puis Wave

| Ordre | Fournisseur | Pourquoi |
|---|---|---|
| **1er** | **CinetPay** (agrégateur) | Une seule intégration couvre Orange Money + Moov Money + carte bancaire au Mali ; entité malienne (CINETPAY MALI SARL, Bamako, Hamdallaye ACI 2000), agréé établissement de paiement par la BCEAO ; sandbox ; tarifs publics. Seule ombre : confirmer que Wave Mali est inclus, sinon ajouter Wave en direct. |
| **2e** | **Wave (direct)** | API la plus simple (une seule clé), frais les plus bas (~1 %), 3e wallet malien que CinetPay ne couvre pas avec certitude. Alternative locale : Kori (Mali, 3 wallets, pas de carte). |
| **3e** | **Orange Money (direct)** | Le wallet le plus répandu au Mali, mais l'onboarding est le plus lourd (boutique Orange, KYA, approbation, application par pays). Seulement si le volume le justifie. |
| **Dernier** | **Moov Money (direct)** | Aucune documentation API publique trouvée pour le Mali : passer par CinetPay/Kori et demander en parallèle à Moov Africa Malitel s'il existe une API marchand. |

### 6.2 CinetPay — à obtenir

- Un **compte marchand CinetPay Mali** (inscription en ligne sur
  cinetpay.com, un compte par pays).
- Identifiants API : **`apikey` (40 caractères) + `site_id`
  (numérique, obtenu en créant un « service »)** — les deux seuls
  identifiants requis pour tous les appels (doc v1). Des documentations
  plus récentes mentionnent aussi des clés `sk_test_` / `sk_live_` +
  mot de passe API : vérifier dans le back-office au moment de
  l'inscription quelle génération est active.
- **URL de notification** (`notify_url`) à configurer pour recevoir le
  statut des paiements (webhook CinetPay). Endpoint :
  `POST https://api-checkout.cinetpay.com/v2/payment`, devise XOF.
- **Sandbox : oui** (clés de test / mode sandbox dans le dashboard).
- **Documents :** liste exacte non publiée ; délai de revue documentaire
  cité par des tiers : 24 à 72 h.
- **Frais Mali (grille publique citée par plusieurs sources
  concordantes, octobre 2026 — à confirmer)** : Orange Money 2,5 % ;
  Moov Money 2 % ; Visa/Mastercard 3,5 % ; fourchette globale 1,5–3,5 %
  selon le volume ; Mass Payout 1,5 %. Règlement marchand en 24–48 h
  (jusqu'à 8 jours max selon les CGU).
- **À vérifier à l'ouverture du compte : Wave Mali est-il inclus ?**
  Les listes de moyens CinetPay citent Wave pour la Côte d'Ivoire et
  le Sénégal ; Wave Mali n'est pas confirmé explicitement.
- Sources : https://cinetpay.com ;
  https://docs.cinetpay.com/api/1.0-fr/checkout/initialisation ;
  https://github.com/alex-migwi/africa-stack-skills/blob/HEAD/pan-african/uemoa/cinetpay/SKILL.md

### 6.3 Wave (direct) — à obtenir

- Un **compte Wave Business Mali** (portail business.wave.com).
  « To use these APIs, you need a Wave Business Account. »
- **Une seule clé API** par portefeuille : `Authorization: Bearer
  wave_sn_prod_…` (base `https://api.wave.com`, endpoints
  `/v1/checkout/sessions` pour l'encaissement, plus Payout API et
  Balance & Reconciliation API). La clé est liée à **un seul wallet** ;
  une clé par wallet si plusieurs. **Clés par pays** : Wave est
  structuré par pays (entités juridiques séparées) — il faut une clé /
  un onboarding **Mali** distinct. Wave est présent au Mali (entité
  Wave SA, RCCM Ma.Bko.2018.B.6094, monnaie électronique avec UBA Mali
  comme émetteur, sous supervision BCEAO).
- **Signature de requête (recommandée)** : secret de signature
  `wave_sn_AKS_…`, header `Wave-Signature:
  t={timestamp},v1={HMAC-SHA256}` ; **whitelisting IP** possible dans
  le portail.
- **Webhook : oui.** Enregistrer une URL HTTPS dans le portail ;
  événements (paiements terminés/échoués, fonds reçus…), réponse 2xx
  sous 5 s, gestion des doublons, retries automatiques, signature
  `Wave-Signature` à vérifier. **Ne jamais croire un webhook sur
  parole** : vérifier le paiement côté serveur en appelant l'API de
  session.
- **Sandbox : pas de sandbox dédié** — confirmé par la documentation
  Wave elle-même : utiliser un compte Wave classique + un business de
  test (petits montants réels possibles).
- **Documents :** liste exacte pour le Mali non publiée ; onboarding
  KYB classique (RCCM + immatriculation fiscale), délai cité 1 à 3
  jours pour un compte marchand.
- **Frais : ~1 % pour le marchand** (le plus bas des trois wallets),
  avec les **premiers 20 000 FCFA de paiements quotidiens gratuits**,
  selon la page Wave Business telle que relevée en octobre 2026 par
  des sources secondaires ; un plafond de 5 000 FCFA par transaction
  est également cité — **tarif à confirmer pour le Mali au moment de
  l'onboarding**.
- Attention : il existe **deux « Wave » différents** — Wave mobile
  money (docs.wave.com, wave.com/business — celui-ci) et Wave logiciel
  comptable américain (developer.waveapps.com — factures, à ne pas
  utiliser pour le Mali).
- Sources : https://docs.wave.com/business ;
  https://docs.wave.com/webhook ;
  https://articles.kollekt.africa/mobile-money/wave-api

### 6.4 Orange Money Mali (direct) — à obtenir

- Un **compte marchand Orange Money** : service WebPay / M Payment
  réservé aux marchands. S'inscrire en **boutique Orange** dans le pays
  d'activité et être un commerçant officiellement enregistré,
  « fully KYA compliant » (KYA = Know Your Agent / connaissance du
  marchand).
- Une **application sur Orange Developer** : compte sur
  developer.orange.com, application souscrivant à l'API **Orange Money
  WebPay**. API « dev » pour les tests et API par pays pour la
  production — Mali : `orange-money-webpay/ml/v1`.
- **3 identifiants** : `client_id` + `client_secret` (application
  Orange Developer, utilisés en Basic Base64 pour obtenir un access
  token OAuth2, `grant_type=client_credentials`) ; `merchant_key`
  (clé marchand, fournie par Orange / l'équipe business locale dans le
  cadre du contrat marchand, une par pays).
- **3 URL de callback à fournir côté serveur** : `return_url` (retour
  client après paiement), `cancel_url` (annulation), `notif_url`
  (notification serveur — le webhook Orange). Le client paie ensuite
  avec un mot de passe temporaire (OTP) généré par USSD sur son mobile.
- **Sandbox : oui.** API de développement
  `orange-money-webpay/dev/v1`, devise de test **OUV** (et non XOF) ;
  production Mali :
  `https://api.orange.com/orange-money-webpay/ml/v1/webpayment`,
  devise XOF.
- **Documents :** registre de commerce / RCCM « ou autres documents
  selon la législation locale » + conformité KYA complète. La liste
  exacte des pièces pour le Mali n'est **pas publiée** sur le portail
  développeur — à demander à l'opérateur local Orange Mali.
- **Frais : non publiés** sur developer.orange.com (la FAQ officielle
  comporte la question des coûts mais le contenu n'est pas lisible
  publiquement). Des sources secondaires non officielles évoquent
  ~1,5–2 % pour Orange Money marchand — **à confirmer par contrat**,
  non retenu comme fait vérifié.
- **Étapes** : s'inscrire comme marchand → intégrer l'API → encaisser.
  Les API sont testables avant la mise en production ; le passage en
  production exige une **approbation des équipes Orange** (nouvelle
  application « ML » + comptes marchand/abonné Mali production).
- Sources : https://developer.orange.com/apis/om-webpay ;
  https://developer.orange.com/apis/om-webpay/faq

### 6.5 Moov Money Mali (direct) — à obtenir : contacter l'opérateur

- **Aucun portail développeur public ni documentation API trouvés**
  pour Moov Money Mali. Les sites officiels de Moov Africa Malitel
  (moovafrica.ml) décrivent Moov Money uniquement comme service client
  (transferts, retraits, factures, paiement marchand « SANI » en
  boutique), sans aucune page « API / développeur / compte marchand en
  ligne ».
- MobiCash est l'ancien nom : le service de Sotelma-Malitel a été
  rebaptisé **Moov Money** (15 décembre 2021), opéré en partenariat
  avec la banque **BDM-SA**.
- **Conséquence pratique : l'intégration directe Moov Money Mali ne
  peut pas être préparée à partir de sources publiques.** Il faut
  contacter directement Moov Africa Malitel (service clients 222 depuis
  un mobile Moov, selon leur site) pour demander : existence d'une API
  marchand, identifiants, webhook, documents et tarifs.
- **En attendant : passer par un agrégateur.** CinetPay (Moov Money
  Mali 2 %) et Kori (Moov Money accepté sur ses liens de paiement et
  son API marchande) encaissent Moov Mali aujourd'hui — c'est le seul
  chemin documenté pour encaisser Moov Money Mali par API serveur.
- Sandbox / webhook / frais (direct) : **non publiés / non trouvables.**
- Sources : http://www.moovafrica.ml/particulier/mobile/SVA/Pages/MyMoov.aspx ;
  https://www.kori.ml/en/business

### 6.6 Kori (agrégateur 100 % Mali, option à évaluer en parallèle)

- Couverture vérifiée : **Orange Money + Wave + Moov Money, les trois
  wallets maliens, sur un seul compte**, règlement sur un solde unique
  en XOF. Liens de paiement (WhatsApp/SMS), Kori Go au comptoir (QR),
  payouts vers les trois wallets.
- API marchande : collections, payouts, liens de paiement, **webhooks
  signés**, allowlist IP, 2FA. Exemple documenté :
  `POST https://gateway.kori.ml/merchant/api/payment-links`.
- **Sandbox : oui** (« Test everything with fake money before going
  live — even while your documents are reviewed »).
- Onboarding : 4 étapes — demander le compte (invitation par e-mail),
  fournir détails de l'entreprise + **documents d'immatriculation** ;
  contact publié : contact@kori.ml.
- **Frais : non publiés** sur la page lue. **Carte bancaire : non
  mentionnée** — Kori ne couvre (d'après la page lue) que les wallets,
  pas la carte. Il ne remplace donc pas CinetPay pour la carte.
- Source : https://www.kori.ml/en/business

### 6.7 Carte bancaire (hors agrégateur) — ne pas retenir en premier

- **DPO Group** (Network International) : couvre le Mali (code ML,
  22 pays) et accepte Visa, Mastercard, Amex + mobile money dont
  Orange Money. Réserve : Moov Money et Wave Mali ne sont pas nommés
  sur les sources lues ; frais cités par des tiers ~2–3 %, sur devis ;
  documents et sandbox non publiés — à demander à DPO.
- **Flutterwave : ne pas retenir comme premier choix pour le Mali.**
  Sa liste officielle des pays avec exigences d'onboarding marchand ne
  comprend pas le Mali (statut « Unclear », parcours « Rest of the
  world » aux produits non précisés). Cartes + mobile money en général,
  mais **pas de confirmation d'encaissement marchand depuis le Mali**.
- Conclusion : la carte passe par **CinetPay** en premier (3,5 % cité,
  à confirmer), DPO en plan B.

### 6.8 Checklist pour Issa

- [ ] **CinetPay** : compte marchand Mali → `apikey` + `site_id` (+
  vérifier la génération de clés `sk_test_` / `sk_live_`) ; documents
  d'entreprise (RCCM etc. — liste exacte à confirmer à l'inscription) ;
  URL de notification serveur ; **confirmer que Wave Mali est inclus**.
- [ ] **Wave** : compte Wave Business Mali → clé API
  (`wave_sn_prod_…`, rôles Checkout) ; secret de signature optionnel ;
  IP du serveur pour le whitelisting ; URL webhook HTTPS.
- [ ] **Orange** : compte marchand Orange Money (boutique Orange Mali,
  RCCM + KYA) → `client_id` + `client_secret` + `merchant_key` Mali ;
  3 URL (return / cancel / notif).
- [ ] **Moov** : aucun identifiant public — demander à Moov Africa
  Malitel (ou passer par CinetPay / Kori) ; ne rien développer en
  direct tant qu'il n'y a pas de documentation officielle.
- [ ] **Kori (option)** : demander le compte marchand
  (contact@kori.ml) → invitation, documents d'immatriculation, clé API
  marchande.
- [ ] **Décision à prendre** : quel(s) fournisseur(s) brancher en
  premier — recommandation : **CinetPay seul d'abord** (Orange + Moov +
  carte), puis **Wave direct** (ou Kori si ses frais sont compétitifs).

## 7. Endpoints (0.9.0)

| Méthode | Route | Rôle | Description |
|---|---|---|---|
| POST | `/api/paiements/initier` | boutiquier | `{commandeId, moyen}` — accepte désormais `CARTE_BANCAIRE` ; 201, 409 si déjà payée ; crée la ligne du registre |
| GET | `/api/paiements/:id` | boutiquier / admin / livreur | Statut, libellé, `montantAEncaisser` (inchangé) |
| POST | `/api/paiements/webhook` | public (opérateur) | **501** tant que l'intégration réelle n'est pas configurée (inchangé) |
| GET | `/api/promotions` | tous | Promotions (actives + passées ; le mobile n'applique que les actives en période) |
| POST | `/api/promotions` | admin | Crée une promotion (validation : % 1–99, montant fixe < prix, fin > début) |
| PATCH | `/api/promotions/:id` | admin | Active / désactive une promotion |
| GET | `/api/moyens-enregistres` | boutiquier (sa boutique) / admin (toutes) | Moyens enregistrés — **masqués uniquement** |
| POST | `/api/moyens-enregistres` | boutiquier | Enregistre un moyen — refuse tout numéro complet / PIN / CVV (422) |
| DELETE | `/api/moyens-enregistres/:id` | boutiquier (le sien) / admin | Désactive un moyen (jamais effacé de l'historique) |
| GET | `/api/transactions` | admin | Registre des transactions (`?boutiqueId`, `?statut`) |
| GET | `/api/transactions/:reference` | admin | Une transaction + son journal d'audit |
| POST | `/api/sync` | tous | Actions `moyen_paiement` (nouveau) ; `commande` applique désormais les promotions côté serveur ; `livraison` et `remboursement` créent leur ligne de registre |
| GET | `/api/sync/pull` | tous | Ajoute `promotions` (actives) aux données tirées |

## 8. Ce qui reste à faire (après les clés d'Issa)

1. Remplacer **un seul** adaptateur de simulation par l'appel API réel
   (CinetPay d'abord) — l'interface ne change pas.
2. Configurer le webhook (URL HTTPS, vérification de la signature,
   idempotence par référence) et passer le 501 à une vraie gestion.
3. Brancher la tokenisation carte (page / SDK du prestataire) : le
   formulaire actuel ne fait que préparer l'affichage masqué.
4. Migrer la base vers PostgreSQL hébergé avant toute mise en
   production (le déploiement hébergé est déjà bloqué par la migration
   `20261205004241_init` — voir DECISIONS.md ; à réparer / baseliner).
5. Réconcilier le registre local (démo, par téléphone) avec le registre
   serveur quand le serveur hébergé sera en place : en production, le
   serveur est la seule source du registre.
