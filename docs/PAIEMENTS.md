# Paiements — Koroboro Boutiki (phase 2)

## 0. Nouveautés 0.9.0 — voir `../PAIEMENTS-ARCHITECTURE.md`

- **Carte bancaire, 5ᵉ moyen** : adaptateur `adaptateurCarte`
  (simulation, préfixe `CARTE`), ajouté au tableau du §2 et à l'écran
  mobile (5 moyens : Orange, Moov, Wave, Carte, Espèces).
- **Registre des transactions** : `server/src/lib/transactions.ts`
  (`enregistrerTransaction`, upsert par référence, journal d'audit qui
  s'enrichit sans doublon) ; endpoints `GET /api/transactions` et
  `GET /api/transactions/:reference` (admin seul) ; références
  `TRX-<commandeId>`, `TRX-LIV-…`, `TRX-RC-…`, `TRX-RMB-…`.
  Côté mobile : `registreTransactions` dans le magasin local,
  écran admin « Paiements & registre ».
- **Moyens enregistrés (masqués)** : `MoyenEnregistre` en base (label
  masqué + derniers chiffres seulement — aucune colonne pour un numéro
  complet, un PIN ou un CVV) ; endpoints `GET/POST/DELETE
  /api/moyens-enregistres` ; toute donnée brute est refusée avec 422
  (`server/src/lib/moyens.ts`).
- **Promotions** : `server/src/lib/promotions.ts` (recalcul serveur à
  la commande) ; endpoints `GET/POST/PATCH /api/promotions` ; le pull
  de synchro renvoie les promotions.
- L'architecture complète, la liste exacte de ce qu'Issa doit obtenir
  par fournisseur et la recommandation (CinetPay en premier) sont dans
  `../PAIEMENTS-ARCHITECTURE.md` (détail : `DECISIONS.md` D35).

## 1. État actuel : SIMULATION CLAIREMENT ÉTIQUETÉE

**Aucun argent ne bouge.** Aucun identifiant marchand, aucune URL
d'API réelle, aucune clé n'est inventée ni codée dans ce projet. Tant
que l'intégration opérateur réelle n'est pas branchée (voir §4), les
paiements mobile money sont des **simulations** :

- le serveur renvoie le statut `SIMULATION_PAYE` et `simulation: true` ;
- l'écran mobile affiche le bandeau **« SIMULATION — pas un vrai
  paiement »** ;
- la fiche `Paiement` en base porte `simulation = true` et une
  référence préfixée `-SIM-` ;
- les espèces restent le seul paiement réel (`EN_ATTENTE` jusqu'à la
  confirmation de livraison par le livreur).

## 2. Architecture (une interface, un adaptateur par opérateur)

Fichier : `server/src/lib/payments.ts`.

```ts
interface FournisseurPaiement {
  moyen: 'ORANGE_MONEY' | 'MOOV_MONEY' | 'WAVE' | 'ESPECES';
  simulation: boolean;              // vrai tant que l'API réelle n'est pas branchée
  initier(commandeId, montant): Promise<TentativePaiement>;
  verifierStatut(reference): Promise<TentativePaiement | null>;
  gererWebhook(corps): Promise<{ ok: boolean; message: string }>;
}
```

| Adaptateur | Opérateur | Ordre à l'écran | État |
|---|---|---|---|
| `adaptateurOrangeMoney` | Orange Money | **1er (défaut Q1)** | Simulation |
| `adaptateurMoovMoney` | Moov Money | 2e | Simulation |
| `adaptateurWave` | Wave | 3e | Simulation |
| `adaptateurCarte` | Carte bancaire | 4e (v0.9.0) | Simulation |
| `adaptateurEspeces` | Espèces à la livraison | 5e | Réel (pas de simulation) |

Pour brancher un opérateur réel, on remplace **un seul** adaptateur par
une implémentation qui appelle la vraie API — l'interface, les
endpoints et l'écran mobile ne changent pas.

Écran mobile : `apps/mobile/src/screens/Paiement.tsx`
(`ChoixPaiement`) — Orange Money sélectionné par défaut, bandeau
SIMULATION pour les trois mobile money, résultat affiché avec le
libellé du serveur. À brancher sur la confirmation de commande (B09).

## 3. Endpoints

| Méthode | Route | Rôle | Description |
|---|---|---|---|
| POST | `/api/paiements/initier` | boutiquier | `{commandeId, moyen}` → fiche `Paiement` (201) ; 409 si déjà payée |
| GET | `/api/paiements/:id` | boutiquier / admin / livreur | Statut, libellé, `montantAEncaisser` |
| POST | `/api/paiements/webhook` | public (opérateur) | **501** tant que l'intégration réelle n'est pas configurée |

La création de commande (`POST /api/commandes`) crée aussi la fiche
`Paiement` liée, via l'adaptateur du moyen choisi.

## 4. Point d'intégration : ce qu'il faut obtenir (à faire avant le pilote)

Pour chaque opérateur mobile money, il faut obtenir **auprès de
l'opérateur** (jamais inventé) :

1. **Compte marchand** : identifiant marchand / `merchantId`, nom du
   compte qui reçoit l'argent (celui du réseau Koroboro Boutiki).
2. **Clés d'API** : clé publique / clé secrète (ou `accessToken` +
   `refreshToken` selon l'opérateur) — à stocker en **variables
   d'environnement** du serveur (`ORANGE_MONEY_API_KEY`, etc.), jamais
   dans le code ni dans le dépôt.
3. **URL de callback / webhook** : l'URL publique du serveur déployé
   (`https://api.…/api/paiements/webhook`) à déclarer chez
   l'opérateur, pour recevoir la confirmation de paiement.
4. **Numéro marchand** : le numéro Orange Money / Moov / Wave qui
   reçoit les paiements, et le libellé qui s'affiche chez le payeur.

Où brancher (une fois les éléments ci-dessus obtenus) :

- `server/src/lib/payments.ts` : remplacer l'`AdaptateurSimulation`
  de l'opérateur par un adaptateur réel — `initier()` appelle l'API
  d'initiation (et renvoie la référence opérateur), `verifierStatut()`
  interroge l'API opérateur, `gererWebhook()` vérifie la signature
  du callback et met à jour la fiche `Paiement` (`PAYE`, `simulation:
  false`).
- `server/src/index.ts` (`POST /api/paiements/webhook`) : retirer le
  501 et appeler `adaptateur.gererWebhook()` après vérification de
  la signature.
- `.env` (serveur) : ajouter les clés ; `.env.example` : documenter
  les noms des variables (sans valeur).
- `docs/PAIEMENTS.md` (§1) : retirer la mention SIMULATION pour
  l'opérateur branché, et retirer le bandeau côté mobile pour ce
  moyen-là (le bandeau reste pour les opérateurs non branchés).

## 5. Règle de cohérence « À encaisser » (appliquée côté serveur)

Une commande dont le paiement est `PAYE` ou `SIMULATION_PAYE` ne
doit **jamais** apparaître « À encaisser » chez le livreur :

- `GET /api/tournees` et `GET /api/commandes` renvoient
  `montantAEncaisser` : **0** si payée (vraiment ou en simulation),
  sinon le total de la commande ;
- le libellé renvoyé est `Payé (SIMULATION — pas un vrai paiement)`
  en simulation, `Payé` en réel, `À encaisser à la livraison` sinon ;
- la confirmation de livraison (`livraison` en synchro) encaisse 0
  quand la commande est déjà payée, et enregistre le montant
  réellement encaissé + le motif d'écart quand il y a un écart en
  espèces (écart sans motif → 422).

La règle vit dans `server/src/lib/commandes.ts`
(`montantAEncaisser`) et `server/src/lib/payments.ts` (`estPaye`) —
jamais seulement côté mobile.

## 6. Tests

`server/tests/api.test.ts` : paiement Orange Money simulé étiqueté
(statut `SIMULATION_PAYE`, `simulation: true`, libellé avec
SIMULATION), commande payée → `montantAEncaisser: 0`, commande en
espèces → `montantAEncaisser: total`, tournée livreur cohérente,
webhook → 501.
