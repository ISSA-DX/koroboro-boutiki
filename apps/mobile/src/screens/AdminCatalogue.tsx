// ---------------------------------------------------------------------------
// Admin — ajouter un produit depuis l'interface (v0.5.0, demande d'Issa)
// ---------------------------------------------------------------------------
// Sans coder : nom, type, formats, prix (vente + achat admin seul), ventes
// estimées, photo, et les boutiques qui le voient (toutes, ou une sélection).
// Le produit apparaît aussitôt dans le catalogue et le stock des boutiques
// visées ; il part au serveur par la file de synchronisation (action 'produit').
// ---------------------------------------------------------------------------

import { useState } from 'react';
import { PRODUITS, type Produit } from '../data/seed';
import { fcfa } from '../lib/format';
import type { useMagasin } from '../lib/store';
import { ajouterProduit, verifierNouveauProduit, IMAGE_PAR_DEFAUT, type NouveauProduit } from '../lib/catalogue';

type Magasin = ReturnType<typeof useMagasin>;

const FORMATS = ['Sac', 'Carton', 'Bidon', 'Paquet', 'Boîte', 'Pièce'];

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
  onAjoute,
}: {
  magasin: Magasin;
  onAjoute?: (p: Produit) => void;
}) {
  const categories = Array.from(new Set(PRODUITS.map((p) => p.categorie)));
  const [ouvert, setOuvert] = useState(false);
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
  const [message, setMessage] = useState('');

  const vente = parseInt(prixVente, 10);
  const achat = parseInt(prixAchat, 10);
  const marge = Number.isFinite(vente) && Number.isFinite(achat) ? vente - achat : null;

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
      return;
    }
    if (portee === 'choix' && boutiques.length === 0) {
      setErreur('Cochez au moins une boutique, ou choisissez « Toutes les boutiques ».');
      return;
    }
    const produit = ajouterProduit(nouveau);
    // Part au serveur par la file de synchronisation (rejouée au retour du
    // réseau, sans doublon grâce à la clé d'idempotence — docs/SYNC.md).
    magasin.enregistrerAction(
      'produit',
      `Produit ajouté : ${produit.nom} (${produit.id}) — ${portee === 'toutes' ? 'toutes les boutiques' : boutiques.join(', ')}`,
      { produitId: produit.id, ...nouveau, image: nouveau.image ?? null },
    );
    setErreur('');
    setMessage(
      `${produit.nom} ajouté au catalogue (${produit.id}) — visible par ${
        portee === 'toutes' ? 'toutes les boutiques' : `${boutiques.length} boutique(s)`
      }.${magasin.enLigne ? '' : ' Hors ligne : il partira au serveur au retour du réseau.'}`,
    );
    reinitialiser();
    setOuvert(false);
    onAjoute?.(produit);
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
        <button type="button" className="btn btn-primaire espacement-haut" onClick={() => { setOuvert(true); setMessage(''); }}>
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
          <div className="produit-prix">{Number.isFinite(vente) ? fcfa(vente) : '— F CFA'}</div>
        </div>
      </div>

      <label>
        Nom du produit
        <input type="text" value={nom} onChange={(e) => setNom(e.target.value)} placeholder="Ex. Huile Dinor 5 L" />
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
          <input type="text" value={autreCategorie} onChange={(e) => setAutreCategorie(e.target.value)} placeholder="Ex. Boissons fraîches" />
        </label>
      )}
      <div className="deux-colonnes">
        <label>
          Livré en
          <select value={formatLivraison} onChange={(e) => setFormatLivraison(e.target.value)}>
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
        <label>
          Prix de vente (FCFA)
          <input type="number" inputMode="numeric" min={100} step={100} value={prixVente} onChange={(e) => setPrixVente(e.target.value)} />
        </label>
        <label>
          Prix d’achat (admin seul)
          <input type="number" inputMode="numeric" min={0} step={100} value={prixAchat} onChange={(e) => setPrixAchat(e.target.value)} />
        </label>
      </div>
      {marge !== null && (
        <p className={marge < 0 ? 'texte-erreur' : 'etiquette'}>
          Marge par unité : <strong>{fcfa(marge)}</strong>
        </p>
      )}
      <label>
        Ventes estimées par semaine et par boutique
        <input type="number" inputMode="numeric" min={0} step={1} value={ventesSemaine} onChange={(e) => setVentesSemaine(e.target.value)} />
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

      <fieldset className="portee">
        <legend>Visible par</legend>
        <label className="radio">
          <input type="radio" name="portee" checked={portee === 'toutes'} onChange={() => setPortee('toutes')} />
          Toutes les boutiques ({magasin.boutiques.length})
        </label>
        <label className="radio">
          <input type="radio" name="portee" checked={portee === 'choix'} onChange={() => setPortee('choix')} />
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
      <button type="button" className="btn btn-primaire" onClick={enregistrer}>
        Ajouter au catalogue
      </button>
      <button type="button" className="btn btn-secondaire espacement-haut" onClick={() => { setOuvert(false); setErreur(''); }}>
        Annuler
      </button>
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
