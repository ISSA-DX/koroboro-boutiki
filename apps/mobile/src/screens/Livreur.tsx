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
//   Manquant / Endommagé) ; seuls les produits livrés sont encaissés et un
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
  CENTRE_CARTE_BAMAKO,
  MOTIFS_ECART,
  MOTIFS_ECHEC_LIVRAISON,
  MOTIFS_SIGNALEMENT,
  POINT_RETRAIT_EXEMPLE,
  POSITION_LIVREUR_EXEMPLE,
  POSITIONS_BOUTIQUES_EXEMPLE,
  TOURNEE,
  tourneePour,
  especesEncaisseesTotal,
  lignesNonLivrees,
  montantLivre,
  resteARemettre,
} from '../data/seed';
import type { EtatLigneLivraison,
  Tournee, MotifEcart, MotifEchecLivraison, MotifSignalement, MoyenPaiement, TourneePassee } from '../data/seed';
import { MOYENS_PAIEMENT } from '../data/seed';
import { fcfa } from '../lib/format';
import type { useMagasin } from '../lib/store';
import { nomUtilisateurConnecte } from '../lib/store';
import { formaterDate, moyenVersServeur } from '../lib/store';
import { useAdmin } from '../lib/adminStore';
import { ALLOCATION_STATUT_LABEL } from '../data/admin';
import type { Allocation } from '../data/admin';
import { BarreSynchro, FileActions } from '../components/ui';
import { Icone } from '../components/icones';
import { CarteLivraison } from '../components/CarteLivraison';
import type { ArretCarte } from '../components/CarteLivraison';
import { FilMessages } from '../components/FilMessages';
import { commandesRecuesLivreur, libelleStatut, lienNavigationExterne, messagesPourCommande } from '../lib/circuit';
import { EspecesLivreur098 } from './Operations098';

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


/** Tournée du livreur connecté (v0.9.1, D42) : chaque livreur ne voit
 *  que SA tournée. Repli sur celle de Moussa Traoré quand aucun nom
 *  n'est connu (anciennes sessions, écrans sans session). */
function tourneeConnectee(magasin: Magasin): Tournee {
  return tourneePour(nomUtilisateurConnecte(magasin.etat) ?? TOURNEE.livreur);
}

