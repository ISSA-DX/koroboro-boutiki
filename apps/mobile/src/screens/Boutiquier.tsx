import { useMemo, useState } from 'react';
import {
  LISTE_PRIX,
  MOYENS_PAIEMENT,
  PLAFOND_CREDIT_FCFA,
  REGLES,
  SEUIL_REACHAT_J90,
  STATUTS_COMMANDE,
  aEncaisserEspeces,
  libellePaiement,
  normaliserRecherche,
  pastilleStock,
  quantiteSuggeree,
} from '../data/seed';
import type { Commande, MoyenPaiement, Produit } from '../data/seed';
import { fcfa } from '../lib/format';
import { prixPublie, useAdmin } from '../lib/adminStore';
import type { useMagasin } from '../lib/store';
import { BandeauExemple, BarreSynchro, CarteProduit, PastilleStock } from '../components/ui';
import { pastilleStockBoutique, performanceBoutique } from '../data/admin';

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
  if (etat.file.length === 0) {
    return (
      <div className="carte">
        <h3>File d’attente &amp; synchronisation</h3>
        <p className="etiquette">Aucune action en attente. Vos actions hors ligne apparaîtront ici.</p>
      </div>
    );
  }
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

/* --- Accueil boutiquier (B03) ------------------------------------------------ */
export function AccueilBoutiquier({
  magasin,
  nav,
  onDeconnecter,
  onRevoirGuide,
}: {
  magasin: Magasin;
  nav: NavigationBoutiquier;
  onDeconnecter?: () => void;
  onRevoirGuide?: () => void;
}) {
  // Commande en cours = la PLUS RÉCENTE non terminée (tri par numéro
  // décroissant — les ids KB-2026-XXXX sont à largeur fixe). Un simple
  // find() sur l'ordre du tableau affichait la plus ancienne après un
  // tirage serveur (les commandes locales pas encore synchronisées sont
  // ajoutées après celles du serveur) — voir phase finale, point 3.
  const commandeEnCours = [...magasin.etat.commandes]
    .filter((c) => c.statut !== 'livree' && c.statut !== 'receptionnee')
    .sort((a, b) => b.id.localeCompare(a.id))[0];
  const alertes = magasin.produits.filter((p) => pastilleStock(p, magasin.stockDe(p.id)).niveau !== 'ok');
  const aReceptionner = magasin.etat.commandes.filter((c) => c.statut === 'livree');
  const boutique = magasin.boutiques.find((b) => b.id === magasin.etat.boutiqueId);
  // Mes performances (v0.3.0) : MÊME calcul que le tableau de bord admin
  // (performanceBoutique) — les deux écrans affichent des chiffres identiques.
  const perf = performanceBoutique(magasin.etat.boutiqueId, {
    commandes: magasin.etat.commandes,
    stocksB104: magasin.etat.stocks,
    creditsB104: magasin.etat.credits,
  });
  const pirePastille = magasin.produits
    .map((p) => pastilleStockBoutique(magasin.etat.boutiqueId, p, magasin.stockDe(p.id)))
    .sort((a, b) => (a.niveau === 'rouge' ? 0 : a.niveau === 'ambre' ? 1 : 2) - (b.niveau === 'rouge' ? 0 : b.niveau === 'ambre' ? 1 : 2))[0];
  // Liste de prix en vigueur : celle tirée du serveur si disponible,
  // sinon la liste graine EXEMPLE (phase finale).
  const listePrix = magasin.etat.donneesServeur?.listePrix
    ? {
        label: magasin.etat.donneesServeur.listePrix.label,
        valideDu: magasin.etat.donneesServeur.listePrix.valideDu,
        valideAu: magasin.etat.donneesServeur.listePrix.valideAu,
      }
    : LISTE_PRIX;
  return (
    <div className="page">
      <Synchro magasin={magasin} />
      <h1>Bonjour, {boutique?.nom ?? 'Boutique Exemple'}</h1>
      <p className="etiquette">{boutique?.quartier} · Données EXEMPLE</p>

      <div className="bandeau-info">
        <strong>Commande jusqu’à {REGLES.fermetureCommandeJour} {REGLES.fermetureCommandeHeure}</strong>
        <br />
        Livraison : {REGLES.jourLivraison} · Commande minimale : {fcfa(REGLES.commandeMinimaleFcfa)} (EXEMPLE — à confirmer)
      </div>

      <button type="button" className="btn btn-primaire" onClick={() => nav.allerOnglet('catalogue')}>
        Commander au catalogue
      </button>

      <button type="button" className="btn btn-ambre" onClick={() => nav.aller({ vue: 'inventaire' })}>
        Mon inventaire — stock, ventes du jour, comptage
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

      {commandeEnCours ? (
        <div className="carte carte-verte">
          <h3 style={{ marginTop: 0 }}>Commande en cours</h3>
          <p>
            <strong>{commandeEnCours.id}</strong> · {statutLabel(commandeEnCours.statut)}
          </p>
          <p>
            {commandeEnCours.lignes.map((l) => `${l.quantite} × ${l.nom}`).join(', ')}
          </p>
          <p className="total" style={{ color: '#fff' }}>{fcfa(commandeEnCours.total)}</p>
          <small>Livraison {REGLES.jourLivraison} · Paiement à la livraison</small>
        </div>
      ) : (
        <div className="carte"><p>Aucune commande en cours.</p></div>
      )}

      <div className="carte">
        <h3 style={{ marginTop: 0 }}>{listePrix.label}</h3>
        <p>
          Valable du {listePrix.valideDu} au {listePrix.valideAu}
        </p>
        <p className="etiquette">EXEMPLE — prix fictifs, à confirmer par Issa.</p>
      </div>

      <div className="carte">
        <h3 style={{ marginTop: 0 }}>Alertes stock</h3>
        {alertes.length === 0 ? (
          <p>Tous vos stocks couvrent {REGLES.couvertureJours} jours ou plus.</p>
        ) : (
          <ul className="liste-simple">
            {alertes.map((p) => (
              <li key={p.id}>
                <div className="ligne">
                  <span>{p.nom}</span>
                  <PastilleStock produit={p} stock={magasin.stockDe(p.id)} />
                </div>
              </li>
            ))}
          </ul>
        )}
        <button type="button" className="btn btn-secondaire" onClick={() => nav.aller({ vue: 'stock' })}>
          Voir mon stock
        </button>
      </div>

      <div className="carte">
        <h3 style={{ marginTop: 0 }}>Mes performances</h3>
        <p className="etiquette">Votre boutique, en un coup d’œil — mêmes chiffres que le tableau de bord de l’admin.</p>
        <div className="ligne"><span>Stock en alerte</span><strong>{perf.nbAlertes} produit(s) en alerte dont {perf.nbRuptures} en rupture</strong></div>
        <p className="etiquette">Pire pastille : {pirePastille.label}</p>
        {alertes.length > 0 && (
          <div className="galerie-alertes">
            {alertes.map((p) => (
              <figure key={p.id}>
                <img src={p.image} alt={p.nom} loading="lazy" />
                <figcaption>{p.nom}</figcaption>
                <figcaption style={{ color: pastilleStock(p, magasin.stockDe(p.id)).niveau === 'rouge' ? '#b91c1c' : '#92400e' }}>
                  {pastilleStock(p, magasin.stockDe(p.id)).label.split('·')[0].trim()}
                </figcaption>
              </figure>
            ))}
          </div>
        )}
        <div className="ligne"><span>En cours</span><strong>{perf.commandesEnCours} — {fcfa(perf.totalEnCoursFcfa)}</strong></div>
        <div className="ligne"><span>Livrées</span><strong>{perf.commandesLivrees} — {fcfa(perf.totalLivreesFcfa)}</strong></div>
        <div className="ligne"><span>Total estimé — 14 jours (EXEMPLE)</span><strong>{perf.ventes14jUnites} unités — {fcfa(perf.ventes14jValeurFcfa)}</strong></div>
        <div className="ligne"><span>Mon crédit — total dû</span><strong>{fcfa(perf.creditTotalDu)} · {perf.creditNbClients} client(s)</strong></div>
        {onRevoirGuide && (
          <button type="button" className="btn btn-secondaire" onClick={onRevoirGuide}>
            Revoir le guide
          </button>
        )}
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
        <p className="etiquette">Prix de la semaine, livraisons, alertes de stock.</p>
        <button type="button" className="btn btn-secondaire" onClick={() => nav.aller({ vue: 'notifications' })}>
          Voir les notifications
        </button>
      </div>

      <FileAttente magasin={magasin} />

      {onDeconnecter && (
        <button
          type="button"
          onClick={onDeconnecter}
          aria-label="Se déconnecter"
          style={{
            width: '100%',
            minHeight: 56,
            marginTop: 16,
            background: '#b91c1c',
            color: '#fff',
            border: 'none',
            borderRadius: 12,
            fontSize: 18,
            fontWeight: 800,
          }}
        >
          Se déconnecter
        </button>
      )}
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
      statut: 'confirmee',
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

      <div className="grille-produits">
        {visibles.map((p) => (
          <div key={p.id}>
            <CarteProduit produit={{ ...p, prixVente: prixDe(p) }} />
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 8 }}>
              <button type="button" className="btn btn-secondaire btn-petit" disabled={!p.enStock || (panier[p.id] ?? 0) === 0} onClick={() => fixerQuantite(p, (panier[p.id] ?? 0) - 1)} aria-label="Enlever un">−</button>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                max={99}
                value={panier[p.id] ?? ''}
                placeholder="0"
                disabled={!p.enStock}
                onChange={(e) => fixerQuantite(p, parseInt(e.target.value, 10))}
                aria-label={`Quantité de ${p.nom}`}
                style={{ width: 72, textAlign: 'center', marginBottom: 0, minHeight: 48 }}
              />
              <button type="button" className="btn btn-secondaire btn-petit" disabled={!p.enStock} onClick={() => fixerQuantite(p, (panier[p.id] ?? 0) + 1)} aria-label="Ajouter un">+</button>
              <span className="etiquette">{p.formatLivraison} · {fcfa(prixDe(p))} l’unité</span>
            </div>
            {quantiteSuggeree(p, magasin.stockDe(p.id)) > 0 && (
              <p className="etiquette" style={{ marginTop: 4 }}>
                À commander : {quantiteSuggeree(p, magasin.stockDe(p.id))} {p.formatLivraison.toLowerCase()}(s) pour 7 jours
              </p>
            )}
          </div>
        ))}
        {visibles.length === 0 && <p>Aucun produit ne correspond à votre recherche.</p>}
      </div>

      {total > 0 && (
        <div className="carte espacement-haut">
          <h3 style={{ marginTop: 0 }}>Mon panier ({nombreArticles} article(s))</h3>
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
          <label htmlFor="paiement">Paiement à la livraison</label>
          <select id="paiement" value={paiement} onChange={(e) => setPaiement(e.target.value as MoyenPaiement)}>
            {MOYENS_PAIEMENT.map((m) => (
              <option key={m.id} value={m.id}>{m.label}</option>
            ))}
          </select>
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

  return (
    <div className="page">
      <Synchro magasin={magasin} />
      <h1>Mon cahier de crédit</h1>
      <p className="etiquette">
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
      {magasin.etat.credits.length === 0 && <p>Aucune dette pour le moment.</p>}
      {magasin.etat.credits.map((c) => (
        <div className="carte" key={c.id}>
          <div className="ligne">
            <strong>{c.client}</strong>
            <span className="total" style={{ fontSize: 18 }}>{fcfa(c.montant)}</span>
          </div>
          <p className="etiquette">Depuis le {c.date}</p>
          <button type="button" className="btn btn-secondaire" onClick={() => nav.aller({ vue: 'fiche-client', creditId: c.id })}>
            Voir la fiche
          </button>
        </div>
      ))}
      {message && <div className="bandeau-info">{message}</div>}
    </div>
  );
}

/* --- Commandes boutiquier (B11/B12 : historique + « Recommander ») ---------- */
export function CommandesBoutiquier({ magasin, nav }: { magasin: Magasin; nav: NavigationBoutiquier }) {
  const [message, setMessage] = useState('');
  // Historique : la plus récente d'abord (tri par numéro décroissant —
  // même raison que la commande en cours sur l'accueil, phase finale).
  const commandes = magasin.etat.commandes
    .filter((c) => c.boutiqueId === magasin.etat.boutiqueId)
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
export function MaBoutique({ magasin }: { magasin: Magasin }) {
  const boutique = magasin.boutiques.find((b) => b.id === magasin.etat.boutiqueId)!;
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
        <h3 style={{ marginTop: 0 }}>Données de démonstration</h3>
        <p className="etiquette">Réinitialise les commandes et le cahier de crédit aux données EXEMPLE.</p>
        <button type="button" className="btn btn-secondaire" onClick={magasin.reinitialiserDonneesExemple}>
          Réinitialiser les données EXEMPLE
        </button>
      </div>
    </div>
  );
}
