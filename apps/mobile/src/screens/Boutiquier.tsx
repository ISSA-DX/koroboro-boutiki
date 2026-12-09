import { useEffect, useMemo, useState } from 'react';
import {
  LISTE_PRIX,
  MOYENS_PAIEMENT,
  PLAFOND_CREDIT_FCFA,
  REGLES,
  SEUIL_REACHAT_J90,
  aEncaisserEspeces,
  jourISO,
  joursDeStock,
  libellePaiement,
  libellePromotion,
  normaliserRecherche,
  pastilleStock,
  prixAvecPromotion,
  promotionApplicable,
  quantiteSuggeree,
} from '../data/seed';
import type { Commande, MoyenEnregistre, MoyenPaiement, Produit, Promotion } from '../data/seed';
import { estNouveauProduit } from '../data/admin';
import { fcfa } from '../lib/format';
import { prixPublie, useAdmin } from '../lib/adminStore';
import type { useMagasin } from '../lib/store';
import { BandeauExemple, BarreSynchro, Compteur, Feuille, initiales } from '../components/ui';
import { SuiviCommande } from '../components/parcours';
import { FilMessages } from '../components/FilMessages';
import { Icone } from '../components/icones';
import { libelleStatut, messagesPourCommande, tonStatut } from '../lib/circuit';

type Magasin = ReturnType<typeof useMagasin>;

/** Vues de détail du boutiquier (hors onglets) — rendues par App. */
export type VueBoutiquier =
  | { vue: 'confirmation'; commandeId: string }
  | { vue: 'reception'; commandeId: string }
  | { vue: 'stock'; onglet?: 'stock' | 'mouvements' }
  // 0.9.4 : l'accueil « Alertes » ouvre l'inventaire déjà filtré
  // « À surveiller » (filtre fourni par App.tsx, voir MonInventaire).
  | { vue: 'inventaire'; filtre?: 'À surveiller'; produitId?: string }
  | { vue: 'notifications' }
  | { vue: 'fiche-client'; creditId: string }
  | { vue: 'moyens-paiement' }
  | { vue: 'detail-produit'; produitId: string };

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

/** Libellé de statut d'une commande — v0.9.0 (D39) : libellé PARTAGÉ entre
 *  les trois rôles (même mot partout), via lib/circuit.ts. */
export function statutLabel(id: string): string {
  return libelleStatut(id as Commande['statut']);
}

