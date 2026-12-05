// ---------------------------------------------------------------------------
// Guide de première ouverture, par rôle — Koroboro Boutiki (v0.3.0)
// ---------------------------------------------------------------------------
// 3 écrans courts par rôle, gros texte, navigation Suivant / Précédent +
// pastilles. Affiché une fois par rôle (clé localStorage
// 'koroboro-boutiki-guide-vu-v1'), re-voyable depuis le menu / l'accueil.
// ---------------------------------------------------------------------------

import { useState } from 'react';
import type { Role } from '../data/seed';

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
  icone: string;
}

const ETAPES: Record<'admin' | 'boutiquier', EtapeGuide[]> = {
  admin: [
    {
      titre: 'Votre tableau de bord',
      texte: 'Une carte par boutique : stock, commandes, ventes et crédit. Vous voyez tout le réseau en un coup d’œil.',
      icone: '▦',
    },
    {
      titre: 'Voir le stock de chaque boutique',
      texte: 'Les quantités et les pastilles vertes, ambres ou rouges — avec le mot écrit, jamais la couleur seule. Une boutique sans stock déclaré n’affiche aucune alerte inventée.',
      icone: '●',
    },
    {
      titre: 'Allouer des produits',
      texte: 'Depuis la carte d’une boutique, choisissez les quantités : elles deviennent une livraison prévue que le livreur voit dans sa tournée.',
      icone: '➤',
    },
  ],
  boutiquier: [
    {
      titre: 'Commander au catalogue',
      texte: 'Cherchez un produit, choisissez la quantité, envoyez : 3 gestes pour commander. Commande minimale 20 000 FCFA (EXEMPLE).',
      icone: '▦',
    },
    {
      titre: 'Suivre votre stock et recevoir une livraison',
      texte: 'Les alertes vous disent quoi commander. Quand la livraison arrive, confirmez la réception : votre stock se met à jour tout seul.',
      icone: '✓',
    },
    {
      titre: 'Gérer votre crédit clients',
      texte: 'Votre cahier de crédit est 100 % privé. Enregistrez un remboursement partiel ou envoyez un rappel WhatsApp (données EXEMPLE).',
      icone: '✎',
    },
  ],
};

export function GuideRole({ role, onTerminer }: { role: 'admin' | 'boutiquier'; onTerminer: () => void }) {
  const etapes = ETAPES[role];
  const [index, setIndex] = useState(0);
  const etape = etapes[index];
  const dernier = index === etapes.length - 1;

  return (
    <div className="page guide" style={{ textAlign: 'center', paddingTop: 32 }}>
      <img
        src="/logo-koroboro-boutiki.png"
        alt="Logo Koroboro Boutiki"
        style={{ width: 160, maxWidth: '60%', margin: '0 auto', borderRadius: 16 }}
      />
      <div style={{ fontSize: 56, margin: '24px 0 8px' }} aria-hidden="true">
        {etape.icone}
      </div>
      <h1 style={{ fontSize: 28 }}>{etape.titre}</h1>
      <p style={{ fontSize: 19, lineHeight: 1.5 }}>{etape.texte}</p>
      <div style={{ display: 'flex', gap: 8, justifyContent: 'center', margin: '24px 0' }} aria-label={`Écran ${index + 1} sur ${etapes.length}`}>
        {etapes.map((_, i) => (
          <span
            key={i}
            style={{
              width: 12,
              height: 12,
              borderRadius: '50%',
              background: i === index ? '#14532d' : '#d9d9d9',
              display: 'inline-block',
            }}
          />
        ))}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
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
        <button type="button" className="btn btn-secondaire" onClick={onTerminer}>
          Passer le guide
        </button>
      </div>
      <p className="etiquette" style={{ marginTop: 16 }}>
        Écran {index + 1} sur {etapes.length} · Vous pourrez revoir ce guide depuis le menu.
      </p>
    </div>
  );
}
