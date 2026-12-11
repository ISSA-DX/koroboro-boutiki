// ---------------------------------------------------------------------------
// Parcours guidé du boutiquier (v0.5.0) — composants de l'accueil :
//   1. présentation de la boutique,
//   2. stock par type de produit (graphique en barres, jours de stock),
//   3. préparation de la commande,
//   4. suivi de la commande jusqu'à la prise en compte par l'admin.
// Couleurs de statut réservées (vert / ambre / rouge) et TOUJOURS
// accompagnées d'un mot écrit : jamais la couleur seule (spec v2).
// ---------------------------------------------------------------------------

import type { Commande, Produit, StatutCommande } from '../data/seed';
import { REGLES, pastilleStock } from '../data/seed';
import { Icone } from './icones';

type Niveau = 'ok' | 'ambre' | 'rouge';


/** Étapes du suivi vues par le boutiquier (v0.9.0, circuit livreur D39) :
 *  mêmes statuts que l'admin et le livreur — une commande « Assignée au
 *  livreur » ou « En livraison » se lit partout avec le même mot. */
// 0.9.7 (spec §1.1/§3.1, Q9) : frise à 4 étapes — le statut
// « en_attente » est couvert par l'absence d'étape faite + la pastille
// de statut. Le nom du livreur ne s'affiche qu'à l'étape 3.
const ETAPES_SUIVI: { cle: string; label: string; statuts: StatutCommande[] }[] = [
  { cle: 'recue', label: 'Reçue par Koroboro', statuts: ['confirmee', 'preparee', 'assignee', 'acceptee', 'en_route', 'livree', 'livree_partielle', 'receptionnee'] },
  { cle: 'preparee', label: 'Préparée', statuts: ['preparee', 'assignee', 'acceptee', 'en_route', 'livree', 'livree_partielle', 'receptionnee'] },
  { cle: 'route', label: 'En livraison', statuts: ['en_route', 'livree', 'livree_partielle', 'receptionnee'] },
  { cle: 'livree', label: 'Livrée', statuts: ['livree', 'livree_partielle', 'receptionnee'] },
];

/** Frise de suivi : de l'envoi à la livraison, avec la prise en compte par l'admin. */
export function SuiviCommande({ commande, livreur }: { commande: Commande; livreur?: string }) {
  if (commande.statut === 'refusee') {
    return <div className="bandeau-erreur">Commande refusée par l’équipe Koroboro. Votre animateur vous appelle pour en parler.</div>;
  }
  if (commande.statut === 'echec_livraison') {
    return (
      <div>
        <div className="bandeau-erreur">
          Livraison reportée{commande.motifEchec ? ` — ${commande.motifEchec}` : ''}. L’équipe Koroboro
          replanifie votre livraison et vous tient au courant.
        </div>
        <ol className="frise frise-3" aria-label="Suivi de la commande">
          {ETAPES_SUIVI.slice(0, 3).map((e) => (
            <li key={e.cle} className="faite">
              <span className="frise-point" aria-hidden="true"><Icone nom="coche" taille={16} /></span>
              <span>{e.label}</span>
            </li>
          ))}
        </ol>
      </div>
    );
  }
  // 0.9.7 : étape faite = coche verte ; première étape non faite =
  // étape en cours (numéro + gras) ; les suivantes sont à venir (grises).
  const indexEnCours = ETAPES_SUIVI.findIndex((e) => !e.statuts.includes(commande.statut));
  return (
    <ol className="frise frise-4" aria-label="Suivi de la commande">
      {ETAPES_SUIVI.map((e, i) => {
        const faite = e.statuts.includes(commande.statut);
        const enCours = !faite && i === indexEnCours;
        const label = e.cle === 'route' && livreur ? `En livraison — ${livreur}` : e.label;
        return (
          <li key={e.cle} className={faite ? 'faite' : enCours ? 'en-cours' : ''}>
            <span className="frise-point" aria-hidden="true">
              {faite ? <Icone nom="coche" taille={16} /> : enCours ? i + 1 : null}
            </span>
            <span>{label}</span>
            <span className="sr-only">{faite ? ' — fait' : enCours ? ' — en cours' : ' — pas encore'}</span>
          </li>
        );
      })}
    </ol>
  );
}

/** Pastille d'étape numérotée (1, 2, 3) pour les titres du parcours. */
export function TitreEtape({ numero, titre, sous }: { numero: number; titre: string; sous?: string }) {
  return (
    <div className="titre-etape">
      <span className="numero-etape" aria-hidden="true">{numero}</span>
      <div>
        <h2 style={{ margin: 0 }}>
          <span className="sr-only">Étape {numero} : </span>
          {titre}
        </h2>
        {sous && <p className="etiquette" style={{ margin: 0 }}>{sous}</p>}
      </div>
    </div>
  );
}

/* --- v0.5.0 : graphiques par produit (demande d'Issa) ----------------------- */

export interface LigneProduit {
  produit: Produit;
  stock: number;
  /** Quantité à commander pour tenir l'objectif de jours (0 = rien à commander). */
  aCommander: number;
  /** Prix unitaire de la liste en vigueur (FCFA). */
  prix: number;
  niveau: Niveau;
  /** Quantité qui couvre l'objectif de jours (ventes moyennes × jours cibles). */
  objectif: number;
}

