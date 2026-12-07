// ---------------------------------------------------------------------------
// Admin — ajouter un produit depuis l'interface (0.4.2, demande d'Issa)
// ---------------------------------------------------------------------------
// Sans coder : nom, type, formats, prix (vente + achat admin seul), ventes
// estimées, photo, et les boutiques qui le voient (toutes, ou une sélection).
// Le produit apparaît aussitôt dans le catalogue et le stock des boutiques
// visées ; il part au serveur par la file de synchronisation (action 'produit').
// ---------------------------------------------------------------------------

import { useEffect, useState } from 'react';
import { PRODUITS, libellePromotion, type Boutique, type Produit, type Promotion } from '../data/seed';
import { fcfa } from '../lib/format';
import type { useMagasin } from '../lib/store';
import { useAdmin } from '../lib/adminStore';
import {
  apercuRemise,
  chargePromotion,
  promotionDepuisSaisie,
  remiseEnVigueur,
  saisieDepuisPromotion,
  saisieRemiseModifiee,
  saisieRemiseVide,
  type ActionPromotionFiche,
  type SaisieRemise,
} from '../lib/promotions';
import {
  ajouterProduit,
  champRefusNouveauProduit,
  ficheDe,
  modifierProduit,
  remettreProduit,
  retirerProduit,
  verifierFiche,
  verifierNouveauProduit,
  IMAGE_PAR_DEFAUT,
  PRODUITS_RETIRES,
  type ChampNouveauProduit,
  type NouveauProduit,
} from '../lib/catalogue';

type Magasin = ReturnType<typeof useMagasin>;

export const FORMATS = ['Sac', 'Carton', 'Bidon', 'Paquet', 'Boîte', 'Pièce'];

type Admin = ReturnType<typeof useAdmin>;

/** Section « Promotion / remise » d'une fiche produit (v0.9.1, D44) :
 *  la remise se définit ici, sur le produit — même moteur que la
 *  section « Promotions » de l'admin (même modèle, mêmes règles).
 *  `produitId` ne sert qu'à la validation : à la création, le produit
 *  n'existe pas encore — on passe 'nouveau', le vrai id est mis à
 *  l'enregistrement. */
export function SectionRemiseProduit({
  prixVente,
  produitId,
  saisie,
  onChange,
  remiseExistante,
  idPrefix,
}: {
  prixVente: number;
  produitId: string;
  saisie: SaisieRemise;
  onChange: (s: SaisieRemise) => void;
  /** Remise en vigueur (édition) — remplacée si la saisie change. */
  remiseExistante?: Promotion | null;
  idPrefix: string;
}) {
  const apercu = apercuRemise(saisie, produitId, prixVente);
  const prixValide = Number.isFinite(prixVente) && prixVente >= 1000;
  return (
    <fieldset className="portee">
      <legend>Promotion / remise (facultatif)</legend>
      <p className="etiquette" style={{ marginTop: 0 }}>
        La remise s’applique dans le catalogue, le panier et la confirmation du boutiquier —
        et elle apparaît aussi dans la section « Promotions » de l’admin.
      </p>
      <label className="radio">
        <input
          type="radio"
          name={`${idPrefix}-remise`}
          checked={saisie.mode === 'aucune'}
          onChange={() => onChange({ ...saisie, mode: 'aucune' })}
        />
        Sans remise
      </label>
      <label className="radio">
        <input
          type="radio"
          name={`${idPrefix}-remise`}
          checked={saisie.mode === 'pourcentage'}
          onChange={() => onChange({ ...saisie, mode: 'pourcentage' })}
        />
        Remise en %
      </label>
      <label className="radio">
        <input
          type="radio"
          name={`${idPrefix}-remise`}
          checked={saisie.mode === 'montant_fixe'}
          onChange={() => onChange({ ...saisie, mode: 'montant_fixe' })}
        />
        Montant fixe (FCFA)
      </label>
      {saisie.mode !== 'aucune' && (
        <>
          {!prixValide && (
            <p className="texte-erreur">Saisissez d’abord le prix de vente (1 000 FCFA au moins) pour définir une remise.</p>
          )}
          <label htmlFor={`${idPrefix}-remise-valeur`}>
            {saisie.mode === 'pourcentage'
              ? 'Remise en % (1–99)'
              : 'Remise fixe en FCFA (1 FCFA au moins, inférieure au prix)'}
            <input
              id={`${idPrefix}-remise-valeur`}
              type="number"
              inputMode="numeric"
              min={1}
              step={1}
              value={saisie.valeur}
              onChange={(e) => onChange({ ...saisie, valeur: e.target.value })}
              placeholder={saisie.mode === 'pourcentage' ? 'Ex. 10' : 'Ex. 500'}
            />
          </label>
          <div className="deux-colonnes">
            <label htmlFor={`${idPrefix}-remise-debut`}>
              Début (AAAA-MM-JJ)
              <input
                id={`${idPrefix}-remise-debut`}
                type="text"
                value={saisie.debut}
                onChange={(e) => onChange({ ...saisie, debut: e.target.value })}
                placeholder="Ex. 2026-12-08"
              />
            </label>
            <label htmlFor={`${idPrefix}-remise-fin`}>
              Fin (AAAA-MM-JJ)
              <input
                id={`${idPrefix}-remise-fin`}
                type="text"
                value={saisie.fin}
                onChange={(e) => onChange({ ...saisie, fin: e.target.value })}
                placeholder="Ex. 2027-01-07"
              />
            </label>
          </div>
          <p className="etiquette">Dates modifiables — sans changement, la remise vaut 30 jours.</p>
          {apercu && (
            <p className="etiquette">
              Prix actuel : <s>{fcfa(prixVente)}</s> → prix remisé : <strong>{fcfa(apercu.prixFinal)}</strong>{' '}
              <span className="pastille pastille-ok">Promo {apercu.libelle}</span>
            </p>
          )}
        </>
      )}
      {remiseExistante && saisieRemiseModifiee(saisie, remiseExistante) && (
        <p className="etiquette">
          Remise en vigueur : {libellePromotion(remiseExistante)} (du {remiseExistante.debut} au{' '}
          {remiseExistante.fin}) —{' '}
          {saisie.mode === 'aucune'
            ? 'elle sera supprimée.'
            : 'elle sera désactivée et remplacée par la nouvelle.'}
        </p>
      )}
    </fieldset>
  );
}

