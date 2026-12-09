import type { Produit } from '../data/seed';
import { LISTE_PRIX, pastilleStock } from '../data/seed';
import { fcfa } from '../lib/format';
import { PointStatut } from './icones';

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
        {enLigne ? <><PointStatut /> En ligne</> : <><PointStatut /> Hors ligne</>}
        {derniereSynchro ? ` · Dernière synchro : ${derniereSynchro}` : ' · Jamais synchronisé'}
        {enAttente > 0 ? ` · ${enAttente} action(s) en attente d’envoi` : ''}
      </span>
      {enLigne && <button type="button" className="btn-synchro" onClick={onSynchroniser}>Synchroniser</button>}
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

/** Bottom sheet v0.7.0 (design v2 « Comptoir ») : voile + feuille + poignée.
 *  Rendue seulement quand `ouvert` est vrai. `titre` s'affiche en haut de
 *  la feuille ; `onConfirmer` est l'action validée (bouton rouge),
 *  `onAnnuler` ferme sans rien faire. Le voile ferme aussi (tap en dehors).
 *  Premier usage : confirmation de déconnexion (App.tsx) — le texte du
 *  bouton de confirmation reste « Oui, se déconnecter ». */
export function Feuille(props: {
  ouvert: boolean;
  titre: string;
  message?: string;
  libelleConfirmer: string;
  onConfirmer: () => void;
  onAnnuler: () => void;
}) {
  const { ouvert, titre, message, libelleConfirmer, onConfirmer, onAnnuler } = props;
  if (!ouvert) return null;
  return (
    <>
      <div className="voile" aria-hidden="true" onClick={onAnnuler} />
      <div className="feuille ouverte" role="dialog" aria-modal="true" aria-label={titre}>
        <div className="feuille-poignee" aria-hidden="true" />
        <h2 style={{ marginTop: 0 }}>{titre}</h2>
        {message ? <p>{message}</p> : null}
        <div className="pile-actions">
          <button type="button" className="btn btn-danger" onClick={onConfirmer}>
            {libelleConfirmer}
          </button>
          <button type="button" className="btn btn-secondaire" onClick={onAnnuler}>
            Annuler
          </button>
        </div>
      </div>
    </>
  );
}

/** Icônes + et − en SVG (v0.9.2, D45) : trait net d'épaisseur constante,
 *  géométriquement centré dans le viewBox — le glyphe texte flottait
 *  (le − remontait, le + paraissait petit). `aria-hidden`, le libellé
 *  accessible reste sur le bouton. */
function IconePlus() {
  return (
    <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" focusable="false">
      <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" fill="none" />
    </svg>
  );
}
function IconeMoins() {
  return (
    <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true" focusable="false">
      <path d="M5 12h14" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" fill="none" />
    </svg>
  );
}

/** Compteur +/− réutilisable (design v2 « Comptoir », §6.1) : deux boutons
 *  carrés 56 dp + valeur 30 px au centre. Utilisé partout où l'on saisit
 *  une quantité — panier, vente, réception, comptage, ajustement, stock.
 *  `libelle` sert aux libellés accessibles (« Diminuer … / Augmenter … »).
 *  La logique (bornes, ce qui se passe à 0) reste celle de l'appelant.
 *  `compact` (v0.9.2, D45) : variante pilule pour la carte produit. */
export function Compteur(props: {
  valeur: number;
  min?: number;
  max?: number;
  onChanger: (valeur: number) => void;
  libelle: string;
  disabled?: boolean;
  compact?: boolean;
}) {
  const { valeur, min = 0, max = 99, onChanger, libelle, disabled, compact } = props;
  return (
    <div className={`compteur${compact ? ' compteur-compact' : ''}`}>
      <button
        type="button"
        className="compteur-btn"
        disabled={disabled || valeur <= min}
        onClick={() => onChanger(Math.max(min, valeur - 1))}
        aria-label={`Diminuer ${libelle}`}
      >
        <IconeMoins />
      </button>
      <span className="compteur-valeur" aria-label={`Quantité : ${libelle}`} aria-live="polite">
        {valeur}
      </span>
      <button
        type="button"
        className="compteur-btn"
        disabled={disabled || valeur >= max}
        onClick={() => onChanger(Math.min(max, valeur + 1))}
        aria-label={`Augmenter ${libelle}`}
      >
        <IconePlus />
      </button>
    </div>
  );
}

/** Jauge de stock (design v2 « Comptoir », §6.4) : le stock se lit comme
 *  une jauge qui se vide (jours restants / couverture cible 7 jours), pas
 *  comme un tableau de chiffres. Produit Nouveau : remplissage à 4 % et
 *  légende « Pas encore reçu · 0 / 7 jours ». */
export function JaugeStock(props: { jours: number; stock: number; nouveau?: boolean }) {
  const { jours, stock, nouveau } = props;
  if (nouveau) {
    return (
      <div className="jauge">
        <div className="piste">
          <div className="jauge-remplissage jauge-ambre" style={{ width: '4%' }} />
        </div>
        <div className="legende">
          <span>Pas encore reçu</span>
          <span>0 / 7 jours</span>
        </div>
      </div>
    );
  }
  const pct = !Number.isFinite(jours) ? 100 : Math.max(0, Math.min(100, Math.round((jours / 7) * 100)));
  const classe = jours <= 1 ? 'jauge-rouge' : jours <= 3 ? 'jauge-ambre' : 'jauge-ok';
  return (
    <div className="jauge">
      <div className="piste">
        <div className={`jauge-remplissage ${classe}`} style={{ width: `${pct}%` }} />
      </div>
      <div className="legende">
        <span>
          {!Number.isFinite(jours)
            ? 'Pas de vente enregistrée'
            : jours <= 1
              ? `Plus que ${Math.floor(jours)} jour de stock !`
              : `${Math.floor(jours)} jours de stock`}
        </span>
        <span>{stock} en stock</span>
      </div>
    </div>
  );
}

/** Initiales d'un nom, pour les avatars clients (pas de photo de client —
 *  confidentialité, DESIGN-SYSTEM §8). */
export function initiales(nom: string): string {
  return nom
    .split(' ')
    .filter(Boolean)
    .map((m) => m[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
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
