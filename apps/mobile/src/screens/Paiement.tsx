// ---------------------------------------------------------------------------
// Choix du paiement — Koroboro Boutiki (phase 2)
// ---------------------------------------------------------------------------
// Écran de choix du moyen de paiement à la livraison, à brancher sur la
// confirmation de commande (B09) : Orange Money D'ABORD (défaut Q1),
// puis Moov Money, Wave, et espèces à la livraison.
// ÉTAT ACTUEL — SIMULATION CLAIREMENT ÉTIQUETÉE : tant que l'intégration
// opérateur réelle n'est pas branchée (voir docs/PAIEMENTS.md), les
// paiements mobile money sont des SIMULATIONS — le bandeau
// « SIMULATION — pas un vrai paiement » s'affiche à l'écran et le statut
// renvoyé par le serveur est SIMULATION_PAYE. Aucun argent ne bouge.
// Une commande payée (même en simulation) n'apparaît plus
// « À encaisser » chez le livreur : le serveur renvoie
// montantAEncaisser = 0.
// ---------------------------------------------------------------------------

import { useState } from 'react';
import { fcfa, formaterDate } from '../lib/format';
import { ErreurApi, appelApi, type SessionMobile } from '../lib/api';
import type { MoyenPaiement } from '../data/seed';
import type { useMagasin } from '../lib/store';
import { Icone } from '../components/icones';

type Magasin = ReturnType<typeof useMagasin>;

export type MoyenPaiementMobile = 'ORANGE_MONEY' | 'MOOV_MONEY' | 'WAVE' | 'ESPECES' | 'CARTE_BANCAIRE';

/** Moyen serveur -> moyen mobile (pour le registre des transactions). */
const MOYEN_SERVEUR_VERS_MOBILE: Record<MoyenPaiementMobile, MoyenPaiement> = {
  ESPECES: 'especes',
  ORANGE_MONEY: 'orange_money',
  MOOV_MONEY: 'moov_money',
  WAVE: 'wave',
  CARTE_BANCAIRE: 'carte_bancaire',
};

const MOYENS: { id: MoyenPaiementMobile; label: string; detail: string }[] = [
  { id: 'ORANGE_MONEY', label: 'Orange Money', detail: 'Paiement mobile à la livraison — opérateur par défaut.' },
  { id: 'MOOV_MONEY', label: 'Moov Money', detail: 'Paiement mobile à la livraison.' },
  { id: 'WAVE', label: 'Wave', detail: 'Paiement mobile à la livraison.' },
  { id: 'CARTE_BANCAIRE', label: 'Carte bancaire', detail: 'Paiement par carte à la confirmation — tokenisation par le prestataire en production.' },
  { id: 'ESPECES', label: 'Espèces à la livraison', detail: 'Vous payez le livreur en espèces, à la réception.' },
];

interface PaiementInitie {
  id: string;
  statut: string;
  simulation: boolean;
  libelle: string;
  message: string;
  reference: string | null;
}

/**
 * Choix du paiement, branché sur la confirmation de commande (B09,
 * phase finale). Le moyen choisi au panier est pré-sélectionné
 * (moyenInitial). La création de commande a DÉJÀ initié le paiement
 * côté serveur (SIMULATION_PAYE pour le mobile money, EN_ATTENTE pour
 * les espèces) : initier de nouveau un mobile money renvoie 409
 * « déjà payée » — ce n'est pas une erreur, on relit alors la commande
 * (GET /api/commandes/:id) pour afficher son état de paiement réel.
 */
