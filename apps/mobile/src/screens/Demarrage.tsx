// ---------------------------------------------------------------------------
// Démarrage — Koroboro Boutiki (v0.9.3, D46)
// ---------------------------------------------------------------------------
// Première ouverture après installation : écran de démarrage (splash) avec
// le logo, puis 3 écrans de présentation sobres et professionnels — ce que
// fait l'app, pour qui, comment ça marche — puis arrivée sur la connexion.
// La présentation n'apparaît qu'une fois (drapeau localStorage) ; elle
// reste re-voyable depuis l'écran de connexion (« Revoir la présentation »).
// Le téléchargement lui-même passe par la page GitHub (hors périmètre) :
// tout ce que l'utilisateur voit dès la première ouverture de l'app
// installée est ici.
// ---------------------------------------------------------------------------

import { useEffect, useRef, useState } from 'react';
import { IconeRole } from './Connexion';
import { useInteractionLancement } from './interaction-lancement';

const CLE_PRESENTATION = 'koroboro-boutiki-presentation-vue-v1';

/** Vrai quand la présentation a déjà été vue (première ouverture faite). */
export function presentationVue(): boolean {
  try {
    return localStorage.getItem(CLE_PRESENTATION) === '1';
  } catch {
    return false;
  }
}

/** Marque la présentation comme vue (ne s'affichera plus au démarrage). */
export function marquerPresentationVue(): void {
  try {
    localStorage.setItem(CLE_PRESENTATION, '1');
  } catch {
    // Stockage indisponible : la présentation s'affichera de nouveau.
  }
}

/** Oublie la présentation (bouton « Revoir la présentation »). */
export function oublierPresentationVue(): void {
  try {
    localStorage.removeItem(CLE_PRESENTATION);
  } catch {
    // Stockage indisponible : rien à oublier.
  }
}

/** Formes flottantes du lancement animé (v0.9.5, prototype approuvé
 *  2026-12-09) : position, taille, forme, couleur, durée / délai /
 *  amplitude de flottement. Les positions sont en % du conteneur, les
 *  formes ne sortent jamais de l'écran. */
type FormeLancement = {
  gauche: string;
  haut: string;
  taille: number;
  forme: 'cercle' | 'carre' | 'triangle' | 'losange' | 'anneau';
  couleur: string;
  duree: string;
  delai: string;
  dx: string;
  rot: string;
};

const FORMES_LANCEMENT: FormeLancement[] = [
  { gauche: '6%', haut: '12%', taille: 44, forme: 'cercle', couleur: '#f59e0b', duree: '9s', delai: '0s', dx: '10px', rot: '10deg' },
  { gauche: '82%', haut: '9%', taille: 34, forme: 'carre', couleur: 'rgba(255,255,255,.85)', duree: '11s', delai: '.8s', dx: '-12px', rot: '-14deg' },
  { gauche: '74%', haut: '30%', taille: 26, forme: 'triangle', couleur: '#dcfce7', duree: '7s', delai: '.4s', dx: '6px', rot: '6deg' },
  { gauche: '12%', haut: '34%', taille: 30, forme: 'losange', couleur: '#fef3c7', duree: '12s', delai: '1.2s', dx: '-8px', rot: '-10deg' },
  { gauche: '86%', haut: '52%', taille: 18, forme: 'cercle', couleur: '#f59e0b', duree: '6s', delai: '.2s', dx: '8px', rot: '0deg' },
  { gauche: '4%', haut: '56%', taille: 22, forme: 'carre', couleur: 'rgba(255,255,255,.7)', duree: '10s', delai: '1.6s', dx: '10px', rot: '12deg' },
  { gauche: '64%', haut: '16%', taille: 14, forme: 'cercle', couleur: '#dcfce7', duree: '8s', delai: '.6s', dx: '-6px', rot: '0deg' },
  { gauche: '26%', haut: '8%', taille: 20, forme: 'triangle', couleur: '#f59e0b', duree: '13s', delai: '2s', dx: '8px', rot: '-8deg' },
  { gauche: '6%', haut: '44%', taille: 40, forme: 'anneau', couleur: '', duree: '10s', delai: '1s', dx: '-10px', rot: '0deg' },
  { gauche: '90%', haut: '70%', taille: 24, forme: 'losange', couleur: 'rgba(255,255,255,.8)', duree: '9s', delai: '.3s', dx: '-8px', rot: '10deg' },
  { gauche: '20%', haut: '74%', taille: 12, forme: 'cercle', couleur: '#fef3c7', duree: '7s', delai: '1.4s', dx: '6px', rot: '0deg' },
  { gauche: '52%', haut: '6%', taille: 16, forme: 'carre', couleur: '#dcfce7', duree: '12s', delai: '.9s', dx: '-10px', rot: '-12deg' },
];

