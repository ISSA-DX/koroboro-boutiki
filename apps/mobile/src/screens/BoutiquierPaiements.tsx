// ---------------------------------------------------------------------------
// « Mes moyens de paiement » (v0.9.0) — le boutiquier enregistre ses
// moyens de paiement : comptes Orange Money / Moov Money / Wave et carte
// bancaire (prête pour la tokenisation).
// ---------------------------------------------------------------------------
// SÉCURITÉ — RÈGLE ABSOLUE : aucun numéro complet, aucun PIN, aucun CVV
// n'est jamais stocké. Cet écran ne conserve QUE l'affichage masqué
// (2 derniers chiffres pour un téléphone, 4 pour une carte) : le numéro
// saisi sert uniquement à construire le libellé masqué, puis il est
// jeté — il ne passe jamais dans le store, ni dans la file de synchro.
// La carte bancaire n'est pas reliée à un vrai prestataire tant que
// l'intégration n'est pas branchée (SIMULATION étiquetée) : en
// production, le numéro partira directement vers le prestataire qui
// renverra un jeton (tokenisation) — Koroboro ne verra jamais le numéro.
// ---------------------------------------------------------------------------

import { useState } from 'react';
import {
  MOYEN_DEFAUT_ESPECES,
  detecterReseauCarte,
  libelleStatutDemande,
  libelleTypeMoyenEnregistre,
  luhnValide,
  masquerCarte,
  masquerTelephone,
  normaliserTelephone,
} from '../data/seed';
import type { MoyenDefaut, TypeMoyenDefaut, TypeMoyenEnregistre } from '../data/seed';
import type { useMagasin } from '../lib/store';
import { BandeauExemple, BarreSynchro } from '../components/ui';
import { Icone } from '../components/icones';
import type { NavigationBoutiquier } from './Boutiquier';
import { ResumeMoyens098, ScanCarte098 } from './Operations098';

type Magasin = ReturnType<typeof useMagasin>;

const OPERATEURS: { id: TypeMoyenEnregistre; label: string }[] = [
  { id: 'orange_money', label: 'Orange Money' },
  { id: 'moov_money', label: 'Moov Money' },
  { id: 'wave', label: 'Wave' },
];

/** Expiration MM/AA : format valide et date dans le futur. */
export function expirationValide(saisie: string): boolean {
  const m = /^(\d{2})\/(\d{2})$/.exec((saisie || '').trim());
  if (!m) return false;
  const mois = Number(m[1]);
  const annee = 2000 + Number(m[2]);
  if (mois < 1 || mois > 12) return false;
  const maintenant = new Date();
  if (annee < maintenant.getFullYear()) return false;
  if (annee === maintenant.getFullYear() && mois < maintenant.getMonth() + 1) return false;
  return true;
}

