// ---------------------------------------------------------------------------
// Écrans métier LIVREUR — Koroboro Boutiki (phase 2, v0.6.0)
// ---------------------------------------------------------------------------
// L01/L06 Ma tournée : arrêts dans l'ordre, quantités recommandées par
//   boutique, confirmation par produit, réception par le boutiquier
//   (code de réception ou nom de la personne qui a reçu).
//   v0.6.0 : liste compacte + détail d'arrêt (un arrêt à la fois, comme
//   sur le terrain), adresse descriptive + téléphone + bouton « Appeler »
//   par arrêt, allocations filtrées (mes allocations du jour), barre de
//   progression, « Prochain arrêt » mis en avant.
// L02 Encaissement : montant réellement encaissé saisi. Règle d'or reprise
//   du prototype corrigé (action driver-deliver) : une commande payée par
//   Orange Money / Moov Money / Wave est DÉJÀ payée — le livreur n'encaisse
//   rien et rien ne finit en espèces dans la caisse. Seules les espèces à
//   la livraison sont à encaisser. Un écart (montant réel ≠ attendu) est
//   enregistré avec un motif simple et signalé à l'admin (A11).
//   v0.6.0 : LIVRAISON PARTIELLE — chaque produit est vérifié (Livré /
//   Manquant / Abîmé) ; seuls les produits livrés sont encaissés et un
//   signalement part automatiquement à l'admin pour le reste.
// L03 Signalement de problème : motif + texte, visible par l'admin (A07/A13).
//   v0.6.0 : motifs en grandes cartes à toucher (plus de menu déroulant).
//   Photo : impossible dans cette maquette — la prise de photo avec
//   l'appareil sera ajoutée en phase suivante (noté dans le formulaire).
// L04 Historique des tournées + caisse du jour.
//   v0.6.0 : la tournée terminée est archivée (elle apparaît dans
//   l'historique), total du mois en haut, détail d'une tournée au tap ;
//   remise de caisse (« J'ai remis les espèces à l'admin »).
// Le livreur ne voit NI les prix d'achat NI les marges NI les cahiers de
// crédit (DECISIONS.md D7). Toutes les actions passent par la file hors
// ligne (src/lib/store.ts) avec statut et synchronisation.
// ---------------------------------------------------------------------------

import { useState } from 'react';
import {
  BOUTIQUES,
  MOTIFS_ECART,
  MOTIFS_SIGNALEMENT,
  TOURNEE,
  especesEncaisseesTotal,
  lignesNonLivrees,
  montantLivre,
  resteARemettre,
} from '../data/seed';
import type { EtatLigneLivraison, MotifEcart, MotifSignalement, MoyenPaiement, TourneePassee } from '../data/seed';
import { MOYENS_PAIEMENT } from '../data/seed';
import { fcfa } from '../lib/format';
import type { useMagasin } from '../lib/store';
import { formaterDate, moyenVersServeur } from '../lib/store';
import { useAdmin } from '../lib/adminStore';
import { ALLOCATION_STATUT_LABEL } from '../data/admin';
import type { Allocation } from '../data/admin';
import { BarreSynchro, FileActions } from '../components/ui';

type Magasin = ReturnType<typeof useMagasin>;

function Synchro({ magasin }: { magasin: Magasin }) {
  return (
    <BarreSynchro
      enLigne={magasin.enLigne}
      derniereSynchro={magasin.etat.derniereSynchro}
      enAttente={magasin.enAttente}
      onSynchroniser={magasin.synchroniserMaintenant}
    />
  );
}

function labelMoyen(moyen: MoyenPaiement): string {
  return MOYENS_PAIEMENT.find((m) => m.id === moyen)?.label ?? moyen;
}

const estEspeces = (moyen: MoyenPaiement) => moyen === 'especes';

/** Lien tel: vers le téléphone d'une boutique (numéro EXEMPLE). */
function lienAppel(telephone: string): string {
  const chiffres = (telephone || '').replace(/\D/g, '');
  return 'tel:+223' + chiffres;
}

/** Boutique d'une commande (adresse + téléphone pour l'arrêt). */
function boutiquePour(commandeId: string, magasin: Magasin) {
  const commande = magasin.etat.commandes.find((c) => c.id === commandeId);
  if (!commande) return undefined;
  return BOUTIQUES.find((b) => b.id === commande.boutiqueId);
}

type ArretTournee = (typeof TOURNEE.arrets)[number];

