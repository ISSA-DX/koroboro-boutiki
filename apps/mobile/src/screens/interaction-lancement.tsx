// ---------------------------------------------------------------------------
// Interaction au toucher de l'écran de lancement — POINT DE BRANCHEMENT
// UNIQUE (v0.9.5).
// ---------------------------------------------------------------------------
// Décision Issa 2026-12-09 : l'ondulation au tap (ripple) du prototype
// animé est REMPLACÉE par une autre interaction. Choix d'Issa 2026-12-10
// 04:31 JST : « Explosion de formes au tap » — un tap sur le splash fait
// exploser de petites formes (même famille et même palette que les formes
// flottantes : cercles, carrés arrondis, triangles, losanges, anneaux ;
// ambre, blanc, vert clair) depuis le point touché.
//
// Pour changer l'interaction, modifier CE FICHIER SEULEMENT : il reçoit
// le conteneur du splash et les références des 12 formes flottantes ; il
// rend un gestionnaire `onPointerDown` à brancher sur le conteneur du
// splash, et des `effets` (éléments visuels éphémères) à rendre dans ce
// conteneur. `EcranSplash` (Demarrage.tsx) ne connaît que ce contrat : il
// appelle le hook et rend `interaction.effets`. Rien d'autre ne change.
//
// Performance (téléphones d'entrée de gamme) : animations CSS
// transform / opacity uniquement, ~10 formes par explosion, éléments
// retirés du DOM à la fin de l'animation, maximum 5 explosions
// simultanées. Mouvement réduit (`prefers-reduced-motion`) : aucun effet.
// ---------------------------------------------------------------------------

import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent as PointerEventReact, ReactNode, RefObject } from 'react';

/** Contrat de l'interaction au toucher du lancement. */
export type InteractionLancement = {
  /** Gestionnaire à brancher sur le conteneur du splash (`onPointerDown`). */
  onPointerDown: (e: PointerEventReact<HTMLDivElement>) => void;
  /** Éléments visuels éphémères de l'interaction, rendus dans le
   *  conteneur du splash. `null` tant qu'aucune explosion n'est en cours. */
  effets: ReactNode;
};

/** Formes d'un éclat (mêmes que les formes flottantes du splash, voir
 *  Demarrage.tsx — la carte des classes CSS est reprise ici pour que ce
 *  fichier reste le seul point de branchement). */
type FormeEclat = 'cercle' | 'carre' | 'triangle' | 'losange' | 'anneau';

const CLASSE_ECLAT: Record<FormeEclat, string> = {
  cercle: 'demarrage-cercle',
  carre: 'demarrage-carre',
  triangle: 'demarrage-triangle',
  losange: 'demarrage-losange',
  anneau: 'demarrage-anneau',
};

const FORMES_ECLAT: FormeEclat[] = ['cercle', 'carre', 'triangle', 'losange', 'anneau'];
/** Palette des éclats : ambre, blanc, vert clair (comme les formes). */
const COULEURS_ECLAT = ['#f59e0b', 'rgba(255,255,255,.9)', '#dcfce7', '#fef3c7'];

/** Nombre d'éclats par explosion (8–12 demandés : 10). */
const NOMBRE_ECLATS = 10;
/** Durée de l'animation d'explosion (CSS) + marge avant retrait du DOM. */
const DUREE_EXPLOSION_MS = 650;
const MARGE_RETRAIT_MS = 50;
/** Plafond d'explosions simultanées (petits téléphones). */
const MAX_EXPLOSIONS = 5;

type Eclat = {
  id: number;
  taille: number;
  forme: FormeEclat;
  couleur: string;
  /** Déplacement depuis le point de tap (CSS var --ex / --ey). */
  dx: string;
  dy: string;
  /** Rotation finale (CSS var --er). */
  rot: string;
};

type Explosion = {
  id: number;
  /** Point de tap, en px relatifs au conteneur du splash. */
  x: number;
  y: number;
  eclats: Eclat[];
};

