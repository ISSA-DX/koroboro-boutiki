// ---------------------------------------------------------------------------
// Inscription — Koroboro Boutiki (v0.9.3, D46)
// ---------------------------------------------------------------------------
// Parcours d'inscription d'un nouveau compte, dans le même langage design
// que la connexion (hero, carte de formulaire, champs professionnels) :
//   - Boutiquier : nom de la boutique, gérant, téléphone, quartier, repère,
//     moyen de paiement par défaut (mêmes champs que la création admin D41).
//   - Livreur / animateur : nom, téléphone, quartier.
//   - Admin : PAS d'auto-inscription (le compte admin est créé par le
//     système, comme aujourd'hui).
// Une inscription crée une DEMANDE envoyée à l'admin pour approbation —
// le modèle d'approbation existant ne change pas : pas de compte actif
// sans validation admin. Après envoi, l'écran de confirmation dit que la
// demande est en attente ; après approbation, la connexion fonctionne
// normalement ; après un refus, le motif s'affiche à la connexion.
// Le chemin existant (création par l'admin) reste intact et fonctionnel.
// Aucun numéro réel, aucun libellé masqué inventé : le numéro saisi pour
// le moyen de paiement sert à construire le libellé masqué, puis il est
// jeté — comme pour la création admin (D41).
// ---------------------------------------------------------------------------

import { useState } from 'react';
import {
  libelleTypeMoyenDefaut,
  moyenDefautDepuisSaisie,
} from '../data/seed';
import type { DemandeInscription, TypeMoyenDefaut } from '../data/seed';
import type { useMagasin } from '../lib/store';
import { AccentRole, CadreMotifsMali, ChampSaisie, HeroConnexion, IconeRole, MessageErreur, StatutConnexion } from './Connexion';
import type { RoleConnexion } from './Connexion';
import { Icone } from '../components/icones';

type Magasin = ReturnType<typeof useMagasin>;

/** Moyens de paiement par défaut proposés à l'inscription — les mêmes que
 *  pour la création admin (D41), « Espèces » proposé par défaut. */
const TYPES_DEFAUT: { id: TypeMoyenDefaut; label: string }[] = [
  { id: 'especes', label: 'Espèces' },
  { id: 'orange_money', label: 'Orange Money' },
  { id: 'moov_money', label: 'Moov Money' },
  { id: 'wave', label: 'Wave' },
  { id: 'carte_bancaire', label: 'Carte bancaire' },
];

const RESEAUX_CARTE = ['Visa', 'Mastercard', 'Autre carte'] as const;

/** 0.9.7 §9.2 : quartiers proposés à l'inscription = quartiers des
 *  boutiques graine (Kalaban Coura, Sébénikoro, Badalabougou).
 *  Hamdallaye et ACI 2000 ne figurent dans aucune donnée graine : ils ne
 *  sont pas proposés — ne pas inventer. « Autre » ouvre un champ libre. */
const QUARTIERS_INSCRIPTION = ['Kalaban Coura', 'Sébénikoro', 'Badalabougou'] as const;

/** Champ « Quartier » en liste (0.9.7 §9.2), avec « Autre (à préciser) ». */
function ChampQuartier({
  id,
  valeur,
  autre,
  onChanger,
  onChangerAutre,
  erreur,
  erreurAutre,
  onBlur,
}: {
  id: string;
  valeur: string;
  autre: string;
  onChanger: (v: string) => void;
  onChangerAutre: (v: string) => void;
  erreur?: string;
  erreurAutre?: string;
  onBlur?: () => void;
}) {
  return (
    <div className={`champ${erreur ? ' champ-erreur' : ''}`}>
      <label htmlFor={id}>Quartier *</label>
      <select id={id} value={valeur} onChange={(e) => onChanger(e.target.value)} onBlur={onBlur} aria-invalid={erreur ? true : undefined}>
        <option value="">— Choisir —</option>
        {QUARTIERS_INSCRIPTION.map((q) => (
          <option key={q} value={q}>{q}</option>
        ))}
        <option value="Autre (à préciser)">Autre (à préciser)</option>
      </select>
      {erreur && <MessageErreur message={erreur} />}
      {valeur === 'Autre (à préciser)' && (
        <ChampSaisie
          id={`${id}-autre`}
          label="Précisez votre quartier *"
          valeur={autre}
          onChanger={onChangerAutre}
          erreur={erreurAutre}
          placeholder="Votre quartier"
        />
      )}
    </div>
  );
}

