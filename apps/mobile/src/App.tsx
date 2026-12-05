import { useState } from 'react';
import { ROLES } from './data/seed';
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
import { EcranConnexion } from './screens/Connexion';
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
    { id: 'boutique', label: 'Ma boutique', icone: '⌂' },
  ],
  admin: [
    { id: 'accueil', label: 'Accueil', icone: '⌂' },
    { id: 'commandes', label: 'Commandes', icone: '☰' },
    { id: 'prix', label: 'Prix', icone: '₣' },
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
  // Vue de détail du boutiquier (hors onglets) : B09, B14, B16, B20–B26.
  const [detail, setDetail] = useState<VueBoutiquier | null>(null);
  const role = magasin.etat.role;

  // Connexion réelle par téléphone + code (B01/T01) — remplace le sélecteur
  // de rôle du socle. Un compte = une personne = un rôle (CDC §7.3).
  if (!role) {
    return <EcranConnexion magasin={magasin} />;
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
  }

  return (
    <div>
      <header
        style={{
          background: '#14532d',
          color: '#fff',
          padding: '12px 16px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <strong style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <img src="/images/logo-symbole.png" alt="" style={{ width: 32, height: 32, borderRadius: 8 }} />
          Koroboro Boutiki
        </strong>
        <button
          type="button"
          onClick={seDeconnecter}
          style={{
            background: 'transparent',
            border: '1px solid #fff',
            color: '#fff',
            borderRadius: 999,
            padding: '6px 12px',
            fontSize: 13,
            fontWeight: 700,
            minHeight: 36,
          }}
        >
          {ROLES.find((r) => r.id === role)?.label} · Se déconnecter
        </button>
      </header>

      {role === 'boutiquier' && detail?.vue === 'confirmation' && (
        <ConfirmationCommande magasin={magasin} commandeId={detail.commandeId} nav={nav} />
      )}
      {role === 'boutiquier' && detail?.vue === 'reception' && (
        <Reception magasin={magasin} commandeId={detail.commandeId} nav={nav} />
      )}
      {role === 'boutiquier' && detail?.vue === 'stock' && <MonStock magasin={magasin} nav={nav} />}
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
          {role === 'boutiquier' && ongletActif === 'boutique' && <MaBoutique magasin={magasin} />}

          {role === 'admin' && ongletActif === 'accueil' && <AccueilAdmin magasin={magasin} onNaviguer={setOnglet} />}
          {role === 'admin' && ongletActif === 'commandes' && <CommandesAdmin magasin={magasin} />}
          {role === 'admin' && ongletActif === 'prix' && <PrixAdmin magasin={magasin} />}
          {role === 'admin' && ongletActif === 'tournees' && <TourneesAdmin magasin={magasin} />}
          {role === 'admin' && ongletActif === 'boutiques' && <BoutiquesAdmin magasin={magasin} />}
          {role === 'admin' && ongletActif === 'finances' && <FinancesAdmin magasin={magasin} />}
          {role === 'admin' && ongletActif === 'fournisseurs' && <FournisseursAdmin magasin={magasin} />}
          {role === 'admin' && ongletActif === 'notifications' && <NotificationsAdmin magasin={magasin} />}
          {role === 'admin' && ongletActif === 'menu' && <MenuAdmin magasin={magasin} onNaviguer={setOnglet} />}

          {role === 'livreur' && ongletActif === 'tournee' && <TourneeLivreur magasin={magasin} />}
          {role === 'livreur' && ongletActif === 'caisse' && <CaisseLivreur magasin={magasin} />}
          {role === 'livreur' && ongletActif === 'historique' && <HistoriqueLivreur magasin={magasin} />}
          {role === 'livreur' && ongletActif === 'file' && <FileLivreur magasin={magasin} />}

          {role === 'animateur' && ongletActif === 'visites' && <VisitesAnimateur magasin={magasin} />}
          {role === 'animateur' && ongletActif === 'quartier' && <QuartierAnimateur magasin={magasin} />}
          {role === 'animateur' && ongletActif === 'file' && <FileAnimateur magasin={magasin} />}
        </>
      )}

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
