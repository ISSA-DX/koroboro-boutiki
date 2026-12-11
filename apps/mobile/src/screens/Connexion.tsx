// ---------------------------------------------------------------------------
// Connexion — Koroboro Boutiki (v0.9.4, design v3 « connexion pro »)
// ---------------------------------------------------------------------------
// Design v3 (D46) : la connexion ressemble à une vraie app — hero avec le
// logo, cartes de rôle avec icône SVG + description, indicateur d'étape,
// carte de formulaire, pastille de statut réseau, états de chargement.
// La logique ne change PAS :
//   - Admin : e-mail professionnel UNIQUEMENT (un numéro est refusé).
//   - Boutique : téléphone OU e-mail personnel.
//   - Livreur / Animateur : téléphone UNIQUEMENT (flux existant).
// Un compte = une personne = un rôle (CDC §7.3). En développement, le code
// personnel est 1234 pour les comptes de test (documenté, EXEMPLE).
// Après la connexion, le boutiquier ouvre directement SA boutique.
// Aucun numéro réel, aucune clé, aucune URL d'API : tout est local et
// étiqueté EXEMPLE. Les demandes d'inscription (D46) s'affichent côté
// connexion avec leur statut (en attente / refusée avec motif).
// ---------------------------------------------------------------------------

import { useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import {
  CODE_DEV,
  COMPTES_TEST,
  estEmail,
  normaliserEmail,
  normaliserTelephone,
} from '../data/seed';
import type { Role } from '../data/seed';
import type { useMagasin } from '../lib/store';
import { ErreurApi } from '../lib/api';
import { demoAutorisee } from '../lib/demo';
import { Icone, PointStatut } from '../components/icones';
import {
  roleDeSession,
  verifierCode as verifierCodeServeur,
  verifierCodeEmail,
  type SessionMobile,
} from '../lib/auth';

type Magasin = ReturnType<typeof useMagasin>;

export type ChoixEntree = 'admin' | 'boutique' | 'livreur' | 'animateur' | 'inscription';

export const ERREUR_ADMIN_TELEPHONE =
  'La connexion admin se fait par e-mail professionnel uniquement. Utilisez l’e-mail de l’entreprise.';
export const ERREUR_TERRAIN_EMAIL = 'Ce compte se connecte par numéro de téléphone.';
/** Message affiché quand le numéro correspond à une demande d'inscription
 *  encore en attente de vérification par l'admin (v0.9.3, D46). */
export const ERREUR_COMPTE_EN_ATTENTE = 'Votre compte est en attente de vérification par l’admin.';

/** Vérification du code : serveur d'abord quand on est en ligne
 *  (session + code, token 7 jours), repli démo locale hors ligne
 *  (code de test 1234, EXEMPLE). Renvoie un message d'erreur, ou null
 *  quand la connexion a réussi. Les règles par rôle sont appliquées ici
 *  ET côté serveur (qui renvoie une 4xx dont le message est affiché). */
async function verifierCodePartage(opts: {
  magasin: Magasin;
  methode: 'telephone' | 'email';
  identifiant: string;
  code: string;
  /** Code attendu en repli démo : le code personnel du compte quand il
   *  en a un (livreurs, v0.9.1, D42), sinon le code de démonstration. */
  codeAttendu?: string;
  /** Peut renvoyer un message d'erreur (ex. compte sans boutique). */
  onServeur: (session: SessionMobile, role: Role) => string | null | void;
  onDemo: () => string | null | void;
}): Promise<string | null> {
  if (opts.magasin.enLigne) {
    try {
      const session =
        opts.methode === 'email'
          ? await verifierCodeEmail(opts.identifiant, opts.code)
          : await verifierCodeServeur(opts.identifiant, opts.code);
      const role = roleDeSession(session);
      if (!role) return 'Rôle inconnu pour ce compte.';
      if (role === 'admin' && opts.methode !== 'email') return ERREUR_ADMIN_TELEPHONE;
      if ((role === 'livreur' || role === 'animateur') && opts.methode !== 'telephone') {
        return ERREUR_TERRAIN_EMAIL;
      }
      return opts.onServeur(session, role) ?? null;
    } catch (e) {
      // Serveur injoignable ou en erreur (réseau coupé, 5xx, réponse
      // inutilisable) -> repli démo locale ci-dessous. Une 4xx (401 code
      // faux, ou règle de rôle refusée par le serveur) affiche son message.
      if (e instanceof ErreurApi && e.statut !== 0 && e.statut < 500) {
        return e instanceof Error ? e.message : 'Identifiant ou code incorrect.';
      }
    }
  }
  // v0.9.0 (D37) : quand un serveur est configuré, le repli démo locale
  // (code 1234) est interdit — sinon n'importe qui ouvrirait n'importe
  // quel rôle hors ligne avec le code public, serveur hébergé ou pas.
  if (!demoAutorisee()) {
    return 'Serveur injoignable — vérifiez votre connexion internet, puis réessayez.';
  }
  if (opts.code.trim() !== (opts.codeAttendu ?? CODE_DEV)) {
    // Un code personnel n'est jamais révélé dans le message d'erreur :
    // on dit seulement qu'il est incorrect.
    return opts.codeAttendu
      ? 'Code incorrect. Vérifiez votre code personnel.'
      : `Code incorrect. En démonstration, le code personnel est ${CODE_DEV} (EXEMPLE).`;
  }
  return opts.onDemo() ?? null;
}

const ERREUR_SANS_BOUTIQUE =
  'Ce compte boutiquier n’est rattaché à aucune boutique. Contactez l’équipe Koroboro Boutiki.';

/** Statut d'une demande d'inscription pour un numéro donné : le message à
 *  afficher à la place de « numéro inconnu » quand le numéro correspond à
 *  une demande en attente ou refusée (v0.9.3, D46). Null quand il n'y a
 *  pas de demande (ou qu'elle a été approuvée — le compte existe alors). */
function messageStatutDemande(magasin: Magasin, telephoneLocal: string): string | null {
  const demande = magasin.etat.demandesInscription.find((d) => d.telephoneLocal === telephoneLocal);
  if (!demande) return null;
  if (demande.statut === 'en_attente') return ERREUR_COMPTE_EN_ATTENTE;
  if (demande.statut === 'refusee') {
    return `Votre demande d’inscription a été refusée : ${demande.motifRefus ?? 'sans motif précisé'}.`;
  }
  return null;
}

/* --- Icônes SVG des rôles (design v3) : trait simple, pas d'emoji,
   même langage que les icônes du guide et des compteurs v3. --- */
export function IconeRole({ role }: { role: 'admin' | 'boutique' | 'livreur' | 'animateur' }) {
  const commun = {
    width: 28,
    height: 28,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
  };
  if (role === 'admin') {
    return (
      <svg {...commun}>
        <path d="M12 3l7 3v5c0 5-3.5 8-7 9-3.5-1-7-4-7-9V6l7-3z" />
        <path d="M9 12l2 2 4-4" />
      </svg>
    );
  }
  if (role === 'boutique') {
    return (
      <svg {...commun}>
        <path d="M4 9l1-4h14l1 4M4 9v11h16V9M4 9h16" />
        <path d="M9 20v-6h6v6" />
      </svg>
    );
  }
  if (role === 'livreur') {
    return (
      <svg {...commun}>
        <path d="M1 7h13v10H1zM14 10h4l3 3v4h-7z" />
        <circle cx="6" cy="18" r="1.8" />
        <circle cx="17" cy="18" r="1.8" />
      </svg>
    );
  }
  return (
    <svg {...commun}>
      <path d="M3 11a2 2 0 0 1 2-2h2l3-3v14l-3-3H5a2 2 0 0 1-2-2v-4z" />
      <path d="M14 9a4 4 0 0 1 0 6M17 6.5a8 8 0 0 1 0 11" />
    </svg>
  );
}

/** Hero de connexion (design v3) : bandeau vert profond, logo dans un
 *  badge blanc, nom de l'app et slogan. Le nom est un paragraphe (pas
 *  un h1) : le h1 reste celui de l'écran (ex. « Espace Admin »). */
export function HeroConnexion() {
  return (
    <>
      <div className="connexion-hero">
        <div className="connexion-hero-logo">
          <img src="/logo-koroboro-boutiki.png" alt="Logo Koroboro Boutiki — Approvisionnement et gestion" />
        </div>
        <p className="connexion-hero-nom">Koroboro Boutiki</p>
        <p className="connexion-hero-slogan">La boutique de quartier, bien livrée.</p>
      </div>
      {/* 0.9.6 : séparateur en marches dogon sous le hero (prototype approuvé). */}
      <div className="marches-connexion" aria-hidden="true" />
    </>
  );
}

/** Pastille de statut réseau (design v3) : « En ligne » ou « Hors ligne »,
 *  mot écrit + couleur, jamais la couleur seule. */
export function StatutConnexion({ enLigne }: { enLigne: boolean }) {
  return (
    <p className={`statut-ligne ${enLigne ? 'statut-en-ligne' : 'statut-hors-ligne'}`} role="status">
      <PointStatut /> {enLigne ? 'En ligne' : 'Hors ligne — connexion par code de démonstration'}
    </p>
  );
}

/** Indicateur d'étape (design v3) : « Étape 1 sur 2 — E-mail » puis
 *  « Étape 2 sur 2 — Code personnel ». */
export function IndicateurEtapes({ etape, libelles }: { etape: 1 | 2; libelles: [string, string] }) {
  return (
    <div className="indicateur-etapes" aria-label={`Étape ${etape} sur 2 : ${libelles[etape - 1]}`}>
      <span className={`etape-point ${etape >= 1 ? 'etape-point-fait' : ''}`} aria-hidden="true" />
      <span className={`etape-point ${etape >= 2 ? 'etape-point-fait' : ''}`} aria-hidden="true" />
      <span className="etape-libelle">
        Étape {etape} sur 2 — {libelles[etape - 1]}
      </span>
    </div>
  );
}

/** Message d'erreur lisible sous un champ (rouge, pastille « ! », role="alert"). */
export function MessageErreur({ message, id }: { message: string; id?: string }) {
  return (
    <p className="message-erreur" role="alert" id={id}>
      <span className="message-erreur-icone" aria-hidden="true">!</span>
      <span>{message}</span>
    </p>
  );
}

interface ChampSaisieProps {
  id: string;
  label: string;
  aide?: string;
  erreur?: string;
  valeur: string;
  onChanger: (valeur: string) => void;
  onBlur?: () => void;
  type?: 'text' | 'email' | 'tel' | 'password';
  inputMode?: 'email' | 'tel' | 'text' | 'numeric';
  placeholder?: string;
  autoComplete?: string;
  maxLength?: number;
  /** Élément affiché devant la saisie (ex. pastille « +223 »). */
  prefixe?: ReactNode;
  styleEntree?: CSSProperties;
  /** Vrai pour les très courtes saisies (code) : pas de bouton d'effacement. */
  sansEffacer?: boolean;
}

/** Champ de saisie professionnel (v0.4.0) : libellé clair, texte d'aide,
 *  bouton d'effacement, état d'erreur lisible avec message en toutes
 *  lettres (mot + couleur, jamais la couleur seule). Utilisé par les
 *  écrans de connexion : e-mail admin, identifiant boutique, téléphone
 *  terrain, code personnel. */
export function ChampSaisie(props: ChampSaisieProps) {
  const erreurId = `${props.id}-erreur`;
  const aideId = `${props.id}-aide`;
  const decritPar = [props.aide ? aideId : '', props.erreur ? erreurId : ''].filter(Boolean).join(' ') || undefined;
  const avecEffacer = !props.sansEffacer && props.valeur !== '';
  return (
    <div className={`champ${props.erreur ? ' champ-erreur' : ''}`}>
      <label htmlFor={props.id}>{props.label}</label>
      <div className={`champ-saisie${avecEffacer ? ' champ-saisie-avec-effacer' : ''}`}>
        {props.prefixe}
        <input
          id={props.id}
          type={props.type ?? 'text'}
          inputMode={props.inputMode}
          value={props.valeur}
          onChange={(e) => props.onChanger(e.target.value)}
          onBlur={props.onBlur}
          placeholder={props.placeholder}
          autoComplete={props.autoComplete}
          maxLength={props.maxLength}
          aria-invalid={props.erreur ? true : undefined}
          aria-describedby={decritPar}
          style={props.styleEntree}
        />
        {avecEffacer && (
          <button
            type="button"
            className="champ-effacer"
            aria-label="Effacer la saisie"
            onClick={() => props.onChanger('')}
          >
            <Icone nom="croix" taille={20} />
          </button>
        )}
      </div>
      {props.aide && !props.erreur && (
        <p className="champ-aide" id={aideId}>{props.aide}</p>
      )}
      {props.erreur && <MessageErreur message={props.erreur} id={erreurId} />}
    </div>
  );
}


/* --- Géométrie du Mali (0.9.6, prototype de connexion approuvé 2026-12-10) :
   bandeau bogolan animé en haut, champ de losanges bambara / peulh en fond,
   marches dogon sous le hero, silhouette de Djenné en pied de page, accent
   géométrique propre à chaque rôle. Tout est décoratif (aria-hidden) : le
   parcours de connexion ne change pas. */

/** Accent géométrique du rôle : triangle indigo (admin), losange terracotta
    (boutique), chevron ambre (livreur), soleil vert (animateur). */
export function AccentRole({ role }: { role: 'admin' | 'boutique' | 'livreur' | 'animateur' }) {
  if (role === 'admin') {
    return (
      <span className="role-accent" aria-hidden="true">
        <svg viewBox="0 0 26 26">
          <polygon points="13,3 23,21 3,21" fill="none" stroke="#1e3a8a" strokeWidth="2.4" strokeLinejoin="round" />
          <circle cx="13" cy="14" r="2.4" fill="#1e3a8a" />
        </svg>
      </span>
    );
  }
  if (role === 'boutique') {
    return (
      <span className="role-accent" aria-hidden="true">
        <svg viewBox="0 0 26 26">
          <polygon points="13,2 24,13 13,24 2,13" fill="#c2410c" />
        </svg>
      </span>
    );
  }
  if (role === 'livreur') {
    return (
      <span className="role-accent" aria-hidden="true">
        <svg viewBox="0 0 26 26">
          <polyline points="4,7 13,16 22,7" fill="none" stroke="#f59e0b" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
    );
  }
  return (
    <span className="role-accent" aria-hidden="true">
      <svg viewBox="0 0 26 26">
        <circle cx="13" cy="13" r="5" fill="#16a34a" />
        <g stroke="#16a34a" strokeWidth="2.2" strokeLinecap="round">
          <line x1="13" y1="2" x2="13" y2="6" />
          <line x1="13" y1="20" x2="13" y2="24" />
          <line x1="2" y1="13" x2="6" y2="13" />
          <line x1="20" y1="13" x2="24" y2="13" />
          <line x1="5" y1="5" x2="8" y2="8" />
          <line x1="18" y1="18" x2="21" y2="21" />
          <line x1="21" y1="5" x2="18" y2="8" />
          <line x1="8" y1="18" x2="5" y2="21" />
        </g>
      </svg>
    </span>
  );
}

/** Les 8 motifs flottants des bords de page (formes CSS, comme le prototype) :
    position, taille, durée, délai, dérive et rotation propres à chacun. */
const MOTIFS_FLOTTANTS: { style: CSSProperties; interieur: CSSProperties }[] = [
  { style: { left: 6, top: 120, width: 16, height: 16, '--d': '9s', '--dx': '6px', '--rot': '8deg' } as CSSProperties,
    interieur: { background: '#f59e0b', borderRadius: '50%', opacity: 0.55 } },
  { style: { right: 6, top: 150, width: 18, height: 18, '--d': '11s', '--dl': '.6s', '--dx': '-6px', '--rot': '-10deg' } as CSSProperties,
    interieur: { background: '#c2410c', borderRadius: '18%', transform: 'rotate(45deg)', opacity: 0.5 } },
  { style: { left: 14, top: 330, width: 14, height: 14, '--d': '8s', '--dl': '1s', '--dx': '5px', '--rot': '12deg' } as CSSProperties,
    interieur: { background: '#1e3a8a', clipPath: 'polygon(50% 0,100% 100%,0 100%)', opacity: 0.45 } },
  { style: { right: 8, top: 360, width: 20, height: 20, '--d': '12s', '--dl': '.3s', '--dx': '-7px', '--rot': '6deg' } as CSSProperties,
    interieur: { border: '3px solid #16a34a', borderRadius: '50%', opacity: 0.55 } },
  { style: { left: 8, top: 560, width: 18, height: 18, '--d': '10s', '--dl': '1.4s', '--dx': '6px', '--rot': '-8deg' } as CSSProperties,
    interieur: { background: '#d97706', borderRadius: '22%', opacity: 0.5 } },
  { style: { right: 10, top: 600, width: 14, height: 14, '--d': '9s', '--dl': '.9s', '--dx': '-5px', '--rot': '10deg' } as CSSProperties,
    interieur: { background: '#f59e0b', borderRadius: '50%', opacity: 0.5 } },
  { style: { left: 20, top: 720, width: 12, height: 12, '--d': '13s', '--dl': '.2s', '--dx': '5px', '--rot': '-6deg' } as CSSProperties,
    interieur: { background: '#c2410c', clipPath: 'polygon(50% 0,100% 100%,0 100%)', opacity: 0.45 } },
  { style: { right: 12, top: 760, width: 16, height: 16, '--d': '10s', '--dl': '1.1s', '--dx': '-6px', '--rot': '8deg' } as CSSProperties,
    interieur: { background: '#1e3a8a', borderRadius: '18%', transform: 'rotate(45deg)', opacity: 0.4 } },
];

/** Champ de motifs du Mali : frise bogolan en haut, losanges bambara / peulh
    en fond, motifs flottants sur les bords. */
function MotifsMali() {
  return (
    <div className="champ-motifs" aria-hidden="true">
      <svg className="frise" viewBox="0 0 200 26" preserveAspectRatio="none">
        <defs>
          <pattern id="motif-bogolan-app" width="40" height="26" patternUnits="userSpaceOnUse">
            <rect width="40" height="26" fill="#1e3a8a" />
            <polygon points="10,4 18,4 14,16" fill="#f59e0b" />
            <polygon points="30,4 38,4 34,16" fill="#f5f0e6" />
            <circle cx="20" cy="8" r="1.8" fill="#f5f0e6" />
            <polygon points="4,20 8,22 12,20 16,22 20,20 24,22 28,20 32,22 36,20" fill="none" stroke="#f5f0e6" strokeWidth="1.6" />
            <polygon points="28,24 32,22 36,24" fill="#c2410c" />
          </pattern>
        </defs>
        <rect width="200" height="26" fill="url(#motif-bogolan-app)" />
      </svg>
      <svg className="losanges">
        <defs>
          <pattern id="motif-losanges-app" width="46" height="46" patternUnits="userSpaceOnUse">
            <rect width="46" height="46" fill="none" />
            <polygon points="23,4 42,23 23,42 4,23" fill="none" stroke="#d9c8a9" strokeWidth="1.2" />
            <polygon points="23,16 31,23 23,30 15,23" fill="none" stroke="#d9c8a9" strokeWidth="0.8" />
            <circle cx="23" cy="23" r="2" fill="#c2410c" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#motif-losanges-app)" />
      </svg>
      {MOTIFS_FLOTTANTS.map((motif, i) => (
        <span key={i} className="motif" style={motif.style}>
          <span className="motif-interieur" style={motif.interieur} />
        </span>
      ))}
      {/* Créativité v2 — formes pâles lointaines qui dérivent lentement
          (losange terracotta, anneau indigo, triangle ambre). */}
      <span className="motif-lointain" style={{ left: 30, top: 180, '--d': '38s' } as CSSProperties}>
        <svg width="46" height="46" viewBox="0 0 46 46"><polygon points="23,3 43,23 23,43 3,23" fill="none" stroke="#c2410c" strokeWidth="1.5" /></svg>
      </span>
      <span className="motif-lointain" style={{ right: 30, top: 300, '--d': '44s', '--dl': '2s' } as CSSProperties}>
        <svg width="34" height="34" viewBox="0 0 34 34"><circle cx="17" cy="17" r="14" fill="none" stroke="#1e3a8a" strokeWidth="1.5" /></svg>
      </span>
      <span className="motif-lointain" style={{ left: 60, top: 640, '--d': '34s', '--dl': '1s' } as CSSProperties}>
        <svg width="38" height="38" viewBox="0 0 38 38"><polygon points="19,4 34,32 4,32" fill="none" stroke="#d97706" strokeWidth="1.5" /></svg>
      </span>
    </div>
  );
}

/** Silhouette de la Grande Mosquée de Djenné (3 tours) en pied de page. */
function SilhouetteDjenne() {
  return (
    <div className="silhouette-djenne" aria-hidden="true">
      <svg viewBox="0 0 358 44">
        <path d="M20 44V20h6v-6h6v6h6v-6h6v6h6v24z" />
        <path d="M150 44V16h8v-6h8v6h8v-6h8v6h8v-6h8v6h8v28z" />
        <path d="M308 44V20h6v-6h6v6h6v-6h6v6h6v24z" />
      </svg>
    </div>
  );
}

/** Onde au toucher : un anneau ambre part du point touché et les motifs
    proches « poppent » (comme l'explosion du lancement 0.9.5). */
function ondeAuToucher(cadre: HTMLDivElement, x: number, y: number) {
  const champ = cadre.querySelector('.champ-motifs');
  if (!champ) return;
  const onde = document.createElement('span');
  onde.className = 'onde-tap';
  onde.style.left = `${x}px`;
  onde.style.top = `${y}px`;
  champ.appendChild(onde);
  window.setTimeout(() => onde.remove(), 950);
  champ.querySelectorAll('.motif').forEach((motif) => {
    const el = motif as HTMLElement;
    const cx = el.offsetLeft + el.offsetWidth / 2;
    const cy = el.offsetTop + el.offsetHeight / 2;
    if (Math.hypot(cx - x, cy - y) < 110) {
      el.classList.add('pop');
      window.setTimeout(() => el.classList.remove('pop'), 600);
    }
  });
}

/** Rôle d'une page de connexion — porte le thème adaptatif (créativité v2). */
export type RoleConnexion = 'admin' | 'boutique' | 'livreur' | 'animateur';

/** Ce que chaque compte permet — phrase affichée sur la carte choisie
 *  (au toucher / au clavier) et sur l'écran du rôle (créativité v2). */
// 0.9.7 §11 : descriptions toujours visibles sous chaque carte (textes
// exacts de la spec).
export const DESCRIPTION_ROLE: Record<RoleConnexion, string> = {
  admin: 'Gère le réseau: boutiques, prix, tournées, crédits et finances.',
  boutique: 'Commande ses produits, suit ses livraisons, gère son stock et son crédit.',
  livreur: 'Reçoit sa tournée, livre les boutiques et encaisse à la porte.',
  animateur: 'Visite les boutiques de son quartier, aide à commander et suit les stocks.',
};

/** Pastille du mode de connexion sur la carte du rôle (0.9.7 §11/§16.4) :
 *  livreur et animateur = « Téléphone uniquement ». */
export const MODE_CONNEXION: Record<RoleConnexion, string> = {
  admin: 'E-mail uniquement',
  boutique: 'Téléphone ou e-mail',
  livreur: 'Téléphone uniquement',
  animateur: 'Téléphone uniquement',
};

/** Cadre des écrans de connexion / inscription : la page, son champ de
    motifs, et l'onde au toucher. Respecte prefers-reduced-motion.
    `role` colore la page à la couleur du rôle (créativité v2) via
    l'attribut data-role ; sans rôle, la page reste ambre par défaut. */
export function CadreMotifsMali({ children, role }: { children: ReactNode; role?: RoleConnexion }) {
  const cadreRef = useRef<HTMLDivElement>(null);
  return (
    <div
      className="page connexion"
      data-role={role}
      ref={cadreRef}
      onPointerDown={(e) => {
        const cadre = cadreRef.current;
        if (!cadre) return;
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const rect = cadre.getBoundingClientRect();
        ondeAuToucher(cadre, e.clientX - rect.left, e.clientY - rect.top);
      }}
    >
      <MotifsMali />
      {children}
    </div>
  );
}

export function PiedConnexion({ magasin }: { magasin: Magasin }) {
  // v0.9.4 (maquette 12) : la bascule hors-ligne est un lien discret en bas
  // d'écran, pas une grosse carte avec case à cocher.
  const horsLigne = magasin.etat.horsLigneForce;
  return (
    <>
      {/* 0.9.6 : silhouette de la Grande Mosquée de Djenné en pied de page.
          Créativité v2 : halo de soleil ambré au-dessus de la silhouette. */}
      <div className="pied-soleil">
        <div className="soleil" aria-hidden="true" />
        <SilhouetteDjenne />
      </div>
      <p className="etiquette">
        L’application fonctionne sans réseau pour consulter le catalogue,
        préparer une commande et tenir le cahier de crédit. Les actions faites
        hors ligne sont mises en file et envoyées dès le retour du réseau.
      </p>
      <button
        type="button"
        className="btn-lien"
        aria-pressed={horsLigne}
        onClick={() => magasin.mettreAJour({ horsLigneForce: !horsLigne })}
      >
        {horsLigne ? 'Revenir en ligne (démonstration)' : 'Simuler le mode hors ligne'}
      </button>
      <p className="etiquette centre">
        Version 0.9.10 — connexion et inscription · Français simple · Prix en FCFA, toujours datés ·
        Aucune carte bancaire · Loi malienne n° 2013-015 (APDP)
      </p>
    </>
  );
}

function CarteComptesTest({
  comptes,
  onUtiliser,
}: {
  comptes: typeof COMPTES_TEST;
  onUtiliser: (c: (typeof COMPTES_TEST)[number]) => void;
}) {
  return (
    <div className="carte espacement-haut">
      <h3 style={{ marginTop: 0 }}>Comptes de test (démonstration)</h3>
      {/* Les comptes sans code personnel partagent le code de démonstration ;
          les livreurs ont chacun le leur (v0.9.1, D42), affiché sous leur nom. */}
      {demoAutorisee() && comptes.some((c) => !c.codePersonnel) && (
        <p className="etiquette">Code personnel pour ces comptes : {CODE_DEV} (EXEMPLE).</p>
      )}
      <ul className="liste-simple">
        {comptes.map((c) => (
          <li key={c.telephoneLocal} className="compte-test">
            <div className="ligne">
              <span className="compte-test-identifiant">
                {c.email ?? `+223 ${c.telephoneLocal.replace(/(\d{2})(?=\d)/g, '$1 ')}`}
              </span>
              <button
                type="button"
                className="btn btn-secondaire btn-petit"
                onClick={() => onUtiliser(c)}
              >
                Utiliser
              </button>
            </div>
            <div className="etiquette">{c.label}</div>
            {c.codePersonnel && <div className="etiquette">Code personnel : {c.codePersonnel} (EXEMPLE).</div>}
          </li>
        ))}
      </ul>
    </div>
  );
}

// v0.9.4 (maquette 12) : 4 grandes cases à auto-avance pour TOUS les rôles
// (admin, boutique, livreur, animateur) — taper un chiffre passe à la case
// suivante, retour arrière sur une case vide recule d'une case. Même
// vérification partout (serveur en ligne, code de démonstration hors ligne).
function CodePersonnelCases({
  description,
  onVerifier,
  onRetour,
  libelleRetour,
  /** Texte affiché après « En ligne, le code est vérifié par le serveur ; »
   *  quand le code de démonstration n'est pas unique (livreurs, v0.9.1, D42). */
  indiceCode,
  /** Message affiché par « Code oublié ? » — par défaut le parcours terrain
   *  (animateur puis admin) ; l'admin a son propre message. */
  messageOublie,
}: {
  description: string;
  onVerifier: (code: string) => Promise<string | null>;
  onRetour: () => void;
  libelleRetour: string;
  indiceCode?: string;
  messageOublie?: string;
}) {
  const [chiffres, setChiffres] = useState<string[]>(['', '', '', '']);
  const [erreur, setErreur] = useState('');
  const [enCours, setEnCours] = useState(false);
  const [infoOublie, setInfoOublie] = useState(false);
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const code = chiffres.join('');

  function saisir(index: number, valeur: string) {
    const chiffre = valeur.replace(/\D/g, '').slice(-1);
    const copie = [...chiffres];
    copie[index] = chiffre;
    setChiffres(copie);
    if (erreur) setErreur('');
    if (chiffre && index < 3) refs.current[index + 1]?.focus();
  }

  function touche(index: number, e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Backspace' && chiffres[index] === '' && index > 0) {
      e.preventDefault();
      const copie = [...chiffres];
      copie[index - 1] = '';
      setChiffres(copie);
      refs.current[index - 1]?.focus();
    }
  }

  async function valider() {
    setEnCours(true);
    const message = await onVerifier(code);
    setEnCours(false);
    if (message) setErreur(message);
  }

  return (
    <>
      <h1>Votre code personnel</h1>
      <p className="etiquette">
        {description} · Code à 4 chiffres. En ligne, le code est vérifié par le
        serveur{demoAutorisee() ? ` ; ${indiceCode ?? `hors ligne, le code de démonstration est ${CODE_DEV}`}` : ''}.
      </p>
      <div className="code-cases" role="group" aria-label="Code à 4 chiffres">
        {chiffres.map((c, i) => (
          <input
            key={i}
            ref={(el) => {
              refs.current[i] = el;
            }}
            className={c ? 'code-case rempli' : 'code-case'}
            type="password"
            inputMode="numeric"
            maxLength={1}
            value={c}
            onChange={(e) => saisir(i, e.target.value)}
            onKeyDown={(e) => touche(i, e)}
            aria-label={`Chiffre ${i + 1} du code personnel`}
            autoComplete={i === 0 ? 'one-time-code' : undefined}
          />
        ))}
      </div>
      {erreur && <MessageErreur message={erreur} />}
      <button type="button" className="btn btn-primaire" onClick={valider} disabled={code.length !== 4 || enCours}>
        {enCours ? 'Connexion en cours…' : 'Se connecter'}
      </button>
      <button
        type="button"
        className="btn-lien espacement-haut"
        onClick={() => {
          setChiffres(['', '', '', '']);
          setErreur('');
          onRetour();
        }}
      >
        {libelleRetour}
      </button>
      <button type="button" className="btn-lien espacement-haut" onClick={() => setInfoOublie(true)}>
        Code oublié ?
      </button>
      {infoOublie && (
        <div className="bandeau-info espacement-haut">
          {messageOublie ??
            'Code oublié : votre animateur vérifie votre identité, puis l’admin réinitialise votre code.'}
        </div>
      )}
    </>
  );
}

