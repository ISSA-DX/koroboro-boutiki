// ---------------------------------------------------------------------------
// Écrans métier du boutiquier (phase 2) — Koroboro Boutiki
// ---------------------------------------------------------------------------
// B09 confirmation · B20–B24 Mon stock (sans B25, Marche 3, exclue du MVP) ·
// B26 réception détaillée · B16 notifications · B14 fiche client.
// Logique reprise du prototype corrigé d'Issa (243/243) : prix figés à la
// commande, paiement respecté partout, seul le conforme entre en stock,
// plafond de crédit 350 000 FCFA (EXEMPLE), « Soldé » en 2 temps avec journal.
// Aucun prix d'achat ni marge n'apparaît côté boutiquier (CDC §7.4).
// ---------------------------------------------------------------------------

import { useMemo, useState } from 'react';
import {
  PLAFOND_CREDIT_FCFA,
  REGLES,
  joursDeStock,
  libellePaiement,
  pastilleStock,
  phraseConsommation,
  quantiteSuggeree,
} from '../data/seed';
import type { MotifMouvement, MoyenPaiement, Produit, TypeMouvement } from '../data/seed';
import { fcfa } from '../lib/format';
import type { useMagasin } from '../lib/store';
import { BandeauExemple, BarreSynchro, PastilleStock } from '../components/ui';
import type { NavigationBoutiquier } from './Boutiquier';
import { PastillePaiement, statutLabel } from './Boutiquier';
import { ChoixPaiement, type MoyenPaiementMobile } from './Paiement';

type Magasin = ReturnType<typeof useMagasin>;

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

function BoutonRetour({ nav, onglet }: { nav: NavigationBoutiquier; onglet: string }) {
  return (
    <button type="button" className="btn btn-secondaire btn-petit" onClick={() => nav.allerOnglet(onglet)} style={{ marginBottom: 12 }}>
      ← Retour
    </button>
  );
}

const LABELS_NOTIFICATION: Record<string, string> = {
  prix: 'Prix de la semaine',
  livraison: 'Livraison',
  stock: 'Alerte stock',
  credit: 'Crédit',
  systeme: 'Koroboro Boutiki',
};

/* --- Confirmation après envoi (B09) ---------------------------------------- */
export function ConfirmationCommande({
  magasin,
  commandeId,
  nav,
}: {
  magasin: Magasin;
  commandeId: string;
  nav: NavigationBoutiquier;
}) {
  const commande = magasin.etat.commandes.find((c) => c.id === commandeId);
  const enAttenteInternet =
    !magasin.enLigne ||
    magasin.etat.file.some((a) => a.statut === 'en_attente' && a.resume.includes(commandeId));

  if (!commande) {
    return (
      <div className="page">
        <p>Commande introuvable.</p>
        <button type="button" className="btn btn-primaire" onClick={() => nav.allerOnglet('commandes')}>
          Voir mes commandes
        </button>
      </div>
    );
  }

  return (
    <div
      className="page"
      style={{ background: '#14532d', color: '#fff', minHeight: '100vh', maxWidth: 'none' }}
    >
      <div style={{ maxWidth: 640, margin: '0 auto', paddingTop: 32, textAlign: 'center' }}>
        <div style={{ fontSize: 64, lineHeight: 1 }} aria-hidden="true">✓</div>
        <h1 style={{ fontSize: 28, marginTop: 16 }}>
          {enAttenteInternet ? 'Commande enregistrée !' : 'Commande envoyée !'}
        </h1>
        <p style={{ fontSize: 28, fontWeight: 800, margin: '8px 0' }}>{commande.id}</p>
        {enAttenteInternet && (
          <div
            style={{
              background: '#fef3c7',
              color: '#92400e',
              borderRadius: 12,
              padding: '10px 12px',
              fontWeight: 700,
              marginBottom: 12,
            }}
          >
            En attente d’internet — elle partira dès que le réseau revient, sans ressaisie.
          </div>
        )}
        <p style={{ fontSize: 20, fontWeight: 800 }}>{fcfa(commande.total)}</p>
        <p>
          Livraison : {REGLES.jourLivraison} · Paiement : {libellePaiement(commande.paiement)}
        </p>
        <p style={{ fontWeight: 700 }}>
          Prochaine étape : l’équipe Koroboro reçoit votre commande et la prend en compte. Vous suivez
          l’avancement sur l’accueil, à l’étape 3.
        </p>
        <p className="etiquette" style={{ color: '#bbf7d0' }}>
          {commande.lignes.map((l) => `${l.quantite} × ${l.nom}`).join(', ')}
        </p>
        <p className="etiquette" style={{ color: '#bbf7d0' }}>
          Prix figés de la liste du {commande.creeLe} (EXEMPLE — liste valable du 05 au 12 déc. 2026).
        </p>
        {/* Paiement (phase finale) : ChoixPaiement branché sur la confirmation.
            Le moyen choisi au panier est pré-sélectionné ; confirmer relit
            l'état réel du paiement côté serveur (un mobile money déjà initié
            à la création de la commande s'affiche « déjà payé », simulation
            étiquetée). Tant que la commande n'est pas envoyée au serveur
            (hors ligne), le paiement ne peut pas être confirmé en ligne. */}
        <div
          style={{
            background: '#fff',
            color: '#111827',
            borderRadius: 12,
            padding: '4px 16px 16px',
            marginTop: 24,
            textAlign: 'left',
          }}
        >
          {enAttenteInternet ? (
            <>
              <h2 style={{ fontSize: 20, margin: '16px 0 8px' }}>Paiement</h2>
              <p>
                Paiement : {libellePaiement(commande.paiement)} — il sera confirmé une fois la commande
                envoyée au serveur, dès que internet revient.
              </p>
            </>
          ) : (
            <ChoixPaiement
              magasin={magasin}
              commandeId={commande.id}
              montant={commande.total}
              moyenInitial={
                ({ especes: 'ESPECES', orange_money: 'ORANGE_MONEY', moov_money: 'MOOV_MONEY', wave: 'WAVE' } as Record<
                  MoyenPaiement,
                  MoyenPaiementMobile
                >)[commande.paiement]
              }
            />
          )}
        </div>
        <div style={{ marginTop: 24, display: 'flex', flexDirection: 'column', gap: 12 }}>
          <button
            type="button"
            className="btn"
            style={{ background: '#fff', color: '#14532d' }}
            onClick={() => nav.allerOnglet('commandes')}
          >
            Voir ma commande
          </button>
          <button
            type="button"
            className="btn btn-secondaire"
            style={{ background: 'transparent', color: '#fff', borderColor: '#fff' }}
            onClick={() => nav.allerOnglet('catalogue')}
          >
            Retour au catalogue
          </button>
        </div>
      </div>
    </div>
  );
}

