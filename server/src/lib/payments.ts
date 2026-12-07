// ---------------------------------------------------------------------------
// Paiements — Koroboro Boutiki (phase 2)
// ---------------------------------------------------------------------------
// Architecture : UNE interface, UN adaptateur par opérateur.
//   initier(commande)   -> crée la tentative de paiement
//   verifierStatut(ref) -> interroge le statut (simulation en phase 2)
//   gererWebhook(req)   -> traite le retour opérateur (à brancher, § ci-dessous)
//
// ÉTAT ACTUEL — SIMULATION CLAIREMENT ÉTIQUETÉE :
// Aucun identifiant marchand, aucune URL d'API réelle, aucune clé n'est
// inventée ni codée ici. Tant que l'intégration réelle n'est pas branchée
// (voir docs/PAIEMENTS.md : ce qu'il faut obtenir et où le brancher), les
// paiements mobile money sont des SIMULATIONS : le statut renvoyé est
// SIMULATION_PAYE, le champ `simulation` vaut true, et l'écran mobile
// affiche « SIMULATION — pas un vrai paiement ». Aucun argent ne bouge.
//
// Règle de cohérence (appliquée ici ET dans lib/commandes.ts) : une
// commande dont le paiement est PAYE ou SIMULATION_PAYE ne doit jamais
// apparaître « À encaisser » chez le livreur — le montant à encaisser
// est 0. Seules les espèces (et les mobile money non payés) restent à
// encaisser à la livraison.
// ---------------------------------------------------------------------------

export type MoyenPaiement = 'ESPECES' | 'ORANGE_MONEY' | 'MOOV_MONEY' | 'WAVE' | 'CARTE_BANCAIRE';

export type StatutPaiement = 'EN_ATTENTE' | 'SIMULATION_PAYE' | 'PAYE' | 'ECHEC';

export interface TentativePaiement {
  reference: string;
  commandeId: string;
  montant: number;
  moyen: MoyenPaiement;
  statut: StatutPaiement;
  /** Vrai tant que le paiement n'est pas un vrai débit opérateur. */
  simulation: boolean;
  message: string;
}

export interface FournisseurPaiement {
  readonly moyen: MoyenPaiement;
  readonly nom: string;
  /** Vrai tant que l'adaptateur n'appelle pas la vraie API opérateur. */
  readonly simulation: boolean;
  initier(commandeId: string, montant: number): Promise<TentativePaiement>;
  verifierStatut(reference: string): Promise<TentativePaiement | null>;
  /** Retour opérateur (webhook / callback). Non branché en simulation. */
  gererWebhook(corps: unknown): Promise<{ ok: boolean; message: string }>;
}

function referenceSimulee(prefixe: string, commandeId: string): string {
  return `${prefixe}-SIM-${commandeId}-${Date.now().toString(36).toUpperCase()}`;
}

/** Adaptateur de simulation partagé par les trois opérateurs mobile money.
 *  Comportement : la tentative est marquée SIMULATION_PAYE immédiatement,
 *  comme si le boutiquier avait confirmé le paiement sur son téléphone.
 *  En production, cet adaptateur est remplacé par l'appel API réel
 *  (voir docs/PAIEMENTS.md) — l'interface ne change pas. */
class AdaptateurSimulation implements FournisseurPaiement {
  readonly simulation = true;
  constructor(
    public readonly moyen: MoyenPaiement,
    public readonly nom: string,
    private readonly prefixe: string,
  ) {}

  async initier(commandeId: string, montant: number): Promise<TentativePaiement> {
    return {
      reference: referenceSimulee(this.prefixe, commandeId),
      commandeId,
      montant,
      moyen: this.moyen,
      statut: 'SIMULATION_PAYE',
      simulation: true,
      message: `SIMULATION — pas un vrai paiement. ${this.nom} simulé : ${montant} FCFA, commande ${commandeId}. Aucun argent n'a bougé.`,
    };
  }

