// ---------------------------------------------------------------------------
// Connexion — Koroboro Boutiki (v0.3.0)
// ---------------------------------------------------------------------------
// Deux écrans d'entrée distincts, pas un formulaire unique :
//   - Écran d'entrée : « Admin » (Espace Admin), « Boutique » (Ma boutique),
//     et deux petits boutons « Livreur » et « Animateur ».
//   - Admin : e-mail professionnel UNIQUEMENT (un numéro est refusé).
//   - Boutique : téléphone OU e-mail personnel.
//   - Livreur / Animateur : téléphone UNIQUEMENT (flux existant).
// Un compte = une personne = un rôle (CDC §7.3). En développement, le code
// personnel est 1234 pour les comptes de test (documenté, EXEMPLE).
// Après la connexion, le boutiquier choisit sa boutique. Aucun numéro réel,
// aucune clé, aucune URL d'API : tout est local et étiqueté EXEMPLE.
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
import {
  roleDeSession,
  verifierCode as verifierCodeServeur,
  verifierCodeEmail,
  type SessionMobile,
} from '../lib/auth';

type Magasin = ReturnType<typeof useMagasin>;

export type ChoixEntree = 'admin' | 'boutique' | 'livreur' | 'animateur';

export const ERREUR_ADMIN_TELEPHONE =
  'La connexion admin se fait par e-mail professionnel uniquement. Utilisez l’e-mail de l’entreprise.';
export const ERREUR_TERRAIN_EMAIL = 'Ce compte se connecte par numéro de téléphone.';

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

function EnTete() {
  return (
    <div className="centre espacement-haut">
      <img
        src="/logo-koroboro-boutiki.png"
        alt="Logo Koroboro Boutiki — Approvisionnement et gestion"
        style={{ width: 220, maxWidth: '70%', margin: '0 auto', borderRadius: 16 }}
      />
      <p>Une seule source pour approvisionner les boutiques de quartier.</p>
    </div>
  );
}