/* --- Écran d'entrée : choix de l'espace (design v3) -------------------------
   Quatre cartes de rôle (icône SVG + nom + description), même langage que
   les cartes produit v3. Les libellés accessibles restent exactement les
   noms de rôle (aria-label) : les tests et les lecteurs d'écran voient
   « Admin », « Ma boutique », « Livreur », « Animateur ». */
export function EcranEntree({
  magasin,
  onChoisir,
  onRevoirPresentation,
}: {
  magasin: Magasin;
  onChoisir: (choix: ChoixEntree) => void;
  onRevoirPresentation?: () => void;
}) {
  return (
    <CadreMotifsMali>
      <HeroConnexion />
      <div className="bandeau-exemple">
        Démonstration — données EXEMPLE. Aucune donnée réelle. Choisissez votre espace pour vous connecter.
      </div>
      <StatutConnexion enLigne={magasin.enLigne} />
      <h1>Connexion</h1>
      <p className="etiquette">Bienvenue sur Koroboro Boutiki — qui êtes-vous ? Choisissez votre espace.</p>
      <div className="roles-liste">
        <div className="role-cell">
          <button
            type="button"
            className="role-carte role-carte-principale role-admin"
            aria-label="Admin — Espace Admin"
            onClick={() => onChoisir('admin')}
          >
            <span className="role-icone" aria-hidden="true">
              <IconeRole role="admin" />
            </span>
            <span className="role-texte">
              <span className="role-titre">Admin</span>
              <span className="role-desc">Espace Admin — pour l’équipe Koroboro Boutiki</span>
            </span>
            <span className="role-chevron" aria-hidden="true"><Icone nom="chevron-droit" taille={26} /></span>
            <AccentRole role="admin" />
            <span className="role-detail">{DESCRIPTION_ROLE.admin}</span>
            <span className="pastille-mode pastille-mode-admin">{MODE_CONNEXION.admin}</span>
          </button>
          <button type="button" className="btn btn-secondaire btn-continuer" onClick={() => onChoisir('admin')}>
            Continuer comme Admin
          </button>
        </div>
        <div className="role-cell">
          <button
            type="button"
            className="role-carte role-carte-principale role-boutique"
            aria-label="Ma boutique"
            onClick={() => onChoisir('boutique')}
          >
            <span className="role-icone" aria-hidden="true">
              <IconeRole role="boutique" />
            </span>
            <span className="role-texte">
              <span className="role-titre">Ma boutique</span>
              <span className="role-desc">Ma boutique — pour les gérants de boutique</span>
            </span>
            <span className="role-chevron" aria-hidden="true"><Icone nom="chevron-droit" taille={26} /></span>
            <AccentRole role="boutique" />
            <span className="role-detail">{DESCRIPTION_ROLE.boutique}</span>
            <span className="pastille-mode pastille-mode-boutique">{MODE_CONNEXION.boutique}</span>
          </button>
          <button type="button" className="btn btn-secondaire btn-continuer" onClick={() => onChoisir('boutique')}>
            Continuer comme Boutiquier
          </button>
        </div>
      </div>
      <div className="roles-grille roles-grille-boutons">
        <div className="role-cell">
          <button type="button" className="role-carte role-livreur" aria-label="Livreur" onClick={() => onChoisir('livreur')}>
            <span className="role-icone" aria-hidden="true">
              <IconeRole role="livreur" />
            </span>
            <span className="role-texte">
              <span className="role-titre">Livreur</span>
              <span className="role-desc">Tournées et livraisons</span>
            </span>
            <span className="role-chevron" aria-hidden="true"><Icone nom="chevron-droit" taille={26} /></span>
            <span className="role-detail">{DESCRIPTION_ROLE.livreur}</span>
            <span className="pastille-mode pastille-mode-livreur">{MODE_CONNEXION.livreur}</span>
          </button>
          <button type="button" className="btn btn-secondaire btn-continuer" onClick={() => onChoisir('livreur')}>
            Continuer comme Livreur
          </button>
        </div>
        <div className="role-cell">
          <button type="button" className="role-carte role-animateur" aria-label="Animateur" onClick={() => onChoisir('animateur')}>
            <span className="role-icone" aria-hidden="true">
              <IconeRole role="animateur" />
            </span>
            <span className="role-texte">
              <span className="role-titre">Animateur</span>
              <span className="role-desc">Visites de quartier</span>
            </span>
            <span className="role-chevron" aria-hidden="true"><Icone nom="chevron-droit" taille={26} /></span>
            <span className="role-detail">{DESCRIPTION_ROLE.animateur}</span>
            <span className="pastille-mode pastille-mode-animateur">{MODE_CONNEXION.animateur}</span>
          </button>
          <button type="button" className="btn btn-secondaire btn-continuer" onClick={() => onChoisir('animateur')}>
            Continuer comme Animateur
          </button>
        </div>
      </div>
      <button type="button" className="btn-lien espacement-haut" onClick={() => onChoisir('inscription')}>
        Pas encore de compte ? Créer un compte
      </button>
      {onRevoirPresentation && (
        <button type="button" className="btn-lien" onClick={onRevoirPresentation}>
          Revoir la présentation
        </button>
      )}
      <PiedConnexion magasin={magasin} />
    </CadreMotifsMali>
  );
}

