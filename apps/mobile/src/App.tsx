import { Fragment, useEffect, useRef, useState } from 'react';
import type { PointerEvent as PointerEventReact } from 'react';
import type { Role } from './data/seed';
import { useMagasin } from './lib/store';
import { Feuille } from './components/ui';
import {
  AccueilBoutiquier,
  CahierBoutiquier,
  CatalogueBoutiquier,
  CommandesBoutiquier,
  MaBoutique,
} from './screens/Boutiquier';
import type { NavigationBoutiquier, VueBoutiquier } from './screens/Boutiquier';
import {
  ConfirmationCommande,
  FicheClient,
  MonStock,
  NotificationsBoutiquier,
  Reception,
} from './screens/BoutiquierMetier';
import { MoyensPaiementBoutiquier } from './screens/BoutiquierPaiements';
import { MonInventaire, DetailProduitInventaire } from './screens/Inventaire';
import {
  EcranConnexionAdmin,
  EcranConnexionBoutique,
  EcranConnexionTerrain,
  EcranEntree,
  type ChoixEntree,
} from './screens/Connexion';
import { GuideRole, guideVu, marquerGuideVu, oublierGuideVu } from './screens/Guide';
import { EcranInscription } from './screens/Inscription';
import {
  EcranPresentation,
  EcranSplash,
  marquerPresentationVue,
  oublierPresentationVue,
  presentationVue,
} from './screens/Demarrage';
import {
  AccueilAdmin,
  BoutiquesAdmin,
  CommandesAdmin,
  DemandesInscriptionAdmin,
  FinancesAdmin,
  FournisseursAdmin,
  MenuAdmin,
  NotificationsAdmin,
  PaiementsAdmin,
  PrixAdmin,
  PromotionsAdmin,
  TourneesAdmin,
} from './screens/Admin';
import { CaisseLivreur, FileLivreur, HistoriqueLivreur, TourneeLivreur } from './screens/Livreur';
import { FileAnimateur, QuartierAnimateur, VisitesAnimateur } from './screens/Animateur';

/* --- Navigation par onglets -------------------------------------------------- */

interface Onglet {
  id: string;
  label: string;
}

const ONGLETS: Record<Role, Onglet[]> = {
  boutiquier: [
    { id: 'accueil', label: 'Accueil' },
    { id: 'catalogue', label: 'Catalogue' },
    { id: 'cahier', label: 'Cahier' },
    { id: 'commandes', label: 'Commandes' },
    { id: 'boutique', label: 'Ma boutique' },
  ],
  admin: [
    { id: 'accueil', label: 'Accueil' },
    { id: 'commandes', label: 'Commandes' },
    { id: 'prix', label: 'Produits' },
    { id: 'tournees', label: 'Tournées' },
    { id: 'boutiques', label: 'Boutiques' },
    { id: 'menu', label: 'Menu' },
  ],
  livreur: [
    { id: 'tournee', label: 'Tournée' },
    { id: 'caisse', label: 'Caisse' },
    { id: 'historique', label: 'Historique' },
    { id: 'file', label: 'File' },
  ],
  animateur: [
    { id: 'visites', label: 'Visites' },
    { id: 'quartier', label: 'Quartier' },
    { id: 'file', label: 'File' },
  ],
};

/* --- Icônes SVG de la barre basse (0.9.4, § 2.3) ---------------------------
   Dessins repris des maquettes (symboles i-accueil, i-grille, …) : SVG
   24×24, stroke="currentColor", stroke-width 2, fill none, affichés 22 px.
   0.9.4 (correctif final) : le « + » central admin (icône SVG `plus`
   30 px, cercle ambre) est supprimé — il recouvrait les pastilles
   actives de « Produits » / « Tournées » (vérification § 7.1). */