/* --- Tournée du jour (L01 + L06 — quantités à livrer) ----------------------- */
export function TourneeLivreur({ magasin }: { magasin: Magasin }) {
  const admin = useAdmin();
  // Allocations prévues par l'admin (v0.3.0) : allocations locales + celles
  // tirées du serveur, fusionnées par id — le serveur gagne en cas de
  // conflit sur le statut. « J'ai pris en charge » est local uniquement
  // (pas d'action de synchro) : le statut partira au serveur avec la
  // prochaine allocation envoyée par l'admin.
  const allocations: Allocation[] = (() => {
    const parId = new Map<string, Allocation>();
    admin.etat.allocations.forEach((a) => parId.set(a.id, a));
    (magasin.etat.donneesServeur?.allocations ?? []).forEach((s) => {
      const existante = parId.get(s.id);
      if (existante) {
        parId.set(s.id, {
          ...existante,
          statut:
            s.statut === 'en_tournee' || s.statut === 'livree' || s.statut === 'annulee'
              ? (s.statut as Allocation['statut'])
              : 'prevue',
        });
      } else {
        parId.set(s.id, {
          id: s.id,
          boutiqueId: s.boutiqueId,
          boutiqueNom: s.boutiqueNom,
          quartier: s.quartier,
          lignes: s.lignes,
          jour: s.jour,
          livreur: s.livreur,
          grossiste: s.grossiste,
          statut:
            s.statut === 'en_tournee' || s.statut === 'livree' || s.statut === 'annulee'
              ? (s.statut as Allocation['statut'])
              : 'prevue',
          creeLe: 'Tirée du serveur',
          creePar: 'Admin (serveur)',
        });
      }
    });
    return [...parId.values()];
  })();
  // v0.6.0 : le livreur ne voit que SES allocations, pour la tournée du
  // jour — pas celles des autres livreurs ni des autres jours.
  const allocationsDuJour = allocations.filter(
    (a) => a.livreur === TOURNEE.livreur && a.jour === TOURNEE.jour,
  );
  const [telechargee, setTelechargee] = useState(false);
  // v0.6.0 : un arrêt à la fois — la liste est compacte, le détail
  // s'ouvre au tap (comme sur le terrain, une action à la fois).
  const [arretOuvert, setArretOuvert] = useState<string | null>(null);
  // Vérification des produits, par arrêt et par ligne (v0.6.0) : chaque
  // ligne est marquée Livré / Manquant / Abîmé avant de pouvoir confirmer.
  const [etatsLignes, setEtatsLignes] = useState<Record<string, Record<number, EtatLigneLivraison>>>({});
  const [recu, setRecu] = useState<Record<string, boolean>>({});
  const [montantSaisi, setMontantSaisi] = useState<Record<string, string>>({});
  const [motifEcart, setMotifEcart] = useState<Record<string, MotifEcart>>({});
  const [codeReception, setCodeReception] = useState<Record<string, string>>({});
  const [recuPar, setRecuPar] = useState<Record<string, string>>({});
  const [signalementOuvert, setSignalementOuvert] = useState<string | null>(null);
  const [motifSignalement, setMotifSignalement] = useState<MotifSignalement>('Boutique fermée');
  const [noteSignalement, setNoteSignalement] = useState('');
  const [message, setMessage] = useState('');

  const livraisons = magasin.etat.livraisons;
  const signalements = magasin.etat.signalements;

  const livraisonPour = (commandeId: string) => livraisons.find((l) => l.commandeId === commandeId);
  const signalementPour = (commandeId: string) => signalements.find((s) => s.commandeId === commandeId);

  const nbLivres = TOURNEE.arrets.filter((a) => livraisonPour(a.commandeId)).length;
  const nbProblemes = TOURNEE.arrets.filter((a) => !livraisonPour(a.commandeId) && signalementPour(a.commandeId)).length;
  const toutResolu = nbLivres + nbProblemes === TOURNEE.arrets.length;
  // v0.6.0 : premier arrêt non résolu = prochain arrêt sur la route.
  const prochainArret = TOURNEE.arrets.find((a) => !livraisonPour(a.commandeId) && !signalementPour(a.commandeId));

  // Espèces seulement : les commandes payées par mobile money ne sont JAMAIS
  // comptées dans les montants à encaisser (règle d'or du prototype).
  const arretsEspeces = TOURNEE.arrets.filter((a) => {
    const c = magasin.etat.commandes.find((x) => x.id === a.commandeId);
    return c && estEspeces(c.paiement) && !livraisonPour(a.commandeId) && !signalementPour(a.commandeId);
  });
  const totalEspecesAEncaisser = arretsEspeces.reduce((s, a) => s + a.montant, 0);
  const totalEspecesEncaissees = especesEncaisseesTotal(livraisons);
  const totalMobileMoney = TOURNEE.arrets
    .filter((a) => {
      const c = magasin.etat.commandes.find((x) => x.id === a.commandeId);
      return c && !estEspeces(c.paiement);
    })
    .reduce((s, a) => s + a.montant, 0);

  function marquerLigne(commandeId: string, index: number, etat: EtatLigneLivraison) {
    setEtatsLignes((anc) => ({ ...anc, [commandeId]: { ...(anc[commandeId] ?? {}), [index]: etat } }));
  }

  function toutLivrer(commandeId: string, nbLignes: number) {
    const tous: Record<number, EtatLigneLivraison> = {};
    for (let i = 0; i < nbLignes; i += 1) tous[i] = 'livre';
    setEtatsLignes((anc) => ({ ...anc, [commandeId]: tous }));
  }

  function confirmerLivraison(a: ArretTournee) {
    const commande = magasin.etat.commandes.find((c) => c.id === a.commandeId);
    if (!commande) return;
    const moyen = commande.paiement;
    // v0.6.0 — livraison partielle : seuls les produits livrés sont
    // encaissés (valeur des lignes marquées « Livré »).
    const lignes = commande.lignes;
    const etats = etatsLignes[a.commandeId] ?? {};
    const nonLivrees = lignesNonLivrees(lignes, etats);
    const partielle = nonLivrees.length > 0;
    const valeurLivree = montantLivre(lignes, etats);
    const montantAttendu = valeurLivree;

    let montantEncaisse: number | null = null;
    let ecart = 0;
    let motif: MotifEcart | null = null;
    if (estEspeces(moyen)) {
      const saisi = parseInt(montantSaisi[a.commandeId] ?? '', 10);
      montantEncaisse = Number.isNaN(saisi) || saisi < 0 ? montantAttendu : saisi;
      ecart = montantAttendu - montantEncaisse;
      if (ecart !== 0) {
        motif = motifEcart[a.commandeId];
        if (!motif) {
          setMessage('Le montant encaissé est différent du montant attendu : choisissez le motif de l’écart.');
          return;
        }
      }
    }

    const code = (codeReception[a.commandeId] ?? '').trim();
    const personne = (recuPar[a.commandeId] ?? '').trim();

    // Livraison partielle : un signalement part automatiquement à
    // l'admin pour les produits non livrés (avant la confirmation).
    if (partielle) {
      const motifAuto: MotifSignalement = nonLivrees.some((l) => l.etat === 'manquant')
        ? 'Produit manquant'
        : 'Colis abîmé';
      const detailNonLivre = nonLivrees
        .map((l) => `${l.quantite} × ${l.nom} (${l.etat === 'manquant' ? 'manquant' : 'abîmé'})`)
        .join(', ');
      const messageAuto = `${detailNonLivre} — non livré(s) sur ${a.commandeId}.`;
      magasin.mettreAJour({
        signalements: [
          {
            id: 'S' + Date.now().toString(36),
            commandeId: a.commandeId,
            boutiqueNom: a.boutiqueNom,
            motif: motifAuto,
            note: messageAuto,
            creeLe: formaterDate(new Date()),
          },
          ...magasin.etat.signalements,
        ],
      });
      magasin.enregistrerAction(
        'signalement',
        `Livraison partielle ${a.commandeId} — ${a.boutiqueNom} : ${motifAuto} — ${messageAuto}`,
        { commandeId: a.commandeId, type: motifAuto, message: messageAuto },
      );
    }

    magasin.mettreAJour({
      livraisons: [
        {
          id: 'L' + Date.now().toString(36),
          commandeId: a.commandeId,
          boutiqueNom: a.boutiqueNom,
          montantAttendu,
          montantEncaisse,
          moyen,
          ecart,
          motifEcart: motif,
          codeReception: code,
          recuPar: personne,
          creeLe: formaterDate(new Date()),
          partielle,
          lignesNonLivrees: nonLivrees,
        },
        ...magasin.etat.livraisons,
      ],
      commandes: magasin.etat.commandes.map((c) =>
        c.id === a.commandeId ? { ...c, statut: 'livree' as const } : c,
      ),
    });
    // Charge POST /api/sync (phase finale, docs/SYNC.md §3) : le serveur
    // marque la commande LIVREE, conserve le montant réellement encaissé
    // et le motif d'écart (écart sans motif -> 422 côté serveur) ; pour
    // le mobile money, le montant encaissé est 0 (déjà payée).
    // v0.6.0 — livraison partielle : le montant encaissé est la valeur
    // livrée (≠ total de la commande) donc le motif d'écart est requis
    // côté serveur : « Produit manquant » par défaut (ou le motif choisi
    // pour l'écart d'encaissement, s'il y en a un).
    const motifCharge = motif ?? (partielle ? 'Produit manquant' : undefined);
    magasin.enregistrerAction(
      'livraison',
      (partielle ? `Livraison partielle ${a.commandeId} confirmée — ${a.boutiqueNom} — ${nonLivrees.length} produit(s) non livré(s), signalement envoyé à l’admin — ` : `Livraison ${a.commandeId} confirmée — ${a.boutiqueNom} — `) +
        (estEspeces(moyen)
          ? `${fcfa(montantEncaisse ?? 0)} encaissés en espèces` +
            (ecart !== 0 ? ` — écart de ${fcfa(ecart)} (${motif})` : '') +
            (partielle ? ` — valeur livrée ${fcfa(valeurLivree)} sur ${fcfa(a.montant)} attendus` : '')
          : `déjà payée par ${labelMoyen(moyen)}, rien à encaisser` +
            (partielle ? ` — valeur livrée ${fcfa(valeurLivree)} sur ${fcfa(a.montant)}` : '')) +
        (code ? ` — code de réception ${code}` : personne ? ` — reçu par ${personne}` : ''),
      {
        commandeId: a.commandeId,
        moyen: moyenVersServeur(moyen),
        ...(estEspeces(moyen) || partielle
          ? {
              montantEncaisse: partielle
                ? (estEspeces(moyen) ? montantEncaisse ?? montantAttendu : valeurLivree)
                : montantEncaisse ?? montantAttendu,
              ...(motifCharge ? { motifEcart: motifCharge } : {}),
            }
          : {}),
      },
    );
    setArretOuvert(null);
    setMessage(
      partielle
        ? `Livraison partielle ${a.commandeId} confirmée — ${nonLivrees.map((l) => `${l.quantite} × ${l.nom}`).join(', ')} non livré(s), signalement envoyé à l’admin.` +
            (estEspeces(moyen) ? ` ${fcfa(montantEncaisse ?? 0)} encaissés en espèces (valeur livrée ${fcfa(valeurLivree)}).` : ' Déjà payée par mobile money, rien à encaisser.')
        : estEspeces(moyen)
          ? `Livraison ${a.commandeId} confirmée — ${fcfa(montantEncaisse ?? 0)} encaissés en espèces` +
              (ecart !== 0 ? ` (écart de ${fcfa(ecart)} signalé à l’admin).` : '.')
          : `Livraison ${a.commandeId} confirmée — déjà payée par ${labelMoyen(moyen)}, rien à encaisser.`,
    );
  }

  function envoyerSignalement(a: ArretTournee) {
    const note = noteSignalement.trim();
    magasin.mettreAJour({
      signalements: [
        {
          id: 'S' + Date.now().toString(36),
          commandeId: a.commandeId,
          boutiqueNom: a.boutiqueNom,
          motif: motifSignalement,
          note,
          creeLe: formaterDate(new Date()),
        },
        ...magasin.etat.signalements,
      ],
    });
    magasin.enregistrerAction(
      'signalement',
      `Problème signalé sur ${a.commandeId} — ${a.boutiqueNom} : ${motifSignalement}${note ? ' — ' + note : ''}`,
      // Charge POST /api/sync (phase finale) : type + message requis côté
      // serveur ; le message est la précision du livreur, sinon le motif.
      { commandeId: a.commandeId, type: motifSignalement, message: note || motifSignalement },
    );
    setSignalementOuvert(null);
    setNoteSignalement('');
    setArretOuvert(null);
    setMessage(
      `Signalement envoyé à l’admin : ${motifSignalement} (${a.commandeId}). ` +
        (magasin.enLigne ? '' : 'Il sera envoyé dès que internet revient.'),
    );
  }

  function terminerTournee() {
    // v0.6.0 : la tournée terminée est archivée — elle apparaît dans
    // l'historique (L04) au lieu de disparaître.
    const archive: TourneePassee = {
      id: TOURNEE.id,
      jour: TOURNEE.jour,
      quartier: TOURNEE.quartier,
      arretsLivres: nbLivres,
      arretsTotal: TOURNEE.arrets.length,
      especesEncaissees: totalEspecesEncaissees,
      mobileMoney: totalMobileMoney,
      problemes: magasin.etat.signalements.map((s) => `${s.motif} — ${s.commandeId}`),
      arrets: TOURNEE.arrets.map((arret) => {
        const livraison = livraisonPour(arret.commandeId);
        return {
          boutiqueNom: arret.boutiqueNom,
          montant: livraison ? livraison.montantAttendu : arret.montant,
          statut: livraison ? ('livre' as const) : ('probleme' as const),
        };
      }),
    };
    magasin.mettreAJour({
      tourneeTermineeLe: formaterDate(new Date()),
      tourneesPassees: [archive, ...magasin.etat.tourneesPassees],
    });
    magasin.enregistrerAction(
      'tournee',
      `Tournée ${TOURNEE.id} terminée — ${nbLivres} arrêt(s) livré(s), ${nbProblemes} problème(s), ${fcfa(totalEspecesEncaissees)} en espèces`,
    );
    setMessage('Tournée terminée. Les confirmations et encaissements se synchronisent au retour du réseau.');
  }

  /* --- Détail d'un arrêt (v0.6.0) -------------------------------------------- */
  const arretActif = arretOuvert ? TOURNEE.arrets.find((a) => a.commandeId === arretOuvert) : undefined;
  if (arretActif) {
    const a = arretActif;
    const indexArret = TOURNEE.arrets.indexOf(a);
    const commande = magasin.etat.commandes.find((c) => c.id === a.commandeId);
    const livraison = livraisonPour(a.commandeId);
    const signalement = signalementPour(a.commandeId);
    const boutique = boutiquePour(a.commandeId, magasin);
    const lignes = commande?.lignes ?? [];
    const etats = etatsLignes[a.commandeId] ?? {};
    const toutVerifie = lignes.length > 0 && lignes.every((_, i) => etats[i] !== undefined);
    const nonLivrees = lignesNonLivrees(lignes, etats);
    const partielle = nonLivrees.length > 0;
    const valeurLivree = montantLivre(lignes, etats);
    const etapeRecu = recu[a.commandeId] === true;
    const montantAttendu = a.montant;
    const montantAEncaisser = partielle ? valeurLivree : montantAttendu;
    const saisi = montantSaisi[a.commandeId];
    const montantEffectif = saisi === undefined || saisi === '' ? montantAEncaisser : parseInt(saisi, 10);
    const ecartCourant = Number.isNaN(montantEffectif) ? 0 : montantAEncaisser - montantEffectif;

    return (
      <div className="page">
        <Synchro magasin={magasin} />
        <button type="button" className="btn btn-secondaire" onClick={() => setArretOuvert(null)}>
          ← Retour à la tournée
        </button>
        <h1>Arrêt {indexArret + 1} — {a.boutiqueNom}</h1>
        <p className="etiquette">
          {boutique?.adresse ?? a.quartier} · {a.quartier} · Commande {a.commandeId}
        </p>
        {boutique && (
          <p>
            <a href={lienAppel(boutique.telephone)}>📞 Appeler {boutique.telephone}</a>
          </p>
        )}
        <div className="ligne">
          <span className={`pastille ${livraison ? 'pastille-ok' : signalement ? 'pastille-rouge' : 'pastille-ambre'}`}>
            {livraison ? (livraison.partielle ? 'Livré (partiel)' : 'Livré') : signalement ? 'Problème' : 'À livrer'}
          </span>
        </div>

        <h2>Quantités à livrer</h2>
        {lignes.length === 0 && <p className="etiquette">Aucun produit sur cette commande.</p>}
        {lignes.map((l, idx) => (
          <div key={idx} className="carte">
            <p style={{ margin: '0 0 8px' }}>
              <strong>{l.quantite} × {l.nom}</strong>
            </p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }} role="group" aria-label={`État de ${l.nom}`}>
              {(['livre', 'manquant', 'abime'] as const).map((etat) => (
                <button
                  key={etat}
                  type="button"
                  className="btn btn-secondaire"
                  aria-pressed={etats[idx] === etat}
                  disabled={Boolean(livraison || signalement)}
                  style={etats[idx] === etat ? { background: '#14532d', color: '#fff', borderColor: '#14532d' } : undefined}
                  onClick={() => marquerLigne(a.commandeId, idx, etat)}
                >
                  {etat === 'livre' ? '✓ Livré' : etat === 'manquant' ? 'Manquant' : 'Abîmé'}
                </button>
              ))}
            </div>
          </div>
        ))}
        {!livraison && !signalement && lignes.length > 0 && (
          <button type="button" className="btn btn-secondaire" onClick={() => toutLivrer(a.commandeId, lignes.length)}>
            Tout livré
          </button>
        )}

        {partielle && !livraison && (
          <div className="bandeau-info">
            Livraison partielle : {nonLivrees.map((l) => `${l.quantite} × ${l.nom} (${l.etat === 'manquant' ? 'manquant' : 'abîmé'})`).join(', ')} — seuls les produits livrés sont encaissés (valeur livrée : {fcfa(valeurLivree)} sur {fcfa(montantAttendu)}). Un signalement partira automatiquement à l’admin.
          </div>
        )}

        {commande && (
          estEspeces(commande.paiement) ? (
            <div className="carte carte-ambre" style={{ marginTop: 12 }}>
              <div className="ligne"><span>À encaisser (espèces)</span><span className="total">{fcfa(montantAEncaisser)}</span></div>
              {partielle && <p className="etiquette">Total de la commande : {fcfa(montantAttendu)} — {fcfa(montantAttendu - valeurLivree)} non livré(s).</p>}
            </div>
          ) : (
            <div className="bandeau-info" style={{ marginTop: 12 }}>
              Payé par {labelMoyen(commande.paiement)} (EXEMPLE) — <strong>rien à encaisser</strong>. Total de la commande : {fcfa(montantAttendu)}
              {partielle ? ` — valeur livrée : ${fcfa(valeurLivree)}.` : '.'}
            </div>
          )
        )}

        {livraison ? (
          <div className="bandeau-info">
            {livraison.partielle && <><strong>Livraison partielle.</strong>{' '}</>}
            {livraison.moyen === 'especes'
              ? `${fcfa(livraison.montantEncaisse ?? 0)} encaissés en espèces`
              : `Déjà payée par ${labelMoyen(livraison.moyen)} — rien encaissé`}
            {livraison.partielle && ` · Valeur livrée : ${fcfa(livraison.montantAttendu)}`}
            {livraison.lignesNonLivrees.length > 0 && ` · Non livré(s) : ${livraison.lignesNonLivrees.map((l) => `${l.quantite} × ${l.nom} (${l.etat === 'manquant' ? 'manquant' : 'abîmé'})`).join(', ')} — signalé à l’admin`}
            {livraison.ecart !== 0 && ` · Écart : ${fcfa(livraison.ecart)} (${livraison.motifEcart}) — signalé à l’admin`}
            {livraison.codeReception && ` · Code de réception : ${livraison.codeReception}`}
            {livraison.recuPar && ` · Reçu par ${livraison.recuPar}`}
            {` · ${livraison.creeLe}`}
          </div>
        ) : signalement ? (
          <div className="bandeau-info">
            Problème signalé : <strong>{signalement.motif}</strong>
            {signalement.note && ` — ${signalement.note}`} · {signalement.creeLe}. L’admin a été prévenu.
          </div>
        ) : (
          <>
            {!etapeRecu ? (
              <button
                type="button"
                className="btn btn-primaire"
                disabled={!toutVerifie}
                onClick={() => setRecu((anc) => ({ ...anc, [a.commandeId]: true }))}
              >
                Le boutiquier a reçu
              </button>
            ) : (
              <>
                {commande && estEspeces(commande.paiement) && (
                  <>
                    <label htmlFor={`montant-${a.commandeId}`}>Montant réellement encaissé (FCFA) — espèces</label>
                    <input
                      id={`montant-${a.commandeId}`}
                      type="number"
                      min={0}
                      inputMode="numeric"
                      value={saisi ?? String(montantAEncaisser)}
                      onChange={(e) => setMontantSaisi((anc) => ({ ...anc, [a.commandeId]: e.target.value }))}
                    />
                    {ecartCourant !== 0 && (
                      <>
                        <p className="etiquette">
                          Écart de {fcfa(ecartCourant)} avec le montant attendu ({fcfa(montantAEncaisser)}). L’écart est signalé à l’admin — la tournée continue.
                        </p>
                        <label htmlFor={`motif-${a.commandeId}`}>Motif de l’écart</label>
                        <select
                          id={`motif-${a.commandeId}`}
                          value={motifEcart[a.commandeId] ?? ''}
                          onChange={(e) => setMotifEcart((anc) => ({ ...anc, [a.commandeId]: e.target.value as MotifEcart }))}
                        >
                          <option value="">Choisir le motif…</option>
                          {MOTIFS_ECART.map((m) => (
                            <option key={m} value={m}>{m}</option>
                          ))}
                        </select>
                      </>
                    )}
                  </>
                )}
                <label htmlFor={`code-${a.commandeId}`}>Code de réception donné par le boutiquier (4 chiffres, si donné)</label>
                <input
                  id={`code-${a.commandeId}`}
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  placeholder="Ex. 1234"
                  value={codeReception[a.commandeId] ?? ''}
                  onChange={(e) => setCodeReception((anc) => ({ ...anc, [a.commandeId]: e.target.value.replace(/[^0-9]/g, '') }))}
                />
                <label htmlFor={`recu-par-${a.commandeId}`}>Nom de la personne qui a reçu</label>
                <input
                  id={`recu-par-${a.commandeId}`}
                  type="text"
                  placeholder="Ex. Gérant de la boutique"
                  value={recuPar[a.commandeId] ?? ''}
                  onChange={(e) => setRecuPar((anc) => ({ ...anc, [a.commandeId]: e.target.value }))}
                />
                <button type="button" className="btn btn-primaire" onClick={() => confirmerLivraison(a)}>
                  {commande && estEspeces(commande.paiement) ? 'Encaissement confirmé' : 'Confirmer la livraison'}
                </button>
              </>
            )}
            <div className="espacement-haut">
              <button
                type="button"
                className="btn btn-secondaire"
                onClick={() => setSignalementOuvert(signalementOuvert === a.commandeId ? null : a.commandeId)}
              >
                Signaler un problème
              </button>
            </div>
            {signalementOuvert === a.commandeId && (
              <div className="carte" style={{ marginTop: 12, background: 'var(--fond-doux)' }}>
                <h3 style={{ marginTop: 0 }}>Signaler un problème (L03)</h3>
                <p className="etiquette">L’admin voit le signalement. La photo est impossible dans cette maquette : décrivez le problème en texte, la prise de photo avec l’appareil sera ajoutée en phase suivante.</p>
                <label>Motif</label>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, margin: '8px 0 12px' }} role="group" aria-label="Motif du signalement">
                  {MOTIFS_SIGNALEMENT.map((m) => (
                    <button
                      key={m}
                      type="button"
                      className="btn btn-secondaire"
                      aria-pressed={motifSignalement === m}
                      style={motifSignalement === m ? { background: '#14532d', color: '#fff', borderColor: '#14532d' } : undefined}
                      onClick={() => setMotifSignalement(m)}
                    >
                      {m}
                    </button>
                  ))}
                </div>
                <label htmlFor={`note-sig-${a.commandeId}`}>Précision (texte)</label>
                <textarea
                  id={`note-sig-${a.commandeId}`}
                  rows={3}
                  placeholder="Ex. Boutique fermée, le gérant revient à 15h"
                  value={noteSignalement}
                  onChange={(e) => setNoteSignalement(e.target.value)}
                />
                <button type="button" className="btn btn-primaire" onClick={() => envoyerSignalement(a)}>
                  Envoyer le signalement
                </button>
              </div>
            )}
            {!toutVerifie && !etapeRecu && (
              <p className="etiquette">Vérifiez chaque produit (Livré, Manquant ou Abîmé), puis touchez « Le boutiquier a reçu ».</p>
            )}
          </>
        )}
        {message && <div className="bandeau-info">{message}</div>}
      </div>
    );
  }

  /* --- Liste de la tournée --------------------------------------------------- */
  return (
    <div className="page">
      <Synchro magasin={magasin} />
      <h1>Ma tournée du jour</h1>
      <p className="etiquette">{TOURNEE.jour} · {TOURNEE.quartier} · Données EXEMPLE.</p>
      <p className="etiquette">
        Tournée téléchargée au départ — elle reste visible hors ligne. Vous ne
        voyez ni les prix d’achat, ni les marges, ni les cahiers de crédit.
      </p>

      <div className="carte">
        <h3 style={{ marginTop: 0 }}>Mes allocations du jour</h3>
        {allocationsDuJour.length === 0 ? (
          <p className="etiquette">Aucune allocation prévue pour vous aujourd’hui.</p>
        ) : (
          allocationsDuJour.map((a) => (
            <div key={a.id} style={{ marginBottom: 12, borderBottom: '1px solid #d9d9d9', paddingBottom: 12 }}>
              <div className="ligne">
                <strong>{a.boutiqueNom}</strong>
                <span className="pastille pastille-ok">{ALLOCATION_STATUT_LABEL[a.statut]}</span>
              </div>
              <p>{a.lignes.map((l) => `${l.quantite} × ${l.nom}`).join(', ')}</p>
              <p className="etiquette">{a.jour} · Livreur : {a.livreur} · {a.quartier}</p>
              {a.statut === 'prevue' && (
                <button
                  type="button"
                  className="btn btn-secondaire"
                  onClick={() => {
                    admin.changerStatutAllocation(a.id, 'en_tournee');
                    setMessage(`Allocation ${a.id} prise en charge — statut « En tournée » (local, pas d’envoi de synchro).`);
                  }}
                >
                  J’ai pris en charge
                </button>
              )}
            </div>
          ))
        )}
      </div>

      {!magasin.etat.tourneeDemarree ? (
        <div className="carte">
          <p>
            <strong>{TOURNEE.arrets.length} arrêts</strong> · {TOURNEE.grossiste} · Livreur : {TOURNEE.livreur}
          </p>
          {!telechargee ? (
            <button type="button" className="btn btn-primaire" onClick={() => setTelechargee(true)}>
              Télécharger la tournée
            </button>
          ) : (
            <>
              <div className="bandeau-info">Tournée téléchargée — elle reste visible même sans internet.</div>
              <button
                type="button"
                className="btn btn-primaire"
                onClick={() => {
                  magasin.mettreAJour({ tourneeDemarree: true });
                  magasin.enregistrerAction('tournee', `Tournée ${TOURNEE.id} démarrée — ${TOURNEE.arrets.length} arrêts (${TOURNEE.quartier})`);
                }}
              >
                Démarrer la tournée
              </button>
            </>
          )}
        </div>
      ) : (
        <div className="carte carte-verte">
          <div className="ligne"><span>Progression</span><strong>{nbLivres} arrêt(s) sur {TOURNEE.arrets.length} livré(s){nbProblemes > 0 ? ` · ${nbProblemes} problème(s)` : ''}</strong></div>
          <div className="barre-vente" role="progressbar" aria-valuenow={nbLivres} aria-valuemin={0} aria-valuemax={TOURNEE.arrets.length} aria-label="Progression de la tournée">
            <div className="remplissage-vente" style={{ width: `${(nbLivres / TOURNEE.arrets.length) * 100}%` }} />
          </div>
          <div className="ligne"><span>Espèces à encaisser</span><strong>{fcfa(totalEspecesAEncaisser)}</strong></div>
          <div className="ligne"><span>Espèces déjà encaissées</span><strong>{fcfa(totalEspecesEncaissees)}</strong></div>
          <div className="ligne"><span>Déjà payé par mobile money (rien à encaisser)</span><strong>{fcfa(totalMobileMoney)}</strong></div>
          <div className="ligne"><span>Total de la tournée</span><span className="total">{fcfa(totalEspecesAEncaisser + totalEspecesEncaissees + totalMobileMoney)}</span></div>
        </div>
      )}

      {magasin.etat.tourneeDemarree &&
        TOURNEE.arrets.map((a, i) => {
          const commande = magasin.etat.commandes.find((c) => c.id === a.commandeId);
          const livraison = livraisonPour(a.commandeId);
          const signalement = signalementPour(a.commandeId);
          const boutique = boutiquePour(a.commandeId, magasin);
          const estProchain = prochainArret?.commandeId === a.commandeId;

          return (
            <div className={`carte${estProchain ? ' carte-verte' : ''}`} key={a.commandeId}>
              <div className="ligne">
                <strong>Arrêt {i + 1} — {a.boutiqueNom}</strong>
                <span
                  className={`pastille ${livraison ? 'pastille-ok' : signalement ? 'pastille-rouge' : 'pastille-ambre'}`}
                >
                  {livraison ? (livraison.partielle ? 'Livré (partiel)' : 'Livré') : signalement ? 'Problème' : estProchain ? 'Prochain arrêt' : 'À livrer'}
                </span>
              </div>
              <p className="etiquette">{boutique?.adresse ?? a.quartier} · {a.quartier} · Commande {a.commandeId}</p>
              <div className="ligne">
                <span>{commande && estEspeces(commande.paiement) ? 'À encaisser (espèces)' : 'Payé par mobile money'}</span>
                <strong>{fcfa(a.montant)}</strong>
              </div>
              {livraison && (
                <p className="etiquette">
                  {livraison.partielle && 'Livraison partielle — '}
                  {livraison.moyen === 'especes'
                    ? `${fcfa(livraison.montantEncaisse ?? 0)} encaissés`
                    : `Déjà payée par ${labelMoyen(livraison.moyen)}`}
                  {` · ${livraison.creeLe}`}
                </p>
              )}
              {signalement && !livraison && (
                <p className="etiquette">Problème signalé : {signalement.motif} · {signalement.creeLe}</p>
              )}
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
                <button type="button" className="btn btn-primaire" onClick={() => setArretOuvert(a.commandeId)}>
                  {livraison || signalement ? 'Voir le détail' : 'Ouvrir l’arrêt'}
                </button>
                {boutique && (
                  <a className="btn btn-secondaire" href={lienAppel(boutique.telephone)}>
                    Appeler
                  </a>
                )}
              </div>
            </div>
          );
        })}

      {magasin.etat.tourneeDemarree && toutResolu && !magasin.etat.tourneeTermineeLe && (
        <button type="button" className="btn btn-ambre" onClick={terminerTournee}>
          Terminer la tournée
        </button>
      )}
      {magasin.etat.tourneeTermineeLe && (
        <div className="bandeau-info">Tournée terminée le {magasin.etat.tourneeTermineeLe} — {nbLivres} arrêt(s) livré(s), {nbProblemes} problème(s). Elle est archivée dans l’historique.</div>
      )}
      {message && <div className="bandeau-info">{message}</div>}
    </div>
  );
}