/** Message d'erreur lisible sous un champ (rouge, pastille « ! », role="alert"). */
function MessageErreur({ message, id }: { message: string; id?: string }) {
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
function ChampSaisie(props: ChampSaisieProps) {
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
            ×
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

function PiedConnexion({ magasin }: { magasin: Magasin }) {
  return (
    <>
      <div className="carte">
        <h3 style={{ marginTop: 0 }}>Hors ligne d’abord</h3>
        <p className="etiquette">
          L’application fonctionne sans réseau pour consulter le catalogue,
          préparer une commande et tenir le cahier de crédit. Les actions faites
          hors ligne sont mises en file et envoyées dès le retour du réseau.
        </p>
        <label>
          <input
            type="checkbox"
            checked={magasin.etat.horsLigneForce}
            onChange={(e) => magasin.mettreAJour({ horsLigneForce: e.target.checked })}
            style={{ minHeight: 24, width: 24, marginRight: 8 }}
          />
          Simuler le mode hors ligne (pour essayer la file d’attente)
        </label>
      </div>
      <p className="etiquette centre">
        Version 0.4.0 — écrans métier boutiquier · Français simple · Prix en FCFA, toujours datés ·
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
          <li key={c.telephoneLocal}>
            <div className="ligne">
              <span>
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

/** Étape « code personnel » partagée par les trois écrans de connexion. */
function EtapeCode({
  description,
  onVerifier,
  onRetour,
  libelleRetour,
  /** Texte affiché après « En ligne, le code est vérifié par le serveur ; »
   *  quand le code de démonstration n'est pas unique (livreurs, v0.9.1, D42). */
  indiceCode,
}: {
  description: string;
  onVerifier: (code: string) => Promise<string | null>;
  onRetour: () => void;
  libelleRetour: string;
  indiceCode?: string;
}) {
  const [code, setCode] = useState('');
  const [erreur, setErreur] = useState('');
  const [enCours, setEnCours] = useState(false);

  async function valider() {
    setEnCours(true);
    const message = await onVerifier(code.trim());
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
      <ChampSaisie
        id="code"
        label="Code à 4 chiffres"
        erreur={erreur}
        valeur={code}
        onChanger={(v) => {
          setCode(v.replace(/\D/g, '').slice(0, 4));
          if (erreur) setErreur('');
        }}
        type="password"
        inputMode="numeric"
        maxLength={4}
        placeholder="••••"
        autoComplete="one-time-code"
        styleEntree={{ textAlign: 'center', fontSize: 24, letterSpacing: 8 }}
        sansEffacer
      />
      <button type="button" className="btn btn-primaire" onClick={valider} disabled={code.length !== 4 || enCours}>
        Se connecter
      </button>
      <button
        type="button"
        className="btn btn-secondaire espacement-haut"
        onClick={() => {
          setCode('');
          setErreur('');
          onRetour();
        }}
      >
        {libelleRetour}
      </button>
    </>
  );
}

/** Étape « code personnel » BOUTIQUE (design v2) : 4 grandes cases à
 *  auto-avance — taper un chiffre passe à la case suivante, retour arrière
 *  sur une case vide recule d'une case. Même vérification que EtapeCode
 *  (serveur en ligne, code de démonstration hors ligne), mêmes messages.
 *  Les écrans admin et terrain gardent EtapeCode (champ unique) — ils ne
 *  sont pas retouchés par le redesign boutiquier. */
function CodePersonnelCases({
  description,
  onVerifier,
  onRetour,
  libelleRetour,
}: {
  description: string;
  onVerifier: (code: string) => Promise<string | null>;
  onRetour: () => void;
  libelleRetour: string;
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
        serveur{demoAutorisee() ? ` ; hors ligne, le code de démonstration est ${CODE_DEV}` : ''}.
      </p>
      <div className="code-cases" role="group" aria-label="Code à 4 chiffres">
        {chiffres.map((c, i) => (
          <input
            key={i}
            ref={(el) => {
              refs.current[i] = el;
            }}
            className="code-case"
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
        Se connecter
      </button>
      <button
        type="button"
        className="btn btn-secondaire espacement-haut"
        onClick={() => {
          setChiffres(['', '', '', '']);
          setErreur('');
          onRetour();
        }}
      >
        {libelleRetour}
      </button>
      <button
        type="button"
        className="btn btn-secondaire espacement-haut"
        onClick={() => setInfoOublie(true)}
      >
        Code oublié ?
      </button>
      {infoOublie && (
        <div className="bandeau-info espacement-haut">
          Code oublié : votre animateur de quartier vérifie votre identité, puis l’admin
          réinitialise votre code.
        </div>
      )}
    </>
  );
}

/* --- Écran d'entrée : choix de l'espace ------------------------------------- */
export function EcranEntree({
  magasin,
  onChoisir,
}: {
  magasin: Magasin;
  onChoisir: (choix: ChoixEntree) => void;
}) {
  return (
    <div className="page">
      <EnTete />
      <div className="bandeau-exemple">
        Démonstration — données EXEMPLE. Aucune donnée réelle. Choisissez votre espace pour vous connecter.
      </div>
      <h1>Connexion</h1>
      <p className="etiquette">Bienvenue sur Koroboro Boutiki — qui êtes-vous ? Choisissez votre espace.</p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <button type="button" className="btn btn-primaire" onClick={() => onChoisir('admin')}>
          Admin
          <span style={{ display: 'block', fontWeight: 400, fontSize: 15 }}>
            Espace Admin — pour l’équipe Koroboro Boutiki
          </span>
        </button>
        <button type="button" className="btn btn-primaire" onClick={() => onChoisir('boutique')}>
          Ma boutique
          <span style={{ display: 'block', fontWeight: 400, fontSize: 15 }}>
            Ma boutique — pour les gérants de boutique
          </span>
        </button>
        <div style={{ display: 'flex', gap: 12 }}>
          <button type="button" className="btn btn-secondaire" style={{ flex: 1 }} onClick={() => onChoisir('livreur')}>
            Livreur
          </button>
          <button type="button" className="btn btn-secondaire" style={{ flex: 1 }} onClick={() => onChoisir('animateur')}>
            Animateur
          </button>
        </div>
      </div>
      <PiedConnexion magasin={magasin} />
    </div>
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
    <div className="page">
      <EnTete />
      <div className="bandeau-exemple">
        Démonstration — données EXEMPLE. Aucune donnée réelle.
      </div>
      {etape === 'email' && (
        <>
          <h1>Espace Admin</h1>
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
          <button type="button" className="btn btn-secondaire espacement-haut" onClick={onRetour}>
            Retour à l’accueil
          </button>
        </>
      )}
      {etape === 'code' && (
        <EtapeCode
          description={`E-mail ${normaliserEmail(email)}`}
          onVerifier={verifierCode}
          onRetour={() => setEtape('email')}
          libelleRetour="Changer d’e-mail"
        />
      )}
      <CarteComptesTest
        comptes={COMPTES_TEST.filter((c) => c.role === 'admin')}
        onUtiliser={(c) => {
          setEmail(c.email ?? '');
          setErreur('');
        }}
      />
      <PiedConnexion magasin={magasin} />
    </div>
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
        setErreur('Numéro inconnu en démonstration, ou ce compte n’est pas un compte boutique. Utilisez un compte de test ci-dessous (données EXEMPLE).');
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
    <div className="page">
      <EnTete />
      <div className="bandeau-exemple">
        Démonstration — données EXEMPLE. Aucune donnée réelle.
      </div>
      {etape === 'identifiant' && (
        <>
          <h1>Ma boutique</h1>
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
          <button type="button" className="btn btn-secondaire espacement-haut" onClick={onRetour}>
            Retour à l’accueil
          </button>
          <p className="etiquette centre espacement-haut">
            Fonctionne hors ligne après la première connexion.
          </p>
        </>
      )}
      {etape === 'code' && (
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
      )}
      <div className="carte espacement-haut">
        <h3 style={{ marginTop: 0 }}>Comptes de test (démonstration)</h3>
        <p className="etiquette">Code personnel : {CODE_DEV} (EXEMPLE).</p>
        <ul className="liste-simple">
          <li>
            <div className="ligne">
              <span>+223 00 00 00 01</span>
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
          <li>
            <div className="ligne">
              <span>boutiquier@koroboro.example</span>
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
            <li key={c.telephoneLocal}>
              <div className="ligne">
                <span>+223 {c.telephoneLocal.replace(/(\d{2})(?=\d)/g, '$1 ')}</span>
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
      <PiedConnexion magasin={magasin} />
    </div>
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

  function verifierTelephone() {
    if (estEmail(telephone.trim())) {
      setErreur(ERREUR_TERRAIN_EMAIL);
      return;
    }
    const local = normaliserTelephone(telephone);
    const compte = COMPTES_TEST.find((c) => c.telephoneLocal === local);
    if (!compte || compte.role !== role) {
      setErreur('Numéro inconnu en démonstration pour ce rôle. Utilisez un compte de test ci-dessous (données EXEMPLE).');
      return;
    }
    setErreur('');
    setEtape('code');
  }

  async function verifierCode(code: string): Promise<string | null> {
    // v0.9.1 (D42) : chaque livreur a SON code personnel — le code d'un
    // autre livreur (y compris le 1234 de Moussa) est refusé ici.
    const compte = COMPTES_TEST.find((c) => c.telephoneLocal === normaliserTelephone(telephone));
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
    <div className="page">
      <EnTete />
      <div className="bandeau-exemple">
        Démonstration — données EXEMPLE. Aucune donnée réelle.
      </div>
      {etape === 'telephone' && (
        <>
          <h1>{titre}</h1>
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
          <button type="button" className="btn btn-secondaire espacement-haut" onClick={onRetour}>
            Retour à l’accueil
          </button>
        </>
      )}
      {etape === 'code' && (
        <EtapeCode
          description={`Numéro +223 ${normaliserTelephone(telephone).replace(/(\d{2})(?=\d)/g, '$1 ')}`}
          onVerifier={verifierCode}
          onRetour={() => setEtape('telephone')}
          libelleRetour="Changer de numéro"
          indiceCode="hors ligne, utilisez votre code personnel (EXEMPLE — voir les comptes de test ci-dessous)"
        />
      )}
      <CarteComptesTest
        comptes={COMPTES_TEST.filter((c) => c.role === role)}
        onUtiliser={(c) => {
          setTelephone(c.telephoneLocal);
          setErreur('');
        }}
      />
      <PiedConnexion magasin={magasin} />
    </div>
  );
}

/** Nom historique : l'écran d'entrée (choix de l'espace). */
export const EcranConnexion = EcranEntree;
