// ---------------------------------------------------------------------------
// Connexion par téléphone + code personnel (B01 / T01) — Koroboro Boutiki
// ---------------------------------------------------------------------------
// Un compte = une personne = un rôle (CDC §7.3). En développement, le code
// personnel est 1234 pour tous les comptes de test (documenté, EXEMPLE).
// Après la connexion, le boutiquier choisit sa boutique. Aucun numéro réel,
// aucune clé, aucune URL d'API : tout est local et étiqueté EXEMPLE.
// ---------------------------------------------------------------------------

import { useState } from 'react';
import { CODE_DEV, COMPTES_TEST, normaliserTelephone } from '../data/seed';
import type { Role } from '../data/seed';
import type { useMagasin } from '../lib/store';
import { ErreurApi } from '../lib/api';
import { roleDeSession, verifierCode as verifierCodeServeur, type SessionMobile } from '../lib/auth';

type Magasin = ReturnType<typeof useMagasin>;

type Etape = 'telephone' | 'code' | 'boutique';

export function EcranConnexion({ magasin }: { magasin: Magasin }) {
  const [etape, setEtape] = useState<Etape>('telephone');
  const [telephone, setTelephone] = useState('');
  const [code, setCode] = useState('');
  const [roleTrouve, setRoleTrouve] = useState<Role | null>(null);
  const [erreur, setErreur] = useState('');
  /** Session serveur en attente du choix de boutique (boutiquier sans boutique liée). */
  const [sessionServeur, setSessionServeur] = useState<SessionMobile | null>(null);

  function verifierTelephone() {
    const local = normaliserTelephone(telephone);
    const compte = COMPTES_TEST.find((c) => c.telephoneLocal === local);
    if (!compte) {
      setErreur(
        'Numéro inconnu en démonstration. Utilisez un compte de test ci-dessous (données EXEMPLE).',
      );
      return;
    }
    setRoleTrouve(compte.role);
    setErreur('');
    setEtape('code');
  }

  /** Vérification du code : serveur d'abord quand on est en ligne
   *  (session téléphone + code, token 7 jours), repli démo locale hors
   *  ligne (code de test 1234, EXEMPLE). */
  async function verifierCode() {
    const tel = '+223' + normaliserTelephone(telephone);
    if (magasin.enLigne) {
      try {
        const session = await verifierCodeServeur(tel, code.trim());
        const role = roleDeSession(session);
        if (!role) {
          setErreur('Rôle inconnu pour ce compte.');
          return;
        }
        setErreur('');
        if (role === 'boutiquier' && !session.boutiqueId) {
          setSessionServeur(session);
          setRoleTrouve('boutiquier');
          setEtape('boutique');
          return;
        }
        magasin.definirSession(session, role);
        return;
      } catch (e) {
        // Serveur injoignable ou en erreur (réseau coupé, 5xx, réponse
        // inutilisable — ex. build web servi sans API) -> repli démo
        // locale ci-dessous. Seul le 401 (« code faux », vérifié par le
        // serveur) affiche une erreur : le serveur a pu vérifier le code.
        if (e instanceof ErreurApi && e.statut === 401) {
          setErreur(e.message);
          return;
        }
        if (e instanceof ErreurApi && e.statut !== 0 && e.statut < 500) {
          setErreur(e instanceof Error ? e.message : 'Numéro ou code incorrect.');
          return;
        }
      }
    }
    if (code.trim() !== CODE_DEV) {
      setErreur(`Code incorrect. En démonstration, le code personnel est ${CODE_DEV} (EXEMPLE).`);
      return;
    }
    if (roleTrouve === 'boutiquier') {
      setErreur('');
      setEtape('boutique');
      return;
    }
    magasin.mettreAJour({ role: roleTrouve, telephone: normaliserTelephone(telephone) });
  }

  function choisirBoutique(boutiqueId: string) {
    if (sessionServeur) {
      // Session serveur : la boutique choisie complète la session.
      magasin.definirSession({ ...sessionServeur, boutiqueId }, 'boutiquier');
      return;
    }
    magasin.mettreAJour({
      role: 'boutiquier',
      telephone: normaliserTelephone(telephone),
      boutiqueId,
    });
  }

  return (
    <div className="page">
      <div className="centre espacement-haut">
        <img
          src="/logo-koroboro-boutiki.png"
          alt="Logo Koroboro Boutiki — Approvisionnement et gestion"
          style={{ width: 220, maxWidth: '70%', margin: '0 auto', borderRadius: 16 }}
        />
        <p>Une seule source pour approvisionner les boutiques de quartier.</p>
      </div>
      <div className="bandeau-exemple">
        Démonstration — données EXEMPLE. Aucune donnée réelle. Connectez-vous avec un compte de test.
      </div>

      {etape === 'telephone' && (
        <>
          <h1>Connexion</h1>
          <p className="etiquette">Entrez votre numéro de téléphone. Votre code personnel à 4 chiffres vous sera demandé ensuite.</p>
          <label htmlFor="telephone">Numéro de téléphone</label>
          <div style={{ display: 'flex', gap: 8, alignItems: 'stretch' }}>
            <span
              style={{
                display: 'flex',
                alignItems: 'center',
                minHeight: 56,
                padding: '0 12px',
                border: '1px solid #d9d9d9',
                borderRadius: 12,
                fontWeight: 700,
                marginBottom: 12,
              }}
            >
              +223
            </span>
            <input
              id="telephone"
              type="tel"
              inputMode="tel"
              value={telephone}
              onChange={(e) => setTelephone(e.target.value)}
              placeholder="00 00 00 01"
              autoComplete="tel"
              style={{ flex: 1 }}
            />
          </div>
          {erreur && (
            <div className="bandeau-exemple" role="alert">{erreur}</div>
          )}
          <button type="button" className="btn btn-primaire" onClick={verifierTelephone}>
            Continuer
          </button>
        </>
      )}

      {etape === 'code' && (
        <>
          <h1>Votre code personnel</h1>
          <p className="etiquette">
            Numéro +223 {normaliserTelephone(telephone).replace(/(\d{2})(?=\d)/g, '$1 ')} · Code à 4 chiffres.
            En ligne, le code est vérifié par le serveur ; hors ligne, le code de démonstration est {CODE_DEV}.
          </p>
          <label htmlFor="code">Code à 4 chiffres</label>
          <input
            id="code"
            type="password"
            inputMode="numeric"
            maxLength={4}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 4))}
            placeholder="••••"
            autoComplete="one-time-code"
            style={{ textAlign: 'center', fontSize: 24, letterSpacing: 8 }}
          />
          {erreur && (
            <div className="bandeau-exemple" role="alert">{erreur}</div>
          )}
          <button type="button" className="btn btn-primaire" onClick={verifierCode} disabled={code.length !== 4}>
            Se connecter
          </button>
          <button
            type="button"
            className="btn btn-secondaire espacement-haut"
            onClick={() => {
              setEtape('telephone');
              setCode('');
              setErreur('');
            }}
          >
            Changer de numéro
          </button>
        </>
      )}

      {etape === 'boutique' && (
        <>
          <h1>Choisissez votre boutique</h1>
          <p className="etiquette">Vous êtes connecté comme boutiquier. Quelle boutique gérez-vous ?</p>
          {magasin.boutiques.map((b) => {
            const desactivee = b.statut !== 'active';
            return (
              <div className="carte" key={b.id}>
                <h3 style={{ marginTop: 0 }}>{b.nom}</h3>
                <p className="etiquette">
                  {b.quartier} · {b.gerant} · {b.capacite}
                </p>
                {desactivee && (
                  <p className="etiquette" style={{ color: '#b91c1c', fontWeight: 700 }}>
                    En attente d’affiliation — pas encore de connexion possible.
                  </p>
                )}
                <button
                  type="button"
                  className="btn btn-primaire"
                  disabled={desactivee}
                  onClick={() => choisirBoutique(b.id)}
                >
                  Entrer dans cette boutique
                </button>
              </div>
            );
          })}
          <button
            type="button"
            className="btn btn-secondaire"
            onClick={() => {
              setEtape('telephone');
              setCode('');
              setErreur('');
              setRoleTrouve(null);
            }}
          >
            Changer de compte
          </button>
        </>
      )}

      <div className="carte espacement-haut">
        <h3 style={{ marginTop: 0 }}>Comptes de test (démonstration)</h3>
        <p className="etiquette">Code personnel pour tous les comptes : {CODE_DEV} (EXEMPLE).</p>
        <ul className="liste-simple">
          {COMPTES_TEST.map((c) => (
            <li key={c.telephoneLocal}>
              <div className="ligne">
                <span>+223 {c.telephoneLocal.replace(/(\d{2})(?=\d)/g, '$1 ')}</span>
                <button
                  type="button"
                  className="btn btn-secondaire btn-petit"
                  onClick={() => {
                    setTelephone(c.telephoneLocal);
                    setErreur('');
                  }}
                >
                  Utiliser
                </button>
              </div>
              <div className="etiquette">{c.label}</div>
            </li>
          ))}
        </ul>
      </div>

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
        Version 0.2.0 — écrans métier boutiquier · Français simple · Prix en FCFA, toujours datés ·
        Aucune carte bancaire · Loi malienne n° 2013-015 (APDP)
      </p>
    </div>
  );
}