/* --- Caisse du jour (L02) ---------------------------------------------------
   Espèces UNIQUEMENT : les commandes payées par mobile money n'y figurent
   jamais. Le « reste à encaisser » ne compte que les espèces.
   v0.6.0 : remise de caisse — le livreur remet les espèces à l'admin en
   fin de journée (enregistrée localement, tracée dans la file). */
export function CaisseLivreur({ magasin }: { magasin: Magasin }) {
  const livraisons = magasin.etat.livraisons;
  const especes = livraisons.filter((l) => l.moyen === 'especes');
  const mobileMoney = livraisons.filter((l) => l.moyen !== 'especes');
  const totalEspeces = especesEncaisseesTotal(livraisons);
  const totalEcarts = especes.reduce((s, l) => s + l.ecart, 0);
  const remises = magasin.etat.remisesCaisse;
  const totalRemis = remises.reduce((s, r) => s + r.montant, 0);
  const reste = resteARemettre(livraisons, remises);
  const [montantRemise, setMontantRemise] = useState('');
  const [messageRemise, setMessageRemise] = useState('');

  const resteAEncaisser = TOURNEE.arrets
    .filter((a) => {
      const c = magasin.etat.commandes.find((x) => x.id === a.commandeId);
      return (
        c && estEspeces(c.paiement) &&
        !livraisons.some((l) => l.commandeId === a.commandeId) &&
        !magasin.etat.signalements.some((s) => s.commandeId === a.commandeId)
      );
    })
    .reduce((s, a) => s + a.montant, 0);

  function remettreCaisse() {
    const montant = parseInt(montantRemise, 10);
    const erreur = magasin.enregistrerRemiseCaisse(montant);
    if (erreur) {
      setMessageRemise(erreur);
      return;
    }
    setMontantRemise('');
    setMessageRemise(`Remise enregistrée : ${fcfa(montant)} remis à l’admin. Reste à remettre : ${fcfa(reste - montant)}.`);
  }

  return (
    <div className="page">
      <Synchro magasin={magasin} />
      <h1>Ma caisse du jour</h1>
      <p className="etiquette">{TOURNEE.jour} · Données EXEMPLE.</p>
      <div className="bandeau-exemple">
        Espèces uniquement. Une commande payée par Orange Money, Moov Money ou
        Wave ne figure jamais ici : elle est déjà payée, rien ne finit en
        espèces dans la caisse.
      </div>
      <div className="carte carte-verte">
        <div className="ligne"><span>Espèces encaissées aujourd’hui</span></div>
        <div className="total" style={{ color: '#fff', fontSize: 28 }}>{fcfa(totalEspeces)}</div>
        <div className="ligne"><span>Reste à encaisser (espèces)</span><strong>{fcfa(resteAEncaisser)}</strong></div>
        {totalEcarts !== 0 && (
          <div className="ligne"><span>Écarts avec l’attendu (à vérifier avec l’admin)</span><strong>{fcfa(totalEcarts)}</strong></div>
        )}
        <div className="ligne"><span>Déjà remis à l’admin</span><strong>{fcfa(totalRemis)}</strong></div>
        <div className="ligne"><span>Reste à remettre à l’admin</span><strong>{fcfa(reste)}</strong></div>
      </div>

      <h2>Remise de caisse</h2>
      <div className="carte">
        {reste <= 0 ? (
          <p>Tout est remis : il ne reste aucune espèce à remettre à l’admin.</p>
        ) : (
          <>
            <label htmlFor="montant-remise">Montant remis à l’admin (FCFA)</label>
            <input
              id="montant-remise"
              type="number"
              min={0}
              inputMode="numeric"
              placeholder={`Ex. ${reste}`}
              value={montantRemise}
              onChange={(e) => setMontantRemise(e.target.value)}
            />
            <button type="button" className="btn btn-primaire" onClick={remettreCaisse}>
              J’ai remis les espèces à l’admin
            </button>
            <p className="etiquette">La remise est enregistrée sur ce téléphone et tracée dans la file hors ligne. Comptez les billets avec l’admin avant de valider.</p>
          </>
        )}
        {messageRemise && <div className="bandeau-info">{messageRemise}</div>}
        {remises.length > 0 && (
          <>
            <h3 style={{ marginTop: 12 }}>Remises du jour</h3>
            {remises.map((r) => (
              <div className="ligne" key={r.id}>
                <span>{r.creeLe}</span>
                <strong>{fcfa(r.montant)}</strong>
              </div>
            ))}
          </>
        )}
      </div>

      <h2>Encaissements en espèces</h2>
      {especes.length === 0 ? (
        <div className="carte">
          <p>Aucun encaissement en espèces pour l’instant.</p>
          <p className="etiquette">Confirmez une livraison en espèces dans l’onglet « Tournée » pour la voir ici.</p>
        </div>
      ) : (
        especes.map((l) => (
          <div className="carte" key={l.id}>
            <div className="ligne"><strong>{l.boutiqueNom}</strong><span className="total">{fcfa(l.montantEncaisse ?? 0)}</span></div>
            <p className="etiquette">Commande {l.commandeId} · Attendu : {fcfa(l.montantAttendu)} · {l.creeLe}</p>
            {l.partielle && <p>Livraison partielle — valeur livrée {fcfa(l.montantAttendu)}.</p>}
            {l.ecart !== 0 && (
              <p>Écart : {fcfa(l.ecart)} — motif : {l.motifEcart ?? 'Non précisé'} (signalé à l’admin).</p>
            )}
            {l.codeReception && <p className="etiquette">Code de réception : {l.codeReception}</p>}
          </div>
        ))
      )}

      <h2>Payé par mobile money — rien à encaisser</h2>
      {mobileMoney.length === 0 ? (
        <p className="etiquette">Aucune livraison payée par mobile money confirmée pour l’instant.</p>
      ) : (
        mobileMoney.map((l) => (
          <div className="carte" key={l.id}>
            <div className="ligne"><strong>{l.boutiqueNom}</strong><span>{fcfa(l.montantAttendu)}</span></div>
            <p className="etiquette">
              Commande {l.commandeId} · Payé par {labelMoyen(l.moyen)} · Déjà payé — non compté dans la caisse espèces · {l.creeLe}
            </p>
          </div>
        ))
      )}
    </div>
  );
}