/* --- Connexion admin : e-mail professionnel UNIQUEMENT ---------------------- */
export function EcranConnexionAdmin({
  magasin,
  onRetour,
}: {
  magasin: Magasin;
  onRetour: () => void;
}) {
  const [etape, setEtape] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState('');
  const [erreur, setErreur] = useState('');

  /** Validation du format de l'e-mail admin : message lisible, ou null si OK. */
  function validerEmailAdmin(saisie: string): string | null {
    const s = saisie.trim();
    if (s === '') return 'Écrivez votre e-mail professionnel.';
    // Un numéro de téléphone est refusé ici : l'admin se connecte par
    // e-mail professionnel uniquement.
    if (/^\d+$/.test(s.replace(/[\s+]/g, ''))) return ERREUR_ADMIN_TELEPHONE;
    if (!estEmail(s)) return 'Cet e-mail ne ressemble pas à un e-mail complet. Exemple : admin@koroboro.example.';
    return null;
  }

  function verifierEmail() {
    const message = validerEmailAdmin(email);
    if (message) {
      setErreur(message);
      return;
    }
    if (normaliserEmail(email) !== 'admin@koroboro.example') {
      // En démonstration, seul le compte de test admin existe ; en ligne,
      // le serveur vérifiera l'e-mail. On laisse passer vers le code pour
      // que le serveur puisse répondre (401 si inconnu).
      if (!magasin.enLigne) {
        setErreur('E-mail inconnu en démonstration. Utilisez le compte de test ci-dessous (données EXEMPLE).');
        return;
      }
    }
    setErreur('');
    setEtape('code');
  }

  async function verifierCode(code: string): Promise<string | null> {
    return verifierCodePartage({
      magasin,
      methode: 'email',
      identifiant: normaliserEmail(email),
      code,
      onServeur: (session, role) => {
        magasin.definirSession(session, role);
      },
      onDemo: () => {
        magasin.mettreAJour({ role: 'admin', telephone: '' });
      },
    });
  }

  return (
    <CadreMotifsMali role="admin">
      <HeroConnexion />
      <div className="bandeau-exemple">
        Démonstration — données EXEMPLE. Aucune donnée réelle.
      </div>
      <StatutConnexion enLigne={magasin.enLigne} />
      <IndicateurEtapes etape={etape === 'email' ? 1 : 2} libelles={['E-mail', 'Code personnel']} />
      {etape === 'email' && (
        <div className="connexion-carte">
          <h1>Espace Admin</h1>
          <p className="etiquette role-description">{DESCRIPTION_ROLE.admin}</p>
          <p className="etiquette">Koroboro Boutiki — Administration · Connexion par e-mail professionnel uniquement.</p>
          <ChampSaisie
            id="email-admin"
            label="E-mail professionnel"
            aide="L'e-mail professionnel de l'entreprise. Seul l'e-mail donne accès à l'Espace Admin."
            erreur={erreur}
            valeur={email}
            onChanger={(v) => {
              setEmail(v);
              if (erreur) setErreur('');
            }}
            onBlur={() => {
              const message = validerEmailAdmin(email);
              if (message) setErreur(message);
            }}
            type="email"
            inputMode="email"
            placeholder="admin@koroboro.example"
            autoComplete="email"
          />
          <button type="button" className="btn btn-primaire" onClick={verifierEmail} disabled={email.trim() === ''}>
            Continuer
          </button>
          <button type="button" className="btn-lien espacement-haut" onClick={onRetour}>
            Retour à l’accueil
          </button>
        </div>
      )}
      {etape === 'code' && (
        <div className="connexion-carte connexion-carte-code">
          <CodePersonnelCases
            description={`E-mail ${normaliserEmail(email)}`}
            onVerifier={verifierCode}
            onRetour={() => setEtape('email')}
            libelleRetour="Changer d’e-mail"
            messageOublie="Code oublié : contactez l’équipe Koroboro Boutiki, qui réinitialise votre code après vérification de votre identité."
          />
        </div>
      )}
      {/* v0.9.4 (maquette 12) : la carte des comptes de test n'apparaît qu'à
          l'étape identifiant, jamais à l'étape du code. */}
      {etape === 'email' && (
        <CarteComptesTest
          comptes={COMPTES_TEST.filter((c) => c.role === 'admin')}
          onUtiliser={(c) => {
            setEmail(c.email ?? '');
            setErreur('');
          }}
        />
      )}
      <PiedConnexion magasin={magasin} />
    </CadreMotifsMali>
  );
}

