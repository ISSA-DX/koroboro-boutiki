/** Formatage des montants en francs CFA (français, sans décimales). */
export function fcfa(montant: number): string {
  return new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: 'XOF',
    maximumFractionDigits: 0,
  }).format(montant);
}

/** Date courte en français : « 05 déc., 09:15 ». */
export function formaterDate(d: Date): string {
  return d.toLocaleString('fr-FR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}
