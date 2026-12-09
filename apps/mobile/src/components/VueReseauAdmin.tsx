// ---------------------------------------------------------------------------
// Tableau de bord réseau admin (0.8.0, D34) — « Vue réseau » + pilotage
// ---------------------------------------------------------------------------
// Section du tableau de bord façon SerQ : donut « Ventes par type de
// produit », barres empilées « Commandes par statut », classement « Top
// boutiques », et deux cartes de pilotage (tournée du jour, crédit
// clients). SVG/CSS seuls, comme l'anneau existant. Toutes les données
// sont EXEMPLE et viennent des helpers purs de lib/tableau-bord-admin.ts.
// Le total réseau n'apparaît qu'étiqueté comme tel, sous le détail par
// boutique / par type (règle dure).
// ---------------------------------------------------------------------------

import { useState } from 'react';
import type { Boutique, Commande, Tournee } from '../data/seed';
import { TOURNEE, VISITES_GRAINE } from '../data/seed';
import { fcfa } from '../lib/format';
import type { useMagasin } from '../lib/store';
import { PointStatut } from './icones';
import {
  DIAGNOSTICS_GRAINE,
  alertesRuptureDistinctes,
  statutCommandeLabel as labelStatut,
} from '../data/admin';
import {
  COULEURS_STATUTS,
  classementBoutiques,
  commandesParStatut,
  couleurCategorie,
  resumeCredit,
  resumeTournee,
  ventesParCategorie,
} from '../lib/tableau-bord-admin';

type Magasin = ReturnType<typeof useMagasin>;

const RAYON_DONUT = 54;
const CIRCONFERENCE = 2 * Math.PI * RAYON_DONUT;

/** Donut SVG multi-segments (même patron que l'anneau « Santé du stock »). */
function DonutCategories({
  lignes,
  totalUnites,
  totalValeurFcfa,
}: {
  lignes: { categorie: string; unites: number; valeurFcfa: number }[];
  totalUnites: number;
  totalValeurFcfa: number;
}) {
  let decalage = 0;
  const segments = lignes.map((l) => {
    const part = totalValeurFcfa === 0 ? 0 : (l.valeurFcfa / totalValeurFcfa) * CIRCONFERENCE;
    const seg = { ...l, longueur: part, decalage };
    decalage += part;
    return seg;
  });
  return (
    <div className="carte admin-donut" style={{ textAlign: 'center' }}>
      <h3 style={{ marginTop: 0 }}>Ventes par type de produit — 14 jours (EXEMPLE)</h3>
      <svg
        width="140"
        height="140"
        viewBox="0 0 140 140"
        role="img"
        aria-label={`Ventes 14 jours : ${totalUnites} unités, ${fcfa(totalValeurFcfa)}`}
      >
        <circle cx="70" cy="70" r={RAYON_DONUT} fill="none" stroke="#e5e7eb" strokeWidth="18" />
        {segments.map((s) => (
          <circle
            key={s.categorie}
            cx="70"
            cy="70"
            r={RAYON_DONUT}
            fill="none"
            stroke={couleurCategorie(s.categorie)}
            strokeWidth="18"
            strokeDasharray={`${Math.max(0, s.longueur - 1)} ${CIRCONFERENCE - Math.max(0, s.longueur - 1)}`}
            strokeDashoffset={-s.decalage}
            transform="rotate(-90 70 70)"
          />
        ))}
        <text x="70" y="66" textAnchor="middle" style={{ fontSize: 24, fontWeight: 800, fill: '#14532d' }}>
          {totalUnites}
        </text>
        <text x="70" y="86" textAnchor="middle" style={{ fontSize: 12, fill: '#525252' }}>
          unités · 14 j
        </text>
      </svg>
      <div className="donut-legende">
        {segments.map((s) => (
          <span key={s.categorie}>
            <span style={{ color: couleurCategorie(s.categorie) }}><PointStatut /></span> {s.categorie} : {s.unites} unités — {fcfa(s.valeurFcfa)}
          </span>
        ))}
      </div>
      <p className="etiquette">Total réseau (toutes boutiques) : {fcfa(totalValeurFcfa)} (EXEMPLE).</p>
    </div>
  );
}

