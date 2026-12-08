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
  icone: string;
}

const ONGLETS: Record<Role, Onglet[]> = {
  boutiquier: [
    { id: 'accueil', label: 'Accueil', icone: '⌂' },
    { id: 'catalogue', label: 'Catalogue', icone: '▦' },
    { id: 'cahier', label: 'Cahier', icone: '✎' },
    { id: 'commandes', label: 'Commandes', icone: '☰' },
    { id: 'boutique', label: 'Ma boutique', icone: '⚑' },
  ],
  admin: [
    { id: 'accueil', label: 'Accueil', icone: '⌂' },
    { id: 'commandes', label: 'Commandes', icone: '☰' },
    { id: 'prix', label: 'Produits', icone: '₣' },
    { id: 'tournees', label: 'Tournées', icone: '➤' },
    { id: 'boutiques', label: 'Boutiques', icone: '▦' },
    { id: 'menu', label: 'Menu', icone: '⋮' },
  ],
  livreur: [
    { id: 'tournee', label: 'Tournée', icone: '➤' },
    { id: 'caisse', label: 'Caisse', icone: '₣' },
    { id: 'historique', label: 'Historique', icone: '☰' },
    { id: 'file', label: 'File', icone: '↻' },
  ],
  animateur: [
    { id: 'visites', label: 'Visites', icone: '☰' },
    { id: 'quartier', label: 'Quartier', icone: '⌂' },
    { id: 'file', label: 'File', icone: '↻' },
  ],
};

export default function App() {
  const magasin = useMagasin();
  const [onglet, setOnglet] = useState('accueil');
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
    (role === 'admin' || role === 'boutiquier' || role === 'livreur') && !guideTermine && (revoirGuide || !guideVu(role));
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
    aller: (vue) => setDetail(vue),
    allerOnglet: (id) => {
      setDetail(null);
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
  // Sur un sous-écran admin, c'est l'onglet « Menu » qui est mis en avant.
  const ongletNavActif =
    role === 'admin' && ongletsAdminCaches.includes(ongletActif) ? 'menu' : ongletActif;

  function seDeconnecter() {
    magasin.deconnecter();
    setDetail(null);
    setOnglet('accueil');
    setChoix(null);
    setRevoirGuide(false);
    setGuideTermine(false);
  }

  // v0.7.0 : l'en-tête (logo + nom) ramène à l'accueil du rôle.
  function allerAccueil() {
    setDetail(null);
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
      </header>

      {role === 'boutiquier' && detail?.vue === 'confirmation' && (
        <ConfirmationCommande magasin={magasin} commandeId={detail.commandeId} nav={nav} />
      )}
      {role === 'boutiquier' && detail?.vue === 'reception' && (
        <Reception magasin={magasin} commandeId={detail.commandeId} nav={nav} />
      )}
      {role === 'boutiquier' && detail?.vue === 'stock' && <MonStock magasin={magasin} nav={nav} />}
      {role === 'boutiquier' && detail?.vue === 'inventaire' && <MonInventaire magasin={magasin} nav={nav} />}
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
          {role === 'animateur' && ongletActif === 'file' && <FileAnimateur magasin={magasin} />}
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
        {onglets.map((o, i) => (
          <Fragment key={o.id}>
            {/* 0.8.0 (D34) : bouton d'action central admin, façon SerQ — « + Ajouter un produit ». */}
            {role === 'admin' && i === 3 && (
              <button
                type="button"
                className="action-centrale"
                aria-label="Ajouter un produit"
                onClick={() => {
                  setDetail(null);
                  setOnglet('prix');
                  setOuvrirAjout(true);
                }}
              >
                <span className="icone" aria-hidden="true">＋</span>
              </button>
            )}
            <button
              type="button"
              className={ongletNavActif === o.id && !detail ? 'actif' : ''}
              onClick={() => {
                setDetail(null);
                setOnglet(o.id);
              }}
              aria-current={ongletNavActif === o.id && !detail ? 'page' : undefined}
            >
              <span className="icone" aria-hidden="true">{o.icone}</span>
              {o.label}
            </button>
          </Fragment>
        ))}
      </nav>
    </div>
  );
}
