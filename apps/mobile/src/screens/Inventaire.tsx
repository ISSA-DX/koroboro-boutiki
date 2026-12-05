// ---------------------------------------------------------------------------
// « Mon inventaire » (v0.4.0) — plateforme d'inventaire du boutiquier
// ---------------------------------------------------------------------------
// La vue du boutiquier : son stock, ses ventes du jour, son comptage, ses
// ajustements. Vue différente de celle de l'admin, but différent : ici on
// AGIT sur son propre stock ; l'admin, lui, REGARDE tous les stocks pour
// décider des livraisons. Les chiffres viennent du même helper partagé
// (inventaireBoutique, data/admin.ts) que la vue admin « Stock en temps
// réel » : une vente enregistrée ici se reflète là-bas automatiquement.
// Tout fonctionne hors ligne : l'état local d'abord, la file de synchro
// ensuite (daily_sale / stock_count / stock_adjust, docs/SYNC.md).
// Données EXEMPLE étiquetées ; quantités seules, jamais de montants.
// ---------------------------------------------------------------------------

import { useMemo, useState } from 'react';
import { REGLES, jourISO, normaliserRecherche, phraseConsommation } from '../data/seed';
import type { Produit } from '../data/seed';
import { inventaireBoutique } from '../data/admin';
import type { useMagasin } from '../lib/store';
import { BandeauExemple, BarreSynchro } from '../components/ui';
import type { NavigationBoutiquier } from './Boutiquier';

type Magasin = ReturnType<typeof useMagasin>;

type TypeAjustement = 'casse' | 'perime' | 'reception' | 'achat';

const LIBELLES_AJUSTEMENT: { id: TypeAjustement; label: string }[] = [
  { id: 'casse', label: 'Casse' },
  { id: 'perime', label: 'Périmé' },
  { id: 'reception', label: 'Réception' },
  { id: 'achat', label: 'Achat ailleurs' },
];

function classePastille(niveau: 'ok' | 'ambre' | 'rouge'): string {
  return niveau === 'ok' ? 'pastille-ok' : niveau === 'ambre' ? 'pastille-ambre' : 'pastille-rouge';
}

function phraseJours(jours: number): string {
  if (!Number.isFinite(jours)) return 'Pas de vente enregistrée pour ce produit.';
  return `${Math.floor(jours)} jour(s) de stock restant(s)`;
}

