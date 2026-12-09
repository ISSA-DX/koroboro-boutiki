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

import { useEffect, useMemo, useState } from 'react';
import { REGLES, STATUTS_COMMANDE, jourISO, libellePaiement, libellePromotion, normaliserRecherche, phraseConsommation, prixAvecPromotion, promotionApplicable } from '../data/seed';
import type { Commande, Produit } from '../data/seed';
import { estNouveauProduit, inventaireBoutique, pastilleStockBoutique, tendanceHebdo, ventes14jPour, ventesHebdoPour } from '../data/admin';
import { prixPublie, useAdmin } from '../lib/adminStore';
import { fcfa } from '../lib/format';
import type { useMagasin } from '../lib/store';
import { BandeauExemple, BarreSynchro, Compteur, JaugeStock } from '../components/ui';
import { Icone } from '../components/icones';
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

export function MonInventaire({
  magasin,
  nav,
  // 0.9.4 : filtre fourni par App.tsx (l'accueil « Alertes » passe
  // « À surveiller » via nav.aller ; le menu haut « Inventaire » rouvre
  // sans filtre) ; produitId pré-sélectionne la vente (depuis
  // « Vendre ce produit » du stock, transmis par App.tsx).
  filtre,
  produitId,
}: {
  magasin: Magasin;
  nav: NavigationBoutiquier;
  filtre?: string;
  produitId?: string;
}) {
  const aujourdHui = jourISO();
  const inventaire = useMemo(
    () => inventaireBoutique(magasin.etat.boutiqueId, magasin.etat.stocks, magasin.etat.ventesJour),
    [magasin.etat.boutiqueId, magasin.etat.stocks, magasin.etat.ventesJour],
  );
  const ventesAujourdhui = magasin.etat.ventesJour.filter((v) => v.date === aujourdHui);

  // --- (a) Enregistrer une vente -------------------------------------------
  const [rechercheVente, setRechercheVente] = useState('');
  const [venteProduitId, setVenteProduitId] = useState<string | null>(produitId ?? null);
  const [venteQuantite, setVenteQuantite] = useState(1);
  const [messageVente, setMessageVente] = useState('');
  const [erreurVente, setErreurVente] = useState('');
  // Voix (phase 2) : le lien n'est qu'informatif — il affiche un
  // toast « Bientôt disponible », sans aucune fausse promesse.
  const [toastVoix, setToastVoix] = useState('');
  useEffect(() => {
    if (!toastVoix) return;
    const minuteur = window.setTimeout(() => setToastVoix(''), 4000);
    return () => window.clearTimeout(minuteur);
  }, [toastVoix]);

  // Tiroir-caisse : ventes du jour en FCFA (quantités × prix de vente graine,
  // EXEMPLE — mêmes prix que l'accueil).
  const totalVentesJour = ventesAujourdhui.reduce((s, v) => {
    const p = magasin.produits.find((x) => x.id === v.produitId);
    return s + (p ? p.prixVente * v.quantite : 0);
  }, 0);
  const nbProduitsVendusJour = ventesAujourdhui.reduce((s, v) => s + v.quantite, 0);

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

  // --- (c) Comptage : état déclaré ici (avant le filtre) car le filtre
  // « Écarts seulement » le lit déjà au rendu. ---------------------------
  // Quantités comptées au compteur (design v2) : nombre par produit, pas de
  // champ à taper. Par défaut, la quantité attendue.
  const [comptes, setComptes] = useState<Record<string, number>>({});
  const [messageComptage, setMessageComptage] = useState('');
  const [erreurComptage, setErreurComptage] = useState('');
  // 0.9.4 (maquette 10) : carte de stock ouverte — son panneau de
  // comptage s'affiche juste sous elle, dans la même carte.
  const [compteOuvert, setCompteOuvert] = useState<string | null>(null);

  function compteDe(ligne: { produitId: string; quantite: number }): number {
    return comptes[ligne.produitId] ?? ligne.quantite;
  }

  function phraseEcart(attendu: number, compte: number): string {
    if (compte === attendu) return 'Conforme — aucun écart.';
    if (compte > attendu) return `attendu ${attendu}, compté ${compte} — il y en a ${compte - attendu} de plus.`;
    return `attendu ${attendu}, compté ${compte} — il manque ${attendu - compte}.`;
  }

  // --- (b) Mon stock complet ------------------------------------------------
  // 0.9.0 (D36) : « Voir le détail » ouvre la page détail (nav.aller) —
  // plus de panneau en ligne (bug signalé par Issa : le panneau s'affichait
  // tout en bas de la liste, invisible sans défiler).

  // Filtres en chips (design v2) : Tout / À surveiller / En rupture / Nouveau.
  // « Nouveau » isole les produits pas encore reçus (jamais une rupture).
  // Tri par urgence : rouges d'abord, puis ambres, puis OK.
  type FiltreInventaire = 'tout' | 'surveiller' | 'rupture' | 'nouveau' | 'ecarts';
  const [filtreStock, setFiltreStock] = useState<FiltreInventaire>(filtre === 'À surveiller' ? 'surveiller' : 'tout');
  const lignesStock = inventaire.lignes
    .filter((l) => {
      if (filtreStock === 'surveiller') return l.alerte === 'ambre' && !estNouveauProduit(l.produit, l.quantite);
      if (filtreStock === 'rupture') return l.alerte === 'rouge';
      if (filtreStock === 'nouveau') return estNouveauProduit(l.produit, l.quantite);
      // 0.9.4 : « Écarts seulement » — les produits dont le comptage
      // en cours diffère du stock attendu.
      if (filtreStock === 'ecarts') return compteDe(l) !== l.quantite;
      return true;
    })
    .slice()
    .sort((a, b) => (a.alerte === 'rouge' ? 0 : a.alerte === 'ambre' ? 1 : 2) - (b.alerte === 'rouge' ? 0 : b.alerte === 'ambre' ? 1 : 2) || a.produit.nom.localeCompare(b.produit.nom));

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
        <span className="icone-texte"><Icone nom="fleche-gauche" taille={18} /> Retour</span>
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
      <div className="tiroir">
        <span className="libelle">Tiroir-caisse — aujourd’hui</span>
        <div className="tiroir-montant">{fcfa(totalVentesJour)}</div>
        <div className="sous">
          {ventesAujourdhui.length} vente(s) · {nbProduitsVendusJour} produit(s) vendu(s) · Données EXEMPLE
        </div>
      </div>
      {ventesAujourdhui.length === 0 ? (
        <div className="etat-vide">
          <h3>Aucune vente pour le moment</h3>
          <p className="etiquette">Aucune vente enregistrée aujourd’hui pour le moment. Enregistrez votre première vente ci-dessous.</p>
        </div>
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
        {/* Micro « Parler pour vendre » (voix, phase 2) : un lien discret —
            la fonction n'existe pas encore, elle ne prend pas la place
            d'une action. */}
        <button
          type="button"
          className="btn-lien"
          aria-label="Parler pour vendre — bientôt disponible"
          onClick={() => setToastVoix('Parler pour vendre — bientôt disponible.')}
        >
          Parler pour vendre
        </button>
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
                className="btn-lien"
                onClick={() => {
                  setVenteProduitId(p.id);
                  setMessageVente('');
                  setErreurVente('');
                }}
                aria-label={`Vendre ${p.nom}`}
                style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', width: '100%', textDecoration: 'none' }}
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
            <Compteur
              valeur={venteQuantite}
              min={1}
              max={Math.max(1, magasin.stockDe(produitVente.id))}
              onChanger={(v) => setVenteQuantite(v)}
              libelle={produitVente.nom}
            />
            <button type="button" className="btn btn-primaire espacement-haut" onClick={confirmerVente}>
              Confirmer la vente — {venteQuantite} {produitVente.nom}
            </button>
          </div>
        )}
        {erreurVente && (
          <div className="bandeau-erreur espacement-haut" role="alert">{erreurVente}</div>
        )}
        {messageVente && <div className="bandeau-info espacement-haut">{messageVente}</div>}
      </div>
      {toastVoix && (
        <div className="toast" role="status">
          <span className="toast-icone"><Icone nom="coche" taille={18} /></span>
          <span style={{ flex: 1 }}>{toastVoix}</span>
        </div>
      )}

      {/* --- (b) Mon stock complet ------------------------------------------ */}
      <h2>Mon stock complet</h2>
      <p className="etiquette">
        Tous les produits de votre boutique, avec la quantité restante, les jours de stock et la quantité à commander.
        Touchez un produit pour voir son détail.
      </p>
      <div className="chips" role="tablist" aria-label="Filtrer le stock">
        {(
          [
            ['tout', 'Tout'],
            ['surveiller', 'À surveiller'],
            ['rupture', 'En rupture'],
            ['nouveau', 'Nouveau'],
            ['ecarts', 'Écarts seulement'],
          ] as const
        ).map(([id, label]) => (
          <button key={id} type="button" className={`chip ${filtreStock === id ? 'actif' : ''}`} onClick={() => setFiltreStock(id)}>
            {label}
          </button>
        ))}
      </div>
      <p className="etiquette">Triés par urgence : les plus urgents d’abord.</p>
      {lignesStock.length === 0 && <p>Aucun produit dans cette liste.</p>}
      {lignesStock.map((l) => (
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
          <JaugeStock jours={l.joursRestants} stock={l.quantite} nouveau={estNouveauProduit(l.produit, l.quantite)} />
          <p className="etiquette">
            {phraseJours(l.joursRestants)}
            {l.quantiteSuggeree > 0 ? ` · À commander : ${l.quantiteSuggeree}` : ' · Stock suffisant pour 7 jours'}
            {l.ventesJour > 0 ? ` · Vendu aujourd’hui : ${l.ventesJour}` : ''}
          </p>
          {l.produit.peremption && <p className="etiquette">Péremption du lot : {l.produit.peremption} (EXEMPLE)</p>}
          {/* 0.9.4 (maquette 10) : la carte n'est plus cliquable en bloc —
              une seule action par bouton. « Compter ce produit » ouvre le
              panneau de comptage juste sous la carte, dans la même carte. */}
          <button
            type="button"
            className="btn btn-secondaire"
            onClick={() => setCompteOuvert(compteOuvert === l.produitId ? null : l.produitId)}
            aria-expanded={compteOuvert === l.produitId}
          >
            {compteOuvert === l.produitId ? 'Masquer le comptage' : 'Compter ce produit'}
          </button>
          {compteOuvert === l.produitId && (
            <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--bordure)' }}>
              <strong>Compter ce produit</strong>
              <div className="ligne" style={{ marginTop: 8 }}>
                <Compteur
                  valeur={compteDe(l)}
                  min={0}
                  max={99}
                  onChanger={(v) => setComptes((c) => ({ ...c, [l.produitId]: v }))}
                  libelle={`Quantité comptée de ${l.produit.nom}`}
                />
                <div>
                  <div><strong>Stock compté : {compteDe(l)}</strong></div>
                  <div className="etiquette">Écart : {compteDe(l) - l.quantite}</div>
                </div>
              </div>
              <p style={{ fontWeight: compteDe(l) !== l.quantite ? 700 : 400, color: compteDe(l) !== l.quantite ? '#b91c1c' : undefined }}>
                {phraseEcart(l.quantite, compteDe(l))}
              </p>
              <button
                type="button"
                className="btn btn-secondaire"
                onClick={() => {
                  const erreur = magasin.enregistrerComptage([{ produitId: l.produitId, quantiteComptee: compteDe(l) }]);
                  if (erreur) {
                    setErreurComptage(erreur);
                    return;
                  }
                  setErreurComptage('');
                  setComptes((c) => {
                    const copie = { ...c };
                    delete copie[l.produitId];
                    return copie;
                  });
                  setCompteOuvert(null);
                  setMessageComptage(
                    compteDe(l) === l.quantite
                      ? `Comptage validé : ${l.produit.nom} est conforme.`
                      : `Comptage validé : ${l.produit.nom} — écart enregistré, votre stock est mis à jour.`,
                  );
                }}
              >
                Enregistrer le comptage
              </button>
              <div className="centre" style={{ marginTop: 4 }}>
                <button
                  type="button"
                  className="btn-lien"
                  aria-label="Parler pour vendre — bientôt disponible"
                  onClick={() => setToastVoix('Parler pour vendre — bientôt disponible.')}
                >
                  Parler pour vendre
                </button>
              </div>
            </div>
          )}
          <button
            type="button"
            className="btn btn-secondaire espacement-haut"
            onClick={() => nav.aller({ vue: 'detail-produit', produitId: l.produitId })}
          >
            Voir le détail
          </button>
        </div>
      ))}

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
            <p style={{ marginTop: 10, marginBottom: 8 }}>
              <strong>Quantité comptée dans la boutique</strong>
            </p>
            <Compteur
              valeur={compte}
              min={0}
              max={99}
              onChanger={(v) => setComptes((c) => ({ ...c, [l.produitId]: v }))}
              libelle={`Quantité comptée de ${l.produit.nom}`}
            />
            <p style={{ fontWeight: compte !== l.quantite ? 700 : 400, color: compte !== l.quantite ? '#b91c1c' : undefined }}>
              {phraseEcart(l.quantite, compte)}
            </p>
          </div>
        );
      })}
      {erreurComptage && (
        <div className="bandeau-erreur" role="alert">{erreurComptage}</div>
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
        <p style={{ marginTop: 0, marginBottom: 8 }}>
          <strong>Quantité</strong>
        </p>
        <div style={{ marginBottom: 12 }}>
          <Compteur
            valeur={ajustQuantite}
            min={1}
            max={99}
            onChanger={(v) => setAjustQuantite(v)}
            libelle="Quantité de l’ajustement"
          />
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
          <div className="bandeau-erreur" role="alert">{erreurAjust}</div>
        )}
        {messageAjust && <div className="bandeau-info">{messageAjust}</div>}
        <button type="button" className="btn btn-primaire" onClick={confirmerAjustement}>
          Enregistrer l’ajustement
        </button>
      </div>

      {/* 0.9.4 (maquette 10) : sortie vers l'historique en lien — la boucle
          Inventaire ↔ Stock de base est rompue. Le lien ouvre l'onglet
          « Mouvements » du stock (paramètre transmis par App.tsx). */}
      <div className="centre">
        <button type="button" className="btn-lien" onClick={() => nav.aller({ vue: 'stock', onglet: 'mouvements' })}>
          Voir l’historique des mouvements
        </button>
      </div>
    </div>
  );
}