/** Une ligne par produit : stock, quantité à commander, prix — triée du plus urgent au moins urgent. */
export function lignesProduits(
  produits: Produit[],
  stockDe: (id: string) => number,
  aCommanderDe: (p: Produit, stock: number) => number,
  prixDe: (p: Produit) => number,
): LigneProduit[] {
  const rang: Record<Niveau, number> = { rouge: 0, ambre: 1, ok: 2 };
  return produits
    .map((p) => {
      const stock = stockDe(p.id);
      const objectif = Math.ceil((p.ventes14j / REGLES.fenetreConsommationJours) * REGLES.couvertureJours);
      return { produit: p, stock, aCommander: aCommanderDe(p, stock), prix: prixDe(p), niveau: pastilleStock(p, stock).niveau, objectif };
    })
    .sort((a, b) => rang[a.niveau] - rang[b.niveau] || b.aCommander - a.aCommander || a.produit.nom.localeCompare(b.produit.nom));
}

function nomCourt(nom: string): string {
  return nom.replace(/\s*\(.*\)\s*$/, '');
}

/**
 * Barres par produit : la partie pleine = stock restant, la partie hachurée =
 * quantité à commander pour atteindre l'objectif. Chaque barre est à l'échelle
 * de son propre objectif (les unités diffèrent : sacs, bidons, cartons) — les
 * quantités exactes sont écrites à côté.
 */
export function GraphiqueStockProduits({ lignes, limite }: { lignes: LigneProduit[]; limite?: number }) {
  const visibles = limite ? lignes.slice(0, limite) : lignes;
  return (
    <figure className="graphe-produits" aria-label="Stock restant et quantité à commander, par produit">
      <div className="graphe-legende" aria-hidden="true">
        <span><i className="cle cle-stock" /> En stock</span>
        <span><i className="cle cle-commande" /> À commander</span>
      </div>
      <ul className="liste-graphe">
        {visibles.map((l) => {
          // Barre entière = objectif (ou le stock s'il le dépasse). Un produit non
          // commandable garde son vide visible (gris), jamais une barre « pleine ».
          const objectif = Math.max(l.objectif, l.stock + l.aCommander, 1);
          const pctStock = (l.stock / objectif) * 100;
          const pctCommande = (l.aCommander / objectif) * 100;
          const unite = l.produit.formatLivraison.toLowerCase();
          return (
            <li
              key={l.produit.id}
              className="graphe-produit"
              title={`${l.produit.nom} : ${l.stock} en stock, ${l.aCommander} à commander (${unite})`}
            >
              <img src={l.produit.image} alt="" loading="lazy" />
              <div className="graphe-produit-corps">
                <div className="graphe-entete">
                  <span className="graphe-cat">{nomCourt(l.produit.nom)}</span>
                  <span className="graphe-valeurs">
                    <strong>{l.stock}</strong> en stock
                    {l.aCommander > 0 && <> · <strong className="texte-commande">+{l.aCommander}</strong></>}
                  </span>
                </div>
                <div className="graphe-piste" role="img" aria-label={`${l.stock} en stock, ${l.aCommander} à commander`}>
                  {l.stock > 0 && (
                    <div className={`segment segment-stock niveau-${l.niveau}`} style={{ width: `${pctStock}%` }} />
                  )}
                  {l.aCommander > 0 && <div className="segment segment-commande" style={{ width: `${pctCommande}%` }} />}
                </div>
                {l.niveau !== 'ok' && (
                  <span className={`mot-niveau mot-${l.niveau}`}>
                    {pastilleStock(l.produit, l.stock).label}
                    {!l.produit.enStock && ' · non commandable cette semaine'}
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <figcaption className="etiquette">
        Barre entière = de quoi tenir {REGLES.couvertureJours} jours. Plein = ce qu’il vous reste ; hachuré = ce qu’il
        faut commander. Quantités en sacs, bidons ou cartons selon le produit (EXEMPLE).
      </figcaption>
    </figure>
  );
}

/** Barres en FCFA (échelle commune) : ce que coûte chaque produit à commander, puis le total. */
export function GraphiqueAPayer({ lignes, fcfa }: { lignes: LigneProduit[]; fcfa: (n: number) => string }) {
  const aPayer = lignes
    .filter((l) => l.aCommander > 0)
    .map((l) => ({ ...l, montant: l.aCommander * l.prix }))
    .sort((a, b) => b.montant - a.montant);
  const max = Math.max(1, ...aPayer.map((l) => l.montant));
  const total = aPayer.reduce((t, l) => t + l.montant, 0);
  if (aPayer.length === 0) return null;
  return (
    <figure className="graphe-produits" aria-label="Montant à payer par produit">
      <ul className="liste-graphe">
        {aPayer.map((l) => (
          <li key={l.produit.id} className="graphe-paye" title={`${l.produit.nom} : ${l.aCommander} × ${fcfa(l.prix)} = ${fcfa(l.montant)}`}>
            <div className="graphe-entete">
              <span className="graphe-cat">{nomCourt(l.produit.nom)}</span>
              <strong>{fcfa(l.montant)}</strong>
            </div>
            <div className="graphe-piste" role="img" aria-label={`${fcfa(l.montant)}`}>
              <div className="segment segment-paye" style={{ width: `${Math.max(3, (l.montant / max) * 100)}%` }} />
            </div>
            <span className="etiquette">{l.aCommander} × {fcfa(l.prix)}</span>
          </li>
        ))}
      </ul>
      <div className="total-a-payer">
        <span>Total à payer à la livraison</span>
        <strong>{fcfa(total)}</strong>
      </div>
    </figure>
  );
}