export function MonInventaire({ magasin, nav }: { magasin: Magasin; nav: NavigationBoutiquier }) {
  const aujourdHui = jourISO();
  const inventaire = useMemo(
    () => inventaireBoutique(magasin.etat.boutiqueId, magasin.etat.stocks, magasin.etat.ventesJour),
    [magasin.etat.boutiqueId, magasin.etat.stocks, magasin.etat.ventesJour],
  );
  const ventesAujourdhui = magasin.etat.ventesJour.filter((v) => v.date === aujourdHui);

  // --- (a) Enregistrer une vente -------------------------------------------
  const [rechercheVente, setRechercheVente] = useState('');
  const [venteProduitId, setVenteProduitId] = useState<string | null>(null);
  const [venteQuantite, setVenteQuantite] = useState(1);
  const [messageVente, setMessageVente] = useState('');
  const [erreurVente, setErreurVente] = useState('');

  const produitsVente = magasin.produits.filter((p) => {
    const rech = normaliserRecherche(rechercheVente.trim());
    return rech === '' || normaliserRecherche(p.nom).includes(rech) || normaliserRecherche(p.categorie).includes(rech);
  });
  const produitVente = venteProduitId ? magasin.produits.find((p) => p.id === venteProduitId) ?? null : null;

  function confirmerVente() {
    if (!produitVente) {
      setErreurVente('Choisissez d’abord un produit ci-dessous.');
      return;
    }
    const erreur = magasin.enregistrerVenteJour(produitVente.id, venteQuantite);
    if (erreur) {
      setErreurVente(erreur);
      setMessageVente('');
      return;
    }
    setErreurVente('');
    setMessageVente(`Vente enregistrée : ${venteQuantite} ${produitVente.nom} vendu(s). Votre stock est mis à jour.`);
    setVenteProduitId(null);
    setVenteQuantite(1);
  }

  // --- (b) Mon stock complet : détail d'un produit --------------------------
  const [detailProduitId, setDetailProduitId] = useState<string | null>(null);
  const detail = detailProduitId ? inventaire.lignes.find((l) => l.produitId === detailProduitId) ?? null : null;

  // --- (c) Comptage ---------------------------------------------------------
  const [comptes, setComptes] = useState<Record<string, string>>({});
  const [messageComptage, setMessageComptage] = useState('');
  const [erreurComptage, setErreurComptage] = useState('');

  function compteDe(ligne: { produitId: string; quantite: number }): number {
    const saisi = comptes[ligne.produitId];
    if (saisi === undefined || saisi === '') return ligne.quantite;
    const v = parseInt(saisi, 10);
    return Number.isNaN(v) ? ligne.quantite : v;
  }

  function phraseEcart(attendu: number, compte: number): string {
    if (compte === attendu) return 'Conforme — aucun écart.';
    if (compte > attendu) return `attendu ${attendu}, compté ${compte} — il y en a ${compte - attendu} de plus.`;
    return `attendu ${attendu}, compté ${compte} — il manque ${attendu - compte}.`;
  }

  function validerComptage() {
    const lignes = inventaire.lignes.map((l) => ({ produitId: l.produitId, quantiteComptee: compteDe(l) }));
    const erreur = magasin.enregistrerComptage(lignes);
    if (erreur) {
      setErreurComptage(erreur);
      setMessageComptage('');
      return;
    }
    setErreurComptage('');
    const ecarts = lignes.filter((l) => {
      const ligne = inventaire.lignes.find((x) => x.produitId === l.produitId)!;
      return l.quantiteComptee !== ligne.quantite;
    }).length;
    setMessageComptage(
      ecarts === 0
        ? 'Comptage validé : tout est conforme, votre stock est confirmé.'
        : `Comptage validé : ${ecarts} produit(s) avec un écart, votre stock est mis à jour.`,
    );
    setComptes({});
  }

  // --- (d) Ajustement -------------------------------------------------------
  const [typeAjustement, setTypeAjustement] = useState<TypeAjustement>('casse');
  const [ajustProduitId, setAjustProduitId] = useState(magasin.produits[0]?.id ?? '');
  const [ajustQuantite, setAjustQuantite] = useState(1);
  const [ajustMotif, setAjustMotif] = useState('');
  const [messageAjust, setMessageAjust] = useState('');
  const [erreurAjust, setErreurAjust] = useState('');
  const produitAjust = magasin.produits.find((p) => p.id === ajustProduitId) ?? null;
  const motifObligatoire = typeAjustement === 'casse' || typeAjustement === 'perime';

  function confirmerAjustement() {
    if (!produitAjust) {
      setErreurAjust('Choisissez un produit.');
      return;
    }
    const erreur = magasin.enregistrerAjustementStock(produitAjust.id, typeAjustement, ajustQuantite, ajustMotif);
    if (erreur) {
      setErreurAjust(erreur);
      setMessageAjust('');
      return;
    }
    setErreurAjust('');
    const libelle = LIBELLES_AJUSTEMENT.find((t) => t.id === typeAjustement)?.label ?? typeAjustement;
    setMessageAjust(`Ajustement enregistré : ${libelle} — ${ajustQuantite} ${produitAjust.nom}. Votre stock est mis à jour.`);
    setAjustQuantite(1);
    setAjustMotif('');
  }

  return (
    <div className="page">
      <BarreSynchro
        enLigne={magasin.enLigne}
        derniereSynchro={magasin.etat.derniereSynchro}
        enAttente={magasin.enAttente}
        onSynchroniser={magasin.synchroniserMaintenant}
      />
      <button type="button" className="btn btn-secondaire btn-petit" onClick={() => nav.allerOnglet('accueil')} style={{ marginBottom: 12 }}>
        ← Retour
      </button>
      <h1>Mon inventaire</h1>
      <p className="etiquette">
        Votre stock, vos ventes du jour, votre comptage — tout votre inventaire, en un seul endroit.
        Quantités seules, jamais de montants. Fonctionne hors ligne : chaque action partira dès que internet revient.
      </p>
      <BandeauExemple />

      <div className="carte">
        <div className="ligne"><span>Produits en alerte</span><strong>{inventaire.nbAlertes} dont {inventaire.nbRuptures} en rupture</strong></div>
        <div className="ligne"><span>Vendus aujourd’hui</span><strong>{inventaire.ventesJourTotal} produit(s)</strong></div>
        <p className="etiquette">
          Seuils (EXEMPLE) : 3 jours de stock = ambre, 1 jour = rouge. Couverture cible : {REGLES.couvertureJours} jours.
        </p>
      </div>

      {/* --- (a) Ventes du jour -------------------------------------------- */}
      <h2>Ventes du jour</h2>
      {ventesAujourdhui.length === 0 ? (
        <p>Aucune vente enregistrée aujourd’hui pour le moment.</p>
      ) : (
        <ul className="liste-simple">
          {ventesAujourdhui.map((v) => {
            const produit = magasin.produits.find((p) => p.id === v.produitId);
            return (
              <li key={v.id}>
                <div className="ligne-stock">
                  {produit && <img src={produit.image} alt={produit.nom} loading="lazy" />}
                  <span className="nom">{v.nom}</span>
                  <strong>{v.quantite} vendu(s)</strong>
                </div>
                <p className="etiquette">{v.creeLe}</p>
              </li>
            );
          })}
        </ul>
      )}

      <div className="carte">
        <h3 style={{ marginTop: 0 }}>Enregistrer une vente</h3>
        <p className="etiquette">2 à 3 gestes : choisissez le produit, la quantité, confirmez.</p>
        <input
          className="champ-recherche"
          type="text"
          placeholder="Rechercher un produit…"
          value={rechercheVente}
          onChange={(e) => setRechercheVente(e.target.value)}
          aria-label="Rechercher un produit à vendre"
        />
        <div className="galerie-alertes">
          {produitsVente.map((p) => (
            <figure key={p.id} style={venteProduitId === p.id ? { outline: '3px solid #14532d', borderRadius: 12 } : undefined}>
              <button
                type="button"
                onClick={() => {
                  setVenteProduitId(p.id);
                  setMessageVente('');
                  setErreurVente('');
                }}
                aria-label={`Vendre ${p.nom}`}
                style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', width: '100%' }}
              >
                <img src={p.image} alt={p.nom} loading="lazy" />
                <figcaption>{p.nom}</figcaption>
                <figcaption>En stock : {magasin.stockDe(p.id)}</figcaption>
              </button>
            </figure>
          ))}
          {produitsVente.length === 0 && <p>Aucun produit ne correspond à votre recherche.</p>}
        </div>
        {produitVente && (
          <div className="espacement-haut">
            <p>
              <strong>{produitVente.nom}</strong> — en stock : {magasin.stockDe(produitVente.id)} · {produitVente.formatVente}
            </p>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <button
                type="button"
                className="btn btn-secondaire"
                style={{ minWidth: 56 }}
                disabled={venteQuantite <= 1}
                onClick={() => setVenteQuantite((q) => Math.max(1, q - 1))}
                aria-label="Enlever un"
              >
                −
              </button>
              <span style={{ fontSize: 28, fontWeight: 800, minWidth: 48, textAlign: 'center' }}>{venteQuantite}</span>
              <button
                type="button"
                className="btn btn-secondaire"
                style={{ minWidth: 56 }}
                disabled={venteQuantite >= magasin.stockDe(produitVente.id)}
                onClick={() => setVenteQuantite((q) => q + 1)}
                aria-label="Ajouter un"
              >
                +
              </button>
            </div>
            <button type="button" className="btn btn-primaire espacement-haut" onClick={confirmerVente}>
              Confirmer la vente — {venteQuantite} {produitVente.nom}
            </button>
          </div>
        )}
        {erreurVente && (
          <div className="bandeau-exemple espacement-haut" role="alert">{erreurVente}</div>
        )}
        {messageVente && <div className="bandeau-info espacement-haut">{messageVente}</div>}
      </div>

      {/* --- (b) Mon stock complet ------------------------------------------ */}
      <h2>Mon stock complet</h2>
      <p className="etiquette">
        Tous les produits de votre boutique, avec la quantité restante, les jours de stock et la quantité à commander.
        Touchez un produit pour voir son détail.
      </p>
      {inventaire.lignes
        .slice()
        .sort((a, b) => (a.alerte === 'rouge' ? 0 : a.alerte === 'ambre' ? 1 : 2) - (b.alerte === 'rouge' ? 0 : b.alerte === 'ambre' ? 1 : 2) || a.produit.nom.localeCompare(b.produit.nom))
        .map((l) => (
          <div className="carte" key={l.produitId}>
            <div className="ligne">
              <strong>{l.produit.nom}</strong>
              <span className={`pastille ${classePastille(l.alerte)}`}>{l.pastilleLabel}</span>
            </div>
            <div className="ligne espacement-haut">
              <img src={l.produit.image} alt={l.produit.nom} loading="lazy" style={{ width: 72, height: 72, objectFit: 'cover', borderRadius: 12 }} />
              <span style={{ fontSize: 24, fontWeight: 800 }}>
                {l.quantite} <small>{l.produit.formatVente}</small>
              </span>
            </div>
            <p className="etiquette">
              {phraseJours(l.joursRestants)}
              {l.quantiteSuggeree > 0 ? ` · À commander : ${l.quantiteSuggeree}` : ' · Stock suffisant pour 7 jours'}
              {l.ventesJour > 0 ? ` · Vendu aujourd’hui : ${l.ventesJour}` : ''}
            </p>
            {l.produit.peremption && <p className="etiquette">Péremption du lot : {l.produit.peremption} (EXEMPLE)</p>}
            <button type="button" className="btn btn-secondaire" onClick={() => setDetailProduitId(l.produitId)}>
              Voir le détail
            </button>
          </div>
        ))}

      {detail && (
        <DetailInventaire
          ligne={detail}
          onFermer={() => setDetailProduitId(null)}
        />
      )}

      {/* --- (c) Comptage ---------------------------------------------------- */}
      <h2>Comptage</h2>
      <p className="etiquette">
        Comptez ce qu’il y a vraiment dans la boutique, produit par produit. L’écart s’affiche en mots simples.
        « Valider le comptage » applique tout d’un coup.
      </p>
      {inventaire.lignes.map((l) => {
        const compte = compteDe(l);
        return (
          <div className="carte" key={l.produitId}>
            <div className="ligne-stock">
              <img src={l.produit.image} alt={l.produit.nom} loading="lazy" />
              <span className="nom">{l.produit.nom}</span>
              <span className="etiquette">Attendu : {l.quantite}</span>
            </div>
            <label htmlFor={`compte-${l.produitId}`}>Quantité comptée dans la boutique</label>
            <input
              id={`compte-${l.produitId}`}
              type="number"
              inputMode="numeric"
              min={0}
              value={comptes[l.produitId] ?? String(l.quantite)}
              onChange={(e) => setComptes((c) => ({ ...c, [l.produitId]: e.target.value }))}
              aria-label={`Quantité comptée de ${l.produit.nom}`}
            />
            <p style={{ fontWeight: compte !== l.quantite ? 700 : 400, color: compte !== l.quantite ? '#b91c1c' : undefined }}>
              {phraseEcart(l.quantite, compte)}
            </p>
          </div>
        );
      })}
      {erreurComptage && (
        <div className="bandeau-exemple" role="alert">{erreurComptage}</div>
      )}
      {messageComptage && <div className="bandeau-info">{messageComptage}</div>}
      <button type="button" className="btn btn-primaire" onClick={validerComptage}>
        Valider le comptage
      </button>

      {/* --- (d) Ajustement -------------------------------------------------- */}
      <h2>Ajustement</h2>
      <p className="etiquette">
        Casse, produit périmé, réception ou achat ailleurs : le stock est corrigé tout de suite, et l’ajustement est
        noté dans l’historique.
      </p>
      <div className="carte">
        <div className="chips" role="tablist" aria-label="Type d’ajustement">
          {LIBELLES_AJUSTEMENT.map((t) => (
            <button
              key={t.id}
              type="button"
              className={`chip ${typeAjustement === t.id ? 'actif' : ''}`}
              onClick={() => {
                setTypeAjustement(t.id);
                setErreurAjust('');
                setMessageAjust('');
              }}
            >
              {t.label}
            </button>
          ))}
        </div>
        <label htmlFor="ajust-produit">Produit</label>
        <select id="ajust-produit" value={ajustProduitId} onChange={(e) => setAjustProduitId(e.target.value)}>
          {magasin.produits.map((p) => (
            <option key={p.id} value={p.id}>{p.nom} — en stock : {magasin.stockDe(p.id)}</option>
          ))}
        </select>
        {produitAjust && (
          <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 12 }}>
            <img src={produitAjust.image} alt={produitAjust.nom} style={{ width: 72, height: 72, objectFit: 'cover', borderRadius: 12 }} />
            <span className="etiquette">{produitAjust.formatVente} · En stock : {magasin.stockDe(produitAjust.id)}</span>
          </div>
        )}
        <label htmlFor="ajust-quantite">Quantité</label>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 12 }}>
          <button
            type="button"
            className="btn btn-secondaire"
            style={{ minWidth: 56 }}
            disabled={ajustQuantite <= 1}
            onClick={() => setAjustQuantite((q) => Math.max(1, q - 1))}
            aria-label="Enlever un"
          >
            −
          </button>
          <span style={{ fontSize: 28, fontWeight: 800, minWidth: 48, textAlign: 'center' }}>{ajustQuantite}</span>
          <button
            type="button"
            className="btn btn-secondaire"
            style={{ minWidth: 56 }}
            onClick={() => setAjustQuantite((q) => q + 1)}
            aria-label="Ajouter un"
          >
            +
          </button>
        </div>
        <label htmlFor="ajust-motif">
          Motif {motifObligatoire ? '(obligatoire)' : '(facultatif)'}
        </label>
        <input
          id="ajust-motif"
          type="text"
          value={ajustMotif}
          onChange={(e) => setAjustMotif(e.target.value)}
          placeholder={motifObligatoire ? 'Ex. carton tombé pendant le rangement' : 'Ex. reçu du grossiste du quartier'}
        />
        {motifObligatoire && (
          <p className="etiquette" style={{ color: '#b91c1c', fontWeight: 700 }}>
            Le motif est obligatoire pour une casse ou un produit périmé.
          </p>
        )}
        {erreurAjust && (
          <div className="bandeau-exemple" role="alert">{erreurAjust}</div>
        )}
        {messageAjust && <div className="bandeau-info">{messageAjust}</div>}
        <button type="button" className="btn btn-primaire" onClick={confirmerAjustement}>
          Enregistrer l’ajustement
        </button>
      </div>

      <button type="button" className="btn btn-secondaire espacement-haut" onClick={() => nav.aller({ vue: 'stock' })}>
        Voir mon stock de base (B20–B24)
      </button>
    </div>
  );
}