/* --- Connexion boutique : téléphone OU e-mail personnel --------------------- */
export function EcranConnexionBoutique({
  magasin,
  onRetour,
}: {
  magasin: Magasin;
  onRetour: () => void;
}) {
  // v0.5.0 : plus d'étape « choisir sa boutique » — un compte boutiquier
  // ouvre directement SA boutique, jamais celles des autres.
  const [etape, setEtape] = useState<'identifiant' | 'code'>('identifiant');
  const [identifiant, setIdentifiant] = useState('');
  const [methode, setMethode] = useState<'telephone' | 'email'>('telephone');
  const [erreur, setErreur] = useState('');
  /** Comptes boutiquiers de démonstration : graine + comptes créés par
   *  l'admin (v0.9.1, D41) — téléphone + code 1234, une fois la boutique
   *  approuvée. */
  const comptesBoutiquier = [
    ...COMPTES_TEST.filter((c) => c.role === 'boutiquier'),
    ...magasin.etat.comptesAjoutes.map((c) => ({
      telephoneLocal: c.telephoneLocal,
      role: 'boutiquier' as const,
      label: c.label,
      email: undefined as string | undefined,
      boutiqueId: c.boutiqueId,
      // Fusion 0.9.1 (D41+D42) : le compte créé ne porte pas de nom personnel
      // (CompteAjoute n'a que telephoneLocal/boutiqueId/label) — `nom` doit
      // exister sur les deux branches de l'union pour `compte?.nom` (D42).
      nom: undefined as string | undefined,
    })),
  ];

  function verifierIdentifiant() {
    const saisie = identifiant.trim();
    if (methode === 'telephone') {
      if (estEmail(saisie)) {
        setErreur('Vous avez choisi « Téléphone » : écrivez un numéro, ou touchez « E-mail ».');
        return;
      }
      const local = normaliserTelephone(saisie);
      const compte = comptesBoutiquier.find((c) => c.telephoneLocal === local);
      if (!compte || compte.role !== 'boutiquier') {
        // v0.9.3 (D46) : le numéro peut correspondre à une demande
        // d'inscription en attente ou refusée — on l'affiche au lieu du
        // message générique « numéro inconnu ».
        const statutDemande = messageStatutDemande(magasin, local);
        setErreur(
          statutDemande ??
            'Numéro inconnu en démonstration, ou ce compte n’est pas un compte boutique. Utilisez un compte de test ci-dessous (données EXEMPLE).',
        );
        return;
      }
    } else {
      if (!estEmail(saisie)) {
        setErreur(
          /^\d+$/.test(saisie.replace(/[\s+]/g, ''))
            ? 'Vous avez choisi « E-mail » : écrivez un e-mail, ou touchez « Téléphone ».'
            : 'Cet e-mail ne ressemble pas à un e-mail complet. Exemple : boutiquier@koroboro.example.',
        );
        return;
      }
      const compte = COMPTES_TEST.find((c) => c.email && normaliserEmail(c.email) === normaliserEmail(saisie));
      if (!compte || compte.role !== 'boutiquier') {
        if (!magasin.enLigne) {
          setErreur('E-mail inconnu en démonstration. Utilisez un compte de test ci-dessous (données EXEMPLE).');
          return;
        }
        // En ligne : le serveur vérifiera l'e-mail.
      }
    }
    setErreur('');
    setEtape('code');
  }

  async function verifierCode(code: string): Promise<string | null> {
    const identifiantServeur =
      methode === 'email' ? normaliserEmail(identifiant) : '+223' + normaliserTelephone(identifiant);
    return verifierCodePartage({
      magasin,
      methode,
      identifiant: identifiantServeur,
      code,
      onServeur: (session, role) => {
        // Le serveur refuse déjà un boutiquier sans boutique (403) ; garde-fou
        // côté mobile : jamais de session boutiquier sans boutique rattachée.
        if (role === 'boutiquier' && !session.boutiqueId) return ERREUR_SANS_BOUTIQUE;
        magasin.definirSession(session, role);
        return null;
      },
      onDemo: () => {
        const compte = compteDemo();
        const boutiqueId = compte?.boutiqueId;
        const boutique = magasin.boutiques.find((b) => b.id === boutiqueId);
        if (!boutiqueId || !boutique) return ERREUR_SANS_BOUTIQUE;
        if (boutique.statut !== 'active') return 'Votre boutique est en attente d’affiliation — pas encore de connexion possible.';
        magasin.mettreAJour({
          role: 'boutiquier',
          telephone: methode === 'telephone' ? normaliserTelephone(identifiant) : '',
          boutiqueId,
          nomConnecte: compte?.nom ?? null,
        });
        return null;
      },
    });
  }

  /** Compte de démonstration correspondant à l'identifiant saisi. */
  function compteDemo() {
    const saisie = identifiant.trim();
    return estEmail(saisie)
      ? comptesBoutiquier.find((c) => c.email && normaliserEmail(c.email) === normaliserEmail(saisie))
      : comptesBoutiquier.find((c) => c.telephoneLocal === normaliserTelephone(saisie));
  }

  return (
    <CadreMotifsMali role="boutique">
      <HeroConnexion />
      <div className="bandeau-exemple">
        Démonstration — données EXEMPLE. Aucune donnée réelle.
      </div>
      <StatutConnexion enLigne={magasin.enLigne} />
      <IndicateurEtapes etape={etape === 'identifiant' ? 1 : 2} libelles={['Identifiant', 'Code personnel']} />
      {etape === 'identifiant' && (
        <div className="connexion-carte">
          <h1>Ma boutique</h1>
          <p className="etiquette role-description">{DESCRIPTION_ROLE.boutique}</p>
          <p className="etiquette">
            Koroboro Boutiki — Espace boutique · Commandez pour votre boutique, sans vous déplacer.
            Connectez-vous avec votre numéro de téléphone ou votre e-mail personnel.
          </p>
          {/* Choix visible Téléphone / E-mail (design v2) : le boutiquier se
              connecte par téléphone OU e-mail — l'admin, lui, reste e-mail seul. */}
          <div className="chips" style={{ justifyContent: 'center' }} role="tablist" aria-label="Se connecter par">
            <button
              type="button"
              className={`chip ${methode === 'telephone' ? 'actif' : ''}`}
              onClick={() => {
                setMethode('telephone');
                setErreur('');
              }}
            >
              Téléphone
            </button>
            <button
              type="button"
              className={`chip ${methode === 'email' ? 'actif' : ''}`}
              onClick={() => {
                setMethode('email');
                setErreur('');
              }}
            >
              E-mail
            </button>
          </div>
          <ChampSaisie
            id="identifiant-boutique"
            label={methode === 'telephone' ? 'Numéro de téléphone' : 'E-mail personnel'}
            aide={
              methode === 'telephone'
                ? 'Votre numéro de téléphone à 8 chiffres (sans le +223).'
                : 'Votre e-mail personnel.'
            }
            erreur={erreur}
            valeur={identifiant}
            onChanger={(v) => {
              setIdentifiant(v);
              if (erreur) setErreur('');
            }}
            onBlur={() => {
              if (identifiant.trim() === '') setErreur('Écrivez votre numéro de téléphone ou votre e-mail.');
            }}
            type={methode === 'telephone' ? 'tel' : 'email'}
            inputMode={methode === 'telephone' ? 'tel' : 'email'}
            placeholder={methode === 'telephone' ? '+223 00 00 00 01' : 'boutiquier@koroboro.example'}
            autoComplete="username"
            prefixe={methode === 'telephone' ? <span className="champ-prefixe">+223</span> : undefined}
          />
          <button type="button" className="btn btn-primaire" onClick={verifierIdentifiant} disabled={identifiant.trim() === ''}>
            Continuer
          </button>
          <button type="button" className="btn-lien espacement-haut" onClick={onRetour}>
            Retour à l’accueil
          </button>
          <p className="etiquette centre espacement-haut">
            Fonctionne hors ligne après la première connexion.
          </p>
        </div>
      )}
      {etape === 'code' && (
        <div className="connexion-carte connexion-carte-code">
          <CodePersonnelCases
            description={
              methode === 'email'
                ? `E-mail ${normaliserEmail(identifiant)}`
                : `Numéro +223 ${normaliserTelephone(identifiant).replace(/(\d{2})(?=\d)/g, '$1 ')}`
            }
            onVerifier={verifierCode}
            onRetour={() => setEtape('identifiant')}
            libelleRetour="Changer d’identifiant"
          />
        </div>
      )}
      {etape === 'identifiant' && (
      <div className="carte espacement-haut">
        <h3 style={{ marginTop: 0 }}>Comptes de test (démonstration)</h3>
        <p className="etiquette">Code personnel : {CODE_DEV} (EXEMPLE).</p>
        <ul className="liste-simple">
          <li className="compte-test">
            <div className="ligne">
              <span className="compte-test-identifiant">+223 00 00 00 01</span>
              <button
                type="button"
                className="btn btn-secondaire btn-petit"
                onClick={() => {
                  setMethode('telephone');
                  setIdentifiant('00000001');
                  setErreur('');
                }}
              >
                Utiliser
              </button>
            </div>
            <div className="etiquette">Boutiquier — Boutique Exemple #104 (Kalaban Coura)</div>
          </li>
          <li className="compte-test">
            <div className="ligne">
              <span className="compte-test-identifiant">boutiquier@koroboro.example</span>
              <button
                type="button"
                className="btn btn-secondaire btn-petit"
                onClick={() => {
                  setMethode('email');
                  setIdentifiant('boutiquier@koroboro.example');
                  setErreur('');
                }}
              >
                Utiliser
              </button>
            </div>
            <div className="etiquette">Boutiquier — par e-mail personnel (EXEMPLE)</div>
          </li>
          {magasin.etat.comptesAjoutes.map((c) => (
            <li key={c.telephoneLocal} className="compte-test">
              <div className="ligne">
                <span className="compte-test-identifiant">+223 {c.telephoneLocal.replace(/(\d{2})(?=\d)/g, '$1 ')}</span>
                <button
                  type="button"
                  className="btn btn-secondaire btn-petit"
                  onClick={() => {
                    setMethode('telephone');
                    setIdentifiant(c.telephoneLocal);
                    setErreur('');
                  }}
                >
                  Utiliser
                </button>
              </div>
              <div className="etiquette">{c.label} — compte créé par l’admin (EXEMPLE)</div>
            </li>
          ))}
        </ul>
      </div>
      )}
      <PiedConnexion magasin={magasin} />
    </CadreMotifsMali>
  );
}

