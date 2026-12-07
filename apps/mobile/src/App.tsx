import { useState } from 'react';
import type { Role } from './data/seed';
import { useMagasin } from './lib/store';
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
import { MonInventaire } from './screens/Inventaire';
import {
  EcranConnexionAdmin,
  EcranConnexionBoutique,
  EcranConnexionTerrain,
  EcranEntree,
  type ChoixEntree,
} from './screens/Connexion';
import { GuideRole, guideVu, marquerGuideVu, oublierGuideVu } from './screens/Guide';
import {
  AccueilAdmin,
  BoutiquesAdmin,
  CommandesAdmin,
  FinancesAdmin,
  FournisseursAdmin,
  MenuAdmin,
  NotificationsAdmin,
  PrixAdmin,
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
  // Guide revu à la demande (bouton « Revoir le guide »).
  const [revoirGuide, setRevoirGuide] = useState(false);
  // Le guide vient d'être terminé : localStorage seul ne déclenche pas de
  // re-rendu, il faut un état React.
  const [guideTermine, setGuideTermine] = useState(false);
  // Vue de détail du boutiquier (hors onglets) : B09, B14, B16, B20–B26.
  const [detail, setDetail] = useState<VueBoutiquier | null>(null);
  const role = magasin.etat.role;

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
    return <EcranEntree magasin={magasin} onChoisir={setChoix} />;
  }

  // Guide de première ouverture (v0.3.0) : une fois par rôle, re-voyable.
  const guideAFaire =
    (role === 'admin' || role === 'boutiquier') && !guideTermine && (revoirGuide || !guideVu(role));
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
  const ongletsAdminCaches = ['finances', 'fournisseurs', 'notifications'];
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

  return (
    <div>
      <header className="entete-app">
        <strong style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <img src="/images/logo-symbole.png" alt="" style={{ width: 32, height: 32, borderRadius: 8 }} />
          Koroboro Boutiki
        </strong>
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
      {role === 'boutiquier' && detail?.vue === 'notifications' && (
        <NotificationsBoutiquier magasin={magasin} nav={nav} />
      )}
      {role === 'boutiquier' && detail?.vue === 'fiche-client' && (
        <FicheClient magasin={magasin} creditId={detail.creditId} nav={nav} />
      )}

      {(!detail || role !== 'boutiquier') && (
        <>
          {role === 'boutiquier' && ongletActif === 'accueil' && <AccueilBoutiquier magasin={magasin} nav={nav} />}
          {role === 'boutiquier' && ongletActif === 'catalogue' && <CatalogueBoutiquier magasin={magasin} nav={nav} />}
          {role === 'boutiquier' && ongletActif === 'cahier' && <CahierBoutiquier magasin={magasin} nav={nav} />}
          {role === 'boutiquier' && ongletActif === 'commandes' && <CommandesBoutiquier magasin={magasin} nav={nav} />}
          {role === 'boutiquier' && ongletActif === 'boutique' && <MaBoutique magasin={magasin} onRevoirGuide={revoirLeGuide} />}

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
          {role === 'admin' && ongletActif === 'finances' && <FinancesAdmin magasin={magasin} />}
          {role === 'admin' && ongletActif === 'fournisseurs' && <FournisseursAdmin magasin={magasin} />}
          {role === 'admin' && ongletActif === 'notifications' && <NotificationsAdmin magasin={magasin} />}
          {role === 'admin' && ongletActif === 'menu' && <MenuAdmin magasin={magasin} onNaviguer={setOnglet} onRevoirGuide={revoirLeGuide} />}

          {role === 'livreur' && ongletActif === 'tournee' && <TourneeLivreur magasin={magasin} />}
          {role === 'livreur' && ongletActif === 'caisse' && <CaisseLivreur magasin={magasin} />}
          {role === 'livreur' && ongletActif === 'historique' && <HistoriqueLivreur magasin={magasin} />}
          {role === 'livreur' && ongletActif === 'file' && <FileLivreur magasin={magasin} />}

          {role === 'animateur' && ongletActif === 'visites' && <VisitesAnimateur magasin={magasin} />}
          {role === 'animateur' && ongletActif === 'quartier' && <QuartierAnimateur magasin={magasin} />}
          {role === 'animateur' && ongletActif === 'file' && <FileAnimateur magasin={magasin} />}
        </>
      )}

      {/* v0.5.0 (demande d'Issa) : « Se déconnecter » en bas de page, une seule fois. */}
      <footer className="pied-app">
        <button type="button" className="btn-deconnexion" onClick={seDeconnecter}>
          Se déconnecter
        </button>
      </footer>

      <nav className="nav-basse" aria-label="Navigation principale">
        {onglets.map((o) => (
          <button
            key={o.id}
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
        ))}
      </nav>
    </div>
  );
}
