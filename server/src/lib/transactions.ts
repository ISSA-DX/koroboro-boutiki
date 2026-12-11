// ---------------------------------------------------------------------------
// Registre des transactions — Koroboro Boutiki (v0.9.0)
// ---------------------------------------------------------------------------
// Chaque opération d'argent y laisse une trace : référence unique,
// montant, statut, journal d'audit horodaté. Création idempotente
// (upsert par référence) : un renvoi de synchronisation ne crée jamais
// de doublon. Jamais de nom de client (APDP).
// ---------------------------------------------------------------------------

import type { PrismaClient } from '@prisma/client';

export type TypeTransactionServeur =
  | 'paiement_commande'
  | 'encaissement_livraison'
  | 'remise_especes'
  | 'remboursement_credit'
  | 'remboursement_commande';

export interface NouvelleTransaction {
  reference: string;
  type: TypeTransactionServeur;
  commandeId?: string | null;
  boutiqueId?: string | null;
  moyen: string;
  montant: number;
  statut: string;
  simulation: boolean;
  /** Premier événement du journal d'audit. */
  evenement: string;
}

/** Enregistre (ou met à jour, sans doublon) une ligne du registre. */
export async function enregistrerTransaction(prisma: PrismaClient, tx: NouvelleTransaction) {
  const evenement = { date: new Date().toISOString(), evenement: tx.evenement };
  // Journal d'audit : la mise à jour AJOUTE l'événement (sans le répéter
  // si un renvoi idempotent le porte déjà), au lieu d'écraser l'historique.
  const existante = await prisma.transaction.findUnique({ where: { reference: tx.reference } });
  let journal: { date: string; evenement: string }[] = [];
  if (existante) {
    try {
      journal = JSON.parse(existante.journal) as { date: string; evenement: string }[];
    } catch {
      journal = [];
    }
    if (!journal.some((e) => e.evenement === tx.evenement)) journal.push(evenement);
  } else {
    journal = [evenement];
  }
  const journalTexte = JSON.stringify(journal);
  return prisma.transaction.upsert({
    where: { reference: tx.reference },
    create: {
      reference: tx.reference,
      type: tx.type,
      commandeId: tx.commandeId ?? null,
      boutiqueId: tx.boutiqueId ?? null,
      moyen: tx.moyen as 'ESPECES' | 'ORANGE_MONEY' | 'MOOV_MONEY' | 'WAVE' | 'CARTE_BANCAIRE',
      montant: tx.montant,
      statut: tx.statut,
      simulation: tx.simulation,
      journal: journalTexte,
    },
    // Renvoi idempotent : statut, montant et journal mis à jour, sans
    // doublon de ligne ni d'événement.
    update: {
      statut: tx.statut,
      montant: tx.montant,
      simulation: tx.simulation,
      moyen: tx.moyen as 'ESPECES' | 'ORANGE_MONEY' | 'MOOV_MONEY' | 'WAVE' | 'CARTE_BANCAIRE',
      journal: journalTexte,
    },
  });
}

/** Sérialisation d'une transaction (+ nom de la boutique, journal parsé). */
export function serialiserTransaction(
  t: {
    reference: string;
    type: string;
    commandeId: string | null;
    boutiqueId: string | null;
    boutique?: { nom: string } | null;
    moyen: string;
    montant: number;
    statut: string;
    simulation: boolean;
    journal: string;
    creeLe: Date;
  },
) {
  let journal: { date: string; evenement: string }[] = [];
  try {
    journal = JSON.parse(t.journal) as { date: string; evenement: string }[];
  } catch {
    journal = [];
  }
  return {
    reference: t.reference,
    type: t.type,
    commandeId: t.commandeId,
    boutiqueId: t.boutiqueId,
    boutiqueNom: t.boutique?.nom ?? null,
    moyen: t.moyen,
    montant: t.montant,
    statut: t.statut,
    simulation: t.simulation,
    journal,
    creeLe: t.creeLe,
  };
}