function IconeNav({ id }: { id: string }) {
  const commun = {
    viewBox: '0 0 24 24',
    width: 22,
    height: 22,
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
    focusable: false,
  };
  switch (id) {
    case 'accueil':
      return (
        <svg {...commun}>
          <path d="M3 11l9-8 9 8" />
          <path d="M5 10v10h14V10" />
        </svg>
      );
    case 'catalogue':
      return (
        <svg {...commun}>
          <rect x="3" y="3" width="8" height="8" rx="1.5" />
          <rect x="13" y="3" width="8" height="8" rx="1.5" />
          <rect x="3" y="13" width="8" height="8" rx="1.5" />
          <rect x="13" y="13" width="8" height="8" rx="1.5" />
        </svg>
      );
    case 'cahier':
      return (
        <svg {...commun}>
          <path d="M12 20h9" />
          <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
        </svg>
      );
    case 'commandes':
      return (
        <svg {...commun}>
          <path d="M8 6h13M8 12h13M8 18h13" />
          <circle cx="3.5" cy="6" r="1" fill="currentColor" stroke="none" />
          <circle cx="3.5" cy="12" r="1" fill="currentColor" stroke="none" />
          <circle cx="3.5" cy="18" r="1" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'boutique':
      return (
        <svg {...commun}>
          <path d="M5 21V4" />
          <path d="M5 4h12l-2.5 4L17 12H5" />
        </svg>
      );
    case 'prix':
      return (
        <svg {...commun}>
          <path d="M20.6 13.4L11 3.8A2 2 0 0 0 9.6 3.2H4a1 1 0 0 0-1 1v5.6c0 .5.2 1 .6 1.4l9.6 9.6a2 2 0 0 0 2.8 0l4.6-4.6a2 2 0 0 0 0-2.8z" />
          <circle cx="7.5" cy="7.5" r="1.2" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'tournees':
    case 'tournee':
      return (
        <svg {...commun}>
          <circle cx="6" cy="19" r="2.5" />
          <circle cx="18" cy="5" r="2.5" />
          <path d="M8.5 19H15a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h6.5" />
        </svg>
      );
    case 'boutiques':
      return (
        <svg {...commun}>
          <path d="M4 10v11h16V10" />
          <path d="M3 6l1.5-3h15L21 6a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0z" />
          <path d="M9 21v-6h6v6" />
        </svg>
      );
    case 'menu':
      return (
        <svg viewBox="0 0 24 24" width={22} height={22} fill="currentColor" aria-hidden="true" focusable="false">
          <circle cx="12" cy="5" r="1.8" />
          <circle cx="12" cy="12" r="1.8" />
          <circle cx="12" cy="19" r="1.8" />
        </svg>
      );
    case 'caisse':
      return (
        <svg {...commun}>
          <rect x="2" y="6" width="20" height="12" rx="2" />
          <circle cx="12" cy="12" r="3" />
          <path d="M5.5 9.5h.01M18.5 14.5h.01" />
        </svg>
      );
    case 'historique':
      return (
        <svg {...commun}>
          <path d="M3 12a9 9 0 1 0 3-6.7" />
          <path d="M3 4v5h5" />
          <path d="M12 7v5l3.5 2" />
        </svg>
      );
    case 'file':
      return (
        <svg {...commun}>
          <path d="M21 12a9 9 0 1 1-2.6-6.4" />
          <path d="M21 3v6h-6" />
        </svg>
      );
    case 'visites':
      return (
        <svg {...commun}>
          <rect x="5" y="4" width="14" height="17" rx="2" />
          <path d="M9 4a3 3 0 0 1 6 0" />
          <path d="M9 13l2 2 4-4" />
        </svg>
      );
    case 'quartier':
      return (
        <svg {...commun}>
          <path d="M12 21s-7-5.5-7-11a7 7 0 0 1 14 0c0 5.5-7 11-7 11z" />
          <circle cx="12" cy="10" r="2.5" />
        </svg>
      );
    default:
      return (
        <svg {...commun}>
          <circle cx="12" cy="12" r="8" />
        </svg>
      );
  }
}

/* --- Onglet parent des vues de détail du boutiquier (0.9.4, § 2.4) --------
   Le même calcul sert au menu haut et à la barre basse : en vue de détail,
   c'est l'onglet parent qui est actif. */
const PARENT_DETAIL: Record<string, string> = {
  confirmation: 'commandes',
  reception: 'commandes',
  inventaire: 'catalogue',
  'detail-produit': 'catalogue',
  stock: 'catalogue',
  notifications: 'accueil',
  'fiche-client': 'cahier',
  'moyens-paiement': 'boutique',
};

/* --- Menu haut par rôle (0.9.4, § 2.1) --------------------------------------
   Destinations existantes uniquement, aucun nouvel écran.
   - `onglet` : onglet (ou onglet parent) de l'axe.
   - `detailVue` : vue de détail boutiquier ouverte par l'axe.
   - `ancre` : identifiant d'élément vers lequel défiler (l'axe est actif
     quand il vient d'être touché ; à l'ouverture, c'est l'onglet parent
     qui est actif — une seule puce ambre, maquettes 01/03/04 ;
     l'élément lui-même est ajouté par les tracks Livreur / Animateur). */
interface AxeMenuHaut {
  label: string;
  onglet: string;
  detailVue?: 'inventaire' | 'stock' | 'notifications' | 'moyens-paiement';
  ancre?: string;
}

const MENU_HAUT: Record<Role, AxeMenuHaut[]> = {
  boutiquier: [
    { label: 'Accueil', onglet: 'accueil' },
    { label: 'Catalogue', onglet: 'catalogue' },
    { label: 'Cahier', onglet: 'cahier' },
    { label: 'Commandes', onglet: 'commandes' },
    { label: 'Ma boutique', onglet: 'boutique' },
    { label: 'Inventaire', onglet: 'catalogue', detailVue: 'inventaire' },
    { label: 'Mon stock', onglet: 'catalogue', detailVue: 'stock' },
    { label: 'Notifications', onglet: 'accueil', detailVue: 'notifications' },
    { label: 'Moyens de paiement', onglet: 'boutique', detailVue: 'moyens-paiement' },
  ],
  admin: [
    { label: 'Tableau de bord', onglet: 'accueil' },
    { label: 'Commandes', onglet: 'commandes' },
    { label: 'Produits', onglet: 'prix' },
    { label: 'Tournées', onglet: 'tournees' },
    { label: 'Boutiques', onglet: 'boutiques' },
    { label: 'Finances', onglet: 'finances' },
    { label: 'Fournisseurs', onglet: 'fournisseurs' },
    { label: 'Promotions', onglet: 'promotions' },
    { label: 'Paiements', onglet: 'paiements' },
    { label: 'Comptes', onglet: 'demandes' },
    { label: 'Menu', onglet: 'menu' },
  ],
  livreur: [
    { label: 'Tournée', onglet: 'tournee' },
    { label: 'Carte de ma tournée', onglet: 'tournee', ancre: 'ancre-carte-tournee' },
    { label: 'Commandes reçues', onglet: 'tournee', ancre: 'ancre-commandes-recues' },
    { label: 'Caisse', onglet: 'caisse' },
    { label: 'Historique', onglet: 'historique' },
    { label: 'File', onglet: 'file' },
  ],
  animateur: [
    { label: 'Visites', onglet: 'visites' },
    { label: 'Quartier', onglet: 'quartier' },
    { label: 'Diagnostics', onglet: 'quartier', ancre: 'ancre-diagnostics' },
    { label: 'Aide à la commande', onglet: 'quartier', ancre: 'ancre-aide-commande' },
    { label: 'File', onglet: 'file' },
  ],
};

export default function App() {
  const magasin = useMagasin();
  const [onglet, setOnglet] = useState('accueil');
  const [ancreActive, setAncreActive] = useState<string | null>(null);
  // 0.9.4 (track 5) : ancre du menu haut dernièrement touchée (livreur /
  // animateur). Une seule puce ambre à la fois : à l'ouverture, c'est
  // l'onglet parent qui est actif (maquettes 01/03/04) ; après un tap sur
  // une ancre, c'est cette ancre qui l'est (tests menu-haut-094). Les
  // puces de détail boutiquier (Inventaire, Mon stock…) ne sont jamais
  // actives elles-mêmes : c'est leur parent (Catalogue) qui l'est (§ 2.4).
  // 0.5.0 : intentions de navigation ponctuelles entre écrans admin —
  // « + Ajouter un produit » (tableau de bord → formulaire d'ajout ouvert)
  // et « Allouer le stock de départ » (catalogue → fiche boutique, formulaire
  // d'allocation ouvert). Chaque intention ne vaut qu'une fois.
  const [ouvrirAjout, setOuvrirAjout] = useState(false);
  const [cibleBoutique, setCibleBoutique] = useState<string | null>(null);
  const [ouvrirAllocation, setOuvrirAllocation] = useState(false);
  // Écran de connexion choisi sur l'écran d'entrée (v0.3.0).
  const [choix, setChoix] = useState<ChoixEntree | null>(null);
  // Première ouverture (v0.9.3, D46) : splash puis présentation (3 écrans),
  // une seule fois. Le splash ne s'affiche que quand la présentation n'a
  // pas encore été vue ; ensuite, l'app ouvre directement la connexion.
  const [presentationFaite, setPresentationFaite] = useState(presentationVue());
  const [demarrageTermine, setDemarrageTermine] = useState(false);
  useEffect(() => {
    if (presentationVue()) return;
    const minuteur = window.setTimeout(() => setDemarrageTermine(true), 1500);
    return () => window.clearTimeout(minuteur);
  }, []);
  function terminerPresentation() {
    marquerPresentationVue();
    setPresentationFaite(true);
  }
  function revoirPresentation() {
    oublierPresentationVue();
    setPresentationFaite(false);
    setDemarrageTermine(true);
  }
  // Guide revu à la demande (bouton « Revoir le guide »).
  const [revoirGuide, setRevoirGuide] = useState(false);
  // Le guide vient d'être terminé : localStorage seul ne déclenche pas de
  // re-rendu, il faut un état React.
  const [guideTermine, setGuideTermine] = useState(false);
  // Vue de détail du boutiquier (hors onglets) : B09, B14, B16, B20–B26.
  const [detail, setDetail] = useState<VueBoutiquier | null>(null);
  // 0.9.4 : filtre de l'inventaire boutiquier, porté par App et passé en
  // prop `filtre` à MonInventaire. « Alertes » (AccueilBoutiquier, track
  // Boutiquier, déjà en place) ouvre l'inventaire filtré « À surveiller »
  // en appelant nav.aller({ vue: 'inventaire', filtre: 'À surveiller' }) —
  // la variante 'inventaire' de VueBoutiquier porte déjà ce `filtre`.
  // Reste au track Boutiquier : déclarer la prop `filtre?: string` sur
  // MonInventaire (screens/Inventaire.tsx) et l'appliquer à son filtre
  // interne. Le menu haut « Inventaire » rouvre l'inventaire sans filtre
  // (filtre remis à null).
  const [filtreInventaire, setFiltreInventaire] = useState<string | null>(null);
  // v0.7.0 : bottom sheet de confirmation de déconnexion.
  const [feuilleDeconnexion, setFeuilleDeconnexion] = useState(false);
  // v0.7.0 : fond Mali — couches pour la parallaxe au scroll, conteneur
  // des ondes dorées au tap.
  const couchesFond = useRef<(HTMLDivElement | null)[]>([]);
  const ondesRef = useRef<HTMLDivElement>(null);
  const role = magasin.etat.role;

  // v0.7.0 (design v2 « Comptoir ») : parallaxe du fond Mali au scroll —
  // facteurs 0,05 / 0,10 / 0,15, requestAnimationFrame, transform
  // uniquement. Désactivée si prefers-reduced-motion.
  useEffect(() => {
    if (role !== 'boutiquier') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const facteurs = [0.05, 0.1, 0.15];
    let raf = 0;
    let enAttente = false;
    function appliquer() {
      enAttente = false;
      const y = window.scrollY;
      couchesFond.current.forEach((couche, i) => {
        if (couche) couche.style.transform = `translate3d(0, ${y * facteurs[i]}px, 0)`;
      });
    }
    function onScroll() {
      if (!enAttente) {
        enAttente = true;
        raf = requestAnimationFrame(appliquer);
      }
    }
    appliquer();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(raf);
    };
  }, [role]);

  // v0.7.0 : onde dorée au tap (0,7 s), à l'endroit touché.
  function ondeAuTap(e: PointerEventReact<HTMLDivElement>) {
    if (role !== 'boutiquier') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const conteneur = ondesRef.current;
    if (!conteneur) return;
    const onde = document.createElement('span');
    onde.className = 'onde';
    onde.style.left = `${e.clientX}px`;
    onde.style.top = `${e.clientY}px`;
    conteneur.appendChild(onde);
    window.setTimeout(() => onde.remove(), 750);
  }

  // Première ouverture (v0.9.3, D46) : splash puis présentation, avant la
  // connexion. Une fois la présentation vue, l'app ouvre directement la
  // connexion.
  if (!role && !presentationFaite) {
    if (!demarrageTermine) return <EcranSplash />;
    return <EcranPresentation onTerminer={terminerPresentation} />;
  }

  // Connexion par espace (v0.3.0) : écran d'entrée, puis l'écran de
  // connexion propre à chaque rôle. Un compte = une personne = un rôle
  // (CDC §7.3).
  if (!role) {
    if (choix === 'admin') {
      return <EcranConnexionAdmin magasin={magasin} onRetour={() => setChoix(null)} />;
    }
    if (choix === 'boutique') {
      return <EcranConnexionBoutique magasin={magasin} onRetour={() => setChoix(null)} />;
    }
    if (choix === 'livreur' || choix === 'animateur') {
      return <EcranConnexionTerrain magasin={magasin} role={choix} onRetour={() => setChoix(null)} />;
    }
    if (choix === 'inscription') {
      return <EcranInscription magasin={magasin} onRetour={() => setChoix(null)} />;
    }
    return <EcranEntree magasin={magasin} onChoisir={setChoix} onRevoirPresentation={revoirPresentation} />;
  }

  // Guide de première ouverture (v0.3.0, v0.6.0 : le livreur a son guide) : une fois par rôle, re-voyable.
  const guideAFaire =
    (role === 'admin' || role === 'boutiquier' || role === 'livreur' || role === 'animateur') && !guideTermine && (revoirGuide || !guideVu(role));
  if (guideAFaire) {
    return (
      <GuideRole
        role={role}
        onTerminer={() => {
          marquerGuideVu(role);
          setRevoirGuide(false);
          setGuideTermine(true);
        }}
      />
    );
  }

  function revoirLeGuide() {
    if (!role) return;
    oublierGuideVu(role);
    setGuideTermine(false);
    setRevoirGuide(true);
  }

  const nav: NavigationBoutiquier = {
    aller: (vue) => {
      // 0.9.4 : « Alertes » → inventaire filtré « À surveiller » (voir
      // le commentaire sur filtreInventaire ci-dessus). Sans filtre dans
      // la vue (ex. « Vendre ce produit » depuis le stock), le filtre
      // est remis à zéro pour ne pas rouvrir un inventaire filtré.
      if (vue.vue === 'inventaire') {
        setFiltreInventaire(vue.filtre ?? null);
      }
      setAncreActive(null);
      setDetail(vue);
    },
    allerOnglet: (id) => {
      setDetail(null);
      setFiltreInventaire(null);
      setAncreActive(null);
      setOnglet(id);
    },
  };

  const onglets = ONGLETS[role];
  // Sous-écrans admin accessibles depuis le menu (hors barre de navigation,
  // spec v2 : 5 destinations max + tiroir/menu).
  const ongletsAdminCaches = ['finances', 'fournisseurs', 'notifications', 'promotions', 'paiements', 'demandes'];
  const idsAutorises =
    role === 'admin'
      ? [...onglets.map((o) => o.id), ...ongletsAdminCaches]
      : onglets.map((o) => o.id);
  const ongletActif = idsAutorises.includes(onglet) ? onglet : onglets[0].id;
  // 0.9.4 (§ 2.4) : en vue de détail boutiquier, c'est l'onglet parent
  // (PARENT_DETAIL) qui est actif — même calcul pour le menu haut et la
  // barre basse.
  const ongletEffectif =
    role === 'boutiquier' && detail ? (PARENT_DETAIL[detail.vue] ?? ongletActif) : ongletActif;
  // Sur un sous-écran admin, c'est l'onglet « Menu » qui est mis en avant.
  const ongletNavActif =
    role === 'admin' && ongletsAdminCaches.includes(ongletEffectif) ? 'menu' : ongletEffectif;

  // 0.9.4 (§ 2.1) : navigation du menu haut — onglet, vue de détail ou
  // ancre (défilement vers l'élément, ajouté par les tracks Livreur /
  // Animateur ; sans l'élément, on reste sur l'onglet parent).
  function allerAxe(axe: AxeMenuHaut) {
    if (axe.ancre) {
      setDetail(null);
      setFiltreInventaire(null);
      setOnglet(axe.onglet);
      setAncreActive(axe.ancre);
      window.setTimeout(() => {
        const cible = document.getElementById(axe.ancre!);
        if (cible && typeof cible.scrollIntoView === 'function') {
          cible.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }, 60);
      return;
    }
    if (axe.detailVue) {
      if (axe.detailVue === 'inventaire') setFiltreInventaire(null);
      setAncreActive(null);
      setDetail({ vue: axe.detailVue });
      return;
    }
    setDetail(null);
    setFiltreInventaire(null);
    setAncreActive(null);
    setOnglet(axe.onglet);
  }

  function seDeconnecter() {
    magasin.deconnecter();
    setDetail(null);
    setFiltreInventaire(null);
    setAncreActive(null);
    setOnglet('accueil');
    setChoix(null);
    setRevoirGuide(false);
    setGuideTermine(false);
  }

  // v0.7.0 : l'en-tête (logo + nom) ramène à l'accueil du rôle.
  function allerAccueil() {
    setDetail(null);
    setFiltreInventaire(null);
    setAncreActive(null);
    setOnglet('accueil');
  }

  return (
    <div className={role === 'boutiquier' ? 'espace-boutiquier' : undefined} onPointerDown={ondeAuTap}>
      {/* v0.7.0 : fond Mali (bogolan / indigo / Dogon, médaillons, lueur) —
          boutiquier seulement, fixe sur la fenêtre. */}
      {role === 'boutiquier' && (
        <div className="fond-mali" aria-hidden="true">
          <div
            className="fm-couche"
            ref={(el) => {
              couchesFond.current[0] = el;
            }}
          >
            <div className="fm-motif fm-bogolan" />
          </div>
          <div
            className="fm-couche"
            ref={(el) => {
              couchesFond.current[1] = el;
            }}
          >
            <div className="fm-motif fm-indigo" />
          </div>
          <div
            className="fm-couche"
            ref={(el) => {
              couchesFond.current[2] = el;
            }}
          >
            <div className="fm-motif fm-dogon" />
          </div>
          <div className="medaillon medaillon-1" />
          <div className="medaillon medaillon-2" />
          <div className="lueur" />
        </div>
      )}
      <div className="ondes" aria-hidden="true" ref={ondesRef} />

      <header className="entete-app">
        <button type="button" className="entete-accueil" onClick={allerAccueil} aria-label="Retour à l'accueil">
          <img src="/images/logo-symbole.png" alt="" style={{ width: 32, height: 32, borderRadius: 8 }} />
          <strong>Koroboro Boutiki</strong>
        </button>
        {/* v0.4.2 (fusion PR #1) : plus de bouton d'en-tête — « Se déconnecter »
            est en bas de chaque page, une seule fois (pied de page, D27). */}
        {/* 0.9.4 (§ 2.1) : menu haut — barre de puces défilante, actif
            ambre, synchronisé avec l'onglet courant et les vues de détail.
            Pas de menu haut sur la connexion / présentation / inscription
            (ces écrans quittent App avant ce rendu). Les puces portent
            aria-label="Section …" pour ne pas entrer en collision avec les
            requêtes de test getByRole('button', { name: 'Commandes' }). */}
        <nav className="menu-haut" aria-label="Menu des sections">
          {MENU_HAUT[role].map((axe) => {
            // 0.9.4 (track 5) : une seule puce active — l'ancre touchée
            // si elle l'a été, sinon l'onglet courant ; les puces de
            // détail ne sont jamais actives (le parent l'est, § 2.4).
            const actif = axe.ancre
              ? ancreActive === axe.ancre
              : axe.detailVue
                ? false
                : ongletEffectif === axe.onglet && ancreActive === null;
            return (
              <button
                key={axe.label}
                type="button"
                className={`chip-menu${actif ? ' actif' : ''}`}
                aria-label={`Section ${axe.label}`}
                aria-current={actif ? 'true' : undefined}
                onClick={() => allerAxe(axe)}
              >
                {axe.label}
              </button>
            );
          })}
        </nav>
      </header>

      {role === 'boutiquier' && detail?.vue === 'confirmation' && (
        <ConfirmationCommande magasin={magasin} commandeId={detail.commandeId} nav={nav} />
      )}
      {role === 'boutiquier' && detail?.vue === 'reception' && (
        <Reception magasin={magasin} commandeId={detail.commandeId} nav={nav} />
      )}
      {role === 'boutiquier' && detail?.vue === 'stock' && (
        <MonStock magasin={magasin} nav={nav} ongletInitial={detail.onglet} />
      )}
      {role === 'boutiquier' && detail?.vue === 'inventaire' && (
        <MonInventaire
          magasin={magasin}
          nav={nav}
          filtre={filtreInventaire ?? undefined}
          produitId={detail.produitId}
        />
      )}
      {role === 'boutiquier' && detail?.vue === 'detail-produit' && (
        <DetailProduitInventaire magasin={magasin} produitId={detail.produitId} nav={nav} />
      )}
      {role === 'boutiquier' && detail?.vue === 'notifications' && (
        <NotificationsBoutiquier magasin={magasin} nav={nav} />
      )}
      {role === 'boutiquier' && detail?.vue === 'fiche-client' && (
        <FicheClient magasin={magasin} creditId={detail.creditId} nav={nav} />
      )}
      {role === 'boutiquier' && detail?.vue === 'moyens-paiement' && (
        <MoyensPaiementBoutiquier magasin={magasin} nav={nav} />
      )}

      {(!detail || role !== 'boutiquier') && (
        <>
          {role === 'boutiquier' && ongletActif === 'accueil' && <AccueilBoutiquier magasin={magasin} nav={nav} />}
          {role === 'boutiquier' && ongletActif === 'catalogue' && <CatalogueBoutiquier magasin={magasin} nav={nav} />}
          {role === 'boutiquier' && ongletActif === 'cahier' && <CahierBoutiquier magasin={magasin} nav={nav} />}
          {role === 'boutiquier' && ongletActif === 'commandes' && <CommandesBoutiquier magasin={magasin} nav={nav} />}
          {role === 'boutiquier' && ongletActif === 'boutique' && <MaBoutique magasin={magasin} nav={nav} onRevoirGuide={revoirLeGuide} />}

          {role === 'admin' && ongletActif === 'accueil' && (
            <AccueilAdmin
              magasin={magasin}
              onNaviguer={setOnglet}
              onAjouterProduit={() => {
                setOuvrirAjout(true);
                setOnglet('prix');
              }}
            />
          )}
          {role === 'admin' && ongletActif === 'commandes' && <CommandesAdmin magasin={magasin} />}
          {role === 'admin' && ongletActif === 'prix' && (
            <PrixAdmin
              magasin={magasin}
              ouvrirAjout={ouvrirAjout}
              onAjoutOuvert={() => setOuvrirAjout(false)}
              onAllouerStock={(boutiqueId) => {
                setCibleBoutique(boutiqueId);
                setOuvrirAllocation(true);
                setOnglet('boutiques');
              }}
            />
          )}
          {role === 'admin' && ongletActif === 'tournees' && <TourneesAdmin magasin={magasin} />}
          {role === 'admin' && ongletActif === 'boutiques' && (
            <BoutiquesAdmin
              magasin={magasin}
              boutiqueInitiale={cibleBoutique}
              ouvrirAllocation={ouvrirAllocation}
              onIntentConsomme={() => {
                setCibleBoutique(null);
                setOuvrirAllocation(false);
              }}
            />
          )}
          {role === 'admin' && ongletActif === 'finances' && <FinancesAdmin magasin={magasin} onNaviguer={setOnglet} />}
          {role === 'admin' && ongletActif === 'fournisseurs' && <FournisseursAdmin magasin={magasin} />}
          {role === 'admin' && ongletActif === 'notifications' && <NotificationsAdmin magasin={magasin} />}
          {role === 'admin' && ongletActif === 'promotions' && <PromotionsAdmin magasin={magasin} />}
          {role === 'admin' && ongletActif === 'paiements' && <PaiementsAdmin magasin={magasin} />}
          {role === 'admin' && ongletActif === 'demandes' && <DemandesInscriptionAdmin magasin={magasin} />}
          {role === 'admin' && ongletActif === 'menu' && <MenuAdmin magasin={magasin} onNaviguer={setOnglet} onRevoirGuide={revoirLeGuide} />}

          {role === 'livreur' && ongletActif === 'tournee' && <TourneeLivreur magasin={magasin} />}
          {role === 'livreur' && ongletActif === 'caisse' && <CaisseLivreur magasin={magasin} />}
          {role === 'livreur' && ongletActif === 'historique' && <HistoriqueLivreur magasin={magasin} />}
          {role === 'livreur' && ongletActif === 'file' && <FileLivreur magasin={magasin} onRevoirGuide={revoirLeGuide} />}

          {role === 'animateur' && ongletActif === 'visites' && <VisitesAnimateur magasin={magasin} />}
          {role === 'animateur' && ongletActif === 'quartier' && <QuartierAnimateur magasin={magasin} />}
          {role === 'animateur' && ongletActif === 'file' && <FileAnimateur magasin={magasin} onRevoirGuide={revoirLeGuide} />}
        </>
      )}

      {/* v0.5.0 (demande d'Issa) : « Se déconnecter » en bas de page, une seule fois.
          v0.7.0 : la confirmation passe par une bottom sheet (Feuille). */}
      <footer className="pied-app">
        <button type="button" className="btn-deconnexion" onClick={() => setFeuilleDeconnexion(true)}>
          Se déconnecter
        </button>
      </footer>

      <Feuille
        ouvert={feuilleDeconnexion}
        titre="Se déconnecter ?"
        message="Vous reviendrez à l'écran d'entrée."
        libelleConfirmer="Oui, se déconnecter"
        onConfirmer={() => {
          setFeuilleDeconnexion(false);
          seDeconnecter();
        }}
        onAnnuler={() => setFeuilleDeconnexion(false)}
      />

      <nav className="nav-basse" aria-label="Navigation principale">
        {onglets.map((o) => (
          <Fragment key={o.id}>
            {/* 0.9.4 (correctif final avant publication, audit § 2.2) :
                bouton d'action central « + » admin SUPPRIMÉ — le cercle
                ambre recouvrait les pastilles actives de « Produits » et
                « Tournées » à 360 px et 390 px (vérification § 7.1).
                L'ajout rapide reste disponible via le bouton collant
                « + Ajouter un produit » de l'onglet Produits (PrixAdmin). */}
            <button
              type="button"
              className={`${ongletNavActif === o.id ? 'actif' : ''}${role === 'admin' && o.id === 'commandes' ? ' libelle-compact' : ''}`}
              onClick={() => {
                setDetail(null);
                setFiltreInventaire(null);
                setOnglet(o.id);
              }}
              aria-current={ongletNavActif === o.id ? 'page' : undefined}
            >
              <span className="icone" aria-hidden="true">
                <IconeNav id={o.id} />
              </span>
              <span className="libelle">{o.label}</span>
            </button>
          </Fragment>
        ))}
      </nav>
    </div>
  );
}
