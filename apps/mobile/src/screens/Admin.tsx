// ---------------------------------------------------------------------------
// Écrans métier ADMIN — Koroboro Boutiki (phase 2)
// ---------------------------------------------------------------------------
// A01 tableau de bord, A02/A03 commandes + validation en masse, A04/A05
// liste de prix hebdomadaire (brouillon / publication / journal / aperçu),
// A06/A07 tournées + bon de préparation, A09 fiche boutique, A11 finances
// et rapprochement, A12 fournisseurs & litiges, A13 notifications, et le
// menu admin qui relie les sections hors barre de navigation.
// Logique reprise du prototype corrigé d'Issa (243/243 tests). Toutes les
// données sont EXEMPLE et étiquetées. L'admin travaille en ligne uniquement :
// sans internet, les actions admin sont bloquées (pas de file hors ligne
// côté admin) — les brouillons restent modifiables localement.
// EXCEPTION v0.9.0 (circuit livreur, D39) : les actions du circuit
// (validation, préparation, assignation, replanification, messages) suivent
// la file offline du magasin — faites hors ligne, elles partent dès le
// retour du réseau, sans doublon.
// Règle de confidentialité (prototype, D8) : l'admin ne voit JAMAIS le prix
// de vente au détail du boutiquier, ni sa marge de revente, ni son cahier
// de crédit. Cette règle est affichée à l'écran.
// ---------------------------------------------------------------------------

import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import {
  LISTE_PRIX,
  MOYEN_DEFAUT_ESPECES,
  PRODUITS,
  REGLES,
  TOURNEE,
  jourISO,
  libellePromotion,
  libelleStatutDemande,
  normaliserRecherche,
  libelleStatutDemandeInscription,
  libelleStatutTransaction,
  libelleTypeMoyenDefaut,
  libelleTypeTransaction,
  moyenDefautDepuisSaisie,
  pastilleStock,
  prixAvecPromotion,
  promotionApplicable,
  validerPromotion,
} from '../data/seed';
import type { Boutique, DemandeInscription, MoyenDefaut, Produit, Promotion, SaisieBoutiquier, StatutCommande, TransactionRegistre, TypeMoyenDefaut, TypePromotion, Visite } from '../data/seed';
import { fcfa } from '../lib/format';
import { appelApi } from '../lib/api';
import type { useMagasin } from '../lib/store';
import { formaterDate } from '../lib/store';
import { fusionnerCommandes, useAdmin } from '../lib/adminStore';
import { Icone, PointStatut, type NomIcone } from '../components/icones';
import type { ArretTournee, TourneeCreee } from '../lib/adminStore';
import type { Allocation } from '../data/admin';
import {
  ALLOCATION_STATUT_LABEL,
  DIAGNOSTICS_GRAINE,
  FOURNISSEURS_EXEMPLE,
  GROSSISTES_EXEMPLE,
  JOURS_LIVRAISON_EXEMPLE,
  LIVREURS_EXEMPLE,
  LIVREURS_INFO,
  LITIGE_STATUT_LABEL,
  LITIGE_TYPE_LABEL,
  PRELEVEMENT_ETAT_TAUX,
  SEUILS_J90,
  STOCKS_DECLARES,
  achatCommande,
  alertesRuptureDistinctes,
  alertesRuptureParQuartier,
  encaisseCommande,
  inventaireBoutique,
  joursRestants,
  margeCommande,
  pastilleStockBoutique,
  performanceBoutique,
  quantiteRecommandee,
  statutCommandeClasse,
  statutCommandeLabel,
  stockDeclare,
  tauxRupture,
} from '../data/admin';
import type { Litige, StatutLitige } from '../data/admin';
import { BandeauExemple, BarreSynchro } from '../components/ui';
import { FilMessages } from '../components/FilMessages';
import { chargeParLivreur, livreursEligibles, messagesPourCommande, resumePilotage } from '../lib/circuit';
import { GraphiquesAdmin } from '../components/GraphiquesAdmin';
import { CartesPilotageAdmin, VueReseauAdmin } from '../components/VueReseauAdmin';
import { resumeCredit } from '../lib/tableau-bord-admin';
import { datesRemiseParDefaut } from '../lib/promotions';
import { estVisible } from '../lib/catalogue';
import { AjoutProduitAdmin, ModifierProduitAdmin, PorteeProduit, ProduitsRetiresAdmin, RetraitProduitAdmin } from './AdminCatalogue';

type Magasin = ReturnType<typeof useMagasin>;
type Admin = ReturnType<typeof useAdmin>;

const MOTIFS_REFUS = [
  'Rupture chez le grossiste',
  'Montant sous le minimum (20 000 FCFA)',
  'Doublon',
  'Autre',
];

function Synchro({ magasin }: { magasin: Magasin }) {
  return (
    <div>
      <BarreSynchro
        enLigne={magasin.enLigne}
        derniereSynchro={magasin.etat.derniereSynchro}
        enAttente={magasin.enAttente}
        onSynchroniser={magasin.synchroniserMaintenant}
      />
      {!magasin.enLigne && (
        <div className="bandeau-exemple">
          Vous êtes hors ligne — les actions admin demandent internet (pas de
          file hors ligne côté admin). Les brouillons restent modifiables.
        </div>
      )}
    </div>
  );
}

/** Rappel affiché sur les écrans admin (règle du prototype corrigé, D8). */
function RegleConfidentialite() {
  return (
    <div className="bandeau-info" style={{ border: '1px solid #14532d' }}>
      <strong>Règle de confidentialité (loi APDP).</strong> L’admin voit les
      dossiers, les commandes et les quantités de stock. Il ne voit JAMAIS le
      prix de vente au détail du boutiquier, ni sa marge de revente, ni son
      cahier de crédit. Les stocks sont affichés en quantités seulement.
    </div>
  );
}

/** 0.9.7 (correctif cosmétique, trouvaille n° 1) : les montants FCFA sont
    formatés avec des espaces insécables (« 154 500 F CFA ») — sans point
    de coupure, la valeur débordait de la carte à 360 px. Le <wbr> avant
    « CFA » autorise la coupure là (« 154 500 F » / « CFA ») ; le texte,
    la valeur et l'aria-label restent strictement identiques. */
function couperValeurKpi(valeur: string): ReactNode {
  const idx = valeur.indexOf('CFA');
  if (idx <= 0) return valeur;
  return (
    <>
      {valeur.slice(0, idx)}
      <wbr />
      {valeur.slice(idx)}
    </>
  );
}

function Kpi(props: {
  label: string;
  valeur: string;
  sous: string;
  alerte?: boolean;
  /** Icône affichée dans la pastille (nom du système d'icônes SVG 0.9.4, ex. « maison », « alerte »). */
  icone?: NomIcone;
  /** Couleur d'accent de la carte : vert (défaut), or, rouge, bleu. */
  ton?: 'vert' | 'or' | 'rouge' | 'bleu';
  /** 0.9.7 §5.1 : destination de navigation — la carte devient un bouton. */
  destination?: string;
  onNaviguer?: (onglet: string) => void;
}) {
  const contenu = (
    <>
      {props.icone && (
        <span className="admin-kpi-icone" aria-hidden="true">
          <Icone nom={props.icone} taille={24} />
        </span>
      )}
      <div className="admin-kpi-label">{props.label}</div>
      <div className={`admin-kpi-valeur${props.alerte ? ' admin-kpi-alerte' : ''}`}>
        {couperValeurKpi(props.valeur)}
      </div>
      <div className="admin-kpi-sous">{props.sous}</div>
    </>
  );
  if (props.destination && props.onNaviguer) {
    return (
      <button
        type="button"
        className={`carte admin-kpi kpi-bouton${props.ton ? ` ton-${props.ton}` : ''}`}
        style={{ marginBottom: 0 }}
        onClick={() => props.onNaviguer!(props.destination!)}
        aria-label={`${props.label}, ${props.valeur} — ${props.sous}`}
      >
        {contenu}
      </button>
    );
  }
  return (
    <div className={`carte admin-kpi${props.ton ? ` ton-${props.ton}` : ''}`} style={{ marginBottom: 0 }}>
      {contenu}
    </div>
  );
}

function CritereJ90(props: { label: string; valeur: string; atteint: boolean }) {
  return (
    <div className="ligne" style={{ padding: '10px 0', borderBottom: '1px solid #d9d9d9' }}>
      <span>{props.label}</span>
      <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <strong>{props.valeur}</strong>
        <span className={`pastille ${props.atteint ? 'pastille-ok' : 'pastille-ambre'}`}>
          {props.atteint ? 'Atteint' : 'À surveiller'}
        </span>
      </span>
    </div>
  );
}

/** Copie un texte (WhatsApp) : presse-papiers si possible, sinon sélection manuelle. */
async function copierTexte(texte: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(texte);
    return true;
  } catch {
    return false;
  }
}

/** Statut effectif d'une boutique (approbation admin comprise). */
function statutBoutique(b: Boutique, admin: Admin): 'active' | 'en_attente' {
  if (b.statut === 'active') return 'active';
  return admin.etat.boutiquesApprouvees.includes(b.id) ? 'active' : 'en_attente';
}

/** Produits d'une boutique en rupture ou à surveiller (quantités seulement).
 *  Sans stock déclaré, rien n'est listé (aucune alerte inventée). */
function manquesStockBoutique(boutiqueId: string): { nom: string; detail: string }[] {
  const out: { nom: string; detail: string }[] = [];
  PRODUITS.forEach((p) => {
    const stock = stockDeclare(boutiqueId, p);
    if (stock === null) return;
    if (stock <= 0 || !p.enStock) {
      out.push({ nom: p.nom, detail: 'En rupture (stock 0)' });
    } else {
      const jours = joursRestants(p, stock);
      if (jours <= REGLES.seuilAmbreJours) {
        out.push({ nom: p.nom, detail: `Bientôt en rupture · ${Math.floor(jours)} jour(s) de stock` });
      }
    }
  });
  return out;
}

/* --- Notifications admin (A13) : construites depuis l'état du réseau ----- */
export interface NotificationAdmin {
  id: string;
  type: 'commande' | 'stock' | 'ecart' | 'litige' | 'diagnostic' | 'boutique';
  titre: string;
  detail: string;
  date: string;
}

export const NOTIF_TYPE_LABEL: Record<NotificationAdmin['type'], string> = {
  commande: 'Commande',
  stock: 'Stock',
  ecart: 'Écart',
  litige: 'Litige',
  diagnostic: 'Diagnostic',
  boutique: 'Boutique',
};

export function construireNotifications(magasin: Magasin, admin: Admin): NotificationAdmin[] {
  const notifs: NotificationAdmin[] = [];
  const commandes = fusionnerCommandes(magasin.etat.commandes, admin.etat);
  commandes
    .filter((c) => c.statut === 'en_attente')
    .forEach((c) => {
      notifs.push({
        id: `notif-cmd-${c.id}`,
        type: 'commande',
        titre: `Nouvelle commande à valider — ${c.id}`,
        detail: `${c.boutiqueNom} · ${c.quartier} · ${fcfa(c.total)} · ${c.lignes.map((l) => `${l.quantite} × ${l.nom}`).join(', ')}`,
        date: c.creeLe,
      });
    });
  PRODUITS.forEach((p) => {
    const enRupture = !p.enStock || admin.etat.rupture[p.id];
    const pastille = pastilleStock(p);
    if (enRupture) {
      notifs.push({
        id: `notif-rupt-${p.id}`,
        type: 'stock',
        titre: `Rupture : ${p.nom}`,
        detail: 'Référence en rupture — à commander chez le grossiste.',
        date: 'Aujourd’hui',
      });
    } else if (pastille.niveau !== 'ok') {
      notifs.push({
        id: `notif-stock-${p.id}`,
        type: 'stock',
        titre: `Bientôt en rupture : ${p.nom}`,
        detail: pastille.label,
        date: 'Aujourd’hui',
      });
    }
  });
  commandes
    .filter((c) => c.statut === 'livree' && c.paiement === 'especes' && c.total - encaisseCommande(c) !== 0)
    .forEach((c) => {
      notifs.push({
        id: `notif-ecart-${c.id}`,
        type: 'ecart',
        titre: `Écart d’encaissement — ${fcfa(c.total - encaisseCommande(c))} sur ${c.id}`,
        detail: `Attendu ${fcfa(c.total)} · Encaissé ${fcfa(encaisseCommande(c))}${c.motifEcart ? ` · Motif : ${c.motifEcart}` : ''} — vérifier avec le livreur.`,
        date: c.creeLe,
      });
    });
  admin.etat.litiges
    .filter((l) => l.statut !== 'cloture')
    .forEach((l) => {
      notifs.push({
        id: `notif-lit-${l.id}`,
        type: 'litige',
        titre: `${LITIGE_TYPE_LABEL[l.type]} — ${l.produit} (${l.commandeId})`,
        detail: `${l.boutiqueNom} · ${l.quartier} · Attendu ${l.attendu} · Reçu ${l.recu} · Endommagé ${l.abime} · Manquant ${l.manquant} · Statut : ${LITIGE_STATUT_LABEL[l.statut]}`,
        date: l.date,
      });
    });
  DIAGNOSTICS_GRAINE.forEach((d) => {
    notifs.push({
      id: `notif-diag-${d.id}`,
      type: 'diagnostic',
      titre: `Diagnostic remonté — ${d.boutiqueNom}`,
      detail: `${d.quartier} · Manques : ${d.manques.join(' ; ')} (${d.date}, ${d.animateur})`,
      date: d.date,
    });
  });
  magasin.boutiques
    .filter((b) => statutBoutique(b, admin) === 'en_attente')
    .forEach((b) => {
      notifs.push({
        id: `notif-bout-${b.id}`,
        type: 'boutique',
        titre: `Dossier en attente — ${b.nom}`,
        detail: `${b.quartier} · ${b.gerant} · RCCM ${b.rccm} — à approuver et intégrer.`,
        date: 'En attente',
      });
    });
  // v0.9.3 (D46) : demandes d'inscription en attente — l'admin les voit
  // aussi dans ses notifications, en plus de la section « Comptes en attente ».
  magasin.etat.demandesInscription
    .filter((d) => d.statut === 'en_attente')
    .forEach((d) => {
      notifs.push({
        id: `notif-insc-${d.id}`,
        type: 'boutique',
        titre: `Inscription en attente — ${d.nom}`,
        detail: `${d.role === 'boutiquier' ? 'Boutiquier' : d.role === 'livreur' ? 'Livreur' : 'Animateur'} · +223 ${d.telephoneLocal} · ${d.quartier} — à approuver ou refuser.`,
        date: d.creeLe,
      });
    });
  return notifs;
}

/* --- Tableau de bord admin (A01) ------------------------------------------ */
// Carte par boutique (v0.3.0) : stock par produit avec pastille (mot +
// couleur), commandes en cours / livrées, ventes détail 14 j (EXEMPLE),
// crédit clients TOTAL DÛ SEULEMENT (jamais de noms ni de montants par
// client — règle D8), allocations. Sans stock déclaré : aucune alerte
// inventée. Les chiffres viennent de performanceBoutique(), le même
// calcul que l'écran « Mes performances » du boutiquier.

function stockPourAdmin(boutiqueId: string, produit: Produit, magasin: Magasin): number | null {
  if (boutiqueId === 'B104') return magasin.stockDe(produit.id);
  const declare = stockDeclare(boutiqueId, produit);
  // 0.5.0 : un produit ajouté par l'admin et visible par la boutique n'a
  // jamais été livré — son stock est 0, pas « sans données » (statut
  // « Nouveau » unifié, comme dans pastilleStockBoutique).
  if (declare === null && produit.ajouteParAdmin && estVisible(produit, boutiqueId)) return 0;
  return declare;
}

