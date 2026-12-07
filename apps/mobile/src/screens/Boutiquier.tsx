import { useMemo, useState } from 'react';
import {
  LISTE_PRIX,
  MOYENS_PAIEMENT,
  PLAFOND_CREDIT_FCFA,
  REGLES,
  SEUIL_REACHAT_J90,
  STATUTS_COMMANDE,
  aEncaisserEspeces,
  jourISO,
  joursDeStock,
  libellePaiement,
  normaliserRecherche,
  pastilleStock,
  quantiteSuggeree,
} from '../data/seed';
import type { Commande, MoyenPaiement, Produit } from '../data/seed';
import { estNouveauProduit } from '../data/admin';
import { fcfa } from '../lib/format';
import { prixPublie, useAdmin } from '../lib/adminStore';
import type { useMagasin } from '../lib/store';
import { BandeauExemple, BarreSynchro, Compteur, initiales } from '../components/ui';
import { SuiviCommande } from '../components/parcours';

type Magasin = ReturnType<typeof useMagasin>;

/** Vues de détail du boutiquier (hors onglets) — rendues par App. */
export type VueBoutiquier =
  | { vue: 'confirmation'; commandeId: string }
  | { vue: 'reception'; commandeId: string }
  | { vue: 'stock' }
  | { vue: 'inventaire' }
  | { vue: 'notifications' }
  | { vue: 'fiche-client'; creditId: string };

export interface NavigationBoutiquier {
  aller: (vue: VueBoutiquier) => void;
  allerOnglet: (onglet: string) => void;
}