/* --- Connexion livreur / animateur : téléphone UNIQUEMENT ------------------- */
export function EcranConnexionTerrain({
  magasin,
  role,
  onRetour,
}: {
  magasin: Magasin;
  role: 'livreur' | 'animateur';
  onRetour: () => void;
}) {
  const [etape, setEtape] = useState<'telephone' | 'code'>('telephone');
  const [telephone, setTelephone] = useState('');
  const [erreur, setErreur] = useState('');

  const titre = role === 'livreur' ? 'Livreur' : 'Animateur';

  /** Compte de démonstration : graine + comptes créés par l'admin à
   *  l'approbation d'une demande d'inscription (v0.9.3, D46). */
  function comptePour(numeroLocal: string) {
    return (
      COMPTES_TEST.find((c) => c.telephoneLocal === numeroLocal) ??
      magasin.etat.comptesTerrainAjoutes.find((c) => c.telephoneLocal === numeroLocal && c.role === role)
    );
  }

  function verifierTelephone() {
    if (estEmail(telephone.trim())) {
      setErreur(ERREUR_TERRAIN_EMAIL);
      return;
    }
    const local = normaliserTelephone(telephone);
    const compte = comptePour(local);
    if (!compte || compte.role !== role) {
      // v0.9.3 (D46) : le numéro peut correspondre à une demande
      // d'inscription en attente ou refusée.
      const statutDemande = messageStatutDemande(magasin, local);
      setErreur(
        statutDemande ??
          'Numéro inconnu en démonstration pour ce rôle. Utilisez un compte de test ci-dessous (données EXEMPLE).',
      );
      return;
    }
    setErreur('');
    setEtape('code');
  }

  async function verifierCode(code: string): Promise<string | null> {
    // v0.9.1 (D42) : chaque livreur a SON code personnel — le code d'un
    // autre livreur (y compris le 1234 de Moussa) est refusé ici.
    const compte = comptePour(normaliserTelephone(telephone));
    return verifierCodePartage({
      magasin,
      methode: 'telephone',
      identifiant: '+223' + normaliserTelephone(telephone),
      code,
      codeAttendu: compte?.codePersonnel,
      onServeur: (session, roleServeur) => {
        magasin.definirSession(session, roleServeur);
      },
      onDemo: () => {
        magasin.mettreAJour({ role, telephone: normaliserTelephone(telephone), nomConnecte: compte?.nom ?? null });
      },
    });
  }

  return (
    <CadreMotifsMali role={role}>
      <HeroConnexion />
      <div className="bandeau-exemple">
        Démonstration — données EXEMPLE. Aucune donnée réelle.
      </div>
      <StatutConnexion enLigne={magasin.enLigne} />
      <IndicateurEtapes etape={etape === 'telephone' ? 1 : 2} libelles={['Téléphone', 'Code personnel']} />
      {etape === 'telephone' && (
        <div className="connexion-carte">
          <h1>{titre}</h1>
          <p className="etiquette role-description">{DESCRIPTION_ROLE[role]}</p>
          <p className="etiquette">Koroboro Boutiki — {titre} · Connexion par numéro de téléphone.</p>
          <ChampSaisie
            id="telephone-terrain"
            label="Numéro de téléphone"
            aide="Votre numéro de téléphone à 8 chiffres (sans le +223)."
            erreur={erreur}
            valeur={telephone}
            onChanger={(v) => {
              setTelephone(v);
              if (erreur) setErreur('');
            }}
            onBlur={() => {
              const saisie = telephone.trim();
              if (saisie === '') setErreur('Écrivez votre numéro de téléphone.');
              else if (estEmail(saisie)) setErreur(ERREUR_TERRAIN_EMAIL);
            }}
            type="tel"
            inputMode="tel"
            placeholder="00 00 00 03"
            autoComplete="tel"
            prefixe={<span className="champ-prefixe">+223</span>}
          />
          <button type="button" className="btn btn-primaire" onClick={verifierTelephone} disabled={telephone.trim() === ''}>
            Continuer
          </button>
          <button type="button" className="btn-lien espacement-haut" onClick={onRetour}>
            Retour à l’accueil
          </button>
        </div>
      )}
      {etape === 'code' && (
        <div className="connexion-carte connexion-carte-code">
          <CodePersonnelCases
            description={`Numéro +223 ${normaliserTelephone(telephone).replace(/(\d{2})(?=\d)/g, '$1 ')}`}
            onVerifier={verifierCode}
            onRetour={() => setEtape('telephone')}
            libelleRetour="Changer de numéro"
            indiceCode="hors ligne, utilisez votre code personnel (EXEMPLE)"
          />
        </div>
      )}
      {etape === 'telephone' && (
        <CarteComptesTest
          comptes={COMPTES_TEST.filter((c) => c.role === role)}
          onUtiliser={(c) => {
            setTelephone(c.telephoneLocal);
            setErreur('');
          }}
        />
      )}
      <PiedConnexion magasin={magasin} />
    </CadreMotifsMali>
  );
}

/** Nom historique : l'écran d'entrée (choix de l'espace). */
export const EcranConnexion = EcranEntree;
