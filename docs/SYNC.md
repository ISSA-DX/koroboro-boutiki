# Synchronisation mobile ↔ serveur — Koroboro Boutiki (phase 2)

Principe (CDC §9) : **hors ligne d'abord**. Le téléphone fonctionne sans
réseau ; les actions faites hors ligne partent au retour du réseau, sans
doublon, et le mobile récupère ensuite les données à jour.

## 1. Vue d'ensemble

```
Mobile (file d'actions)                Serveur (Express + Prisma)
─────────────────────────              ─────────────────────────
enregistrerAction(type,       PUSH      POST /api/sync (UNE action
  résumé, charge) ──────────► FIFO,        à la fois, FIFO)
  une par une, avec               ◄────── résultat par action
  idempotenceKey unique                 (ok / erreur, sans doublon)
                              PULL
GET /api/sync/pull ──────────► prix publiés, commandes du rôle,
GET /api/sync/etat ──────────► tournées, horodatage serveur
```

- **PUSH** : `apps/mobile/src/lib/sync.ts` (`envoyerUneAction`) +
  `apps/mobile/src/lib/store.ts` (`synchroniserMaintenant`, déclenchée
  au retour du réseau et par le bouton « Synchroniser »).
- **PULL** : `tirerDonnees()` (GET /api/sync/pull) ; les commandes du
  serveur font foi pour les commandes connues, les commandes locales
  pas encore sur le serveur sont conservées. La date de dernière
  synchronisation est affichée par `BarreSynchro` sur chaque écran.

## 2. Idempotence (reprise sur échec sans doublon)

- Chaque action porte une `idempotenceKey` unique, générée par le
  mobile (`'A' + horodatage + aléatoire`, voir `store.ts`).
- Côté serveur (`server/src/lib/sync.ts`, table `ActionSync`) :
  - premier envoi : l'action s'exécute, le résultat est stocké ;
  - nouvel envoi de la même clé : **aucune ré-exécution**, le résultat
    stocké est renvoyé avec `dejaExistante: true` ;
  - erreur métier (ex. commande sous le minimum, 422) : le résultat
    n'est **pas** stocké — l'action peut être renvoyée après correction.
- Une action en erreur n'arrête pas les suivantes (la file continue en
  FIFO) ; elle passe au statut `erreur`, visible dans l'écran « File »,
  et elle est retentée à la prochaine synchronisation.
- Cas particulier — commande : `POST /api/commandes` accepte aussi
  `id` et `idempotenceKey` ; un second envoi renvoie la commande
  existante (200 + `dejaExistante: true`) au lieu d'en créer une autre.

## 3. Types d'actions et charges utiles