/* --- Panneau « Compter ce produit » de la page détail (0.9.4, maquette 06) :
   affiché juste sous la carte produit. Un seul produit, un seul compteur :
   l'écart se lit en mots simples, l'enregistrement passe par le mouvement
   « compte » (même règle que le comptage de l'inventaire). */
function CompterProduitDetail({
  magasin,
  produit,
  stock,
}: {
  magasin: Magasin;
  produit: Produit;
  stock: number;
}) {
  const [compte, setCompte] = useState(stock);
  const [message, setMessage] = useState('');
  const [erreur, setErreur] = useState('');
  const ecart = compte - stock;

  function enregistrer() {
    const err = magasin.enregistrerMouvement(produit.id, 'compte', compte, 'compte');
    if (err) {
      setErreur(err);
      setMessage('');
      return;
    }
    setErreur('');
    setMessage(
      ecart === 0
        ? `Comptage enregistré : ${produit.nom} est conforme.`
        : `Comptage enregistré : stock de ${produit.nom} mis à jour à ${compte}.`,
    );
  }

  return (
    <div className="carte">
      <h2>Compter ce produit</h2>
      <div className="ligne">
        <Compteur
          valeur={compte}
          min={0}
          max={99}
          onChanger={(v) => {
            setCompte(v);
            setMessage('');
            setErreur('');
          }}
          libelle={`Quantité comptée de ${produit.nom}`}
        />
        <div>
          <div><strong>Stock compté : {compte}</strong></div>
          <div className="etiquette">Écart : {ecart}</div>
        </div>
      </div>
      {erreur && (
        <div className="bandeau-erreur espacement-haut" role="alert">{erreur}</div>
      )}
      {message && <div className="bandeau-info espacement-haut">{message}</div>}
      <div style={{ marginTop: 12 }}>
        <button type="button" className="btn btn-secondaire" onClick={enregistrer}>
          Enregistrer le comptage
        </button>
      </div>
    </div>
  );
}

