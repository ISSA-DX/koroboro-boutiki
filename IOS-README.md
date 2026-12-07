# iOS — Koroboro Boutiki (préparation 0.9.0)

État vérifié le 2026-12-08, dans `~/workspace/koroboro-boutiki-ios-090-staging/`
(base 0.8.0 vérifiée, main `9de5088`). Le code web est PARTAGÉ entre
Android et iOS (React + Vite + TypeScript + Capacitor) : les
fonctionnalités 0.9.0 — paiements, page détail produit, sécurité —
s'appliquent donc déjà à iOS dans le code. Ce document ne couvre que le
projet natif iOS et sa mise en distribution.

## 1. État du projet iOS (vérifié)

| Élément | État |
|---|---|
| Projet Xcode | `apps/mobile/ios/App/App.xcodeproj` — présent, cible `App` |
| Bundle id | `com.koroboro.boutiki` (identique à Android) |
| Version / build | **0.9.0 / 12** (corrigé : était 1.0 / 1, jamais mis à jour) |
| Nom affiché | Koroboro Boutiki |
| Cible de déploiement | iOS 14.0 (minimum requis par Capacitor 7) ; iPhone + iPad |
| Capacitor | 7.4.0 (`@capacitor/ios`, `@capacitor/splash-screen` 7.0.5) |
| `capacitor.config.ts` | `appId` com.koroboro.boutiki, `webDir` dist, fond `#14532d` |
| Schéma Xcode partagé | `App.xcscheme` créé (il n'en existait aucun — `xcodebuild -scheme App` échouait) |
| Icônes | AppIcon complet (20 → 1024) ; **badge KB officiel, entier, rien de coupé** ; aplaties en RGB — voir §2 |
| Écran de démarrage | Splash.imageset + `LaunchScreen.storyboard` (image « Splash ») ; splash portrait/paysage dans `resources/` |
| Permissions Info.plist | **Aucune demandée** (pas de `NSCameraUsageDescription` etc.) — l'app n'utilise ni appareil photo, ni micro, ni localisation, ni contacts |
| Région de développement | `fr` (corrigé : était `en`) |
| `npx cap sync ios` | Testé sous Linux : assets web copiés, `capacitor.config.json` régénéré — `pod install` et le nettoyage Xcode ignorés (pas de CocoaPods ni de Xcode ici) |
| Build web | `npm run build` : 0 erreur (avertissement chunk > 500 Ko pré-existant) |
| Tests mobile | 124/124 PASS (base 0.8.0 ; les tests 0.9.0 des autres chantiers sont dans leurs arbres) |
| Workflow CI iOS | `.github/workflows/ios.yml` — runner macOS, build simulateur non signé (voir §3) |

## 2. Corrections apportées en 0.9.0

1. **Versions iOS** : `MARKETING_VERSION` 1.0 → **0.9.0** et
   `CURRENT_PROJECT_VERSION` 1 → **12** dans `project.pbxproj`
   (configurations Debug et Release). Sans cela, l'App Store aurait reçu
   une « version 1.0 » alors que l'app est en 0.9.0.
2. **Icônes sans canal alpha** : les 11 PNG AppIcon étaient en RGBA.
   Apple refuse une icône App Store 1024 avec canal alpha (« must not
   contain transparency »). Les 11 fichiers sont désormais en RGB —
   pixels strictement identiques (l'alpha valait 255 partout, vérifié).
   L'icône 1024 est identique à `resources/icon.png` : badge KB complet
   sur fond vert profond, rien de coupé. Le logo officiel complet
   (avec le texte « KOROBORO BOUTIKI ») reste dans `resources/logo-officiel.jpg`
   — le texte serait illisible à la taille d'une icône, d'où le badge seul.
3. **Schéma Xcode partagé** : `App.xcscheme` créé (cible App,
   `504EC3031FED79650016851F`). Indispensable pour compiler en ligne de
   commande et sur CI.
4. **Région `fr`** dans `Info.plist` (l'app est en français).
5. **Workflow CI iOS** : `.github/workflows/ios.yml` (voir §3).
6. **`package.json` mobile** : version 0.8.0 → **0.9.0** (version
   partagée web/Android/iOS).

Rien n'a été modifié côté Android (ni `build.gradle`, ni le manifeste),
ni dans les fonctionnalités (paiements, détail, sécurité : autres
chantiers 0.9.0, fusionnés séparément).

## 3. Workflow CI iOS (`.github/workflows/ios.yml`)

- Runner `macos-latest` (Xcode 16, requis par Capacitor 7).
- Déclenchement : manuel (`workflow_dispatch`) ou sur tag `v*`.
- Étapes : `npm ci` → `npm run build` → `npx cap sync ios` →
  `pod install` → `xcodebuild` pour le **simulateur** avec
  `CODE_SIGNING_ALLOWED=NO` → publication de `App.app` en artefact.
- **Aucun secret nécessaire.** Ce build ne produit PAS d'IPA
  installable sur un iPhone : il sert uniquement à détecter les erreurs
  de compilation iOS. Il n'a pas encore été déclenché (pas de push
  GitHub dans ce chantier).

## 4. Ce qu'il manque pour TestFlight / App Store

| Besoin | Qui | Détail |
|---|---|---|
| Compte Apple Developer | Issa | 99 $/an, sur https://developer.apple.com — inscription avec l'Apple ID de l'entreprise, validation d'identité (quelques jours possibles) |
| Certificats + profils | Issa (sur Mac/Xcode) | Xcode crée le certificat de distribution et le profil automatiquement quand on choisit l'équipe ; rien à acheter en plus |
| Mac avec Xcode | Issa (ou un prestataire) | Le premier Archive/IPA doit être fait sur Mac ; la CI ne peut pas signer sans les secrets |
| Fiche App Store Connect | Issa | Nom, description (français), captures d'écran iPhone/iPad, icône 1024 (déjà prête), catégorie, prix (gratuit), politique de confidentialité (URL) |
| Secrets CI (optionnel, plus tard) | Issa | Certificat `.p12` + mot de passe + profil `.mobileprovision` en secrets GitHub, pour signer l'IPA en CI |
| Keystore / signature release | Issa | Comme pour Android : ne jamais commiter de clé privée |

## 5. Checklist exacte pour Issa (quand le compte existe)

1. Créer le compte Apple Developer (99 $/an) et attendre la validation.
2. Sur un Mac : installer Xcode (App Store Mac), ouvrir
   `apps/mobile/ios/App/App.xcworkspace` (jamais le `.xcodeproj` seul).
3. Dans Xcode : sélectionner la cible `App` → onglet « Signing &
   Capabilities » → cocher « Automatically manage signing » → choisir
   son équipe (Team) Apple Developer.
4. Choisir le schéma `App`, la destination « Any iOS Device »,
   Product → Archive. Si l'archive échoue, lire l'erreur exacte —
   c'est presque toujours la signature (équipe/profil) ou un Pod.
5. Dans l'Organizer : « Distribute App » → « TestFlight & App Store »
   → envoyer. L'app apparaît dans App Store Connect sous
   « TestFlight » (traitement Apple : quelques minutes à quelques heures).
6. Dans App Store Connect : ajouter des testeurs (adresse e-mail, ils
   installent l'app TestFlight), puis tester les 4 profils
   (admin `admin@koroboro.example`, boutiquier `+223 00 00 00 01`,
   livreur `03`, animateur `04`, code `1234`).
7. Pour publier sur l'App Store : remplir la fiche (captures,
   description, confidentialité), soumettre à la revue Apple
   (quelques jours). La revue peut demander des précisions : paiements
   simulés = bien étiqueter « démo » ; aucun achat intégré tant que les
   vrais paiements ne sont pas branchés.

## 6. Limites honnêtes — ce qui n'a PAS pu être vérifié ici

- **Aucun Mac / Xcode sur cette machine Linux** : le build iOS réel
  (compilation Swift, CocoaPods, signature) n'a pas pu être exécuté
  localement. Le premier déclenchement du workflow CI macOS le
  vérifiera ; tant qu'il n'a pas tourné au vert, le projet iOS est
  « prêt sur le papier », pas « compilé ».
- `pod install` n'a pas tourné ici (pas de CocoaPods) : les Pods
  (`Capacitor`, `CapacitorCordova`, `CapacitorSplashScreen`) seront
  installés par la CI ou sur le Mac.
- L'icône a été vérifiée en pixels (badge complet, sans alpha), mais
  **pas** comme l'iPhone l'affiche (pas de simulateur ici) — à
  contrôler sur le premier build : icône bien cadrée sur l'écran
  d'accueil, écran de démarrage correct.
- Aucun test sur vrai iPhone (TestFlight) n'est possible avant le
  compte Apple Developer.
- La version iOS (0.9.0 / build 12) sera alignée avec Android à la
  fusion des quatre chantiers 0.9.0 ; si un numéro change, mettre à jour
  `MARKETING_VERSION` et `CURRENT_PROJECT_VERSION` ensemble.
