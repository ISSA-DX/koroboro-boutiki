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
import { REGLES, joursDeStock, pastilleStock } from '../data/seed';

type Niveau = 'ok' | 'ambre' | 'rouge';

const COULEUR: Record<Niveau, string> = { ok: '#16a34a', ambre: '#f59e0b', rouge: '#b91c1c' };
const MOT: Record<Niveau, string> = { ok: 'En stock', ambre: 'À surveiller', rouge: 'Urgent' };

export interface LigneCategorie {
  categorie: string;
  /** Jours de stock du produit le plus faible de la catégorie (le maillon qui manque en premier). */
  jours: number;
  produitFaible: string;
  niveau: Niveau;
  nbProduits: number;
  nbEnAlerte: number;
}

/** Regroupe le stock par type de produit : chaque catégorie vaut ce que vaut son produit le plus faible. */
export function stockParCategorie(produits: Produit[], stockDe: (id: string) => number): LigneCategorie[] {
  const parCat = new Map<string, Produit[]>();
  produits.forEach((p) => parCat.set(p.categorie, [...(parCat.get(p.categorie) ?? []), p]));
  const rang: Record<Niveau, number> = { rouge: 0, ambre: 1, ok: 2 };
  return [...parCat.entries()]
    .map(([categorie, liste]) => {
      const mesures = liste.map((p) => {
        const stock = stockDe(p.id);
        const pastille = pastilleStock(p, stock);
        const jours = !p.enStock || stock <= 0 ? 0 : joursDeStock(p, stock);
        return { p, jours, niveau: pastille.niveau };
      });
      const faible = mesures.reduce((a, b) => (b.jours < a.jours ? b : a));
      return {
        categorie,
        jours: Number.isFinite(faible.jours) ? faible.jours : 99,
        produitFaible: faible.p.nom,
        niveau: faible.niveau,
        nbProduits: liste.length,
        nbEnAlerte: mesures.filter((m) => m.niveau !== 'ok').length,
      };
    })
    .sort((a, b) => rang[a.niveau] - rang[b.niveau] || a.jours - b.jours);
}

/** Barres horizontales : jours de stock par type de produit, repère à 7 jours (couverture cible). */
export function GraphiqueStockCategories({ lignes }: { lignes: LigneCategorie[] }) {
  const max = 14; // échelle : 2 semaines (au-delà, la barre est pleine)
  const cible = REGLES.couvertureJours;
  return (
    <figure className="graphe-stock" aria-label="Jours de stock par type de produit">
      <div className="graphe-legende-cible" aria-hidden="true">
        <span style={{ left: `${(cible / max) * 100}%` }}>Objectif {cible} jours</span>
      </div>
      {lignes.map((l) => {
        const largeur = Math.max(3, Math.min(100, (l.jours / max) * 100));
        const joursTexte = l.jours <= 0 ? 'rupture' : l.jours >= max ? `${max} j et +` : `${Math.floor(l.jours)} j`;
        return (
          <div
            className="graphe-ligne"
            key={l.categorie}
            title={`${l.categorie} : ${joursTexte} — produit le plus faible : ${l.produitFaible} (${l.nbEnAlerte}/${l.nbProduits} en alerte)`}
          >
            <div className="graphe-entete">
              <span className="graphe-cat">{l.categorie}</span>
              <span className={`pastille ${l.niveau === 'ok' ? 'pastille-ok' : l.niveau === 'ambre' ? 'pastille-ambre' : 'pastille-rouge'}`}>
                {l.niveau === 'ok' && l.jours >= cible ? 'Suffisant' : MOT[l.niveau]} · {joursTexte}
              </span>
            </div>
            <div className="graphe-piste">
              <div className="graphe-barre" style={{ width: `${largeur}%`, background: COULEUR[l.niveau] }} />
              <div className="graphe-repere" style={{ left: `${(cible / max) * 100}%` }} />
            </div>
            {l.niveau !== 'ok' && <div className="etiquette">Le plus faible : {l.produitFaible}</div>}
          </div>
        );
      })}
      <figcaption className="etiquette">
        Jours de vente qu’il vous reste, par type de produit (le produit le plus faible compte). Le trait marque
        l’objectif de {cible} jours. Seuils EXEMPLE — à confirmer.
      </figcaption>
    </figure>
  );
}

/** Étapes du suivi vues par le boutiquier. */
const ETAPES_SUIVI: { cle: string; label: string; statuts: StatutCommande[] }[] = [
  { cle: 'envoyee', label: 'Envoyée', statuts: ['en_attente', 'confirmee', 'preparee', 'en_route', 'livree', 'receptionnee'] },
  { cle: 'recue', label: 'Reçue par Koroboro', statuts: ['confirmee', 'preparee', 'en_route', 'livree', 'receptionnee'] },
  { cle: 'route', label: 'En route', statuts: ['en_route', 'livree', 'receptionnee'] },
  { cle: 'livree', label: 'Livrée', statuts: ['livree', 'receptionnee'] },
];

/** Frise de suivi : de l'envoi à la livraison, avec la prise en compte par l'admin. */
export function SuiviCommande({ commande }: { commande: Commande }) {
  if (commande.statut === 'refusee') {
    return <div className="bandeau-erreur">Commande refusée par l’équipe Koroboro. Votre animateur vous appelle pour en parler.</div>;
  }
  return (
    <ol className="frise" aria-label="Suivi de la commande">
      {ETAPES_SUIVI.map((e) => {
        const faite = e.statuts.includes(commande.statut);
        return (
          <li key={e.cle} className={faite ? 'faite' : ''}>
            <span className="frise-point" aria-hidden="true">{faite ? '✓' : ''}</span>
            <span>{e.label}</span>
            <span className="sr-only">{faite ? ' — fait' : ' — pas encore'}</span>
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