const CLASSE_FORME: Record<FormeLancement['forme'], string> = {
  cercle: 'demarrage-cercle',
  carre: 'demarrage-carre',
  triangle: 'demarrage-triangle',
  losange: 'demarrage-losange',
  anneau: 'demarrage-anneau',
};

/** Écran de démarrage (splash) animé (v0.9.5, prototype approuvé
 *  2026-12-09) : 3 vagues qui défilent, 12 formes flottantes, logo qui se
 *  balance, barre de chargement ambre. Avance automatique au bout de
 *  3,5 s (fondu de sortie 0,6 s) ou avec le bouton « Passer » ; le flux
 *  ensuite est inchangé (présentation à la première ouverture, sinon
 *  connexion). L'interaction au toucher passe par le point de branchement
 *  `useInteractionLancement` (explosion de formes, choix d'Issa 2026-12-10). */
export function EcranSplash({ onTerminer }: { onTerminer: () => void }) {
  const [sortie, setSortie] = useState(false);
  const conteneurRef = useRef<HTMLDivElement>(null);
  const formesRef = useRef<(HTMLDivElement | null)[]>([]);
  const terminerRef = useRef(onTerminer);
  terminerRef.current = onTerminer;
  // Interaction au toucher : point de branchement unique, voir
  // interaction-lancement.tsx (explosion de formes, choix d'Issa).
  const interaction = useInteractionLancement(conteneurRef, formesRef);

  // Avance automatique au bout de 3,5 s : fondu de sortie (0,6 s) puis
  // passage à la présentation.
  useEffect(() => {
    const minuteur = window.setTimeout(() => setSortie(true), 3500);
    return () => window.clearTimeout(minuteur);
  }, []);
  useEffect(() => {
    if (!sortie) return;
    const minuteur = window.setTimeout(() => terminerRef.current(), 600);
    return () => window.clearTimeout(minuteur);
  }, [sortie]);

  return (
    <div
      ref={conteneurRef}
      className={`demarrage${sortie ? ' sortie' : ''}`}
      data-testid="ecran-demarrage"
      role="status"
      aria-label="Démarrage de Koroboro Boutiki"
      onPointerDown={interaction.onPointerDown}
    >
      {/* Vagues : 3 couches, vitesses et sens différents. */}
      <div className="demarrage-vague demarrage-vague-3" data-testid="vague-lancement" aria-hidden="true">
        <svg viewBox="0 0 1200 120" preserveAspectRatio="none">
          <path fill="#dcfce7" d="M0,60 C150,20 300,100 450,60 C600,20 750,100 900,60 C1050,20 1200,100 1200,60 L1200,120 L0,120 Z M1200,60 C1350,20 1500,100 1650,60 C1800,20 1950,100 2100,60 C2250,20 2400,100 2400,60 L2400,120 L1200,120 Z" />
        </svg>
      </div>
      <div className="demarrage-vague demarrage-vague-2" data-testid="vague-lancement" aria-hidden="true">
        <svg viewBox="0 0 1200 120" preserveAspectRatio="none">
          <path fill="#f59e0b" d="M0,70 C180,30 320,105 480,70 C640,35 780,105 960,70 C1080,40 1140,95 1200,70 L1200,120 L0,120 Z M1200,70 C1380,30 1520,105 1680,70 C1840,35 1980,105 2160,70 C2280,40 2340,95 2400,70 L2400,120 L1200,120 Z" />
        </svg>
      </div>
      <div className="demarrage-vague demarrage-vague-1" data-testid="vague-lancement" aria-hidden="true">
        <svg viewBox="0 0 1200 120" preserveAspectRatio="none">
          <path fill="#16a34a" d="M0,55 C160,15 320,95 480,55 C640,15 800,95 960,55 C1080,25 1140,85 1200,55 L1200,120 L0,120 Z M1200,55 C1360,15 1520,95 1680,55 C1840,15 2000,95 2160,55 C2280,25 2340,85 2400,55 L2400,120 L1200,120 Z" />
        </svg>
      </div>
      {/* Formes flottantes : cercles, carrés arrondis, triangles, losanges, anneaux. */}
      {FORMES_LANCEMENT.map((f, i) => (
        <div
          key={i}
          ref={(el) => {
            formesRef.current[i] = el;
          }}
          className="demarrage-forme"
          style={
            {
              left: f.gauche,
              top: f.haut,
              width: f.taille,
              height: f.taille,
              '--d': f.duree,
              '--dl': f.delai,
              '--dx': f.dx,
              '--rot': f.rot,
            } as React.CSSProperties
          }
          data-testid="forme-lancement"
          aria-hidden="true"
        >
          <span
            className={`demarrage-forme-interieur ${CLASSE_FORME[f.forme]}`}
            style={f.forme === 'anneau' ? undefined : { background: f.couleur }}
          />
        </div>
      ))}
      {/* Effets de l'interaction au toucher (explosion de formes —
          voir interaction-lancement.tsx). */}
      {interaction.effets}
      <button type="button" className="demarrage-passer" onClick={() => setSortie(true)} onPointerDown={(e) => e.stopPropagation()}>
        Passer
      </button>
      <div className="demarrage-contenu">
        <div className="demarrage-logo">
          <img src="/logo-koroboro-boutiki.png" alt="Logo Koroboro Boutiki — Approvisionnement et gestion" />
        </div>
        <p className="demarrage-nom">Koroboro Boutiki</p>
        <p className="demarrage-slogan">Une seule source pour approvisionner les boutiques de quartier.</p>
        <p className="demarrage-chargement">
          <span className="demarrage-barre" aria-hidden="true">
            <span />
          </span>
          Chargement…
        </p>
      </div>
    </div>
  );
}