/** Choix du moyen de paiement par défaut (même logique que la création
 *  admin D41) : le numéro saisi sert à construire le libellé masqué,
 *  puis il est jeté — aucune donnée bancaire conservée. */
function ChoixMoyenDefaut({
  typeDefaut,
  setTypeDefaut,
  detailCompte,
  setDetailCompte,
  reseauCarte,
  setReseauCarte,
  derniersChiffres,
  setDerniersChiffres,
}: {
  typeDefaut: TypeMoyenDefaut;
  setTypeDefaut: (t: TypeMoyenDefaut) => void;
  detailCompte: string;
  setDetailCompte: (v: string) => void;
  reseauCarte: string;
  setReseauCarte: (v: string) => void;
  derniersChiffres: string;
  setDerniersChiffres: (v: string) => void;
}) {
  const labelDetail =
    typeDefaut === 'orange_money'
      ? 'Numéro Orange Money (8 chiffres)'
      : typeDefaut === 'moov_money'
        ? 'Numéro Moov Money (8 chiffres)'
        : 'Numéro Wave (8 chiffres)';
  return (
    <div className="champ">
      <label id="label-moyen-defaut">Moyen de paiement par défaut</label>
      <p className="champ-aide" id="aide-moyen-defaut">
        Ce moyen servira à recevoir vos remboursements et paiements. Vous pourrez le changer ensuite, ou demander à
        l’admin de le changer.
      </p>
      <div className="chips" role="group" aria-labelledby="label-moyen-defaut">
        {TYPES_DEFAUT.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`chip ${typeDefaut === t.id ? 'actif' : ''}`}
            onClick={() => setTypeDefaut(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>
      {typeDefaut !== 'especes' && typeDefaut !== 'carte_bancaire' && (
        <ChampSaisie
          id="detail-compte"
          label={labelDetail}
          aide="Seuls les 2 derniers chiffres seront conservés, sous forme masquée."
          valeur={detailCompte}
          onChanger={(v) => setDetailCompte(v.replace(/\D/g, '').slice(0, 8))}
          type="tel"
          inputMode="tel"
          maxLength={8}
          placeholder="00 00 00 01"
        />
      )}
      {typeDefaut === 'carte_bancaire' && (
        <>
          <div className="champ">
            <label htmlFor="reseau-carte">Réseau de la carte</label>
            <select
              id="reseau-carte"
              value={reseauCarte}
              onChange={(e) => setReseauCarte(e.target.value)}
            >
              {RESEAUX_CARTE.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
          <ChampSaisie
            id="derniers-chiffres"
            label="4 derniers chiffres de la carte"
            aide="Seuls les 4 derniers chiffres seront conservés, sous forme masquée. Jamais le numéro complet."
            valeur={derniersChiffres}
            onChanger={(v) => setDerniersChiffres(v.replace(/\D/g, '').slice(0, 4))}
            type="tel"
            inputMode="numeric"
            maxLength={4}
            placeholder="1234"
          />
        </>
      )}
    </div>
  );
}

/** Formulaire d'inscription boutiquier (D46) : mêmes champs que la
 *  création admin D41. Envoi → demande « en attente » côté admin.
 *  0.9.7 §9.1 : validation à la sortie de chaque champ (onBlur) avec
 *  message sous le champ ; bouton désactivé tant qu'un champ requis est
 *  invalide ou vide ; focus sur le premier champ invalide au tap.
 *  0.9.7 §9.2 : quartier en liste ; repère libellé « Repère (point de
 *  repère) ». Pas de champ « code » : le code est attribué par l'admin
 *  après approbation (démo 1234) — la règle « code à 4 chiffres » de la
 *  spec ne peut pas s'appliquer à ce formulaire. */
function FormulaireInscriptionBoutiquier({
  magasin,
  onEnvoyee,
  onRetour,
}: {
  magasin: Magasin;
  onEnvoyee: (demande: DemandeInscription) => void;
  onRetour: () => void;
}) {
  const [nom, setNom] = useState('');
  const [gerant, setGerant] = useState('');
  const [telephone, setTelephone] = useState('');
  const [quartier, setQuartier] = useState('');
  const [quartierAutre, setQuartierAutre] = useState('');
  const [repere, setRepere] = useState('');
  const [typeDefaut, setTypeDefaut] = useState<TypeMoyenDefaut>('especes');
  const [detailCompte, setDetailCompte] = useState('');
  const [reseauCarte, setReseauCarte] = useState<string>('Visa');
  const [derniersChiffres, setDerniersChiffres] = useState('');
  const [message, setMessage] = useState('');
  const [enCours, setEnCours] = useState(false);
  const [touches, setTouches] = useState<Record<string, boolean>>({});

  const erreurs: Record<string, string> = {
    nom: nom.trim().length >= 2 ? '' : 'Indiquez le nom de la boutique.',
    gerant: gerant.trim().length >= 2 ? '' : 'Indiquez le nom du gérant ou de la gérante.',
    telephone: telephone.replace(/\D/g, '').length >= 8 ? '' : 'Numéro incomplet — vérifiez le numéro.',
    quartier: quartier !== '' ? '' : 'Choisissez votre quartier.',
    quartierAutre: quartier === 'Autre (à préciser)' ? (quartierAutre.trim().length >= 2 ? '' : 'Précisez votre quartier.') : '',
    repere: repere.trim().length >= 3 ? '' : 'Indiquez un repère pour que le livreur vous trouve.',
  };
  const quartierFinal = quartier === 'Autre (à préciser)' ? quartierAutre.trim() : quartier;
  const champsOrdre = ['nom', 'gerant', 'telephone', 'quartier', 'quartierAutre', 'repere'] as const;
  const formulaireValide = champsOrdre.every((c) => erreurs[c] === '') && quartierFinal !== '';
  const erreurAffichee = (c: string) => (touches[c] ? erreurs[c] : '');

  function envoyer() {
    if (!formulaireValide) {
      setTouches({ nom: true, gerant: true, telephone: true, quartier: true, quartierAutre: true, repere: true });
      const premier = champsOrdre.find((c) => erreurs[c] !== '');
      if (premier) document.getElementById(`inscription-boutiquier-${premier}`)?.focus();
      return;
    }
    setEnCours(true);
    const { defaut: moyenDefaut, erreur: erreurMoyen } = moyenDefautDepuisSaisie(
      typeDefaut,
      typeDefaut === 'carte_bancaire' ? derniersChiffres : detailCompte,
      typeDefaut === 'carte_bancaire' ? reseauCarte : undefined,
    );
    if (erreurMoyen || !moyenDefaut) {
      setMessage(erreurMoyen ?? 'Choisissez un moyen de paiement par défaut.');
      setEnCours(false);
      return;
    }
    const { demande, erreur: erreurStore } = magasin.soumettreDemandeInscription({
      role: 'boutiquier',
      nom: nom.trim(),
      gerant: gerant.trim(),
      telephone: telephone.replace(/\D/g, ''),
      quartier: quartierFinal,
      repere: repere.trim(),
      moyenDefaut,
    });
    setEnCours(false);
    if (erreurStore || !demande) {
      setMessage(erreurStore ?? 'L’envoi de la demande a échoué.');
      return;
    }
    onEnvoyee(demande);
  }

  return (
    <div className="connexion-carte">
      <button type="button" className="btn-lien" onClick={onRetour}>‹ Retour aux profils</button>
      <h1>Créer un compte boutique</h1>
      <p className="etiquette">
        Votre demande sera envoyée à l’admin. Une fois approuvée, vous pourrez vous connecter avec votre numéro de
        téléphone et le code 1234 (démonstration, EXEMPLE).
      </p>
      <div className="bandeau-info">
        Après l’envoi, l’admin vérifie votre demande. Vous pourrez vous connecter dès qu’elle est approuvée.
      </div>
      <ChampSaisie
        id="inscription-boutiquier-nom"
        label="Nom de la boutique *"
        aide="Le nom de votre boutique de quartier."
        valeur={nom}
        onChanger={setNom}
        erreur={erreurAffichee('nom')}
        onBlur={() => setTouches((a) => ({ ...a, nom: true }))}
        placeholder="Ex. : Boutique de Mariam"
      />
      <ChampSaisie
        id="inscription-boutiquier-gerant"
        label="Gérant ou gérante *"
        valeur={gerant}
        onChanger={setGerant}
        erreur={erreurAffichee('gerant')}
        onBlur={() => setTouches((a) => ({ ...a, gerant: true }))}
        placeholder="Ex. : Mariam Diallo"
      />
      <ChampSaisie
        id="inscription-boutiquier-telephone"
        label="Téléphone *"
        aide="Votre numéro de téléphone à 8 chiffres (sans le +223). Il servira à vous connecter."
        type="tel"
        inputMode="tel"
        valeur={telephone}
        onChanger={(v) => setTelephone(v.replace(/[^0-9]/g, '').slice(0, 8))}
        erreur={erreurAffichee('telephone')}
        onBlur={() => setTouches((a) => ({ ...a, telephone: true }))}
        prefixe={<span className="champ-prefixe">+223</span>}
        placeholder="XX XX XX XX"
        maxLength={8}
      />
      <ChampQuartier
        id="inscription-boutiquier-quartier"
        valeur={quartier}
        autre={quartierAutre}
        onChanger={setQuartier}
        onChangerAutre={setQuartierAutre}
        erreur={erreurAffichee('quartier')}
        erreurAutre={erreurAffichee('quartierAutre')}
        onBlur={() => setTouches((a) => ({ ...a, quartier: true }))}
      />
      <ChampSaisie
        id="inscription-boutiquier-repere"
        label="Repère (point de repère) *"
        aide="pour que le livreur vous trouve"
        valeur={repere}
        onChanger={setRepere}
        erreur={erreurAffichee('repere')}
        onBlur={() => setTouches((a) => ({ ...a, repere: true }))}
        placeholder="Ex. : près du marché, rue du dispensaire"
      />
      <ChoixMoyenDefaut
        typeDefaut={typeDefaut}
        setTypeDefaut={setTypeDefaut}
        detailCompte={detailCompte}
        setDetailCompte={setDetailCompte}
        reseauCarte={reseauCarte}
        setReseauCarte={setReseauCarte}
        derniersChiffres={derniersChiffres}
        setDerniersChiffres={setDerniersChiffres}
      />
      {message && <MessageErreur message={message} />}
      <button type="button" className="btn btn-primaire" disabled={!formulaireValide || enCours} onClick={envoyer}>
        {enCours ? 'Envoi en cours…' : 'Envoyer ma demande'}
      </button>
      <p className="etiquette">En envoyant, vous acceptez les règles du pilote (EXEMPLE).</p>
    </div>
  );
}

/** Formulaire d'inscription livreur / animateur (D46) : nom, téléphone,
 *  quartier. Envoi → demande « en attente » côté admin.
 *  0.9.7 §9.1/§9.2 : même validation au blur et même liste de quartiers
 *  que le formulaire boutiquier (sans le repère). */
function FormulaireInscriptionTerrain({
  magasin,
  role,
  onEnvoyee,
  onRetour,
}: {
  magasin: Magasin;
  role: 'livreur' | 'animateur';
  onEnvoyee: (demande: DemandeInscription) => void;
  onRetour: () => void;
}) {
  const [nom, setNom] = useState('');
  const [telephone, setTelephone] = useState('');
  const [quartier, setQuartier] = useState('');
  const [quartierAutre, setQuartierAutre] = useState('');
  const [erreur, setErreur] = useState('');
  const [enCours, setEnCours] = useState(false);
  const [touches, setTouches] = useState<Record<string, boolean>>({});
  const prefixe = `inscription-${role}`;
  const titre = role === 'livreur' ? 'Créer un compte livreur' : 'Créer un compte animateur';

  const erreurs: Record<string, string> = {
    nom: nom.trim().length >= 2 ? '' : 'Indiquez votre nom complet.',
    telephone: telephone.replace(/\D/g, '').length >= 8 ? '' : 'Numéro incomplet — vérifiez le numéro.',
    quartier: quartier !== '' ? '' : 'Choisissez votre quartier.',
    quartierAutre: quartier === 'Autre (à préciser)' ? (quartierAutre.trim().length >= 2 ? '' : 'Précisez votre quartier.') : '',
  };
  const quartierFinal = quartier === 'Autre (à préciser)' ? quartierAutre.trim() : quartier;
  const champsOrdre = ['nom', 'telephone', 'quartier', 'quartierAutre'] as const;
  const formulaireValide = champsOrdre.every((c) => erreurs[c] === '') && quartierFinal !== '';
  const erreurAffichee = (c: string) => (touches[c] ? erreurs[c] : '');

  function envoyer() {
    if (!formulaireValide) {
      setTouches({ nom: true, telephone: true, quartier: true, quartierAutre: true });
      const premier = champsOrdre.find((c) => erreurs[c] !== '');
      if (premier) document.getElementById(`${prefixe}-${premier}`)?.focus();
      return;
    }
    setEnCours(true);
    const { demande, erreur: erreurStore } = magasin.soumettreDemandeInscription({
      role,
      nom: nom.trim(),
      telephone: telephone.replace(/\D/g, ''),
      quartier: quartierFinal,
    });
    setEnCours(false);
    if (erreurStore || !demande) {
      setErreur(erreurStore ?? 'L’envoi de la demande a échoué.');
      return;
    }
    onEnvoyee(demande);
  }

  return (
    <div className="connexion-carte">
      <h1>{titre}</h1>
      <p className="etiquette">
        Votre demande sera envoyée à l’admin. Une fois approuvée, vous pourrez vous connecter avec votre numéro de
        téléphone et le code personnel que l’admin vous attribuera.
      </p>
      <div className="bandeau-info">
        Après l’envoi, l’admin vérifie votre demande. Vous pourrez vous connecter dès qu’elle est approuvée.
      </div>
      <ChampSaisie
        id={`${prefixe}-nom`}
        label="Nom complet *"
        aide="Votre nom et prénom."
        valeur={nom}
        onChanger={(v) => {
          setNom(v);
          if (erreur) setErreur('');
        }}
        erreur={erreurAffichee('nom')}
        onBlur={() => setTouches((a) => ({ ...a, nom: true }))}
        placeholder="Moussa Traoré"
        autoComplete="name"
      />
      <ChampSaisie
        id={`${prefixe}-telephone`}
        label="Numéro de téléphone *"
        aide="Votre numéro de téléphone à 8 chiffres (sans le +223). Il servira à vous connecter."
        valeur={telephone}
        onChanger={(v) => {
          setTelephone(v.replace(/\D/g, '').slice(0, 8));
          if (erreur) setErreur('');
        }}
        erreur={erreurAffichee('telephone')}
        onBlur={() => setTouches((a) => ({ ...a, telephone: true }))}
        type="tel"
        inputMode="tel"
        maxLength={8}
        placeholder="70 00 00 03"
        autoComplete="tel"
        prefixe={<span className="champ-prefixe">+223</span>}
      />
      <ChampQuartier
        id={`${prefixe}-quartier`}
        valeur={quartier}
        autre={quartierAutre}
        onChanger={setQuartier}
        onChangerAutre={setQuartierAutre}
        erreur={erreurAffichee('quartier')}
        erreurAutre={erreurAffichee('quartierAutre')}
        onBlur={() => setTouches((a) => ({ ...a, quartier: true }))}
      />
      {erreur && <MessageErreur message={erreur} />}
      <button type="button" className="btn btn-primaire" onClick={envoyer} disabled={!formulaireValide || enCours}>
        {enCours ? 'Envoi en cours…' : 'Envoyer ma demande'}
      </button>
      <p className="etiquette">En envoyant, vous acceptez les règles du pilote (EXEMPLE).</p>
      <button type="button" className="btn-lien espacement-haut" onClick={onRetour}>
        Retour
      </button>
    </div>
  );
}

/** Écran de confirmation après envoi de la demande (D46) : récapitulatif
 *  de ce qui a été envoyé + état « en attente de vérification par l'admin ». */
function ConfirmationDemande({
  demande,
  onRetour,
}: {
  demande: DemandeInscription;
  onRetour: () => void;
}) {
  return (
    <div className="connexion-carte">
      <h1>Demande envoyée !</h1>
      <p className="etiquette">
        Votre compte est en attente de vérification par l’admin. Vous pourrez vous connecter une fois l’admin approuvé.
        Si la demande est refusée, le motif s’affichera quand vous essayerez de vous connecter.
      </p>
      <p className="etiquette">
        L’admin vérifie généralement sous 24 h — sinon, appelez votre animateur de quartier.
      </p>
      <div className="carte">
        <h3 style={{ marginTop: 0 }}>Récapitulatif de votre demande</h3>
        <ul className="liste-simple">
          <li>
            {demande.role === 'boutiquier' ? 'Boutique' : 'Nom'} : <strong>{demande.nom}</strong>
          </li>
          {demande.gerant && (
            <li>
              Gérant(e) : <strong>{demande.gerant}</strong>
            </li>
          )}
          <li>
            Téléphone : <strong>+223 {demande.telephoneLocal.replace(/(\d{2})(?=\d)/g, '$1 ')}</strong>
          </li>
          <li>
            Quartier : <strong>{demande.quartier}</strong>
          </li>
          {demande.repere && (
            <li>
              Repère : <strong>{demande.repere}</strong>
            </li>
          )}
          {demande.moyenDefaut && (
            <li>
              Moyen de paiement par défaut : <strong>{libelleTypeMoyenDefaut(demande.moyenDefaut.type)}</strong>
            </li>
          )}
          <li>
            Envoyée le : <strong>{demande.creeLe}</strong>
          </li>
        </ul>
      </div>
      <button type="button" className="btn btn-primaire" onClick={onRetour}>
        Retour à la connexion
      </button>
    </div>
  );
}

/** Parcours d'inscription (D46) : choix du rôle → formulaire → confirmation.
 *  L'admin n'a pas d'auto-inscription : son compte est créé par le système. */
export function EcranInscription({
  magasin,
  onRetour,
}: {
  magasin: Magasin;
  onRetour: () => void;
}) {
  const [etape, setEtape] = useState<'choix' | 'boutiquier' | 'livreur' | 'animateur' | 'confirmee'>('choix');
  const [demande, setDemande] = useState<DemandeInscription | null>(null);

  function envoyee(d: DemandeInscription) {
    setDemande(d);
    setEtape('confirmee');
  }

  // Créativité v2 — le thème suit le rôle choisi : le formulaire et la
  // confirmation reprennent la couleur du rôle (boutique terracotta,
  // livreur ambre, animateur vert) ; le choix du rôle reste ambre.
  const roleChoisi = etape === 'confirmee' ? demande?.role : etape === 'boutiquier' || etape === 'livreur' || etape === 'animateur' ? etape : undefined;
  const roleTheme: RoleConnexion | undefined =
    roleChoisi === 'boutiquier' ? 'boutique' : roleChoisi === 'livreur' || roleChoisi === 'animateur' ? roleChoisi : undefined;

  return (
    <CadreMotifsMali role={roleTheme}>
      <HeroConnexion />
      <div className="bandeau-exemple">
        Démonstration — données EXEMPLE. Aucune donnée réelle.
      </div>
      <StatutConnexion enLigne={magasin.enLigne} />
      {etape === 'choix' && (
        <>
          <h1>Créer un compte</h1>
          <p className="etiquette">
            Votre demande sera vérifiée par l’admin avant l’activation du compte. Choisissez votre rôle pour commencer.
          </p>
          <div className="bandeau-info">
            L’espace Admin n’a pas d’inscription — l’admin est créé par Koroboro.
          </div>
          <div className="roles-liste">
            <button
              type="button"
              className="role-carte role-carte-principale role-boutique"
              aria-label="Ma boutique — créer un compte boutique"
              onClick={() => setEtape('boutiquier')}
            >
              <span className="role-icone" aria-hidden="true">
                <IconeRole role="boutique" />
              </span>
              <span className="role-texte">
                <span className="role-titre">Ma boutique</span>
                <span className="role-desc">Je gère une boutique de quartier</span>
              </span>
              <span className="role-chevron" aria-hidden="true"><Icone nom="chevron-droit" taille={26} /></span>
              <AccentRole role="boutique" />
            </button>
          </div>
          <div className="roles-grille">
            <button
              type="button"
              className="role-carte role-livreur"
              aria-label="Livreur — créer un compte livreur"
              onClick={() => setEtape('livreur')}
            >
              <span className="role-icone" aria-hidden="true">
                <IconeRole role="livreur" />
              </span>
              <span className="role-texte">
                <span className="role-titre">Livreur</span>
                <span className="role-desc">Je livre les boutiques</span>
              </span>
              <span className="role-chevron" aria-hidden="true"><Icone nom="chevron-droit" taille={26} /></span>
            </button>
            <button
              type="button"
              className="role-carte role-animateur"
              aria-label="Animateur — créer un compte animateur"
              onClick={() => setEtape('animateur')}
            >
              <span className="role-icone" aria-hidden="true">
                <IconeRole role="animateur" />
              </span>
              <span className="role-texte">
                <span className="role-titre">Animateur</span>
                <span className="role-desc">J’anime un quartier</span>
              </span>
              <span className="role-chevron" aria-hidden="true"><Icone nom="chevron-droit" taille={26} /></span>
            </button>
          </div>

          <button type="button" className="btn-lien espacement-haut" onClick={onRetour}>
            Retour à la connexion
          </button>
        </>
      )}
      {etape === 'boutiquier' && (
        <FormulaireInscriptionBoutiquier magasin={magasin} onEnvoyee={envoyee} onRetour={() => setEtape('choix')} />
      )}
      {etape === 'livreur' && (
        <FormulaireInscriptionTerrain magasin={magasin} role="livreur" onEnvoyee={envoyee} onRetour={() => setEtape('choix')} />
      )}
      {etape === 'animateur' && (
        <FormulaireInscriptionTerrain magasin={magasin} role="animateur" onEnvoyee={envoyee} onRetour={() => setEtape('choix')} />
      )}
      {etape === 'confirmee' && demande && <ConfirmationDemande demande={demande} onRetour={onRetour} />}
      {/* v0.9.4 : pas de pied de connexion pendant l'inscription (ni carte
          hors-ligne, ni version) — l'écran se termine sur l'action. */}
    </CadreMotifsMali>
  );
}