/* --- Détail d'un produit (style B21) : jours restants, consommation,
       quantité suggérée, péremption. Lecture seule : pour modifier le
       stock, utilisez le comptage ou l'ajustement ci-dessus. */
function DetailInventaire({
  ligne,
  onFermer,
}: {
  ligne: { produit: Produit; quantite: number; joursRestants: number; quantiteSuggeree: number };
  onFermer: () => void;
}) {
  const p = ligne.produit;
  return (
    <div className="carte carte-ambre espacement-haut">
      <h3 style={{ marginTop: 0 }}>{p.nom}</h3>
      <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
        <img src={p.image} alt={p.nom} style={{ width: 96, height: 96, objectFit: 'cover', borderRadius: 12 }} />
        <div>
          <div className="ligne"><span>Stock actuel</span><span style={{ fontSize: 28, fontWeight: 800 }}>{ligne.quantite}</span></div>
          <p className="etiquette">{p.formatVente}</p>
        </div>
      </div>
      <p>{phraseJours(ligne.joursRestants)}.</p>
      <p>{phraseConsommation(p)}</p>
      {ligne.quantiteSuggeree > 0 ? (
        <p>Pour {REGLES.couvertureJours} jours, commandez {ligne.quantiteSuggeree} {p.formatLivraison.toLowerCase()}(s).</p>
      ) : (
        <p>Votre stock couvre déjà {REGLES.couvertureJours} jours.</p>
      )}
      <p className="etiquette">
        Péremption du lot : {p.peremption ?? 'pas de date saisie'} (EXEMPLE) · Seuil d’alerte : {REGLES.seuilAmbreJours} jours (ambre) / {REGLES.seuilRougeJours} jour (rouge).
      </p>
      <button type="button" className="btn btn-secondaire" onClick={onFermer}>Fermer le détail</button>
    </div>
  );
}
