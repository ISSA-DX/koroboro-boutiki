import type { Produit } from '../data/seed';
import { LISTE_PRIX, pastilleStock } from '../data/seed';
import { fcfa } from '../lib/format';

/** Bandeau « EXEMPLE » affiché partout où un prix apparaît (règle CDC n° 6). */
export function BandeauExemple() {
  return (
    <div className="bandeau-exemple">
      EXEMPLE — prix fictifs, liste valable du {LISTE_PRIX.valideDu} au {LISTE_PRIX.valideAu}.
      Aucun prix réel. À confirmer par Issa.
    </div>
  );
}

/** Barre de synchronisation : état réseau + date de dernière synchro + file. */
export function BarreSynchro(props: {
  enLigne: boolean;
  derniereSynchro: string | null;
  enAttente: number;
  onSynchroniser: () => void;
}) {
  const { enLigne, derniereSynchro, enAttente, onSynchroniser } = props;
  return (
    <div className={`barre-synchro ${enLigne ? 'en-ligne' : 'hors-ligne'}`}>
      <span>
        {enLigne ? '● En ligne' : '● Hors ligne'}
        {derniereSynchro ? ` · Dernière synchro : ${derniereSynchro}` : ' · Jamais synchronisé'}
        {enAttente > 0 ? ` · ${enAttente} action(s) en attente d’envoi` : ''}
      </span>
      {enLigne && <button type="button" onClick={onSynchroniser}>Synchroniser</button>}
    </div>
  );
}

/** Pastille de stock : mot écrit + couleur, jamais la couleur seule (spec v2).
 *  `stock` = quantité vivante du magasin ; sans elle, la graine du produit est utilisée. */
export function PastilleStock({ produit, stock }: { produit: Produit; stock?: number }) {
  const p = pastilleStock(produit, stock);
  const classe = p.niveau === 'ok' ? 'pastille-ok' : p.niveau === 'ambre' ? 'pastille-ambre' : 'pastille-rouge';
  return <span className={`pastille ${classe}`}>{p.label}</span>;
}

/** Carte produit du catalogue : photo, nom, formats, prix daté, pastille. */
export function CarteProduit(props: { produit: Produit; afficherPrixAchat?: boolean }) {
  const { produit, afficherPrixAchat } = props;
  return (
    <div className={`carte produit ${produit.enStock ? '' : 'produit-rupture'}`}>
      <img src={produit.image} alt={produit.nom} loading="lazy" />
      <div style={{ flex: 1 }}>
        <div className="produit-nom">{produit.nom}</div>
        <div className="etiquette">
          {produit.categorie} · {produit.formatLivraison}
        </div>
        <div className="etiquette">Vous vendez : {produit.formatVente}</div>
        <div className="produit-prix">{fcfa(produit.prixVente)}</div>
        {afficherPrixAchat && (
          <div className="etiquette">Prix d’achat (admin seul) : {fcfa(produit.prixAchat)}</div>
        )}
        <div style={{ marginTop: 6 }}>
          <PastilleStock produit={produit} />
          {!produit.enStock && (
            <span className="pastille pastille-gris" style={{ marginLeft: 6 }}>
              Non commandable
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

/** File d'actions hors ligne (phase 2 — écrans livreur et animateur).
 *  Chaque action de terrain (livraison, encaissement, signalement,
 *  diagnostic, visite) passe par cette file : statut visible, envoi
 *  automatique au retour du réseau, sans doublon. */
export function FileActions(props: {
  file: { id: string; type: string; resume: string; statut: 'en_attente' | 'envoye' | 'erreur'; creeLe: string }[];
  enLigne: boolean;
  derniereSynchro: string | null;
  onSynchroniser: () => void;
}) {
  const { file, enLigne, derniereSynchro, onSynchroniser } = props;
  const enAttente = file.filter((a) => a.statut === 'en_attente').length;
  return (
    <div>
      <div className="carte carte-verte">
        <div className="ligne"><span>Actions en attente d’envoi</span><strong>{enAttente}</strong></div>
        <div className="ligne"><span>Actions envoyées</span><strong>{file.filter((a) => a.statut === 'envoye').length}</strong></div>
        <div className="ligne">
          <span>Dernière synchronisation</span>
          <strong>{derniereSynchro ?? 'Jamais'}</strong>
        </div>
      </div>
      {enLigne && enAttente > 0 && (
        <button type="button" className="btn btn-primaire" onClick={onSynchroniser}>
          Synchroniser maintenant ({enAttente} action(s))
        </button>
      )}
      {!enLigne && (
        <div className="bandeau-info">
          Vous êtes hors ligne. Les actions ci-dessous partiront dans l’ordre
          dès que internet revient — rien n’est perdu.
        </div>
      )}
      {file.length === 0 ? (
        <div className="carte">
          <p>Aucune action enregistrée pour l’instant.</p>
          <p className="etiquette">
            Chaque livraison, encaissement, signalement ou diagnostic fait sur
            le terrain apparaît ici, avec son statut.
          </p>
        </div>
      ) : (
        file.map((a) => (
          <div className="carte" key={a.id}>
            <div className="ligne">
              <strong>{a.type}</strong>
              <span
                className={`pastille ${
                  a.statut === 'envoye' ? 'pastille-ok' : a.statut === 'erreur' ? 'pastille-rouge' : 'pastille-ambre'
                }`}
              >
                {a.statut === 'envoye' ? 'Envoyé' : a.statut === 'erreur' ? 'Erreur — à renvoyer' : 'En attente d’envoi'}
              </span>
            </div>
            <p>{a.resume}</p>
            <p className="etiquette">{a.creeLe}</p>
          </div>
        ))
      )}
    </div>
  );
}