function FileAttente({ magasin }: { magasin: Magasin }) {
  const { etat } = magasin;
  // Rien en file : la barre de synchronisation en haut suffit (pas de carte vide).
  if (etat.file.length === 0) return null;
  return (
    <div className="carte">
      <h3>File d’attente &amp; synchronisation</h3>
      <ul className="liste-simple">
        {etat.file.map((a) => (
          <li key={a.id}>
            <div className="ligne">
              <span>{a.resume}</span>
              <span className={`pastille ${a.statut === 'envoye' ? 'pastille-ok' : a.statut === 'en_attente' ? 'pastille-ambre' : 'pastille-rouge'}`}>
                {a.statut === 'envoye' ? 'Envoyé' : a.statut === 'en_attente' ? 'En attente d’envoi' : 'Erreur'}
              </span>
            </div>
            <div className="etiquette">{a.creeLe}</div>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Synchro({ magasin }: { magasin: Magasin }) {
  return (
    <BarreSynchro
      enLigne={magasin.enLigne}
      derniereSynchro={magasin.etat.derniereSynchro}
      enAttente={magasin.enAttente}
      onSynchroniser={magasin.synchroniserMaintenant}
    />
  );
}

export function statutLabel(id: string): string {
  return STATUTS_COMMANDE.find((s) => s.id === id)?.label ?? id;
}

/** Pastille de paiement : seuls les espèces sont « à encaisser » (prototype corrigé). */
export function PastillePaiement({ paiement }: { paiement: MoyenPaiement }) {
  if (aEncaisserEspeces(paiement)) {
    return <span className="pastille pastille-ambre">À encaisser à la livraison (espèces)</span>;
  }
  return (
    <span className="pastille pastille-ok">
      À payer par {libellePaiement(paiement)} à la livraison — pas d’espèces à encaisser
    </span>
  );
}

/** Icônes SVG trait simple (DESIGN-SYSTEM §7) pour les actions rapides. */
function IconeAction({ nom }: { nom: 'caisse' | 'grille' | 'crayon' | 'alerte' }) {
  const commun = {
    width: 26,
    height: 26,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
  };
  if (nom === 'caisse') {
    return (
      <svg {...commun}>
        <rect x="2" y="6" width="20" height="14" rx="3" />
        <path d="M2 10h20M16 15h2" />
      </svg>
    );
  }
  if (nom === 'grille') {
    return (
      <svg {...commun}>
        <rect x="3" y="3" width="8" height="8" rx="2" />
        <rect x="13" y="3" width="8" height="8" rx="2" />
        <rect x="3" y="13" width="8" height="8" rx="2" />
        <rect x="13" y="13" width="8" height="8" rx="2" />
      </svg>
    );
  }
  if (nom === 'crayon') {
    return (
      <svg {...commun}>
        <path d="M17 3l4 4L8 20l-5 1 1-5L17 3z" />
      </svg>
    );
  }
  return (
    <svg {...commun}>
      <path d="M12 3L2 20h20L12 3z" />
      <path d="M12 10v4M12 17.5v.5" />
    </svg>
  );
}

/* --- Accueil boutiquier (B03) — design v2 « Comptoir » (v0.7.0) --------------
   Le matin de la boutique : le tiroir-caisse d'abord (l'argent gagné
   aujourd'hui, en 40 px), puis 4 actions rapides, puis 3 cartes « matin »
   numérotées et cliquables (urgences → commander → suivre). La frise de
   suivi de la commande en cours reste visible sous la carte 3 (même
   composant SuiviCommande, mêmes données — pas de nouvel écran de suivi).
   Les graphiques par type de produit et les « performances » en lignes de
   texte quittent l'accueil (ils appartiennent à l'inventaire / à l'admin) ;
   le stock se résume en un coup d'œil (en stock / à surveiller / urgent /
   nouveau) avec le bouton vers l'inventaire. Mêmes données, mêmes règles :
   fenêtre vendredi 18 h, livraison samedi, minimum 20 000 F (EXEMPLE). */
export function AccueilBoutiquier({
  magasin,
  nav,
}: {
  magasin: Magasin;
  nav: NavigationBoutiquier;
}) {
  const admin = useAdmin();
  // Statut vu par le boutiquier : celui de l'admin s'il a pris acte (même
  // appareil en démo ; en production, c'est le tirage serveur qui le ramène).
  const commandes = magasin.etat.commandes.map((c) => {
    const statutAdmin = admin.etat.statuts[c.id];
    return statutAdmin && c.statut !== 'receptionnee' ? { ...c, statut: statutAdmin } : c;
  });
  // Commande en cours = la PLUS RÉCENTE non terminée (tri par numéro
  // décroissant — les ids KB-2026-XXXX sont à largeur fixe).
  const commandeEnCours = [...commandes]
    .filter((c) => c.statut !== 'livree' && c.statut !== 'receptionnee')
    .sort((a, b) => b.id.localeCompare(a.id))[0];
  const aReceptionner = commandes.filter((c) => c.statut === 'livree');
  const boutique = magasin.boutiques.find((b) => b.id === magasin.etat.boutiqueId);

  // Tiroir-caisse : ventes du jour (quantités × prix de vente graine,
  // EXEMPLE — mêmes prix que l'inventaire).
  const aujourdHui = jourISO();
  const ventesJour = magasin.etat.ventesJour.filter((v) => v.date === aujourdHui);
  const nbVentesJour = ventesJour.length;
  const nbProduitsVendus = ventesJour.reduce((s, v) => s + v.quantite, 0);
  const totalVentesJour = ventesJour.reduce((s, v) => {
    const p = magasin.produits.find((x) => x.id === v.produitId);
    return s + (p ? p.prixVente * v.quantite : 0);
  }, 0);

  // Stock en un coup d'œil (même pastilleStock que partout).
  const niveaux = magasin.produits.map((p) => pastilleStock(p, magasin.stockDe(p.id)).niveau);
  const nbOk = niveaux.filter((n) => n === 'ok').length;
  const nbAmbre = niveaux.filter((n) => n === 'ambre').length;
  const nbRouge = niveaux.filter((n) => n === 'rouge').length;
  const nbNouveau = magasin.produits.filter((p) => estNouveauProduit(p, magasin.stockDe(p.id))).length;

  // Étape 2 — commande suggérée (couverture 7 jours, EXEMPLE)
  const prixDe = (p: Produit): number =>
    magasin.etat.donneesServeur?.prix.find((x) => x.id === p.id)?.prixVente ?? prixPublie(p.id, admin.etat).vente;
  const suggestion = magasin.produits
    .map((p) => ({ p, q: quantiteSuggeree(p, magasin.stockDe(p.id)) }))
    .filter((l) => l.q > 0);
  const totalSuggere = suggestion.reduce((s, l) => s + prixDe(l.p) * l.q, 0);
  const articlesPanier = Object.values(magasin.etat.panier).reduce((t, q) => t + q, 0);

  // Cahier de crédit (mêmes chiffres que l'onglet Cahier).
  const totalDettes = magasin.etat.credits.reduce((s, c) => s + c.montant, 0);

  function preparerCommande() {
    const panier = { ...magasin.etat.panier };
    suggestion.forEach((l) => {
      panier[l.p.id] = Math.max(panier[l.p.id] ?? 0, l.q);
    });
    magasin.mettreAJour({ panier });
    nav.allerOnglet('catalogue');
  }

  return (
    <div className="page">
      <Synchro magasin={magasin} />

      <h1 style={{ marginBottom: 4 }}>Bonjour, {boutique?.nom ?? 'Boutique Exemple'}</h1>
      <p className="etiquette">
        {boutique?.gerant} · {boutique?.quartier} · Membre du réseau (EXEMPLE)
        <br />
        Commandez avant {REGLES.fermetureCommandeJour} {REGLES.fermetureCommandeHeure} · Livraison{' '}
        {REGLES.jourLivraison} · Minimum {fcfa(REGLES.commandeMinimaleFcfa)} (EXEMPLE)
      </p>

      {/* Tiroir-caisse : l'argent gagné aujourd'hui, d'abord. */}
      <div className="tiroir">
        <span className="libelle">Ventes d’aujourd’hui</span>
        <div className="tiroir-montant">{fcfa(totalVentesJour)}</div>
        <div className="sous">
          {nbVentesJour} vente(s) · {nbProduitsVendus} produit(s) vendu(s) · prix EXEMPLE
        </div>
        <button
          type="button"
          className="btn btn-ambre espacement-haut"
          style={{ boxShadow: 'none' }}
          onClick={() => nav.aller({ vue: 'inventaire' })}
        >
          ＋ Enregistrer une vente
        </button>
      </div>

      {/* Actions rapides (style Wave / Orange Money). */}
      <div className="actions-rapides">
        <button type="button" className="action-rapide" onClick={() => nav.aller({ vue: 'inventaire' })}>
          <span className="qa-icone ambre"><IconeAction nom="caisse" /></span>
          Vendre
        </button>
        <button type="button" className="action-rapide" onClick={() => nav.allerOnglet('catalogue')}>
          <span className="qa-icone"><IconeAction nom="grille" /></span>
          Commander
        </button>
        <button type="button" className="action-rapide" onClick={() => nav.allerOnglet('cahier')}>
          <span className="qa-icone"><IconeAction nom="crayon" /></span>
          Cahier
        </button>
        <button type="button" className="action-rapide" onClick={() => nav.aller({ vue: 'inventaire' })}>
          <span className="qa-icone ambre">
            <IconeAction nom="alerte" />
            {nbRouge > 0 && <span className="qa-badge">{nbRouge}</span>}
          </span>
          Alertes
        </button>
      </div>

      <h2>À faire aujourd’hui — 3 gestes</h2>
      <button type="button" className="carte-matin" onClick={() => nav.aller({ vue: 'inventaire' })}>
        <span className="carte-matin-numero">1</span>
        <span>
          <span className="titre">Vérifier les urgences</span>
          <br />
          <span className="detail">
            <strong style={{ color: '#b91c1c' }}>{nbRouge} produit(s) urgent(s)</strong> · {nbAmbre} à
            surveiller · dont {nbNouveau} nouveau(x) produit(s) à recevoir
          </span>
        </span>
        <span className="fleche" aria-hidden="true">›</span>
      </button>
      <button
        type="button"
        className="carte-matin"
        onClick={suggestion.length > 0 ? preparerCommande : () => nav.allerOnglet('catalogue')}
      >
        <span className="carte-matin-numero">2</span>
        <span>
          <span className="titre">Commander le nécessaire</span>
          <br />
          <span className="detail">
            {suggestion.length > 0 ? (
              <>
                Votre panier est déjà prêt : <strong>{suggestion.length} produit(s) — {fcfa(totalSuggere)}</strong>{' '}
                (EXEMPLE). Vérifiez et envoyez.
              </>
            ) : (
              <>Votre stock couvre déjà {REGLES.couvertureJours} jours : rien d’urgent à commander.</>
            )}
            {articlesPanier > 0 && (
              <> Votre panier contient déjà {articlesPanier} article(s).</>
            )}
          </span>
        </span>
        <span className="fleche" aria-hidden="true">›</span>
      </button>
      <button type="button" className="carte-matin" onClick={() => nav.allerOnglet('commandes')}>
        <span className="carte-matin-numero vert">3</span>
        <span>
          <span className="titre">
            {commandeEnCours ? `Suivre ma commande ${commandeEnCours.id}` : 'Suivre ma commande'}
          </span>
          <br />
          <span className="detail">
            {commandeEnCours ? (
              <>
                {statutLabel(commandeEnCours.statut)} · Livraison <strong>{REGLES.jourLivraison}</strong> ·{' '}
                {fcfa(commandeEnCours.total)} (EXEMPLE)
              </>
            ) : (
              <>Aucune commande en cours.</>
            )}
          </span>
        </span>
        <span className="fleche" aria-hidden="true">›</span>
      </button>

      {aReceptionner.length > 0 && (
        <div className="carte carte-ambre">
          <h3 style={{ marginTop: 0 }}>Livraison à réceptionner</h3>
          <p>
            {aReceptionner.map((c) => c.id).join(', ')} — vérifiez les cartons et confirmez la réception pour mettre
            à jour votre stock.
          </p>
          <button type="button" className="btn btn-primaire" onClick={() => nav.aller({ vue: 'reception', commandeId: aReceptionner[0].id })}>
            Confirmer la réception
          </button>
        </div>
      )}

      {/* Suivi de la commande en cours (frise 4 étapes, même composant). */}
      {commandeEnCours && (
        <div className="carte">
          <h3 style={{ marginTop: 0 }}>Commande en cours</h3>
          <div className="ligne">
            <strong>{commandeEnCours.id}</strong>
            <span>{statutLabel(commandeEnCours.statut)}</span>
          </div>
          <SuiviCommande commande={commandeEnCours} />
          <p className="etiquette">{commandeEnCours.lignes.map((l) => `${l.quantite} × ${l.nom}`).join(', ')}</p>
          <div className="ligne"><span>Total</span><strong>{fcfa(commandeEnCours.total)}</strong></div>
          <small>Livraison {REGLES.jourLivraison} · Paiement à la livraison</small>
        </div>
      )}

      <h2>Mon stock en un coup d’œil</h2>
      <div className="carte">
        <div className="resume-stock">
          <div className="resume-ok"><strong>{nbOk}</strong><span>En stock</span></div>
          <div className="resume-ambre"><strong>{nbAmbre}</strong><span>À surveiller</span></div>
          <div className="resume-rouge"><strong>{nbRouge}</strong><span>Urgent</span></div>
        </div>
        <div className="ligne"><span>◆ Nouveau — pas encore en stock</span><strong>{nbNouveau} produit(s)</strong></div>
        <button type="button" className="btn btn-secondaire espacement-haut" onClick={() => nav.aller({ vue: 'inventaire' })}>
          Mon inventaire — stock, ventes du jour, comptage
        </button>
      </div>

      <h2>Mon cahier de crédit</h2>
      <div className="carte">
        <div className="ligne"><span>Clients qui me doivent</span><strong>{magasin.etat.credits.length} client(s)</strong></div>
        <div className="ligne"><span>Total des dettes</span><span className="total">{fcfa(totalDettes)}</span></div>
        <p className="etiquette">100 % privé · jamais partagé (loi APDP).</p>
        <button type="button" className="btn btn-secondaire" onClick={() => nav.allerOnglet('cahier')}>
          Ouvrir mon cahier
        </button>
      </div>

      <div className="carte">
        <h3 style={{ marginTop: 0 }}>
          Notifications
          {magasin.notificationsNonLues > 0 && (
            <span className="pastille pastille-rouge" style={{ marginLeft: 8 }}>
              {magasin.notificationsNonLues} non lue(s)
            </span>
          )}
        </h3>
        <button type="button" className="btn btn-secondaire" onClick={() => nav.aller({ vue: 'notifications' })}>
          Voir les notifications
        </button>
      </div>

      <FileAttente magasin={magasin} />
    </div>
  );
}

/* --- Catalogue boutiquier (B04/B07) : recherche sans accents, saisie directe,
       « Tout commander (le nécessaire) », minimum 20 000 FCFA, paiement au panier.
       PRIX (phase finale, DECISIONS.md D13/D14) : le prix affiché et facturé
       vient d'abord des prix tirés du serveur (GET /api/sync/pull, liste
       publiée en vigueur), sinon du prix publié par l'admin
       (prixPublie(), même appareil en démo), sinon du prix graine EXEMPLE.
       Le brouillon admin n'est jamais servi ici — seule la publication
       change ce que voit le boutiquier. */
export function CatalogueBoutiquier({ magasin, nav }: { magasin: Magasin; nav: NavigationBoutiquier }) {
  const [recherche, setRecherche] = useState('');
  const [categorie, setCategorie] = useState('Toutes');
  const [paiement, setPaiement] = useState<MoyenPaiement>('especes');
  const [message, setMessage] = useState('');
  const [erreurMinimum, setErreurMinimum] = useState('');
  // Détail du panier replié / déplié depuis la barre collante (ouvert par
  // défaut tant que le panier n'est pas vide, comme l'ancienne carte).
  const [panierOuvert, setPanierOuvert] = useState(true);
  const admin = useAdmin();

  const panier = magasin.etat.panier;

  /** Prix applicable à une référence : serveur d'abord, sinon prix publié
   *  par l'admin, sinon prix graine EXEMPLE (prixPublie retombe sur la
   *  graine tant que rien n'a été publié). */
  const prixDe = (p: Produit): number => {
    const duServeur = magasin.etat.donneesServeur?.prix.find((x) => x.id === p.id);
    if (duServeur) return duServeur.prixVente;
    return prixPublie(p.id, admin.etat).vente;
  };
  /** Libellé de la liste de prix en vigueur (serveur > admin > graine). */
  const listeEnVigueur = magasin.etat.donneesServeur?.listePrix
    ? {
        label: magasin.etat.donneesServeur.listePrix.label,
        valideDu: magasin.etat.donneesServeur.listePrix.valideDu,
        valideAu: magasin.etat.donneesServeur.listePrix.valideAu,
        source: 'Serveur (liste publiée)',
      }
    : {
        label: LISTE_PRIX.label,
        valideDu: admin.etat.validiteDu,
        valideAu: admin.etat.validiteAu,
        source: 'Liste publiée par l’admin',
      };

  const categories = useMemo(
    () => ['Toutes', ...Array.from(new Set(magasin.produits.map((p) => p.categorie)))],
    [magasin.produits],
  );

  const visibles = magasin.produits.filter((p) => {
    const okCat = categorie === 'Toutes' || p.categorie === categorie;
    const rech = normaliserRecherche(recherche.trim());
    const okRech =
      rech === '' ||
      normaliserRecherche(p.nom).includes(rech) ||
      normaliserRecherche(p.categorie).includes(rech);
    return okCat && okRech;
  });

  const total = Object.entries(panier).reduce((s, [id, q]) => {
    const p = magasin.produits.find((x) => x.id === id);
    return s + (p ? prixDe(p) * q : 0);
  }, 0);
  const nombreArticles = Object.values(panier).reduce((s, q) => s + q, 0);

  function fixerQuantite(p: Produit, q: number) {
    const quantite = Math.max(0, Math.min(99, Number.isNaN(q) ? 0 : Math.floor(q)));
    const copie = { ...panier };
    if (quantite === 0) delete copie[p.id];
    else copie[p.id] = quantite;
    magasin.mettreAJour({ panier: copie });
  }

  /** « Tout commander (le nécessaire) » : remet chaque produit en alerte au niveau
   *  de couverture cible de 7 jours (EXEMPLE), sans toucher aux autres quantités. */
  function toutCommander() {
    const copie = { ...panier };
    let ajoutes = 0;
    for (const p of magasin.produits) {
      const suggeree = quantiteSuggeree(p, magasin.stockDe(p.id));
      if (suggeree > 0) {
        copie[p.id] = Math.max(copie[p.id] ?? 0, suggeree);
        ajoutes += 1;
      }
    }
    if (ajoutes === 0) {
      setMessage('Rien à commander : tous vos stocks couvrent déjà 7 jours (EXEMPLE).');
      return;
    }
    magasin.mettreAJour({ panier: copie });
    setMessage(
      `${ajoutes} produit(s) à surveiller remis au niveau de 7 jours de stock (EXEMPLE). Vérifiez les quantités puis envoyez la commande.`,
    );
    setErreurMinimum('');
  }

  function envoyerCommande() {
    if (nombreArticles === 0) {
      setErreurMinimum('Votre panier est vide. Ajoutez des produits pour commander.');
      return;
    }
    if (total < REGLES.commandeMinimaleFcfa) {
      const manquant = REGLES.commandeMinimaleFcfa - total;
      setErreurMinimum(
        `Commande trop petite : il manque ${fcfa(manquant)} pour atteindre le minimum de ${fcfa(REGLES.commandeMinimaleFcfa)} (EXEMPLE). ` +
          `Ajoutez des produits, ou utilisez « Tout commander (le nécessaire) ».`,
      );
      return;
    }
    const lignes = Object.entries(panier).map(([id, q]) => {
      const p = magasin.produits.find((x) => x.id === id)!;
      // Prix figé au moment de la commande, depuis la liste en vigueur
      // (serveur > prix publié par l'admin > graine — voir prixDe ci-dessus).
      return { produitId: id, nom: p.nom, quantite: q, prix: prixDe(p) };
    });
    const numero = 'KB-2026-' + String(magasin.etat.nextOrderSeq).padStart(4, '0');
    const boutique = magasin.boutiques.find((b) => b.id === magasin.etat.boutiqueId);
    const commande: Commande = {
      id: numero,
      boutiqueId: magasin.etat.boutiqueId,
      boutiqueNom: boutique?.nom ?? 'Boutique Exemple',
      quartier: boutique?.quartier ?? 'Quartier Exemple',
      lignes,
      total,
      paiement,
      // v0.5.0 : envoyée, en attente que l'admin en prenne acte.
      statut: 'en_attente',
      grossiste: 'Grossiste Exemple',
      livreur: 'Livreur Exemple',
      creeLe: new Date().toLocaleString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }),
    };
    const idFinal = magasin.ajouterCommande(commande);
    setMessage('');
    setErreurMinimum('');
    nav.aller({ vue: 'confirmation', commandeId: idFinal });
  }

  return (
    <div className="page">
      <Synchro magasin={magasin} />
      <h1>Catalogue</h1>
      <BandeauExemple />
      <p className="etiquette">
        {listeEnVigueur.label} — valable du {listeEnVigueur.valideDu} au {listeEnVigueur.valideAu} ·{' '}
        {listeEnVigueur.source} · Prix en FCFA.
      </p>
      <input
        className="champ-recherche"
        type="text"
        placeholder="Rechercher un produit… (les accents ne comptent pas)"
        value={recherche}
        onChange={(e) => setRecherche(e.target.value)}
      />
      <div className="chips">
        {categories.map((c) => (
          <button key={c} type="button" className={`chip ${categorie === c ? 'actif' : ''}`} onClick={() => setCategorie(c)}>
            {c}
          </button>
        ))}
      </div>

      <button type="button" className="btn btn-ambre" onClick={toutCommander} style={{ marginBottom: 12 }}>
        Tout commander (le nécessaire)
      </button>
      <p className="etiquette">
        Remet chaque produit à surveiller au niveau de 7 jours de stock (EXEMPLE). Vous gardez la main sur les quantités.
      </p>

      {/* Tuiles 2 colonnes : la photo d'abord, compteur intégré (design v2). */}
      <div className="grille-tuiles">
        {visibles.map((p) => {
          const q = panier[p.id] ?? 0;
          const stock = magasin.stockDe(p.id);
          const jours = joursDeStock(p, stock);
          const nouveau = estNouveauProduit(p, stock);
          const suggeree = quantiteSuggeree(p, stock);
          return (
            <div key={p.id} className={`tuile ${q > 0 ? 'tuile-choisie' : ''}`}>
              <img src={p.image} alt={p.nom} loading="lazy" />
              {nouveau && <span className="badge-coin pastille pastille-nouveau">◆ Nouveau</span>}
              <div className="corps">
                <div className="nom">{p.nom}</div>
                <div className="prix">
                  {fcfa(prixDe(p))} <small style={{ fontWeight: 400 }}>l’unité (EXEMPLE)</small>
                </div>
                <div className="stock-ligne">
                  {nouveau
                    ? 'Pas encore en stock'
                    : Number.isFinite(jours)
                      ? `En stock : ${stock} · ${Math.floor(jours)} jour(s)`
                      : `En stock : ${stock}`}
                </div>
                {suggeree > 0 && (
                  <div className="stock-ligne" style={{ color: '#92400e', fontWeight: 700 }}>
                    À commander : {suggeree} pour 7 jours
                  </div>
                )}
                <div style={{ marginTop: 10 }}>
                  <Compteur
                    valeur={q}
                    min={0}
                    max={99}
                    onChanger={(v) => fixerQuantite(p, v)}
                    libelle={p.nom}
                    disabled={!p.enStock}
                  />
                </div>
                <div className="etiquette" style={{ marginTop: 6, marginBottom: 0 }}>
                  {p.formatLivraison} · {p.formatVente}
                </div>
              </div>
            </div>
          );
        })}
      </div>
      {visibles.length === 0 && (
        <div className="etat-vide">
          <h3>Aucun produit trouvé</h3>
          <p className="etiquette">Essayez un autre mot, ou effacez la recherche.</p>
          <button
            type="button"
            className="btn btn-secondaire"
            onClick={() => {
              setRecherche('');
              setCategorie('Toutes');
            }}
          >
            Effacer la recherche
          </button>
        </div>
      )}

      {/* Panier collant : visible dès que le panier n'est pas vide. */}
      {total > 0 && (
        <div className="panier-collant">
          <div className="ligne">
            <span>Mon panier · {nombreArticles} article(s)</span>
            <span className="total">{fcfa(total)}</span>
          </div>
          <button
            type="button"
            className="btn"
            style={{ background: '#fff', color: '#14532d', marginTop: 10 }}
            onClick={() => setPanierOuvert((o) => !o)}
            aria-expanded={panierOuvert}
          >
            {panierOuvert ? 'Masquer mon panier' : 'Voir mon panier →'}
          </button>
        </div>
      )}

      {total > 0 && panierOuvert && (
        <div className="carte espacement-haut">
          <h3 style={{ marginTop: 0 }}>Détail du panier ({nombreArticles} article(s))</h3>
          <ul className="liste-simple">
            {Object.entries(panier).map(([id, q]) => {
              const p = magasin.produits.find((x) => x.id === id)!;
              return (
                <li key={id}>
                  <div className="ligne">
                    <span>{q} × {p.nom}</span>
                    <span>{fcfa(prixDe(p) * q)}</span>
                  </div>
                </li>
              );
            })}
          </ul>
          <div className="ligne"><span>Total</span><span className="total">{fcfa(total)}</span></div>
          <p className="etiquette">
            Fenêtre : jusqu’à {REGLES.fermetureCommandeJour} {REGLES.fermetureCommandeHeure} · Livraison {REGLES.jourLivraison} ·
            Minimum {fcfa(REGLES.commandeMinimaleFcfa)} (EXEMPLE)
          </p>
          <fieldset style={{ border: 'none', padding: 0, margin: '0 0 12px' }}>
            <legend style={{ fontWeight: 700, marginBottom: 8 }}>Paiement à la livraison</legend>
            {MOYENS_PAIEMENT.map((m) => (
              <label key={m.id} style={{ display: 'flex', gap: 10, alignItems: 'center', padding: '8px 0' }}>
                <input
                  type="radio"
                  name="paiement-catalogue"
                  checked={paiement === m.id}
                  onChange={() => setPaiement(m.id)}
                  style={{ minHeight: 24, width: 24 }}
                />
                <span>
                  <strong>{libellePaiement(m.id)}</strong>
                  {paiement === m.id && (
                    <span style={{ color: '#14532d', fontWeight: 700 }}> · ✓ Choisi</span>
                  )}
                </span>
              </label>
            ))}
          </fieldset>
          <button type="button" className="btn btn-primaire" onClick={envoyerCommande}>
            Envoyer la commande
          </button>
          {erreurMinimum && (
            <div className="bandeau-exemple espacement-haut" role="alert">{erreurMinimum}</div>
          )}
        </div>
      )}

      {message && <div className="bandeau-info espacement-haut">{message}</div>}
    </div>
  );
}

/* --- Cahier de crédit (B13 : liste + ajout) ---------------------------------
   La fiche détaillée (remboursement, « Soldé » en 2 temps, relance WhatsApp,
   journal) est l'écran B14, ouvert en touchant un client. */
export function CahierBoutiquier({ magasin, nav }: { magasin: Magasin; nav: NavigationBoutiquier }) {
  const [client, setClient] = useState('');
  const [montant, setMontant] = useState('');
  const [telephone, setTelephone] = useState('');
  const [message, setMessage] = useState('');

  const totalDettes = magasin.etat.credits.reduce((s, c) => s + c.montant, 0);
  const restePlafond = Math.max(0, PLAFOND_CREDIT_FCFA - totalDettes);

  function ajouterCredit() {
    const m = parseInt(montant, 10);
    if (!client.trim() || Number.isNaN(m) || m <= 0) {
      setMessage('Écrivez le nom du client et un montant supérieur à 0 FCFA.');
      return;
    }
    if (totalDettes + m > PLAFOND_CREDIT_FCFA) {
      setMessage(
        `Refus : le carnet dépasserait le plafond de ${fcfa(PLAFOND_CREDIT_FCFA)} (EXEMPLE). ` +
          `Maximum ajoutable : ${fcfa(restePlafond)}.`,
      );
      return;
    }
    const credit = {
      id: 'C' + Date.now().toString(36),
      client: client.trim(),
      montant: m,
      date: new Date().toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' }),
      telephone: telephone.trim() || '00 00 00 00 (exemple)',
    };
    magasin.mettreAJour({
      credits: [credit, ...magasin.etat.credits],
      journalCredit: [
        { id: 'J' + Date.now().toString(36), creditId: credit.id, client: credit.client, type: 'ajout' as const, montant: m, date: credit.date },
        ...magasin.etat.journalCredit,
      ],
    });
    magasin.enregistrerAction('credit', `Crédit ajouté : ${credit.client} doit ${fcfa(m)}`);
    setClient('');
    setMontant('');
    setTelephone('');
    setMessage(`Crédit enregistré pour ${credit.client} : ${fcfa(m)}. Données 100 % privées, jamais partagées.`);
  }

  // Le client le plus ancien (dernier du carnet — les nouveaux crédits se
  // mettent en tête de liste) : c'est lui qu'il faut relancer en premier,
  // son avatar est ambre (prototype v2, écran Cahier).
  const idPlusAncien = magasin.etat.credits.length > 0 ? magasin.etat.credits[magasin.etat.credits.length - 1].id : null;

  return (
    <div className="page">
      <Synchro magasin={magasin} />
      <h1>Mon cahier de crédit</h1>
      <p className="etiquette">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ verticalAlign: '-3px', marginRight: 4 }}>
          <rect x="4" y="11" width="16" height="10" rx="2" />
          <path d="M8 11V7a4 4 0 0 1 8 0v4" />
        </svg>
        100 % privé · Les dettes de vos clients ne sont ni partagées ni vendues (loi APDP).
        Fonctionne entièrement hors ligne.
      </p>
      <div className="carte carte-verte">
        <h3 style={{ marginTop: 0 }}>Total des dettes</h3>
        <p className="total" style={{ color: '#fff' }}>{fcfa(totalDettes)}</p>
        <small>{magasin.etat.credits.length} client(s) — données EXEMPLE</small>
        <p style={{ marginTop: 8, marginBottom: 0 }}>
          <small>
            Plafond du carnet : {fcfa(PLAFOND_CREDIT_FCFA)} (EXEMPLE) · Reste : {fcfa(restePlafond)}
          </small>
        </p>
      </div>

      <div className="carte">
        <h3 style={{ marginTop: 0 }}>Ajouter un crédit</h3>
        <label htmlFor="client">Nom du client</label>
        <input id="client" type="text" value={client} onChange={(e) => setClient(e.target.value)} placeholder="Ex. Cliente Exemple" />
        <label htmlFor="montant">Montant en FCFA</label>
        <input id="montant" type="number" inputMode="numeric" value={montant} onChange={(e) => setMontant(e.target.value)} placeholder="Ex. 5000" />
        <label htmlFor="telephone-client">Téléphone du client (facultatif, pour la relance WhatsApp)</label>
        <input id="telephone-client" type="tel" value={telephone} onChange={(e) => setTelephone(e.target.value)} placeholder="Ex. 70 00 00 00" />
        <button type="button" className="btn btn-primaire" onClick={ajouterCredit}>Enregistrer le crédit</button>
      </div>

      <h2>Qui me doit</h2>
      <p className="etiquette">Touchez un client pour voir sa fiche, enregistrer un remboursement ou le relancer.</p>
      {magasin.etat.credits.length === 0 && (
        <div className="etat-vide">
          <h3>Aucune dette pour le moment.</h3>
          <p className="etiquette">Personne ne vous doit d’argent — parfait !</p>
        </div>
      )}
      {magasin.etat.credits.map((c) => (
        <button
          type="button"
          className="carte-client"
          key={c.id}
          onClick={() => nav.aller({ vue: 'fiche-client', creditId: c.id })}
          aria-label={`Voir la fiche de ${c.client} — ${fcfa(c.montant)}`}
        >
          <span className={`avatar-client ${c.id === idPlusAncien ? 'ambre' : ''}`} aria-hidden="true">
            {initiales(c.client)}
          </span>
          <span style={{ flex: 1, minWidth: 0 }}>
            <span className="nom">{c.client}</span>
            <br />
            <span className="sous">
              Depuis le {c.date}
              {c.id === idPlusAncien ? ' · le plus ancien' : ''}
            </span>
          </span>
          <span className="total" style={{ fontSize: 19 }}>{fcfa(c.montant)}</span>
          <span style={{ fontSize: 20, color: '#14532d' }} aria-hidden="true">›</span>
        </button>
      ))}
      {message && <div className="bandeau-info">{message}</div>}
    </div>
  );
}

/* --- Commandes boutiquier (B11/B12 : historique + « Recommander ») ---------- */
export function CommandesBoutiquier({ magasin, nav }: { magasin: Magasin; nav: NavigationBoutiquier }) {
  const [message, setMessage] = useState('');
  const [filtre, setFiltre] = useState<'toutes' | 'en_cours' | 'terminees'>('toutes');
  // Historique : la plus récente d'abord (tri par numéro décroissant —
  // même raison que la commande en cours sur l'accueil, phase finale).
  const commandes = magasin.etat.commandes
    .filter((c) => c.boutiqueId === magasin.etat.boutiqueId)
    .filter((c) => {
      if (filtre === 'en_cours') return c.statut !== 'livree' && c.statut !== 'receptionnee';
      if (filtre === 'terminees') return c.statut === 'livree' || c.statut === 'receptionnee';
      return true;
    })
    .sort((a, b) => b.id.localeCompare(a.id));
  const prochainSeuil = magasin.etat.reorderCount >= SEUIL_REACHAT_J90;

  function recommander(commande: Commande) {
    // Remise dans le panier aux prix de la liste en vigueur (B12) ; le réachat
    // est compté comme signal du pilote à J+90 (prototype corrigé).
    const panier: Record<string, number> = {};
    for (const l of commande.lignes) {
      const p = magasin.produits.find((x) => x.id === l.produitId);
      if (p && p.enStock) panier[l.produitId] = l.quantite;
    }
    const numero = magasin.etat.reorderCount + 1;
    magasin.mettreAJour({ panier, reorderCount: numero });
    magasin.enregistrerAction('commande', `Commande ${commande.id} recommandée (réachat n° ${numero})`);
    setMessage(
      `Commande ${commande.id} remise dans le panier — vérifiez les prix de la liste en vigueur puis envoyez. Réachat n° ${numero} du pilote (EXEMPLE).`,
    );
    nav.allerOnglet('catalogue');
  }

  return (
    <div className="page">
      <Synchro magasin={magasin} />
      <h1>Mes commandes</h1>
      <p className="etiquette">Historique — données EXEMPLE.</p>

      <div className="chips" role="tablist" aria-label="Filtrer les commandes">
        {(
          [
            ['toutes', 'Toutes'],
            ['en_cours', 'En cours'],
            ['terminees', 'Terminées'],
          ] as const
        ).map(([id, label]) => (
          <button key={id} type="button" className={`chip ${filtre === id ? 'actif' : ''}`} onClick={() => setFiltre(id)}>
            {label}
          </button>
        ))}
      </div>

      <div className={`carte ${prochainSeuil ? 'carte-verte' : ''}`}>
        <h3 style={{ marginTop: 0 }}>Réachats du pilote (signal J+90)</h3>
        <p className="total">{magasin.etat.reorderCount} / {SEUIL_REACHAT_J90} recommande(s)</p>
        <p className="etiquette">
          Recommander une commande terminée, c’est le signal que le pilote marche (EXEMPLE — seuil {SEUIL_REACHAT_J90}).
        </p>
      </div>

      {message && <div className="bandeau-info">{message}</div>}

      {commandes.length === 0 && <p>Aucune commande pour cette boutique.</p>}
      {commandes.map((c) => (
        <div className="carte" key={c.id}>
          <div className="ligne">
            <strong>{c.id}</strong>
            <span className="pastille pastille-ok">{statutLabel(c.statut)}</span>
          </div>
          <p className="etiquette">{c.creeLe} · {c.quartier}</p>
          <ul className="liste-simple">
            {c.lignes.map((l, i) => (
              <li key={i}>
                <div className="ligne">
                  <span>{l.quantite} × {l.nom}</span>
                  <span>{fcfa(l.prix * l.quantite)}</span>
                </div>
              </li>
            ))}
          </ul>
          <div className="ligne espacement-haut">
            <span>Total</span>
            <span className="total">{fcfa(c.total)}</span>
          </div>
          <p className="etiquette">
            Paiement : {libellePaiement(c.paiement)} · Livreur : {c.livreur}
          </p>
          <div style={{ marginTop: 6, marginBottom: 8 }}>
            <PastillePaiement paiement={c.paiement} />
          </div>
          {c.statut === 'livree' && (
            <button type="button" className="btn btn-primaire" onClick={() => nav.aller({ vue: 'reception', commandeId: c.id })}>
              J’ai reçu ma livraison
            </button>
          )}
          {(c.statut === 'livree' || c.statut === 'receptionnee') && (
            <button type="button" className="btn btn-secondaire espacement-haut" onClick={() => recommander(c)}>
              Recommander
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

/* --- Ma boutique (B15 — socle : lecture) ------------------------------------ */
export const CLE_GROS_CARACTERES = 'koroboro-gros-caracteres';

/** Lit le réglage « Gros caractères » (localStorage, appliqué au démarrage
 *  par main.tsx). */
export function grosCaracteresActifs(): boolean {
  try {
    return localStorage.getItem(CLE_GROS_CARACTERES) === '1';
  } catch {
    return false;
  }
}

export function MaBoutique({ magasin, onRevoirGuide }: { magasin: Magasin; onRevoirGuide?: () => void }) {
  const boutique = magasin.boutiques.find((b) => b.id === magasin.etat.boutiqueId)!;
  const [grosCaracteres, setGrosCaracteres] = useState(grosCaracteresActifs);

  /** Interrupteur « Gros caractères » (design v2, accessibilité) : écrit
   *  localStorage 'koroboro-gros-caracteres' = '1'/'0' et bascule la classe
   *  sur document.documentElement — l'effet est immédiat, sans rechargement. */
  function basculerGrosCaracteres() {
    const suivant = !grosCaracteres;
    setGrosCaracteres(suivant);
    try {
      localStorage.setItem(CLE_GROS_CARACTERES, suivant ? '1' : '0');
    } catch {
      // Stockage indisponible : le réglage ne tient que pour cette session.
    }
    document.documentElement.classList.toggle('gros-caracteres', suivant);
  }

  return (
    <div className="page">
      <Synchro magasin={magasin} />
      <h1>Ma boutique</h1>
      <p className="etiquette">Données EXEMPLE.</p>
      <div className="carte">
        <div className="ligne"><span>Nom</span><strong>{boutique.nom}</strong></div>
        <div className="ligne"><span>Gérant(e)</span><strong>{boutique.gerant}</strong></div>
        <div className="ligne"><span>Quartier</span><strong>{boutique.quartier}</strong></div>
        <div className="ligne"><span>Téléphone</span><strong>{boutique.telephone}</strong></div>
        <div className="ligne"><span>RCCM / NINA</span><strong>{boutique.rccm}</strong></div>
        <div className="ligne"><span>Statut</span><strong>{boutique.statut === 'active' ? 'Active' : 'En attente'}</strong></div>
        <div className="ligne"><span>Capacité</span><strong>{boutique.capacite}</strong></div>
      </div>
      <div className="carte">
        <h3 style={{ marginTop: 0 }}>Mon quartier</h3>
        <p>Jour de livraison fixe : <strong>{REGLES.jourLivraison}</strong></p>
        <p>Commandes jusqu’à <strong>{REGLES.fermetureCommandeJour} {REGLES.fermetureCommandeHeure}</strong></p>
        <p>Commande minimale : <strong>{fcfa(REGLES.commandeMinimaleFcfa)}</strong> (EXEMPLE — à confirmer)</p>
      </div>
      <div className="carte">
        <h3 style={{ marginTop: 0 }}>Diagnostic des manques</h3>
        <p className="etiquette">
          Rempli avec votre animateur de quartier (équipement, présentation,
          assortiment, trésorerie). Le diagnostic détaillé arrive dans une phase
          suivante — pour l’instant, parlez-en avec votre animateur.
        </p>
      </div>
      <div className="carte">
        <h3 style={{ marginTop: 0 }}>Gros caractères</h3>
        <p className="etiquette">
          Texte plus grand partout dans l’application — pour les yeux fatigués et le plein soleil.
          Corps 18 px, titres 29 px, boutons 19 px.
        </p>
        <button
          type="button"
          role="switch"
          aria-checked={grosCaracteres}
          aria-label="Gros caractères"
          className="btn btn-secondaire"
          onClick={basculerGrosCaracteres}
        >
          Gros caractères : {grosCaracteres ? 'activés' : 'désactivés'}
        </button>
      </div>
      <div className="carte">
        <h3 style={{ marginTop: 0 }}>Besoin d’aide ?</h3>
        <p className="etiquette">
          Votre animateur de quartier est votre contact pour toute question — il passe vous voir
          régulièrement et peut vous aider avec l’application.
        </p>
      </div>
      {onRevoirGuide && (
        <div className="carte">
          <h3 style={{ marginTop: 0 }}>Aide</h3>
          <p className="etiquette">Les 3 écrans de présentation de l’application.</p>
          <button type="button" className="btn btn-secondaire" onClick={onRevoirGuide}>
            Revoir le guide
          </button>
        </div>
      )}
      <div className="carte">
        <h3 style={{ marginTop: 0 }}>Données de démonstration</h3>
        <p className="etiquette">Réinitialise les commandes et le cahier de crédit aux données EXEMPLE.</p>
        <button type="button" className="btn btn-secondaire" onClick={magasin.reinitialiserDonneesExemple}>
          Réinitialiser les données EXEMPLE
        </button>
      </div>
    </div>
  );
}