/** Barre empilée des commandes par statut + légende avec les effectifs. */
function BarresStatuts({ commandes }: { commandes: Commande[] }) {
  const { parStatut, total } = commandesParStatut(commandes);
  return (
    <div className="carte">
      <h3 style={{ marginTop: 0 }}>Commandes par statut (EXEMPLE)</h3>
      <div
        className="barre-statuts"
        role="img"
        aria-label={`${total} commande(s) : ${parStatut.map((p) => `${labelStatut(p.statut)} ${p.nombre}`).join(', ')}`}
      >
        {parStatut
          .filter((p) => p.nombre > 0)
          .map((p) => (
            <div
              key={p.statut}
              className="segment-statut"
              style={{
                width: `${total === 0 ? 0 : (p.nombre / total) * 100}%`,
                background: COULEURS_STATUTS[p.statut],
              }}
              title={`${labelStatut(p.statut)} : ${p.nombre}`}
            />
          ))}
      </div>
      <div className="donut-legende">
        {parStatut.map((p) => (
          <span key={p.statut}>
            <span style={{ color: COULEURS_STATUTS[p.statut] }}><PointStatut /></span> {labelStatut(p.statut)} : {p.nombre}
          </span>
        ))}
      </div>
      <p className="etiquette">Total réseau : {total} commande(s) (EXEMPLE).</p>
    </div>
  );
}