/* --- Tournée du jour (L01 + L06 — quantités à livrer) ----------------------- */
export function TourneeLivreur({ magasin }: { magasin: Magasin }) {
  const admin = useAdmin();
  const tournee = tourneeConnectee(magasin);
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
    (a) => a.livreur === tournee.livreur && a.jour === tournee.jour,
  );
  const [telechargee, setTelechargee] = useState(false);
  // v0.6.0 : un arrêt à la fois — la liste est compacte, le détail
  // s'ouvre au tap (comme sur le terrain, une action à la fois).
  const [arretOuvert, setArretOuvert] = useState<string | null>(null);
  // Vérification des produits, par arrêt et par ligne (v0.6.0) : chaque
  // ligne est marquée Livré / Manquant / Endommagé avant de pouvoir confirmer.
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
  // v0.9.0 (circuit livreur, D39) : file de réception des commandes
  // assignées, échec de livraison structuré, itinéraire dans l'app.
  const commandesRecues = commandesRecuesLivreur(magasin.etat.commandes, tournee.livreur);
  // v0.9.4 : motif de refus par commande (un seul état partagé changeait
  // le motif sur toutes les cartes à la fois).
  const [motifRefus, setMotifRefus] = useState<Record<string, string>>({});
  const [echecOuvert, setEchecOuvert] = useState<string | null>(null);
  const [motifEchec, setMotifEchec] = useState<MotifEchecLivraison>('Client absent');
  const [noteEchec, setNoteEchec] = useState('');
  const [itineraireOuvert, setItineraireOuvert] = useState<string | null>(null);

  // v0.9.0 : la tournée = les arrêts graine + les commandes acceptées ou en
  // route assignées au livreur et absentes de la tournée graine.
  const arretsTournee: ArretTournee[] = [...tournee.arrets];
  for (const c of magasin.etat.commandes) {
    if (
      (c.statut === 'acceptee' || c.statut === 'en_route') &&
      c.livreur === tournee.livreur &&
      !arretsTournee.some((a) => a.commandeId === c.id)
    ) {
      arretsTournee.push({ commandeId: c.id, boutiqueNom: c.boutiqueNom, quartier: c.quartier, montant: c.total });
    }
  }

  // v0.9.1 (D42) : sur un téléphone partagé, un livreur ne voit que SES
  // livraisons et signalements — les anciennes entrées sans livreur restent visibles.
  const livraisons = magasin.etat.livraisons.filter((l) => !l.livreur || l.livreur === tournee.livreur);
  const signalements = magasin.etat.signalements.filter((s) => !s.livreur || s.livreur === tournee.livreur);

  const livraisonPour = (commandeId: string) => livraisons.find((l) => l.commandeId === commandeId);
  const signalementPour = (commandeId: string) => signalements.find((s) => s.commandeId === commandeId);

  // Arrêts pour la carte GPS (positions EXEMPLE, Bamako).
  const arretsCarte: ArretCarte[] = arretsTournee.map((a) => {
    const commande = magasin.etat.commandes.find((c) => c.id === a.commandeId);
    const boutique = commande ? BOUTIQUES.find((b) => b.id === commande.boutiqueId) : undefined;
    const position = POSITIONS_BOUTIQUES_EXEMPLE[commande?.boutiqueId ?? ''] ?? {
      lat: CENTRE_CARTE_BAMAKO.lat,
      lng: CENTRE_CARTE_BAMAKO.lng,
      label: a.quartier,
    };
    const livraison = livraisonPour(a.commandeId);
    const signalement = signalementPour(a.commandeId);
    return {
      commandeId: a.commandeId,
      boutiqueNom: a.boutiqueNom,
      quartier: a.quartier,
      adresse: boutique?.adresse ?? a.quartier,
      telephone: boutique?.telephone ?? '00 00 00 00',
      lat: position.lat,
      lng: position.lng,
      statut: commande?.statut ?? 'en_route',
      montant: a.montant,
      livre: Boolean(livraison),
      probleme: Boolean(signalement) && !livraison,
    };
  });

  const nbLivres = arretsTournee.filter((a) => livraisonPour(a.commandeId)).length;
  const nbProblemes = arretsTournee.filter((a) => !livraisonPour(a.commandeId) && signalementPour(a.commandeId)).length;
  const toutResolu = nbLivres + nbProblemes === arretsTournee.length;
  // v0.6.0 : premier arrêt non résolu = prochain arrêt sur la route.
  const prochainArret = arretsTournee.find((a) => !livraisonPour(a.commandeId) && !signalementPour(a.commandeId));

  // Espèces seulement : les commandes payées par mobile money ne sont JAMAIS
  // comptées dans les montants à encaisser (règle d'or du prototype).
  const arretsEspeces = arretsTournee.filter((a) => {
    const c = magasin.etat.commandes.find((x) => x.id === a.commandeId);
    return c && estEspeces(c.paiement) && !livraisonPour(a.commandeId) && !signalementPour(a.commandeId);
  });
  const totalEspecesAEncaisser = arretsEspeces.reduce((s, a) => s + a.montant, 0);
  const totalEspecesEncaissees = especesEncaisseesTotal(livraisons);
  const totalMobileMoney = arretsTournee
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
        : 'Colis endommagé';
      const detailNonLivre = nonLivrees
        .map((l) => `${l.quantite} × ${l.nom} (${l.etat === 'manquant' ? 'manquant' : 'endommagé'})`)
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
            livreur: tournee.livreur,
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
          livreur: tournee.livreur,
        },
        ...magasin.etat.livraisons,
      ],
      commandes: magasin.etat.commandes.map((c) =>
        // v0.9.0 (circuit livreur, D39) : une livraison partielle ne ferme
        // pas la commande — le statut reste visible par l'admin et le
        // boutiquier (reste à livrer / reste à payer), au lieu d'une
        // « livrée » trompeuse.
        c.id === a.commandeId ? { ...c, statut: partielle ? ('livree_partielle' as const) : ('livree' as const) } : c,
      ),
    });
    // v0.9.0 : l'encaissement d'espèces entre dans le registre des
    // transactions — rien à enregistrer si la commande est déjà payée
    // en mobile money (montant encaissé = 0 dans ce cas).
    if (estEspeces(moyen) && (montantEncaisse ?? 0) > 0) {
      const referenceLiv = 'TRX-LIV-' + a.commandeId;
      magasin.ajouterTransaction({
        id: referenceLiv,
        reference: referenceLiv,
        type: 'encaissement_livraison',
        commandeId: a.commandeId,
        boutiqueId: commande.boutiqueId,
        boutiqueNom: a.boutiqueNom,
        moyen: 'especes',
        montant: montantEncaisse ?? 0,
        statut: 'PAYE',
        simulation: false,
        date: formaterDate(new Date()),
        journal: [
          {
            date: formaterDate(new Date()),
            evenement: `Livraison confirmée — ${fcfa(montantEncaisse ?? 0)} encaissés en espèces${ecart !== 0 ? ` — écart de ${fcfa(ecart)} (${motif}).` : '.'}${partielle ? ' Livraison partielle.' : ''}`,
          },
        ],
      });
    }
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
        // v0.9.0 (D39) : le flag `partielle` dit au serveur si des produits
        // manquent — un écart d'encaissement seul (remise) ne fait pas une
        // livraison partielle (A11).
        partielle,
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
          livreur: tournee.livreur,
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
      id: tournee.id,
      jour: tournee.jour,
      quartier: tournee.quartier,
      livreur: tournee.livreur,
      arretsLivres: nbLivres,
      arretsTotal: arretsTournee.length,
      especesEncaissees: totalEspecesEncaissees,
      mobileMoney: totalMobileMoney,
      problemes: signalements.map((s) => `${s.motif} — ${s.commandeId}`),
      arrets: arretsTournee.map((arret) => {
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
      `Tournée ${tournee.id} terminée — ${nbLivres} arrêt(s) livré(s), ${nbProblemes} problème(s), ${fcfa(totalEspecesEncaissees)} en espèces`,
    );
    setMessage('Tournée terminée. Les confirmations et encaissements se synchronisent au retour du réseau.');
  }

  /* --- Détail d'un arrêt (v0.6.0) -------------------------------------------- */
  const arretActif = arretOuvert ? arretsTournee.find((a) => a.commandeId === arretOuvert) : undefined;
  if (arretActif) {
    const a = arretActif;
    const indexArret = arretsTournee.indexOf(a);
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
          <span className="icone-texte"><Icone nom="fleche-gauche" taille={18} /> Retour à la tournée</span>
        </button>
        <h1>Arrêt {indexArret + 1} — {a.boutiqueNom}</h1>
        {/* v0.9.4 (maquette 11) : le message de confirmation est juste sous
            le titre de l'arrêt, là où le livreur le voit sans scroller. */}
        {message && <div className="bandeau-info">{message}</div>}
        <p className="etiquette">
          {boutique?.adresse ?? a.quartier} · {a.quartier} · Commande {a.commandeId}
        </p>
        {boutique && (
          <p>
            <a className="btn-lien" href={lienAppel(boutique.telephone)}>
              <span className="icone-texte"><Icone nom="telephone" taille={18} /> {boutique.telephone}</span>
            </a>{' '}
            <span className="etiquette-exemple">EXEMPLE</span>
          </p>
        )}
        <div className="ligne">
          <span className={`pastille ${livraison ? 'pastille-ok' : signalement ? 'pastille-rouge' : 'pastille-ambre'}`}>
            {livraison ? (livraison.partielle ? 'Livré (partiel)' : 'Livré') : signalement ? 'Problème' : 'À livrer'}
          </span>
        </div>

        {/* v0.9.0 : le trajet en deux jambes — retrait au stock central, puis
            livraison à la boutique. L'adresse est cliquable : elle ouvre
            l'itinéraire dans l'app (carte + navigation externe). */}
        <div className="carte">
          <h2 style={{ marginTop: 0 }}>Mon trajet</h2>
          <p>
            <strong>1 · Retrait au stock central</strong>{' '}
            <span
              className={`pastille ${
                commande &&
                (commande.statut === 'en_route' ||
                  commande.statut === 'livree' ||
                  commande.statut === 'livree_partielle' ||
                  commande.statut === 'receptionnee')
                  ? 'pastille-ok'
                  : 'pastille-ambre'
              }`}
            >
              {commande && (commande.statut === 'en_route' || commande.statut === 'livree' || commande.statut === 'livree_partielle' || commande.statut === 'receptionnee')
                ? 'Colis retirés'
                : 'À retirer'}
            </span>
          </p>
          <p className="etiquette">
            {POINT_RETRAIT_EXEMPLE.label} — {POINT_RETRAIT_EXEMPLE.adresse} (EXEMPLE)
          </p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <a
              className="btn btn-secondaire"
              href={lienNavigationExterne(POINT_RETRAIT_EXEMPLE.lat, POINT_RETRAIT_EXEMPLE.lng)}
              target="_blank"
              rel="noreferrer"
            >
              Itinéraire vers le stock central
            </a>
            {commande && commande.statut === 'acceptee' && (
              <button
                type="button"
                className="btn btn-primaire"
                onClick={() => {
                  const erreur = magasin.retirerCommande(a.commandeId);
                  setMessage(erreur ?? 'Colis récupérés au stock central — en route vers la boutique.');
                }}
              >
                Colis récupéré
              </button>
            )}
          </div>
          <p style={{ marginTop: 16 }}>
            <strong>2 · Livraison à la boutique</strong>{' '}
            <span className="pastille pastille-ambre">{libelleStatut(commande?.statut ?? 'en_route')}</span>
          </p>
          <p className="etiquette">
            {a.quartier} · {boutique?.adresse ?? ''} · Tél. {boutique?.telephone ?? ''}
          </p>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-secondaire"
              onClick={() => setItineraireOuvert(itineraireOuvert === a.commandeId ? null : a.commandeId)}
            >
              Voir l’itinéraire sur la carte
            </button>
            {boutique && (
              <>
                <a
                  className="btn btn-secondaire btn-petit"
                  style={{ width: 'auto' }}
                  href={lienNavigationExterne(
                    arretsCarte.find((x) => x.commandeId === a.commandeId)?.lat ?? CENTRE_CARTE_BAMAKO.lat,
                    arretsCarte.find((x) => x.commandeId === a.commandeId)?.lng ?? CENTRE_CARTE_BAMAKO.lng,
                  )}
                  target="_blank"
                  rel="noreferrer"
                >
                  <span className="icone-texte"><Icone nom="route" taille={18} /> Naviguer</span>
                </a>
                <a className="btn btn-secondaire btn-petit" style={{ width: 'auto' }} href={lienAppel(boutique.telephone)}>
                  <span className="icone-texte"><Icone nom="telephone" taille={18} /> Appeler</span>
                </a>
              </>
            )}
          </div>
          {itineraireOuvert === a.commandeId && (
            <div style={{ marginTop: 12 }}>
              <CarteLivraison
                arrets={arretsCarte.filter((x) => x.commandeId === a.commandeId)}
                positionLivreur={POSITION_LIVREUR_EXEMPLE}
                prochainCommandeId={a.commandeId}
                enLigne={magasin.enLigne}
              />
            </div>
          )}
          {commande && commande.statut === 'acceptee' && (
            <p className="etiquette">
              Retirez d’abord les colis au stock central (jambe 1 ci-dessus) — la livraison à la boutique
              commence après le retrait.
            </p>
          )}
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
                  disabled={Boolean(livraison || signalement) || commande?.statut === 'acceptee'}
                  style={
                    etats[idx] === etat
                      ? {
                          background: etat === 'livre' ? '#14532d' : etat === 'manquant' ? '#b45309' : '#b91c1c',
                          color: '#fff',
                          borderColor: etat === 'livre' ? '#14532d' : etat === 'manquant' ? '#b45309' : '#b91c1c',
                        }
                      : undefined
                  }
                  onClick={() => marquerLigne(a.commandeId, idx, etat)}
                >
                  {etat === 'livre' ? (<><Icone nom="coche" taille={18} /> Livré</>) : etat === 'manquant' ? 'Manquant' : 'Endommagé'}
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
            Livraison partielle : {nonLivrees.map((l) => `${l.quantite} × ${l.nom} (${l.etat === 'manquant' ? 'manquant' : 'endommagé'})`).join(', ')} — seuls les produits livrés sont encaissés (valeur livrée : {fcfa(valeurLivree)} sur {fcfa(montantAttendu)}). Un signalement partira automatiquement à l’admin.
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
              Déjà payé par {labelMoyen(commande.paiement)} — rien à encaisser. Total de la commande : {fcfa(montantAttendu)}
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
            {livraison.lignesNonLivrees.length > 0 && ` · Non livré(s) : ${livraison.lignesNonLivrees.map((l) => `${l.quantite} × ${l.nom} (${l.etat === 'manquant' ? 'manquant' : 'endommagé'})`).join(', ')} — signalé à l’admin`}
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
                disabled={!toutVerifie || commande?.statut === 'acceptee'}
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
            <div className="pile-actions espacement-haut">
              <button
                type="button"
                className="btn btn-secondaire"
                onClick={() => setSignalementOuvert(signalementOuvert === a.commandeId ? null : a.commandeId)}
              >
                Signaler un problème
              </button>
              {/* v0.9.0 : échec de livraison structuré (motif) — la commande
                  retourne à l'admin pour être replanifiée. */}
              <button
                type="button"
                className="btn btn-secondaire"
                aria-label="Signaler un échec de livraison"
                onClick={() => setEchecOuvert(echecOuvert === a.commandeId ? null : a.commandeId)}
              >
                Échec
              </button>
            </div>
            {echecOuvert === a.commandeId && (
              <div className="carte" style={{ marginTop: 12, background: 'var(--fond-doux)' }}>
                <h3 style={{ marginTop: 0 }}>Échec de livraison</h3>
                <p className="etiquette">
                  La commande retourne à l’admin pour être replanifiée. L’admin et le boutiquier voient le
                  motif.
                </p>
                <label htmlFor={`motif-echec-${a.commandeId}`}>Motif</label>
                <select
                  id={`motif-echec-${a.commandeId}`}
                  value={motifEchec}
                  onChange={(e) => setMotifEchec(e.target.value as MotifEchecLivraison)}
                >
                  {MOTIFS_ECHEC_LIVRAISON.map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
                <label htmlFor={`note-echec-${a.commandeId}`}>Précision</label>
                <textarea
                  id={`note-echec-${a.commandeId}`}
                  rows={2}
                  placeholder="Ex. Le gérant revient à 15h"
                  value={noteEchec}
                  onChange={(e) => setNoteEchec(e.target.value)}
                />
                <button
                  type="button"
                  className="btn btn-primaire"
                  onClick={() => {
                    const erreur = magasin.signalerEchecLivraison(a.commandeId, motifEchec, noteEchec);
                    if (erreur) {
                      setMessage(erreur);
                    } else {
                      setEchecOuvert(null);
                      setNoteEchec('');
                      setMessage(`Échec de livraison ${a.commandeId} signalé — ${motifEchec} — l’admin replanifie la livraison.`);
                    }
                  }}
                >
                  Envoyer l’échec de livraison
                </button>
              </div>
            )}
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
              <p className="etiquette">Vérifiez chaque produit (Livré, Manquant ou Endommagé), puis touchez « Le boutiquier a reçu ».</p>
            )}
          </>
        )}
        {/* v0.9.0 : fil de discussion de la livraison — livreur, admin et
            boutiquier de la commande. Suit la file offline. */}
        <FilMessages
          messages={messagesPourCommande(magasin.etat.messagesLivraison, a.commandeId)}
          commandeId={a.commandeId}
          auteurRole="livreur"
          auteurNom={tournee.livreur}
          onEnvoyer={(texte) => magasin.envoyerMessageLivraison(a.commandeId, 'livreur', tournee.livreur, texte)}
          enLigne={magasin.enLigne}
        />
      </div>
    );
  }

  /* --- Liste de la tournée --------------------------------------------------- */
  return (
    <div className="page">
      <Synchro magasin={magasin} />
      <h1>Ma tournée du jour</h1>
      <p className="etiquette">Connecté : {tournee.livreur}</p>
      <p className="etiquette">{tournee.jour} · {tournee.quartier} · Données EXEMPLE.</p>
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

      {/* v0.9.0 (circuit livreur, D39) : file de réception — les commandes
          que l'admin vient d'assigner au livreur. Une seule action
          principale à la fois : accepter (la commande rejoint la tournée)
          ou refuser avec un motif (retour à l'admin). */}
      {/* v0.9.1 (visibilité, D40) : la section est TOUJOURS visible, même
          vide — en 0.9.0 elle n'apparaissait que si une commande était
          assignée, donc l'écran semblait inchangé à l'ouverture. */}
      <div className="carte carte-verte" id="ancre-commandes-recues">
        <div className="ligne">
          <h2 style={{ marginTop: 0 }}>
            Commandes reçues{commandesRecues.length > 0 ? ` (${commandesRecues.length})` : ''}
          </h2>
          <span className="pastille pastille-nouveau">Nouveau</span>
        </div>
        {commandesRecues.length === 0 ? (
          <p className="etiquette">
            Aucune commande reçue pour le moment — l’admin vous assignera des commandes ici ;
            acceptez pour les ajouter à votre tournée, ou refusez avec un motif.
          </p>
        ) : (
          <>
            <p className="etiquette">
              L’admin vous a assigné ces commandes — acceptez pour les ajouter à votre tournée, ou refusez
              avec un motif.
            </p>
            {commandesRecues.map((c) => {
            const boutique = BOUTIQUES.find((b) => b.id === c.boutiqueId);
            return (
              <div className="carte" key={c.id}>
                <div className="ligne">
                  <strong>{c.boutiqueNom}</strong>
                  <span className="pastille pastille-ambre">{libelleStatut(c.statut)}</span>
                </div>
                <p className="etiquette">
                  {c.quartier} · {boutique?.adresse ?? ''} · {boutique?.telephone ?? ''}
                </p>
                <p>{c.lignes.map((l) => `${l.quantite} × ${l.nom}`).join(', ')}</p>
                <div className="ligne">
                  <span>{estEspeces(c.paiement) ? 'À encaisser (espèces)' : 'Déjà payé par mobile money — rien à encaisser'}</span>
                  <strong>{fcfa(c.total)}</strong>
                </div>
                <p className="etiquette">Commande {c.id}</p>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
                  <button
                    type="button"
                    className="btn btn-primaire"
                    onClick={() => {
                      const erreur = magasin.accepterCommande(c.id);
                      setMessage(erreur ?? `Commande ${c.id} acceptée — elle rejoint votre tournée.`);
                    }}
                  >
                    Accepter la livraison
                  </button>
                  {boutique && (
                    <a className="btn btn-secondaire" href={lienAppel(boutique.telephone)}>
                      Appeler
                    </a>
                  )}
                </div>
                <label htmlFor={`refus-${c.id}`}>Motif du refus</label>
                <select
                  id={`refus-${c.id}`}
                  value={motifRefus[c.id] ?? 'Tournée déjà pleine'}
                  onChange={(e) => setMotifRefus((anc) => ({ ...anc, [c.id]: e.target.value }))}
                >
                  <option value="Tournée déjà pleine">Tournée déjà pleine</option>
                  <option value="Quartier hors de ma zone">Quartier hors de ma zone</option>
                  <option value="Moto en panne">Moto en panne</option>
                  <option value="Indisponible aujourd’hui">Indisponible aujourd’hui</option>
                </select>
                <button
                  type="button"
                  className="btn btn-secondaire"
                  onClick={() => {
                    const erreur = magasin.refuserCommandeLivreur(c.id, motifRefus[c.id] ?? 'Tournée déjà pleine');
                    setMessage(erreur ?? `Commande ${c.id} refusée — retour à l’admin pour réassignation.`);
                  }}
                >
                  Refuser
                </button>
              </div>
            );
            })}
          </>
        )}
      </div>

      {/* v0.9.1 (visibilité, D40) : aperçu de la carte dès l'ouverture — en
          0.9.0 la carte n'apparaissait qu'après le démarrage de la tournée
          (et dans le détail d'un arrêt), donc l'écran d'accueil semblait
          inchangé. L'aperçu est compact : la carte + le prochain arrêt, sans
          la liste des arrêts (les arrêts sont listés comme cartes juste
          en dessous). La carte complète reste dans le détail d'un arrêt. */}
      <div className="carte" id="ancre-carte-tournee">
        <div className="ligne">
          <h2 style={{ marginTop: 0 }}>Carte de ma tournée</h2>
          <span className="pastille pastille-nouveau">Nouveau</span>
        </div>
        <p className="etiquette">
          {arretsTournee.length} arrêt(s) · Bamako (EXEMPLE) — touchez un arrêt ci-dessous pour ouvrir
          son détail et son itinéraire.
        </p>
        <CarteLivraison
          key={arretsCarte.map((a) => `${a.commandeId}:${a.livre ? '1' : '0'}`).join('|')}
          arrets={arretsCarte}
          positionLivreur={POSITION_LIVREUR_EXEMPLE}
          prochainCommandeId={prochainArret?.commandeId ?? null}
          enLigne={magasin.enLigne}
          compact
        />
      </div>

      {!magasin.etat.tourneeDemarree ? (
        <div className="carte">
          <p>
            <strong>{arretsTournee.length} arrêts</strong> · {tournee.grossiste} · Livreur : {tournee.livreur}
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
                  magasin.enregistrerAction('tournee', `Tournée ${tournee.id} démarrée — ${tournee.arrets.length} arrêts (${tournee.quartier})`);
                }}
              >
                Démarrer la tournée
              </button>
            </>
          )}
        </div>
      ) : (
        <div className="carte carte-verte">
          {/* v0.9.4 (maquette 03) : progression lisible — arrêt en cours en
              pastille, livrés en gras sur leur propre ligne, au-dessus de la barre. */}
          <div className="ligne">
            <span>Progression</span>
            <span className="pastille pastille-ok">
              {nbLivres} / {arretsTournee.length} livrés
            </span>
          </div>
          <p style={{ margin: '4px 0 8px' }}>
            <strong>
              {nbLivres} arrêt(s) sur {arretsTournee.length} livré(s)
              {nbProblemes > 0 ? ` · ${nbProblemes} problème(s)` : ''}
            </strong>
          </p>
          <div className="barre-vente" role="progressbar" aria-valuenow={nbLivres} aria-valuemin={0} aria-valuemax={arretsTournee.length} aria-label="Progression de la tournée">
            <div className="remplissage-vente" style={{ width: `${(nbLivres / arretsTournee.length) * 100}%` }} />
          </div>
          <div className="ligne"><span>Espèces à encaisser</span><strong>{fcfa(totalEspecesAEncaisser)}</strong></div>
          <div className="ligne"><span>Déjà payé par mobile money (rien à encaisser)</span><strong>{fcfa(totalMobileMoney)}</strong></div>
          <h2 style={{ color: '#fff', marginTop: 16 }}>Mes encaissements du jour</h2>
          <div className="ligne"><span>Espèces encaissées</span><strong>{fcfa(totalEspecesEncaissees)}</strong></div>
          <div className="ligne">
            <span>Total du jour</span>
            <strong>
              {fcfa(
                totalEspecesEncaissees +
                  livraisons.filter((l) => l.moyen !== 'especes').reduce((s, l) => s + l.montantAttendu, 0),
              )}
            </strong>
          </div>
          <h2 style={{ color: '#fff', marginTop: 16 }}>Total des commandes de la tournée</h2>
          <div className="ligne">
            <span>Total des commandes</span>
            <span className="total">{fcfa(totalEspecesAEncaisser + totalEspecesEncaissees + totalMobileMoney)}</span>
          </div>
          <p className="especes-a-remettre">dont espèces à remettre : {fcfa(totalEspecesEncaissees)}</p>
        </div>
      )}

      {/* v0.9.1 (visibilité, D40) : la carte complète de la tournée est
          désormais l'aperçu en haut de l'écran (toujours visible) ; l'ancien
          bloc conditionné au démarrage est supprimé pour ne pas afficher
          deux fois la même carte. La carte détaillée reste dans le détail
          d'un arrêt. */}

      {magasin.etat.tourneeDemarree &&
        arretsTournee.map((a, i) => {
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
              {commande && (
                <>
                  <p>{commande.lignes.map((l) => `${l.quantite} × ${l.nom}`).join(', ')}</p>
                  <p className="etiquette">Statut : {libelleStatut(commande.statut)}{commande.livreur ? ` · Livreur : ${commande.livreur}` : ''}</p>
                </>
              )}
              {commande && estEspeces(commande.paiement) ? (
                <div className="ligne">
                  <span>À encaisser (espèces)</span>
                  <strong>{fcfa(a.montant)}</strong>
                </div>
              ) : (
                <p className="etiquette">
                  Déjà payé par {commande ? labelMoyen(commande.paiement) : 'mobile money'} — rien à encaisser
                </p>
              )}
              {livraison && (
                <p className="etiquette">
                  Livré {livraison.creeLe} · {fcfa(livraison.montantAttendu)} ·{' '}
                  {livraison.moyen === 'especes'
                    ? `${fcfa(livraison.montantEncaisse ?? 0)} encaissés en espèces`
                    : `Déjà payée par ${labelMoyen(livraison.moyen)}`}
                  {livraison.partielle && ' · Livraison partielle'}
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
  const tournee = tourneeConnectee(magasin);
  const livraisons = magasin.etat.livraisons.filter((l) => !l.livreur || l.livreur === tournee.livreur);
  const especes = livraisons.filter((l) => l.moyen === 'especes');
  const mobileMoney = livraisons.filter((l) => l.moyen !== 'especes');
  const totalEspeces = especesEncaisseesTotal(livraisons);
  const totalEcarts = especes.reduce((s, l) => s + l.ecart, 0);
  const remises = magasin.etat.remisesCaisse.filter((r) => !r.livreur || r.livreur === tournee.livreur);
  const totalRemis = remises.reduce((s, r) => s + r.montant, 0);
  const reste = resteARemettre(livraisons, remises);
  const [montantRemise, setMontantRemise] = useState('');
  const [messageRemise, setMessageRemise] = useState('');

  const resteAEncaisser = tournee.arrets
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
      <div id="ancre-especes-098"><EspecesLivreur098 /></div>
      <p className="etiquette">Connecté : {tournee.livreur}</p>
      <p className="etiquette">{tournee.jour} · Données EXEMPLE.</p>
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
  const tournee = tourneeConnectee(magasin);
  const livraisons = magasin.etat.livraisons.filter((l) => !l.livreur || l.livreur === tournee.livreur);
  const especesJour = especesEncaisseesTotal(livraisons);
  const mobileJour = livraisons
    .filter((l) => l.moyen !== 'especes')
    .reduce((s, l) => s + l.montantAttendu, 0);
  // v0.9.1 (D42) : un livreur ne voit que SES tournées passées.
  const tournees = magasin.etat.tourneesPassees.filter((t) => !t.livreur || t.livreur === tournee.livreur);
  const totalMoisEspeces = tournees.reduce((s, t) => s + t.especesEncaissees, 0);
  const totalMoisMobile = tournees.reduce((s, t) => s + t.mobileMoney, 0);
  const [tourneeOuverte, setTourneeOuverte] = useState<string | null>(null);

  return (
    <div className="page">
      <Synchro magasin={magasin} />
      <h1>Mes tournées passées</h1>
      <p className="etiquette">Connecté : {tournee.livreur} · Données EXEMPLE.</p>

      <h2>Total du mois</h2>
      <div className="carte carte-verte">
        <div className="ligne"><span>Espèces encaissées (tournées listées)</span><strong>{fcfa(totalMoisEspeces)}</strong></div>
        <div className="ligne"><span>Payé par mobile money (rien encaissé)</span><strong>{fcfa(totalMoisMobile)}</strong></div>
        <p className="etiquette">Total des tournées ci-dessous (EXEMPLE). La tournée du jour y entre quand elle est terminée.</p>
      </div>

      <h2>Tournée du jour</h2>
      <div className="carte">
        <div className="ligne"><span>{tournee.jour}</span><strong>{livraisons.length} arrêt(s) livré(s) sur {tournee.arrets.length}</strong></div>
        <p className="etiquette">Quartier : {tournee.quartier} · Grossiste : {tournee.grossiste}</p>
        <div className="ligne"><span>Espèces encaissées</span><strong>{fcfa(especesJour)}</strong></div>
        <div className="ligne"><span>Payé par mobile money (rien encaissé)</span><strong>{fcfa(mobileJour)}</strong></div>
        <div className="ligne"><span>Problèmes signalés</span><strong>{magasin.etat.signalements.filter((s) => !s.livreur || s.livreur === tournee.livreur).length}</strong></div>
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

      <h2>Mes signalements — {tournee.livreur}</h2>
      {/* v0.9.4 (audit C §1.2, D42) : un livreur ne voit que SES
          signalements — les anciennes entrées sans livreur restent visibles. */}
      {magasin.etat.signalements.filter((s) => !s.livreur || s.livreur === tournee.livreur).length === 0 ? (
        <p className="etiquette">Aucun problème signalé.</p>
      ) : (
        magasin.etat.signalements
          .filter((s) => !s.livreur || s.livreur === tournee.livreur)
          .map((s) => (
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
