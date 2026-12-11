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
  LISTE_PRIX,
  PLAFOND_CREDIT_FCFA,
  REGLES,
  joursDeStock,
  libellePaiement,
  pastilleStock,
  phraseConsommation,
  quantiteSuggeree,
} from '../data/seed';
import type { MotifMouvement, MoyenPaiement, Produit, TypeMouvement } from '../data/seed';
import { estNouveauProduit } from '../data/admin';
import { fcfa, formaterDate } from '../lib/format';
import type { useMagasin } from '../lib/store';
import { BandeauExemple, BarreSynchro, Compteur, JaugeStock, PastilleStock } from '../components/ui';
import type { NavigationBoutiquier } from './Boutiquier';
import { PastillePaiement, statutLabel } from './Boutiquier';
import { ChoixPaiement, type MoyenPaiementMobile } from './Paiement';
import { Icone } from '../components/icones';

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
      <span className="icone-texte"><Icone nom="fleche-gauche" taille={18} /> Retour</span>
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
        <div style={{ textAlign: 'center' }} aria-hidden="true"><span className="succes-coche"><Icone nom="coche" taille={40} /></span></div>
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
        {/* v0.9.0 : remise des promotions, visible et traçable. */}
        {commande.remise !== undefined && commande.remise > 0 && (
          <p style={{ fontSize: 16 }}>
            Sous-total {fcfa(commande.sousTotal ?? commande.total + commande.remise)} · Remise
            promotion −{fcfa(commande.remise)} · Total à payer {fcfa(commande.total)}
          </p>
        )}
        <p>
          Livraison : {REGLES.jourLivraison} · Paiement : {libellePaiement(commande.paiement)}
        </p>
        <p style={{ fontWeight: 700 }}>
          Prochaine étape : l’équipe Koroboro reçoit votre commande et la prend en compte. Vous suivez
          l’avancement sur l’accueil, à l’étape 3.
        </p>
        <p className="etiquette" style={{ color: '#bbf7d0' }}>
          {commande.lignes.map((l) => `${l.quantite} × ${l.nom}${l.prixAvantPromotion !== undefined ? ` (promo : ${fcfa(l.prixAvantPromotion)} → ${fcfa(l.prix)})` : ''}`).join(', ')}
        </p>
        <p className="etiquette" style={{ color: '#bbf7d0' }}>
          Prix figés de la liste du {commande.creeLe} (EXEMPLE — liste valable du {LISTE_PRIX.valideDu} au {LISTE_PRIX.valideAu}).
        </p>
        {/* Paiement (phase finale) : ChoixPaiement branché sur la confirmation.
            Le moyen choisi au panier est pré-sélectionné ; confirmer relit
            l'état réel du paiement côté serveur (un mobile money déjà initié
            à la création de la commande s'affiche « déjà payé », simulation
            étiquetée). Tant que la commande n'est pas envoyée au serveur
            (hors ligne), le paiement ne peut pas être confirmé en ligne.
            Bandeau SIMULATION (design v2) dans la carte paiement pour le
            mobile money — les espèces, payées à la livraison, ne sont pas
            une simulation. */}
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
          {commande.paiement !== 'especes' && (
            <div className="bandeau-simulation" style={{ marginTop: 16 }}>
              SIMULATION — pas un vrai paiement. Aucun argent ne bouge tant que l’intégration
              Orange Money / Moov Money / Wave / carte bancaire n’est pas branchée.
            </div>
          )}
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
              integre
              onVoirCommande={() => nav.allerOnglet('commandes')}
              moyenInitial={
                ({ especes: 'ESPECES', orange_money: 'ORANGE_MONEY', moov_money: 'MOOV_MONEY', wave: 'WAVE', carte_bancaire: 'CARTE_BANCAIRE' } as Record<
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
            className="btn btn-ambre"
            onClick={() => nav.allerOnglet('commandes')}
          >
            Voir mes commandes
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

export function MonStock({
  magasin,
  nav,
  // 0.9.4 : l'inventaire peut ouvrir directement l'onglet « Mouvements »
  // (« Voir l'historique des mouvements ») — paramètre transmis par App.tsx.
  ongletInitial,
}: {
  magasin: Magasin;
  nav: NavigationBoutiquier;
  ongletInitial?: 'stock' | 'mouvements';
}) {
  const [filtre, setFiltre] = useState<FiltreStock>('tout');
  const [onglet, setOnglet] = useState<'stock' | 'mouvements'>(ongletInitial ?? 'stock');
  const [produitSelectionne, setProduitSelectionne] = useState<string | null>(null);
  const [modeDetail, setModeDetail] = useState<TypeMouvement>('compte');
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
            <div key={p.id}>
            <div className="carte">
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
              <JaugeStock jours={joursDeStock(p, stock)} stock={stock} nouveau={estNouveauProduit(p, stock)} />
              <p className="etiquette">
                {Number.isFinite(joursDeStock(p, stock))
                  ? `${Math.floor(joursDeStock(p, stock))} jour(s) de stock restant(s)`
                  : 'Pas de vente enregistrée'}
                {suggeree > 0 ? ` · À commander : ${suggeree}` : ''}
              </p>
              {p.peremption && <p className="etiquette">Péremption du lot : {p.peremption} (EXEMPLE)</p>}
              {/* 3 actions en pile (design v2, détail produit) : vendre, ajouter
                  au panier, compter. Même logique métier que partout ailleurs. */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
                <button type="button" className="btn btn-ambre" onClick={() => nav.aller({ vue: 'inventaire', produitId: p.id })}>
                  <Icone nom="plus" taille={20} /> Vendre ce produit
                </button>
                <button
                  type="button"
                  className="btn btn-primaire"
                  disabled={suggeree <= 0}
                  onClick={() => {
                    const copie = { ...magasin.etat.panier };
                    copie[p.id] = Math.max(copie[p.id] ?? 0, suggeree);
                    magasin.mettreAJour({ panier: copie });
                    setMessage(`${suggeree} ${p.nom} ajouté(s) au panier — vérifiez les quantités au catalogue avant d’envoyer.`);
                  }}
                >
                  {suggeree > 0 ? `Ajouter au panier (${suggeree})` : 'Stock suffisant'}
                </button>
                <button
                  type="button"
                  className="btn btn-secondaire"
                  onClick={() => {
                    setModeDetail('compte');
                    setProduitSelectionne(p.id);
                  }}
                >
                  Compter ce produit
                </button>
              </div>
            </div>
            {/* 0.9.4 : le panneau « Compter ce produit » s'ouvre juste sous
                la carte touchée — plus en bas de liste, invisible sans
                défiler (même correctif D36 que l'inventaire). */}
            {selection?.produit.id === p.id && (
              <DetailProduit
                magasin={magasin}
                produit={selection.produit}
                stock={selection.stock}
                modeInitial={modeDetail}
                onFermer={() => setProduitSelectionne(null)}
              />
            )}
            </div>
          ))}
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
  modeInitial = 'compte',
  onFermer,
}: {
  magasin: Magasin;
  produit: Produit;
  stock: number;
  modeInitial?: TypeMouvement;
  onFermer: () => void;
}) {
  const [mode, setMode] = useState<TypeMouvement>(modeInitial);
  // Quantité saisie au compteur (design v2) : par défaut le stock actuel
  // en mode « Compter », 1 pour une entrée ou une sortie.
  const [quantite, setQuantite] = useState(modeInitial === 'compte' ? stock : 1);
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
    setQuantite(nouveauMode === 'compte' ? stock : 1);
    setConfirmation('');
    setErreur('');
  }

  function phraseConfirmation(): string {
    const q = quantite;
    if (mode === 'compte') return `Vous passez de ${stock} à ${q} ${produit.formatLivraison.toLowerCase()}(s). Confirmer ?`;
    if (mode === 'entree') return `Vous ajoutez ${q} ${produit.formatLivraison.toLowerCase()}(s) (${motif}). Nouveau stock : ${stock + q}. Confirmer ?`;
    return `Vous sortez ${q} ${produit.formatLivraison.toLowerCase()}(s) (${motif}). Nouveau stock : ${stock - q}. Confirmer ?`;
  }

  function demanderConfirmation() {
    const q = quantite;
    if (!Number.isInteger(q) || q < 0) {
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
    const erreurMouvement = magasin.enregistrerMouvement(produit.id, mode, quantite, motif);
    if (erreurMouvement) {
      setErreur(erreurMouvement);
      setConfirmation('');
      return;
    }
    setConfirmation('');
    setQuantite(mode === 'compte' ? stock : 1);
    onFermer();
  }

  return (
    <div
      className={`carte espacement-haut${pastilleStock(produit, stock).niveau === 'ambre' ? ' carte-ambre' : ''}`}
      style={
        pastilleStock(produit, stock).niveau === 'rouge'
          ? { background: '#fef2f2', border: '1px solid #fecaca' }
          : undefined
      }
    >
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
      <label id="label-quantite-stock">
        {mode === 'compte' ? 'Quantité comptée dans la boutique' : mode === 'entree' ? 'Quantité entrée' : 'Quantité sortie'}
      </label>
      <div aria-labelledby="label-quantite-stock" style={{ marginBottom: 12 }}>
        <Compteur
          valeur={quantite}
          min={0}
          max={99}
          onChanger={(v) => {
            setQuantite(v);
            setConfirmation('');
          }}
          libelle={`Quantité — ${produit.nom}`}
        />
      </div>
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
        <div className="bandeau-erreur" role="alert">{erreur}</div>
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
                  Attendu : {e.attendu} · Reçu conforme : {e.recuConforme} · Endommagé : {e.abime} · Manquant : {e.manquant} · {e.date}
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
  // Compteurs géants (design v2) : valeurs numériques, pas de champs à taper.
  // Par défaut tout est conforme (conforme = attendu, endommagé = 0).
  const [conformes, setConformes] = useState<Record<string, number>>({});
  const [abimes, setAbimes] = useState<Record<string, number>>({});
  // 0.9.7 §3.2 : lignes EXPLICITEMENT confirmées (« Reçu / Manquant /
  // Endommagé ») — un simple toucher de compteur ne compte plus.
  const [confirmees, setConfirmees] = useState<Record<string, 'recu' | 'manquant' | 'endommage'>>({});
  const [choixOuvert, setChoixOuvert] = useState<string | null>(null);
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
    return conformes[produitId] ?? attendu;
  }
  function abimeDe(produitId: string): number {
    return abimes[produitId] ?? 0;
  }
  function reglerConforme(produitId: string, attendu: number, valeur: number) {
    const abime = abimeDe(produitId);
    setConformes((a) => ({ ...a, [produitId]: Math.max(0, Math.min(attendu - abime, valeur)) }));
    // Changer une quantité après confirmation rouvre la ligne : la
    // confirmation portait sur les quantités précédentes.
    setConfirmees((c) => {
      const copie = { ...c };
      delete copie[produitId];
      return copie;
    });
  }
  function reglerAbime(produitId: string, attendu: number, valeur: number) {
    const conforme = conformeDe(produitId, attendu);
    setAbimes((a) => ({ ...a, [produitId]: Math.max(0, Math.min(attendu - conforme, valeur)) }));
    setConfirmees((c) => {
      const copie = { ...c };
      delete copie[produitId];
      return copie;
    });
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
                    Attendu : {e.attendu} · Reçu conforme : {e.recuConforme} · Endommagé : {e.abime} · Manquant : {e.manquant}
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

  // 0.9.7 §3.2 : progression honnête — lignes confirmées explicitement.
  const nbVerifies = commande.lignes.filter((l) => confirmees[l.produitId]).length;
  const pctVerifies = commande.lignes.length === 0 ? 0 : Math.round((nbVerifies / commande.lignes.length) * 100);
  const toutConfirme = commande.lignes.length > 0 && nbVerifies === commande.lignes.length;
  const toutConforme = commande.lignes.every((l) => {
    const manquant = l.quantite - conformeDe(l.produitId, l.quantite) - abimeDe(l.produitId);
    return manquant === 0 && abimeDe(l.produitId) === 0;
  });

  return (
    <div className="page">
      <Synchro magasin={magasin} />
      <BoutonRetour nav={nav} onglet="commandes" />
      <h1>Réception {commande.id}</h1>
      <p className="etiquette">
        Vérifiez chaque carton. Manquant = attendu − reçu conforme − endommagé. Seules les quantités conformes
        reçues entrent dans le stock.
      </p>
      <div className="carte">
        <div className="progression">
          <div className="ligne">
            <span>Progression : {nbVerifies} lignes confirmées sur {commande.lignes.length}</span>
            <strong>{nbVerifies} / {commande.lignes.length}</strong>
          </div>
          <div className="barre-progression">
            <div style={{ width: `${pctVerifies}%` }} />
          </div>
        </div>
        <div className="ligne"><span>Paiement</span><PastillePaiement paiement={commande.paiement} /></div>
        <p className="etiquette">Livrée le {commande.creeLe} · Livreur : {commande.livreur || 'Non assigné'}</p>
      </div>
      {toutConforme && (
        <div className="bandeau-info" style={{ fontWeight: 700 }}>
          <span className="icone-texte"><Icone nom="coche" taille={16} /> Tout est conforme</span> — laissez les quantités telles quelles et confirmez.
        </div>
      )}

      {commande.lignes.map((l) => {
        const conforme = conformeDe(l.produitId, l.quantite);
        const abime = abimeDe(l.produitId);
        const manquant = l.quantite - conforme - abime;
        const produit = magasin.produits.find((p) => p.id === l.produitId);
        const ligneConforme = manquant === 0 && abime === 0;
        return (
          <div className="carte" key={l.produitId}>
            <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
              {produit && <img src={produit.image} alt={produit.nom} loading="lazy" style={{ width: 56, height: 56, objectFit: 'cover', borderRadius: 12 }} />}
              <div>
                <div style={{ fontWeight: 800 }}>{l.nom}</div>
                <div className="etiquette" style={{ margin: 0 }}>Attendu : {l.quantite}</div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 12, marginTop: 12 }}>
              <div style={{ flex: 1 }}>
                <label id={`label-conforme-${l.produitId}`}>Reçu conforme</label>
                <div aria-labelledby={`label-conforme-${l.produitId}`} style={{ marginTop: 6 }}>
                  <Compteur
                    valeur={conforme}
                    min={0}
                    max={l.quantite - abime}
                    onChanger={(v) => reglerConforme(l.produitId, l.quantite, v)}
                    libelle={`Reçu conforme — ${l.nom}`}
                  />
                </div>
              </div>
              <div style={{ flex: 1 }}>
                <label id={`label-abime-${l.produitId}`}>Endommagé</label>
                <div aria-labelledby={`label-abime-${l.produitId}`} style={{ marginTop: 6 }}>
                  <Compteur
                    valeur={abime}
                    min={0}
                    max={l.quantite - conforme}
                    onChanger={(v) => reglerAbime(l.produitId, l.quantite, v)}
                    libelle={`Endommagé — ${l.nom}`}
                  />
                </div>
              </div>
            </div>
            <p style={{ marginTop: 10 }}>
              Manquant : <strong style={{ color: manquant > 0 ? '#b91c1c' : '#14532d' }}>{manquant}</strong>
              {abime > 0 && <span> · Endommagé : <strong style={{ color: '#b91c1c' }}>{abime}</strong></span>}
              {ligneConforme && <span style={{ color: '#14532d', fontWeight: 700 }}> · <span className="icone-texte"><Icone nom="coche" taille={16} /> Tout est conforme</span></span>}
            </p>
            {/* 0.9.7 §3.2 : confirmation explicite par ligne. Le choix
                doit correspondre aux quantités saisies : « Reçu » exige
                0 manquant et 0 endommagé, « Manquant » exige un manquant,
                « Endommagé » exige un endommagé. */}
            {confirmees[l.produitId] ? (
              <p style={{ marginTop: 8 }}>
                {confirmees[l.produitId] === 'recu' ? (
                  <span className="pastille pastille-ok"><span className="icone-texte"><Icone nom="coche" taille={16} /> Reçu</span></span>
                ) : confirmees[l.produitId] === 'manquant' ? (
                  <span className="pastille pastille-ambre">{conforme} reçu · {manquant} manquant</span>
                ) : (
                  <span className="pastille pastille-rouge">Endommagé</span>
                )}
              </p>
            ) : (
              <>
                <button
                  type="button"
                  className="btn btn-secondaire btn-petit"
                  style={{ width: 'auto' }}
                  onClick={() => setChoixOuvert(choixOuvert === l.produitId ? null : l.produitId)}
                  aria-expanded={choixOuvert === l.produitId}
                >
                  Confirmer…
                </button>
                {choixOuvert === l.produitId && (
                  <div className="rangee-actions" style={{ marginTop: 8 }} role="group" aria-label={`Confirmer la ligne ${l.nom}`}>
                    <button
                      type="button"
                      className="btn btn-secondaire btn-petit"
                      disabled={manquant > 0 || abime > 0}
                      onClick={() => { setConfirmees((c) => ({ ...c, [l.produitId]: 'recu' })); setChoixOuvert(null); }}
                    >
                      Reçu
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondaire btn-petit"
                      disabled={manquant === 0}
                      onClick={() => { setConfirmees((c) => ({ ...c, [l.produitId]: 'manquant' })); setChoixOuvert(null); }}
                    >
                      Manquant
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondaire btn-petit"
                      disabled={abime === 0}
                      onClick={() => { setConfirmees((c) => ({ ...c, [l.produitId]: 'endommage' })); setChoixOuvert(null); }}
                    >
                      Endommagé
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        );
      })}

      {erreur && (
        <div className="bandeau-erreur" role="alert">{erreur}</div>
      )}
      <div className="barre-action-ajout">
        {!toutConfirme && (
          <p className="texte-erreur" style={{ color: '#92400e', fontWeight: 700 }}>
            Confirmez chaque ligne avant de valider la réception ({nbVerifies} / {commande.lignes.length} confirmée(s)).
          </p>
        )}
        <button type="button" className="btn btn-primaire" style={{ width: '100%' }} disabled={!toutConfirme} onClick={confirmerReception}>
          Confirmer la réception
        </button>
      </div>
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
        <div style={{ textAlign: 'right' }}>
          <button type="button" className="btn-lien" onClick={magasin.marquerNotificationsLues}>
            Tout marquer comme lu
          </button>
        </div>
      )}
      <div className="espacement-haut">
        {magasin.etat.notifications.length === 0 && (
          <div className="etat-vide">
            <div className="ev-icone" aria-hidden="true">
              <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
                <path d="M13.7 21a2 2 0 0 1-3.4 0" />
              </svg>
            </div>
            <h3>Aucune notification pour le moment.</h3>
            <p className="etiquette">Prix publiés, livraisons et alertes de stock apparaîtront ici.</p>
          </div>
        )}
        {magasin.etat.notifications.map((n) => (
          <div className="carte" key={n.id}>
            <div className="ligne">
              <span className="pastille pastille-gris">{LABELS_NOTIFICATION[n.type] ?? n.type}</span>
              {!n.lue && <span className="pastille pastille-rouge">Non lue</span>}
            </div>
            <h3 style={{ marginTop: 8, marginBottom: 4 }}>{n.titre}</h3>
            <p style={{ margin: 0 }}>{n.texte}</p>
            <p className="etiquette" style={{ marginBottom: 0 }}>{n.date}</p>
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
    // v0.9.0 : le remboursement entre dans le registre des transactions —
    // SANS le nom du client (confidentialité APDP : le registre ne porte
    // que la boutique et le montant ; le nom reste dans le journal du
    // cahier, sur ce téléphone uniquement).
    const referenceRmb = 'TRX-RMB-' + Date.now().toString(36).toUpperCase();
    magasin.ajouterTransaction({
      id: referenceRmb,
      reference: referenceRmb,
      type: 'remboursement_credit',
      boutiqueId: magasin.etat.boutiqueId,
      boutiqueNom: magasin.boutiques.find((b) => b.id === magasin.etat.boutiqueId)?.nom ?? 'Ma boutique',
      moyen: 'especes',
      montant,
      statut: 'PAYE',
      simulation: false,
      date: formaterDate(new Date()),
      journal: [
        {
          date: formaterDate(new Date()),
          evenement: `Remboursement de crédit client : ${fcfa(montant)}${estSolde ? ' — dette soldée.' : '.'}`,
        },
      ],
    });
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
          Lisez-le avant d’envoyer :
        </p>
        <p
          style={{
            background: '#fbf8f1',
            border: '1px solid #e7e2d6',
            borderRadius: 14,
            padding: '12px 14px',
            fontSize: 15,
            lineHeight: 1.5,
            margin: '0 0 12px',
          }}
        >
          « {messageRelance()} »
        </p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <a
            className="btn btn-primaire"
            href={lienWhatsApp}
            target="_blank"
            rel="noreferrer"
            style={{ textDecoration: 'none' }}
          >
            Relancer sur WhatsApp
          </a>
          <button
            type="button"
            className="btn btn-secondaire"
            onClick={() => {
              navigator.clipboard?.writeText(messageRelance()).catch(() => undefined);
              setMessage('Message de relance copié. Collez-le dans WhatsApp, depuis votre propre compte.');
            }}
          >
            Copier le message
          </button>
        </div>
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
