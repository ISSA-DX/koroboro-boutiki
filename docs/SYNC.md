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
| `livraison` | Tournée (L01) | `{commandeId, moyen?, montantEncaisse?, motifEcart?}` | Commande/livraison LIVREE ; montant encaissé = 0 si déjà payée en mobile money ; écart sans motif → 422 |
| `visite` | Visites (N02/N03) | `{visiteId}` | Visite marquée FAITE |
| `allocation` | Admin — tableau de bord (v0.3.0) | `{allocationId?, boutiqueId, lignes: [{produitId, quantite}], jour, livreur, grossiste?}` | Crée une `Allocation` (statut PREVUE) ; **admin seul** (autre rôle → 403) ; boutique inconnue → 404 ; lignes vides ou quantité ≤ 0 → 400. Idempotence par `idempotenceKey` (même clé → résultat stocké, `dejaExistante: true`, aucune seconde ligne). `allocationId` (si fourni, sinon cuid) devient l'id de l'allocation. |
| `paiement` | Choix du paiement (B09) | — (locale seulement) | Aucune : le paiement passe par POST /api/paiements/initier |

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

## 4. Endpoints

| Méthode | Route | Rôle | Description |
|---|---|---|---|
| POST | `/api/sync` | tous | Une action de la file (`{idempotenceKey, type, payload}`) → `{statut: 'ok'\|'erreur', message, dejaExistante?}` |
| GET | `/api/sync/etat` | tous | Horodatage serveur, liste de prix en vigueur, dernière commande, nombre de commandes |
| GET | `/api/sync/pull` | tous | Prix publiés, commandes visibles pour le rôle, tournées (livreur/admin), **allocations visibles pour le rôle (v0.3.0)**, horodatage serveur |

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
- **Base de données** : SQLite en développement ; PostgreSQL prévu en
  production (CDC §7.5) — la table `ActionSync` (clé primaire
  `idempotenceKey`) y fonctionne à l'identique.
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
boutiquier téléphone ou e-mail).