/** Réduit une photo choisie sur le téléphone (256 px max) pour la garder légère. */
function lirePhoto(fichier: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const lecteur = new FileReader();
    lecteur.onerror = () => reject(new Error('Photo illisible.'));
    lecteur.onload = () => {
      const img = new Image();
      img.onerror = () => resolve(String(lecteur.result));
      img.onload = () => {
        const cote = 256;
        const echelle = Math.min(1, cote / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * echelle);
        canvas.height = Math.round(img.height * echelle);
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(String(lecteur.result));
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.src = String(lecteur.result);
    };
    lecteur.readAsDataURL(fichier);
  });
}

export function AjoutProduitAdmin({
  magasin,
  admin: adminProp,
  onAjoute,
  ouvertInitial,
  onOuvertInitialConsomme,
  onAllouerStock,
}: {
  magasin: Magasin;
  /** État admin partagé (Promotions, prix publiés) — passé par PrixAdmin ;
   *  à défaut, une instance propre chargée depuis le stockage local. */
  admin?: Admin;
  onAjoute?: (p: Produit) => void;
  /** Ouvrir le formulaire dès le montage (raccourci du tableau de bord). */
  ouvertInitial?: boolean;
  /** Appelé une fois au montage quand ouvertInitial a été consommé. */
  onOuvertInitialConsomme?: () => void;
  /** « Allouer le stock de départ » : ouvre la fiche de la boutique. */
  onAllouerStock?: (boutiqueId: string) => void;
}) {
  const adminLocal = useAdmin();
  const admin = adminProp ?? adminLocal;
  const categories = Array.from(new Set(PRODUITS.map((p) => p.categorie)));
  const [ouvert, setOuvert] = useState(ouvertInitial ?? false);
  // 0.5.0 : la demande d'ouverture ne vaut qu'une fois (au montage).
  useEffect(() => {
    if (ouvertInitial) onOuvertInitialConsomme?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [nom, setNom] = useState('');
  const [categorie, setCategorie] = useState(categories[0] ?? '');
  const [autreCategorie, setAutreCategorie] = useState('');
  const [formatLivraison, setFormatLivraison] = useState(FORMATS[0]);
  const [formatVente, setFormatVente] = useState('');
  const [prixVente, setPrixVente] = useState('');
  const [prixAchat, setPrixAchat] = useState('');
  const [ventesSemaine, setVentesSemaine] = useState('3');
  const [image, setImage] = useState<string>('');
  const [portee, setPortee] = useState<'toutes' | 'choix'>('toutes');
  const [boutiques, setBoutiques] = useState<string[]>([]);
  const [erreur, setErreur] = useState('');
  // 0.9.1 (D43) : champ en cause, mis en évidence (bordure rouge) quand la
  // validation refuse l'ajout — jamais un silence, jamais un bouton invisible.
  const [champErreur, setChampErreur] = useState<ChampNouveauProduit | 'portee' | null>(null);
  const [message, setMessage] = useState('');
  // v0.9.1 (D44) : remise définie sur la fiche produit.
  const [remise, setRemise] = useState<SaisieRemise>(() => saisieRemiseVide());
  // 0.5.0 : récapitulatif par boutique après l'ajout (A7).
  const [confirmation, setConfirmation] = useState<{
    produit: Produit;
    boutiques: string[];
    promotion?: Promotion | null;
  } | null>(null);

  const vente = parseInt(prixVente, 10);
  const achat = parseInt(prixAchat, 10);
  const marge = Number.isFinite(vente) && Number.isFinite(achat) ? vente - achat : null;
  const apercuRemiseProduit = apercuRemise(remise, 'nouveau', vente);

  function reinitialiser() {
    setNom('');
    setFormatVente('');
    setPrixVente('');
    setPrixAchat('');
    setVentesSemaine('3');
    setImage('');
    setPortee('toutes');
    setBoutiques([]);
    setAutreCategorie('');
    setRemise(saisieRemiseVide());
  }

  /** L'erreur s'efface dès que l'admin retouche un champ. */
  function effacerErreur() {
    setErreur('');
    setChampErreur(null);
  }

  function enregistrer() {
    setMessage('');
    const nouveau: NouveauProduit = {
      nom,
      categorie: categorie === '__autre' ? autreCategorie : categorie,
      formatLivraison,
      formatVente,
      prixVente: Number.isFinite(vente) ? vente : NaN,
      prixAchat: Number.isFinite(achat) ? achat : NaN,
      ventesSemaine: parseInt(ventesSemaine, 10),
      image: image || undefined,
      boutiques: portee === 'toutes' ? [] : boutiques,
    };
    const refus = verifierNouveauProduit(nouveau);
    if (refus) {
      setErreur(refus);
      setChampErreur(champRefusNouveauProduit(nouveau));
      return;
    }
    if (portee === 'choix' && boutiques.length === 0) {
      setErreur('Cochez au moins une boutique, ou choisissez « Toutes les boutiques ».');
      setChampErreur('portee');
      return;
    }
    // v0.9.1 (D44) : remise définie sur la fiche — validée contre le prix
    // saisi, créée avec le produit (même promotion que dans la section
    // « Promotions » de l'admin).
    let promotion: Promotion | null = null;
    if (remise.mode !== 'aucune') {
      const construit = promotionDepuisSaisie(remise, 'nouveau', vente);
      if ('erreur' in construit) {
        setErreur(construit.erreur);
        return;
      }
      promotion = construit.promotion;
    }
    const produit = ajouterProduit(nouveau);
    if (promotion) {
      promotion = { ...promotion, produitId: produit.id };
      admin.mettreAJour({ promotions: [promotion, ...admin.etat.promotions] });
    }
    // Part au serveur par la file de synchronisation (rejouée au retour du
    // réseau, sans doublon grâce à la clé d'idempotence — docs/SYNC.md).
    // La promotion voyage dans la même action que le produit (D44).
    magasin.enregistrerAction(
      'produit',
      `Produit ajouté : ${produit.nom} (${produit.id}) — ${portee === 'toutes' ? 'toutes les boutiques' : boutiques.join(', ')}`,
      {
        produitId: produit.id,
        ...nouveau,
        image: nouveau.image ?? null,
        ...(promotion ? { promotion: chargePromotion(promotion) } : {}),
      },
    );
    setErreur('');
    setChampErreur(null);
    setMessage('');
    // 0.5.0 (A7) : récapitulatif par boutique, avec le stock de départ à allouer.
    const boutiquesConcernees =
      portee === 'toutes'
        ? magasin.boutiques.map((b) => b.id)
        : [...boutiques];
    setConfirmation({ produit, boutiques: boutiquesConcernees, promotion });
    reinitialiser();
    setOuvert(false);
    onAjoute?.(produit);
  }

  // 0.5.0 (A7) : carte récapitulative après l'ajout — produit, prix,
  // boutiques concernées et état « Nouveau » par boutique, avec le bouton
  // vers l'allocation du stock de départ (décision d'Issa n° 1 : bouton,
  // pas de champ dans le formulaire).
  if (!ouvert && confirmation) {
    const boutiquesConcernees = confirmation.boutiques
      .map((id) => magasin.boutiques.find((b) => b.id === id))
      .filter((b): b is Boutique => !!b);
    return (
      <div className="carte carte-ajout">
        <h3 style={{ marginTop: 0 }}>{confirmation.produit.nom} ajouté au catalogue</h3>
        <p className="etiquette" style={{ marginTop: 0 }}>
          {confirmation.produit.id} · {fcfa(confirmation.produit.prixVente)} · {confirmation.produit.categorie}
          {magasin.enLigne ? '' : ' · Hors ligne : il partira au serveur au retour du réseau.'}
        </p>
        <p style={{ marginBottom: 4 }}>
          <strong>Visible par : {boutiquesConcernees.length} boutique(s)</strong>
        </p>
        <ul className="liste-simple">
          {boutiquesConcernees.map((b) => (
            <li key={b.id} className="ligne">
              <span>{b.nom}</span>
              <span className="pastille pastille-ambre">Nouveau — pas encore en stock</span>
            </li>
          ))}
        </ul>
        <p className="etiquette">Le produit est commandable par les boutiques, avec un stock de 0 pour l’instant.</p>
        {confirmation.promotion && (
          <p className="etiquette">
            Remise {libellePromotion(confirmation.promotion)} du {confirmation.promotion.debut} au{' '}
            {confirmation.promotion.fin} — visible dans la section « Promotions ».
          </p>
        )}
        <div className="rangee-actions">
          {onAllouerStock && boutiquesConcernees.length > 0 && (
            <button type="button" className="btn btn-primaire" onClick={() => onAllouerStock(boutiquesConcernees[0].id)}>
              Allouer le stock de départ
            </button>
          )}
          <button type="button" className="btn btn-secondaire" onClick={() => setConfirmation(null)}>
            Terminer
          </button>
        </div>
      </div>
    );
  }

  if (!ouvert) {
    return (
      <div className="carte carte-ajout">
        <div className="ligne">
          <div>
            <h3 style={{ margin: 0 }}>Catalogue du réseau</h3>
            <p className="etiquette" style={{ margin: 0 }}>{PRODUITS.length} produits · visibles par les boutiques selon votre choix</p>
          </div>
        </div>
        <button type="button" className="btn btn-primaire espacement-haut" onClick={() => { setOuvert(true); setMessage(''); setConfirmation(null); }}>
          + Ajouter un produit
        </button>
        {message && <p className="message-ok">{message}</p>}
      </div>
    );
  }

  return (
    <div className="carte carte-ajout">
      <h3 style={{ marginTop: 0 }}>Nouveau produit</h3>
      <p className="etiquette">Il apparaîtra dans le catalogue et le stock des boutiques choisies, sans rien coder.</p>

      <div className="apercu-produit">
        <img src={image || IMAGE_PAR_DEFAUT} alt="" />
        <div>
          <strong>{nom.trim() || 'Nom du produit'}</strong>
          <div className="etiquette">
            {(categorie === '__autre' ? autreCategorie : categorie) || 'Type'} · {formatLivraison}
          </div>
          {/* Carte produit v3 (0.9.2, D45) : prix final d'abord, prix barré
              ensuite, pastille Promo sur sa propre ligne. */}
          <div className="produit-prix">
            {apercuRemiseProduit ? (
              <>
                {fcfa(apercuRemiseProduit.prixFinal)}<s>{fcfa(vente)}</s>
              </>
            ) : (
              Number.isFinite(vente) ? fcfa(vente) : '— F CFA'
            )}
          </div>
          {apercuRemiseProduit && (
            <div className="chip-promo">
              <span className="pastille pastille-ok">Promo {apercuRemiseProduit.libelle}</span>
            </div>
          )}
        </div>
      </div>

      <label className={champErreur === 'nom' ? 'champ-erreur' : undefined}>
        Nom du produit
        <input type="text" value={nom} aria-invalid={champErreur === 'nom' || undefined} onChange={(e) => { effacerErreur(); setNom(e.target.value); }} placeholder="Ex. Huile Dinor 5 L" />
      </label>
      <label className={champErreur === 'categorie' ? 'champ-erreur' : undefined}>
        Type de produit
        <select value={categorie} aria-invalid={champErreur === 'categorie' || undefined} onChange={(e) => { effacerErreur(); setCategorie(e.target.value); }}>
          {categories.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
          <option value="__autre">Autre type…</option>
        </select>
      </label>
      {categorie === '__autre' && (
        <label className={champErreur === 'categorie' ? 'champ-erreur' : undefined}>
          Nouveau type
          <input type="text" value={autreCategorie} aria-invalid={champErreur === 'categorie' || undefined} onChange={(e) => { effacerErreur(); setAutreCategorie(e.target.value); }} placeholder="Ex. Boissons fraîches" />
        </label>
      )}
      <div className="deux-colonnes">
        <label className={champErreur === 'formatLivraison' ? 'champ-erreur' : undefined}>
          Livré en
          <select value={formatLivraison} aria-invalid={champErreur === 'formatLivraison' || undefined} onChange={(e) => { effacerErreur(); setFormatLivraison(e.target.value); }}>
            {FORMATS.map((f) => (
              <option key={f} value={f}>{f}</option>
            ))}
          </select>
        </label>
        <label>
          Vendu en boutique
          <input type="text" value={formatVente} onChange={(e) => setFormatVente(e.target.value)} placeholder="Ex. au litre" />
        </label>
      </div>
      <div className="deux-colonnes">
        <label className={champErreur === 'prixVente' ? 'champ-erreur' : undefined}>
          Prix de vente (FCFA, 1 000 au moins)
          <input type="number" inputMode="numeric" min={1000} step={100} value={prixVente} aria-invalid={champErreur === 'prixVente' || undefined} onChange={(e) => { effacerErreur(); setPrixVente(e.target.value); }} />
        </label>
        <label className={champErreur === 'prixAchat' ? 'champ-erreur' : undefined}>
          Prix d’achat (admin seul)
          <input type="number" inputMode="numeric" min={0} step={100} value={prixAchat} aria-invalid={champErreur === 'prixAchat' || undefined} onChange={(e) => { effacerErreur(); setPrixAchat(e.target.value); }} />
        </label>
      </div>
      {marge !== null && (
        <p className={marge < 0 ? 'texte-erreur' : 'etiquette'}>
          Marge par unité : <strong>{fcfa(marge)}</strong>
        </p>
      )}
      <SectionRemiseProduit
        prixVente={vente}
        produitId="nouveau"
        saisie={remise}
        onChange={setRemise}
        idPrefix="ajout"
      />
      <label className={champErreur === 'ventesSemaine' ? 'champ-erreur' : undefined}>
        Ventes estimées par semaine et par boutique
        <input type="number" inputMode="numeric" min={0} step={1} value={ventesSemaine} aria-invalid={champErreur === 'ventesSemaine' || undefined} onChange={(e) => { effacerErreur(); setVentesSemaine(e.target.value); }} />
      </label>
      <p className="etiquette">Sert à calculer les jours de stock et la quantité suggérée au boutiquier.</p>

      <label>
        Photo (facultatif)
        <input
          type="file"
          accept="image/*"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (f) setImage(await lirePhoto(f));
          }}
        />
      </label>
      <div className="choix-photos" role="group" aria-label="Ou reprendre une photo du catalogue">
        {Array.from(new Set(PRODUITS.map((p) => p.image))).slice(0, 16).map((src) => (
          <button
            key={src}
            type="button"
            className={image === src ? 'actif' : ''}
            onClick={() => setImage(src)}
            aria-label="Reprendre cette photo"
          >
            <img src={src} alt="" />
          </button>
        ))}
      </div>

      <fieldset className={champErreur === 'portee' ? 'portee champ-erreur' : 'portee'}>
        <legend>Visible par</legend>
        <label className="radio">
          <input type="radio" name="portee" checked={portee === 'toutes'} onChange={() => { effacerErreur(); setPortee('toutes'); }} />
          Toutes les boutiques ({magasin.boutiques.length})
        </label>
        <label className="radio">
          <input type="radio" name="portee" checked={portee === 'choix'} onChange={() => { effacerErreur(); setPortee('choix'); }} />
          Seulement certaines boutiques
        </label>
        {portee === 'choix' && (
          <div className="liste-cases">
            {magasin.boutiques.map((b) => (
              <label className="radio" key={b.id}>
                <input
                  type="checkbox"
                  checked={boutiques.includes(b.id)}
                  onChange={(e) =>
                    setBoutiques((l) => (e.target.checked ? [...l, b.id] : l.filter((x) => x !== b.id)))
                  }
                />
                <span>
                  {b.nom} <span className="etiquette">· {b.quartier}</span>
                </span>
              </label>
            ))}
          </div>
        )}
      </fieldset>

      {/* 0.9.1 (D43) : barre d'action collante — le bouton « Ajouter le
          produit » reste visible sans défiler, au-dessus de la navigation
          basse et du bouton « + » central qui dépasse de 22 px. */}
      <div className="barre-action-ajout">
        {erreur && <p className="texte-erreur" role="alert">{erreur}</p>}
        <button type="button" className="btn btn-primaire" onClick={enregistrer}>
          Ajouter le produit
        </button>
        <button type="button" className="btn btn-secondaire espacement-haut" onClick={() => { setOuvert(false); effacerErreur(); setConfirmation(null); }}>
          Annuler
        </button>
      </div>
    </div>
  );
}

/** Pastille « visible par » d'un produit. */
export function PorteeProduit({ produit, boutiques }: { produit: Produit; boutiques: { id: string; nom: string }[] }) {
  if (!produit.boutiques || produit.boutiques.length === 0) {
    return <span className="pastille pastille-gris">Toutes les boutiques</span>;
  }
  const noms = produit.boutiques.map((id) => boutiques.find((b) => b.id === id)?.nom.replace('Boutique Exemple ', '') ?? id);
  return <span className="pastille pastille-gris">Boutiques : {noms.join(', ')}</span>;
}

// ---------------------------------------------------------------------------
// Phase 2 — modifier toute la fiche d'un produit, le retirer, le remettre
// ---------------------------------------------------------------------------
// Les prix restent dans le brouillon puis la publication (règle CDC n° 6 :
// tout prix publié est daté et journalisé) ; tout le reste de la fiche se
// modifie ici. Chaque changement part au serveur par la file de
// synchronisation (actions 'produit_modif' et 'produit_retrait').
// ---------------------------------------------------------------------------

/** Sélecteur de photo : fichier du téléphone ou photo du catalogue. */
function ChoixPhoto({ image, onChoisir }: { image: string; onChoisir: (src: string) => void }) {
  return (
    <>
      <label>
        Photo
        <input
          type="file"
          accept="image/*"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (f) onChoisir(await lirePhoto(f));
          }}
        />
      </label>
      <div className="choix-photos" role="group" aria-label="Ou reprendre une photo du catalogue">
        {Array.from(new Set(PRODUITS.map((p) => p.image))).slice(0, 16).map((src) => (
          <button
            key={src}
            type="button"
            className={image === src ? 'actif' : ''}
            onClick={() => onChoisir(src)}
            aria-label="Reprendre cette photo"
          >
            <img src={src} alt="" />
          </button>
        ))}
      </div>
    </>
  );
}

