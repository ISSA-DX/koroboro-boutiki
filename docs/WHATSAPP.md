# WhatsApp — Koroboro Boutiki (phase 2)

## 1. Ce qui existe : liens wa.me et intents natifs

Module partagé : `apps/mobile/src/lib/whatsapp.ts`. Utilisé par tous
les écrans (aucun envoi automatique, aucun numéro inventé).

- `lienWhatsApp(numero, message)` → `https://wa.me/<numero>?text=…`
- `ouvrirWhatsApp(numero, message)` → ouvre WhatsApp (application sur
  mobile, web sinon) avec le message pré-rempli. L'envoi se fait
  depuis le compte WhatsApp de l'utilisateur.
- `partagerCommande(commande, numero?)` — partage une commande
  (grossiste, livreur, admin).
- `envoyerBonGrossiste(commandes, quartier, numero?)` — bon de
  commande groupée au grossiste.
- `relancerCredit(client, montant, telephoneClient?, boutiqueNom)` —
  relance de crédit, ton amical, avec le montant restant.
- `messageSignalementLivreur(commandeId, type, message)` — texte de
  signalement prêt à envoyer.

**Numéros** : aucun numéro réel n'est inventé. Quand aucun numéro
n'est fourni, le module utilise le **numéro EXEMPLE** `22300000000`
(étiqueté `NUMERO_EXEMPLE`, affiché « 00 00 00 00 (exemple) ») — à
remplacer par le vrai numéro (grossiste, client, livreur) au moment
de l'utilisation. Quand le numéro du client est connu (fiche client
du cahier), c'est lui qui est utilisé.

## 2. Ce qui n'existe pas : l'API WhatsApp Business

Aucun message n'est envoyé automatiquement par le serveur ou par
l'application. Pour envoyer des messages WhatsApp sans ouvrir
l'application (relances automatiques, confirmations de commande,
notifications de livraison), il faudrait l'**API WhatsApp Business
de Meta** — ce qu'il manquerait :

1. **Compte Meta Business** : créer un compte Meta Business Manager
   pour le réseau Koroboro Boutiki, et y rattacher un numéro de
   téléphone **vérifié** (le numéro d'envoi officiel, qui s'affichera
   chez les destinataires).
2. **Application Meta + accès à l'API** : créer une application sur
   https://developers.facebook.com, ajouter le produit « WhatsApp »,
   obtenir un **jeton d'accès permanent** (et son renouvellement) —
   à stocker en variable d'environnement du serveur
   (`WHATSAPP_TOKEN`), jamais dans le code.
3. **Modèles de messages approuvés** : chaque message automatique
   (relance crédit, confirmation de commande, livraison) doit être
   déclaré comme **modèle** (template) en français et approuvé par
   Meta avant envoi — les textes de `whatsapp.ts` sont la base de ces
   modèles.
4. **Consentement (loi malienne n° 2013-015, APDP)** : ne jamais
   envoyer de message à un client final sans son consentement — le
   consentement est recueilli en boutique, et chaque message doit
   permettre de se désinscrire (« STOP »).
5. **Branchement** : un module serveur `server/src/lib/whatsapp.ts`
   (envoi via l'API Graph Meta + journalisation des envois), un
   endpoint `POST /api/whatsapp/envoyer` (admin/animateur, avec
   contrôle du consentement), et le remplacement, écran par écran,
   des liens wa.me par l'envoi API **seulement** pour les messages
   automatiques — les partages manuels (bon au grossiste, relance
   rédigée par le boutiquier) restent des liens wa.me.

En attendant, les liens wa.me couvrent le besoin du pilote : le
boutiquier, le livreur et l'animateur envoient depuis leur propre
compte WhatsApp, avec le texte déjà écrit.
