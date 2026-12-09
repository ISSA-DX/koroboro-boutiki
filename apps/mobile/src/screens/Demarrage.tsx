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

import { useState } from 'react';
import { IconeRole } from './Connexion';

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

/** Écran de démarrage (splash) : logo, nom, slogan, indicateur de
 *  chargement. Affiché brièvement à la première ouverture. */
export function EcranSplash() {
  return (
    <div className="demarrage" data-testid="ecran-demarrage" role="status" aria-label="Démarrage de Koroboro Boutiki">
      <div className="demarrage-logo">
        <img src="/logo-koroboro-boutiki.png" alt="Logo Koroboro Boutiki — Approvisionnement et gestion" />
      </div>
      <p className="demarrage-nom">Koroboro Boutiki</p>
      <p className="demarrage-slogan">Une seule source pour approvisionner les boutiques de quartier.</p>
      <p className="demarrage-chargement">
        <span className="demarrage-spinner" aria-hidden="true" />
        Chargement…
      </p>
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