/* --- Page détail d'un produit (0.9.0, D36) : vraie page plein écran ---------
   Remplace le panneau en ligne de l'inventaire (bug signalé par Issa : le
   panneau s'affichait tout en bas de la liste, invisible sans défiler).
   Fonctionne pour CHAQUE produit, y compris ceux ajoutés par l'admin depuis
   l'interface : rien n'est codé en dur par produit — tout est calculé à
   partir des données du magasin (ventes, stock, réceptions, livraisons).
   Un produit tout juste créé affiche un état vide propre (aucune vente,
   graphique à 0, stock = stock de départ alloué ou 0) ; les chiffres se
   remplissent au fur et à mesure des ventes et réceptions. Lecture seule :
   pour modifier le stock, utilisez le comptage ou l'ajustement ci-dessus.
   La liste de l'inventaire reste en quantités seules ; cette page montre
   aussi les montants de SES propres achats (commandes passées), demandés
   par Issa. */
export function DetailProduitInventaire({
  magasin,
  produitId,
  nav,
}: {
  magasin: Magasin;
  produitId: string;
  nav: NavigationBoutiquier;
}) {
  const produit = magasin.produits.find((p) => p.id === produitId) ?? null;
  // v0.9.1 (D44) : état admin pour le prix publié et les remises (appelé
  // avant tout retour anticipé — règles des hooks).
  const admin = useAdmin();
  // 0.9.4 (maquette 06) : « Parler pour vendre » discret sous le comptage.
  const [toastVoixDetail, setToastVoixDetail] = useState('');
  useEffect(() => {
    if (!toastVoixDetail) return;
    const minuteur = window.setTimeout(() => setToastVoixDetail(''), 4000);
    return () => window.clearTimeout(minuteur);
  }, [toastVoixDetail]);
  const inventaire = useMemo(
    () => inventaireBoutique(magasin.etat.boutiqueId, magasin.etat.stocks, magasin.etat.ventesJour),
    [magasin.etat.boutiqueId, magasin.etat.stocks, magasin.etat.ventesJour],
  );
  const ligne = produit ? inventaire.lignes.find((l) => l.produitId === produit.id) ?? null : null;
  // Replis si le produit n'a pas (encore) de ligne d'inventaire : stock
  // vivant ou 0, jamais d'erreur.
  const quantite = ligne?.quantite ?? (produit ? magasin.stockDe(produit.id) : 0);
  const joursRestants = ligne?.joursRestants ?? Infinity;
  const quantiteSuggeree = ligne?.quantiteSuggeree ?? 0;
  const pastille = ligne
    ? { niveau: ligne.alerte, label: ligne.pastilleLabel }
    : produit
      ? pastilleStockBoutique(magasin.etat.boutiqueId, produit, quantite)
      : { niveau: 'ok' as const, label: '' };

  if (!produit) {
    return (
      <div className="page">
        <BarreSynchro
          enLigne={magasin.enLigne}
          derniereSynchro={magasin.etat.derniereSynchro}
          enAttente={magasin.enAttente}
          onSynchroniser={magasin.synchroniserMaintenant}
        />
        <button type="button" className="btn btn-secondaire btn-petit" onClick={() => nav.aller({ vue: 'inventaire' })} style={{ marginBottom: 12 }}>
          <span className="icone-texte"><Icone nom="fleche-gauche" taille={18} /> Retour à l'inventaire</span>
        </button>
        <h1>Détail du produit</h1>
        <p>Ce produit n’existe plus dans le catalogue.</p>
        <BandeauExemple />
      </div>
    );
  }

  const p = produit;
  const ventes14jBrut = ventes14jPour(magasin.etat.boutiqueId, p);
  const ventes14j = Number.isFinite(ventes14jBrut) ? ventes14jBrut : 0;
  const ventesJourProduit = magasin.etat.ventesJour
    .filter((v) => v.produitId === p.id)
    .reduce((s, v) => s + v.quantite, 0);
  const aucuneVente = ventes14j === 0 && ventesJourProduit === 0;
  const commandesProduit = magasin.etat.commandes.filter(
    (c) => c.boutiqueId === magasin.etat.boutiqueId && c.lignes.some((l) => l.produitId === p.id),
  );
  const receptions = magasin.etat.mouvements.filter((m) => m.produitId === p.id && m.motif === 'réception');
  const hebdo = ventesHebdoPour(magasin.etat.boutiqueId, p);
  const tendance = tendanceHebdo(hebdo);
  const maxHebdo = Math.max(1, ...hebdo.map((s) => s.unites));
  const plusForte = [...hebdo].reverse().find((s) => s.unites === maxHebdo) ?? hebdo[hebdo.length - 1];
  const derniere = hebdo[hebdo.length - 1];
  const statutLabel = (c: Commande) => STATUTS_COMMANDE.find((s) => s.id === c.statut)?.label ?? c.statut;
  // v0.9.1 (D44) : prix et remise en vigueur sur la fiche produit — même
  // règle que le catalogue boutiquier (serveur d'abord, sinon admin).
  const promotionsDetail =
    magasin.etat.donneesServeur?.promotions && magasin.etat.donneesServeur.promotions.length > 0
      ? magasin.etat.donneesServeur.promotions
      : admin.etat.promotions;
  const prixBrutDetail =
    magasin.etat.donneesServeur?.prix.find((x) => x.id === p.id)?.prixVente ?? prixPublie(p.id, admin.etat).vente;
  const promoDetail = promotionApplicable(promotionsDetail, p.id, prixBrutDetail);
  const prixFinalDetail = promoDetail ? prixAvecPromotion(prixBrutDetail, promoDetail).prixFinal : prixBrutDetail;

  // 0.9.4 (audit I4) : la carte « Stock actuel » suit le niveau — ambre
  // seulement quand le stock est à surveiller, rouge en rupture, neutre
  // quand tout va bien (plus d'ambre systématique).
  const classeCarteStock =
    pastille.niveau === 'ambre'
      ? 'carte carte-ambre espacement-haut'
      : 'carte espacement-haut';
  const styleCarteStock =
    pastille.niveau === 'rouge'
      ? { background: '#fef2f2', border: '1px solid #fecaca' }
      : undefined;

  return (
    <div className="page">
      <BarreSynchro
        enLigne={magasin.enLigne}
        derniereSynchro={magasin.etat.derniereSynchro}
        enAttente={magasin.enAttente}
        onSynchroniser={magasin.synchroniserMaintenant}
      />
      <button type="button" className="btn btn-secondaire btn-petit" onClick={() => nav.aller({ vue: 'inventaire' })} style={{ marginBottom: 12 }}>
        <span className="icone-texte"><Icone nom="fleche-gauche" taille={18} /> Retour à l'inventaire</span>
      </button>
      <h1>{p.nom}</h1>
      <p className="etiquette">
        {p.categorie} · {p.formatVente} (EXEMPLE)
      </p>
      <BandeauExemple />

      {/* --- Stock actuel ----------------------------------------------------- */}
      <div className={classeCarteStock} style={styleCarteStock}>
        <div className="ligne">
          <strong>Stock actuel</strong>
          <span className={`pastille ${classePastille(pastille.niveau)}`}>{pastille.label}</span>
        </div>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <img src={p.image} alt={p.nom} style={{ width: 96, height: 96, objectFit: 'cover', borderRadius: 12 }} />
          <div>
            <div className="ligne"><span>Quantité restante</span><span style={{ fontSize: 28, fontWeight: 800 }}>{quantite}</span></div>
            <p className="etiquette">{p.formatVente}</p>
          </div>
        </div>
        <p>{phraseJours(joursRestants)}.</p>
        <JaugeStock jours={joursRestants} stock={quantite} nouveau={estNouveauProduit(p, quantite)} />
        <p>{phraseConsommation(p)}</p>
        {quantiteSuggeree > 0 ? (
          <p>Pour {REGLES.couvertureJours} jours, commandez {quantiteSuggeree} {p.formatLivraison.toLowerCase()}(s).</p>
        ) : (
          <p>Votre stock couvre déjà {REGLES.couvertureJours} jours.</p>
        )}
        <p className="etiquette">
          Péremption du lot : {p.peremption ?? 'pas de date saisie'} (EXEMPLE) · Seuil d’alerte : {REGLES.seuilAmbreJours} jours (ambre) / {REGLES.seuilRougeJours} jour (rouge).
        </p>
      </div>

      {/* --- Compter ce produit (0.9.4, maquette 06) : le panneau est juste
          sous la carte produit — visible sans défiler, pas en bas de liste. */}
      <CompterProduitDetail magasin={magasin} produit={p} stock={quantite} />

      <div className="centre">
        <button
          type="button"
          className="btn-lien"
          aria-label="Parler pour vendre — bientôt disponible"
          onClick={() => setToastVoixDetail('Parler pour vendre — bientôt disponible.')}
        >
          Parler pour vendre
        </button>
      </div>

      {/* --- Prix ---------------------------------------------------------------- */}
      <h2>Prix</h2>
      {/* Carte produit v3 (0.9.2, D45) : grand prix final, prix barré
          ensuite, légende « l'unité », pastille Promo inchangée. */}
      <div className="carte carte-prix-produit">
        <div className="ligne">
          <span>Prix de vente</span>
          <strong className="prix-detail">
            {fcfa(prixFinalDetail)}
            {promoDetail && <s style={{ color: '#57534e' }}>{fcfa(prixBrutDetail)}</s>}
          </strong>
        </div>
        <p className="prix-legende">l’unité</p>
        {promoDetail ? (
          <p>
            <span className="pastille pastille-ok">Promo {libellePromotion(promoDetail)}</span>{' '}
            <span className="etiquette">du {promoDetail.debut} au {promoDetail.fin}</span>
          </p>
        ) : (
          <p className="etiquette">Aucune remise sur ce produit pour le moment.</p>
        )}
      </div>

      {/* --- Ventes ------------------------------------------------------------ */}
      <h2>Ventes</h2>
      {aucuneVente ? (
        <p>Aucune vente enregistrée pour le moment.</p>
      ) : (
        <div className="carte">
          <div className="ligne"><span>Vendu aujourd’hui</span><strong>{ventesJourProduit} unité(s)</strong></div>
          <div className="ligne"><span>Vendu sur 14 jours</span><strong>{ventes14j} unités</strong></div>
          <div className="ligne"><span>Ventes des 14 derniers jours</span><strong>{ventes14j} ventes en 14 jours</strong></div>
          <div className="ligne"><span>Quantité restante</span><strong>{quantite} unité(s)</strong></div>
          <p className="etiquette">Ventes détail estimées sur 14 jours (EXEMPLE).</p>
        </div>
      )}

      {/* --- Achat -------------------------------------------------------------- */}
      <h2>Achat</h2>
      {commandesProduit.length === 0 ? (
        <p>Aucune commande enregistrée pour ce produit (EXEMPLE).</p>
      ) : (
        <div className="carte">
          {commandesProduit.map((c) => {
            const ligneCmd = c.lignes.find((l) => l.produitId === p.id)!;
            return (
              <div key={c.id} style={{ marginBottom: 12 }}>
                <div className="ligne"><span>Commande {c.id}</span><strong>{fcfa(c.total)}</strong></div>
                <p className="etiquette" style={{ margin: '4px 0' }}>
                  {c.creeLe} · {ligneCmd.quantite} {p.formatLivraison.toLowerCase()}(s) à {fcfa(ligneCmd.prix)} l’unité · {c.grossiste} (EXEMPLE)
                </p>
                <p className="etiquette" style={{ margin: 0 }}>
                  Statut : {statutLabel(c)} · Paiement : {libellePaiement(c.paiement)}
                </p>
              </div>
            );
          })}
        </div>
      )}

      {/* --- Livraison : trace --------------------------------------------------- */}
      <h2>Livraison</h2>
      {commandesProduit.length === 0 && receptions.length === 0 ? (
        <p>Aucune livraison enregistrée pour ce produit (EXEMPLE).</p>
      ) : (
        <div className="carte">
          {commandesProduit.map((c) => (
            <div key={c.id} className="ligne" style={{ marginBottom: 8 }}>
              <span>{c.id} — {c.livreur} (EXEMPLE)</span>
              <strong>{statutLabel(c)} · {c.creeLe}</strong>
            </div>
          ))}
          {receptions.map((m) => (
            <div key={m.id} className="ligne" style={{ marginBottom: 8 }}>
              <span>Réception : {m.quantite} {p.formatLivraison.toLowerCase()}(s) reçu(s)</span>
              <strong>{m.date}</strong>
            </div>
          ))}
          <p className="etiquette">Trace des livraisons de ce produit pour votre boutique (EXEMPLE).</p>
        </div>
      )}

      {/* --- Ventes par semaine --------------------------------------------------- */}
      <h2>Ventes par semaine (EXEMPLE)</h2>
      <p className="etiquette">
        Unités vendues par semaine, 8 dernières semaines. Répartition estimée à partir des ventes des 14 derniers jours :
        les 2 dernières semaines totalisent {ventes14j} unités — le même chiffre que « Vendu sur 14 jours » ci-dessus.
      </p>
      <div
        className="carte graphique-semaines-carte"
        role="img"
        aria-label={`Ventes par semaine : ${hebdo.map((s) => `${s.semaine} ${s.unites} unités`).join(', ')}`}
      >
        <div className="graphique-semaines">
          {hebdo.map((s, i) => (
            <div key={s.semaine} className="colonne-semaine">
              <span className="valeur-semaine">{s.unites}</span>
              <div className="zone-barre">
                <div
                  className={`barre-semaine${i === hebdo.length - 1 ? ' semaine-courante' : ''}`}
                  style={{ height: `${Math.round((s.unites / maxHebdo) * 100)}%` }}
                />
              </div>
              <span className="etiquette-semaine">{s.semaine}</span>
            </div>
          ))}
        </div>
      </div>
      {aucuneVente ? (
        <p>Aucune vente enregistrée pour le moment — le graphique se remplira au fur et à mesure des ventes.</p>
      ) : (
        <div className="carte">
          <div className="ligne"><span>Semaine en cours ({derniere.semaine})</span><strong>{derniere.unites} unités</strong></div>
          <div className="ligne"><span>Semaine la plus forte</span><strong>{plusForte.semaine} — {plusForte.unites} unités</strong></div>
          <div className="ligne"><span>Tendance</span><strong>{tendance === 'hausse' ? (<span className="icone-texte">En hausse <Icone nom="hausse" taille={16} /></span>) : tendance === 'baisse' ? (<span className="icone-texte">En baisse <Icone nom="baisse" taille={16} /></span>) : (<span className="icone-texte">Stable <Icone nom="stable" taille={16} /></span>)}</strong></div>
        </div>
      )}
      {toastVoixDetail && (
        <div className="toast" role="status">
          <span className="toast-icone"><Icone nom="coche" taille={18} /></span>
          <span style={{ flex: 1 }}>{toastVoixDetail}</span>
        </div>
      )}
    </div>
  );
}
