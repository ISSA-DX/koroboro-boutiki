// ---------------------------------------------------------------------------
// Section « Ventes & stock » du tableau de bord admin (0.5.0, D31)
// ---------------------------------------------------------------------------
// 3 vues en barres horizontales (langage D30, SVG/CSS seuls) qui partagent
// les mêmes données EXEMPLE : A « Par boutique » (ventes 14 j, classées,
// bascule FCFA/unités), E « Par produit » (réseau, classées, détail par
// boutique au tap), D « Stock par boutique » (petits multiples, top 5
// urgents, barre = jours de stock restants, couleur = alerte, quantité à
// commander) — vue par défaut : D. Un produit ajouté par l'admin et jamais
// reçu s'affiche « Nouveau — pas encore en stock » (ambre), jamais en
// rupture : le statut est le même partout (data/admin.ts, 0.5.0).
// ---------------------------------------------------------------------------

import { useState } from 'react';
import { PRODUITS } from '../data/seed';
import type { Boutique, Commande } from '../data/seed';
import { fcfa } from '../lib/format';
import type { useMagasin } from '../lib/store';
import {
  joursStockEchelle,
  stockParBoutique,
  ventesParBoutique,
  ventesParProduit,
} from '../lib/graphiques-admin';

type Magasin = ReturnType<typeof useMagasin>;
type Vue = 'A' | 'E' | 'D';

/** Nom court d'une boutique (« Boutique Exemple #109 » → « #109 »). */
function nomCourt(nom: string): string {
  return nom.replace('Boutique Exemple ', '');
}

const VUES: { id: Vue; label: string }[] = [
  { id: 'D', label: 'Stock par boutique' },
  { id: 'A', label: 'Par boutique' },
  { id: 'E', label: 'Par produit' },
];

