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
  | 'stock'
  | 'hamburger'
  | 'pourcent'
  | 'cloche'
  | 'carte'
  | 'utilisateur'
  | 'oeil'
  | 'telephone'
  | 'historique'
  | 'file'
  | 'quartier'
  | 'visites'
  | 'etiquette'
  | 'boutique'
  | 'menu-points'
  | 'route';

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
    /* --- 0.9.5 : icônes du tiroir hamburger (maquettes approuvées) ---------
       Chemins repris des définitions SVG des maquettes (même langage :
       trait simple, viewBox 24×24). Le hamburger garde son trait 2,4
       comme dans la maquette ; `menu-points` est plein comme `losange`. */
    case 'hamburger':
      return (
        <svg
          viewBox="0 0 24 24"
          width={taille}
          height={taille}
          fill="none"
          stroke="currentColor"
          strokeWidth={2.4}
          strokeLinecap="round"
          aria-hidden="true"
          focusable={false}
        >
          <path d="M4 6.5h16M4 12h16M4 17.5h16" />
        </svg>
      );
    case 'pourcent':
      return (
        <svg {...commun}>
          <path d="M19 5L5 19" />
          <circle cx="7.5" cy="7.5" r="2.5" />
          <circle cx="16.5" cy="16.5" r="2.5" />
        </svg>
      );
    case 'cloche':
      return (
        <svg {...commun}>
          <path d="M18 9a6 6 0 1 0-12 0c0 6-2.5 7-2.5 7h17S18 15 18 9" />
          <path d="M10 20a2.2 2.2 0 0 0 4 0" />
        </svg>
      );
    case 'carte':
      return (
        <svg {...commun}>
          <rect x="2" y="6" width="20" height="13" rx="2" />
          <path d="M6 12h4" />
        </svg>
      );
    case 'utilisateur':
      return (
        <svg {...commun}>
          <circle cx="12" cy="8" r="4" />
          <path d="M4 21c1.5-3.5 4.5-5 8-5s6.5 1.5 8 5" />
        </svg>
      );
    case 'oeil':
      return (
        <svg {...commun}>
          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" />
          <circle cx="12" cy="12" r="3" />
        </svg>
      );
    case 'telephone':
      return (
        <svg {...commun}>
          <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.13.96.36 1.9.7 2.8a2 2 0 0 1-.45 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.45c.9.34 1.84.57 2.8.7A2 2 0 0 1 22 16.9z" />
        </svg>
      );
    case 'historique':
      return (
        <svg {...commun}>
          <path d="M3 12a9 9 0 1 0 3-6.7" />
          <path d="M3 4v5h5" />
          <path d="M12 7v5l3.5 2" />
        </svg>
      );
    case 'file':
      return (
        <svg {...commun}>
          <path d="M21 12a9 9 0 1 1-2.6-6.4" />
          <path d="M21 3v6h-6" />
        </svg>
      );
    case 'quartier':
      return (
        <svg {...commun}>
          <path d="M12 21s-7-5.5-7-11a7 7 0 0 1 14 0c0 5.5-7 11-7 11z" />
          <circle cx="12" cy="10" r="2.5" />
        </svg>
      );
    case 'visites':
      return (
        <svg {...commun}>
          <rect x="5" y="4" width="14" height="17" rx="2" />
          <path d="M9 4a3 3 0 0 1 6 0" />
          <path d="M9 13l2 2 4-4" />
        </svg>
      );
    case 'etiquette':
      return (
        <svg {...commun}>
          <path d="M20.6 13.4L11 3.8A2 2 0 0 0 9.6 3.2H4a1 1 0 0 0-1 1v5.6c0 .5.2 1 .6 1.4l9.6 9.6a2 2 0 0 0 2.8 0l4.6-4.6a2 2 0 0 0 0-2.8z" />
          <circle cx="7.5" cy="7.5" r="1.2" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'boutique':
      return (
        <svg {...commun}>
          <path d="M4 10v11h16V10" />
          <path d="M3 6l1.5-3h15L21 6a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0z" />
          <path d="M9 21v-6h6v6" />
        </svg>
      );
    case 'menu-points':
      return (
        <svg viewBox="0 0 24 24" width={taille} height={taille} fill="currentColor" aria-hidden="true" focusable={false}>
          <circle cx="12" cy="5" r="1.8" />
          <circle cx="12" cy="12" r="1.8" />
          <circle cx="12" cy="19" r="1.8" />
        </svg>
      );
    case 'route':
      return (
        <svg {...commun}>
          <circle cx="6" cy="19" r="2.5" />
          <circle cx="18" cy="5" r="2.5" />
          <path d="M8.5 19H15a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h6.5" />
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