function CarteBoutiqueAdmin({
  boutique,
  magasin,
  admin,
  commandes,
  ouvrirAllocationInitial,
}: {
  boutique: Boutique;
  magasin: Magasin;
  admin: Admin;
  commandes: ReturnType<typeof fusionnerCommandes>;
  /** Ouvrir le formulaire d'allocation dès le montage (0.5.0). */
  ouvrirAllocationInitial?: boolean;
}) {
  const [formulaireOuvert, setFormulaireOuvert] = useState(false);
  // 0.5.0 : ouvrir le formulaire d'allocation dès le montage, pré-rempli
  // avec les quantités recommandées (dont le stock de départ du produit
  // qui vient d'être ajouté).
  useEffect(() => {
    if (ouvrirAllocationInitial) ouvrirFormulaire();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [quantites, setQuantites] = useState<Record<string, string>>({});
  const [livreur, setLivreur] = useState(LIVREURS_EXEMPLE[0]);
  const [jour, setJour] = useState(JOURS_LIVRAISON_EXEMPLE[0]);
  const [grossiste, setGrossiste] = useState(GROSSISTES_EXEMPLE[0]);
  const [message, setMessage] = useState<string | null>(null);

  const perf = performanceBoutique(boutique.id, {
    commandes,
    stocksB104: magasin.etat.stocks,
    creditsB104: magasin.etat.credits,
  });
  const statut = statutBoutique(boutique, admin);
  const allocations = admin.etat.allocations.filter((a) => a.boutiqueId === boutique.id);
  const recommandations = PRODUITS.map((p) => {
    const stock = stockPourAdmin(boutique.id, p, magasin);
    if (stock === null) return null;
    const reco = quantiteRecommandee(boutique.id, p, stock);
    return reco > 0 ? { produit: p, quantite: reco } : null;
  }).filter((r): r is { produit: Produit; quantite: number } => r !== null);

  function ouvrirFormulaire() {
    const init: Record<string, string> = {};
    recommandations.forEach((r) => {
      init[r.produit.id] = String(r.quantite);
    });
    setQuantites(init);
    setFormulaireOuvert(true);
    setMessage(null);
  }

  function enregistrerAllocation() {
    const lignes = recommandations
      .map((r) => ({
        produitId: r.produit.id,
        nom: r.produit.nom,
        quantite: Math.max(0, Math.floor(parseInt(quantites[r.produit.id] ?? '0', 10) || 0)),
      }))
      .filter((l) => l.quantite > 0);
    if (lignes.length === 0) {
      setMessage('Choisissez au moins un produit avec une quantité supérieure à 0.');
      return;
    }
    const allocationId = 'AL-' + Date.now().toString(36);
    const allocation: Allocation = {
      id: allocationId,
      boutiqueId: boutique.id,
      boutiqueNom: boutique.nom,
      quartier: boutique.quartier,
      lignes,
      jour,
      livreur,
      grossiste,
      statut: 'prevue',
      creeLe: formaterDate(new Date()),
      creePar: 'Admin Exemple',
    };
    admin.creerAllocation(allocation);
    magasin.enregistrerAction(
      'allocation',
      `Allocation ${allocationId} pour ${boutique.nom} — ${lignes.map((l) => `${l.quantite} × ${l.nom}`).join(', ')} — ${jour}, ${livreur}`,
      {
        allocationId,
        boutiqueId: boutique.id,
        lignes: lignes.map((l) => ({ produitId: l.produitId, quantite: l.quantite })),
        jour,
        livreur,
        grossiste,
      },
    );
    setFormulaireOuvert(false);
    setMessage(`Allocation ${allocationId} enregistrée — ${lignes.length} produit(s), livraison ${jour} avec ${livreur}. Le livreur la verra dans sa tournée.`);
  }

  return (
    <div className="carte admin-carte-boutique">
      <div className="ligne">
        <strong>{boutique.nom}</strong>
        <span className={`pastille ${statut === 'active' ? 'pastille-ok' : 'pastille-ambre'}`}>
          {statut === 'active' ? 'Active' : 'En attente'}
        </span>
      </div>
      <p className="etiquette">{boutique.quartier} · {boutique.gerant}</p>

      <h3>Stock</h3>
      {STOCKS_DECLARES[boutique.id] && (
        <p className="etiquette">
          Dernière mise à jour : {STOCKS_DECLARES[boutique.id].maj}
          {STOCKS_DECLARES[boutique.id].joursDepuisMaj > 7 ? ' — À vérifier (plus de 7 jours sans mise à jour)' : ''}
        </p>
      )}
      <div>
        {PRODUITS.map((p) => {
          const stock = stockPourAdmin(boutique.id, p, magasin);
          if (stock === null) {
            return (
              <div className="ligne-stock" key={p.id}>
                <img src={p.image} alt="" loading="lazy" />
                <span className="nom">{p.nom}</span>
                <span className="etiquette">Sans stock déclaré — pas d’alerte inventée</span>
              </div>
            );
          }
          const pastille = pastilleStockBoutique(boutique.id, p, stock);
          const classe = pastille.niveau === 'ok' ? 'pastille-ok' : pastille.niveau === 'ambre' ? 'pastille-ambre' : 'pastille-rouge';
          return (
            <div className="ligne-stock" key={p.id}>
              <img src={p.image} alt={p.nom} loading="lazy" />
              <span className="nom">{p.nom} — {stock}</span>
              <span className={`pastille ${classe}`}>{pastille.label}</span>
            </div>
          );
        })}
      </div>
      {(() => {
        const enAlerte = PRODUITS.filter((p) => {
          const stock = stockPourAdmin(boutique.id, p, magasin);
          return stock !== null && pastilleStockBoutique(boutique.id, p, stock).niveau !== 'ok';
        });
        if (enAlerte.length === 0) return null;
        return (
          <div>
            <h3>À surveiller — photos</h3>
            <div className="galerie-alertes">
              {enAlerte.map((p) => {
                const stock = stockPourAdmin(boutique.id, p, magasin)!;
                const pastille = pastilleStockBoutique(boutique.id, p, stock);
                return (
                  <figure key={p.id}>
                    <img src={p.image} alt={p.nom} loading="lazy" />
                    <figcaption>{p.nom}</figcaption>
                    <figcaption style={{ color: pastille.niveau === 'rouge' ? '#b91c1c' : '#92400e' }}>{pastille.label.split('·')[0].trim()}</figcaption>
                  </figure>
                );
              })}
            </div>
          </div>
        );
      })()}

      <h3>Commandes</h3>
      <div className="ligne"><span>En cours</span><strong>{perf.commandesEnCours} — {fcfa(perf.totalEnCoursFcfa)}</strong></div>
      <div className="ligne"><span>Livrées</span><strong>{perf.commandesLivrees} — {fcfa(perf.totalLivreesFcfa)}</strong></div>

      <h3>Ventes détail estimées — 14 jours (EXEMPLE)</h3>
      <div className="ligne"><span>Total estimé</span><strong>{perf.ventes14jUnites} unités — {fcfa(perf.ventes14jValeurFcfa)}</strong></div>

      <h3>Crédit clients — total dû (EXEMPLE)</h3>
      <div className="ligne"><span>Total dû</span><strong>{fcfa(perf.creditTotalDu)}</strong></div>

      <h3>Allocations</h3>
      {allocations.length === 0 ? (
        <p className="etiquette">Aucune allocation pour cette boutique.</p>
      ) : (
        <ul className="liste-simple">
          {allocations.map((a) => (
            <li key={a.id}>
              <div className="ligne">
                <span>{a.id} — {a.lignes.map((l) => `${l.quantite} × ${l.nom}`).join(', ')}</span>
                <span className="pastille pastille-ok">{ALLOCATION_STATUT_LABEL[a.statut]}</span>
              </div>
              <div className="etiquette">{a.jour} · {a.livreur} · {a.grossiste} · Créée le {a.creeLe}</div>
            </li>
          ))}
        </ul>
      )}

      {!formulaireOuvert ? (
        <button type="button" className="btn btn-primaire" onClick={ouvrirFormulaire}>
          Allouer des produits
        </button>
      ) : (
        <div style={{ marginTop: 12 }}>
          <h3 style={{ marginTop: 0 }}>Allouer des produits — {boutique.nom}</h3>
          <p className="etiquette">Quantités recommandées pour couvrir 7 jours (EXEMPLE) — modifiables.</p>
          {recommandations.length === 0 && <p className="etiquette">Stock suffisant — aucune quantité recommandée.</p>}
          {recommandations.map((r) => (
            <label key={r.produit.id}>
              {r.produit.nom} (recommandé : {r.quantite})
              <input
                type="number"
                inputMode="numeric"
                min={0}
                step={1}
                value={quantites[r.produit.id] ?? String(r.quantite)}
                onChange={(e) => setQuantites((q) => ({ ...q, [r.produit.id]: e.target.value }))}
                aria-label={`Quantité de ${r.produit.nom}`}
              />
            </label>
          ))}
          <label>
            Livreur
            <select value={livreur} onChange={(e) => setLivreur(e.target.value)}>
              {LIVREURS_EXEMPLE.map((l) => (
                <option key={l} value={l}>{l}</option>
              ))}
            </select>
          </label>
          <label>
            Jour de livraison
            <select value={jour} onChange={(e) => setJour(e.target.value)}>
              {JOURS_LIVRAISON_EXEMPLE.map((j) => (
                <option key={j} value={j}>{j}</option>
              ))}
            </select>
          </label>
          <label>
            Grossiste
            <select value={grossiste} onChange={(e) => setGrossiste(e.target.value)}>
              {GROSSISTES_EXEMPLE.map((g) => (
                <option key={g} value={g}>{g}</option>
              ))}
            </select>
          </label>
          <button type="button" className="btn btn-primaire" onClick={enregistrerAllocation}>
            Enregistrer l’allocation
          </button>
          <div className="espacement-haut">
            <button type="button" className="btn btn-secondaire" onClick={() => setFormulaireOuvert(false)}>
              Annuler
            </button>
          </div>
        </div>
      )}
      {message && <p style={{ marginTop: 12 }}><strong>{message}</strong></p>}
    </div>
  );
}


/** Anneau « santé du stock du réseau » (SVG seulement, données EXEMPLE) :
 *  part des stocks déclarés en stock / à surveiller / en rupture. */
function DonutSanteStock({ boutiques, commandes, magasin }: { boutiques: Boutique[]; commandes: ReturnType<typeof fusionnerCommandes>; magasin: Magasin }) {
  let total = 0;
  let alertes = 0;
  let ruptures = 0;
  boutiques.forEach((b) => {
    const perf = performanceBoutique(b.id, {
      commandes,
      stocksB104: magasin.etat.stocks,
      creditsB104: magasin.etat.credits,
    });
    // 0.5.0 (A5) : le total compte les produits visibles par la boutique,
    // plus 16 codé en dur (faux dès qu'un produit est ajouté).
    total += PRODUITS.filter((p) => estVisible(p, b.id)).length;
    alertes += perf.nbAlertes;
    ruptures += perf.nbRuptures;
  });
  const ok = Math.max(0, total - alertes);
  const aSurveiller = Math.max(0, alertes - ruptures);
  const circonference = 2 * Math.PI * 54;
  const part = (n: number) => (total === 0 ? 0 : (n / total) * circonference);
  const segOk = part(ok);
  const segAmbre = part(aSurveiller);
  const segRouge = part(ruptures);
  return (
    <div className="carte admin-donut" style={{ textAlign: 'center' }}>
      <h3 style={{ marginTop: 0 }}>Santé du stock du réseau (EXEMPLE)</h3>
      <svg width="140" height="140" viewBox="0 0 140 140" role="img" aria-label={`${ok} stocks sur ${total} en stock, ${aSurveiller} à surveiller, ${ruptures} en rupture`}>
        <circle cx="70" cy="70" r="54" fill="none" stroke="#e5e7eb" strokeWidth="18" />
        <circle cx="70" cy="70" r="54" fill="none" stroke="#16a34a" strokeWidth="18" strokeDasharray={`${segOk} ${circonference - segOk}`} transform="rotate(-90 70 70)" />
        <circle cx="70" cy="70" r="54" fill="none" stroke="#f59e0b" strokeWidth="18" strokeDasharray={`${segAmbre} ${circonference - segAmbre}`} strokeDashoffset={-segOk} transform="rotate(-90 70 70)" />
        <circle cx="70" cy="70" r="54" fill="none" stroke="#b91c1c" strokeWidth="18" strokeDasharray={`${segRouge} ${circonference - segRouge}`} strokeDashoffset={-(segOk + segAmbre)} transform="rotate(-90 70 70)" />
        <text x="70" y="66" textAnchor="middle" style={{ fontSize: 26, fontWeight: 800, fill: '#14532d' }}>{ok}</text>
        <text x="70" y="86" textAnchor="middle" style={{ fontSize: 12, fill: '#525252' }}>en stock / {total}</text>
      </svg>
      <div className="donut-legende">
        <span><span style={{ color: '#16a34a' }}><PointStatut /></span> En stock : {ok}</span>
        <span><span style={{ color: '#f59e0b' }}><PointStatut /></span> À surveiller : {aSurveiller}</span>
        <span><span style={{ color: '#b91c1c' }}><PointStatut /></span> En rupture : {ruptures}</span>
      </div>
      <p className="etiquette">Sur les stocks déclarés des {boutiques.length} boutiques (EXEMPLE).</p>
    </div>
  );
}

/* --- Stock en temps réel (v0.4.0) -------------------------------------------
   Même helper partagé (inventaireBoutique) que « Mon inventaire » du
   boutiquier : une vente, un comptage ou un ajustement fait par le
   boutiquier se reflète ici automatiquement, avec les mêmes chiffres.
   Source préférée : l'inventaire tiré du serveur (GET /api/sync/pull) ;
   sinon les données locales — stock vivant pour B104, stocks déclarés
   EXEMPLE pour les autres boutiques. Quantités seules, jamais de prix
   de vente au détail ni de marge (règle D8). */
function StockTempsReelAdmin({
  magasin,
  infos,
  actions,
}: {
  magasin: Magasin;
  /** Lignes d'identité affichées sous le nom (liste des boutiques). */
  infos?: (b: Boutique) => ReactNode;
  /** Boutons propres à la boutique (fiche, approbation…). */
  actions?: (b: Boutique) => ReactNode;
}) {
  const [ouvert, setOuvert] = useState<Record<string, boolean>>({});
  const inventaireServeur = magasin.etat.donneesServeur?.inventaire ?? [];

  return (
    <div className="carte admin-stock-reel">
      <h3 style={{ marginTop: 0 }}>Stock en temps réel</h3>
      <p className="etiquette">
        Quantités par produit, ventes du jour et alertes — mêmes chiffres que « Mon inventaire » du boutiquier.
        Les allocations se font depuis la fiche de chaque boutique.
      </p>
      {magasin.boutiques.map((b) => {
        const tire = inventaireServeur.find((i) => i.boutiqueId === b.id);
        const stocks = tire ? tire.stock : b.id === 'B104' ? magasin.etat.stocks : undefined;
        const ventes = tire ? tire.ventesJour : b.id === 'B104' ? magasin.etat.ventesJour : [];
        const inv = inventaireBoutique(b.id, stocks, ventes);
        const estOuvert = ouvert[b.id] ?? false;
        const enAlerte = inv.lignes.filter((l) => l.alerte !== 'ok');
        const vendus = inv.lignes.filter((l) => l.ventesJour > 0);
        return (
          <div key={b.id} className="admin-boutique-bloc">
            <div className="ligne">
              <strong>{b.nom}</strong>
              <span className={`pastille ${inv.nbAlertes === 0 ? 'pastille-ok' : 'pastille-ambre'}`}>
                {inv.nbAlertes === 0 ? 'Stock en ordre' : `${inv.nbAlertes} en alerte`}
              </span>
            </div>
            <p className="etiquette">{b.quartier} · {tire ? 'Données tirées du serveur' : b.id === 'B104' ? 'Stock vivant de la boutique' : 'Stocks déclarés (EXEMPLE)'}</p>
            {infos?.(b)}
            <div className="ligne"><span>Ventes du jour</span><strong>{inv.ventesJourTotal} produit(s) vendu(s)</strong></div>
            {vendus.length > 0 && (
              <p className="etiquette">
                Vendu aujourd’hui : {vendus.map((l) => `${l.ventesJour} × ${l.produit.nom}`).join(', ')}
              </p>
            )}
            {vendus.length === 0 && <p className="etiquette">Aucune vente du jour enregistrée pour cette boutique.</p>}
            {enAlerte.length > 0 && (
              <p className="etiquette" style={{ color: '#b91c1c', fontWeight: 700 }}>
                À surveiller : {enAlerte.map((l) => `${l.produit.nom} (${l.pastilleLabel})`).join(', ')}
              </p>
            )}
            <div className="rangee-actions">
              <button
                type="button"
                className="btn btn-secondaire btn-petit"
                onClick={() => setOuvert((o) => ({ ...o, [b.id]: !estOuvert }))}
                aria-expanded={estOuvert}
              >
                {estOuvert ? 'Masquer l’inventaire' : 'Voir l’inventaire'}
              </button>
              {actions?.(b)}
            </div>
            {estOuvert && (
              <div className="espacement-haut">
                {inv.lignes.map((l) => (
                  <div className="ligne-stock" key={l.produitId}>
                    <img src={l.produit.image} alt={l.produit.nom} loading="lazy" />
                    <span className="nom">{l.produit.nom} — {l.quantite}</span>
                    <span className={`pastille ${l.alerte === 'ok' ? 'pastille-ok' : l.alerte === 'ambre' ? 'pastille-ambre' : 'pastille-rouge'}`}>
                      {l.pastilleLabel}
                    </span>
                  </div>
                ))}
                <p className="etiquette">
                  {inv.lignes.filter((l) => l.ventesJour > 0).map((l) => `${l.produit.nom} : ${l.ventesJour} vendu(s) aujourd’hui`).join(' · ') || 'Aucune vente du jour.'}
                  {inv.lignes.some((l) => l.quantiteSuggeree > 0) && (
                    <> · À commander : {inv.lignes.filter((l) => l.quantiteSuggeree > 0).map((l) => `${l.quantiteSuggeree} × ${l.produit.nom}`).join(', ')}</>
                  )}
                </p>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function AccueilAdmin({
  magasin,
  onNaviguer,
}: {
  magasin: Magasin;
  onNaviguer?: (onglet: string) => void;
  /** Raccourci « + Ajouter un produit » (0.5.0) — 0.9.4 : retiré du
   *  tableau de bord (« À traiter » réduit à 2 boutons, maquette 02) ;
   *  le bouton « + » de la barre basse est lui aussi supprimé (correctif
   *  final avant publication, audit § 2.2) ; l'ajout reste disponible
   *  via le bouton collant de l'onglet Produits. Prop conservée pour l'API. */
  onAjouterProduit?: () => void;
}) {
  const admin = useAdmin();
  const commandes = fusionnerCommandes(magasin.etat.commandes, admin.etat);
  // 0.8.0 (D34) : filtre par quartier — il ne fait que découper les mêmes
  // données EXEMPLE ; tous les chiffres du tableau de bord (KPI, commandes
  // par boutique, anneau, graphiques, alertes) suivent le filtre.
  const [filtreQuartier, setFiltreQuartier] = useState('');
  const quartiers = [...new Set(magasin.boutiques.map((b) => b.quartier))];
  const boutiquesFiltrees =
    filtreQuartier === ''
      ? magasin.boutiques
      : magasin.boutiques.filter((b) => b.quartier === filtreQuartier);
  const commandesFiltrees = commandes.filter((c) =>
    boutiquesFiltrees.some((b) => b.id === c.boutiqueId),
  );
  const enAttente = commandesFiltrees.filter((c) => c.statut === 'en_attente');
  const actives = boutiquesFiltrees.filter((b) => statutBoutique(b, admin) === 'active').length;
  const enAttenteBoutiques = boutiquesFiltrees.length - actives;
  const alertes = alertesRuptureParQuartier(boutiquesFiltrees);
  // 0.9.4 (correctif final, § 7.3) : le KPI compte les produits DISTINCTS
  // (6 à surveiller / 1 en rupture avec la graine), pas les combinaisons
  // produit × quartier (13 / 3). Le détail par quartier ci-dessous garde
  // `alertes` tel quel.
  const alertesDistinctes = alertesRuptureDistinctes(boutiquesFiltrees);
  const nbRuptures = alertesDistinctes.ruptures.length;
  const nbASurveiller = alertesDistinctes.aSurveiller.length;
  const livrees = commandesFiltrees.filter((c) => c.statut === 'livree');
  const especesLivrees = livrees.filter((c) => c.paiement === 'especes');
  const attendu = especesLivrees.reduce((s, c) => s + c.total, 0);
  const encaisse = especesLivrees.reduce((s, c) => s + encaisseCommande(c), 0);
  const ecart = attendu - encaisse;
  const creditReseau = resumeCredit(boutiquesFiltrees, magasin.etat.credits);
  // Commandes par boutique (v0.4.1) : le nombre de commandes est affiché
  // boutique par boutique, avec la même règle partagée (performanceBoutique)
  // que les cartes ci-dessous et que « Mes performances » du boutiquier.
  // Plus de total global seul en tête du tableau de bord : le total réseau
  // n'apparaît qu'étiqueté comme tel, sous le détail par boutique.
  const commandesParBoutique = boutiquesFiltrees.map((b) => {
    const perf = performanceBoutique(b.id, {
      commandes: commandesFiltrees,
      stocksB104: magasin.etat.stocks,
      creditsB104: magasin.etat.credits,
    });
    return { boutique: b, enCours: perf.commandesEnCours, livrees: perf.commandesLivrees };
  });
  const totalReseauCommandes = commandesParBoutique.reduce((s, v) => s + v.enCours + v.livrees, 0);
  // 0.9.7 §5.2 : actions « À faire » — calculées, jamais recopiées.
  // (Q4 : aucun crédit en retard n'existe dans les données — la ligne
  // « Relancer les crédits en retard » n'apparaît donc pas.)
  const demandesEnAttente = magasin.etat.demandesInscription.filter((d) => d.statut === 'en_attente');
  const enLivraison = commandesFiltrees.filter((c) => c.statut === 'en_route' || c.statut === 'assignee' || c.statut === 'acceptee');
  const commandesPourTournee = commandesFiltrees.filter(
    (c) => (c.statut === 'confirmee' || c.statut === 'en_route') && !admin.etat.affectations[c.id],
  );
  const nbProduitsCatalogue = magasin.produits.length;
  const sucre = magasin.produits.find((p) => p.id === 'P03');
  const boutiquesSucreRupture = sucre
    ? boutiquesFiltrees.filter((b) => {
        const stock = stockDeclare(b.id, sucre);
        return stock !== null && (stock <= 0 || !sucre.enStock);
      })
    : [];
  const lignesAFaire = [
    demandesEnAttente.length > 0
      ? { cle: 'comptes', titre: `Approuver ${demandesEnAttente.length} compte(s) boutiquier`, detail: 'Demandes en attente depuis hier', destination: 'demandes' }
      : null,
    commandesPourTournee.length > 0
      ? { cle: 'tournee', titre: 'Valider la tournée de demain', detail: `${commandesPourTournee.length} commande(s) · Tournée ${TOURNEE.id}`, destination: 'tournees' }
      : null,
    nbProduitsCatalogue > 0
      ? { cle: 'prix', titre: 'Publier la liste de prix', detail: `Brouillon prêt · ${nbProduitsCatalogue} produits`, destination: 'prix' }
      : null,
    boutiquesSucreRupture.length > 0
      ? { cle: 'sucre', titre: 'Réapprovisionner le sucre', detail: `Rupture dans ${boutiquesSucreRupture.length} boutique(s)`, destination: 'boutiques' }
      : null,
  ].filter((l): l is { cle: string; titre: string; detail: string; destination: string } => l !== null);
  // 0.9.7 §5.3 : ventes du réseau, par boutique (ventes 14 j, même
  // source que les performances — jamais recopiées).
  const ventesReseau = boutiquesFiltrees.map((b) => {
    const perf = performanceBoutique(b.id, {
      commandes: commandesFiltrees,
      stocksB104: magasin.etat.stocks,
      creditsB104: magasin.etat.credits,
    });
    return { boutique: b, montant: perf.ventes14jValeurFcfa };
  });
  const totalVentesReseau = ventesReseau.reduce((t, v) => t + v.montant, 0);

  const [messageActe, setMessageActe] = useState<string | null>(null);

  /** L'admin accuse réception : la commande passe « Confirmée » (reçue et prise en compte). */
  function prendreActe(id: string) {
    if (!magasin.enLigne) {
      setMessageActe('Connexion internet requise — la prise en compte ne se fait pas hors ligne.');
      return;
    }
    admin.mettreAJour({ statuts: { ...admin.etat.statuts, [id]: 'confirmee' } });
    setMessageActe(`Commande ${id} prise en compte — le boutiquier voit « Reçue par Koroboro ».`);
    magasin.enregistrerAction('Prise en compte commande', `Commande ${id} reçue et confirmée par l’admin`);
  }

  return (
    <div className="page espace-admin">
      <Synchro magasin={magasin} />
      {/* 0.9.4 : héro compact (titre 24 px, padding vertical réduit,
          maquette 02) — classe `.espace-admin > h1` du noyau (theme.css). */}
      <h1>Tableau de bord</h1>
      <p className="etiquette">Pilote — données EXEMPLE · Semaine {LISTE_PRIX.valideDu} → {LISTE_PRIX.valideAu}.</p>
      {/* 0.8.0 (D34) : filtre par quartier, façon SerQ — tout le tableau de bord suit. */}
      <div className="puces filtres-quartier" role="group" aria-label="Filtrer le tableau de bord par quartier">
        <button
          type="button"
          className={`puce${filtreQuartier === '' ? ' active' : ''}`}
          aria-pressed={filtreQuartier === ''}
          onClick={() => setFiltreQuartier('')}
        >
          Tous les quartiers
        </button>
        {quartiers.map((q) => (
          <button
            key={q}
            type="button"
            className={`puce${filtreQuartier === q ? ' active' : ''}`}
            aria-pressed={filtreQuartier === q}
            onClick={() => setFiltreQuartier(q)}
          >
            {q}
          </button>
        ))}
      </div>
      <RegleConfidentialite />
      <div className="carte carte-commandes-recues">
        <h3 style={{ marginTop: 0 }}>
          Nouvelles commandes reçues{' '}
          <span className={`pastille ${enAttente.length > 0 ? 'pastille-ambre' : 'pastille-ok'}`}>{enAttente.length}</span>
        </h3>
        {/* 0.9.4 : seules les commandes en attente de la graine sont
            affichées (EXEMPLE) — KB-2026-0007 / KB-2026-0008 de la
            maquette 02 ne sont pas dans la graine : ce sont les deux
            commandes admin KB-2026-0202 / KB-2026-0203 qui s'affichent
            (badge 2). Ne pas inventer de commande pour retrouver le
            badge 3 de la maquette. */}
        <p className="etiquette" style={{ marginTop: 0 }}>Commandes en attente de validation — données EXEMPLE.</p>
        {enAttente.length === 0 ? (
          <p className="etiquette" style={{ margin: 0 }}>Aucune commande en attente : tout a été pris en compte.</p>
        ) : (
          <ul className="liste-simple">
            {[...enAttente].sort((a, b) => b.id.localeCompare(a.id)).map((c) => (
              <li key={c.id}>
                <div className="ligne">
                  <strong>{c.id}</strong>
                  <strong>{fcfa(c.total)}</strong>
                </div>
                <div className="etiquette">
                  {magasin.boutiques.find((b) => b.id === c.boutiqueId)?.nom ?? c.boutiqueId} · {c.creeLe} ·{' '}
                  {c.lignes.map((l) => `${l.quantite} × ${l.nom}`).join(', ')}
                </div>
                <button
                  type="button"
                  className="btn btn-secondaire btn-petit"
                  style={{ marginTop: 8 }}
                  disabled={!magasin.enLigne}
                  onClick={() => prendreActe(c.id)}
                >
                  Prendre acte
                </button>
              </li>
            ))}
          </ul>
        )}
        {messageActe && <p style={{ marginBottom: 0 }}><strong>{messageActe}</strong></p>}
        <p className="etiquette" style={{ marginBottom: 0 }}>
          « Prendre acte » confirme la commande : le boutiquier voit « Reçue par Koroboro ». Elle part ensuite en
          tournée depuis l’onglet Tournées.
        </p>
      </div>

      {/* 0.9.7 §5.2 : liste « À faire » — remplace « À traiter
          aujourd'hui ». Une ligne n'apparaît que si son compteur > 0 ;
          le badge = nombre de lignes affichées. Les deux actions
          décisives restent en bas de la carte. */}
      <div className="carte admin-a-traiter">
        <h3 style={{ marginTop: 0 }}>
          <span className="icone-texte"><Icone nom="alerte" taille={20} /> À faire</span>
          {lignesAFaire.length > 0 && (
            <span className="pastille pastille-rouge" style={{ marginLeft: 8 }}>{lignesAFaire.length}</span>
          )}
        </h3>
        {lignesAFaire.length === 0 ? (
          <p className="etiquette" style={{ marginBottom: 0 }}>Rien à faire pour le moment.</p>
        ) : (
          <ul className="liste-simple">
            {lignesAFaire.map((l) => (
              <li key={l.cle}>
                <div className="ligne">
                  <span>
                    <strong>{l.titre}</strong>
                    <br />
                    <span className="etiquette">{l.detail}</span>
                  </span>
                  {onNaviguer && (
                    <button type="button" className="btn btn-secondaire btn-petit" style={{ width: 'auto' }} onClick={() => onNaviguer(l.destination)}>
                      Voir
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
        {onNaviguer && (
          <div className="pile-actions espacement-haut">
            <button type="button" className="btn btn-primaire" onClick={() => onNaviguer('commandes')}>
              Valider les commandes ({enAttente.length})
            </button>
            {enAttenteBoutiques > 0 && (
              <button type="button" className="btn btn-secondaire" onClick={() => onNaviguer('boutiques')}>
                Voir les dossiers en attente ({enAttenteBoutiques})
              </button>
            )}
          </div>
        )}
      </div>
      {/* 0.9.7 §5.1 : 6 KPI en 2 colonnes dès 360 px, valeurs calculées,
          chaque carte est un bouton vers l'écran concerné. La 7ᵉ carte
          orpheline est supprimée : « Ventes 14 j » reste dans les vues
          réseau ci-dessous, « Crédit clients dû » est le KPI 4 (Q4 :
          aucune échéance n'existe, donc pas de « Crédits en retard »). */}
      <div className="grille-kpi">
        <Kpi label="Commandes en attente" valeur={`${enAttente.length}`} sous="En attente de validation (EXEMPLE)" icone="liste" ton="bleu" destination="commandes" onNaviguer={onNaviguer} />
        <Kpi label="En livraison" valeur={`${enLivraison.length}`} sous="Assignées, acceptées ou en route (EXEMPLE)" icone="camion" ton="bleu" destination="tournees" onNaviguer={onNaviguer} />
        <Kpi label="Produits en rupture" valeur={`${nbRuptures}`} sous={`${nbASurveiller} produit(s) à surveiller (EXEMPLE)`} alerte={nbRuptures > 0} icone="alerte" ton={nbRuptures > 0 ? 'rouge' : 'vert'} destination="boutiques" onNaviguer={onNaviguer} />
        <Kpi label="Crédit clients dû" valeur={fcfa(creditReseau.totalDu)} sous={`${creditReseau.nbClients} client(s) à crédit (EXEMPLE)`} icone="crayon" ton="or" destination="finances" onNaviguer={onNaviguer} />
        <Kpi label="Espèces à collecter" valeur={fcfa(ecart)} sous={ecart === 0 ? 'Aucun écart — tout est encaissé.' : 'À vérifier avec le livreur.'} alerte={ecart !== 0} icone="ecart" ton={ecart !== 0 ? 'rouge' : 'vert'} destination="finances" onNaviguer={onNaviguer} />
        <Kpi label="Comptes en attente" valeur={`${demandesEnAttente.length}`} sous="Demandes d’inscription en attente (EXEMPLE)" icone="utilisateur" ton="bleu" destination="demandes" onNaviguer={onNaviguer} />
      </div>

      {/* 0.9.7 §5.3 : ventes du réseau, par boutique — détail d'abord,
          total étiqueté ensuite (règle dure D22). */}
      <div className="carte">
        <h3 style={{ marginTop: 0 }}>Ventes du réseau <span className="etiquette-exemple">EXEMPLE</span></h3>
        <p className="etiquette">Par boutique · ventes 14 jours.</p>
        {ventesReseau.map((v) => (
          <div className="ligne" key={v.boutique.id}>
            <span>{v.boutique.nom} · {v.boutique.quartier}</span>
            <strong>{fcfa(v.montant)}</strong>
          </div>
        ))}
        <div className="ligne" style={{ borderTop: '1px solid #d9d9d9', paddingTop: 8, marginTop: 8 }}>
          <span>Total réseau</span>
          <strong>{fcfa(totalVentesReseau)}</strong>
        </div>
      </div>

      {/* 0.8.0 (D34) : vue réseau façon SerQ — donut par type, statuts, top boutiques, récapitulatif à partager. */}
      <VueReseauAdmin magasin={magasin} commandes={commandesFiltrees} boutiques={boutiquesFiltrees} />

      <div className="carte admin-cmd-boutique">
        <h3 style={{ marginTop: 0 }}>Commandes par boutique</h3>
        <p className="etiquette">
          Nombre de commandes de chaque boutique — les mêmes chiffres que sur la carte de la boutique plus bas.
          En cours = ni livrée, ni réceptionnée, ni refusée.
        </p>
        {commandesParBoutique.map((v) => (
          <div className="ligne admin-cmd-ligne" key={v.boutique.id}>
            <span>{v.boutique.nom}</span>
            <strong>{v.enCours} en cours · {v.livrees} livrée(s)</strong>
          </div>
        ))}
        <div className="ligne admin-total-reseau" style={{ borderTop: '1px solid #d9d9d9', paddingTop: 8, marginTop: 8 }}>
          <span>Total réseau (toutes boutiques)</span>
          <strong>{totalReseauCommandes} commande(s), dont {enAttente.length} en attente de validation</strong>
        </div>
      </div>

      <DonutSanteStock boutiques={boutiquesFiltrees} commandes={commandesFiltrees} magasin={magasin} />

      {/* 0.5.0 (D31) : la carte « Ventes détail » devient la section
          « Ventes & stock » (vues A + E + D, défaut D). */}
      <GraphiquesAdmin magasin={magasin} commandes={commandesFiltrees} boutiques={boutiquesFiltrees} />

      {/* 0.9.4 : les cartes de pilotage suivent le filtre par quartier
          (audit B §14.6) — le crédit affiché est celui des boutiques
          filtrées, pas de tout le réseau. */}
      <CartesPilotageAdmin magasin={magasin} commandes={commandesFiltrees} boutiques={boutiquesFiltrees} onNaviguer={onNaviguer} />

      <div className="carte">
        <h3 style={{ marginTop: 0 }}>Alertes rupture par quartier</h3>
        {alertes.map((a) => (
          <div key={a.quartier} style={{ marginBottom: 8 }}>
            <strong>{a.quartier}</strong>
            {a.ruptures.length > 0 && <p className="etiquette" style={{ color: '#b91c1c', fontWeight: 700 }}>En rupture : {a.ruptures.join(', ')}</p>}
            {a.aSurveiller.length > 0 && <p className="etiquette">À surveiller : {a.aSurveiller.join(', ')}</p>}
            {a.sansDonnees.length > 0 && <p className="etiquette">Sans stock déclaré : {a.sansDonnees.join(', ')} (aucune donnée — pas d’alerte inventée).</p>}
            {a.ruptures.length === 0 && a.aSurveiller.length === 0 && a.sansDonnees.length === 0 && <p className="etiquette">Aucune alerte.</p>}
          </div>
        ))}
        <p className="etiquette">Seuils (EXEMPLE — à confirmer) : alerte à {REGLES.seuilAmbreJours} jours de stock, rupture à {REGLES.seuilRougeJours} jour.</p>
      </div>

      {/* 0.9.4 : « Règles du pilote » retirée du tableau de bord (maquette
          02) — elle reste en finances et dans le Menu. */}

      {/* La déconnexion (gros bouton rouge, D22) est désormais en bas de
          CHAQUE page, pour tous les rôles : voir le pied de page d'App.tsx. */}

    </div>
  );
}

/* --- Dates de validité de la liste (0.9.4) ------------------------------------
   Stockées en affichage français (« 05 déc. 2026 », comme LISTE_PRIX),
   saisies en `type="date"` natif (AAAA-MM-JJ) : conversion aller-retour
   ici, sans toucher au format stocké (journal, bon de préparation). */
const MOIS_FR = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

function dateAffichageVersISO(affichage: string): string {
  const m = affichage.trim().match(/^(\d{1,2})\s+([a-zéû.]+)\s+(\d{4})$/i);
  if (!m) return '';
  const mois = MOIS_FR.findIndex((x) => x.toLowerCase() === m[2].toLowerCase());
  if (mois < 0) return '';
  return `${m[3]}-${String(mois + 1).padStart(2, '0')}-${m[1].padStart(2, '0')}`;
}

function dateISOversAffichage(iso: string): string {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return iso;
  return `${parseInt(m[3], 10)} ${MOIS_FR[parseInt(m[2], 10) - 1]} ${m[1]}`;
}

/* --- Commandes admin (A02/A03) + validation en masse + bon (A06/A07) ------ */
export function CommandesAdmin({ magasin }: { magasin: Magasin }) {
  const admin = useAdmin();
  const commandes = fusionnerCommandes(magasin.etat.commandes, admin.etat);
  const [filtreBoutique, setFiltreBoutique] = useState('');
  const [filtreStatut, setFiltreStatut] = useState('');
  const [filtreQuartier, setFiltreQuartier] = useState('');
  const [selection, setSelection] = useState<string[]>([]);
  const [motifRefus, setMotifRefus] = useState(MOTIFS_REFUS[0]);
  const [message, setMessage] = useState<string | null>(null);
  const [texteBon, setTexteBon] = useState<string | null>(null);
  const [copieOk, setCopieOk] = useState(false);

  const enAttente = commandes.filter((c) => c.statut === 'en_attente');
  const filtrees = commandes.filter((c) => {
    if (filtreBoutique && c.boutiqueId !== filtreBoutique) return false;
    if (filtreStatut && c.statut !== filtreStatut) return false;
    if (filtreQuartier && c.quartier !== filtreQuartier) return false;
    return true;
  });
  const parQuartier = new Map<string, number>();
  commandes.forEach((c) => parQuartier.set(c.quartier, (parQuartier.get(c.quartier) ?? 0) + 1));
  const quartiers = [...new Set(commandes.map((c) => c.quartier))];

  // v0.9.0 (circuit livreur, D39) : pilotage des livraisons du jour —
  // retards, incidents, espèces à rapprocher ; assignation au livreur.
  const pilotage = resumePilotage(
    commandes,
    magasin.etat.livraisons,
    magasin.etat.signalements,
    magasin.etat.remisesCaisse.reduce((s, r) => s + r.montant, 0),
  );
  const totalCircuit =
    pilotage.enAttente + pilotage.validees + pilotage.assignees + pilotage.acceptees + pilotage.enRoute + pilotage.livrees + pilotage.partielles + pilotage.echecs;
  const [livreurChoisi, setLivreurChoisi] = useState<Record<string, string>>({});
  const [jourAssignation, setJourAssignation] = useState(JOURS_LIVRAISON_EXEMPLE[0]);
  const [filOuvert, setFilOuvert] = useState<string | null>(null);

  // Bon de préparation consolidé : commandes à préparer (en attente + confirmées).
  const aPreparer = commandes.filter((c) => c.statut === 'en_attente' || c.statut === 'confirmee');
  const bonParReference = new Map<string, { nom: string; quantite: number; quartiers: string[] }>();
  const bonParQuartier = new Map<string, Map<string, { nom: string; quantite: number }>>();
  aPreparer.forEach((c) => {
    c.lignes.forEach((l) => {
      const ref = bonParReference.get(l.produitId) ?? { nom: l.nom, quantite: 0, quartiers: [] };
      ref.quantite += l.quantite;
      if (!ref.quartiers.includes(c.quartier)) ref.quartiers.push(c.quartier);
      bonParReference.set(l.produitId, ref);
      const parQ = bonParQuartier.get(c.quartier) ?? new Map();
      const entree = parQ.get(l.produitId) ?? { nom: l.nom, quantite: 0 };
      entree.quantite += l.quantite;
      parQ.set(l.produitId, entree);
      bonParQuartier.set(c.quartier, parQ);
    });
  });

  function basculerSelection(id: string) {
    setSelection((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  }

  function toutCocher() {
    setSelection(enAttente.map((c) => c.id));
  }

  function validerSelection() {
    // v0.9.0 (circuit livreur, D39) : la validation part dans le circuit —
    // statut « Confirmée » + action en file (commande_validee) — au lieu
    // de passer la commande directement « En route » en local seulement
    // (A2). Hors ligne, la validation est mise en file et part au retour
    // du réseau ; le livreur n'est plus assigné ici (voir « Assigner »).
    const cibles = selection.filter((id) => {
      const c = commandes.find((x) => x.id === id);
      return c && c.statut === 'en_attente';
    });
    if (cibles.length === 0) {
      setMessage('Aucune commande cochée — cochez au moins une commande en attente avant de valider.');
      return;
    }
    const erreurs = cibles.map((id) => magasin.validerCommande(id)).filter(Boolean);
    setSelection((s) => s.filter((id) => !cibles.includes(id)));
    setMessage(
      erreurs.length > 0
        ? erreurs[0] ?? 'Validation impossible.'
        : `${cibles.length} commande(s) validée(s) ensemble : ${cibles.join(', ')} — statut « Confirmée », à préparer puis à assigner à un livreur.`,
    );
  }

  function refuserSelection() {
    if (!magasin.enLigne) {
      setMessage('Connexion internet requise — le refus admin ne se fait pas hors ligne.');
      return;
    }
    const cibles = selection.filter((id) => {
      const c = commandes.find((x) => x.id === id);
      return c && c.statut === 'en_attente';
    });
    if (cibles.length === 0) {
      setMessage('Aucune commande cochée — cochez au moins une commande en attente avant de refuser.');
      return;
    }
    const statuts = { ...admin.etat.statuts };
    const motif = { ...admin.etat.motifRefus };
    cibles.forEach((id) => {
      statuts[id] = 'refusee';
      motif[id] = motifRefus;
    });
    admin.mettreAJour({ statuts, motifRefus: motif });
    setSelection((s) => s.filter((id) => !cibles.includes(id)));
    setMessage(`${cibles.length} commande(s) refusée(s) : ${cibles.join(', ')} — motif : ${motifRefus}. Le boutiquier en est informé.`);
    magasin.enregistrerAction('Refus en masse', `${cibles.length} commande(s) refusée(s) : ${cibles.join(', ')} — ${motifRefus}`);
  }

  function validerUne(id: string) {
    // v0.9.0 (circuit livreur, D39) : même circuit que la validation en
    // masse — « Confirmée » + action en file, pas « En route » en local.
    const erreur = magasin.validerCommande(id);
    setMessage(erreur ?? `Commande ${id} validée — statut « Confirmée », à préparer puis à assigner à un livreur.`);
  }

  function preparerTexteBon() {
    const lignes = [...bonParReference.values()].map((r) => `${r.nom} x${r.quantite}`).join(', ');
    const texte = `Bon de préparation Koroboro (EXEMPLE) — semaine ${admin.etat.validiteDu} → ${admin.etat.validiteAu}. À acheter chez ${GROSSISTES_EXEMPLE[0]} : ${lignes || 'rien pour l’instant'}.`;
    setTexteBon(texte);
    setCopieOk(false);
    magasin.enregistrerAction('Bon de préparation', 'Bon de préparation préparé pour WhatsApp (EXEMPLE)');
  }

  async function copierBon() {
    if (!texteBon) return;
    const ok = await copierTexte(texteBon);
    setCopieOk(ok);
    if (!ok) setMessage('Copie automatique impossible — sélectionnez le texte dans le champ et copiez-le vous-même.');
  }

  return (
    <div className="page espace-admin">
      <Synchro magasin={magasin} />
      <h1>Commandes</h1>
      <p className="etiquette">Validation en masse et regroupement par quartier — données EXEMPLE.</p>

      {/* v0.9.0 (circuit livreur, D39) : tableau de pilotage des livraisons
          du jour — l'admin voit d'un coup d'œil ce qui est en cours, en
          retard, en échec et ce qu'il reste à rapprocher en espèces. */}
      <div className="carte carte-verte">
        <h3 style={{ marginTop: 0 }}>Pilotage des livraisons du jour</h3>
        <div className="ligne"><span>Commandes dans le circuit</span><strong>{totalCircuit} · {pilotage.enAttente} en attente · {pilotage.validees} validées · {pilotage.assignees} assignées · {pilotage.enRoute} en route · {pilotage.livrees} livrées · {pilotage.partielles} partielles · {pilotage.echecs} en échec</strong></div>
        <div className="ligne"><span>En attente d’acceptation du livreur</span><strong>{pilotage.enAttenteAcceptation.length}</strong></div>
        <div className="ligne"><span>Échecs à replanifier</span><strong>{pilotage.echecsAReplanifier.length}</strong></div>
        <div className="ligne"><span>Incidents (signalements livreur)</span><strong>{pilotage.incidents}</strong></div>
        <div className="ligne"><span>Espèces attendues (livraisons en espèces)</span><strong>{fcfa(pilotage.especesAttendu)}</strong></div>
        <div className="ligne"><span>Espèces encaissées</span><strong>{fcfa(pilotage.especesEncaisse)}</strong></div>
        <div className="ligne"><span>Espèces remises à l’admin</span><strong>{fcfa(pilotage.especesRemis)}</strong></div>
        <div className="ligne"><span>À rapprocher</span><strong>{fcfa(pilotage.especesARapprocher)}</strong></div>
      </div>

      <div className="carte">
        <h3 style={{ marginTop: 0 }}>Regroupement par quartier</h3>
        {[...parQuartier.entries()].map(([q, n]) => (
          <div className="ligne" key={q}><span>{q}</span><strong>{n} commande(s)</strong></div>
        ))}
      </div>

      <div className="carte">
        <h3 style={{ marginTop: 0 }}>Bon de préparation consolidé (A07)</h3>
        <p className="etiquette">Quantités totales à acheter chez le grossiste (commandes en attente et confirmées).</p>
        {bonParReference.size === 0 ? (
          <p>Aucune commande à préparer — le bon est vide.</p>
        ) : (
          <div>
            <h3>Par référence</h3>
            <ul className="liste-simple">
              {[...bonParReference.values()].map((r) => (
                <li key={r.nom}>
                  <div className="ligne"><span>{r.nom}</span><strong>× {r.quantite}</strong></div>
                  <div className="etiquette">Quartiers : {r.quartiers.join(', ')}</div>
                </li>
              ))}
            </ul>
            <h3>Par quartier</h3>
            {[...bonParQuartier.entries()].map(([q, refs]) => (
              <div key={q} style={{ marginBottom: 8 }}>
                <strong>{q}</strong>
                {[...refs.values()].map((r) => (
                  <div className="ligne" key={r.nom}><span>{r.nom}</span><strong>× {r.quantite}</strong></div>
                ))}
              </div>
            ))}
            <button type="button" className="btn btn-primaire" disabled={!magasin.enLigne} onClick={preparerTexteBon}>
              Partager le bon au grossiste (WhatsApp)
            </button>
            {texteBon && (
              <div className="bandeau-info" style={{ marginTop: 12 }}>
                <p><strong>Message WhatsApp prêt (numéro EXEMPLE) — copiez ce texte :</strong></p>
                <p>{texteBon}</p>
                {/* 0.9.4 : le message long est lisible en entier (textarea,
                    audit B §3.4) au lieu d'être tronqué dans un input. */}
                <textarea readOnly value={texteBon} rows={4} aria-label="Texte WhatsApp à copier" />
                <button type="button" className="btn btn-secondaire" onClick={copierBon}>Copier le texte</button>
                {copieOk && <p><strong>Copié — collez-le dans WhatsApp.</strong></p>}
                <p className="etiquette">Aucun numéro réel : l’envoi se fait depuis votre propre compte WhatsApp.</p>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="carte">
        <h3 style={{ marginTop: 0 }}>Filtres</h3>
        <label>
          Boutique
          <select value={filtreBoutique} onChange={(e) => setFiltreBoutique(e.target.value)}>
            <option value="">Toutes les boutiques</option>
            {magasin.boutiques.map((b) => (
              <option key={b.id} value={b.id}>{b.nom} — {b.quartier}</option>
            ))}
          </select>
        </label>
        <label>
          Statut
          <select value={filtreStatut} onChange={(e) => setFiltreStatut(e.target.value as StatutCommande | '')}>
            <option value="">Tous les statuts</option>
            {(['en_attente', 'confirmee', 'preparee', 'assignee', 'acceptee', 'en_route', 'livree', 'livree_partielle', 'echec_livraison', 'receptionnee', 'refusee'] as StatutCommande[]).map((s) => (
              <option key={s} value={s}>{statutCommandeLabel(s)}</option>
            ))}
          </select>
        </label>
        <label>
          Quartier
          <select value={filtreQuartier} onChange={(e) => setFiltreQuartier(e.target.value)}>
            <option value="">Tous les quartiers</option>
            {quartiers.map((q) => (
              <option key={q} value={q}>{q}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="carte">
        <h3 style={{ marginTop: 0 }}>Validation en masse</h3>
        <p className="etiquette">{enAttente.length} commande(s) en attente de validation. Cochez une ou plusieurs commandes, puis validez ou refusez-les ensemble.</p>
        <div className="rangee-actions" style={{ marginBottom: 12 }}>
          <button type="button" className="btn btn-secondaire btn-petit" onClick={toutCocher} disabled={enAttente.length === 0}>
            Tout cocher ({enAttente.length})
          </button>
          <button type="button" className="btn btn-secondaire btn-petit" onClick={() => setSelection([])} disabled={selection.length === 0}>
            Tout décocher
          </button>
        </div>
        <label>
          Motif de refus (si refus groupé)
          <select value={motifRefus} onChange={(e) => setMotifRefus(e.target.value)}>
            {MOTIFS_REFUS.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        </label>
        <div className="pile-actions">
          <button type="button" className="btn btn-primaire" onClick={validerSelection} disabled={!magasin.enLigne || selection.length === 0}>
            Valider la sélection ({selection.length})
          </button>
          {/* 0.9.4 : un refus est un refus — danger doux (contrat §4.1),
              pas un secondaire neutre. */}
          <button type="button" className="btn btn-danger-doux" onClick={refuserSelection} disabled={!magasin.enLigne || selection.length === 0}>
            Refuser la sélection ({selection.length})
          </button>
        </div>
        {message && <p style={{ marginTop: 12 }}><strong>{message}</strong></p>}
      </div>

      {filtrees.length === 0 && <p>Aucune commande ne correspond à ces filtres.</p>}
      {filtrees.map((c) => (
        <div className="carte admin-carte-commande" key={c.id}>
          <div className="ligne">
            <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              {c.statut === 'en_attente' && (
                <input
                  type="checkbox"
                  checked={selection.includes(c.id)}
                  onChange={() => basculerSelection(c.id)}
                  aria-label={`Cocher la commande ${c.id}`}
                  style={{ minHeight: 44, width: 44 }}
                />
              )}
              <strong>{c.id}</strong>
            </span>
            <span className={`pastille ${statutCommandeClasse(c.statut)}`}>{statutCommandeLabel(c.statut)}</span>
          </div>
          <p className="etiquette">{c.boutiqueNom} · {c.quartier} · {c.creeLe}</p>
          <p>{c.lignes.map((l) => `${l.quantite} × ${l.nom}`).join(', ')}</p>
          <div className="ligne"><span>Total</span><span className="total">{fcfa(c.total)}</span></div>
          <p className="etiquette">
            Paiement : {c.paiement === 'especes' ? 'Espèces à la livraison' : c.paiement === 'orange_money' ? 'Orange Money' : c.paiement === 'moov_money' ? 'Moov Money' : 'Wave'}
            {' · '}Grossiste : {c.grossiste} · Livreur : {c.livreur || 'Non assigné'}
          </p>
          {(c.statut === 'livree' || c.statut === 'en_route' || c.statut === 'confirmee') && (
            <p className="etiquette">Marge (EXEMPLE) : {fcfa(margeCommande(c))} (vente {fcfa(c.total)} − achat {fcfa(achatCommande(c))})</p>
          )}
          {c.statut === 'refusee' && admin.etat.motifRefus[c.id] && (
            <p className="etiquette">Motif du refus : {admin.etat.motifRefus[c.id]}</p>
          )}
          {c.statut === 'en_attente' && (
            <button type="button" className="btn btn-primaire" onClick={() => validerUne(c.id)}>
              Valider et préparer la livraison
            </button>
          )}
          {/* v0.9.0 (circuit livreur, D39) : préparation des colis, puis
              assignation au livreur — règles d'assignation (disponible,
              quartier, charge de la tournée) via livreursEligibles. */}
          {c.statut === 'confirmee' && (
            <button
              type="button"
              className="btn btn-secondaire"
              onClick={() => {
                const erreur = magasin.preparerCommande(c.id);
                setMessage(erreur ?? `Commande ${c.id} préparée — colis prêts au stock central, à assigner à un livreur.`);
              }}
            >
              Préparer la commande
            </button>
          )}
          {(c.statut === 'confirmee' || c.statut === 'preparee') && (
            <div style={{ marginTop: 8 }}>
              <label htmlFor={`jour-${c.id}`}>Jour de la tournée</label>
              {/* 0.9.4 : liste fermée (audit B §3.6) — plus de texte libre. */}
              <select
                id={`jour-${c.id}`}
                value={jourAssignation}
                onChange={(e) => setJourAssignation(e.target.value)}
              >
                {JOURS_LIVRAISON_EXEMPLE.map((j) => (
                  <option key={j} value={j}>{j}</option>
                ))}
              </select>
              <label htmlFor={`livreur-${c.id}`}>Assigner à un livreur (tournée {jourAssignation})</label>
              <select
                id={`livreur-${c.id}`}
                value={livreurChoisi[c.id] ?? livreursEligibles(LIVREURS_INFO, c.quartier, chargeParLivreur(commandes)).find((l) => l.eligible)?.nom ?? ''}
                onChange={(e) => setLivreurChoisi((anc) => ({ ...anc, [c.id]: e.target.value }))}
              >
                {livreursEligibles(LIVREURS_INFO, c.quartier, chargeParLivreur(commandes)).map((l) => (
                  <option key={l.nom} value={l.nom} disabled={!l.eligible}>
                    {l.nom} — {l.eligible ? l.raison : `non éligible : ${l.raison}`}
                  </option>
                ))}
              </select>
              <button
                type="button"
                className="btn btn-primaire"
                onClick={() => {
                  const livreur = livreurChoisi[c.id] ?? livreursEligibles(LIVREURS_INFO, c.quartier, chargeParLivreur(commandes)).find((l) => l.eligible)?.nom ?? '';
                  const erreur = magasin.assignerCommande(c.id, livreur, jourAssignation);
                  setMessage(erreur ?? `Commande ${c.id} assignée à ${livreur} — tournée ${jourAssignation}. Le livreur la reçoit dans sa file.`);
                }}
              >
                Assigner au livreur
              </button>
            </div>
          )}
          {c.statut === 'assignee' && (
            <button
              type="button"
              className="btn btn-secondaire"
              onClick={() => {
                const erreur = magasin.relancerCommande(c.id);
                setMessage(erreur ?? `Relance envoyée au livreur pour la commande ${c.id} — message dans le fil de la livraison.`);
              }}
            >
              Relancer le livreur (pas encore acceptée)
            </button>
          )}
          {c.statut === 'echec_livraison' && (
            <>
              <p className="etiquette">Échec de livraison{c.motifEchec ? ` — ${c.motifEchec}` : ''} — à replanifier.</p>
              <button
                type="button"
                className="btn btn-primaire"
                onClick={() => {
                  const erreur = magasin.replanifierCommande(c.id);
                  setMessage(erreur ?? `Commande ${c.id} replanifiée — retour en validation, à assigner de nouveau.`);
                }}
              >
                Replanifier la livraison
              </button>
            </>
          )}
          {(c.statut === 'assignee' || c.statut === 'acceptee' || c.statut === 'en_route' || c.statut === 'livree_partielle' || c.statut === 'echec_livraison') && (
            <div style={{ marginTop: 8 }}>
              <button
                type="button"
                className="btn btn-secondaire"
                onClick={() => setFilOuvert(filOuvert === c.id ? null : c.id)}
              >
                {filOuvert === c.id ? 'Masquer les messages' : 'Messages avec le livreur et le boutiquier'}
              </button>
              {filOuvert === c.id && (
                <div style={{ marginTop: 8 }}>
                  <FilMessages
                    messages={messagesPourCommande(magasin.etat.messagesLivraison, c.id)}
                    commandeId={c.id}
                    auteurRole="admin"
                    auteurNom="Admin"
                    onEnvoyer={(texte) => magasin.envoyerMessageLivraison(c.id, 'admin', 'Admin', texte)}
                    enLigne={magasin.enLigne}
                  />
                </div>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

/* --- Catalogue & prix admin (A04/A05) : brouillon, publication, journal -- */
export function PrixAdmin({
  magasin,
  ouvrirAjout,
  onAjoutOuvert,
  onAllouerStock,
}: {
  magasin: Magasin;
  /** Ouvrir le formulaire d'ajout dès le montage (raccourci du tableau de bord, 0.5.0). */
  ouvrirAjout?: boolean;
  /** Appelé une fois quand la demande d'ouverture a été consommée. */
  onAjoutOuvert?: () => void;
  /** « Allouer le stock de départ » (0.5.0) : ouvre la fiche de la boutique. */
  onAllouerStock?: (boutiqueId: string) => void;
}) {
  const admin = useAdmin();
  const [brouillons, setBrouillons] = useState<Record<string, { vente: string; achat: string }>>(() => {
    const init: Record<string, { vente: string; achat: string }> = {};
    PRODUITS.forEach((p) => {
      const b = admin.etat.brouillon[p.id] ?? { vente: p.prixVente, achat: p.prixAchat };
      init[p.id] = { vente: String(b.vente), achat: String(b.achat) };
    });
    return init;
  });
  const [validiteDu, setValiditeDu] = useState(admin.etat.validiteDu);
  const [validiteAu, setValiditeAu] = useState(admin.etat.validiteAu);
  const [message, setMessage] = useState<string | null>(null);
  const [messageValidite, setMessageValidite] = useState<string | null>(null);
  // v0.5.0 : liste compacte (une ligne par produit, détail à la demande).
  const [ouvert, setOuvert] = useState<string | null>(null);
  // Phase 2 : fiche en cours de modification, et message du catalogue.
  const [edition, setEdition] = useState<string | null>(null);
  const [messageCatalogue, setMessageCatalogue] = useState('');
  const [filtre, setFiltre] = useState('');
  const [categorieFiltre, setCategorieFiltre] = useState('');
  // 0.5.0 (A6) : « Voir comme » — ce que voit une boutique.
  const [voirComme, setVoirComme] = useState('');
  const categoriesCatalogue = Array.from(new Set(PRODUITS.map((p) => p.categorie)));
  const recherche = filtre.trim().toLowerCase();
  const produitsAffiches = PRODUITS.filter(
    (p) =>
      (!categorieFiltre || p.categorie === categorieFiltre) &&
      (!recherche || p.nom.toLowerCase().includes(recherche) || p.id.toLowerCase() === recherche) &&
      (!voirComme || estVisible(p, voirComme)),
  );

  function enregistrerBrouillon(id: string, vente: number, achat: number) {
    admin.mettreAJour({ brouillon: { ...admin.etat.brouillon, [id]: { vente, achat } } });
  }

  function ajuster(id: string, delta: number) {
    const courant = parseInt(brouillons[id]?.vente ?? '0', 10);
    const base = Number.isFinite(courant) ? courant : PRODUITS.find((p) => p.id === id)?.prixVente ?? 0;
    const nouveau = Math.max(1000, base + delta);
    const achat = parseInt(brouillons[id]?.achat ?? '0', 10) || 0;
    setBrouillons((b) => ({ ...b, [id]: { vente: String(nouveau), achat: String(achat) } }));
    enregistrerBrouillon(id, nouveau, achat);
  }

  function saisir(id: string, champ: 'vente' | 'achat', valeur: string) {
    setBrouillons((b) => ({ ...b, [id]: { ...b[id], [champ]: valeur } }));
  }

  function validerSaisie(id: string) {
    const vente = parseInt(brouillons[id]?.vente ?? '', 10);
    const achat = parseInt(brouillons[id]?.achat ?? '', 10);
    const ref = PRODUITS.find((p) => p.id === id);
    const venteOk = Number.isFinite(vente) && vente >= 1000 ? vente : ref?.prixVente ?? 0;
    const achatOk = Number.isFinite(achat) && achat >= 0 ? achat : ref?.prixAchat ?? 0;
    setBrouillons((b) => ({ ...b, [id]: { vente: String(venteOk), achat: String(achatOk) } }));
    enregistrerBrouillon(id, venteOk, achatOk);
  }

  function basculerRupture(id: string) {
    if (!magasin.enLigne) {
      setMessage('Connexion internet requise — le marquage de rupture ne se fait pas hors ligne.');
      return;
    }
    const rupture = { ...admin.etat.rupture, [id]: !admin.etat.rupture[id] };
    admin.mettreAJour({ rupture });
    const produit = PRODUITS.find((p) => p.id === id);
    magasin.enregistrerAction(
      'Rupture',
      `${produit?.nom ?? id} : ${rupture[id] ? 'marqué en rupture' : 'remis en stock'}`,
    );
  }

  function dupliquer() {
    const copies: Record<string, { vente: string; achat: string }> = {};
    PRODUITS.forEach((p) => {
      const pub = admin.etat.publie[p.id] ?? { vente: p.prixVente, achat: p.prixAchat };
      copies[p.id] = { vente: String(pub.vente), achat: String(pub.achat) };
    });
    setBrouillons(copies);
    admin.mettreAJour({ brouillon: admin.etat.publie });
    setMessage('Brouillon dupliqué depuis la liste publiée.');
  }

  function publier() {
    if (!magasin.enLigne) {
      setMessage('Connexion internet requise — la publication ne se fait pas hors ligne.');
      return;
    }
    const publie: Record<string, { vente: number; achat: number }> = {};
    let modifies = 0;
    for (const p of PRODUITS) {
      const vente = parseInt(brouillons[p.id]?.vente ?? '', 10);
      const achat = parseInt(brouillons[p.id]?.achat ?? '', 10);
      if (!Number.isFinite(vente) || vente < 1000) {
        setMessage(`Prix invalide pour ${p.nom} : le prix de vente doit être d’au moins 1 000 FCFA.`);
        return;
      }
      if (!Number.isFinite(achat) || achat < 0 || achat >= vente) {
        setMessage(`Prix invalide pour ${p.nom} : le prix d’achat doit être inférieur au prix de vente.`);
        return;
      }
      publie[p.id] = { vente, achat };
      const ancien = admin.etat.publie[p.id];
      if (!ancien || ancien.vente !== vente || ancien.achat !== achat) modifies += 1;
    }
    const semaine = `${validiteDu} → ${validiteAu}`;
    const entree = {
      id: `PUB-${Date.now()}`,
      semaine,
      publieLe: 'Aujourd’hui',
      note: `Liste publiée — ${modifies} prix modifié(s), ${PRODUITS.length} références (EXEMPLE)`,
    };
    admin.mettreAJour({ publie, journalPrix: [entree, ...admin.etat.journalPrix] });
    setMessage(`Liste publiée — ${modifies} prix modifié(s). C’est désormais cette liste que voient les boutiquiers (valable du ${validiteDu} au ${validiteAu}).`);
    magasin.enregistrerAction('Publication liste de prix', `Liste publiée (${semaine}) — ${modifies} prix modifié(s)`);
  }

  function modifierValidite() {
    if (!validiteDu.trim() || !validiteAu.trim()) {
      setMessageValidite('Indiquez les deux dates de validité.');
      return;
    }
    admin.mettreAJour({ validiteDu: validiteDu.trim(), validiteAu: validiteAu.trim() });
    setMessageValidite(`Validité modifiée : du ${validiteDu.trim()} au ${validiteAu.trim()}.`);
  }

  const apercu = PRODUITS.map((p) => {
    const pub = admin.etat.publie[p.id] ?? { vente: p.prixVente, achat: p.prixAchat };
    return `${p.nom} ${fcfa(pub.vente)}`;
  }).join(' · ');

  return (
    <div className="page espace-admin">
      <Synchro magasin={magasin} />
      <h1>Catalogue &amp; prix</h1>
      <BandeauExemple />
      <AjoutProduitAdmin
        magasin={magasin}
        admin={admin}
        ouvertInitial={ouvrirAjout}
        onOuvertInitialConsomme={onAjoutOuvert}
        onAllouerStock={onAllouerStock}
        onAjoute={(p) => {
          setBrouillons((b) => ({ ...b, [p.id]: { vente: String(p.prixVente), achat: String(p.prixAchat) } }));
          admin.mettreAJour({
            brouillon: { ...admin.etat.brouillon, [p.id]: { vente: p.prixVente, achat: p.prixAchat } },
            publie: { ...admin.etat.publie, [p.id]: { vente: p.prixVente, achat: p.prixAchat } },
          });
          setOuvert(p.id);
          setFiltre('');
          setCategorieFiltre('');
        }}
      />

      <p className="etiquette">
        Les boutons ±500 F et la saisie ne modifient que le <strong>brouillon</strong>.
        Seule la publication rend les prix visibles par le boutiquier — et elle
        est journalisée. Les prix d’achat ne sont visibles que par l’admin.
      </p>

      <div className="carte">
        <h3 style={{ marginTop: 0 }}>Dates de validité de la liste ({LISTE_PRIX.id})</h3>
        <label>
          Du
          <input type="date" value={dateAffichageVersISO(validiteDu)} onChange={(e) => setValiditeDu(dateISOversAffichage(e.target.value))} />
        </label>
        <label>
          Au
          <input type="date" value={dateAffichageVersISO(validiteAu)} onChange={(e) => setValiditeAu(dateISOversAffichage(e.target.value))} />
        </label>
        <button type="button" className="btn btn-secondaire" onClick={modifierValidite}>
          Modifier la validité
        </button>
        {messageValidite && <p style={{ marginTop: 12 }}><strong>{messageValidite}</strong></p>}
        <p className="etiquette">Aucun prix sans sa date de validité (règle CDC n° 6). Chaque prix publié porte ces dates.</p>
      </div>

      <div className="bandeau-info" style={{ border: '1px solid #14532d' }}>
        <p><strong>Aperçu « vu par le boutiquier »</strong> — valable du {admin.etat.validiteDu} au {admin.etat.validiteAu}</p>
        <p>{apercu}</p>
        <p className="etiquette">Le boutiquier voit les noms et les prix de vente, sans prix d’achat ni marge.</p>
      </div>

      <div className="pile-actions" style={{ marginBottom: 12 }}>
        <button type="button" className="btn btn-primaire" disabled={!magasin.enLigne} onClick={publier}>
          Publier la liste de la semaine
        </button>
        <button type="button" className="btn btn-secondaire" onClick={dupliquer}>
          Dupliquer la semaine précédente
        </button>
      </div>
      {message && (
        <div className="bandeau-info"><strong>{message}</strong></div>
      )}

      <div className="filtres-catalogue">
        <input
          type="search"
          placeholder="Chercher un produit…"
          aria-label="Chercher un produit"
          value={filtre}
          onChange={(e) => setFiltre(e.target.value)}
        />
        <div className="puces" role="group" aria-label="Filtrer par type">
          <button type="button" className={categorieFiltre === '' ? 'puce active' : 'puce'} onClick={() => setCategorieFiltre('')}>
            Tous ({PRODUITS.length})
          </button>
          {categoriesCatalogue.map((c) => (
            <button
              key={c}
              type="button"
              className={categorieFiltre === c ? 'puce active' : 'puce'}
              onClick={() => setCategorieFiltre(c)}
            >
              {c}
            </button>
          ))}
        </div>
        {/* 0.5.0 (A6) : « Voir comme » — ce que voit une boutique. */}
        <div className="puces" role="group" aria-label="Voir comme la boutique">
          <button type="button" className={voirComme === '' ? 'puce active' : 'puce'} onClick={() => setVoirComme('')}>
            Toutes les boutiques
          </button>
          {magasin.boutiques.map((b) => (
            <button
              key={b.id}
              type="button"
              className={voirComme === b.id ? 'puce active' : 'puce'}
              onClick={() => setVoirComme(b.id)}
            >
              {b.nom.replace('Boutique Exemple ', '')}
            </button>
          ))}
        </div>
      </div>

      {messageCatalogue && (
        <p className="message-ok" role="status">{messageCatalogue}</p>
      )}
      <div className="liste-catalogue">
      {produitsAffiches.map((p) => {
        const brouillon = brouillons[p.id] ?? { vente: String(p.prixVente), achat: String(p.prixAchat) };
        const publie = admin.etat.publie[p.id] ?? { vente: p.prixVente, achat: p.prixAchat };
        const venteNum = parseInt(brouillon.vente, 10);
        const achatNum = parseInt(brouillon.achat, 10);
        const marge = Number.isFinite(venteNum) && Number.isFinite(achatNum) ? venteNum - achatNum : 0;
        const enRupture = !p.enStock || admin.etat.rupture[p.id] === true;
        const modifie = Number.isFinite(venteNum) && (venteNum !== publie.vente || achatNum !== publie.achat);
        const estOuvert = ouvert === p.id;
        // v0.9.1 (D44) : remise en vigueur sur le prix publié — pastille
        // et prix barré sur la carte produit.
        const promo = promotionApplicable(admin.etat.promotions, p.id, publie.vente);
        const prixRemise = promo ? prixAvecPromotion(publie.vente, promo).prixFinal : publie.vente;
        return (
          <div className={`carte ligne-catalogue${estOuvert ? ' ouverte' : ''}`} key={p.id}>
            <button
              type="button"
              className="entete-ligne-catalogue"
              aria-expanded={estOuvert}
              onClick={() => setOuvert(estOuvert ? null : p.id)}
            >
              <img src={p.image} alt="" />
              <span className="corps">
                <strong>{p.nom}</strong>
                <span className="etiquette">{p.categorie} · {p.formatLivraison} · {p.id}</span>
                <span className="pastilles">
                  <PorteeProduit produit={p} boutiques={magasin.boutiques} />
                  {p.ajouteParAdmin && <span className="pastille pastille-gris">Ajouté par l’admin</span>}
                  {enRupture && <span className="pastille pastille-rouge">Rupture</span>}
                  {modifie && <span className="pastille pastille-ambre">Brouillon modifié</span>}
                  {promo && <span className="pastille pastille-ok">Promo {libellePromotion(promo)}</span>}
                </span>
              </span>
              <span className="prix-ligne">
                {/* Carte produit v3 (0.9.2, D45) : prix final d'abord, prix
                    barré ensuite — même ordre que la tuile boutiquier. */}
                {promo ? (
                  <strong>{fcfa(prixRemise)}<s>{fcfa(publie.vente)}</s></strong>
                ) : (
                  <strong>{fcfa(publie.vente)}</strong>
                )}
                <span className="etiquette">marge {fcfa(publie.vente - publie.achat)}</span>
              </span>
            </button>
            {estOuvert && (
              <div className="detail-ligne-catalogue">
                <div className="deux-colonnes">
                  <label>
                    Prix de vente — brouillon
                    <input
                      type="number"
                      min={1000}
                      step={100}
                      value={brouillon.vente}
                      onChange={(e) => saisir(p.id, 'vente', e.target.value)}
                      onBlur={() => validerSaisie(p.id)}
                    />
                  </label>
                  <label>
                    Prix d’achat — admin seul
                    <input
                      type="number"
                      min={0}
                      step={100}
                      value={brouillon.achat}
                      onChange={(e) => saisir(p.id, 'achat', e.target.value)}
                      onBlur={() => validerSaisie(p.id)}
                    />
                  </label>
                </div>
                <p>Marge du brouillon : <strong>{fcfa(marge)}</strong> · publiée : {fcfa(publie.vente - publie.achat)}</p>
                <div className="rangee-actions">
                  <button type="button" className="btn btn-secondaire btn-petit" onClick={() => ajuster(p.id, -500)}>−500 F</button>
                  <button type="button" className="btn btn-secondaire btn-petit" onClick={() => ajuster(p.id, 500)}>+500 F</button>
                  <button
                    type="button"
                    className="btn btn-secondaire btn-petit"
                    disabled={!magasin.enLigne}
                    onClick={() => basculerRupture(p.id)}
                  >
                    {enRupture ? 'Remettre en stock' : 'Marquer en rupture'}
                  </button>
                </div>
                {edition === p.id ? (
                  <ModifierProduitAdmin
                    magasin={magasin}
                    admin={admin}
                    produit={p}
                    onFini={(m) => {
                      setEdition(null);
                      if (m) setMessageCatalogue(m);
                    }}
                  />
                ) : (
                  <div className="rangee-actions">
                    <button type="button" className="btn btn-secondaire btn-petit" onClick={() => setEdition(p.id)}>
                      Modifier la fiche
                    </button>
                    <RetraitProduitAdmin
                      magasin={magasin}
                      produit={p}
                      onRetire={(m) => {
                        setOuvert(null);
                        setMessageCatalogue(m);
                      }}
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
      {produitsAffiches.length === 0 && <p className="etiquette">Aucun produit ne correspond.</p>}
      </div>

      <ProduitsRetiresAdmin magasin={magasin} onRemis={setMessageCatalogue} />

      <h2>Journal des publications</h2>
      {admin.etat.journalPrix.map((h) => (
        <div className="carte" key={h.id}>
          <p><strong>Semaine {h.semaine}</strong> — publiée le {h.publieLe}</p>
          <p className="etiquette">{h.note}</p>
        </div>
      ))}
    </div>
  );
}

/* --- Tournées admin (A06/A07) : création + bon par tournée ---------------- */
export function TourneesAdmin({ magasin }: { magasin: Magasin }) {
  const admin = useAdmin();
  const commandes = fusionnerCommandes(magasin.etat.commandes, admin.etat);
  const [livreur, setLivreur] = useState(LIVREURS_EXEMPLE[0]);
  const [grossiste, setGrossiste] = useState(GROSSISTES_EXEMPLE[0]);
  const [jour, setJour] = useState(JOURS_LIVRAISON_EXEMPLE[0]);
  const [selection, setSelection] = useState<string[]>(() =>
    commandes.filter((c) => c.statut === 'confirmee').map((c) => c.id),
  );
  const [ordre, setOrdre] = useState<string[]>(() =>
    commandes.filter((c) => c.statut === 'confirmee').map((c) => c.id),
  );
  const [message, setMessage] = useState<string | null>(null);

  const enAttente = commandes.filter((c) => c.statut === 'en_attente');
  const eligibles = commandes.filter(
    (c) => (c.statut === 'confirmee' || c.statut === 'en_route') && !admin.etat.affectations[c.id],
  );
  const totalEncaisser = TOURNEE.arrets.reduce((s, a) => s + a.montant, 0);

  function basculerCommande(id: string) {
    setSelection((s) => {
      const next = s.includes(id) ? s.filter((x) => x !== id) : [...s, id];
      setOrdre((o) => {
        const base = o.filter((x) => next.includes(x));
        next.forEach((x) => {
          if (!base.includes(x)) base.push(x);
        });
        return base;
      });
      return next;
    });
  }

  function deplacer(id: string, direction: -1 | 1) {
    setOrdre((o) => {
      const index = o.indexOf(id);
      const cible = index + direction;
      if (index < 0 || cible < 0 || cible >= o.length) return o;
      const copie = [...o];
      const [retire] = copie.splice(index, 1);
      copie.splice(cible, 0, retire);
      return copie;
    });
  }

  function creerTournee() {
    if (!magasin.enLigne) {
      setMessage('Connexion internet requise — la création de tournée ne se fait pas hors ligne.');
      return;
    }
    const ids = ordre.filter((id) => selection.includes(id));
    if (ids.length === 0) {
      setMessage('Aucune commande sélectionnée — cochez au moins une commande validée.');
      return;
    }
    const arrets: ArretTournee[] = ids.map((id) => {
      const c = commandes.find((x) => x.id === id);
      return {
        commandeId: id,
        boutiqueNom: c?.boutiqueNom ?? id,
        quartier: c?.quartier ?? '',
        montant: c?.total ?? 0,
        lignes: (c?.lignes ?? []).map((l) => ({ produitId: l.produitId, nom: l.nom, quantite: l.quantite })),
      };
    });
    const total = arrets.reduce((s, a) => s + a.montant, 0);
    const idTournee = `T-${admin.etat.prochaineTournee}`;
    const tournee: TourneeCreee = { id: idTournee, jour, livreur, grossiste, arrets, total };
    const affectations = { ...admin.etat.affectations };
    ids.forEach((id) => {
      affectations[id] = idTournee;
    });
    admin.mettreAJour({
      tournees: [...admin.etat.tournees, tournee],
      affectations,
      prochaineTournee: admin.etat.prochaineTournee + 1,
    });
    setSelection([]);
    setOrdre([]);
    setMessage(`Tournée ${idTournee} créée — ${ids.length} arrêt(s), ${jour}, livreur ${livreur}, grossiste ${grossiste}, total à encaisser ${fcfa(total)}.`);
    magasin.enregistrerAction('Création tournée', `Tournée ${idTournee} créée (${ids.length} arrêt(s), ${jour})`);
  }

  /** Quantités recommandées pour une boutique (ruptures d'abord, A18). */
  function recommandations(boutiqueId: string): { nom: string; quantite: number; detail: string }[] {
    return PRODUITS.map((p) => {
      const stock = stockDeclare(boutiqueId, p);
      if (stock === null) return null; // Aucun stock déclaré : pas de recommandation inventée.
      const reco = quantiteRecommandee(boutiqueId, p, stock);
      if (reco <= 0) return null;
      return {
        nom: p.nom,
        quantite: reco,
        detail: `stock ${stock} · ${Math.floor(joursRestants(p, stock))} jour(s) restant(s) — couvrir ${REGLES.couvertureJours} jours`,
      };
    }).filter((r): r is { nom: string; quantite: number; detail: string } => r !== null);
  }

  return (
    <div className="page espace-admin">
      <Synchro magasin={magasin} />
      <h1>Tournées</h1>
      <p className="etiquette">Données EXEMPLE — jour de livraison : {REGLES.jourLivraison}.</p>

      <div className="carte">
        <h3 style={{ marginTop: 0 }}>Tournée du {TOURNEE.jour} (EXEMPLE)</h3>
        <p>Quartier : {TOURNEE.quartier}</p>
        <p>Livreur : {TOURNEE.livreur} · Grossiste : {TOURNEE.grossiste}</p>
        <p>Arrêts : {TOURNEE.arrets.length} · À encaisser : <strong>{fcfa(totalEncaisser)}</strong></p>
        <ul className="liste-simple">
          {TOURNEE.arrets.map((a) => (
            <li key={a.commandeId}>
              <div className="ligne">
                <span>{a.boutiqueNom} ({a.quartier})</span>
                <strong>{fcfa(a.montant)}</strong>
              </div>
              <div className="etiquette">Commande {a.commandeId}</div>
            </li>
          ))}
        </ul>
      </div>

      <div className="carte">
        <h3 style={{ marginTop: 0 }}>Créer une tournée (A06)</h3>
        <p className="etiquette">
          Regroupe les commandes validées. {enAttente.length > 0 && `${enAttente.length} commande(s) en attente doivent d’abord être validée(s) (onglet Commandes).`}
        </p>
        <label>
          Livreur (choix dans la liste)
          <select value={livreur} onChange={(e) => setLivreur(e.target.value)}>
            {LIVREURS_EXEMPLE.map((l) => (
              <option key={l} value={l}>{l}</option>
            ))}
          </select>
        </label>
        <label>
          Grossiste (choix dans la liste)
          <select value={grossiste} onChange={(e) => setGrossiste(e.target.value)}>
            {GROSSISTES_EXEMPLE.map((g) => (
              <option key={g} value={g}>{g}</option>
            ))}
          </select>
        </label>
        <label>
          Jour de livraison
          <select value={jour} onChange={(e) => setJour(e.target.value)}>
            {JOURS_LIVRAISON_EXEMPLE.map((j) => (
              <option key={j} value={j}>{j}</option>
            ))}
          </select>
        </label>

        <h3>Commandes validées à regrouper</h3>
        {eligibles.length === 0 && <p>Aucune commande validée disponible — tout est déjà en tournée ou en attente de validation.</p>}
        {eligibles.map((c) => (
          <div className="carte" key={c.id} style={{ marginBottom: 8 }}>
            <div className="ligne">
              <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <input
                  type="checkbox"
                  checked={selection.includes(c.id)}
                  onChange={() => basculerCommande(c.id)}
                  aria-label={`Inclure la commande ${c.id} dans la tournée`}
                  style={{ minHeight: 44, width: 44 }}
                />
                <strong>{c.id}</strong>
              </span>
              <span className={`pastille ${statutCommandeClasse(c.statut)}`}>{statutCommandeLabel(c.statut)}</span>
            </div>
            <p className="etiquette">{c.boutiqueNom} · {c.quartier} · {fcfa(c.total)}</p>
            <p className="etiquette">{c.lignes.map((l) => `${l.quantite} × ${l.nom}`).join(', ')}</p>
            {selection.includes(c.id) && (
              <div>
                <p><strong>Quantités recommandées pour cette boutique :</strong></p>
                {recommandations(c.boutiqueId).length === 0 ? (
                  <p className="etiquette">Stock suffisant — aucune quantité recommandée.</p>
                ) : (
                  <ul className="liste-simple">
                    {recommandations(c.boutiqueId).map((r) => (
                      <li key={r.nom}>
                        <div className="ligne"><span>{r.nom}</span><strong>+{r.quantite}</strong></div>
                        <div className="etiquette">{r.detail}</div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        ))}

        {selection.length > 0 && (
          <div>
            <h3>Ordre des arrêts</h3>
            <p className="etiquette">L’ordre ci-dessous est l’ordre de passage du livreur. Utilisez les flèches pour le changer.</p>
            <ol>
              {ordre.filter((id) => selection.includes(id)).map((id, index, liste) => {
                const c = commandes.find((x) => x.id === id);
                return (
                  <li key={id} style={{ marginBottom: 8 }}>
                    <div className="ligne">
                      <span>{c?.boutiqueNom ?? id} ({c?.quartier ?? ''})</span>
                      <span style={{ display: 'flex', gap: 4 }}>
                        <button type="button" className="btn btn-secondaire btn-petit" disabled={index === 0} onClick={() => deplacer(id, -1)} aria-label="Monter cet arrêt"><Icone nom="chevron-haut" taille={20} /></button>
                        <button type="button" className="btn btn-secondaire btn-petit" disabled={index === liste.length - 1} onClick={() => deplacer(id, 1)} aria-label="Descendre cet arrêt"><Icone nom="chevron-bas" taille={20} /></button>
                      </span>
                    </div>
                  </li>
                );
              })}
            </ol>
          </div>
        )}

        <button type="button" className="btn btn-primaire" disabled={!magasin.enLigne} onClick={creerTournee}>
          Créer la tournée avec {selection.length} commande(s)
        </button>
        {message && <p style={{ marginTop: 12 }}><strong>{message}</strong></p>}
      </div>

      <h2>Tournées créées</h2>
      {admin.etat.tournees.length === 0 && <p>Aucune tournée créée pour l’instant.</p>}
      {admin.etat.tournees.map((t) => {
        const bon = new Map<string, { nom: string; quantite: number }>();
        t.arrets.forEach((a) => {
          a.lignes.forEach((l) => {
            const e = bon.get(l.produitId) ?? { nom: l.nom, quantite: 0 };
            e.quantite += l.quantite;
            bon.set(l.produitId, e);
          });
        });
        return (
          <div className="carte" key={t.id}>
            <div className="ligne"><strong>Tournée {t.id} — {t.jour}</strong><span className="total">{fcfa(t.total)}</span></div>
            <p className="etiquette">Livreur : {t.livreur} · Grossiste : {t.grossiste} · {t.arrets.length} arrêt(s)</p>
            <ol>
              {t.arrets.map((a) => (
                <li key={a.commandeId} style={{ marginBottom: 8 }}>
                  <div className="ligne"><span>{a.boutiqueNom} ({a.quartier})</span><strong>{fcfa(a.montant)}</strong></div>
                  <div className="etiquette">Commande {a.commandeId} — {a.lignes.map((l) => `${l.quantite} × ${l.nom}`).join(', ')}</div>
                </li>
              ))}
            </ol>
            <h3>Bon de préparation de cette tournée</h3>
            {bon.size === 0 ? (
              <p className="etiquette">Rien à acheter.</p>
            ) : (
              <ul className="liste-simple">
                {[...bon.values()].map((l) => (
                  <li key={l.nom}><div className="ligne"><span>{l.nom}</span><strong>× {l.quantite}</strong></div></li>
                ))}
              </ul>
            )}
          </div>
        );
      })}
    </div>
  );
}

/* --- Boutiques admin (A08/A09) : liste + fiche boutique ------------------- */
export function BoutiquesAdmin({
  magasin,
  boutiqueInitiale,
  ouvrirAllocation,
  onIntentConsomme,
}: {
  magasin: Magasin;
  /** Fiche à ouvrir dès le montage (« Allouer le stock de départ », 0.5.0). */
  boutiqueInitiale?: string | null;
  /** Ouvrir le formulaire d'allocation de la fiche dès le montage. */
  ouvrirAllocation?: boolean;
  /** Appelé une fois quand la demande a été consommée. */
  onIntentConsomme?: () => void;
}) {
  const admin = useAdmin();
  const commandes = fusionnerCommandes(magasin.etat.commandes, admin.etat);
  const [selectionnee, setSelectionnee] = useState<string | null>(boutiqueInitiale ?? null);
  // 0.5.0 : la demande d'ouverture ne vaut qu'une fois (au montage).
  useEffect(() => {
    if (boutiqueInitiale) onIntentConsomme?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [message, setMessage] = useState<string | null>(null);
  const [creationOuverte, setCreationOuverte] = useState(false);

  function approuver(boutiqueId: string) {
    if (!magasin.enLigne) {
      setMessage('Connexion internet requise — l’approbation ne se fait pas hors ligne.');
      return;
    }
    admin.mettreAJour({ boutiquesApprouvees: [...admin.etat.boutiquesApprouvees, boutiqueId] });
    // v0.9.3 (D46) : l'approbation intègre la boutique — son statut passe
    // à « active », sinon le boutiquier resterait bloqué à la connexion
    // (« en attente d'affiliation ») malgré l'approbation.
    magasin.integrerBoutique(boutiqueId);
    const b = magasin.boutiques.find((x) => x.id === boutiqueId);
    setMessage(`${b?.nom ?? boutiqueId} approuvée et intégrée (aucun crédit-stock accordé — Phase 3, décision à confirmer par Issa).`);
    magasin.enregistrerAction('Approbation boutique', `${b?.nom ?? boutiqueId} approuvée et intégrée`);
  }

  function planifierVisite(boutiqueId: string) {
    if (!magasin.enLigne) {
      setMessage('Connexion internet requise — la planification de visite ne se fait pas hors ligne.');
      return;
    }
    const b = magasin.boutiques.find((x) => x.id === boutiqueId);
    if (!b) return;
    const visite: Visite = {
      id: `V${Date.now()}`,
      boutiqueId: b.id,
      boutiqueNom: b.nom,
      quartier: b.quartier,
      motif: 'Visite de suivi planifiée par l’admin',
      statut: 'a_faire',
    };
    admin.mettreAJour({ visitesPlanifiees: [visite, ...admin.etat.visitesPlanifiees] });
    setMessage(`Visite de suivi planifiée pour ${b.nom} (animateur du quartier ${b.quartier}).`);
    magasin.enregistrerAction('Visite planifiée', `Visite de suivi planifiée pour ${b.nom}`);
  }

  if (selectionnee) {
    const b = magasin.boutiques.find((x) => x.id === selectionnee);
    if (!b) {
      setSelectionnee(null);
      return null;
    }
    const statut = statutBoutique(b, admin);
    const visites = [
      ...magasin.visites.filter((v) => v.boutiqueId === b.id),
      ...admin.etat.visitesPlanifiees.filter((v) => v.boutiqueId === b.id),
    ];
    const diagnostics = DIAGNOSTICS_GRAINE.filter((d) => d.boutiqueId === b.id);
    const commandesBoutique = commandes.filter((c) => c.boutiqueId === b.id);
    const manques = manquesStockBoutique(b.id);
    const stockDeclareInfo = STOCKS_DECLARES[b.id];
    return (
      <div className="page espace-admin">
        <Synchro magasin={magasin} />
        <button type="button" className="btn btn-secondaire" onClick={() => { setSelectionnee(null); setMessage(null); }}>
          <span className="icone-texte"><Icone nom="fleche-gauche" taille={18} /> Retour à la liste des boutiques</span>
        </button>
        <h1 style={{ marginTop: 16 }}>Fiche boutique — {b.nom}</h1>
        <p className="etiquette">Données EXEMPLE — aucune donnée réelle.</p>
        <RegleConfidentialite />
        {message && <div className="bandeau-info"><strong>{message}</strong></div>}

        <div className="carte">
          <h3 style={{ marginTop: 0 }}>Conditions de la boutique</h3>
          <div className="ligne"><span>Statut</span><strong>{statut === 'active' ? 'Active' : 'En attente'}</strong></div>
          <div className="ligne"><span>Quartier</span><span>{b.quartier}</span></div>
          <div className="ligne"><span>Gérant(e)</span><span>{b.gerant}</span></div>
          <div className="ligne"><span>Téléphone</span><span>{b.telephone}</span></div>
          <div className="ligne"><span>RCCM</span><span>{b.rccm}</span></div>
          <div className="ligne"><span>Capacité</span><span>{b.capacite}</span></div>
          {stockDeclareInfo && (
            <p className="etiquette">
              Stock déclaré : dernière mise à jour {stockDeclareInfo.maj}
              {stockDeclareInfo.joursDepuisMaj > 7 ? ' — À vérifier (plus de 7 jours sans mise à jour)' : ''}.
            </p>
          )}
          {statut === 'en_attente' && (
            <button type="button" className="btn btn-primaire" disabled={!magasin.enLigne} onClick={() => approuver(b.id)}>
              Approuver et intégrer
            </button>
          )}
        </div>

        <MoyenDefautFicheAdmin magasin={magasin} boutique={b} />

        <CarteBoutiqueAdmin boutique={b} magasin={magasin} admin={admin} commandes={commandes} ouvrirAllocationInitial={ouvrirAllocation ?? false} />

        <div className="carte">
          <h3 style={{ marginTop: 0 }}>Ce qui lui manque</h3>
          {diagnostics.length === 0 && manques.length === 0 && <p>Rien de signalé pour l’instant.</p>}
          {diagnostics.map((d) => (
            <div key={d.id} style={{ marginBottom: 8 }}>
              <p><strong>Diagnostic du {d.date} ({d.animateur})</strong></p>
              <ul>
                {d.manques.map((m) => (<li key={m}>{m}</li>))}
              </ul>
              {d.note && <p className="etiquette">{d.note}</p>}
            </div>
          ))}
          {manques.length > 0 && (
            <div>
              <p><strong>Stock déclaré (quantités seulement) :</strong></p>
              <ul>
                {manques.map((m) => (<li key={m.nom}><strong>{m.nom}</strong> — {m.detail}</li>))}
              </ul>
            </div>
          )}
        </div>

        <div className="carte">
          <h3 style={{ marginTop: 0 }}>Historique des visites de l’animateur</h3>
          {visites.length === 0 && <p>Aucune visite enregistrée.</p>}
          <ul className="liste-simple">
            {visites.map((v) => (
              <li key={v.id}>
                <div className="ligne">
                  <span>{v.motif}</span>
                  <span className={`pastille ${v.statut === 'faite' ? 'pastille-ok' : 'pastille-ambre'}`}>
                    {v.statut === 'faite' ? 'Faite' : 'À faire'}
                  </span>
                </div>
                <div className="etiquette">{v.quartier}</div>
              </li>
            ))}
          </ul>
          <button type="button" className="btn btn-secondaire" disabled={!magasin.enLigne} onClick={() => planifierVisite(b.id)}>
            Planifier une visite de suivi
          </button>
        </div>

        <div className="carte">
          <h3 style={{ marginTop: 0 }}>Historique des commandes</h3>
          {commandesBoutique.length === 0 && <p>Aucune commande.</p>}
          <ul className="liste-simple">
            {commandesBoutique.map((c) => (
              <li key={c.id}>
                <div className="ligne">
                  <span>{c.id} — {c.creeLe}</span>
                  <span className={`pastille ${statutCommandeClasse(c.statut)}`}>{statutCommandeLabel(c.statut)}</span>
                </div>
                <div className="etiquette">{c.lignes.map((l) => `${l.quantite} × ${l.nom}`).join(', ')}</div>
                <div className="ligne"><span>Total</span><strong>{fcfa(c.total)}</strong></div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    );
  }

  return (
    <div className="page espace-admin">
      <Synchro magasin={magasin} />
      <h1>Boutiques affiliées</h1>
      <p className="etiquette">Données EXEMPLE — aucune donnée réelle.</p>
      <RegleConfidentialite />
      {message && <div className="bandeau-info"><strong>{message}</strong></div>}
      <button type="button" className="btn btn-primaire" onClick={() => setCreationOuverte(!creationOuverte)}>
        {creationOuverte ? 'Fermer le formulaire' : 'Créer un compte boutiquier'}
      </button>
      {creationOuverte && <CreationBoutiquierAdmin magasin={magasin} />}
      <StockTempsReelAdmin
        magasin={magasin}
        infos={(b) => {
          const statut = statutBoutique(b, admin);
          return (
            <p className="etiquette">
              <span className={`pastille ${statut === 'active' ? 'pastille-ok' : 'pastille-ambre'}`}>
                {statut === 'active' ? 'Active' : 'En attente'}
              </span>{' '}
              {b.gerant} · Commandes : {commandes.filter((c) => c.boutiqueId === b.id).length}
            </p>
          );
        }}
        actions={(b) => (
          <>
            {/* 0.9.4 : une seule primaire par carte — « Voir la fiche » est
                secondaire, « Approuver » seul est primaire. */}
            <button type="button" className="btn btn-secondaire btn-petit" onClick={() => setSelectionnee(b.id)}>
              Voir la fiche boutique
            </button>
            {statutBoutique(b, admin) === 'en_attente' && (
              <button type="button" className="btn btn-primaire btn-petit" disabled={!magasin.enLigne} onClick={() => approuver(b.id)}>
                Approuver et intégrer
              </button>
            )}
          </>
        )}
      />
    </div>
  );
}

/* --- Création d'un compte boutiquier (v0.9.1, D41) --------------------------
   L'admin crée le compte : boutique + gérant + téléphone (connexion) +
   quartier + repère, et choisit le moyen de paiement par défaut du
   boutiquier — obligatoire, « Espèces » proposé par défaut. Le moyen
   choisi est enregistré sous forme masquée uniquement (le numéro saisi
   sert à construire le libellé masqué, puis il est jeté). La boutique
   naît « en attente » : l'admin l'approuve ensuite, et le boutiquier se
   connecte avec son numéro et le code 1234 (démo). */
const TYPES_DEFAUT: { id: TypeMoyenDefaut; label: string }[] = [
  { id: 'especes', label: 'Espèces' },
  { id: 'orange_money', label: 'Orange Money' },
  { id: 'moov_money', label: 'Moov Money' },
  { id: 'wave', label: 'Wave' },
  { id: 'carte_bancaire', label: 'Carte bancaire' },
];

const RESEAUX_CARTE = ['Visa', 'Mastercard', 'Autre carte'] as const;

export function CreationBoutiquierAdmin({ magasin }: { magasin: Magasin }) {
  const [nom, setNom] = useState('');
  const [gerant, setGerant] = useState('');
  const [telephone, setTelephone] = useState('');
  const [quartier, setQuartier] = useState('');
  const [adresse, setAdresse] = useState('');
  const [rccm, setRccm] = useState('');
  const [capacite, setCapacite] = useState('');
  const [typeDefaut, setTypeDefaut] = useState<TypeMoyenDefaut>('especes');
  const [referenceDefaut, setReferenceDefaut] = useState('');
  const [reseauCarte, setReseauCarte] = useState<string>('Visa');
  const [titulaireCarte, setTitulaireCarte] = useState('');
  const [message, setMessage] = useState('');
  const [erreur, setErreur] = useState('');

  function reinitialiser() {
    setNom('');
    setGerant('');
    setTelephone('');
    setQuartier('');
    setAdresse('');
    setRccm('');
    setCapacite('');
    setTypeDefaut('especes');
    setReferenceDefaut('');
    setReseauCarte('Visa');
    setTitulaireCarte('');
  }

  function creer() {
    const { defaut, erreur: erreurDefaut } = moyenDefautDepuisSaisie(
      typeDefaut,
      referenceDefaut,
      typeDefaut === 'carte_bancaire' ? reseauCarte : undefined,
      typeDefaut === 'carte_bancaire' ? titulaireCarte : undefined,
    );
    if (erreurDefaut || !defaut) {
      setErreur(erreurDefaut ?? 'Choisissez un moyen de paiement par défaut.');
      setMessage('');
      return;
    }
    const saisie: SaisieBoutiquier = {
      nom,
      gerant,
      telephone,
      quartier,
      adresse,
      rccm: rccm.trim() || undefined,
      capacite: capacite.trim() || undefined,
      moyenDefaut: defaut,
    };
    const { boutique, erreur: erreurCreation } = magasin.creerBoutiquier(saisie);
    if (erreurCreation || !boutique) {
      setErreur(erreurCreation ?? 'La création a échoué.');
      setMessage('');
      return;
    }
    setErreur('');
    setMessage(
      `Compte créé : ${boutique.nom} (${boutique.id}) — moyen de paiement par défaut « ${defaut.labelMasque} ». ` +
        `Le boutiquier se connectera avec le téléphone ${telephone.replace(/\D/g, '').replace(/(\d{2})(?=\d)/g, '$1 ')} et le code 1234 (démo), une fois la boutique approuvée ci-dessous.`,
    );
    reinitialiser();
  }

  return (
    <div className="carte">
      <h3 style={{ marginTop: 0 }}>Créer un compte boutiquier</h3>
      <p className="etiquette">
        Le compte est créé « en attente » : approuvez la boutique ensuite pour que le boutiquier
        puisse se connecter. Le moyen de paiement par défaut est obligatoire — il apparaîtra sur
        les informations du boutiquier.
      </p>
      <label htmlFor="nouveau-nom">Nom de la boutique</label>
      <input id="nouveau-nom" type="text" value={nom} onChange={(e) => setNom(e.target.value)} placeholder="Ex. Boutique Exemple #113" />
      <label htmlFor="nouveau-gerant">Gérant(e)</label>
      <input id="nouveau-gerant" type="text" value={gerant} onChange={(e) => setGerant(e.target.value)} placeholder="Ex. Awa Traoré" />
      <label htmlFor="nouveau-telephone">Téléphone du compte (8 chiffres — sert de connexion)</label>
      <input id="nouveau-telephone" type="tel" inputMode="numeric" value={telephone} onChange={(e) => setTelephone(e.target.value)} placeholder="Ex. 70 00 00 13" />
      <label htmlFor="nouveau-quartier">Quartier</label>
      <input id="nouveau-quartier" type="text" value={quartier} onChange={(e) => setQuartier(e.target.value)} placeholder="Ex. Kalaban Coura" />
      <label htmlFor="nouveau-adresse">Repère pour trouver la boutique</label>
      <input id="nouveau-adresse" type="text" value={adresse} onChange={(e) => setAdresse(e.target.value)} placeholder="Ex. Près du marché" />
      <label htmlFor="nouveau-rccm">RCCM (facultatif)</label>
      <input id="nouveau-rccm" type="text" value={rccm} onChange={(e) => setRccm(e.target.value)} placeholder="Ex. RCCM-2026-113" />
      <label htmlFor="nouveau-capacite">Capacité (facultatif)</label>
      <input id="nouveau-capacite" type="text" value={capacite} onChange={(e) => setCapacite(e.target.value)} placeholder="Ex. 18 m² · Stock sec" />

      <h3>Moyen de paiement par défaut</h3>
      <div className="chips" role="tablist" aria-label="Moyen de paiement par défaut">
        {TYPES_DEFAUT.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`chip ${typeDefaut === t.id ? 'actif' : ''}`}
            onClick={() => {
              setTypeDefaut(t.id);
              setReferenceDefaut('');
              setErreur('');
              setMessage('');
            }}
          >
            {t.label}
          </button>
        ))}
      </div>
      {typeDefaut === 'especes' && (
        <p className="etiquette">Espèces : aucun compte à saisir — le boutiquier pourra changer son moyen par défaut plus tard.</p>
      )}
      {typeDefaut !== 'especes' && typeDefaut !== 'carte_bancaire' && (
        <>
          <label htmlFor="nouveau-reference">Numéro {libelleTypeMoyenDefaut(typeDefaut)} (8 chiffres)</label>
          <input
            id="nouveau-reference"
            type="tel"
            inputMode="numeric"
            value={referenceDefaut}
            onChange={(e) => setReferenceDefaut(e.target.value)}
            placeholder="Ex. 70 00 00 13"
          />
          <p className="etiquette">Seuls les 2 derniers chiffres seront conservés, sous la forme « +223 ••• •• 13 ».</p>
        </>
      )}
      {typeDefaut === 'carte_bancaire' && (
        <>
          <label htmlFor="nouveau-reference">4 derniers chiffres de la carte</label>
          <input
            id="nouveau-reference"
            type="text"
            inputMode="numeric"
            value={referenceDefaut}
            onChange={(e) => setReferenceDefaut(e.target.value)}
            placeholder="Ex. 4242"
            autoComplete="off"
          />
          <label>Réseau de la carte</label>
          <div className="chips" role="tablist" aria-label="Réseau de la carte">
            {RESEAUX_CARTE.map((r) => (
              <button key={r} type="button" className={`chip ${reseauCarte === r ? 'actif' : ''}`} onClick={() => setReseauCarte(r)}>
                {r}
              </button>
            ))}
          </div>
          <label htmlFor="nouveau-titulaire">Nom sur la carte (facultatif)</label>
          <input id="nouveau-titulaire" type="text" value={titulaireCarte} onChange={(e) => setTitulaireCarte(e.target.value)} placeholder="Ex. Gérant Exemple" />
          <p className="etiquette">
            Seuls les 4 derniers chiffres sont conservés. Aucun numéro complet, aucun PIN, aucun CVV ne doit être saisi.
          </p>
        </>
      )}
      {erreur && (
        <div className="bandeau-erreur" role="alert">{erreur}</div>
      )}
      {message && <div className="bandeau-info">{message}</div>}
      <button type="button" className="btn btn-primaire" onClick={creer}>
        Créer le compte boutiquier
      </button>
    </div>
  );
}

/* --- Moyen de paiement par défaut sur la fiche boutique (v0.9.1, D41) ------
   L'admin voit le défaut du boutiquier et peut le changer directement
   (parmi les moyens enregistrés de la boutique, ou « Espèces »). */
export function MoyenDefautFicheAdmin({ magasin, boutique }: { magasin: Magasin; boutique: Boutique }) {
  const moyens = (magasin.etat.moyensEnregistres[boutique.id] ?? []).filter((m) => m.actif);
  const defaut = boutique.moyenPaiementDefaut;
  const [message, setMessage] = useState('');
  const [erreur, setErreur] = useState('');

  function changer(choix: MoyenDefaut) {
    const erreurChangement = magasin.definirMoyenDefaut(boutique.id, choix, true);
    if (erreurChangement) {
      setErreur(erreurChangement);
      setMessage('');
      return;
    }
    setErreur('');
    setMessage(`Moyen de paiement par défaut de ${boutique.nom} : ${choix.labelMasque}.`);
  }

  return (
    <div className="carte">
      <h3 style={{ marginTop: 0 }}>Moyen de paiement par défaut</h3>
      <p className="etiquette">
        Choisi à la création du compte — il apparaît sur les informations du boutiquier.
        Changez-le ici directement, ou traitez sa demande dans « Paiements &amp; registre ».
      </p>
      <div className="ligne"><span>Moyen actuel</span><strong>{defaut.labelMasque}</strong></div>
      <div className="chips" role="tablist" aria-label="Changer le moyen de paiement par défaut">
        <button
          type="button"
          className={`chip ${defaut.type === 'especes' ? 'actif' : ''}`}
          onClick={() => changer({ ...MOYEN_DEFAUT_ESPECES })}
        >
          Espèces
        </button>
        {moyens.map((m) => (
          <button
            key={m.id}
            type="button"
            className={`chip ${defaut.moyenId === m.id ? 'actif' : ''}`}
            onClick={() =>
              changer({
                type: m.type as TypeMoyenDefaut,
                labelMasque: m.labelMasque,
                derniersChiffres: m.derniersChiffres,
                moyenId: m.id,
                ...(m.reseau ? { reseau: m.reseau } : {}),
                ...(m.titulaire ? { titulaire: m.titulaire } : {}),
              })
            }
          >
            {m.labelMasque}
          </button>
        ))}
      </div>
      {moyens.length === 0 && (
        <p className="etiquette">Aucun moyen enregistré pour cette boutique — seul « Espèces » est disponible.</p>
      )}
      {erreur && (
        <div className="bandeau-erreur" role="alert">{erreur}</div>
      )}
      {message && <div className="bandeau-info">{message}</div>}
    </div>
  );
}

/* --- Finances admin (A11) : marge, recettes, rapprochement, J+90 --------- */
export function FinancesAdmin({ magasin, onNaviguer }: { magasin: Magasin; onNaviguer?: (onglet: string) => void }) {
  const admin = useAdmin();
  const commandes = fusionnerCommandes(magasin.etat.commandes, admin.etat);
  const [coutLabel, setCoutLabel] = useState('');
  const [coutMontant, setCoutMontant] = useState('');
  const [coutErreur, setCoutErreur] = useState<string | null>(null);

  const livrees = commandes.filter((c) => c.statut === 'livree');
  const venteTot = livrees.reduce((s, c) => s + c.total, 0);
  const achatTot = livrees.reduce((s, c) => s + achatCommande(c), 0);
  const margeBrute = venteTot - achatTot;
  const recettes = { especes: 0, orange_money: 0, moov_money: 0, wave: 0, carte_bancaire: 0 };
  livrees.forEach((c) => {
    recettes[c.paiement] = (recettes[c.paiement] ?? 0) + c.total;
  });
  const coutsTot = admin.etat.couts.reduce((s, c) => s + c.montant, 0);
  const especesLivrees = livrees.filter((c) => c.paiement === 'especes');
  const attendu = especesLivrees.reduce((s, c) => s + c.total, 0);
  const encaisse = especesLivrees.reduce((s, c) => s + encaisseCommande(c), 0);
  const ecart = attendu - encaisse;
  const especesEncaissees = livrees
    .filter((c) => c.paiement === 'especes')
    .reduce((s, c) => s + encaisseCommande(c), 0);
  const prelevement = Math.round(especesEncaissees * PRELEVEMENT_ETAT_TAUX);
  const margeNette = margeBrute - coutsTot - prelevement;
  const produitsEffectifs = PRODUITS.map((p) => ({ ...p, enStock: p.enStock && !admin.etat.rupture[p.id] }));
  const taux = tauxRupture(produitsEffectifs);
  const nbRuptures = produitsEffectifs.filter((p) => !p.enStock).length;
  const termCount = livrees.length;
  const recommandes = 0; // Recommandes (réachat) — suivi en Marche 3, 0 au socle.

  function ajouterCout() {
    if (!magasin.enLigne) {
      setCoutErreur('Connexion internet requise — l’ajout de coût ne se fait pas hors ligne.');
      return;
    }
    const montant = parseInt(coutMontant, 10);
    if (!coutLabel.trim()) {
      setCoutErreur('Indiquez le libellé du coût.');
      return;
    }
    if (!Number.isFinite(montant) || montant < 1) {
      setCoutErreur('Indiquez un montant en FCFA (au moins 1 FCFA).');
      return;
    }
    const cout = { id: `COUT-${Date.now()}`, label: coutLabel.trim(), montant };
    admin.mettreAJour({ couts: [...admin.etat.couts, cout] });
    setCoutLabel('');
    setCoutMontant('');
    setCoutErreur(null);
    magasin.enregistrerAction('Coût ajouté', `${cout.label} — ${fcfa(cout.montant)}`);
  }

  return (
    <div className="page espace-admin">
      <Synchro magasin={magasin} />
      <h1>Finances &amp; recettes</h1>
      <div className="carte carte-verte">
        <h3 style={{ marginTop: 0 }}>Centre des opérations (0.9.10)</h3>
        <p className="etiquette">Commandes, paiements, livraisons, crédit, retours et registre réconcilié — une seule source (EXEMPLE, SIMULÉ).</p>
        <button type="button" className="btn btn-primaire" onClick={() => onNaviguer?.('operations')}>Ouvrir les opérations</button>
      </div>
      <p className="etiquette">Tous les montants sont fictifs (EXEMPLE). Prix d’achat EXEMPLE par référence.</p>
      <RegleConfidentialite />

      <div className="grille-kpi">
        <Kpi label="Ventes livrées" valeur={fcfa(venteTot)} sous={`${livrees.length} commande(s) livrée(s)`} />
        <Kpi label="Marge brute (vente − achat)" valeur={fcfa(margeBrute)} sous="Avant coûts et prélèvement" />
        <Kpi label="Marge nette (après coûts et prélèvement)" valeur={fcfa(margeNette)} sous="Marge brute − coûts − prélèvement État 1 %" alerte={margeNette <= 0} />
        <Kpi label="Taux de rupture" valeur={`${taux} %`} sous={`${nbRuptures} / ${produitsEffectifs.length} références en rupture`} alerte={taux >= SEUILS_J90.tauxRuptureMaxPct} />
      </div>

      <div className="carte">
        <h3 style={{ marginTop: 0 }}>Marge par commande livrée</h3>
        {livrees.length === 0 && <p>Aucune commande livrée pour l’instant — la marge apparaîtra ici.</p>}
        {livrees.map((c) => (
          <div className="ligne" key={c.id} style={{ padding: '8px 0', borderBottom: '1px solid #d9d9d9' }}>
            <span>{c.id} · {c.boutiqueNom}</span>
            <span>Vente {fcfa(c.total)} · Achat {fcfa(achatCommande(c))} (EXEMPLE) · <strong>Marge {fcfa(margeCommande(c))}</strong></span>
          </div>
        ))}
      </div>

      <div className="carte">
        <h3 style={{ marginTop: 0 }}>Recettes par moyen de paiement</h3>
        <div className="ligne"><span>Espèces (à la livraison)</span><strong>{fcfa(recettes.especes)}</strong></div>
        <div className="ligne"><span>Orange Money</span><strong>{fcfa(recettes.orange_money)}</strong></div>
        <div className="ligne"><span>Moov Money</span><strong>{fcfa(recettes.moov_money)}</strong></div>
        <div className="ligne"><span>Wave</span><strong>{fcfa(recettes.wave)}</strong></div>
        <div className="ligne"><span>Carte bancaire</span><strong>{fcfa(recettes.carte_bancaire)}</strong></div>
        {onNaviguer && (
          <button type="button" className="btn btn-secondaire espacement-haut" onClick={() => onNaviguer('paiements')}>
            Voir les paiements &amp; le registre
          </button>
        )}
      </div>

      <div className="carte">
        <h3 style={{ marginTop: 0 }}>Espèces : attendu et reçu</h3>
        <p>Attendu : {fcfa(attendu)} · Encaissé par le livreur : {fcfa(encaisse)}</p>
        {ecart !== 0 ? (
          <p style={{ color: '#b91c1c', fontWeight: 700 }}>Écart : {fcfa(ecart)} — Vérifier avec le livreur.</p>
        ) : (
          <p style={{ color: '#14532d', fontWeight: 700 }}>Écart : 0 FCFA — aucun écart.</p>
        )}
        {especesLivrees.filter((c) => c.total - encaisseCommande(c) !== 0).map((c) => (
          <p className="etiquette" key={c.id}>
            {c.id} : attendu {fcfa(c.total)}, encaissé {fcfa(encaisseCommande(c))}
            {c.motifEcart ? ` — motif : ${c.motifEcart}` : ''}
          </p>
        ))}
      </div>

      <div className="carte">
        <h3 style={{ marginTop: 0 }}>Coûts du pilote (EXEMPLE)</h3>
        {admin.etat.couts.map((c) => (
          <div className="ligne" key={c.id}><span>{c.label}</span><strong>{fcfa(c.montant)}</strong></div>
        ))}
        <p>Prélèvement État 1 % sur retraits espèces (EXEMPLE) : {fcfa(prelevement)} · Total coûts : {fcfa(coutsTot)}</p>
        <label>
          Libellé du coût
          <input type="text" value={coutLabel} onChange={(e) => setCoutLabel(e.target.value)} placeholder="Libellé du coût (exemple)" />
        </label>
        <label>
          Montant (FCFA)
          <input type="number" min={1} value={coutMontant} onChange={(e) => setCoutMontant(e.target.value)} placeholder="Montant FCFA" />
        </label>
        <button type="button" className="btn btn-primaire" disabled={!magasin.enLigne} onClick={ajouterCout}>
          Ajouter le coût
        </button>
        {coutErreur && <p style={{ color: '#b91c1c', marginTop: 8 }}>{coutErreur}</p>}
      </div>

      <div className="carte">
        <h3 style={{ marginTop: 0 }}>Critères d’arrêt du pilote à J+90</h3>
        <CritereJ90 label="Marge nette positive" valeur={`${fcfa(margeNette)} (EXEMPLE)`} atteint={margeNette > 0} />
        <CritereJ90 label="Taux de rupture inférieur à 10 %" valeur={`${taux} % (${nbRuptures} / ${produitsEffectifs.length} références)`} atteint={taux < SEUILS_J90.tauxRuptureMaxPct} />
        <CritereJ90 label={`Commandes terminées — seuil ${SEUILS_J90.commandesTerminees} (EXEMPLE)`} valeur={`${termCount} commande(s)`} atteint={termCount >= SEUILS_J90.commandesTerminees} />
        <CritereJ90 label={`Recommandes (réachat) — seuil ${SEUILS_J90.recommandes} (EXEMPLE)`} valeur={`${recommandes} recommande(s)`} atteint={recommandes >= SEUILS_J90.recommandes} />
        <CritereJ90 label="Écart d’encaissement égal à 0" valeur={`${fcfa(ecart)} (EXEMPLE)`} atteint={ecart === 0} />
        <p className="etiquette" style={{ marginTop: 12 }}>
          Rappel du business plan (D1) : moins de 30 boutiques actives après
          2 mois · marge par commande inférieure au coût de livraison · plus
          de 10 % de commandes en rupture ou en retard.
        </p>
      </div>

      <div className="carte">
        <h3 style={{ marginTop: 0 }}>Règles du pilote (EXEMPLE — à confirmer par Issa)</h3>
        <p>Fenêtre de commande : jusqu’à {REGLES.fermetureCommandeJour} {REGLES.fermetureCommandeHeure} · Jour de livraison fixe : {REGLES.jourLivraison} · Commande minimale : {fcfa(REGLES.commandeMinimaleFcfa)}.</p>
        <p>Couverture cible : {REGLES.couvertureJours} jours · Fenêtre de consommation : {REGLES.fenetreConsommationJours} jours · Seuils d’alerte : {REGLES.seuilAmbreJours} jours (ambre) / {REGLES.seuilRougeJours} jour (rouge).</p>
      </div>
    </div>
  );
}

/* --- Fournisseurs & registre des litiges (A12) ----------------------------- */
export function FournisseursAdmin({ magasin }: { magasin: Magasin }) {
  const admin = useAdmin();
  const [filtre, setFiltre] = useState<'tous' | StatutLitige>('tous');
  const [message, setMessage] = useState<string | null>(null);

  const litiges = admin.etat.litiges.filter((l) => filtre === 'tous' || l.statut === filtre);
  const ouverts = admin.etat.litiges.filter((l) => l.statut !== 'cloture').length;

  function changerStatut(litige: Litige, nouveau: StatutLitige) {
    if (!magasin.enLigne) {
      setMessage('Connexion internet requise — le suivi des litiges ne se fait pas hors ligne.');
      return;
    }
    admin.mettreAJour({
      litiges: admin.etat.litiges.map((l) => (l.id === litige.id ? { ...l, statut: nouveau } : l)),
    });
    setMessage(`Litige ${litige.id} (${litige.produit}) : statut « ${LITIGE_STATUT_LABEL[nouveau]} ».`);
    magasin.enregistrerAction('Litige suivi', `${litige.id} (${litige.produit}) → ${LITIGE_STATUT_LABEL[nouveau]}`);
  }

  return (
    <div className="page espace-admin">
      <Synchro magasin={magasin} />
      <h1>Fournisseurs &amp; litiges</h1>
      <p className="etiquette">Données EXEMPLE.</p>
      <div className="bandeau-info">
        Le réseau n’a pas de stock propre : aucun entrepôt, aucun inventaire du
        réseau (CDC §3). Les achats se font chez les grossistes ci-dessous.
      </div>
      {message && <div className="bandeau-info"><strong>{message}</strong></div>}

      <h2>Grossistes (EXEMPLE)</h2>
      {FOURNISSEURS_EXEMPLE.map((f) => (
        <div className="carte" key={f.id}>
          <div className="ligne"><strong>{f.nom}</strong><span className="pastille pastille-gris">Fournisseur</span></div>
          <p className="etiquette">{f.zone} · {f.specialite}</p>
          <p className="etiquette">Contact : {f.telephone}</p>
        </div>
      ))}

      <h2>Registre des litiges ({ouverts} ouvert(s))</h2>
      <p className="etiquette">Litiges issus des réceptions (colis endommagé ou manquant, signalés par les boutiquiers ou les livreurs). Suivis jusqu’à leur clôture : remplacement ou avoir.</p>
      <label>
        Filtrer par statut
        <select value={filtre} onChange={(e) => setFiltre(e.target.value as 'tous' | StatutLitige)}>
          <option value="tous">Tous les litiges</option>
          {(['signale', 'remplace', 'avoir', 'cloture'] as StatutLitige[]).map((s) => (
            <option key={s} value={s}>{LITIGE_STATUT_LABEL[s]}</option>
          ))}
        </select>
      </label>
      {litiges.length === 0 && <p>Aucun litige dans cette catégorie.</p>}
      {litiges.map((l) => (
        <div className="carte" key={l.id}>
          <div className="ligne">
            <strong>{l.id} — {LITIGE_TYPE_LABEL[l.type]}</strong>
            <span className={`pastille ${l.statut === 'cloture' ? 'pastille-ok' : l.statut === 'signale' ? 'pastille-rouge' : 'pastille-ambre'}`}>
              {LITIGE_STATUT_LABEL[l.statut]}
            </span>
          </div>
          <p>{l.produit} — commande {l.commandeId}</p>
          <p className="etiquette">{l.boutiqueNom} · {l.quartier} · {l.date}</p>
          <p className="etiquette">Attendu : {l.attendu} · Reçu conforme : {l.recu} · Endommagé : {l.abime} · Manquant : {l.manquant}</p>
          {/* 0.9.4 : un seul patron de rangée d'actions (.rangee-actions),
              audit B §8.2. */}
          <div className="rangee-actions">
            {l.statut === 'signale' && (
              <button type="button" className="btn btn-primaire btn-petit" disabled={!magasin.enLigne} onClick={() => changerStatut(l, 'remplace')}>
                Marquer remplacé
              </button>
            )}
            {(l.statut === 'signale' || l.statut === 'remplace') && (
              <button type="button" className="btn btn-secondaire btn-petit" disabled={!magasin.enLigne} onClick={() => changerStatut(l, 'avoir')}>
                Accorder un avoir
              </button>
            )}
            {(l.statut === 'remplace' || l.statut === 'avoir') && (
              <button type="button" className="btn btn-secondaire btn-petit" disabled={!magasin.enLigne} onClick={() => changerStatut(l, 'cloture')}>
                Clôturer
              </button>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

/* --- Notifications admin (A13) --------------------------------------------- */
export function NotificationsAdmin({ magasin }: { magasin: Magasin }) {
  const admin = useAdmin();
  const [filtre, setFiltre] = useState<'tous' | NotificationAdmin['type']>('tous');
  const notifs = useMemo(() => construireNotifications(magasin, admin), [magasin, admin]);
  const nonLues = notifs.filter((n) => !admin.etat.notifsLues.includes(n.id));
  const affichees = notifs.filter((n) => filtre === 'tous' || n.type === filtre);
  const types = ['commande', 'stock', 'ecart', 'litige', 'diagnostic', 'boutique'] as const;

  function marquerLue(id: string) {
    if (admin.etat.notifsLues.includes(id)) return;
    admin.mettreAJour({ notifsLues: [...admin.etat.notifsLues, id] });
  }

  function toutMarquerLu() {
    admin.mettreAJour({ notifsLues: notifs.map((n) => n.id) });
  }

  return (
    <div className="page espace-admin">
      <Synchro magasin={magasin} />
      <h1>Notifications</h1>
      <p className="etiquette">
        {notifs.length} notification(s) · {nonLues.length} non lue(s) — nouvelles
        commandes, alertes stock, écarts, litiges, diagnostics.
      </p>
      <button type="button" className="btn btn-secondaire" disabled={nonLues.length === 0} onClick={toutMarquerLu}>
        Tout marquer comme lu
      </button>
      <div className="chips" style={{ marginTop: 12 }}>
        <button
          type="button"
          className={`chip ${filtre === 'tous' ? 'actif' : ''}`}
          onClick={() => setFiltre('tous')}
        >
          Toutes ({notifs.length})
        </button>
        {types.map((t) => {
          const n = notifs.filter((x) => x.type === t).length;
          if (n === 0) return null;
          return (
            <button
              key={t}
              type="button"
              className={`chip ${filtre === t ? 'actif' : ''}`}
              onClick={() => setFiltre(t)}
            >
              {NOTIF_TYPE_LABEL[t]} ({n})
            </button>
          );
        })}
      </div>
      {affichees.length === 0 && <p>Aucune notification dans cette catégorie.</p>}
      {affichees.map((n) => {
        const lue = admin.etat.notifsLues.includes(n.id);
        // 0.9.4 : plus d'opacité sur les lues (contraste ~3,5:1, audit B
        // §9.1) — le gras seul marque la non-lecture, la bordure verte
        // marque la nouveauté.
        return (
          <div className="carte" key={n.id} style={lue ? undefined : { border: '2px solid #14532d' }}>
            <div className="ligne">
              <span className={`pastille ${n.type === 'ecart' || n.type === 'litige' ? 'pastille-rouge' : n.type === 'stock' ? 'pastille-ambre' : 'pastille-ok'}`}>
                {NOTIF_TYPE_LABEL[n.type]}
              </span>
              <span className="etiquette">{n.date}</span>
            </div>
            <p style={{ fontWeight: lue ? 400 : 700, marginTop: 8 }}>{n.titre}</p>
            <p className="etiquette">{n.detail}</p>
            {!lue && (
              <button type="button" className="btn btn-secondaire btn-petit" onClick={() => marquerLue(n.id)}>
                Marquer comme lu
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}

/* --- Menu admin : sections hors barre de navigation ------------------------ */
/* --- Comptes en attente (v0.9.3, D46) ----------------------------------------
   Demandes d'inscription envoyées depuis l'écran de connexion (boutiquier,
   livreur, animateur). L'admin vérifie toutes les informations saisies
   (nom, téléphone, quartier, repère et moyen de paiement par défaut pour
   le boutiquier), puis approuve ou refuse (motif obligatoire, visible par
   le demandeur). Tant que l'admin n'a pas approuvé, le compte ne peut pas
   se connecter (« Votre compte est en attente de vérification par
   l'admin »). Après approbation, la connexion fonctionne normalement :
   boutiquier = boutique créée + intégrée au réseau en une seule
   approbation ; livreur / animateur = compte + code personnel attribué
   par l'admin. Même principe que la création admin D41 (compte en
   attente → approbation → connexion), étendu à l'auto-inscription. */
export function DemandesInscriptionAdmin({ magasin }: { magasin: Magasin }) {
  const admin = useAdmin();
  const [message, setMessage] = useState<string | null>(null);
  const [motif, setMotif] = useState<Record<string, string>>({});
  const [code, setCode] = useState<Record<string, string>>({});

  const demandes = magasin.etat.demandesInscription;
  const enAttente = demandes.filter((d) => d.statut === 'en_attente');
  const traitees = demandes.filter((d) => d.statut !== 'en_attente');

  function libelleRole(d: DemandeInscription): string {
    return d.role === 'boutiquier' ? 'Boutiquier' : d.role === 'livreur' ? 'Livreur' : 'Animateur';
  }

  function approuver(demande: DemandeInscription) {
    if (!magasin.enLigne) {
      setMessage('Connexion internet requise — l’approbation ne se fait pas hors ligne.');
      return;
    }
    const { boutiqueId, erreur } = magasin.traiterDemandeInscription(demande.id, 'approuver', {
      codePersonnel: demande.role === 'boutiquier' ? undefined : code[demande.id] ?? '',
    });
    if (erreur) {
      setMessage(erreur);
      return;
    }
    // Boutiquier : la boutique créée est intégrée au réseau tout de suite
    // (même effet que « Approuver et intégrer » de BoutiquesAdmin) — une
    // seule approbation suffit pour que la connexion fonctionne.
    if (boutiqueId) {
      admin.mettreAJour({ boutiquesApprouvees: [...admin.etat.boutiquesApprouvees, boutiqueId] });
    }
    setMessage(`${demande.nom} approuvé(e) — le compte peut maintenant se connecter.`);
    magasin.enregistrerAction('Approbation inscription', `${demande.nom} (${demande.role}) approuvé(e)`);
  }

  function refuser(demande: DemandeInscription) {
    const { erreur } = magasin.traiterDemandeInscription(demande.id, 'refuser', {
      motifRefus: motif[demande.id] ?? '',
    });
    if (erreur) {
      setMessage(erreur);
      return;
    }
    setMessage(`Demande de ${demande.nom} refusée — le motif sera affiché au demandeur.`);
    magasin.enregistrerAction('Refus inscription', `${demande.nom} (${demande.role}) refusé(e)`);
  }

  return (
    <div className="page espace-admin">
      <Synchro magasin={magasin} />
      <h1>Comptes en attente</h1>
      <p className="etiquette">
        Demandes d’inscription envoyées depuis l’écran de connexion. Vérifiez les informations, puis approuvez ou
        refusez — tant que vous n’avez pas approuvé, le compte ne peut pas se connecter.
      </p>
      {message && <div className="bandeau-info">{message}</div>}
      {demandes.length === 0 && <p>Aucune demande d’inscription pour le moment.</p>}
      {enAttente.map((d) => (
        <div className="carte" key={d.id}>
          <h3 style={{ marginTop: 0 }}>
            {libelleRole(d)} — {d.nom}
          </h3>
          <div className="ligne">
            <span>Téléphone</span>
            <strong>+223 {d.telephoneLocal.replace(/(\d{2})(?=\d)/g, '$1 ')}</strong>
          </div>
          <div className="ligne">
            <span>Quartier</span>
            <span>{d.quartier}</span>
          </div>
          {d.gerant && (
            <div className="ligne">
              <span>Gérant(e)</span>
              <span>{d.gerant}</span>
            </div>
          )}
          {d.repere && (
            <div className="ligne">
              <span>Repère</span>
              <span>{d.repere}</span>
            </div>
          )}
          {d.moyenDefaut && (
            <div className="ligne">
              <span>Moyen de paiement par défaut</span>
              <span>
                {libelleTypeMoyenDefaut(d.moyenDefaut.type)}
                {d.moyenDefaut.labelMasque ? ` — ${d.moyenDefaut.labelMasque}` : ''}
              </span>
            </div>
          )}
          <div className="ligne">
            <span>Envoyée le</span>
            <span>{d.creeLe}</span>
          </div>
          {d.role !== 'boutiquier' && (
            <div className="champ">
              <label htmlFor={`code-${d.id}`}>Code personnel à attribuer (4 chiffres)</label>
              <input
                id={`code-${d.id}`}
                type="tel"
                inputMode="numeric"
                maxLength={4}
                value={code[d.id] ?? ''}
                onChange={(e) => setCode({ ...code, [d.id]: e.target.value.replace(/\D/g, '').slice(0, 4) })}
                placeholder="0000"
              />
              <p className="champ-aide">Ce code permettra au compte de se connecter. Il doit être unique pour ce rôle.</p>
            </div>
          )}
          <div className="champ">
            <label htmlFor={`motif-${d.id}`}>Motif du refus (obligatoire pour refuser, visible par le demandeur)</label>
            <input
              id={`motif-${d.id}`}
              value={motif[d.id] ?? ''}
              onChange={(e) => setMotif({ ...motif, [d.id]: e.target.value })}
              placeholder="Ex. informations incomplètes"
            />
          </div>
          {/* 0.9.4 : .pile-actions (audit B §10.1) — « Refuser » est un
              danger doux (audit B §10.3), « Approuver » seul est primaire. */}
          <div className="pile-actions">
            <button type="button" className="btn btn-primaire" disabled={!magasin.enLigne} onClick={() => approuver(d)}>
              Approuver
            </button>
            <button type="button" className="btn btn-danger-doux" onClick={() => refuser(d)}>
              Refuser
            </button>
          </div>
        </div>
      ))}
      {traitees.length > 0 && (
        <div className="carte">
          <h3 style={{ marginTop: 0 }}>Demandes traitées</h3>
          <ul className="liste-simple">
            {traitees.map((d) => (
              <li key={d.id}>
                <strong>{d.nom}</strong> ({libelleRole(d)}) — {libelleStatutDemandeInscription(d.statut)}
                {d.traiteLe ? ` le ${d.traiteLe}` : ''}
                {d.motifRefus ? ` — motif : ${d.motifRefus}` : ''}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export function MenuAdmin({
  magasin,
  onNaviguer,
  onRevoirGuide,
}: {
  magasin: Magasin;
  onNaviguer: (onglet: string) => void;
  onRevoirGuide?: () => void;
}) {
  const admin = useAdmin();
  const commandes = fusionnerCommandes(magasin.etat.commandes, admin.etat);
  const enAttente = commandes.filter((c) => c.statut === 'en_attente').length;
  const enAttenteDemandes = magasin.etat.demandesInscription.filter((d) => d.statut === 'en_attente').length;
  const notifs = useMemo(() => construireNotifications(magasin, admin), [magasin, admin]);
  const nonLues = notifs.filter((n) => !admin.etat.notifsLues.includes(n.id)).length;
  const litigesOuverts = admin.etat.litiges.filter((l) => l.statut !== 'cloture').length;
  const especesLivrees = commandes.filter((c) => c.statut === 'livree' && c.paiement === 'especes');
  const ecart = especesLivrees.reduce((s, c) => s + c.total, 0) - especesLivrees.reduce((s, c) => s + encaisseCommande(c), 0);

  return (
    <div className="page espace-admin">
      <Synchro magasin={magasin} />
      <h1>Menu admin</h1>
      <div className="carte">
        <h3 style={{ marginTop: 0 }}>Opérations, retours &amp; photos (0.9.10)</h3>
        <p className="etiquette">Centre des opérations, registre des paiements, retours/remboursements, photos et produits à approuver, demandes de produits (EXEMPLE, SIMULÉ).</p>
        <button type="button" className="btn btn-primaire" onClick={() => onNaviguer('operations')}>Ouvrir les opérations</button>
      </div>
      <p className="etiquette">Toutes les sections de l’admin central — données EXEMPLE.</p>
      <RegleConfidentialite />
      <div className="carte">
        <h3 style={{ marginTop: 0 }}>Finances &amp; marges</h3>
        <p className="etiquette">Marge par commande et globale, recettes par moyen de paiement, coûts, prélèvement État 1 %, rapprochement des encaissements, critères d’arrêt J+90.</p>
        {/* 0.9.4 : une seule primaire par carte, et seulement quand la
            carte porte une alerte (audit B §11.1) — sinon secondaire. */}
        <button type="button" className={`btn ${ecart !== 0 ? 'btn-primaire' : 'btn-secondaire'}`} onClick={() => onNaviguer('finances')}>
          Ouvrir les finances{ecart !== 0 ? ` — écart ${fcfa(ecart)} à vérifier` : ''}
        </button>
      </div>
      <div className="carte">
        <h3 style={{ marginTop: 0 }}>Promotions</h3>
        <p className="etiquette">Remises en % ou en montant fixe, par produit et par période — appliquées dans le catalogue, le panier et la confirmation du boutiquier.</p>
        <button type="button" className="btn btn-secondaire" onClick={() => onNaviguer('promotions')}>
          Ouvrir les promotions ({admin.etat.promotions.filter((p) => p.actif).length} active(s))
        </button>
      </div>
      <div className="carte">
        <h3 style={{ marginTop: 0 }}>Paiements &amp; registre</h3>
        <p className="etiquette">Moyens de paiement enregistrés (masqués), règlements reçus sur le compte entreprise, registre des transactions avec journal d’audit.</p>
        <button type="button" className="btn btn-secondaire" onClick={() => onNaviguer('paiements')}>
          Ouvrir les paiements
        </button>
      </div>
      <div className="carte">
        <h3 style={{ marginTop: 0 }}>Fournisseurs &amp; litiges</h3>
        <p className="etiquette">Grossistes du pilote et registre des litiges (colis endommagé ou manquant) issus des réceptions.</p>
        <button type="button" className={`btn ${litigesOuverts > 0 ? 'btn-primaire' : 'btn-secondaire'}`} onClick={() => onNaviguer('fournisseurs')}>
          Ouvrir fournisseurs &amp; litiges ({litigesOuverts} ouvert(s))
        </button>
      </div>
      <div className="carte">
        <h3 style={{ marginTop: 0 }}>Notifications</h3>
        <p className="etiquette">Nouvelles commandes, alertes stock, écarts, diagnostics remontés du terrain.</p>
        <button type="button" className={`btn ${nonLues > 0 ? 'btn-primaire' : 'btn-secondaire'}`} onClick={() => onNaviguer('notifications')}>
          Ouvrir les notifications ({nonLues} non lue(s))
        </button>
      </div>
      <div className="carte">
        <h3 style={{ marginTop: 0 }}>Commandes en attente</h3>
        <p className="etiquette">{enAttente} commande(s) en attente de validation.</p>
        <button type="button" className={`btn ${enAttente > 0 ? 'btn-primaire' : 'btn-secondaire'}`} onClick={() => onNaviguer('commandes')}>
          Voir les commandes
        </button>
      </div>
      <div className="carte">
        <h3 style={{ marginTop: 0 }}>Comptes en attente</h3>
        <p className="etiquette">{enAttenteDemandes} demande(s) d’inscription en attente de vérification.</p>
        <button type="button" className={`btn ${enAttenteDemandes > 0 ? 'btn-primaire' : 'btn-secondaire'}`} onClick={() => onNaviguer('demandes')}>
          Voir les comptes en attente ({enAttenteDemandes})
        </button>
      </div>
      <div className="carte">
        <h3 style={{ marginTop: 0 }}>Règles du pilote (EXEMPLE — à confirmer)</h3>
        <p>Fenêtre de commande : jusqu’à {REGLES.fermetureCommandeJour} {REGLES.fermetureCommandeHeure}</p>
        <p>Jour de livraison : {REGLES.jourLivraison}</p>
        <p>Commande minimale : {fcfa(REGLES.commandeMinimaleFcfa)}</p>
        <p>Seuils d’alerte stock : {REGLES.seuilAmbreJours} jours (ambre) / {REGLES.seuilRougeJours} jour (rouge)</p>
      </div>
      {onRevoirGuide && (
        <button type="button" className="btn btn-lien" onClick={onRevoirGuide}>
          Revoir le guide
        </button>
      )}
    </div>
  );
}

/* --- Promotions (v0.9.0, A14) -------------------------------------------------
   L'admin crée une promotion : un produit, une remise en % (1–99 %) ou en
   montant fixe, une période de validité. Elle s'applique dans le catalogue,
   le panier et la confirmation du boutiquier, et le serveur la recalcule
   à la création de la commande (source de vérité).
   Comme les prix (publier), la création est locale d'abord (la démo
   fonctionne sans serveur) ; quand on est en ligne, la promotion part
   aussi au serveur (POST /api/promotions, meilleur effort — un échec
   serveur n'empêche pas la création locale, il est signalé). */
export function PromotionsAdmin({ magasin }: { magasin: Magasin }) {
  const admin = useAdmin();
  const [produitId, setProduitId] = useState(PRODUITS[0]?.id ?? '');
  const [type, setType] = useState<TypePromotion>('pourcentage');
  const [valeur, setValeur] = useState('10');
  const [debut, setDebut] = useState(jourISO());
  // 0.9.4 : fin par défaut = début + 30 jours (règle déjà énoncée pour
  // les remises) — plus de « 2026-12-12 » figée, date du passé dès le
  // lendemain de la démo (audit B §12.1).
  const [fin, setFin] = useState(datesRemiseParDefaut().fin);
  const [message, setMessage] = useState('');
  const [erreur, setErreur] = useState('');

  const produit = PRODUITS.find((p) => p.id === produitId) ?? null;
  const promotions = admin.etat.promotions;

  /** Contexte d'appel API : session si connectée, en-têtes dev sinon. */
  function ctxApi() {
    const session = magasin.etat.session;
    return session ? { session } : { roleDev: magasin.etat.role ?? ('admin' as const) };
  }

  async function creerPromotion() {
    const v = parseInt(valeur, 10);
    const erreurValidation = validerPromotion({ produitId, type, valeur: v, debut, fin }, produit?.prixVente ?? 0);
    if (erreurValidation) {
      setErreur(erreurValidation);
      setMessage('');
      return;
    }
    const locale: Promotion = {
      id: 'PR-' + Date.now().toString(36).toUpperCase(),
      produitId,
      type,
      valeur: v,
      debut,
      fin,
      actif: true,
      creeLe: formaterDate(new Date()),
      creePar: 'Admin central',
    };
    admin.mettreAJour({ promotions: [locale, ...promotions] });
    setErreur('');
    setMessage(`Promotion créée : ${produit?.nom} — ${libellePromotion(locale)} (du ${debut} au ${fin}).`);
    // Meilleur effort serveur : la promotion locale reste valable si le
    // serveur ne répond pas (démo sans serveur).
    if (magasin.enLigne) {
      try {
        const creee = await appelApi<{ id: string; produitId: string; type: TypePromotion; valeur: number; debut: string; fin: string; actif: boolean; creeLe: string; creePar?: string | null }>('/promotions', {
          methode: 'POST',
          corps: { produitId, type, valeur: v, debut, fin },
          ctx: ctxApi(),
        });
        const serveur: Promotion = {
          id: creee.id,
          produitId: creee.produitId,
          type: creee.type,
          valeur: creee.valeur,
          debut: String(creee.debut).slice(0, 10),
          fin: String(creee.fin).slice(0, 10),
          actif: creee.actif,
          creeLe: formaterDate(new Date(creee.creeLe)),
          creePar: creee.creePar ?? 'Admin central',
        };
        admin.mettreAJour({
          promotions: [serveur, ...admin.etat.promotions.filter((p) => p.id !== locale.id)],
        });
      } catch {
        setMessage((m) => `${m} Enregistrée sur ce téléphone seulement — le serveur n’a pas répondu.`);
      }
    }
  }

  async function basculerPromotion(promo: Promotion) {
    const suivante = { ...promo, actif: !promo.actif };
    admin.mettreAJour({
      promotions: promotions.map((p) => (p.id === promo.id ? suivante : p)),
    });
    if (magasin.enLigne) {
      try {
        await appelApi(`/promotions/${promo.id}`, {
          methode: 'PATCH',
          corps: { actif: suivante.actif },
          ctx: ctxApi(),
        });
      } catch {
        // La bascule locale reste ; le serveur sera réaligné au prochain tirage.
      }
    }
  }

  return (
    <div className="page espace-admin">
      <Synchro magasin={magasin} />
      <h1>Promotions</h1>
      <p className="etiquette">
        Remises par produit, en % ou en montant fixe, sur une période. Elles s’appliquent dans le
        catalogue, le panier et la confirmation du boutiquier — et restent visibles et traçables
        sur chaque commande. Données EXEMPLE.
      </p>
      <RegleConfidentialite />

      <div className="carte">
        <h3 style={{ marginTop: 0 }}>Créer une promotion</h3>
        <label htmlFor="promo-produit">Produit</label>
        <select id="promo-produit" value={produitId} onChange={(e) => setProduitId(e.target.value)}>
          {PRODUITS.map((p) => (
            <option key={p.id} value={p.id}>{p.nom} — {fcfa(p.prixVente)}</option>
          ))}
        </select>
        <div className="chips" role="tablist" aria-label="Type de remise">
          {(
            [
              ['pourcentage', 'Remise en %'],
              ['montant_fixe', 'Montant fixe (FCFA)'],
            ] as const
          ).map(([id, label]) => (
            <button key={id} type="button" className={`chip ${type === id ? 'actif' : ''}`} onClick={() => setType(id)}>
              {label}
            </button>
          ))}
        </div>
        <label htmlFor="promo-valeur">{type === 'pourcentage' ? 'Remise en % (1–99)' : 'Remise fixe en FCFA (1 FCFA au moins, inférieure au prix)'}</label>
        <input
          id="promo-valeur"
          type="number"
          inputMode="numeric"
          value={valeur}
          onChange={(e) => setValeur(e.target.value)}
          placeholder={type === 'pourcentage' ? 'Ex. 10' : 'Ex. 500'}
        />
        <label htmlFor="promo-debut">Début</label>
        <input id="promo-debut" type="date" value={debut} onChange={(e) => setDebut(e.target.value)} />
        <label htmlFor="promo-fin">Fin</label>
        <input id="promo-fin" type="date" value={fin} onChange={(e) => setFin(e.target.value)} />
        {produit && (
          <p className="etiquette">
            Prix actuel : {fcfa(produit.prixVente)} → prix remisé :{' '}
            {type === 'pourcentage'
              ? fcfa(Math.round((produit.prixVente * (100 - (parseInt(valeur, 10) || 0))) / 100))
              : fcfa(Math.max(0, produit.prixVente - (parseInt(valeur, 10) || 0)))}
          </p>
        )}
        {erreur && (
          <div className="bandeau-erreur" role="alert">{erreur}</div>
        )}
        {message && <div className="bandeau-info">{message}</div>}
        <button type="button" className="btn btn-primaire" onClick={() => void creerPromotion()}>
          Créer la promotion
        </button>
      </div>

      <div className="carte">
        <h3 style={{ marginTop: 0 }}>Promotions ({promotions.length})</h3>
        {promotions.length === 0 && <p>Aucune promotion pour le moment.</p>}
        {promotions.map((p) => {
          const prod = PRODUITS.find((x) => x.id === p.produitId);
          return (
            <div key={p.id} style={{ padding: '8px 0', borderBottom: '1px solid #d9d9d9' }}>
              <div className="ligne">
                <span><strong>{prod?.nom ?? p.produitId}</strong> — {libellePromotion(p)}</span>
                <span className={`pastille ${p.actif ? 'pastille-ok' : 'pastille-ambre'}`}>{p.actif ? 'Active' : 'Désactivée'}</span>
              </div>
              <p className="etiquette" style={{ marginBottom: 0 }}>
                Du {p.debut} au {p.fin}
              </p>
              <p className="etiquette" style={{ marginTop: 0 }}>
                Créée le {p.creeLe} par {p.creePar}
              </p>
              <button type="button" className="btn btn-secondaire btn-petit" onClick={() => void basculerPromotion(p)}>
                {p.actif ? 'Désactiver' : 'Réactiver'}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/* --- Paiements & registre (v0.9.0, A15) ---------------------------------------
   Trois vues en un écran : (1) les moyens de paiement enregistrés par les
   boutiquiers — AFFICHÉS MASQUÉS UNIQUEMENT, il n'existe aucun numéro
   complet à voir ; (2) les règlements reçus sur le compte entreprise
   (totaux par moyen et par boutique) ; (3) le registre des transactions
   (référence, montant, statut, journal d'audit horodaté). Le bouton
   « Actualiser (serveur) » rapatrie le registre serveur quand on est en
   ligne (fusion par référence, sans doublon). */
export function PaiementsAdmin({ magasin }: { magasin: Magasin }) {
  const [detailReference, setDetailReference] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [erreur, setErreur] = useState('');
  const [motifRefus, setMotifRefus] = useState('');
  const [demandeRefusId, setDemandeRefusId] = useState<string | null>(null);
  const [messageDemandes, setMessageDemandes] = useState('');
  const [erreurDemandes, setErreurDemandes] = useState('');

  const demandes = magasin.etat.demandesChangementMoyen;
  const demandesEnAttente = demandes.filter((d) => d.statut === 'en_attente');
  const demandesTraitees = demandes.filter((d) => d.statut !== 'en_attente');

  function traiterDemande(demandeId: string, decision: 'appliquer' | 'refuser') {
    const erreurTraitement = magasin.traiterDemandeChangementMoyen(
      demandeId,
      decision,
      decision === 'refuser' ? motifRefus : undefined,
    );
    if (erreurTraitement) {
      setErreurDemandes(erreurTraitement);
      setMessageDemandes('');
      return;
    }
    const demande = demandes.find((d) => d.id === demandeId);
    setErreurDemandes('');
    setMessageDemandes(
      decision === 'appliquer'
        ? `Demande appliquée : le moyen par défaut de ${demande?.boutiqueId ?? ''} est maintenant « ${demande?.labelMasque ?? ''} ».`
        : `Demande refusée (${demande?.labelMasque ?? ''}) — le boutiquier verra le motif.`,
    );
    setMotifRefus('');
    setDemandeRefusId(null);
  }

  // 0.9.7 §10.1 : recherche + puces de filtre du registre.
  const [rechercheRegistre, setRechercheRegistre] = useState('');
  const [filtreRegistre, setFiltreRegistre] = useState<'tout' | 'orange_money' | 'moov_money' | 'wave' | 'especes' | 'en_attente'>('tout');
  const champRegistreRef = useRef<HTMLInputElement | null>(null);
  const moyensParBoutique = magasin.etat.moyensEnregistres;
  const registre = magasin.etat.registreTransactions;
  const registreFiltre = registre.filter((t) => {
    const rech = normaliserRecherche(rechercheRegistre.trim());
    const okRech =
      rech === '' ||
      normaliserRecherche(t.reference).includes(rech) ||
      normaliserRecherche(t.commandeId ?? '').includes(rech);
    const okFiltre =
      filtreRegistre === 'tout'
        ? true
        : filtreRegistre === 'en_attente'
          ? t.statut === 'EN_ATTENTE'
          : t.moyen === filtreRegistre;
    return okRech && okFiltre;
  });
  const recus = registre.filter((t) => t.statut === 'PAYE' || t.statut === 'SIMULATION_PAYE');
  // 0.9.4 (audit B §13.1) : payé et simulation ne sont JAMAIS mélangés
  // dans un seul total — deux totaux, deux ventilations par moyen, et
  // par boutique. Une transaction est une simulation si son drapeau
  // l'indique ou si son statut est SIMULATION_PAYE.
  const estSimulation = (t: TransactionRegistre) => t.simulation || t.statut === 'SIMULATION_PAYE';
  const recusPayes = recus.filter((t) => !estSimulation(t));
  const recusSimulation = recus.filter((t) => estSimulation(t));
  const totalPaye = recusPayes.reduce((s, t) => s + t.montant, 0);
  const totalSimulation = recusSimulation.reduce((s, t) => s + t.montant, 0);
  const recusPayesParMoyen: Record<string, number> = {};
  recusPayes.forEach((t) => {
    recusPayesParMoyen[t.moyen] = (recusPayesParMoyen[t.moyen] ?? 0) + t.montant;
  });
  const recusSimulationParMoyen: Record<string, number> = {};
  recusSimulation.forEach((t) => {
    recusSimulationParMoyen[t.moyen] = (recusSimulationParMoyen[t.moyen] ?? 0) + t.montant;
  });
  const recusParBoutique: Record<string, { nom: string; paye: number; simulation: number }> = {};
  recus.forEach((t) => {
    const cle = t.boutiqueId ?? 'sans-boutique';
    const precedent = recusParBoutique[cle] ?? { nom: t.boutiqueNom ?? 'Caisse du livreur', paye: 0, simulation: 0 };
    if (estSimulation(t)) precedent.simulation += t.montant;
    else precedent.paye += t.montant;
    recusParBoutique[cle] = precedent;
  });

  /** Moyen serveur -> moyen mobile (registre tiré du serveur). */
  function moyenServeurVersMobile(moyen: string): TransactionRegistre['moyen'] {
    switch (moyen) {
      case 'ORANGE_MONEY':
        return 'orange_money';
      case 'MOOV_MONEY':
        return 'moov_money';
      case 'WAVE':
        return 'wave';
      case 'CARTE_BANCAIRE':
        return 'carte_bancaire';
      default:
        return 'especes';
    }
  }

  async function actualiserServeur() {
    if (!magasin.enLigne) {
      setErreur('Connexion internet requise pour actualiser depuis le serveur.');
      setMessage('');
      return;
    }
    try {
      const session = magasin.etat.session;
      const lignes = await appelApi<Record<string, unknown>[]>('/transactions', {
        ctx: session ? { session } : { roleDev: magasin.etat.role ?? ('admin' as const) },
      });
      const serveur: TransactionRegistre[] = lignes.map((l) => {
        let journal: { date: string; evenement: string }[] = [];
        try {
          const brut = l.journal;
          journal = Array.isArray(brut) ? (brut as { date: string; evenement: string }[]) : JSON.parse(String(brut ?? '[]')) as { date: string; evenement: string }[];
        } catch {
          journal = [];
        }
        return {
          id: String(l.reference ?? l.id ?? ''),
          reference: String(l.reference ?? l.id ?? ''),
          type: (l.type as TransactionRegistre['type']) ?? 'paiement_commande',
          commandeId: (l.commandeId as string | undefined) ?? undefined,
          boutiqueId: (l.boutiqueId as string | undefined) ?? undefined,
          boutiqueNom: (l.boutiqueNom as string | undefined) ?? undefined,
          moyen: moyenServeurVersMobile(String(l.moyen ?? 'ESPECES')),
          montant: Number(l.montant ?? 0),
          statut: (l.statut as TransactionRegistre['statut']) ?? 'EN_ATTENTE',
          simulation: Boolean(l.simulation),
          date: formaterDate(new Date(String(l.creeLe ?? l.date ?? ''))),
          journal,
        };
      });
      magasin.fusionnerTransactionsServeur(serveur);
      setErreur('');
      setMessage(`${serveur.length} transaction(s) rapatriée(s) du serveur — registre à jour.`);
    } catch {
      setErreur('Le serveur n’a pas répondu — le registre local reste affiché.');
      setMessage('');
    }
  }

  return (
    <div className="page espace-admin">
      <Synchro magasin={magasin} />
      <h1>Paiements &amp; registre</h1>
      <div className="bandeau-simulation">
        Paiements SIMULÉS (EXEMPLE) — aucun argent réel n’a bougé. Comptes affichés masqués.
      </div>
      <p className="etiquette">
        Moyens de paiement enregistrés (masqués), règlements reçus sur le compte entreprise,
        registre des transactions avec journal d’audit. Données EXEMPLE.
      </p>
      <RegleConfidentialite />

      <div className="carte">
        <h3 style={{ marginTop: 0 }}>Moyens de paiement enregistrés, par boutique</h3>
        <p className="etiquette">
          Seul l’affichage masqué est conservé (+223 ••• •• 01, •••• 1234) — aucun numéro
          complet, aucun PIN, aucun CVV n’est stocké, il n’y a donc rien à « démasquer ».
        </p>
        {Object.keys(moyensParBoutique).length === 0 && <p>Aucun moyen enregistré pour le moment.</p>}
        {Object.entries(moyensParBoutique).map(([boutiqueId, moyens]) => {
          const boutique = magasin.boutiques.find((b) => b.id === boutiqueId);
          const actifs = moyens.filter((m) => m.actif);
          if (actifs.length === 0) return null;
          const defaut = boutique?.moyenPaiementDefaut;
          return (
            <div key={boutiqueId} style={{ padding: '8px 0', borderBottom: '1px solid #d9d9d9' }}>
              <p style={{ margin: '0 0 6px' }}>
                <strong>{boutique?.nom ?? boutiqueId}</strong>
                {defaut && (
                  <span className="etiquette"> — Par défaut : {defaut.labelMasque}</span>
                )}
              </p>
              {actifs.map((m) => (
                <div className="ligne" key={m.id}>
                  <span>{m.labelMasque}{m.reseau ? ` · ${m.reseau}` : ''}{m.titulaire ? ` · ${m.titulaire}` : ''}</span>
                  <span className="etiquette">
                    {defaut?.moyenId === m.id ? 'Par défaut · ' : ''}Enregistré le {m.creeLe}
                  </span>
                </div>
              ))}
            </div>
          );
        })}
      </div>

      <div className="carte">
        <h3 style={{ marginTop: 0 }}>Demandes de changement de moyen de paiement ({demandesEnAttente.length} en attente)</h3>
        <p className="etiquette">
          Un boutiquier peut demander à l’admin de changer son moyen de paiement par défaut.
          Appliquez la demande pour changer le défaut de sa boutique, ou refusez-la avec un motif
          que le boutiquier verra.
        </p>
        {erreurDemandes && (
          <div className="bandeau-erreur" role="alert">{erreurDemandes}</div>
        )}
        {messageDemandes && <div className="bandeau-info">{messageDemandes}</div>}
        {demandesEnAttente.length === 0 && <p>Aucune demande en attente.</p>}
        {demandesEnAttente.map((d) => {
          const boutique = magasin.boutiques.find((b) => b.id === d.boutiqueId);
          return (
            <div key={d.id} style={{ padding: '8px 0', borderBottom: '1px solid #d9d9d9' }}>
              <div className="ligne">
                <span><strong>{boutique?.nom ?? d.boutiqueId}</strong> → {d.labelMasque}</span>
                <span className="etiquette">Demandé le {d.creeLe}</span>
              </div>
              <p className="etiquette">
                Moyen actuel : {boutique?.moyenPaiementDefaut.labelMasque ?? '—'} · Nouveau moyen demandé : {d.labelMasque}
                {d.reseau ? ` · ${d.reseau}` : ''}
              </p>
              <div className="rangee-actions">
                <button type="button" className="btn btn-primaire btn-petit" onClick={() => traiterDemande(d.id, 'appliquer')}>
                  Appliquer
                </button>
                {demandeRefusId !== d.id && (
                  <button type="button" className="btn btn-danger-doux btn-petit" onClick={() => setDemandeRefusId(d.id)}>
                    Refuser
                  </button>
                )}
              </div>
              {demandeRefusId === d.id && (
                <div style={{ marginTop: 8 }}>
                  <label htmlFor={`motif-refus-${d.id}`}>Motif du refus</label>
                  <input
                    id={`motif-refus-${d.id}`}
                    type="text"
                    value={motifRefus}
                    onChange={(e) => setMotifRefus(e.target.value)}
                    placeholder="Ex. Compte non vérifié — envoyez un justificatif"
                  />
                  <div className="rangee-actions" style={{ marginTop: 8 }}>
                    {/* 0.9.4 : un refus confirmé est un danger (rouge),
                        pas un primaire vert (audit B §13.2). */}
                    <button type="button" className="btn btn-danger btn-petit" onClick={() => traiterDemande(d.id, 'refuser')}>
                      Confirmer le refus
                    </button>
                    <button type="button" className="btn btn-secondaire btn-petit" onClick={() => { setDemandeRefusId(null); setMotifRefus(''); }}>
                      Annuler
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
        {demandesTraitees.length > 0 && (
          <>
            <h3 style={{ marginTop: 16 }}>Demandes traitées</h3>
            {demandesTraitees.map((d) => {
              const boutique = magasin.boutiques.find((b) => b.id === d.boutiqueId);
              return (
                <div className="ligne" key={d.id}>
                  <span>{boutique?.nom ?? d.boutiqueId} → {d.labelMasque}</span>
                  <span className="etiquette">
                    {libelleStatutDemande(d.statut)}
                    {d.traiteLe ? ` le ${d.traiteLe}` : ''}
                    {d.statut === 'refusee' && d.motifRefus ? ` — ${d.motifRefus}` : ''}
                  </span>
                </div>
              );
            })}
          </>
        )}
      </div>

      <div className="carte">
        <h3 style={{ marginTop: 0 }}>Règlements reçus sur le compte entreprise</h3>
        <div className="ligne"><span>Payé (réel, à vérifier)</span><strong>{fcfa(totalPaye)}</strong></div>
        <div className="ligne"><span>Simulation (démo)</span><strong>{fcfa(totalSimulation)}</strong></div>
        <p className="etiquette">
          Les montants payés et les montants simulés sont toujours séparés — jamais mélangés.
          Les paiements en espèces « En attente » ne sont pas dans ces totaux : ils
          n’arrivent sur le compte qu’une fois encaissés par le livreur et remis à l’admin.
        </p>
        <h3 style={{ marginTop: 16 }}>Payé, par moyen</h3>
        {Object.entries(recusPayesParMoyen).map(([moyen, montant]) => (
          <div className="ligne" key={moyen}>
            <span>{moyen === 'especes' ? 'Espèces' : moyen === 'orange_money' ? 'Orange Money' : moyen === 'moov_money' ? 'Moov Money' : moyen === 'wave' ? 'Wave' : 'Carte bancaire'}</span>
            <strong>{fcfa(montant)}</strong>
          </div>
        ))}
        {Object.keys(recusPayesParMoyen).length === 0 && <p className="etiquette">Aucun règlement payé pour le moment.</p>}
        <h3 style={{ marginTop: 16 }}>Simulation, par moyen</h3>
        {Object.entries(recusSimulationParMoyen).map(([moyen, montant]) => (
          <div className="ligne" key={moyen}>
            <span>{moyen === 'especes' ? 'Espèces' : moyen === 'orange_money' ? 'Orange Money' : moyen === 'moov_money' ? 'Moov Money' : moyen === 'wave' ? 'Wave' : 'Carte bancaire'}</span>
            <strong>{fcfa(montant)}</strong>
          </div>
        ))}
        {Object.keys(recusSimulationParMoyen).length === 0 && <p className="etiquette">Aucune simulation pour le moment.</p>}
        <h3 style={{ marginTop: 16 }}>Par boutique</h3>
        {Object.entries(recusParBoutique).map(([id, v]) => (
          <div key={id}>
            <div className="ligne"><span>{v.nom} — payé</span><strong>{fcfa(v.paye)}</strong></div>
            {v.simulation > 0 && (
              <div className="ligne"><span>{v.nom} — simulation</span><strong>{fcfa(v.simulation)}</strong></div>
            )}
          </div>
        ))}
      </div>

      <div className="carte">
        <h3 style={{ marginTop: 0 }}>Registre des transactions ({registreFiltre.length})</h3>
        <div className="champ-recherche-wrap">
          <input
            ref={champRegistreRef}
            className="champ-recherche"
            type="search"
            placeholder="Rechercher une référence…"
            value={rechercheRegistre}
            onChange={(e) => setRechercheRegistre(e.target.value)}
            aria-label="Rechercher une référence"
          />
          {rechercheRegistre !== '' && (
            <button
              type="button"
              className="champ-effacer"
              aria-label="Effacer la recherche"
              onClick={() => {
                setRechercheRegistre('');
                champRegistreRef.current?.focus();
              }}
            >
              <Icone nom="croix" taille={20} />
            </button>
          )}
        </div>
        <div className="chips" role="group" aria-label="Filtrer le registre par moyen">
          {(
            [
              ['tout', 'Tout'],
              ['orange_money', 'Orange Money'],
              ['moov_money', 'Moov'],
              ['wave', 'Wave'],
              ['especes', 'Espèces'],
              ['en_attente', 'En attente'],
            ] as const
          ).map(([id, label]) => (
            <button key={id} type="button" className={`chip ${filtreRegistre === id ? 'actif' : ''}`} onClick={() => setFiltreRegistre(id)}>
              {label}
            </button>
          ))}
        </div>
        <button type="button" className="btn btn-secondaire" disabled={!magasin.enLigne} onClick={() => void actualiserServeur()}>
          Actualiser (serveur)
        </button>
        {erreur && (
          <div className="bandeau-erreur espacement-haut" role="alert">{erreur}</div>
        )}
        {message && <div className="bandeau-info espacement-haut">{message}</div>}
        {registreFiltre.length === 0 && <p>Aucune transaction pour ce filtre.</p>}
        {registreFiltre.map((t) => (
          <div key={t.reference} style={{ padding: '8px 0', borderBottom: '1px solid #d9d9d9' }}>
            <div className="ligne">
              <span><strong>{t.reference}</strong> · {t.commandeId ?? libelleTypeTransaction(t.type)}</span>
              <strong>{fcfa(t.montant)}</strong>
            </div>
            <p className="etiquette">
              {t.boutiqueNom ?? 'Caisse du livreur'} · {t.moyen === 'especes' ? 'Espèces' : t.moyen === 'orange_money' ? 'Orange Money' : t.moyen === 'moov_money' ? 'Moov Money' : t.moyen === 'wave' ? 'Wave' : 'Carte bancaire'} · {libelleStatutTransaction(t.statut, t.simulation)}
              {t.simulation ? ' · SIMULATION' : ''} · {t.date}
            </p>
            <button
              type="button"
              className="btn btn-secondaire btn-petit"
              onClick={() => setDetailReference(detailReference === t.reference ? null : t.reference)}
              aria-expanded={detailReference === t.reference}
            >
              {detailReference === t.reference ? 'Masquer le journal' : 'Voir le journal d’audit'}
            </button>
            {detailReference === t.reference && (
              <ul className="liste-simple" style={{ marginTop: 8 }}>
                {t.journal.map((e, i) => (
                  <li key={i}>
                    <div className="ligne"><span>{e.evenement}</span><span className="etiquette">{e.date}</span></div>
                  </li>
                ))}
                {t.journal.length === 0 && <li>Aucun événement journalisé.</li>}
              </ul>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