const ECRANS_PRESENTATION = [
  {
    id: 'approvisionner',
    icone: 'boutique' as const,
    titre: 'Une seule source pour approvisionner les boutiques',
    texte: 'Commandez riz, huile, sucre et tous les produits du quotidien auprès d’une seule source, sans vous déplacer. Une commande groupée, une livraison, un seul suivi.',
  },
  {
    id: 'pour-qui',
    icone: 'livreur' as const,
    titre: 'Pour les boutiques, les livreurs et l’admin',
    texte: 'Boutiquiers, livreurs, animateurs et admin : chacun son espace, simple et en français. Chacun voit ce qui le concerne, rien de plus.',
  },
  {
    id: 'comment-ca-marche',
    icone: 'admin' as const,
    titre: 'Comment ça marche',
    texte: 'Créez votre compte, l’admin vérifie votre demande, puis connectez-vous avec votre numéro de téléphone et votre code personnel. L’app fonctionne aussi hors ligne.',
  },
];

/** Écrans de présentation (3 max) : ce que fait l'app, pour qui, comment
 *  ça marche. « Passer » saute la présentation ; « Commencer » arrive
 *  sur la connexion. */
export function EcranPresentation({
  onTerminer,
}: {
  onTerminer: () => void;
}) {
  const [index, setIndex] = useState(0);
  const ecran = ECRANS_PRESENTATION[index];
  const dernier = index === ECRANS_PRESENTATION.length - 1;

  return (
    <div className="page presentation" data-testid="presentation">
      <button type="button" className="btn-lien presentation-passer" onClick={onTerminer}>
        Passer
      </button>
      <div className="presentation-contenu">
        <div className="presentation-icone" aria-hidden="true">
          <IconeRole role={ecran.icone} />
        </div>
        <h1>{ecran.titre}</h1>
        <p className="etiquette presentation-texte">{ecran.texte}</p>
      </div>
      <div className="presentation-points" role="group" aria-label={`Écran ${index + 1} sur ${ECRANS_PRESENTATION.length}`}>
        {ECRANS_PRESENTATION.map((e, i) => (
          <button
            key={e.id}
            type="button"
            className="point-navigation"
            aria-label={`Aller à l’écran ${i + 1} sur ${ECRANS_PRESENTATION.length}`}
            aria-current={i === index ? 'step' : undefined}
            onClick={() => setIndex(i)}
          >
            <span className={`presentation-point ${i === index ? 'presentation-point-actif' : ''}`} aria-hidden="true" />
          </button>
        ))}
      </div>
      <button
        type="button"
        className="btn btn-primaire presentation-suivant"
        onClick={() => {
          if (dernier) onTerminer();
          else setIndex(index + 1);
        }}
      >
        {dernier ? 'Commencer' : 'Suivant'}
      </button>
    </div>
  );
}