export function GraphiquesAdmin({
  magasin,
  commandes,
  boutiques,
}: {
  magasin: Magasin;
  commandes: Commande[];
  /** Boutiques affichées — tout le réseau par défaut, ou un quartier filtré (0.8.0). */
  boutiques?: Boutique[];
}) {
  const [vue, setVue] = useState<Vue>('D');
  const [unite, setUnite] = useState<'fcfa' | 'unites'>('fcfa');
  const [toutVoirProduits, setToutVoirProduits] = useState(false);
  const [produitDeplie, setProduitDeplie] = useState<string | null>(null);
  const [toutVoirStock, setToutVoirStock] = useState<Record<string, boolean>>({});

  const boutiquesAffichees = boutiques ?? magasin.boutiques;
  const ctx = { commandes, stocksB104: magasin.etat.stocks, creditsB104: magasin.etat.credits };
  const ventesB = ventesParBoutique(boutiquesAffichees, ctx);
  const ventesP = ventesParProduit(PRODUITS, boutiquesAffichees);
  const maxVentesB = Math.max(1, ...ventesB.lignes.map((l) => (unite === 'fcfa' ? l.valeurFcfa : l.unites)));
  const maxVentesP = Math.max(1, ...ventesP.lignes.map((l) => l.unites));
  const produitsAffiches = toutVoirProduits ? ventesP.lignes : ventesP.lignes.slice(0, 8);

  return (
    <div className="carte graphiques-admin">
      <h3 style={{ marginTop: 0 }}>Ventes &amp; stock (EXEMPLE)</h3>
      <p className="etiquette" style={{ marginTop: 0 }}>
        Ventes détail estimées sur 14 jours et stock par produit dans chaque boutique.
      </p>
      <div className="puces" role="group" aria-label="Choisir la vue">
        {VUES.map((v) => (
          <button
            key={v.id}
            type="button"
            className={`puce${vue === v.id ? ' active' : ''}`}
            aria-pressed={vue === v.id}
            onClick={() => setVue(v.id)}
          >
            {v.label}
          </button>
        ))}
      </div>

      {vue === 'A' && (
        <div>
          <div className="puces" role="group" aria-label="Afficher en FCFA ou en unités">
            <button
              type="button"
              className={`puce${unite === 'fcfa' ? ' active' : ''}`}
              aria-pressed={unite === 'fcfa'}
              onClick={() => setUnite('fcfa')}
            >
              En FCFA
            </button>
            <button
              type="button"
              className={`puce${unite === 'unites' ? ' active' : ''}`}
              aria-pressed={unite === 'unites'}
              onClick={() => setUnite('unites')}
            >
              En unités
            </button>
          </div>
          {ventesB.lignes.map((l) => {
            const valeur = unite === 'fcfa' ? l.valeurFcfa : l.unites;
            const libelle = unite === 'fcfa' ? fcfa(l.valeurFcfa) : `${l.unites} unités`;
            return (
              <div key={l.boutiqueId} style={{ marginBottom: 10 }}>
                <div className="ligne">
                  <span>{l.nom}</span>
                  <strong>{libelle}</strong>
                </div>
                <div
                  className="barre-vente"
                  role="img"
                  aria-label={`${l.nom} : ${l.unites} unités, ${fcfa(l.valeurFcfa)}`}
                >
                  <div className="remplissage-vente" style={{ width: `${Math.round((valeur / maxVentesB) * 100)}%` }} />
                </div>
                <div className="etiquette">
                  {unite === 'fcfa' ? `${l.unites} unités vendues (EXEMPLE)` : `${fcfa(l.valeurFcfa)} (EXEMPLE)`}
                </div>
              </div>
            );
          })}
          <div className="ligne" style={{ borderTop: '1px solid #d9d9d9', paddingTop: 8, marginTop: 8 }}>
            <span>Total réseau (toutes boutiques)</span>
            <strong>
              {ventesB.totalUnites} unités — {fcfa(ventesB.totalValeurFcfa)}
            </strong>
          </div>
        </div>
      )}

      {vue === 'E' && (
        <div>
          {produitsAffiches.map((l) => {
            const deplie = produitDeplie === l.produit.id;
            const maxDetail = Math.max(1, ...l.parBoutique.map((d) => d.unites));
            return (
              <div key={l.produit.id} style={{ marginBottom: 10 }}>
                <div className="ligne">
                  <span>{l.produit.nom}</span>
                  <strong>
                    {l.unites} unités · {fcfa(l.valeurFcfa)}
                  </strong>
                </div>
                <div
                  className="barre-vente"
                  role="img"
                  aria-label={`${l.produit.nom} : ${l.unites} unités sur 14 jours`}
                >
                  <div className="remplissage-vente" style={{ width: `${Math.round((l.unites / maxVentesP) * 100)}%` }} />
                </div>
                <button
                  type="button"
                  className="btn btn-secondaire btn-petit"
                  style={{ marginTop: 6 }}
                  aria-expanded={deplie}
                  onClick={() => setProduitDeplie(deplie ? null : l.produit.id)}
                >
                  {deplie ? 'Masquer le détail par boutique' : 'Voir le détail par boutique'}
                </button>
                {deplie && (
                  <div style={{ marginTop: 8 }}>
                    {l.parBoutique.map((d) => (
                      <div key={d.boutiqueId} style={{ marginBottom: 6 }}>
                        <div className="ligne">
                          <span>{nomCourt(d.nom)}</span>
                          <strong>{d.unites} unités</strong>
                        </div>
                        <div
                          className="barre-vente barre-vente-petite"
                          role="img"
                          aria-label={`${nomCourt(d.nom)} : ${d.unites} unités de ${l.produit.nom}`}
                        >
                          <div
                            className="remplissage-vente"
                            style={{ width: `${Math.round((d.unites / maxDetail) * 100)}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
          {ventesP.lignes.length > 8 && (
            <button type="button" className="btn btn-secondaire" onClick={() => setToutVoirProduits((v) => !v)}>
              {toutVoirProduits ? 'Réduire' : `Voir les ${ventesP.lignes.length} produits`}
            </button>
          )}
          <p className="etiquette">Unités vendues au détail sur 14 jours, tout le réseau (EXEMPLE).</p>
        </div>
      )}

      {vue === 'D' && (
        <div>
          {boutiquesAffichees.map((b) => {
            // Même source que « Stock en temps réel » : inventaire tiré du
            // serveur d'abord, sinon stock vivant (B104) ou déclaré (EXEMPLE).
            const tire = magasin.etat.donneesServeur?.inventaire?.find((i) => i.boutiqueId === b.id);
            const stocks = tire ? tire.stock : b.id === 'B104' ? magasin.etat.stocks : null;
            const lignes = stockParBoutique(b.id, stocks);
            const ouvert = toutVoirStock[b.id] ?? false;
            const affichees = ouvert ? lignes : lignes.slice(0, 5);
            return (
              <div key={b.id} className="mini-carte-stock">
                <div className="ligne">
                  <strong>{b.nom}</strong>
                  <span className="etiquette">{lignes.length} produits</span>
                </div>
                {affichees.map((l) => {
                  const classeBarre =
                    l.alerte === 'rouge'
                      ? 'remplissage-stock-rouge'
                      : l.alerte === 'ambre'
                        ? 'remplissage-stock-ambre'
                        : 'remplissage-stock-ok';
                  return (
                    <div key={l.produitId} style={{ marginBottom: 8 }}>
                      <div className="ligne">
                        <span>{l.produit.nom}</span>
                        <span className={`pastille ${l.alerte === 'ok' ? 'pastille-ok' : l.alerte === 'ambre' ? 'pastille-ambre' : 'pastille-rouge'}`}>
                          {l.pastilleLabel}
                        </span>
                      </div>
                      <div
                        className="barre-vente"
                        role="img"
                        aria-label={`${l.produit.nom} à ${nomCourt(b.nom)} : ${l.pastilleLabel}, stock ${l.quantite}`}
                      >
                        <div className={classeBarre} style={{ width: `${joursStockEchelle(l.joursRestants)}%` }} />
                      </div>
                      <div className="etiquette">
                        Stock {l.quantite}
                        {l.quantiteSuggeree > 0 ? ` · +${l.quantiteSuggeree} à commander` : ''}
                      </div>
                    </div>
                  );
                })}
                {lignes.length > 5 && (
                  <button
                    type="button"
                    className="btn btn-secondaire btn-petit"
                    onClick={() => setToutVoirStock((m) => ({ ...m, [b.id]: !ouvert }))}
                  >
                    {ouvert ? 'Réduire' : `Voir tout (${lignes.length} produits)`}
                  </button>
                )}
              </div>
            );
          })}
          <p className="etiquette">
            Barre = jours de stock restants (échelle 0–14 jours) · rouge : 1 jour ou moins · ambre : 3 jours ou moins ·
            « Nouveau » = produit ajouté, pas encore reçu (EXEMPLE).
          </p>
        </div>
      )}
    </div>
  );
}