/** Un éclat : direction aléatoire, distance 55–115 px, taille 10–22 px,
 *  rotation finale −180°…+180°. */
function creerEclat(index: number): Eclat {
  const angle = Math.random() * Math.PI * 2;
  const distance = 55 + Math.random() * 60;
  return {
    id: index,
    taille: Math.round(10 + Math.random() * 12),
    forme: FORMES_ECLAT[Math.floor(Math.random() * FORMES_ECLAT.length)],
    couleur: COULEURS_ECLAT[Math.floor(Math.random() * COULEURS_ECLAT.length)],
    dx: `${Math.round(Math.cos(angle) * distance)}px`,
    dy: `${Math.round(Math.sin(angle) * distance)}px`,
    rot: `${Math.round(-180 + Math.random() * 360)}deg`,
  };
}

/** Explosion de formes au tap (choix d'Issa 2026-12-10). */
export function useInteractionLancement(
  conteneurRef: RefObject<HTMLDivElement | null>,
  _formesRef: RefObject<(HTMLDivElement | null)[]>,
): InteractionLancement {
  const [explosions, setExplosions] = useState<Explosion[]>([]);
  const prochainId = useRef(0);
  const minuteurs = useRef<number[]>([]);

  // Nettoyage des minuteurs de retrait à la fin du splash.
  useEffect(
    () => () => {
      minuteurs.current.forEach((id) => window.clearTimeout(id));
    },
    [],
  );

  const onPointerDown = useCallback(
    (e: PointerEventReact<HTMLDivElement>) => {
      // Mouvement réduit : aucun effet au tap.
      if (
        typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ) {
        return;
      }
      const conteneur = conteneurRef.current;
      if (!conteneur) return;
      const rect = conteneur.getBoundingClientRect();
      // Coordonnées du tap ; repli au centre du conteneur si elles sont
      // absentes (événement synthétique sans coordonnées).
      const x =
        Number.isFinite(e.clientX) && Number.isFinite(e.clientY)
          ? Math.round(e.clientX - rect.left)
          : Math.round(rect.width / 2);
      const y =
        Number.isFinite(e.clientX) && Number.isFinite(e.clientY)
          ? Math.round(e.clientY - rect.top)
          : Math.round(rect.height / 2);
      const id = ++prochainId.current;
      const explosion: Explosion = {
        id,
        x,
        y,
        eclats: Array.from({ length: NOMBRE_ECLATS }, (_, i) => creerEclat(i)),
      };
      // Chaque tap rapide produit sa propre explosion (plafond : 5).
      setExplosions((actuelles) => [...actuelles.slice(-(MAX_EXPLOSIONS - 1)), explosion]);
      const minuteur = window.setTimeout(() => {
        setExplosions((actuelles) => actuelles.filter((ex) => ex.id !== id));
      }, DUREE_EXPLOSION_MS + MARGE_RETRAIT_MS);
      minuteurs.current.push(minuteur);
    },
    [conteneurRef],
  );

  const effets: ReactNode =
    explosions.length === 0
      ? null
      : explosions.map((ex) => (
          <div
            key={ex.id}
            className="demarrage-explosion"
            style={{ left: ex.x, top: ex.y }}
            data-testid="explosion-lancement"
            aria-hidden="true"
          >
            {ex.eclats.map((eclat) => (
              <span
                key={eclat.id}
                className="demarrage-explosion-forme"
                style={
                  {
                    width: eclat.taille,
                    height: eclat.taille,
                    '--ex': eclat.dx,
                    '--ey': eclat.dy,
                    '--er': eclat.rot,
                  } as CSSProperties
                }
                data-testid="eclat-lancement"
              >
                <span
                  className={`demarrage-forme-interieur ${CLASSE_ECLAT[eclat.forme]}`}
                  style={eclat.forme === 'anneau' ? undefined : { background: eclat.couleur }}
                />
              </span>
            ))}
          </div>
        ));

  return { onPointerDown, effets };
}