export function MoyensPaiementBoutiquier({ magasin, nav }: { magasin: Magasin; nav: NavigationBoutiquier }) {
  const boutiqueId = magasin.etat.boutiqueId;
  const boutique = magasin.boutiques.find((b) => b.id === boutiqueId);
  const defaut = boutique?.moyenPaiementDefaut ?? { ...MOYEN_DEFAUT_ESPECES };
  const moyens = (magasin.etat.moyensEnregistres[boutiqueId] ?? []).filter((x) => x.actif);
  const demandes = magasin.etat.demandesChangementMoyen.filter((d) => d.boutiqueId === boutiqueId);
  const demandeEnAttente = demandes.find((d) => d.statut === 'en_attente');
  const derniereDemandeTraitee = demandes.find((d) => d.statut !== 'en_attente');

  // --- Compte mobile money --------------------------------------------------
  const [operateur, setOperateur] = useState<TypeMoyenEnregistre>('orange_money');
  const [numeroCompte, setNumeroCompte] = useState('');
  const [messageCompte, setMessageCompte] = useState('');
  const [erreurCompte, setErreurCompte] = useState('');

  // --- Carte bancaire -------------------------------------------------------
  const [numeroCarte, setNumeroCarte] = useState('');
  const [expiration, setExpiration] = useState('');
  const [titulaire, setTitulaire] = useState('');
  const [messageCarte, setMessageCarte] = useState('');
  const [erreurCarte, setErreurCarte] = useState('');

  // --- Moyen par défaut (v0.9.1, D41) ---------------------------------------
  const [messageDefaut, setMessageDefaut] = useState('');
  const [erreurDefaut, setErreurDefaut] = useState('');
  // 0.9.4 : retrait en deux temps — la confirmation est demandée en ligne.
  const [retraitDemande, setRetraitDemande] = useState<string | null>(null);
  const [choixDemande, setChoixDemande] = useState<string>('especes');
  const [messageDemande, setMessageDemande] = useState('');
  const [erreurDemande, setErreurDemande] = useState('');

  function definirDefaut(defautChoisi: MoyenDefaut) {
    const erreur = magasin.definirMoyenDefaut(boutiqueId, defautChoisi);
    if (erreur) {
      setErreurDefaut(erreur);
      setMessageDefaut('');
      return;
    }
    setErreurDefaut('');
    setMessageDefaut(`Moyen de paiement par défaut : ${defautChoisi.labelMasque}.`);
  }

  function envoyerDemande() {
    let defautDemande: MoyenDefaut;
    if (choixDemande === 'especes') {
      defautDemande = { ...MOYEN_DEFAUT_ESPECES };
    } else {
      const moyen = moyens.find((m) => m.id === choixDemande);
      if (!moyen) {
        setErreurDemande('Choisissez un moyen de paiement.');
        setMessageDemande('');
        return;
      }
      defautDemande = {
        type: moyen.type as TypeMoyenDefaut,
        labelMasque: moyen.labelMasque,
        derniersChiffres: moyen.derniersChiffres,
        moyenId: moyen.id,
        ...(moyen.reseau ? { reseau: moyen.reseau } : {}),
        ...(moyen.titulaire ? { titulaire: moyen.titulaire } : {}),
      };
    }
    const erreur = magasin.demanderChangementMoyen(boutiqueId, defautDemande);
    if (erreur) {
      setErreurDemande(erreur);
      setMessageDemande('');
      return;
    }
    setErreurDemande('');
    setMessageDemande(`Demande envoyée à l’admin : passer au moyen par défaut « ${defautDemande.labelMasque} ».`);
  }

  function enregistrerCompte() {
    const local = normaliserTelephone(numeroCompte);
    if (!/^\d{8}$/.test(local)) {
      setErreurCompte('Écrivez un numéro malien à 8 chiffres (ex. 70 00 00 01).');
      setMessageCompte('');
      return;
    }
    // Le numéro complet sert uniquement à construire le libellé masqué,
    // puis il est jeté : seuls les 2 derniers chiffres sont conservés.
    const labelMasque = `${libelleTypeMoyenEnregistre(operateur)} ${masquerTelephone(local)}`;
    const erreur = magasin.enregistrerMoyen({
      boutiqueId,
      type: operateur,
      labelMasque,
      derniersChiffres: local.slice(-2),
      actif: true,
    });
    if (erreur) {
      setErreurCompte(erreur);
      setMessageCompte('');
      return;
    }
    setErreurCompte('');
    setMessageCompte(`Compte enregistré : ${labelMasque}. Seul cet affichage masqué est conservé.`);
    setNumeroCompte('');
  }

  function enregistrerCarte() {
    const chiffres = (numeroCarte || '').replace(/\D/g, '');
    if (!luhnValide(chiffres)) {
      setErreurCarte('Numéro de carte invalide : vérifiez les chiffres saisis.');
      setMessageCarte('');
      return;
    }
    if (!expirationValide(expiration)) {
      setErreurCarte('Date d’expiration invalide : écrivez MM/AA, dans le futur (ex. 12/28).');
      setMessageCarte('');
      return;
    }
    // Le numéro complet et la date servent uniquement à construire
    // l'affichage masqué, puis ils sont jetés : seuls les 4 derniers
    // chiffres et le réseau sont conservés. Aucun CVV n'est demandé.
    const labelMasque = `Carte ${masquerCarte(chiffres)}`;
    const erreur = magasin.enregistrerMoyen({
      boutiqueId,
      type: 'carte_bancaire',
      labelMasque,
      derniersChiffres: chiffres.slice(-4),
      reseau: detecterReseauCarte(chiffres),
      titulaire: titulaire.trim() || undefined,
      actif: true,
    });
    if (erreur) {
      setErreurCarte(erreur);
      setMessageCarte('');
      return;
    }
    setErreurCarte('');
    setMessageCarte(
      `Carte enregistrée : ${labelMasque} (${detecterReseauCarte(chiffres)}). Seuls les 4 derniers chiffres sont conservés — votre numéro complet n’est stocké nulle part.`,
    );
    setNumeroCarte('');
    setExpiration('');
    setTitulaire('');
  }

  return (
    <div className="page">
      <BarreSynchro
        enLigne={magasin.enLigne}
        derniereSynchro={magasin.etat.derniereSynchro}
        enAttente={magasin.enAttente}
        onSynchroniser={magasin.synchroniserMaintenant}
      />
      <button type="button" className="btn btn-secondaire btn-petit" onClick={() => nav.allerOnglet('boutique')} style={{ marginBottom: 12 }}>
        <span className="icone-texte"><Icone nom="fleche-gauche" taille={18} /> Retour</span>
      </button>
      <h1>Mes moyens de paiement</h1>
      <BandeauExemple />
      <div className="bandeau-simulation">
        SIMULATION — l’enregistrement ne relie pas encore votre compte à un vrai prestataire.
        Aucun argent ne bouge tant que l’intégration Orange Money / Moov Money / Wave / carte
        n’est pas branchée. Votre numéro complet n’est jamais conservé : seul l’affichage
        masqué ci-dessous est gardé.
      </div>

      <ResumeMoyens098 />
      <ScanCarte098 magasin={magasin} />
      <h2>Mes comptes enregistrés</h2>
      <p className="etiquette">
        Moyen de paiement par défaut : <strong>{defaut.labelMasque}</strong> — c’est celui qui sera
        proposé en premier pour vos règlements. Changez-le ci-dessous, ou demandez le changement à l’admin.
      </p>
      {erreurDefaut && (
        <div className="bandeau-erreur" role="alert">{erreurDefaut}</div>
      )}
      {messageDefaut && <div className="bandeau-info">{messageDefaut}</div>}
      {moyens.length === 0 ? (
        <p>Aucun moyen de paiement enregistré pour le moment.</p>
      ) : (
        <ul className="liste-simple">
          {moyens.map((m) => {
            const estDefaut = defaut.moyenId === m.id;
            return (
              <li key={m.id}>
                <div className="ligne">
                  <span>
                    <strong>{m.labelMasque}</strong>
                    {m.reseau ? ` · ${m.reseau}` : ''}
                    {m.titulaire ? ` · ${m.titulaire}` : ''}
                  </span>
                  {estDefaut ? (
                    <span className="pastille pastille-ok">Par défaut</span>
                  ) : (
                    <span className="pastille pastille-gris">Actif</span>
                  )}
                </div>
                <p className="etiquette">Enregistré le {m.creeLe} · Seul cet affichage masqué est conservé.</p>
                <div className="pile-actions" style={{ marginTop: 8 }}>
                  {!estDefaut && (
                    <button
                      type="button"
                      className="btn btn-secondaire btn-petit"
                      onClick={() =>
                        definirDefaut({
                          type: m.type as TypeMoyenDefaut,
                          labelMasque: m.labelMasque,
                          derniersChiffres: m.derniersChiffres,
                          moyenId: m.id,
                          ...(m.reseau ? { reseau: m.reseau } : {}),
                          ...(m.titulaire ? { titulaire: m.titulaire } : {}),
                        })
                      }
                    >
                      Définir par défaut
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-danger-doux"
                    onClick={() => setRetraitDemande(m.id)}
                  >
                    Retirer ce moyen
                  </button>
                  {retraitDemande === m.id && (
                    <div>
                      <strong>Retirer ce moyen ?</strong>
                      <div className="rangee-actions" style={{ marginTop: 8 }}>
                        <button
                          type="button"
                          className="btn btn-petit btn-danger"
                          onClick={() => {
                            magasin.supprimerMoyen(m.id);
                            setRetraitDemande(null);
                          }}
                        >
                          Oui, retirer
                        </button>
                        <button
                          type="button"
                          className="btn btn-petit btn-lien"
                          onClick={() => setRetraitDemande(null)}
                        >
                          Annuler
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <h2>Demander le changement à l’admin</h2>
      <div className="carte">
        <p className="etiquette">
          Vous pouvez aussi demander à l’admin de changer votre moyen par défaut — par exemple si
          vous ne pouvez pas le changer vous-même. L’admin appliquera ou refusera votre demande,
          et vous verrez sa réponse ici.
        </p>
        {erreurDemande && (
          <div className="bandeau-erreur" role="alert">{erreurDemande}</div>
        )}
        {messageDemande && <div className="bandeau-info">{messageDemande}</div>}
        {demandeEnAttente ? (
          <p>
            <strong>Demande en attente :</strong> passer au moyen « {demandeEnAttente.labelMasque} »
            (envoyée le {demandeEnAttente.creeLe}) — {libelleStatutDemande(demandeEnAttente.statut)}.
          </p>
        ) : (
          <>
            <label htmlFor="choix-demande">Nouveau moyen par défaut souhaité</label>
            <select
              id="choix-demande"
              value={choixDemande}
              onChange={(e) => {
                setChoixDemande(e.target.value);
                setErreurDemande('');
                setMessageDemande('');
              }}
            >
              <option value="especes">Espèces</option>
              {moyens.map((m) => (
                <option key={m.id} value={m.id}>{m.labelMasque}</option>
              ))}
            </select>
            <button type="button" className="btn btn-primaire" onClick={envoyerDemande} disabled={moyens.length === 0}>
              Envoyer la demande à l’admin
            </button>
            {moyens.length === 0 && (
              <p className="etiquette" style={{ marginTop: 8 }}>
                Vous n’avez qu’un moyen : Espèces. Enregistrez un compte mobile money ou une carte ci-dessous pour pouvoir demander un autre moyen par défaut.
              </p>
            )}
          </>
        )}
        {derniereDemandeTraitee && (
          <p className="etiquette" style={{ marginTop: 8 }}>
            Dernière demande traitée : « {derniereDemandeTraitee.labelMasque} » —{' '}
            {libelleStatutDemande(derniereDemandeTraitee.statut)}
            {derniereDemandeTraitee.traiteLe ? ` le ${derniereDemandeTraitee.traiteLe}` : ''}
            {derniereDemandeTraitee.statut === 'refusee' && derniereDemandeTraitee.motifRefus
              ? ` — motif : ${derniereDemandeTraitee.motifRefus}`
              : ''}
            .
          </p>
        )}
      </div>

      <h2>Ajouter un compte mobile money</h2>
      <div className="carte">
        <div className="chips" role="tablist" aria-label="Opérateur">
          {OPERATEURS.map((o) => (
            <button
              key={o.id}
              type="button"
              className={`chip ${operateur === o.id ? 'actif' : ''}`}
              onClick={() => {
                setOperateur(o.id);
                setErreurCompte('');
                setMessageCompte('');
              }}
            >
              {o.label}
            </button>
          ))}
        </div>
        <label htmlFor="numero-compte">Numéro {libelleTypeMoyenEnregistre(operateur)} (8 chiffres)</label>
        <input
          id="numero-compte"
          type="tel"
          inputMode="numeric"
          value={numeroCompte}
          onChange={(e) => setNumeroCompte(e.target.value)}
          placeholder="Ex. 70 00 00 01"
        />
        <p className="etiquette">
          Seuls les 2 derniers chiffres seront conservés, sous la forme « +223 ••• •• 01 ».
          Votre numéro complet n’est stocké nulle part.
        </p>
        {erreurCompte && (
          <div className="bandeau-erreur" role="alert">{erreurCompte}</div>
        )}
        {messageCompte && <div className="bandeau-info">{messageCompte}</div>}
        <button type="button" className="btn btn-primaire" onClick={enregistrerCompte}>
          Enregistrer ce compte
        </button>
      </div>

      <h2>Ajouter une carte bancaire</h2>
      <div className="carte">
        <p className="etiquette">
          Carte prête pour la tokenisation : en production, votre numéro partira directement vers
          le prestataire de paiement, qui renverra un jeton — Koroboro ne verra jamais votre
          numéro. Ici, seuls les 4 derniers chiffres sont conservés pour l’affichage.
          <strong> Aucun code PIN ni CVV ne vous sera jamais demandé.</strong>
        </p>
        <label htmlFor="numero-carte">Numéro de carte</label>
        <input
          id="numero-carte"
          type="text"
          inputMode="numeric"
          value={numeroCarte}
          onChange={(e) => setNumeroCarte(e.target.value)}
          placeholder="Ex. 4242 4242 4242 4242"
          autoComplete="off"
        />
        <label htmlFor="expiration-carte">Date d’expiration (MM/AA)</label>
        <input
          id="expiration-carte"
          type="text"
          inputMode="numeric"
          value={expiration}
          onChange={(e) => setExpiration(e.target.value)}
          placeholder="Ex. 12/28"
          autoComplete="off"
        />
        <label htmlFor="titulaire-carte">Nom sur la carte (facultatif)</label>
        <input
          id="titulaire-carte"
          type="text"
          value={titulaire}
          onChange={(e) => setTitulaire(e.target.value)}
          placeholder="Ex. Gérant Exemple"
          autoComplete="off"
        />
        {erreurCarte && (
          <div className="bandeau-erreur" role="alert">{erreurCarte}</div>
        )}
        {messageCarte && <div className="bandeau-info">{messageCarte}</div>}
        <button type="button" className="btn btn-primaire" onClick={enregistrerCarte}>
          Enregistrer cette carte
        </button>
      </div>
    </div>
  );
}