/* --- Mon stock de base (B20–B24, sans B25) ---------------------------------- */
type FiltreStock = 'tout' | 'surveiller' | 'rupture' | 'peremption';

export function MonStock({ magasin, nav }: { magasin: Magasin; nav: NavigationBoutiquier }) {
  const [filtre, setFiltre] = useState<FiltreStock>('tout');
  const [onglet, setOnglet] = useState<'stock' | 'mouvements'>('stock');
  const [produitSelectionne, setProduitSelectionne] = useState<string | null>(null);
  const [message, setMessage] = useState('');

  const avecStock = useMemo(
    () =>
      magasin.produits.map((p) => {
        const stock = magasin.stockDe(p.id);
        return { produit: p, stock, pastille: pastilleStock(p, stock), suggeree: quantiteSuggeree(p, stock) };
      }),
    [magasin],
  );

  const enStock = avecStock.filter((x) => x.pastille.niveau === 'ok').length;
  const aSurveiller = avecStock.filter((x) => x.pastille.niveau !== 'ok' && x.stock > 0).length;
  const enRupture = avecStock.filter((x) => x.stock <= 0 || !x.produit.enStock).length;

  const ordreUrgence = (niveau: string) => (niveau === 'rouge' ? 0 : niveau === 'ambre' ? 1 : 2);

  const visibles = avecStock
    .filter((x) => {
      if (filtre === 'tout') return true;
      if (filtre === 'surveiller') return x.pastille.niveau !== 'ok' && x.stock > 0;
      if (filtre === 'rupture') return x.stock <= 0 || !x.produit.enStock;
      return Boolean(x.produit.peremption);
    })
    .sort((a, b) => ordreUrgence(a.pastille.niveau) - ordreUrgence(b.pastille.niveau) || a.produit.nom.localeCompare(b.produit.nom));

  function toutCommander() {
    const copie = { ...magasin.etat.panier };
    let ajoutes = 0;
    for (const x of avecStock) {
      if (x.suggeree > 0) {
        copie[x.produit.id] = Math.max(copie[x.produit.id] ?? 0, x.suggeree);
        ajoutes += 1;
      }
    }
    if (ajoutes === 0) {
      setMessage('Rien à commander : tous vos stocks couvrent déjà 7 jours (EXEMPLE).');
      return;
    }
    magasin.mettreAJour({ panier: copie });
    nav.allerOnglet('catalogue');
  }

  const selection = produitSelectionne
    ? avecStock.find((x) => x.produit.id === produitSelectionne) ?? null
    : null;

  return (
    <div className="page">
      <Synchro magasin={magasin} />
      <BoutonRetour nav={nav} onglet="accueil" />
      <h1>Mon stock de base</h1>
      <p className="etiquette">
        Quantités seules — aucun prix de vente n’est envoyé à l’Admin. Le stock n’augmente que par réception
        de livraison confirmée ou par une entrée « réception » saisie ici.
      </p>
      <button type="button" className="btn btn-ambre" onClick={() => nav.aller({ vue: 'inventaire' })} style={{ marginBottom: 12 }}>
        Mon inventaire — stock, ventes du jour, comptage
      </button>

      <div className="carte">
        <div className="ligne"><span>Produits en stock</span><strong>{enStock}</strong></div>
        <div className="ligne"><span>À surveiller</span><strong>{aSurveiller}</strong></div>
        <div className="ligne"><span>En rupture</span><strong>{enRupture}</strong></div>
        <p className="etiquette">
          Seuils (EXEMPLE) : 3 jours de stock = ambre, 1 jour = rouge. Couverture cible : {REGLES.couvertureJours} jours.
        </p>
      </div>

      <div className="chips" role="tablist" aria-label="Vues du stock">
        <button type="button" className={`chip ${onglet === 'stock' ? 'actif' : ''}`} onClick={() => setOnglet('stock')}>
          Stock
        </button>
        <button type="button" className={`chip ${onglet === 'mouvements' ? 'actif' : ''}`} onClick={() => setOnglet('mouvements')}>
          Mouvements (historique)
        </button>
      </div>

      {onglet === 'stock' && (
        <>
          <div className="chips">
            {(
              [
                ['tout', 'Tout'],
                ['surveiller', 'À surveiller'],
                ['rupture', 'En rupture'],
                ['peremption', 'Péremption proche'],
              ] as [FiltreStock, string][]
            ).map(([id, label]) => (
              <button key={id} type="button" className={`chip ${filtre === id ? 'actif' : ''}`} onClick={() => setFiltre(id)}>
                {label}
              </button>
            ))}
          </div>

          <button type="button" className="btn btn-ambre" onClick={toutCommander} style={{ marginBottom: 12 }}>
            Tout commander (le nécessaire)
          </button>

          {message && <div className="bandeau-info">{message}</div>}

          {visibles.length === 0 && <p>Aucun produit dans cette liste.</p>}
          {visibles.map(({ produit: p, stock, suggeree }) => (
            <div className="carte" key={p.id}>
              <div className="ligne">
                <strong>{p.nom}</strong>
                <PastilleStock produit={p} stock={stock} />
              </div>
              <div className="ligne espacement-haut">
                <span className="etiquette">En stock</span>
                <span style={{ fontSize: 24, fontWeight: 800 }}>
                  {stock} <small>{p.formatLivraison.toLowerCase()}(s)</small>
                </span>
              </div>
              <p className="etiquette">
                {Number.isFinite(joursDeStock(p, stock))
                  ? `${Math.floor(joursDeStock(p, stock))} jour(s) de stock restant(s)`
                  : 'Pas de vente enregistrée'}
                {suggeree > 0 ? ` · À commander : ${suggeree}` : ''}
              </p>
              {p.peremption && <p className="etiquette">Péremption du lot : {p.peremption} (EXEMPLE)</p>}
              <button type="button" className="btn btn-secondaire" onClick={() => setProduitSelectionne(p.id)}>
                Voir le détail
              </button>
            </div>
          ))}

          {selection && (
            <DetailProduit
              magasin={magasin}
              produit={selection.produit}
              stock={selection.stock}
              onFermer={() => setProduitSelectionne(null)}
            />
          )}
        </>
      )}

      {onglet === 'mouvements' && <HistoriqueMouvements magasin={magasin} />}
    </div>
  );
}