export function ModifierProduitAdmin({
  magasin,
  admin: adminProp,
  produit,
  onFini,
}: {
  magasin: Magasin;
  /** État admin partagé (voir AjoutProduitAdmin). */
  admin?: Admin;
  produit: Produit;
  onFini: (message: string) => void;
}) {
  const adminLocal = useAdmin();
  const admin = adminProp ?? adminLocal;
  const depart = ficheDe(produit);
  const categories = Array.from(new Set([...PRODUITS.map((p) => p.categorie), depart.categorie]));
  const formats = Array.from(new Set([...FORMATS, depart.formatLivraison]));
  const [nom, setNom] = useState(depart.nom);
  const [categorie, setCategorie] = useState(depart.categorie);
  const [autreCategorie, setAutreCategorie] = useState('');
  const [formatLivraison, setFormatLivraison] = useState(depart.formatLivraison);
  const [formatVente, setFormatVente] = useState(depart.formatVente);
  const [ventesSemaine, setVentesSemaine] = useState(String(depart.ventesSemaine));
  const [image, setImage] = useState(depart.image);
  const [portee, setPortee] = useState<'toutes' | 'choix'>(depart.boutiques.length > 0 ? 'choix' : 'toutes');
  const [boutiques, setBoutiques] = useState<string[]>(depart.boutiques);
  const [erreur, setErreur] = useState('');
  // v0.9.1 (D44) : remise de la fiche — pré-remplie avec la remise en
  // vigueur (la plus grosse des actives), validée contre le prix publié
  // (les prix se changent au-dessus, pas dans cette fiche).
  const prixPublie = admin.etat.publie[produit.id]?.vente ?? produit.prixVente;
  const remiseExistante = remiseEnVigueur(admin.etat.promotions, produit.id, prixPublie);
  const [remise, setRemise] = useState<SaisieRemise>(() => saisieDepuisPromotion(remiseExistante));

  function enregistrer() {
    const fiche = {
      nom,
      categorie: categorie === '__autre' ? autreCategorie : categorie,
      formatLivraison,
      formatVente,
      image,
      ventesSemaine: parseInt(ventesSemaine, 10),
      boutiques: portee === 'toutes' ? [] : boutiques,
    };
    const refus = verifierFiche(produit.id, fiche);
    if (refus) {
      setErreur(refus);
      return;
    }
    if (portee === 'choix' && boutiques.length === 0) {
      setErreur('Cochez au moins une boutique, ou choisissez « Toutes les boutiques ».');
      return;
    }
    // v0.9.1 (D44) : changement de remise — l'ancienne est désactivée,
    // la nouvelle créée ; rien ne part si la saisie n'a pas changé.
    let promotionAction: ActionPromotionFiche | undefined;
    let messageRemise = '';
    if (saisieRemiseModifiee(remise, remiseExistante)) {
      if (remise.mode === 'aucune') {
        if (remiseExistante) {
          admin.mettreAJour({
            promotions: admin.etat.promotions.map((p) =>
              p.id === remiseExistante.id ? { ...p, actif: false } : p,
            ),
          });
          promotionAction = { mode: 'desactiver', promotionId: remiseExistante.id };
          messageRemise = ' Remise supprimée.';
        }
      } else {
        const construit = promotionDepuisSaisie(remise, produit.id, prixPublie);
        if ('erreur' in construit) {
          setErreur(construit.erreur);
          return;
        }
        const nouvelle = construit.promotion;
        if (nouvelle) {
          const maj = admin.etat.promotions.map((p) =>
            remiseExistante && p.id === remiseExistante.id ? { ...p, actif: false } : p,
          );
          admin.mettreAJour({ promotions: [nouvelle, ...maj] });
          promotionAction = {
            mode: 'creer',
            promotion: chargePromotion(nouvelle),
            ...(remiseExistante ? { desactiverId: remiseExistante.id } : {}),
          };
          messageRemise = ` Remise ${libellePromotion(nouvelle)} appliquée.`;
        }
      }
    }
    const maj = modifierProduit(produit.id, fiche);
    magasin.enregistrerAction(
      'produit_modif',
      `Fiche modifiée : ${fiche.nom.trim()} (${produit.id})`,
      {
        produitId: produit.id,
        ...fiche,
        image: fiche.image || null,
        ...(promotionAction ? { promotionAction } : {}),
      },
    );
    onFini(`Fiche de ${maj?.nom ?? produit.id} enregistrée — les boutiques la voient tout de suite.${messageRemise}`);
  }

  return (
    <div className="formulaire-fiche">
      <h4 style={{ margin: '12px 0 4px' }}>Modifier la fiche</h4>
      <p className="etiquette" style={{ marginTop: 0 }}>Les prix se changent au-dessus (brouillon puis publication).</p>
      <SectionRemiseProduit
        prixVente={prixPublie}
        produitId={produit.id}
        saisie={remise}
        onChange={setRemise}
        remiseExistante={remiseExistante}
        idPrefix={`modif-${produit.id}`}
      />
      <label>
        Nom du produit
        <input type="text" value={nom} onChange={(e) => setNom(e.target.value)} />
      </label>
      <label>
        Type de produit
        <select value={categorie} onChange={(e) => setCategorie(e.target.value)}>
          {categories.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
          <option value="__autre">Autre type…</option>
        </select>
      </label>
      {categorie === '__autre' && (
        <label>
          Nouveau type
          <input type="text" value={autreCategorie} onChange={(e) => setAutreCategorie(e.target.value)} />
        </label>
      )}
      <div className="deux-colonnes">
        <label>
          Livré en
          <select value={formatLivraison} onChange={(e) => setFormatLivraison(e.target.value)}>
            {formats.map((f) => (
              <option key={f} value={f}>{f}</option>
            ))}
          </select>
        </label>
        <label>
          Vendu en boutique
          <input type="text" value={formatVente} onChange={(e) => setFormatVente(e.target.value)} />
        </label>
      </div>
      <label>
        Ventes estimées par semaine
        <input type="number" inputMode="numeric" min={0} step={1} value={ventesSemaine} onChange={(e) => setVentesSemaine(e.target.value)} />
      </label>
      <ChoixPhoto image={image} onChoisir={setImage} />
      <fieldset className="portee">
        <legend>Visible par</legend>
        <label className="radio">
          <input type="radio" name={`portee-${produit.id}`} checked={portee === 'toutes'} onChange={() => setPortee('toutes')} />
          Toutes les boutiques ({magasin.boutiques.length})
        </label>
        <label className="radio">
          <input type="radio" name={`portee-${produit.id}`} checked={portee === 'choix'} onChange={() => setPortee('choix')} />
          Seulement certaines boutiques
        </label>
        {portee === 'choix' && (
          <div className="liste-cases">
            {magasin.boutiques.map((b) => (
              <label className="radio" key={b.id}>
                <input
                  type="checkbox"
                  checked={boutiques.includes(b.id)}
                  onChange={(e) =>
                    setBoutiques((l) => (e.target.checked ? [...l, b.id] : l.filter((x) => x !== b.id)))
                  }
                />
                <span>
                  {b.nom} <span className="etiquette">· {b.quartier}</span>
                </span>
              </label>
            ))}
          </div>
        )}
      </fieldset>
      {erreur && <p className="texte-erreur" role="alert">{erreur}</p>}
      <div className="rangee-actions">
        <button type="button" className="btn btn-primaire btn-petit" onClick={enregistrer}>
          Enregistrer la fiche
        </button>
        <button type="button" className="btn btn-secondaire btn-petit" onClick={() => onFini('')}>
          Annuler
        </button>
      </div>
    </div>
  );
}

/** Retrait d'un produit, avec confirmation sur place (pas de fenêtre du navigateur). */
export function RetraitProduitAdmin({
  magasin,
  produit,
  onRetire,
}: {
  magasin: Magasin;
  produit: Produit;
  onRetire: (message: string) => void;
}) {
  const [confirmer, setConfirmer] = useState(false);
  if (!confirmer) {
    return (
      <button type="button" className="btn btn-danger-doux btn-petit" onClick={() => setConfirmer(true)}>
        Retirer du catalogue
      </button>
    );
  }
  return (
    <div className="confirmation-retrait" role="group" aria-label="Confirmer le retrait">
      <p style={{ margin: '0 0 8px' }}>
        <strong>Retirer {produit.nom} ?</strong> Les boutiques ne le verront plus et ne pourront plus le commander.
        Les commandes passées restent dans l’historique. Vous pourrez le remettre plus tard.
      </p>
      <div className="rangee-actions">
        <button
          type="button"
          className="btn btn-danger btn-petit"
          onClick={() => {
            retirerProduit(produit.id);
            magasin.enregistrerAction('produit_retrait', `Produit retiré : ${produit.nom} (${produit.id})`, {
              produitId: produit.id,
              retire: true,
            });
            onRetire(`${produit.nom} retiré du catalogue.`);
          }}
        >
          Oui, retirer
        </button>
        <button type="button" className="btn btn-secondaire btn-petit" onClick={() => setConfirmer(false)}>
          Non, garder
        </button>
      </div>
    </div>
  );
}

/** Liste des produits retirés, avec « Remettre au catalogue ». */
export function ProduitsRetiresAdmin({ magasin, onRemis }: { magasin: Magasin; onRemis: (message: string) => void }) {
  if (PRODUITS_RETIRES.length === 0) return null;
  return (
    <div className="carte">
      <h3 style={{ marginTop: 0 }}>Produits retirés ({PRODUITS_RETIRES.length})</h3>
      <p className="etiquette">Invisibles pour les boutiques. Leurs anciennes commandes restent dans l’historique.</p>
      <ul className="liste-simple">
        {PRODUITS_RETIRES.map((p) => (
          <li key={p.id} className="ligne">
            <span>
              <strong>{p.nom}</strong> <span className="etiquette">· {p.id}</span>
            </span>
            <button
              type="button"
              className="btn btn-secondaire btn-petit"
              onClick={() => {
                remettreProduit(p.id);
                magasin.enregistrerAction('produit_retrait', `Produit remis au catalogue : ${p.nom} (${p.id})`, {
                  produitId: p.id,
                  retire: false,
                });
                onRemis(`${p.nom} remis au catalogue.`);
              }}
            >
              Remettre
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
