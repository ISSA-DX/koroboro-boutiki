# Authentification téléphone + code — Koroboro Boutiki (phase 2)

## 1. Parcours (écrans B01/T01)

Un compte = une personne = un rôle (CDC §7.3). Le mobile n'utilise
plus le sélecteur libre de rôle, sauf en **mode démo** clairement
étiqueté (lien « Essayer en mode démo » sur l'écran de connexion).

1. L'utilisateur saisit son numéro de téléphone.
2. Il saisit son code personnel à 4 chiffres.
3. Le serveur vérifie et renvoie une **session** (token, 7 jours) ;
   le mobile stocke le token et l'envoie en `Authorization: Bearer`
   sur chaque appel.

Écran mobile : `apps/mobile/src/screens/Connexion.tsx` (construit
par l'agent boutiquier, branché ici sur l'auth serveur).
Librairie mobile : `apps/mobile/src/lib/auth.ts`
(`demanderCode`, `verifierCode`, `roleDeSession`).
Serveur : `server/src/auth.ts` (signature HMAC du token).

## 2. Endpoints

| Méthode | Route | Description |
|---|---|---|
| POST | `/api/auth/demander-code` | `{telephone}` → message. En **développement**, renvoie `codeDev: '1234'` (jamais en production). En production sans SMS configuré → 503. Ne révèle pas si le numéro existe. |
| POST | `/api/auth/verifier-code` | `{telephone, code}` → `{token, role, nom, boutiqueId, quartier}` (session 7 jours) ; code faux → 401. |
| POST | `/api/auth/login` | Compatibilité phase 1 : même vérification, renvoie aussi le token. |

## 3. Le code 1234 (développement seulement, JAMAIS en production)

- En développement (`NODE_ENV` différent de `production`), le code
  de test est **1234** pour tous les comptes du seed, et il est
  affiché à l'écran en mode dev.
- En production, le code 1234 ne doit **jamais** être accepté : le
  code doit être un code à usage unique envoyé par SMS et haché en
  bcrypt/argon2 (aujourd'hui : SHA-256 + sel fixe, **dev seulement**).
- Le secret de signature des sessions (`KOROBORO_SESSION_SECRET`)
  doit être défini en variable d'environnement en production ; en
  dev, un secret fixe documenté est utilisé.

Comptes de test (seed, dev seulement) :

| Téléphone | Rôle | Portée |
|---|---|---|
| +223 00 00 00 01 | Boutiquier | Boutique Exemple #104 (Kalaban Coura) |
| +223 00 00 00 02 | Admin central | Tout le réseau du pilote |
| +223 00 00 00 03 | Livreur | Tournée Kalaban Coura |
| +223 00 00 00 04 | Animateur | Quartier Kalaban Coura |

## 4. En-têtes de développement (dev seulement)

Les en-têtes `X-Koroboro-Role`, `X-Koroboro-Boutique`,
`X-Koroboro-Quartier` restent acceptés **en développement
seulement** (mode démo, tests) ; en production (`NODE_ENV =
production`), ils sont **refusés** et seul le token Bearer compte.
Un token invalide ou expiré → 401 « Session invalide ou expirée —
reconnectez-vous. »

## 5. Ce qu'il faut avant un pilote réel

1. **Envoi de SMS** : brancher un fournisseur SMS agréé au Mali
   (ex. via un agrégateur) sur `POST /api/auth/demander-code` :
   génération d'un code aléatoire à 6 chiffres, expiration courte
   (10 min), 3 essais maximum, journalisation des tentatives.
2. **Hachage des codes** : remplacer `hashCode` (SHA-256 + sel fixe)
   par bcrypt/argon2, et stocker un code haché **par demande** (avec
   expiration) plutôt qu'un code fixe par compte.
3. **Secret de session** : `KOROBORO_SESSION_SECRET` fort et unique
   en production ; rotation prévue.
4. **Déconnexion / révocation** : prévoir une révocation côté
   serveur (liste de tokens révoqués) en cas de téléphone perdu —
   aujourd'hui, la déconnexion est locale (le token reste valide
   jusqu'à expiration, 7 jours maximum).

## 6. Tests

`server/tests/api.test.ts` : demander-code en dev (code 1234),
code faux → 401, token Bearer autorise les commandes du boutiquier.