/* --- Détail d'un produit en stock (B21) + saisie (B22) ---------------------- */
function DetailProduit({
  magasin,
  produit,
  stock,
  onFermer,
}: {
  magasin: Magasin;
  produit: Produit;
  stock: number;
  onFermer: () => void;
}) {
  const [mode, setMode] = useState<TypeMouvement>('compte');
  const [quantite, setQuantite] = useState('');
  const [motif, setMotif] = useState<MotifMouvement>('compte');
  const [confirmation, setConfirmation] = useState('');
  const [erreur, setErreur] = useState('');

  const jours = joursDeStock(produit, stock);
  const suggeree = quantiteSuggeree(produit, stock);
  const derniersMouvements = magasin.etat.mouvements.filter((m) => m.produitId === produit.id).slice(0, 5);

  const motifsSortie: MotifMouvement[] = ['vente', 'casse', 'périmé'];

  function choisirMode(nouveauMode: TypeMouvement) {
    setMode(nouveauMode);
    setMotif(nouveauMode === 'entree' ? 'réception' : nouveauMode === 'sortie' ? 'vente' : 'compte');
    setConfirmation('');
    setErreur('');
  }

  function phraseConfirmation(): string {
    const q = parseInt(quantite, 10);
    if (Number.isNaN(q)) return '';
    if (mode === 'compte') return `Vous passez de ${stock} à ${q} ${produit.formatLivraison.toLowerCase()}(s). Confirmer ?`;
    if (mode === 'entree') return `Vous ajoutez ${q} ${produit.formatLivraison.toLowerCase()}(s) (${motif}). Nouveau stock : ${stock + q}. Confirmer ?`;
    return `Vous sortez ${q} ${produit.formatLivraison.toLowerCase()}(s) (${motif}). Nouveau stock : ${stock - q}. Confirmer ?`;
  }

  function demanderConfirmation() {
    const q = parseInt(quantite, 10);
    if (Number.isNaN(q) || q < 0) {
      setErreur('Écrivez une quantité entière de 0 ou plus.');
      return;
    }
    if (mode === 'sortie' && q > stock) {
      setErreur(`Sortie impossible : vous n’avez que ${stock} en stock.`);
      return;
    }
    setErreur('');
    setConfirmation(phraseConfirmation());
  }

  function confirmer() {
    const q = parseInt(quantite, 10);
    const erreurMouvement = magasin.enregistrerMouvement(produit.id, mode, q, motif);
    if (erreurMouvement) {
      setErreur(erreurMouvement);
      setConfirmation('');
      return;
    }
    setConfirmation('');
    setQuantite('');
    onFermer();
  }

  return (
    <div className="carte carte-ambre espacement-haut">
      <h3 style={{ marginTop: 0 }}>{produit.nom}</h3>
      <div className="ligne">
        <span>Stock actuel</span>
        <span style={{ fontSize: 28, fontWeight: 800 }}>{stock}</span>
      </div>
      <p>
        {Number.isFinite(jours) ? `${Math.floor(jours)} jour(s) de stock restant(s).` : 'Pas de vente enregistrée.'}
      </p>
      <p>{phraseConsommation(produit)}</p>
      {suggeree > 0 ? (
        <p>Pour {REGLES.couvertureJours} jours, commandez {suggeree} {produit.formatLivraison.toLowerCase()}(s).</p>
      ) : (
        <p>Votre stock couvre déjà {REGLES.couvertureJours} jours.</p>
      )}
      <p className="etiquette">
        Péremption du lot : {produit.peremption ?? 'pas de date saisie'} (EXEMPLE) · Seuil d’alerte : {REGLES.seuilAmbreJours} jours (ambre) / {REGLES.seuilRougeJours} jour (rouge).
      </p>

      <h3>Saisir le stock</h3>
      <div className="chips">
        {(
          [
            ['compte', 'Compter'],
            ['entree', 'Entrée'],
            ['sortie', 'Sortie'],
          ] as [TypeMouvement, string][]
        ).map(([id, label]) => (
          <button key={id} type="button" className={`chip ${mode === id ? 'actif' : ''}`} onClick={() => choisirMode(id)}>
            {label}
          </button>
        ))}
      </div>
      <label htmlFor="quantite-stock">
        {mode === 'compte' ? 'Quantité comptée dans la boutique' : mode === 'entree' ? 'Quantité entrée' : 'Quantité sortie'}
      </label>
      <input
        id="quantite-stock"
        type="number"
        inputMode="numeric"
        min={0}
        value={quantite}
        onChange={(e) => {
          setQuantite(e.target.value);
          setConfirmation('');
        }}
        placeholder="Ex. 5"
      />
      {mode !== 'compte' && (
        <>
          <label htmlFor="motif-stock">Motif</label>
          <select
            id="motif-stock"
            value={motif}
            onChange={(e) => setMotif(e.target.value as MotifMouvement)}
          >
            {mode === 'entree' ? (
              <option value="réception">Réception (livraison)</option>
            ) : (
              motifsSortie.map((m) => (
                <option key={m} value={m}>
                  {m === 'vente' ? 'Vente' : m === 'casse' ? 'Casse' : 'Périmé'}
                </option>
              ))
            )}
          </select>
        </>
      )}
      {mode === 'sortie' && motif === 'périmé' && (
        <p className="etiquette" style={{ color: '#b91c1c', fontWeight: 700 }}>
          Sortie « Périmé » : retirez le produit de la vente immédiatement.
        </p>
      )}
      {erreur && (
        <div className="bandeau-exemple" role="alert">{erreur}</div>
      )}
      {confirmation ? (
        <div className="carte" style={{ marginBottom: 0 }}>
          <p><strong>{confirmation}</strong></p>
          <button type="button" className="btn btn-primaire" onClick={confirmer}>Confirmer</button>
          <button type="button" className="btn btn-secondaire espacement-haut" onClick={() => setConfirmation('')}>
            Annuler
          </button>
        </div>
      ) : (
        <button type="button" className="btn btn-primaire" onClick={demanderConfirmation}>
          Enregistrer
        </button>
      )}

      <h3>Derniers mouvements</h3>
      {derniersMouvements.length === 0 ? (
        <p className="etiquette">Aucun mouvement enregistré pour ce produit.</p>
      ) : (
        <ul className="liste-simple">
          {derniersMouvements.map((m) => (
            <li key={m.id}>
              <div className="ligne">
                <span>
                  {m.type === 'entree' ? 'Entrée' : m.type === 'sortie' ? 'Sortie' : 'Comptage'} · {m.quantite} · {m.motif}
                </span>
                <span className="etiquette">{m.date}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
      <button type="button" className="btn btn-secondaire" onClick={onFermer}>Fermer le détail</button>
    </div>
  );
}

/* --- Historique des mouvements (B23) ---------------------------------------- */
function HistoriqueMouvements({ magasin }: { magasin: Magasin }) {
  const [filtre, setFiltre] = useState<'tout' | 'entree' | 'sortie'>('tout');
  const mouvements = magasin.etat.mouvements.filter(
    (m) => filtre === 'tout' || (filtre === 'entree' ? m.type === 'entree' : m.type === 'sortie'),
  );
  return (
    <div>
      <p className="etiquette">
        Une correction ne s’efface jamais : elle se fait par un nouveau mouvement correctif.
      </p>
      <div className="chips">
        {(
          [
            ['tout', 'Tout'],
            ['entree', 'Entrées'],
            ['sortie', 'Sorties'],
          ] as const
        ).map(([id, label]) => (
          <button key={id} type="button" className={`chip ${filtre === id ? 'actif' : ''}`} onClick={() => setFiltre(id)}>
            {label}
          </button>
        ))}
      </div>
      {mouvements.length === 0 && <p>Aucun mouvement dans cette liste.</p>}
      <ul className="liste-simple">
        {mouvements.map((m) => (
          <li key={m.id}>
            <div className="ligne">
              <strong>{m.nom}</strong>
              <span
                className={`pastille ${m.type === 'entree' ? 'pastille-ok' : m.type === 'sortie' ? 'pastille-ambre' : 'pastille-gris'}`}
              >
                {m.type === 'entree' ? 'Entrée' : m.type === 'sortie' ? 'Sortie' : 'Comptage'}
              </span>
            </div>
            <div className="ligne">
              <span className="etiquette">
                {m.type === 'compte' ? `Nouveau stock : ${m.quantite}` : `${m.type === 'entree' ? '+' : '−'}${m.quantite}`} · Motif : {m.motif} · {m.auteur}
              </span>
              <span className="etiquette">{m.date}</span>
            </div>
          </li>
        ))}
      </ul>
      {magasin.etat.ecartsReception.length > 0 && (
        <>
          <h2>Écarts de réception signalés</h2>
          <ul className="liste-simple">
            {magasin.etat.ecartsReception.map((e) => (
              <li key={e.id}>
                <div className="ligne">
                  <strong>{e.commandeId} — {e.produit}</strong>
                  <span className="pastille pastille-rouge">Écart</span>
                </div>
                <p className="etiquette">
                  Attendu : {e.attendu} · Reçu conforme : {e.recuConforme} · Abîmé : {e.abime} · Manquant : {e.manquant} · {e.date}
                </p>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

/* --- Réception détaillée par produit (B26) ---------------------------------- */
export function Reception({
  magasin,
  commandeId,
  nav,
}: {
  magasin: Magasin;
  commandeId: string;
  nav: NavigationBoutiquier;
}) {
  const commande = magasin.etat.commandes.find((c) => c.id === commandeId);
  const [conformes, setConformes] = useState<Record<string, string>>({});
  const [abimes, setAbimes] = useState<Record<string, string>>({});
  const [erreur, setErreur] = useState('');
  const [fait, setFait] = useState(false);

  if (!commande) {
    return (
      <div className="page">
        <p>Commande introuvable.</p>
        <button type="button" className="btn btn-primaire" onClick={() => nav.allerOnglet('commandes')}>
          Voir mes commandes
        </button>
      </div>
    );
  }

  if (commande.statut !== 'livree' && !fait) {
    return (
      <div className="page">
        <Synchro magasin={magasin} />
        <BoutonRetour nav={nav} onglet="commandes" />
        <h1>Réception {commande.id}</h1>
        <p>
          Cette commande est « {statutLabel(commande.statut)} » — elle n’est pas à réceptionner pour le moment.
        </p>
        <button type="button" className="btn btn-primaire" onClick={() => nav.allerOnglet('commandes')}>
          Voir mes commandes
        </button>
      </div>
    );
  }

  function conformeDe(produitId: string, attendu: number): number {
    const v = parseInt(conformes[produitId] ?? '', 10);
    return Number.isNaN(v) ? attendu : v;
  }
  function abimeDe(produitId: string): number {
    const v = parseInt(abimes[produitId] ?? '', 10);
    return Number.isNaN(v) ? 0 : v;
  }

  const confirmerReception = () => {
    const lignes = commande.lignes.map((l) => ({
      produitId: l.produitId,
      conforme: conformeDe(l.produitId, l.quantite),
      abime: abimeDe(l.produitId),
    }));
    const erreurReception = magasin.appliquerReception(commande.id, lignes);
    if (erreurReception) {
      setErreur(erreurReception);
      return;
    }
    setErreur('');
    setFait(true);
  };

  if (fait) {
    const ecarts = magasin.etat.ecartsReception.filter((e) => e.commandeId === commande.id);
    return (
      <div className="page">
        <Synchro magasin={magasin} />
        <h1>Réception confirmée</h1>
        <div className="bandeau-info">
          Réception {commande.id} confirmée — seul le stock conforme est entré en stock.
        </div>
        {ecarts.length === 0 ? (
          <p>Tout est conforme : aucun écart signalé.</p>
        ) : (
          <div className="carte">
            <h3 style={{ marginTop: 0 }}>Écarts signalés et journalisés</h3>
            <ul className="liste-simple">
              {ecarts.map((e) => (
                <li key={e.id}>
                  <strong>{e.produit}</strong>
                  <p className="etiquette">
                    Attendu : {e.attendu} · Reçu conforme : {e.recuConforme} · Abîmé : {e.abime} · Manquant : {e.manquant}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        )}
        <button type="button" className="btn btn-primaire" onClick={() => nav.aller({ vue: 'stock' })}>
          Voir mon stock mis à jour
        </button>
        <button type="button" className="btn btn-secondaire espacement-haut" onClick={() => nav.allerOnglet('commandes')}>
          Voir mes commandes
        </button>
      </div>
    );
  }

  return (
    <div className="page">
      <Synchro magasin={magasin} />
      <BoutonRetour nav={nav} onglet="commandes" />
      <h1>Réception {commande.id}</h1>
      <p className="etiquette">
        Vérifiez chaque carton. Manquant = attendu − reçu conforme − abîmé. Seules les quantités conformes
        reçues entrent dans le stock.
      </p>
      <div className="carte">
        <div className="ligne"><span>Paiement</span><PastillePaiement paiement={commande.paiement} /></div>
        <p className="etiquette">Livrée le {commande.creeLe} · Livreur : {commande.livreur}</p>
      </div>

      {commande.lignes.map((l) => {
        const conforme = conformeDe(l.produitId, l.quantite);
        const abime = abimeDe(l.produitId);
        const manquant = l.quantite - conforme - abime;
        return (
          <div className="carte" key={l.produitId}>
            <h3 style={{ marginTop: 0 }}>{l.nom}</h3>
            <p className="etiquette">Attendu : {l.quantite}</p>
            <div style={{ display: 'flex', gap: 12 }}>
              <div style={{ flex: 1 }}>
                <label htmlFor={`conforme-${l.produitId}`}>Reçu conforme</label>
                <input
                  id={`conforme-${l.produitId}`}
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={l.quantite}
                  value={conformes[l.produitId] ?? String(l.quantite)}
                  onChange={(e) => setConformes((a) => ({ ...a, [l.produitId]: e.target.value }))}
                />
              </div>
              <div style={{ flex: 1 }}>
                <label htmlFor={`abime-${l.produitId}`}>Abîmé</label>
                <input
                  id={`abime-${l.produitId}`}
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={l.quantite}
                  value={abimes[l.produitId] ?? '0'}
                  onChange={(e) => setAbimes((a) => ({ ...a, [l.produitId]: e.target.value }))}
                />
              </div>
            </div>
            <p>
              Manquant : <strong style={{ color: manquant > 0 ? '#b91c1c' : '#14532d' }}>{manquant}</strong>
              {abime > 0 && <span> · Abîmé : <strong style={{ color: '#b91c1c' }}>{abime}</strong></span>}
            </p>
          </div>
        );
      })}

      {erreur && (
        <div className="bandeau-exemple" role="alert">{erreur}</div>
      )}
      <button type="button" className="btn btn-primaire" onClick={confirmerReception}>
        Confirmer la réception détaillée
      </button>
      <p className="etiquette espacement-haut">
        Tout est conforme ? Laissez les quantités telles quelles et confirmez : le stock sera mis à jour
        automatiquement. L’action passe par la file hors ligne si vous n’avez pas internet.
      </p>
    </div>
  );
}

/* --- Notifications (B16) ------------------------------------------------------ */
export function NotificationsBoutiquier({ magasin, nav }: { magasin: Magasin; nav: NavigationBoutiquier }) {
  return (
    <div className="page">
      <Synchro magasin={magasin} />
      <BoutonRetour nav={nav} onglet="accueil" />
      <h1>Notifications</h1>
      <p className="etiquette">Prix publiés, livraisons, alertes de stock. Données EXEMPLE.</p>
      {magasin.etat.notifications.length > 0 && (
        <button type="button" className="btn btn-secondaire" onClick={magasin.marquerNotificationsLues}>
          Tout marquer comme lu
        </button>
      )}
      <div className="espacement-haut">
        {magasin.etat.notifications.length === 0 && <p>Aucune notification pour le moment.</p>}
        {magasin.etat.notifications.map((n) => (
          <div className="carte" key={n.id}>
            <div className="ligne">
              <span className="pastille pastille-gris">{LABELS_NOTIFICATION[n.type] ?? n.type}</span>
              {!n.lue && <span className="pastille pastille-rouge">Non lue</span>}
            </div>
            <h3 style={{ marginTop: 8 }}>{n.titre}</h3>
            <p>{n.texte}</p>
            <p className="etiquette">{n.date}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

/* --- Fiche client (B14) ------------------------------------------------------- */
export function FicheClient({
  magasin,
  creditId,
  nav,
}: {
  magasin: Magasin;
  creditId: string;
  nav: NavigationBoutiquier;
}) {
  const credit = magasin.etat.credits.find((c) => c.id === creditId);
  const [remboursement, setRemboursement] = useState('');
  const [demandeSolde, setDemandeSolde] = useState(false);
  const [message, setMessage] = useState('');

  const totalDettes = magasin.etat.credits.reduce((s, c) => s + c.montant, 0);
  const journal = magasin.etat.journalCredit.filter((j) => j.creditId === creditId);

  if (!credit) {
    return (
      <div className="page">
        <Synchro magasin={magasin} />
        <BoutonRetour nav={nav} onglet="cahier" />
        <h1>Fiche client</h1>
        <p>Cette dette n’existe plus — elle a déjà été soldée.</p>
        <button type="button" className="btn btn-primaire" onClick={() => nav.allerOnglet('cahier')}>
          Retour au cahier
        </button>
      </div>
    );
  }

  const appliquerRemboursement = (montant: number, estSolde: boolean) => {
    const reste = credit.montant - montant;
    const date = new Date().toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' });
    const journalMaj = [
      {
        id: 'J' + Date.now().toString(36),
        creditId: credit.id,
        client: credit.client,
        type: (estSolde ? 'solde' : 'remboursement') as 'solde' | 'remboursement',
        montant,
        date,
      },
      ...magasin.etat.journalCredit,
    ];
    const credits =
      reste === 0
        ? magasin.etat.credits.filter((c) => c.id !== credit.id)
        : magasin.etat.credits.map((c) => (c.id === credit.id ? { ...c, montant: reste } : c));
    magasin.mettreAJour({ credits, journalCredit: journalMaj });
    magasin.enregistrerAction(
      'credit',
      estSolde
        ? `Dette de ${credit.client} soldée (${fcfa(montant)})`
        : `Remboursement de ${credit.client} : ${fcfa(montant)} — reste ${fcfa(reste)}`,
    );
    setRemboursement('');
    setDemandeSolde(false);
    setMessage(
      reste === 0
        ? `Dette de ${credit.client} soldée.`
        : `Remboursement enregistré. ${credit.client} doit encore ${fcfa(reste)}.`,
    );
  };

  const rembourserPartiel = () => {
    const m = parseInt(remboursement, 10);
    if (Number.isNaN(m) || m <= 0) {
      setMessage('Écrivez un montant de remboursement supérieur à 0 FCFA.');
      return;
    }
    if (m > credit.montant) {
      setMessage(`Refus : le remboursement (${fcfa(m)}) est plus grand que la dette (${fcfa(credit.montant)}).`);
      return;
    }
    appliquerRemboursement(m, m === credit.montant);
  };

  const messageRelance = (): string => {
    return `Bonjour ${credit.client}, c'est votre boutique de quartier. Vous nous devez ${fcfa(credit.montant)} depuis le ${credit.date}. Merci de passer quand vous pouvez. — Koroboro Boutiki (EXEMPLE)`;
  };

  const lienWhatsApp = `https://wa.me/?text=${encodeURIComponent(messageRelance())}`;

  return (
    <div className="page">
      <Synchro magasin={magasin} />
      <BoutonRetour nav={nav} onglet="cahier" />
      <h1>{credit.client}</h1>
      <p className="etiquette">Fiche client — 100 % privée, jamais partagée (loi APDP).</p>

      <div className="carte carte-verte">
        <h3 style={{ marginTop: 0 }}>Ce que ce client doit</h3>
        <p className="total" style={{ color: '#fff' }}>{fcfa(credit.montant)}</p>
        <small>Depuis le {credit.date} · Téléphone : {credit.telephone}</small>
      </div>

      <div className="carte">
        <h3 style={{ marginTop: 0 }}>Remboursement partiel</h3>
        <label htmlFor="remboursement">Montant remboursé en FCFA</label>
        <input
          id="remboursement"
          type="number"
          inputMode="numeric"
          value={remboursement}
          onChange={(e) => setRemboursement(e.target.value)}
          placeholder="Ex. 2500"
        />
        <button type="button" className="btn btn-primaire" onClick={rembourserPartiel}>
          Enregistrer le remboursement
        </button>
      </div>

      <div className="carte">
        <h3 style={{ marginTop: 0 }}>Tout remboursé</h3>
        {!demandeSolde ? (
          <button type="button" className="btn btn-secondaire" onClick={() => setDemandeSolde(true)}>
            Soldé
          </button>
        ) : (
          <>
            <p>
              <strong>Confirmer que {credit.client} a tout remboursé ({fcfa(credit.montant)}) ?</strong>
              <br />
              La dette sera retirée du cahier et notée dans le journal.
            </p>
            <button type="button" className="btn btn-primaire" onClick={() => appliquerRemboursement(credit.montant, true)}>
              Confirmer le solde
            </button>
            <button type="button" className="btn btn-secondaire espacement-haut" onClick={() => setDemandeSolde(false)}>
              Annuler
            </button>
          </>
        )}
      </div>

      <div className="carte">
        <h3 style={{ marginTop: 0 }}>Relance WhatsApp</h3>
        <p className="etiquette">
          Message déjà écrit, à envoyer vous-même depuis votre propre compte WhatsApp. Aucun envoi automatique.
        </p>
        <p style={{ fontSize: 14 }}>{messageRelance()}</p>
        <a
          className="btn btn-secondaire"
          href={lienWhatsApp}
          target="_blank"
          rel="noreferrer"
          style={{ textDecoration: 'none' }}
        >
          Relancer sur WhatsApp
        </a>
        <button
          type="button"
          className="btn btn-secondaire btn-petit espacement-haut"
          onClick={() => {
            navigator.clipboard?.writeText(messageRelance()).catch(() => undefined);
            setMessage('Message de relance copié. Collez-le dans WhatsApp, depuis votre propre compte.');
          }}
        >
          Copier le message
        </button>
      </div>

      <h2>Journal de ce client</h2>
      {journal.length === 0 ? (
        <p className="etiquette">Aucun mouvement enregistré.</p>
      ) : (
        <ul className="liste-simple">
          {journal.map((j) => (
            <li key={j.id}>
              <div className="ligne">
                <span>
                  {j.type === 'ajout' ? 'Crédit ajouté' : j.type === 'remboursement' ? 'Remboursement partiel' : 'Dette soldée'}
                </span>
                <strong>{fcfa(j.montant)}</strong>
              </div>
              <div className="etiquette">{j.date}</div>
            </li>
          ))}
        </ul>
      )}
      <p className="etiquette">
        Plafond du carnet : {fcfa(PLAFOND_CREDIT_FCFA)} (EXEMPLE) · Total des dettes : {fcfa(totalDettes)}.
      </p>
      {message && <div className="bandeau-info">{message}</div>}
      <BandeauExemple />
    </div>
  );
}