  async verifierStatut(_reference: string): Promise<TentativePaiement | null> {
    // En simulation, le statut est celui stocké en base (voir index.ts) ;
    // il n'y a pas d'API opérateur à interroger.
    return null;
  }

  async gererWebhook(_corps: unknown): Promise<{ ok: boolean; message: string }> {
    return {
      ok: false,
      message: 'Webhook non configuré : aucune intégration opérateur réelle branchée (voir docs/PAIEMENTS.md).',
    };
  }
}

/** Espèces à la livraison : pas de paiement en ligne, le montant reste
 *  à encaisser par le livreur. Jamais une simulation : c'est le réel. */
class AdaptateurEspeces implements FournisseurPaiement {
  readonly moyen: MoyenPaiement = 'ESPECES';
  readonly nom = 'Espèces à la livraison';
  readonly simulation = false;

  async initier(commandeId: string, montant: number): Promise<TentativePaiement> {
    return {
      reference: `ESPECES-${commandeId}`,
      commandeId,
      montant,
      moyen: 'ESPECES',
      statut: 'EN_ATTENTE',
      simulation: false,
      message: `Espèces à la livraison : ${montant} FCFA à encaisser par le livreur.`,
    };
  }

  async verifierStatut(_reference: string): Promise<TentativePaiement | null> {
    return null;
  }

  async gererWebhook(_corps: unknown): Promise<{ ok: boolean; message: string }> {
    return { ok: false, message: 'Les espèces n’ont pas de webhook.' };
  }
}

/** Orange Money — opérateur par défaut (Q1, décision D8/Q1). */
export const adaptateurOrangeMoney = new AdaptateurSimulation('ORANGE_MONEY', 'Orange Money', 'OM');
export const adaptateurMoovMoney = new AdaptateurSimulation('MOOV_MONEY', 'Moov Money', 'MOOV');
export const adaptateurWave = new AdaptateurSimulation('WAVE', 'Wave', 'WAVE');
/** Carte bancaire (v0.9.0) : simulation comme les mobile money — la
 *  tokenisation réelle (CinetPay en premier, voir
 *  PAIEMENTS-ARCHITECTURE.md §6) remplacera cet adaptateur. */
export const adaptateurCarte = new AdaptateurSimulation('CARTE_BANCAIRE', 'Carte bancaire', 'CARTE');
export const adaptateurEspeces = new AdaptateurEspeces();

export const ADAPTATEURS: Record<MoyenPaiement, FournisseurPaiement> = {
  ORANGE_MONEY: adaptateurOrangeMoney,
  MOOV_MONEY: adaptateurMoovMoney,
  WAVE: adaptateurWave,
  CARTE_BANCAIRE: adaptateurCarte,
  ESPECES: adaptateurEspeces,
};

/** Ordre d'affichage à l'écran : Orange Money d'abord (défaut Q1). */
export const ORDRE_MOYENS: MoyenPaiement[] = ['ORANGE_MONEY', 'MOOV_MONEY', 'WAVE', 'CARTE_BANCAIRE', 'ESPECES'];

export function adaptateurPour(moyen: MoyenPaiement): FournisseurPaiement {
  return ADAPTATEURS[moyen];
}

/** Une commande est « déjà payée » (vraiment ou en simulation) : elle ne
 *  doit plus apparaître « À encaisser » chez le livreur. */
export function estPaye(statut: StatutPaiement): boolean {
  return statut === 'PAYE' || statut === 'SIMULATION_PAYE';
}

/** Libellé affiché partout (écran, données, livreur) pour un statut. */
export function libelleStatutPaiement(statut: StatutPaiement, simulation: boolean): string {
  switch (statut) {
    case 'PAYE':
      return 'Payé';
    case 'SIMULATION_PAYE':
      return 'Payé (SIMULATION — pas un vrai paiement)';
    case 'ECHEC':
      return 'Paiement échoué';
    default:
      return simulation ? 'En attente (simulation)' : 'À encaisser à la livraison';
  }
}