/** Classement des boutiques par ventes 14 jours (valeur FCFA). */
function TopBoutiques({
  boutiques,
  commandes,
  magasin,
}: {
  boutiques: Boutique[];
  commandes: Commande[];
  magasin: Magasin;
}) {
  const classement = classementBoutiques(boutiques, {
    commandes,
    stocksB104: magasin.etat.stocks,
    creditsB104: magasin.etat.credits,
  });
  const max = Math.max(1, ...classement.map((l) => l.valeurFcfa));
  const COULEURS_RANG = ['#d97706', '#6b7280', '#92400e'];
  return (
    <div className="carte">
      <h3 style={{ marginTop: 0 }}>Top boutiques — ventes 14 jours (EXEMPLE)</h3>
      {classement.map((l) => (
        <div key={l.boutiqueId} className="top-boutique-ligne">
          <span
            className="rang"
            style={{ background: COULEURS_RANG[l.rang - 1] ?? '#e9e6de', color: l.rang <= 3 ? '#fff' : '#1c1917' }}
          >
            {l.rang}
          </span>
          <span className="top-boutique-nom">
            <strong>{l.nom}</strong>
            <span className="etiquette">{l.quartier} · {l.unites} unités</span>
          </span>
          <strong>{fcfa(l.valeurFcfa)}</strong>
          <div
            className="barre-vente"
            role="img"
            aria-label={`${l.nom} : ${fcfa(l.valeurFcfa)}`}
          >
            <div className="remplissage-vente" style={{ width: `${Math.round((l.valeurFcfa / max) * 100)}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Copie un texte (WhatsApp) : presse-papiers si possible, sinon sélection manuelle. */
async function copierTexte(texte: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(texte);
    return true;
  } catch {
    return false;
  }
}

/** Récapitulatif réseau à partager (WhatsApp) — mêmes chiffres que le tableau de bord. */
function RecapitulatifPartage({
  magasin,
  commandes,
  boutiques,
}: {
  magasin: Magasin;
  commandes: Commande[];
  boutiques: Boutique[];
}) {
  const [texte, setTexte] = useState<string | null>(null);
  const [copieOk, setCopieOk] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  function preparer() {
    const ctx = {
      commandes,
      stocksB104: magasin.etat.stocks,
      creditsB104: magasin.etat.credits,
    };
    const ventesC = ventesParCategorie(boutiques, ctx);
    const classement = classementBoutiques(boutiques, ctx);
    const statuts = commandesParStatut(commandes);
    const enAttente = statuts.parStatut.find((p) => p.statut === 'en_attente')?.nombre ?? 0;
    // 0.9.4 (correctif final, § 7.3) : le récapitulatif utilise la même
    // règle que le KPI — produits DISTINCTS en rupture / à surveiller.
    const alertes = alertesRuptureDistinctes(boutiques);
    const ruptures = alertes.ruptures.length;
    const aSurveiller = alertes.aSurveiller.length;
    const credit = resumeCredit(boutiques, magasin.etat.credits);
    const tour = resumeTournee(TOURNEE, commandes);
    const top = classement[0];
    setTexte(
      `Récapitulatif Koroboro (EXEMPLE) — ventes 14 j : ${ventesC.totalUnites} unités — ${fcfa(ventesC.totalValeurFcfa)}. ` +
        `Top boutique : ${top ? `${top.nom} (${fcfa(top.valeurFcfa)})` : 'aucune'}. ` +
        `Commandes : ${statuts.total} dont ${enAttente} en attente. ` +
        `Alertes : ${aSurveiller} à surveiller, ${ruptures} en rupture. ` +
        `Crédit clients dû : ${fcfa(credit.totalDu)}. ` +
        `Tournée du jour : ${tour.arretsLivres}/${tour.arretsTotal} arrêts livrés.`,
    );
    setCopieOk(false);
    setMessage(null);
  }

  async function copier() {
    if (!texte) return;
    const ok = await copierTexte(texte);
    setCopieOk(ok);
    if (!ok) setMessage('Copie automatique impossible — sélectionnez le texte dans le champ et copiez-le vous-même.');
  }

  return (
    <div className="carte">
      <h3 style={{ marginTop: 0 }}>Partager le récapitulatif réseau</h3>
      <p className="etiquette">
        Un texte court avec les chiffres du tableau de bord, à envoyer par WhatsApp à l’équipe (EXEMPLE).
      </p>
      {!texte ? (
        <button type="button" className="btn btn-secondaire" onClick={preparer}>
          Préparer le récapitulatif
        </button>
      ) : (
        <div>
          <textarea readOnly value={texte} rows={4} aria-label="Récapitulatif réseau à partager" />
          <button type="button" className="btn btn-primaire" style={{ marginTop: 8 }} onClick={copier}>
            Copier pour WhatsApp
          </button>
          {copieOk && <p style={{ marginTop: 8 }}><strong>Copié — collez-le dans WhatsApp.</strong></p>}
          {message && <p style={{ marginTop: 8 }}>{message}</p>}
        </div>
      )}
    </div>
  );
}

/** Vue réseau : donut catégories + statuts + top boutiques. */
export function VueReseauAdmin({
  magasin,
  commandes,
  boutiques,
}: {
  magasin: Magasin;
  commandes: Commande[];
  boutiques: Boutique[];
}) {
  const ctx = {
    commandes,
    stocksB104: magasin.etat.stocks,
    creditsB104: magasin.etat.credits,
  };
  const ventesC = ventesParCategorie(boutiques, ctx);
  return (
    <div className="vue-reseau-admin">
      <DonutCategories
        lignes={ventesC.lignes}
        totalUnites={ventesC.totalUnites}
        totalValeurFcfa={ventesC.totalValeurFcfa}
      />
      <BarresStatuts commandes={commandes} />
      <TopBoutiques boutiques={boutiques} commandes={commandes} magasin={magasin} />
      <RecapitulatifPartage magasin={magasin} commandes={commandes} boutiques={boutiques} />
    </div>
  );
}

/** Cartes de pilotage : tournée du jour + crédit clients.
 *  0.9.4 : le crédit suit le filtre par quartier quand `boutiques` est
 *  fourni (tableau de bord filtré) ; sinon tout le réseau. La tournée du
 *  jour et l'équipe terrain restent réseau (une seule tournée type). */
export function CartesPilotageAdmin({
  magasin,
  commandes,
  tournee,
  boutiques,
  onNaviguer,
}: {
  magasin: Magasin;
  commandes: Commande[];
  tournee?: Tournee;
  /** Boutiques du périmètre affiché (filtrées par quartier) — tout le réseau par défaut. */
  boutiques?: Boutique[];
  onNaviguer?: (onglet: string) => void;
}) {
  const tour = resumeTournee(tournee ?? TOURNEE, commandes);
  const boutiquesCredit = boutiques ?? magasin.boutiques;
  const credit = resumeCredit(boutiquesCredit, magasin.etat.credits);
  const perimetreReseau = boutiquesCredit.length === magasin.boutiques.length;
  const visitesAFaire = VISITES_GRAINE.filter(
    (v) => v.statut === 'a_faire' && !magasin.etat.visitesFaites.includes(v.id),
  );
  const manquesDiagnostics = DIAGNOSTICS_GRAINE.reduce((s, d) => s + d.manques.length, 0);
  return (
    <div className="cartes-pilotage">
      <div className="carte">
        <h3 style={{ marginTop: 0 }}>Tournée du jour — {tour.jour} (EXEMPLE)</h3>
        <div className="ligne">
          <span>Arrêts livrés</span>
          <strong>{tour.arretsLivres} / {tour.arretsTotal}</strong>
        </div>
        <div className="ligne">
          <span>Montant total</span>
          <strong>{fcfa(tour.montantTotal)}</strong>
        </div>
        <div className="ligne">
          <span>Montant livré</span>
          <strong>{fcfa(tour.montantLivre)}</strong>
        </div>
        {onNaviguer && (
          <button type="button" className="btn btn-secondaire" style={{ marginTop: 10 }} onClick={() => onNaviguer('tournees')}>
            Voir la tournée
          </button>
        )}
      </div>
      <div className="carte">
        <h3 style={{ marginTop: 0 }}>Crédit clients — total dû (EXEMPLE)</h3>
        <div className="ligne">
          <span>{perimetreReseau ? 'Total réseau' : 'Total du quartier filtré'}</span>
          <strong>{fcfa(credit.totalDu)}</strong>
        </div>
        <div className="ligne">
          <span>Clients à crédit</span>
          <strong>{credit.nbClients} client(s)</strong>
        </div>
        <div className="ligne">
          <span>Plus gros dû</span>
          <strong>
            {credit.plusDebiteur
              ? `${credit.plusDebiteur.nom} — ${fcfa(credit.plusDebiteur.totalDu)}`
              : 'Aucune dette'}
          </strong>
        </div>
        {onNaviguer && (
          <button type="button" className="btn btn-secondaire" style={{ marginTop: 10 }} onClick={() => onNaviguer('finances')}>
            Voir les finances
          </button>
        )}
      </div>
      <div className="carte">
        <h3 style={{ marginTop: 0 }}>Équipe terrain — animateurs (EXEMPLE)</h3>
        <div className="ligne">
          <span>Visites à faire</span>
          <strong>{visitesAFaire.length} visite(s)</strong>
        </div>
        {visitesAFaire.length > 0 && (
          <p className="etiquette">
            Prochaine : {visitesAFaire[0].boutiqueNom} — {visitesAFaire[0].motif} ({visitesAFaire[0].jour}).
          </p>
        )}
        <div className="ligne">
          <span>Diagnostics remontés</span>
          <strong>{DIAGNOSTICS_GRAINE.length} diagnostic(s) — {manquesDiagnostics} manque(s)</strong>
        </div>
        {onNaviguer && (
          <button type="button" className="btn btn-secondaire" style={{ marginTop: 10 }} onClick={() => onNaviguer('notifications')}>
            Voir les notifications
          </button>
        )}
      </div>
    </div>
  );
}