export function ChoixPaiement(props: {
  magasin: Magasin;
  commandeId: string;
  montant: number;
  moyenInitial?: MoyenPaiementMobile;
  onTermine?: (paiement: PaiementInitie | null) => void;
  // 0.9.4 : rendu imbriqué dans la confirmation (B09) — la classe
  // .page-integree (noyau) supprime les 120 px de vide de la .page.
  integre?: boolean;
  // 0.9.4 (maquette 09) : sortie vers la commande, après confirmation.
  onVoirCommande?: () => void;
}) {
  const { magasin, commandeId, montant, moyenInitial, onTermine, integre, onVoirCommande } = props;
  const [moyen, setMoyen] = useState<MoyenPaiementMobile>(moyenInitial ?? 'ORANGE_MONEY');
  const [resultat, setResultat] = useState<PaiementInitie | null>(null);
  const [message, setMessage] = useState('');
  const [chargement, setChargement] = useState(false);

  const session: SessionMobile | null = magasin.etat.session;

  /** Enregistre le paiement dans le registre des transactions (v0.9.0) :
   *  référence, montant, statut, journal d'audit. Une seule ligne par
   *  commande (même référence `TRX-<commandeId>`). */
  function enregistrerTransaction(paiement: PaiementInitie, moyenChoisi: MoyenPaiementMobile) {
    const statut =
      paiement.statut === 'PAYE'
        ? 'PAYE'
        : paiement.statut === 'SIMULATION_PAYE'
          ? 'SIMULATION_PAYE'
          : paiement.statut === 'ECHEC'
            ? 'ECHEC'
            : 'EN_ATTENTE';
    const reference = `TRX-${commandeId}`;
    magasin.ajouterTransaction({
      id: reference,
      reference,
      type: 'paiement_commande',
      commandeId,
      boutiqueId: magasin.etat.boutiqueId,
      boutiqueNom: magasin.boutiques.find((b) => b.id === magasin.etat.boutiqueId)?.nom ?? 'Ma boutique',
      moyen: MOYEN_SERVEUR_VERS_MOBILE[moyenChoisi],
      montant,
      statut,
      simulation: paiement.simulation,
      date: formaterDate(new Date()),
      journal: [
        {
          date: formaterDate(new Date()),
          evenement: `Paiement ${paiement.libelle} — ${fcfa(montant)}${paiement.reference ? ` — référence ${paiement.reference}.` : '.'}`,
        },
      ],
    });
  }

  async function confirmer() {
    setChargement(true);
    setMessage('');
    try {
      const paiement = await appelApi<PaiementInitie>('/paiements/initier', {
        methode: 'POST',
        corps: { commandeId, moyen },
        ctx: session
          ? { session }
          : { roleDev: magasin.etat.role ?? undefined, boutiqueDev: magasin.etat.boutiqueId },
      });
      setResultat(paiement);
      enregistrerTransaction(paiement, moyen);
      magasin.enregistrerAction(
        'paiement',
        `Paiement ${commandeId} : ${paiement.libelle} — ${fcfa(montant)}`,
      );
      onTermine?.(paiement);
    } catch (e) {
      // 409 « déjà payée » : le paiement a été initié à la création de la
      // commande (mobile money = SIMULATION_PAYE). On relit la commande
      // pour afficher son état réel au lieu d'une erreur.
      if (e instanceof ErreurApi && e.statut === 409) {
        try {
          const ctx = session
            ? { session }
            : { roleDev: magasin.etat.role ?? undefined, boutiqueDev: magasin.etat.boutiqueId };
          const commandeServeur = await appelApi<{
            statutPaiement: string;
            paiementSimulation: boolean;
            paiementLibelle: string;
            paiementDetail: { id: string; reference: string | null } | null;
          }>(`/commandes/${commandeId}`, { ctx });
          const dejaPaye: PaiementInitie = {
            id: commandeServeur.paiementDetail?.id ?? commandeId,
            statut: commandeServeur.statutPaiement,
            simulation: commandeServeur.paiementSimulation,
            libelle: commandeServeur.paiementLibelle,
            message:
              commandeServeur.statutPaiement === 'SIMULATION_PAYE'
                ? 'Paiement mobile money enregistré (SIMULATION — pas un vrai paiement). Aucun argent n’a bougé.'
                : commandeServeur.paiementLibelle,
            reference: commandeServeur.paiementDetail?.reference ?? null,
          };
          setResultat(dejaPaye);
          enregistrerTransaction(dejaPaye, moyen);
          onTermine?.(dejaPaye);
          return;
        } catch {
          // La relecture a échoué : on affiche le message du 409.
        }
      }
      setMessage(e instanceof Error ? e.message : 'Impossible d’initier le paiement.');
      onTermine?.(null);
    } finally {
      setChargement(false);
    }
  }

  return (
    <div className={integre ? 'page-integree' : 'page'}>
      <h1>Choix du paiement</h1>
      <p className="etiquette">
        Commande {commandeId} · Total à payer : <strong>{fcfa(montant)}</strong>
      </p>

      {/* Bandeau SIMULATION noir/or en haut (design v2) : impossible à manquer. */}
      <div className="bandeau-simulation">
        SIMULATION — pas un vrai paiement. Aucun argent ne bouge tant que
        l’intégration Orange Money / Moov Money / Wave / carte bancaire n’est pas branchée.
      </div>

      {/* 0.9.4 (maquette 09) : 5 grandes cartes cliquables — TOUTE la carte
          est le bouton (plus de petit rond à cocher seul). La sélection se
          voit : fond vert clair + bordure verte + pastille « Sélectionnée ». */}
      {MOYENS.map((m) => {
        const enregistre = (magasin.etat.moyensEnregistres[magasin.etat.boutiqueId] ?? []).find(
          (x) => x.actif && MOYEN_SERVEUR_VERS_MOBILE[m.id] === x.type,
        );
        const estDefaut =
          MOYEN_SERVEUR_VERS_MOBILE[m.id] ===
          (magasin.boutiques.find((b) => b.id === magasin.etat.boutiqueId)?.moyenPaiementDefaut.type ?? 'especes');
        const selectionne = moyen === m.id;
        return (
          <button
            type="button"
            className="carte"
            key={m.id}
            aria-pressed={selectionne}
            onClick={() => setMoyen(m.id)}
            style={
              selectionne
                ? { background: 'var(--vert-clair)', borderColor: '#14532d', boxShadow: '0 0 0 3px rgba(20, 83, 45, 0.2)', textAlign: 'left', display: 'block', width: '100%' }
                : { textAlign: 'left', display: 'block', width: '100%' }
            }
          >
            <span className="ligne">
              <strong style={{ fontSize: 17 }}>{m.label}</strong>
              {selectionne && (
                <span className="pastille pastille-ok" style={{ marginLeft: 'auto' }}><Icone nom="coche" taille={14} /> Sélectionnée</span>
              )}
            </span>
            <span className="etiquette" style={{ display: 'block', marginTop: 4 }}>
              {m.detail}
            </span>
            {enregistre && (
              <span className="etiquette" style={{ display: 'block', color: '#14532d', fontWeight: 700 }}>
                Compte enregistré : {enregistre.labelMasque}
              </span>
            )}
            {estDefaut && (
              <span className="etiquette" style={{ display: 'block', marginTop: 2 }}>
                Par défaut
              </span>
            )}
          </button>
        );
      })}

      {resultat ? (
        <div className="carte carte-verte">
          <h3 style={{ marginTop: 0 }}>{resultat.libelle}</h3>
          <p>{resultat.message}</p>
          {resultat.reference && <p className="etiquette">Référence : {resultat.reference}</p>}
          {/* 0.9.4 (audit B §13.1) : « payé » et « simulation » sont séparés
              dans le total affiché — jamais mélangés. */}
          <p style={{ fontWeight: 700 }}>
            {resultat.simulation
              ? `Montant simulé : ${fcfa(montant)} — aucun argent n’a bougé.`
              : `Montant payé : ${fcfa(montant)}.`}
          </p>
          {resultat.statut === 'EN_ATTENTE' && (
            <p className="etiquette">À payer en espèces au livreur, à la réception de la commande.</p>
          )}
          {onVoirCommande && (
            <button type="button" className="btn btn-secondaire" onClick={onVoirCommande}>
              Voir ma commande
            </button>
          )}
        </div>
      ) : (
        <button type="button" className="btn btn-primaire" onClick={confirmer} disabled={chargement}>
          {chargement ? 'En cours…' : `Confirmer — ${fcfa(montant)}`}
        </button>
      )}

      {message && <div className="bandeau-info espacement-haut">{message}</div>}

      <p className="etiquette centre">
        Le paiement se fait à la confirmation, en espèces à la livraison, en mobile money
        (Orange Money, Moov Money, Wave) ou par carte bancaire — SIMULATION tant que
        l’intégration réelle n’est pas branchée.
      </p>
    </div>
  );
}
