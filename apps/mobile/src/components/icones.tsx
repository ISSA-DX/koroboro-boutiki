/** Système d'icônes SVG partagé (0.9.4, passe « icons et UI/UX »).
 *  Une seule source de vérité pour toutes les icônes de l'app : trait simple,
 *  viewBox 24×24, stroke="currentColor", stroke-width 2, extrémités rondes —
 *  le même langage que `IconeNav` (App.tsx), `IconeAction` (Boutiquier.tsx)
 *  et `IconeGuide` (Guide.tsx), dont plusieurs chemins sont repris ici.
 *  Rendu identique sur Android et iOS : aucun glyphe texte, aucun emoji.
 *  `taille` par défaut 24 px ; `aria-hidden`, le libellé accessible reste
 *  sur le bouton / l'élément qui porte l'icône. */
export type NomIcone =
  | 'plus'
  | 'moins'
  | 'coche'
  | 'croix'
  | 'chevron-droit'
  | 'chevron-haut'
  | 'chevron-bas'
  | 'fleche-gauche'
  | 'fleche-droit'
  | 'alerte'
  | 'maison'
  | 'grille'
  | 'liste'
  | 'crayon'
  | 'colis'
  | 'ecart'
  | 'hausse'
  | 'baisse'
  | 'stable'
  | 'losange'
  | 'camion'
  | 'caisse'
  | 'tableau'
  | 'stock';

export function Icone({ nom, taille = 24 }: { nom: NomIcone; taille?: number }) {
  const commun = {
    viewBox: '0 0 24 24',
    width: taille,
    height: taille,
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
    focusable: false,
  };
  switch (nom) {
    case 'plus':
      return (
        <svg {...commun}>
          <path d="M12 5v14M5 12h14" />
        </svg>
      );
    case 'moins':
      return (
        <svg {...commun}>
          <path d="M5 12h14" />
        </svg>
      );
    case 'coche':
      return (
        <svg {...commun}>
          <path d="M4 12.5l5 5L20 6.5" />
        </svg>
      );
    case 'croix':
      return (
        <svg {...commun}>
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      );
    case 'chevron-droit':
      return (
        <svg {...commun}>
          <path d="M9 5l7 7-7 7" />
        </svg>
      );
    case 'chevron-haut':
      return (
        <svg {...commun}>
          <path d="M5 15l7-7 7 7" />
        </svg>
      );
    case 'chevron-bas':
      return (
        <svg {...commun}>
          <path d="M5 9l7 7 7-7" />
        </svg>
      );
    case 'fleche-gauche':
      return (
        <svg {...commun}>
          <path d="M19 12H5M11 5l-7 7 7 7" />
        </svg>
      );
    case 'fleche-droit':
      return (
        <svg {...commun}>
          <path d="M4 12h16M13 5l7 7-7 7" />
        </svg>
      );
    case 'alerte':
      return (
        <svg {...commun}>
          <path d="M12 3L2 20h20L12 3z" />
          <path d="M12 10v4M12 17.5v.5" />
        </svg>
      );
    case 'maison':
      return (
        <svg {...commun}>
          <path d="M3 11l9-8 9 8" />
          <path d="M5 10v10h14V10" />
        </svg>
      );
    case 'grille':
      return (
        <svg {...commun}>
          <rect x="3" y="3" width="8" height="8" rx="1.5" />
          <rect x="13" y="3" width="8" height="8" rx="1.5" />
          <rect x="3" y="13" width="8" height="8" rx="1.5" />
          <rect x="13" y="13" width="8" height="8" rx="1.5" />
        </svg>
      );
    case 'liste':
      return (
        <svg {...commun}>
          <path d="M8 6h13M8 12h13M8 18h13" />
          <circle cx="3.5" cy="6" r="1" fill="currentColor" stroke="none" />
          <circle cx="3.5" cy="12" r="1" fill="currentColor" stroke="none" />
          <circle cx="3.5" cy="18" r="1" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'crayon':
      return (
        <svg {...commun}>
          <path d="M17 3l4 4L8 20l-5 1 1-5L17 3z" />
        </svg>
      );
    case 'colis':
      return (
        <svg {...commun}>
          <path d="M3 8l9-5 9 5v8l-9 5-9-5V8z" />
          <path d="M3 8l9 5 9-5M12 13v8" />
        </svg>
      );
    case 'ecart':
      return (
        <svg {...commun}>
          <path d="M6 9h12M6 15h12M4 4l16 16" />
        </svg>
      );
    case 'hausse':
      return (
        <svg {...commun}>
          <path d="M3 17l6-6 4 4 8-8" />
          <path d="M15 7h6v6" />
        </svg>
      );
    case 'baisse':
      return (
        <svg {...commun}>
          <path d="M3 7l6 6 4-4 8 8" />
          <path d="M15 17h6v-6" />
        </svg>
      );
    case 'stable':
      return (
        <svg {...commun}>
          <path d="M4 12h16M8 8l-4 4 4 4M16 8l4 4-4 4" />
        </svg>
      );
    case 'losange':
      return (
        <svg viewBox="0 0 24 24" width={taille} height={taille} aria-hidden="true" focusable={false}>
          <path d="M12 4l8 8-8 8-8-8z" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'camion':
      return (
        <svg {...commun}>
          <path d="M1 7h13v10H1zM14 10h4l3 3v4h-7z" />
          <circle cx="6" cy="18" r="1.8" />
          <circle cx="17" cy="18" r="1.8" />
        </svg>
      );
    case 'caisse':
      return (
        <svg {...commun}>
          <rect x="2" y="6" width="20" height="14" rx="3" />
          <path d="M2 10h20M16 15h2" />
        </svg>
      );
    case 'tableau':
      return (
        <svg {...commun}>
          <rect x="3" y="3" width="18" height="18" rx="3" />
          <path d="M3 9h18M9 9v12" />
        </svg>
      );
    case 'stock':
      return (
        <svg {...commun}>
          <path d="M4 20V10M10 20V4M16 20v-8M22 20H2" />
        </svg>
      );
  }
}

/** Point de statut (pastille de couleur) : rond CSS, pas un glyphe « ● ».
 *  La couleur vient du parent (`background: currentColor`) — l'élément qui
 *  l'entoure porte déjà la couleur (légende colorée, `statut-en-ligne`, etc.).
 *  Ne jamais mettre de texte dans ce rond : le mot (« En ligne », « En stock »)
 *  est écrit à côté, jamais la couleur seule. */
export function PointStatut() {
  return <span className="point-statut" aria-hidden="true" />;
}
