// ---------------------------------------------------------------------------
// WhatsApp — Koroboro Boutiki (phase 2)
// ---------------------------------------------------------------------------
// Module PARTAGÉ par tous les écrans : liens wa.me et intents natifs
// (le téléphone ouvre WhatsApp avec le message pré-rempli, l'envoi se
// fait depuis le compte du boutiquier / livreur / animateur).
// AUCUN envoi automatique par API ici : l'API WhatsApp Business demande
// des clés Meta et un numéro vérifié — voir docs/WHATSAPP.md pour ce
// qu'il manquerait. Aucun numéro réel n'est inventé : le numéro par
// défaut est un NUMÉRO EXEMPLE étiqueté, à remplacer par le vrai numéro
// (grossiste, client) au moment de l'utilisation.
// ---------------------------------------------------------------------------

import type { Commande } from '../data/seed';
import { fcfa } from './format';

/** Numéro EXEMPLE (fictif, étiqueté) — jamais un vrai numéro inventé. */
export const NUMERO_EXEMPLE = '22300000000';
export const LIBELLE_NUMERO_EXEMPLE = '00 00 00 00 (exemple)';

/** Nettoie un numéro pour wa.me : chiffres seulement, sans « + ». */
export function normaliserNumero(numero: string): string {
  const chiffres = numero.replace(/\D/g, '');
  return chiffres || NUMERO_EXEMPLE;
}

/** Lien wa.me avec message pré-rempli (ouvre WhatsApp, web ou application). */
export function lienWhatsApp(numero: string, message: string): string {
  return `https://wa.me/${normaliserNumero(numero)}?text=${encodeURIComponent(message)}`;
}

/** Ouvre WhatsApp avec le message pré-rempli (intent natif sur mobile). */
export function ouvrirWhatsApp(numero: string, message: string): void {
  window.open(lienWhatsApp(numero, message), '_blank', 'noopener');
}

/** Vrai si le numéro est l'exemple (à remplacer par un vrai numéro). */
export function estNumeroExemple(numero: string): boolean {
  return normaliserNumero(numero) === NUMERO_EXEMPLE;
}

// --- Messages pré-remplis (français simple) ---------------------------------

export function messagePartageCommande(commande: Commande): string {
  const lignes = commande.lignes.map((l) => `• ${l.quantite} × ${l.nom} (${fcfa(l.prix)} l'unité)`).join('\n');
  return (
    `Bonjour, voici ma commande Koroboro Boutiki ${commande.id} :\n${lignes}\n` +
    `Total : ${fcfa(commande.total)}. Livraison ${commande.quartier}. Merci !`
  );
}

/** Partage une commande sur WhatsApp (grossiste, livreur, admin). */
export function partagerCommande(commande: Commande, numeroDestinataire?: string): void {
  ouvrirWhatsApp(numeroDestinataire ?? NUMERO_EXEMPLE, messagePartageCommande(commande));
}

export function messageBonGrossiste(commandes: Commande[], quartier: string): string {
  const lignes = commandes
    .map((c) => `• ${c.id} — ${c.boutiqueNom} : ${fcfa(c.total)}`)
    .join('\n');
  const total = commandes.reduce((s, c) => s + c.total, 0);
  return (
    `Bonjour, bon de commande groupée Koroboro Boutiki — ${quartier} :\n${lignes}\n` +
    `Total groupé : ${fcfa(total)}. Merci de préparer la livraison de samedi.`
  );
}

/** Envoie le bon groupé au grossiste (numéro EXEMPLE par défaut). */
export function envoyerBonGrossiste(commandes: Commande[], quartier: string, numeroGrossiste?: string): void {
  ouvrirWhatsApp(numeroGrossiste ?? NUMERO_EXEMPLE, messageBonGrossiste(commandes, quartier));
}

export function messageRelanceCredit(client: string, montant: number, boutiqueNom: string): string {
  return (
    `Bonjour ${client}, c'est ${boutiqueNom} (Koroboro Boutiki). ` +
    `Petit rappel amical : il reste ${fcfa(montant)} sur votre cahier. ` +
    `Vous pouvez passer quand vous voulez pour régler. Merci beaucoup !`
  );
}

/** Relance de crédit par WhatsApp (numéro du client, ou EXEMPLE). */
export function relancerCredit(
  client: string,
  montant: number,
  telephoneClient: string | undefined,
  boutiqueNom: string,
): void {
  ouvrirWhatsApp(telephoneClient ?? NUMERO_EXEMPLE, messageRelanceCredit(client, montant, boutiqueNom));
}

export function messageSignalementLivreur(commandeId: string, type: string, message: string): string {
  return `Signalement livraison ${commandeId} — ${type} : ${message}`;
}
