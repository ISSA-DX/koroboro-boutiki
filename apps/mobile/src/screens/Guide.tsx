// ---------------------------------------------------------------------------
// Guide de première ouverture, par rôle — Koroboro Boutiki (v0.3.0)
// ---------------------------------------------------------------------------
// 3 écrans courts par rôle, gros texte, navigation Suivant / Précédent +
// pastilles. Affiché une fois par rôle (clé localStorage
// 'koroboro-boutiki-guide-vu-v1'), re-voyable depuis le menu / l'accueil.
// ---------------------------------------------------------------------------

import { useState } from 'react';
import type { Role } from '../data/seed';
import { HeroConnexion } from './Connexion';

export const CLE_GUIDE_VU = 'koroboro-boutiki-guide-vu-v1';

export function guideVu(role: Role): boolean {
  try {
    const vus = JSON.parse(localStorage.getItem(CLE_GUIDE_VU) ?? '[]') as string[];
    return vus.includes(role);
  } catch {
    return false;
  }
}

export function marquerGuideVu(role: Role): void {
  try {
    const vus = JSON.parse(localStorage.getItem(CLE_GUIDE_VU) ?? '[]') as string[];
    if (!vus.includes(role)) localStorage.setItem(CLE_GUIDE_VU, JSON.stringify([...vus, role]));
  } catch {
    // Stockage indisponible : le guide s'affichera à nouveau.
  }
}

export function oublierGuideVu(role: Role): void {
  try {
    const vus = JSON.parse(localStorage.getItem(CLE_GUIDE_VU) ?? '[]') as string[];
    localStorage.setItem(CLE_GUIDE_VU, JSON.stringify(vus.filter((r) => r !== role)));
  } catch {
    // Rien à faire.
  }
}

interface EtapeGuide {
  titre: string;
  texte: string;
  icone: 'tableau' | 'stock' | 'fleche' | 'grille' | 'camion' | 'crayon' | 'coche' | 'alerte';
  /** Règle mise en avant sous le texte (ex. mobile money) — bandeau séparé. */
  bandeau?: string;
}

/** Icônes SVG trait simple (DESIGN-SYSTEM §7) : pas d'emoji, pas de glyphe
 *  texte — le rendu est identique sur Android et iOS. */
function IconeGuide({ nom }: { nom: EtapeGuide['icone'] }) {
  const commun = {
    width: 72,
    height: 72,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: '#14532d',
    strokeWidth: 1.6,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
  };
  if (nom === 'tableau') {
    return (
      <svg {...commun}>
        <rect x="3" y="3" width="18" height="18" rx="3" />
        <path d="M3 9h18M9 9v12" />
      </svg>
    );
  }
  if (nom === 'stock') {
    return (
      <svg {...commun}>
        <path d="M4 20V10M10 20V4M16 20v-8M22 20H2" />
      </svg>
    );
  }
  if (nom === 'fleche') {
    return (
      <svg {...commun}>
        <path d="M4 12h16M13 5l7 7-7 7" />
      </svg>
    );
  }
  if (nom === 'grille') {
    return (
      <svg {...commun}>
        <rect x="3" y="3" width="8" height="8" rx="2" />
        <rect x="13" y="3" width="8" height="8" rx="2" />
        <rect x="3" y="13" width="8" height="8" rx="2" />
        <rect x="13" y="13" width="8" height="8" rx="2" />
      </svg>
    );
  }
  if (nom === 'camion') {
    return (
      <svg {...commun}>
        <path d="M1 7h13v10H1zM14 10h4l3 3v4h-7z" />
        <circle cx="6" cy="18" r="1.8" />
        <circle cx="17" cy="18" r="1.8" />
      </svg>
    );
  }
  if (nom === 'crayon') {
    return (
      <svg {...commun}>
        <path d="M17 3l4 4L8 20l-5 1 1-5L17 3z" />
      </svg>
    );
  }
  if (nom === 'coche') {
    return (
      <svg {...commun}>
        <circle cx="12" cy="12" r="9" />
        <path d="M8 12.5l2.5 2.5L16 9.5" />
      </svg>
    );
  }
  return (
    <svg {...commun}>
      <path d="M12 3L2 20h20L12 3z" />
      <path d="M12 10v4M12 17.5v.5" />
    </svg>
  );
}