/* --- Historique des tournées (L04) ------------------------------------------
   v0.6.0 : historique réel (graine EXEMPLE + tournées terminées archivées),
   total du mois en haut, détail d'une tournée au tap. */
export function HistoriqueLivreur({ magasin }: { magasin: Magasin }) {
  const livraisons = magasin.etat.livraisons;
  const especesJour = especesEncaisseesTotal(livraisons);
  const mobileJour = livraisons
    .filter((l) => l.moyen !== 'especes')
    .reduce((s, l) => s + l.montantAttendu, 0);
  const tournees = magasin.etat.tourneesPassees;
  const totalMoisEspeces = tournees.reduce((s, t) => s + t.especesEncaissees, 0);
  const totalMoisMobile = tournees.reduce((s, t) => s + t.mobileMoney, 0);
  const [tourneeOuverte, setTourneeOuverte] = useState<string | null>(null);

  return (
    <div className="page">
      <Synchro magasin={magasin} />
      <h1>Mes tournées passées</h1>
      <p className="etiquette">Données EXEMPLE.</p>

      <h2>Total du mois</h2>
      <div className="carte carte-verte">
        <div className="ligne"><span>Espèces encaissées (tournées listées)</span><strong>{fcfa(totalMoisEspeces)}</strong></div>
        <div className="ligne"><span>Payé par mobile money (rien encaissé)</span><strong>{fcfa(totalMoisMobile)}</strong></div>
        <p className="etiquette">Total des tournées ci-dessous (EXEMPLE). La tournée du jour y entre quand elle est terminée.</p>
      </div>

      <h2>Tournée du jour</h2>
      <div className="carte">
        <div className="ligne"><span>{TOURNEE.jour}</span><strong>{livraisons.length} arrêt(s) livré(s) sur {TOURNEE.arrets.length}</strong></div>
        <p className="etiquette">Quartier : {TOURNEE.quartier} · Grossiste : {TOURNEE.grossiste}</p>
        <div className="ligne"><span>Espèces encaissées</span><strong>{fcfa(especesJour)}</strong></div>
        <div className="ligne"><span>Payé par mobile money (rien encaissé)</span><strong>{fcfa(mobileJour)}</strong></div>
        <div className="ligne"><span>Problèmes signalés</span><strong>{magasin.etat.signalements.length}</strong></div>
        {magasin.etat.tourneeTermineeLe && <p className="etiquette">Terminée le {magasin.etat.tourneeTermineeLe}</p>}
      </div>

      <h2>Tournées précédentes</h2>
      {tournees.length === 0 ? (
        <p className="etiquette">Aucune tournée précédente.</p>
      ) : (
        tournees.map((t) => (
          <div className="carte" key={t.id}>
            <div className="ligne"><span>{t.jour}</span><strong>{t.arretsLivres}/{t.arretsTotal} arrêt(s) livré(s)</strong></div>
            <p className="etiquette">Quartier : {t.quartier}</p>
            <div className="ligne"><span>Espèces encaissées</span><strong>{fcfa(t.especesEncaissees)}</strong></div>
            <div className="ligne"><span>Payé par mobile money</span><strong>{fcfa(t.mobileMoney)}</strong></div>
            {t.problemes.length > 0 && (
              <p>Problèmes : {t.problemes.join(' ; ')}</p>
            )}
            <button
              type="button"
              className="btn btn-secondaire"
              onClick={() => setTourneeOuverte(tourneeOuverte === t.id ? null : t.id)}
            >
              {tourneeOuverte === t.id ? 'Masquer le détail' : 'Voir le détail'}
            </button>
            {tourneeOuverte === t.id && (
              <div style={{ marginTop: 12 }}>
                {(t.arrets ?? []).length === 0 ? (
                  <p className="etiquette">Détail des arrêts non enregistré pour cette tournée.</p>
                ) : (
                  t.arrets!.map((arret, i) => (
                    <div className="ligne" key={i}>
                      <span>{arret.boutiqueNom}</span>
                      <strong>{arret.statut === 'livre' ? `Livré — ${fcfa(arret.montant)}` : 'Problème'}</strong>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        ))
      )}

      <h2>Mes signalements</h2>
      {magasin.etat.signalements.length === 0 ? (
        <p className="etiquette">Aucun problème signalé.</p>
      ) : (
        magasin.etat.signalements.map((s) => (
          <div className="carte" key={s.id}>
            <div className="ligne"><strong>{s.motif}</strong><span className="pastille pastille-rouge">Problème</span></div>
            <p>{s.boutiqueNom} · Commande {s.commandeId}</p>
            {s.note && <p>{s.note}</p>}
            <p className="etiquette">{s.creeLe} · Visible par l’admin</p>
          </div>
        ))
      )}
    </div>
  );
}

/* --- File hors ligne du livreur ---------------------------------------------- */
export function FileLivreur({ magasin, onRevoirGuide }: { magasin: Magasin; onRevoirGuide?: () => void }) {
  return (
    <div className="page">
      <Synchro magasin={magasin} />
      <h1>Ma file hors ligne</h1>
      <p className="etiquette">
        Livraisons, encaissements et signalements faits sur le terrain. Chaque
        action part dans l’ordre dès que internet revient.
      </p>
      <FileActions
        file={magasin.etat.file}
        enLigne={magasin.enLigne}
        derniereSynchro={magasin.etat.derniereSynchro}
        onSynchroniser={magasin.synchroniserMaintenant}
      />
      {onRevoirGuide && (
        <div className="espacement-haut">
          <button type="button" className="btn btn-secondaire" onClick={onRevoirGuide}>
            Revoir le guide du livreur
          </button>
        </div>
      )}
    </div>
  );
}
