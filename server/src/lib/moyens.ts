// ---------------------------------------------------------------------------
// Moyens de paiement enregistrés — Koroboro Boutiki (v0.9.0)
// ---------------------------------------------------------------------------
// SÉCURITÉ — RÈGLE ABSOLUE : seul l'affichage masqué est accepté et
// stocké. Une charge contenant un numéro complet, un PIN ou un CVV est
// REFUSÉE (422) : la validation est ici, dans la route, et dans le
// schéma (aucune colonne pour ces données — voir prisma/schema.prisma).
// ---------------------------------------------------------------------------

/** Champs interdits dans une charge d'enregistrement : un numéro complet,
 *  un PIN ou un CVV ne doit jamais arriver jusqu'ici. */
const CHAMPS_INTERDITS = [
  'numero',
  'numeroComplet',
  'numeroCarte',
  'numeroTelephone',
  'pin',
  'codePin',
  'codePIN',
  'cvv',
  'cvc',
  'codeSecurite',
];

/** Masque un numéro de téléphone malien : « +223 ••• •• 01 ». */
export function masquerTelephoneServeur(numero: string): string {
  const chiffres = (numero || '').replace(/\D/g, '');
  const local = chiffres.startsWith('223') ? chiffres.slice(3) : chiffres;
  return `+223 ••• •• ${local.slice(-2)}`;
}

/** Masque un numéro de carte : « •••• 1234 ». */
export function masquerCarteServeur(numero: string): string {
  const chiffres = (numero || '').replace(/\D/g, '');
  return `•••• ${chiffres.slice(-4)}`;
}

export interface MoyenValide {
  type: 'ORANGE_MONEY' | 'MOOV_MONEY' | 'WAVE' | 'CARTE_BANCAIRE';
  labelMasque: string;
  derniersChiffres: string;
  reseau?: string;
  titulaire?: string;
}

/** Valide une charge d'enregistrement : renvoie le moyen normalisé, ou
 *  lève une erreur métier (statut HTTP porté par l'erreur). */
export function validerChargeMoyen(
  charge: Record<string, unknown>,
): { moyen: MoyenValide; erreur?: string; statutHttp?: number } {
  for (const champ of CHAMPS_INTERDITS) {
    if (charge[champ] !== undefined && charge[champ] !== null && charge[champ] !== '') {
      return {
        moyen: null as unknown as MoyenValide,
        erreur: 'Donnée bancaire brute refusée : aucun numéro complet, PIN ou CVV ne doit être envoyé au serveur.',
        statutHttp: 422,
      };
    }
  }
  const type = typeof charge.type === 'string' ? charge.type : '';
  if (!['ORANGE_MONEY', 'MOOV_MONEY', 'WAVE', 'CARTE_BANCAIRE'].includes(type)) {
    return {
      moyen: null as unknown as MoyenValide,
      erreur: 'Type de moyen invalide (ORANGE_MONEY, MOOV_MONEY, WAVE, CARTE_BANCAIRE).',
      statutHttp: 400,
    };
  }
  const labelMasque = typeof charge.labelMasque === 'string' ? charge.labelMasque.trim() : '';
  if (!labelMasque || !labelMasque.includes('•')) {
    return {
      moyen: null as unknown as MoyenValide,
      erreur: 'Le moyen de paiement doit être enregistré sous forme masquée uniquement.',
      statutHttp: 400,
    };
  }
  const derniersChiffres = typeof charge.derniersChiffres === 'string' ? charge.derniersChiffres : '';
  const attendus = type === 'CARTE_BANCAIRE' ? 4 : 2;
  if (!new RegExp(`^\\d{${attendus}}$`).test(derniersChiffres)) {
    return {
      moyen: null as unknown as MoyenValide,
      erreur: 'Les derniers chiffres du moyen de paiement sont invalides.',
      statutHttp: 400,
    };
  }
  const reseau = typeof charge.reseau === 'string' && charge.reseau.trim() !== '' ? charge.reseau.trim() : undefined;
  const titulaire =
    typeof charge.titulaire === 'string' && charge.titulaire.trim() !== '' ? charge.titulaire.trim() : undefined;
  return {
    moyen: { type: type as MoyenValide['type'], labelMasque, derniersChiffres, reseau, titulaire },
  };
}