const ETAPES: Record<'admin' | 'boutiquier' | 'livreur' | 'animateur', EtapeGuide[]> = {
  admin: [
    {
      titre: 'Votre tableau de bord',
      texte: 'Une carte par boutique : stock, commandes, ventes et crédit. Vous voyez tout le réseau en un coup d’œil.',
      icone: 'tableau',
    },
    {
      titre: 'Voir le stock de chaque boutique',
      texte: 'Les quantités et les pastilles vertes, ambres ou rouges — avec le mot écrit, jamais la couleur seule. Une boutique sans stock déclaré n’affiche aucune alerte inventée.',
      icone: 'stock',
    },
    {
      titre: 'Allouer des produits',
      texte: 'Depuis la carte d’une boutique, choisissez les quantités : elles deviennent une livraison prévue que le livreur voit dans sa tournée.',
      icone: 'fleche',
    },
  ],
  boutiquier: [
    {
      titre: 'Commander au catalogue',
      texte: 'Cherchez un produit, choisissez la quantité, envoyez : 3 gestes pour commander. Commande minimale 20 000 FCFA (EXEMPLE).',
      icone: 'grille',
    },
    {
      titre: 'Suivre votre stock et recevoir une livraison',
      texte: 'Les alertes vous disent quoi commander. Quand la livraison arrive, confirmez la réception : votre stock se met à jour tout seul.',
      icone: 'camion',
    },
    {
      titre: 'Gérer votre crédit clients',
      texte: 'Votre cahier de crédit est 100 % privé. Enregistrez un remboursement partiel ou envoyez un rappel WhatsApp (données EXEMPLE).',
      icone: 'crayon',
    },
  ],
  // v0.6.0 : le livreur a son guide — terrain, une action à la fois.
  livreur: [
    {
      titre: 'Votre tournée du jour',
      texte: 'Les arrêts dans l’ordre, avec l’adresse et le téléphone de chaque boutique. Touchez un arrêt pour ouvrir son détail. Tout reste visible hors ligne.',
      icone: 'camion',
    },
    {
      titre: 'Livrer et encaisser',
      texte: 'Vérifiez chaque produit (Livré, Manquant ou Endommagé), touchez « Le boutiquier a reçu », puis confirmez l’encaissement.',
      icone: 'coche',
      bandeau: 'Les commandes payées par mobile money sont déjà payées : rien à encaisser.',
    },
    {
      titre: 'Signaler un problème',
      texte: 'Boutique fermée, produit manquant : le signalement part à l’admin et la tournée continue. En fin de journée, remettez les espèces à l’admin depuis l’onglet « Caisse ».',
      icone: 'alerte',
    },
  ],
  // v0.9.4 (audit C §8.2) : l'animateur a enfin son guide — 3 étapes.
  animateur: [
    {
      titre: 'Votre quartier, vos boutiques',
      texte: 'Vous suivez les boutiques de Kalaban Coura : visites du jour, boutiques sans commande, alertes de rupture. Vous ne voyez que votre quartier.',
      icone: 'tableau',
    },
    {
      titre: 'Visiter et diagnostiquer',
      texte: 'Chez la boutique, notez ce qui a été vu, fait et convenu, puis cochez ce qui manque : stock, prix, crédit, local ou autre. Le diagnostic part à l’admin.',
      icone: 'crayon',
    },
    {
      titre: 'Aider sans commander à la place',
      texte: 'Accompagnez le boutiquier dans sa commande, vérifiez le total ensemble : c’est toujours lui qui confirme, jamais vous.',
      icone: 'fleche',
    },
  ],
};

export function GuideRole({ role, onTerminer }: { role: 'admin' | 'boutiquier' | 'livreur' | 'animateur'; onTerminer: () => void }) {
  const etapes = ETAPES[role];
  const [index, setIndex] = useState(0);
  const etape = etapes[index];
  const dernier = index === etapes.length - 1;

  return (
    <div className="page guide">
      <HeroConnexion />
      <div className="guide-carte">
        <div className="guide-etape-entete">
          <span className="guide-etape-numero" aria-hidden="true">
            {index + 1}
          </span>
          <IconeGuide nom={etape.icone} />
        </div>
        <h1>{etape.titre}</h1>
        <p className="guide-texte">{etape.texte}</p>
        {etape.bandeau && <div className="bandeau-info">{etape.bandeau}</div>}
        <div className="guide-points" aria-label={`Écran ${index + 1} sur ${etapes.length}`}>
          {etapes.map((_, i) => (
            <button
              key={i}
              type="button"
              className="point-navigation"
              aria-label={`Aller à l’étape ${i + 1} sur ${etapes.length}`}
              aria-current={i === index ? 'step' : undefined}
              onClick={() => setIndex(i)}
            >
              <span className={`guide-point ${i === index ? 'guide-point-actif' : ''}`} />
            </button>
          ))}
        </div>
        <div className="guide-actions">
          {index > 0 && (
            <button type="button" className="btn btn-secondaire" onClick={() => setIndex(index - 1)}>
              Précédent
            </button>
          )}
          {!dernier ? (
            <button type="button" className="btn btn-primaire" onClick={() => setIndex(index + 1)}>
              Suivant
            </button>
          ) : (
            <button type="button" className="btn btn-primaire" onClick={onTerminer}>
              Commencer
            </button>
          )}
          <button type="button" className="btn-lien" onClick={onTerminer}>
            Passer le guide
          </button>
        </div>
        <p className="etiquette">
          Écran {index + 1} sur {etapes.length} · Vous pourrez revoir ce guide{' '}
          {role === 'admin'
            ? 'depuis le menu'
            : role === 'boutiquier'
              ? 'depuis Ma boutique'
              : 'depuis l’onglet File'}
          .
        </p>
      </div>
    </div>
  );
}