/** Pastille de paiement : seuls les espèces sont « à encaisser » (prototype corrigé). */
export function PastillePaiement({ paiement }: { paiement: MoyenPaiement }) {
  if (aEncaisserEspeces(paiement)) {
    return <span className="pastille pastille-ambre pastille-paiement">À encaisser à la livraison (espèces)</span>;
  }
  return (
    <span className="pastille pastille-ok pastille-paiement">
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
      <BandeauExemple />

      <h1 style={{ marginBottom: 4 }}>Bonjour, {boutique?.nom ?? 'Boutique Exemple'}</h1>
      <p className="etiquette" style={{ marginBottom: 2 }}>
        {boutique?.gerant} · {boutique?.quartier} · Membre du réseau (EXEMPLE)
      </p>
      <p className="etiquette">
        Commandez avant {REGLES.fermetureCommandeJour} {REGLES.fermetureCommandeHeure} · Livraison{' '}
        {REGLES.jourLivraison} · Minimum {fcfa(REGLES.commandeMinimaleFcfa)} (EXEMPLE)
      </p>

      {/* Tiroir-caisse : l'argent gagné aujourd'hui, d'abord. */}
      <div className="tiroir">
        <span className="libelle">Ventes d’aujourd’hui</span>
        <div className="tiroir-montant">{fcfa(totalVentesJour)}</div>
        <div className="sous">
          {nbVentesJour} vente{nbVentesJour > 1 ? 's' : ''} · {nbProduitsVendus} produit{nbProduitsVendus > 1 ? 's' : ''} vendu{nbProduitsVendus > 1 ? 's' : ''}
        </div>
        <button
          type="button"
          className="btn btn-ambre espacement-haut"
          style={{ boxShadow: 'none' }}
          onClick={() => nav.aller({ vue: 'inventaire' })}
        >
          <Icone nom="plus" taille={20} /> Enregistrer une vente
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
        {/* 0.9.4 : « Alertes » ouvre l'inventaire filtré « À surveiller »,
            une destination différente de « Vendre ». */}
        <button type="button" className="action-rapide" onClick={() => nav.aller({ vue: 'inventaire', filtre: 'À surveiller' })}>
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
        <span className="fleche" aria-hidden="true"><Icone nom="chevron-droit" taille={20} /></span>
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
        <span className="fleche" aria-hidden="true"><Icone nom="chevron-droit" taille={20} /></span>
      </button>
      <button type="button" className="carte-matin" onClick={() => nav.allerOnglet('commandes')}>
        <span className="carte-matin-numero vert">3</span>
        <span>
          <span className="titre">Suivre ma commande</span>
          <br />
          <span className="detail">
            {commandeEnCours ? (
              <>
                Commande {commandeEnCours.id} ·{' '}
                <span className={`pastille pastille-${tonStatut(commandeEnCours.statut)}`}>
                  {statutLabel(commandeEnCours.statut)}
                </span>{' '}
                · Livraison <strong>{REGLES.jourLivraison}</strong> ·{' '}
                {fcfa(commandeEnCours.total)} (EXEMPLE)
              </>
            ) : (
              <>Aucune commande en cours.</>
            )}
          </span>
        </span>
        <span className="fleche" aria-hidden="true"><Icone nom="chevron-droit" taille={20} /></span>
      </button>

      {aReceptionner.length > 0 && (
        <div className="carte carte-ambre">
          <h3 style={{ marginTop: 0 }}>Livraison à réceptionner</h3>
          <p>
            {aReceptionner.map((c) => c.id).join(', ')} — vérifiez les cartons et confirmez la réception pour mettre
            à jour votre stock.
          </p>
          <button type="button" className="btn btn-primaire" onClick={() => nav.aller({ vue: 'reception', commandeId: aReceptionner[0].id })}>
            Confirmer la réception ({aReceptionner.length} commande{aReceptionner.length > 1 ? 's' : ''})
          </button>
        </div>
      )}

      {/* Suivi de la commande en cours (frise 4 étapes, même composant). */}
      {commandeEnCours && (
        <div className="carte">
          <h3 style={{ marginTop: 0 }}>Commande en cours</h3>
          <div className="ligne">
            <strong>{commandeEnCours.id}</strong>
            <span className={`pastille pastille-${tonStatut(commandeEnCours.statut)}`}>
              {statutLabel(commandeEnCours.statut)}
            </span>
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
        <div className="ligne"><span className="icone-texte"><Icone nom="losange" taille={12} /> Nouveau — pas encore en stock</span><strong>{nbNouveau} produit(s)</strong></div>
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
          Voir les notifications{magasin.notificationsNonLues > 0 ? ` (${magasin.notificationsNonLues})` : ''}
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
  // 0.9.4 : toast « ajouté au panier » (classe .toast, zone sûre côté
  // noyau) — affiché seulement quand une quantité augmente vraiment.
  const [toastPanier, setToastPanier] = useState('');
  useEffect(() => {
    if (!toastPanier) return;
    const minuteur = window.setTimeout(() => setToastPanier(''), 3000);
    return () => window.clearTimeout(minuteur);
  }, [toastPanier]);
  // Détail du panier replié / déplié depuis la barre collante (ouvert par
  // défaut tant que le panier n'est pas vide, comme l'ancienne carte).
  const [panierOuvert, setPanierOuvert] = useState(true);
  const admin = useAdmin();

  const panier = magasin.etat.panier;

  /** Promotions en vigueur (v0.9.0) : celles du serveur quand elles sont
   *  tirées, sinon celles créées par l'admin sur ce téléphone. */
  const promotions = magasin.etat.donneesServeur?.promotions && magasin.etat.donneesServeur.promotions.length > 0
    ? magasin.etat.donneesServeur.promotions
    : admin.etat.promotions;

  /** Prix brut (liste en vigueur) d'une référence, sans promotion. */
  const prixBrutDe = (p: Produit): number => {
    const duServeur = magasin.etat.donneesServeur?.prix.find((x) => x.id === p.id);
    if (duServeur) return duServeur.prixVente;
    return prixPublie(p.id, admin.etat).vente;
  };
  /** Promotion applicable à une référence (v0.9.0), ou null. */
  const promotionDe = (p: Produit): Promotion | null => promotionApplicable(promotions, p.id, prixBrutDe(p));
  /** Prix applicable à une référence : prix brut moins la promotion. */
  const prixDe = (p: Produit): number => prixAvecPromotion(prixBrutDe(p), promotionDe(p)).prixFinal;
  /** Moyen de paiement enregistré (masqué) pour un moyen donné (v0.9.0). */
  const moyenEnregistrePour = (moyen: MoyenPaiement): MoyenEnregistre | undefined =>
    (magasin.etat.moyensEnregistres[magasin.etat.boutiqueId] ?? []).find((x) => x.type === moyen && x.actif);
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
  /** Total avant remises (v0.9.0) : la remise est la différence. */
  const sousTotal = Object.entries(panier).reduce((s, [id, q]) => {
    const p = magasin.produits.find((x) => x.id === id);
    return s + (p ? prixBrutDe(p) * q : 0);
  }, 0);
  const remiseTotale = sousTotal - total;
  const nombreArticles = Object.values(panier).reduce((s, q) => s + q, 0);

  function fixerQuantite(p: Produit, q: number) {
    const quantite = Math.max(0, Math.min(99, Number.isNaN(q) ? 0 : Math.floor(q)));
    const avant = panier[p.id] ?? 0;
    const copie = { ...panier };
    if (quantite === 0) delete copie[p.id];
    else copie[p.id] = quantite;
    magasin.mettreAJour({ panier: copie });
    if (quantite > avant) setToastPanier(`${p.nom} ajouté au panier`);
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
      // (serveur > prix publié par l'admin > graine — voir prixDe ci-dessus),
      // moins la promotion applicable (v0.9.0, tracée ligne par ligne).
      const promo = promotionDe(p);
      const { prixFinal } = prixAvecPromotion(prixBrutDe(p), promo);
      return {
        produitId: id,
        nom: p.nom,
        quantite: q,
        prix: prixFinal,
        ...(promo ? { prixAvantPromotion: prixBrutDe(p), promotionId: promo.id } : {}),
      };
    });
    const promotionsAppliquees = lignes
      .filter((l) => l.promotionId && l.prixAvantPromotion !== undefined)
      .map((l) => ({
        promotionId: l.promotionId!,
        produitId: l.produitId,
        remise: (l.prixAvantPromotion! - l.prix) * l.quantite,
      }));
    const numero = 'KB-2026-' + String(magasin.etat.nextOrderSeq).padStart(4, '0');
    const boutique = magasin.boutiques.find((b) => b.id === magasin.etat.boutiqueId);
    const commande: Commande = {
      id: numero,
      boutiqueId: magasin.etat.boutiqueId,
      boutiqueNom: boutique?.nom ?? 'Boutique Exemple',
      quartier: boutique?.quartier ?? 'Quartier Exemple',
      lignes,
      total,
      ...(remiseTotale > 0 ? { sousTotal, remise: remiseTotale, promotionsAppliquees } : {}),
      paiement,
      // v0.5.0 : envoyée, en attente que l'admin en prenne acte.
      statut: 'en_attente',
      grossiste: 'Grossiste Exemple',
      // v0.9.1 (D42) : une commande qui vient d'être créée n'a pas encore
      // de livreur — l'admin l'assignera. Jamais de nom fictif.
      livreur: '',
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

      {/* Tuiles 2 colonnes : carte produit v3 (0.9.2, D45) — photo avec
          badges posés dessus, nom, format, bloc prix sur une ligne,
          légende discrète, statut à point de couleur, pastille
          « À commander », compteur compact épinglé en bas de la carte. */}
      <div className="grille-tuiles">
        {visibles.map((p) => {
          const q = panier[p.id] ?? 0;
          const stock = magasin.stockDe(p.id);
          const jours = joursDeStock(p, stock);
          const nouveau = estNouveauProduit(p, stock);
          const suggeree = quantiteSuggeree(p, stock);
          const promo = promotionDe(p);
          // Ton du point de statut : mêmes seuils que la jauge (1 j rouge,
          // 3 j ambre), neutre pour un produit Nouveau.
          const statutTon = nouveau
            ? 'neutre'
            : !Number.isFinite(jours)
              ? 'ok'
              : jours <= 1
                ? 'rouge'
                : jours <= 3
                  ? 'ambre'
                  : 'ok';
          return (
            <div key={p.id} className={`tuile${q > 0 ? ' tuile-choisie' : ''}`}>
              <div className="tuile-photo">
                <img src={p.image} alt={p.nom} loading="lazy" />
                {promo && <span className="badge-photo badge-photo-promo">Promo {libellePromotion(promo)}</span>}
                {nouveau && <span className="badge-photo badge-photo-nouveau"><Icone nom="losange" taille={10} /> Nouveau</span>}
              </div>
              <div className="corps">
                <div className="nom">{p.nom}</div>
                <div className="format">{p.formatLivraison} · {p.formatVente}</div>
                <div className="prix">
                  {fcfa(prixDe(p))}
                  {promo && <s style={{ color: '#57534e' }}>{fcfa(prixBrutDe(p))}</s>}
                </div>
                <div className="prix-legende">l’unité · (EXEMPLE)</div>
                <div className={`statut statut-${statutTon}`}>
                  <span className="point" aria-hidden="true" />
                  {nouveau
                    ? 'Pas encore en stock'
                    : Number.isFinite(jours)
                      ? `En stock : ${stock} · ${Math.floor(jours)} jour(s)`
                      : `En stock : ${stock}`}
                </div>
                {suggeree > 0 && (
                  <span className="chip-commande">À commander : {suggeree}</span>
                )}
                <div className="tuile-action">
                  <Compteur
                    valeur={q}
                    min={0}
                    max={99}
                    onChanger={(v) => fixerQuantite(p, v)}
                    libelle={p.nom}
                    disabled={!p.enStock}
                    compact
                  />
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
            className="btn btn-ambre"
            style={{ marginTop: 10 }}
            onClick={() => setPanierOuvert((o) => !o)}
            aria-expanded={panierOuvert}
          >
            {panierOuvert ? 'Masquer mon panier' : <>Voir mon panier <Icone nom="fleche-droit" taille={18} /></>}
          </button>
        </div>
      )}

      {total > 0 && panierOuvert && (
        <div className="carte espacement-haut">
          <h3 style={{ marginTop: 0 }}>Détail du panier ({nombreArticles} article(s))</h3>
          <ul className="liste-simple">
            {Object.entries(panier).map(([id, q]) => {
              const p = magasin.produits.find((x) => x.id === id)!;
              const promoLigne = promotionDe(p);
              const remiseLigne = promoLigne ? prixAvecPromotion(prixBrutDe(p), promoLigne).remise * q : 0;
              return (
                <li key={id}>
                  <div className="ligne">
                    <span>{q} × {p.nom}</span>
                    <span>{fcfa(prixDe(p) * q)}</span>
                  </div>
                  <div className="ligne espacement-haut">
                    <Compteur
                      valeur={q}
                      min={0}
                      max={99}
                      onChanger={(v) => fixerQuantite(p, v)}
                      libelle={p.nom}
                      compact
                    />
                    <button
                      type="button"
                      className="btn-lien"
                      style={{ color: 'var(--rouge)' }}
                      onClick={() => {
                        fixerQuantite(p, 0);
                        setToastPanier(`${p.nom} retiré du panier`);
                      }}
                    >
                      Retirer
                    </button>
                  </div>
                  {promoLigne && (
                    <div className="etiquette">
                      Promo {libellePromotion(promoLigne)} : −{fcfa(remiseLigne)} ({fcfa(prixBrutDe(p))} → {fcfa(prixDe(p))} l’unité)
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          {remiseTotale > 0 && (
            <>
              <div className="ligne"><span>Sous-total</span><span>{fcfa(sousTotal)}</span></div>
              <div className="ligne"><span>Remises promotions</span><span>−{fcfa(remiseTotale)}</span></div>
            </>
          )}
          <div className="ligne"><span>Total à payer</span><span className="total">{fcfa(total)}</span></div>
          <div className="bandeau-exemple espacement-haut">
            Minimum de commande : {fcfa(REGLES.commandeMinimaleFcfa)} (EXEMPLE){' '}
            {total >= REGLES.commandeMinimaleFcfa ? (
              <span className="pastille pastille-ok">Atteint</span>
            ) : (
              <span className="pastille pastille-ambre">Il manque {fcfa(REGLES.commandeMinimaleFcfa - total)}</span>
            )}
          </div>
          <p className="etiquette">
            Fenêtre : jusqu’à {REGLES.fermetureCommandeJour} {REGLES.fermetureCommandeHeure} · Livraison {REGLES.jourLivraison} ·
            Minimum {fcfa(REGLES.commandeMinimaleFcfa)} (EXEMPLE)
          </p>
          <fieldset style={{ border: 'none', padding: 0, margin: '0 0 12px' }}>
            <legend style={{ fontWeight: 700, marginBottom: 8 }}>Paiement</legend>
            {MOYENS_PAIEMENT.map((m) => {
              const enregistre = moyenEnregistrePour(m.id);
              return (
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
                    {enregistre && (
                      <span className="etiquette" style={{ display: 'block' }}>
                        Compte enregistré : {enregistre.labelMasque}
                      </span>
                    )}
                    {paiement === m.id && (
                      <span style={{ color: '#14532d', fontWeight: 700 }}> · <span className="icone-texte"><Icone nom="coche" taille={16} /> Choisi</span></span>
                    )}
                  </span>
                </label>
              );
            })}
          </fieldset>
          <button type="button" className="btn btn-primaire" onClick={envoyerCommande}>
            Envoyer la commande
          </button>
          {erreurMinimum && (
            <div className="bandeau-erreur espacement-haut" role="alert">{erreurMinimum}</div>
          )}
        </div>
      )}

      {message && <div className="bandeau-info espacement-haut">{message}</div>}
      {toastPanier && (
        <div className="toast" role="status">
          <span className="toast-icone"><Icone nom="coche" taille={18} /></span>
          <span style={{ flex: 1 }}>{toastPanier}</span>
        </div>
      )}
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
          <span style={{ fontSize: 20, color: '#14532d' }} aria-hidden="true"><Icone nom="chevron-droit" taille={20} /></span>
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
  // v0.9.0 (circuit livreur, D39) : fil de discussion de la livraison.
  const [filOuvert, setFilOuvert] = useState<string | null>(null);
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
        <div key={c.id}>
        <div className="carte">
          <div className="ligne">
            <strong>{c.id}</strong>
            <span className={`pastille pastille-${tonStatut(c.statut)}`}>{statutLabel(c.statut)}</span>
          </div>
          {/* 0.9.4 : frise de suivi sur la carte (maquette 08) — sauf échec /
              refus, dont le bandeau d'erreur porte déjà le message. */}
          {c.statut !== 'echec_livraison' && c.statut !== 'refusee' && <SuiviCommande commande={c} />}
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
            Paiement : {libellePaiement(c.paiement)}
          </p>
          {c.livreur ? (
            <p className="etiquette">Livreur : {c.livreur}</p>
          ) : (
            <div className="ligne" style={{ marginTop: 8 }}>
              <span className="etiquette">Livreur :</span>
              <span className="pastille pastille-ambre">En attente d’assignation</span>
            </div>
          )}
          <div style={{ marginTop: 6, marginBottom: 8 }}>
            <PastillePaiement paiement={c.paiement} />
          </div>
          {/* v0.9.0 (circuit livreur, D39) : suivi en direct — livraison
              partielle et échec visibles, avec le même libellé que l'admin
              et le livreur. */}
          {c.statut === 'echec_livraison' && (
            <p className="bandeau-erreur">
              Livraison reportée{c.motifEchec ? ` — ${c.motifEchec}` : ''}. L’équipe Koroboro replanifie
              votre livraison et vous tient au courant.
            </p>
          )}
          <div className="pile-actions" style={{ marginTop: 12 }}>
            {(c.statut === 'livree' || c.statut === 'livree_partielle') && (
              <button type="button" className="btn btn-primaire" onClick={() => nav.aller({ vue: 'reception', commandeId: c.id })}>
                J’ai reçu ma livraison
              </button>
            )}
            {(c.statut === 'livree' || c.statut === 'livree_partielle' || c.statut === 'receptionnee') && (
              <button type="button" className="btn btn-secondaire" onClick={() => recommander(c)}>
                Recommander
              </button>
            )}
          </div>
          {['assignee', 'acceptee', 'en_route', 'livree', 'livree_partielle', 'echec_livraison'].includes(c.statut) && (
            <div className="centre" style={{ marginTop: 8 }}>
              <button
                type="button"
                className="btn-lien"
                onClick={() => setFilOuvert(filOuvert === c.id ? null : c.id)}
              >
                {filOuvert === c.id ? 'Masquer les messages' : 'Messages avec le livreur et l’admin'}
              </button>
              {filOuvert === c.id && (
                <div style={{ marginTop: 8 }}>
                  <FilMessages
                    messages={messagesPourCommande(magasin.etat.messagesLivraison, c.id)}
                    commandeId={c.id}
                    auteurRole="boutiquier"
                    auteurNom={c.boutiqueNom}
                    onEnvoyer={(texte) => magasin.envoyerMessageLivraison(c.id, 'boutiquier', c.boutiqueNom, texte)}
                    enLigne={magasin.enLigne}
                  />
                </div>
              )}
            </div>
          )}
        </div>
        {/* 0.9.4 (maquette 08) : bannière de livraison partielle SOUS la
            commande concernée, pas dedans. */}
        {c.statut === 'livree_partielle' && (
          <p className="bandeau-exemple">
            Livraison partielle — une partie de votre commande reste à livrer. Le reste arrive avec la
            prochaine tournée.
          </p>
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

export function MaBoutique({ magasin, nav, onRevoirGuide }: { magasin: Magasin; nav?: NavigationBoutiquier; onRevoirGuide?: () => void }) {
  const boutique = magasin.boutiques.find((b) => b.id === magasin.etat.boutiqueId)!;
  const [grosCaracteres, setGrosCaracteres] = useState(grosCaracteresActifs);
  // 0.9.4 : la réinitialisation est destructive — confirmation avant.
  const [confirmeReset, setConfirmeReset] = useState(false);
  /** Moyens de paiement enregistrés de cette boutique (v0.9.0, masqués). */
  const moyens = (magasin.etat.moyensEnregistres[magasin.etat.boutiqueId] ?? []).filter((m) => m.actif);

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
        <div className="ligne">
          <span>Moyen de paiement par défaut</span>
          <strong>{boutique.moyenPaiementDefaut.labelMasque}</strong>
        </div>
        <p className="etiquette">
          Choisi à la création de votre compte — c’est le moyen proposé en premier pour vos
          règlements. Vous pouvez le changer dans « Mes moyens de paiement ».
        </p>
      </div>
      <div className="carte">
        <h3 style={{ marginTop: 0 }}>Mes moyens de paiement</h3>
        <p className="etiquette">
          Comptes Orange Money, Moov Money, Wave et carte bancaire enregistrés pour payer vos commandes.
          Seul l’affichage masqué est conservé — aucun numéro complet n’est stocké.
        </p>
        {moyens.length === 0 ? (
          <p>Aucun moyen de paiement enregistré pour le moment.</p>
        ) : (
          <ul className="liste-simple">
            {moyens.map((m) => (
              <li key={m.id}>
                <div className="ligne">
                  <span>{m.labelMasque}{m.reseau ? ` · ${m.reseau}` : ''}</span>
                  {boutique.moyenPaiementDefaut.moyenId === m.id ? (
                    <span className="pastille pastille-ok">Par défaut</span>
                  ) : (
                    <span className="pastille pastille-gris">Actif</span>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
        {nav && (
          <button type="button" className="btn btn-primaire" onClick={() => nav.aller({ vue: 'moyens-paiement' })}>
            Gérer mes moyens de paiement
          </button>
        )}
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
        <button type="button" className="btn btn-danger-doux" onClick={() => setConfirmeReset(true)}>
          Réinitialiser les données EXEMPLE
        </button>
        <Feuille
          ouvert={confirmeReset}
          titre="Réinitialiser les données EXEMPLE ?"
          message="Vos commandes et votre cahier de crédit seront effacés et remplacés par les données EXEMPLE. Cette action ne peut pas être annulée."
          libelleConfirmer="Oui, réinitialiser"
          onConfirmer={() => {
            setConfirmeReset(false);
            magasin.reinitialiserDonneesExemple();
          }}
          onAnnuler={() => setConfirmeReset(false)}
        />
      </div>
    </div>
  );
}