| Type | Écran | Charge utile (`payload`) | Effet serveur |
|---|---|---|---|
| `commande` | Catalogue (B08) | `{id, boutiqueId, lignes: [{produitId, quantite}], paiement}` | Crée la commande (prix figés, minimum 20 000 FCFA EXEMPLE, rupture → 409) + fiche Paiement |
| `credit` | Cahier (B13) | `{boutiqueId, client, montant, telephone?, note?}` | Sauvegarde serveur du crédit (boutiquier propriétaire seul) |
| `remboursement` | Cahier (B13) | idem | Transaction négative (dette diminuée) |
| `stock` | Mon stock (B20–B23) | `{boutiqueId, produitId, type, quantite, motif?}` | `MouvementStock` (quantités seulement) ; type ∈ RECEPTION, VENTE, PERIME, ACHAT_AILLEURS, COMPTAGE |
| `reception` | Réception (B26) | `{commandeId, lignes: [{produitId, quantiteRecue}]}` | Mouvements RECEPTION + commande/livraison LIVREE ; quantité reçue > commandée → 422 |
| `signalement` | Tournée (L03) | `{commandeId?, type, message}` | `Signalement` (livreur) |
| `diagnostic` | Visites (N04) | `{boutiqueId, produitsManquants: [{produitId, motif?}], note?}` | `Diagnostic` (animateur/admin) |
| `livraison` | Tournée (L01) | `{commandeId, moyen?, montantEncaisse?, motifEcart?, partielle?}` | Commande/livraison LIVREE ; montant encaissé = 0 si déjà payée en mobile money ; écart sans motif → 422. **Livraison partielle (v0.6.0, statut v0.9.0)** : `montantEncaisse` = valeur des lignes livrées (≠ total) + `motifEcart` = « Produit manquant » (ou le motif choisi) + `partielle: true` ; un `signalement` automatique accompagne la livraison pour les lignes non livrées. **Partielle (v0.9.0)** : le serveur marque la commande LIVREE_PARTIELLE seulement quand `partielle: true` — un écart d'encaissement seul (ex. remise accordée, A11) laisse la commande LIVREE ; la réception boutiquier conserve LIVREE_PARTIELLE. Une commande en ECHEC_LIVRAISON ne peut pas être livrée (422 — replanification d'abord). |
| `remise_caisse` | Caisse (L02, v0.6.0) | *(action locale, sans charge)* | Aucun effet serveur : la remise est enregistrée sur le téléphone et tracée dans la file comme sauvegarde locale. |
| `visite` | Visites (N02/N03) | `{visiteId}` | Visite marquée FAITE |
| `allocation` | Admin — tableau de bord (v0.3.0) | `{allocationId?, boutiqueId, lignes: [{produitId, quantite}], jour, livreur, grossiste?}` | Crée une `Allocation` (statut PREVUE) ; **admin seul** (autre rôle → 403) ; boutique inconnue → 404 ; lignes vides ou quantité ≤ 0 → 400. Idempotence par `idempotenceKey` (même clé → résultat stocké, `dejaExistante: true`, aucune seconde ligne). `allocationId` (si fourni, sinon cuid) devient l'id de l'allocation. |
| `daily_sale` | Inventaire (v0.4.0) | `{boutiqueId, produitId, quantite, jour: "AAAA-MM-JJ"}` | Crée une `VenteJour` + un `MouvementStock` VENTE (quantités seulement, jamais de montants) ; **boutiquier (sa boutique) ou admin** (autre rôle → 403, autre boutique → 403) ; boutique/produit inconnu → 404 ; quantité ≤ 0 ou jour mal formé → 400 ; **stock insuffisant → 409, rien n'est stocké, action retentable**. Renvoie `{venteJourId, mouvementId, stockRestant}`. |
| `stock_count` | Inventaire (v0.4.0) | `{boutiqueId, lignes: [{produitId, quantiteComptee}], jour?: "AAAA-MM-JJ"}` | Crée un `Comptage` (lignes en JSON, jour = aujourd'hui par défaut, auteur = nom de session) + un `MouvementStock` COMPTAGE par ligne dont l'écart ≠ 0 (voir « Convention COMPTAGE » ci-dessous) ; mêmes rôles que `daily_sale` ; lignes vides → 400 ; quantité comptée < 0 → 400. Une ligne sans écart ne crée aucun mouvement. |
| `stock_adjust` | Inventaire (v0.4.0) | `{boutiqueId, produitId, type: "CASSE"\|"PERIME"\|"RECEPTION"\|"ACHAT_AILLEURS", quantite, motif?}` | Crée un `MouvementStock` du type indiqué ; mêmes rôles que `daily_sale` ; type hors liste ou quantité ≤ 0 → 400 ; **CASSE ou PERIME sans motif → 422** (même règle que l'écart d'encaissement sans motif, action `livraison`). |
| `paiement` | Choix du paiement (B09) | — (locale seulement) | Aucune : le paiement passe par POST /api/paiements/initier |
| `commande_validee` | Admin — Commandes (v0.9.0, circuit livreur D39) | `{commandeId}` | **Admin seul** ; EN_ATTENTE → CONFIRMEE. |
| `commande_preparee` | Admin — Commandes (v0.9.0) | `{commandeId}` | **Admin seul** ; CONFIRMEE → PREPAREE (colis prêts au stock central). |
| `commande_assignee` | Admin — Commandes (v0.9.0) | `{commandeId, livreur, jour}` | **Admin seul** ; CONFIRMEE ou PREPAREE → ASSIGNEE, livreur nommé ; la commande apparaît dans la file de réception du livreur. |
| `commande_acceptee` | Livreur — Commandes reçues (v0.9.0) | `{commandeId}` | **Livreur seul** (le livreur assigné, nom vérifié quand il est connu) ; ASSIGNEE → ACCEPTEE. |
| `commande_refusee_livreur` | Livreur — Commandes reçues (v0.9.0) | `{commandeId, motif}` | **Livreur seul** ; ASSIGNEE → CONFIRMEE (retour à l'admin pour réassignation) + `Signalement` (type « Refus partiel »). |
| `commande_retiree` | Livreur — arrêt (v0.9.0) | `{commandeId}` | **Livreur seul** ; ACCEPTEE → EN_ROUTE (colis récupérés au stock central). |
| `echec_livraison` | Livreur — arrêt (v0.9.0) | `{commandeId, motif, note?}` | **Livreur seul** ; ASSIGNEE, ACCEPTEE ou EN_ROUTE → ECHEC_LIVRAISON ; `Livraison` en statut PROBLEME + `Signalement` ; la commande attend une replanification admin. |
| `commande_replanifiee` | Admin — Commandes (v0.9.0) | `{commandeId}` | **Admin seul** ; ECHEC_LIVRAISON → CONFIRMEE. |
| `message_livraison` | Fil de discussion d'une livraison (v0.9.0) | `{commandeId, texte, messageId}` | **Livreur, admin ou boutiquier de la commande** ; crée un `MessageLivraison` (≤ 500 caractères) ; idempotence par `messageId` (même clé → résultat stocké, `dejaExistante: true`, aucun second message). |
| `produit` | Admin — Catalogue (v0.5.0) | `{produitId, nom, categorie, formatLivraison, formatVente, prixVente, prixAchat, ventesSemaine, image?, boutiques?, promotion?}` | **Admin seul** ; crée le `Produit` + son prix dans la liste en vigueur. **Remise (v0.9.1, D44)** : `promotion?` = `{id?, type: 'pourcentage' \| 'montant_fixe', valeur, debut, fin}` — créée avec le produit, dans la même action (mêmes bornes que POST /api/promotions : % 1–99, fixe 1 FCFA au moins et < prix) ; un refus de la promotion est signalé en note sans faire échouer l'action. |
| `produit_modif` | Admin — Catalogue (phase 2) | `{produitId, nom?, categorie?, formatLivraison?, formatVente?, image?, ventesSemaine?, boutiques?, promotionAction?}` | **Admin seul** ; modifie la fiche (hors prix, publiés à part). **Remise (v0.9.1, D44)** : `promotionAction?` = `{mode: 'creer', promotion, desactiverId?}` (remplace la remise en vigueur) ou `{mode: 'desactiver', promotionId}` (supprime la remise) ; un refus est signalé en note sans faire échouer l'action. |
| `produit_retrait` | Admin — Catalogue (phase 2) | `{produitId, retire}` | **Admin seul** ; retire le produit du catalogue (`retire: true`) ou l'y remet (`retire: false`). |

**Actions sans charge utile** : elles restent locales et passent
« envoyées » comme sauvegarde locale (ex. écritures du cahier de
crédit quand l'écran n'envoie pas de charge, actions admin tracées
dans la file). Depuis la phase finale, les actions de terrain du
livreur et de l'animateur portent leur charge (voir tableau) ; restent
sans charge : la visite **reportée** (le serveur n'a pas d'état
« reportée »), la visite **planifiée** par l'animateur (pas
d'endpoint de création — la visite n'existe pas côté serveur), et
l'action `tournee` (démarrage/fin de tournée, pas de type serveur).
Pour un diagnostic, `produitsManquants` porte les 5 manques N04
(stock / prix / crédit / local / autre) avec leur remarque — ce ne
sont pas des références du catalogue (le serveur stocke ce champ
tel quel, en JSON).

### Convention COMPTAGE (v0.4.0) — « mise à jour », pas écart

Le stock se dérive du journal `MouvementStock`, jamais d'une table de
stock (`server/src/lib/stock.ts`, `calculerStocks`) :

- `RECEPTION`, `ACHAT_AILLEURS` : entrée (+quantité) ;
- `VENTE`, `PERIME`, `CASSE` : sortie (−quantité) ;
- `COMPTAGE` : **mise à jour** — le mouvement porte la quantité
  **comptée** (pas l'écart) et le stock du produit est **remplacé** par
  cette quantité à ce moment du journal ; le motif précise
  `comptage : attendu X, compté Y`.

C'est la convention déjà appliquée côté mobile
(`apps/mobile/src/lib/store.ts`, `enregistrerMouvement` : le mode
« compte » remplace le stock local par la quantité saisie et envoie
`{type: 'COMPTAGE', quantite}` avec la quantité comptée). L'action
`stock_count` ne crée donc de mouvement que pour les lignes dont la
quantité comptée diffère du stock attendu — une ligne sans écart ne
crée aucun mouvement, et le stock dérivé après le comptage vaut
exactement la quantité comptée.

## 4. Endpoints

| Méthode | Route | Rôle | Description |
|---|---|---|---|
| POST | `/api/sync` | tous | Une action de la file (`{idempotenceKey, type, payload}`) → `{statut: 'ok'\|'erreur', message, dejaExistante?}` |
| GET | `/api/sync/etat` | tous | Horodatage serveur, liste de prix en vigueur, dernière commande, nombre de commandes |
| GET | `/api/sync/pull` | tous | Prix publiés, commandes visibles pour le rôle, tournées (livreur/admin), **allocations visibles pour le rôle (v0.3.0)**, **inventaire visible pour le rôle (v0.4.0)**, **messages de livraison visibles pour le rôle (v0.9.0, D39)**, horodatage serveur |
| POST | `/api/commandes/:id/preparer` | admin | CONFIRMEE → PREPAREE (v0.9.0, circuit livreur) |
| POST | `/api/commandes/:id/assigner` | admin | CONFIRMEE ou PREPAREE → ASSIGNEE (`{livreur, jour}`) (v0.9.0) |
| POST | `/api/commandes/:id/accepter` | livreur | ASSIGNEE → ACCEPTEE (v0.9.0) |
| POST | `/api/commandes/:id/refuser-livraison` | livreur | ASSIGNEE → CONFIRMEE + signalement (`{motif}`) (v0.9.0) |
| POST | `/api/commandes/:id/retirer` | livreur | ACCEPTEE → EN_ROUTE (colis récupérés au stock central) (v0.9.0) |
| POST | `/api/commandes/:id/echec` | livreur | ASSIGNEE, ACCEPTEE ou EN_ROUTE → ECHEC_LIVRAISON (`{motif, note?}`) (v0.9.0) |
| POST | `/api/commandes/:id/replanifier` | admin | ECHEC_LIVRAISON → CONFIRMEE (v0.9.0) |
| POST | `/api/commandes/:id/prise-en-compte` | admin | EN_ATTENTE → CONFIRMEE (prise en compte — la validation du circuit passe aussi par l'action `commande_validee` en file) |
| GET | `/api/commandes/:id/messages` | livreur, admin, boutiquier (de la commande) | Fil de discussion d'une livraison (v0.9.0) |
| POST | `/api/commandes/:id/messages` | livreur, admin, boutiquier (de la commande) | Envoie un message dans le fil (`{texte, idempotenceKey?}`) (v0.9.0) |
| GET | `/api/inventaire/:boutiqueId` | boutiquier (sa boutique), admin | Inventaire d'une boutique (v0.4.0) : stock par produit, jours restants, quantité suggérée, alertes, ventes du jour, 20 derniers mouvements — voir §7 |
| GET | `/api/inventaire` | admin seul | Résumé d'inventaire par boutique (v0.4.0) : ruptures, alertes, ventes du jour, stock total — voir §7 |

### Allocations dans le pull (v0.3.0)

`GET /api/sync/pull` renvoie `allocations` : les allocations de statut
`PREVUE` ou `EN_TOURNEE`, filtrées par rôle — **ADMIN** : toutes ;
**LIVREUR** : toutes (il les livre) ; **BOUTIQUIER** : celles de sa
boutique seulement ; **ANIMATEUR** : celles des boutiques de son
quartier. Chaque élément :

```json
{
  "id": "AL-…",
  "boutiqueId": "B104",
  "boutiqueNom": "Boutique Exemple #104",
  "quartier": "Kalaban Coura",
  "lignes": [{ "produitId": "P01", "nom": "Riz Gambiaka 50 kg", "quantite": 2 }],
  "jour": "2026-12-12",
  "livreur": "Livreur Exemple",
  "grossiste": "Grossiste Exemple",
  "statut": "PREVUE"
}
```

Le `nom` de chaque ligne est résolu depuis le catalogue serveur
(repli : le `produitId` si le produit est inconnu).

Authentification : token Bearer (téléphone + code) en priorité ;
en-têtes `X-Koroboro-*` en développement seulement (voir `docs/AUTH.md`).

## 5. Configuration (production)

- **URL du serveur** : en développement, le proxy Vite (`vite.config.ts`)
  renvoie `/api` vers `http://localhost:3001`. En production (APK
  Capacitor), définir `VITE_API_URL` vers l'URL du serveur déployé
  (ex. `https://api.koroboro-boutiki.ml`) avant `npm run build`.
- **Base de données** : **PostgreSQL depuis la v0.4.0** (voir
  `docs/POSTGRES.md` — développement local, tests, et hébergement à
  décider par Issa). SQLite n'était utilisé qu'en développement
  jusqu'à la v0.3.0 ; la table `ActionSync` (clé primaire
  `idempotenceKey`) fonctionne à l'identique sur PostgreSQL.
- **Concurrence** : deux téléphones peuvent synchroniser la même
  boutique ; l'idempotence protège des doublons, mais pas des
  conflits de contenu (dernier arrivé gagne pour les mouvements de
  stock, qui sont un journal — jamais écrasés).

## 6. Tests

`server/tests/api.test.ts` (`npm test` côté serveur) : commande sous le
minimum → 422 sans création, rupture → 409, synchro idempotente (même
clé deux fois → une seule commande), écart d'encaissement avec/sans
motif, pull (prix + commandes + horodatage), allocation admin
(création, idempotence, refus non-admin, charge invalide) et pull des
allocations par rôle, connexion par e-mail (admin e-mail uniquement,
boutiquier téléphone ou e-mail), et depuis la v0.4.0 : ventes du jour
(création + idempotence + stock insuffisant → 409), comptage (écart →
mouvement COMPTAGE, sans écart → aucun mouvement), ajustement de stock
(CASSE sans motif → 422, rôle livreur refusé), inventaire par boutique
et résumé admin, et `inventaire` dans le pull par rôle. Les tests
tournent sur PostgreSQL (base temporaire par processus, voir
`docs/POSTGRES.md` §2).

## 7. Inventaire (v0.4.0)

`GET /api/inventaire/:boutiqueId` — **boutiquier (sa boutique
seulement, autre boutique → 403) ou admin** (livreur/animateur → 403) :

```json
{
  "boutiqueId": "B104",
  "jour": "2026-12-05",
  "stock": [
    { "produitId": "P01", "nom": "Riz Gambiaka 50 kg", "image": "…", "quantite": 8, "joursRestants": 4, "quantiteSuggeree": 6, "alerte": "vert" }
  ],
  "ventesJour": [{ "produitId": "P01", "nom": "Riz Gambiaka 50 kg", "quantite": 2 }],
  "totalVentesJour": 2,
  "mouvements": [ /* 20 derniers MouvementStock, plus récents d'abord */ ]
}
```

Calcul (valeurs **EXEMPLE** — DECISIONS.md D2, à confirmer par Issa) :

- `joursRestants` = stock / (ventes VENTE des 14 derniers jours / 14) ;
  `null` quand il n'y a aucune consommation sur 14 jours ;
- `quantiteSuggeree` = max(0, arrondi-sup(conso moyenne × 7 − stock)) ;
- `alerte` : `rupture` si quantité 0, `rouge` si ≤ 1 jour restant,
  `ambre` si ≤ 3 jours, sinon `vert`.

`GET /api/inventaire` — **admin seul** : un résumé par boutique
(`{boutiqueId, nom, quartier, produitsEnRupture, produitsAAlerte,
ventesJourTotal, stockTotal}`).

### Inventaire dans le pull (v0.4.0)

`GET /api/sync/pull` renvoie en plus `inventaire` : un élément par
boutique visible — **ADMIN** : toutes ; **LIVREUR** : toutes (il les
livre) ; **BOUTIQUIER** : sa boutique seulement ; **ANIMATEUR** : les
boutiques de son quartier :

```json
{
  "boutiqueId": "B104",
  "stock": { "P01": 8, "P02": 3 },
  "ventesJour": [{ "produitId": "P01", "quantite": 2 }]
}
```

Le `stock` est dérivé des mouvements (même convention COMPTAGE que
ci-dessus) et `ventesJour` porte les ventes du jour (table `VenteJour`).
