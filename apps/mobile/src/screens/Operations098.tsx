// ---------------------------------------------------------------------------
// Koroboro Boutiki 0.9.8 — écrans paiements/opérations (P-01→P-13) et photos
// (H-01→H-08), d'après les maquettes approuvées. Tout est SIMULÉ / EXEMPLE :
// aucun argent réel, aucun compte marchand, aucune clé. Jamais de numéro de
// carte complet, PIN ou CVV conservé ou affiché (masqué uniquement, admin
// compris). Photo de recherche : comparée sur l'appareil, jamais conservée
// sauf demande explicite « Demander ce produit ».
// ---------------------------------------------------------------------------
import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, ReactNode } from 'react';
import { fcfa } from '../lib/format';
import type { useMagasin } from '../lib/store';
import { ajouterProduit, ficheDe, modifierProduit, IMAGE_PAR_DEFAUT } from '../lib/catalogue';
import {
  COULEUR_REFERENCE, CREDIT_EXEMPLE, LIBELLE_BANDE, LIBELLE_MOYEN,
  MOTIFS_ECART, MOTIFS_RETOUR, REGISTRE_098, appliquerPaiementCredit, bandeDepuisDistance,
  caisseDepuisEncaissement, deciderCompte, deciderRetour, distanceCouleur, duCredit,
  envoyerRemboursement, lireEtat098, masquerCarte098, photoBornee098, recettesParMoyen,
  reconcilier, resteEcheance, sauverEtat098,
} from '../lib/operations098';
import type { Etat098, LigneRegistre, PropositionProduit } from '../lib/operations098';

type Magasin = ReturnType<typeof useMagasin>;

export function useEtat098(): [Etat098, (maj: (e: Etat098) => Etat098) => void] {
  const [etat, setEtat] = useState<Etat098>(() => lireEtat098());
  function maj(fn: (e: Etat098) => Etat098) {
    setEtat((avant) => { const suivant = fn(avant); sauverEtat098(suivant); return suivant; });
  }
  return [etat, maj];
}

export function Bandeau098({ children }: { children?: ReactNode }) {
  return <div className="bandeau-simulation">Paiements SIMULÉS (EXEMPLE) — aucun argent réel n’a bougé. Comptes affichés masqués.{children ? <> {children}</> : null}</div>;
}
function Ligne({ label, valeur, fort }: { label: string; valeur: string; fort?: boolean }) {
  return <div className="ligne" style={{ justifyContent: 'space-between', gap: 12 }}><span className="etiquette">{label}</span><strong style={fort ? undefined : { fontWeight: 600 }}>{valeur}</strong></div>;
}
function Pastille({ texte, ton = 'gris' }: { texte: string; ton?: 'ok' | 'ambre' | 'rouge' | 'gris' | 'bleu' }) {
  return <span className={`pastille pastille-${ton}`}>{texte}</span>;
}
function puceStatut(s: LigneRegistre['statut']) {
  if (s === 'paye') return <Pastille texte="Payé" ton="ok" />;
  if (s === 'en_attente') return <Pastille texte="En attente" ton="ambre" />;
  if (s === 'echec') return <Pastille texte="Échec" ton="rouge" />;
  if (s === 'rembourse') return <Pastille texte="Remboursement" ton="bleu" />;
  return <Pastille texte="Écart 3 000" ton="ambre" />;
}
/** Photo réellement jointe (miniature bornée) ou mention honnête pour la
 *  graine EXEMPLE historique sans image conservée. Admin uniquement. */
function PhotoJointe098({ photo, photoJointe, alt }: { photo?: string | null; photoJointe?: boolean; alt: string }) {
  if (photo) return (<>
    <img src={photo} alt={alt} style={{ maxWidth: 220, width: '100%', borderRadius: 12 }} />
    <p className="etiquette">Photo jointe — visible par l’admin uniquement, conservée sur cet appareil (démo locale EXEMPLE). Aucune personne ne doit apparaître sur la photo.</p>
  </>);
  if (photoJointe) return <p className="etiquette">Photo jointe (EXEMPLE historique — image non conservée dans la graine ; les nouvelles demandes conservent l’image pour l’admin).</p>;
  return null;
}
function Onglets098({ options, actif, onChoisir }: { options: string[]; actif: string; onChoisir: (o: string) => void }) {
  return (
    <div className="puces" role="tablist" aria-label="Sections 0.9.10" style={{ flexWrap: 'wrap' }}>
      {options.map((o) => (
        <button key={o} type="button" role="tab" aria-selected={actif === o} className={`chip${actif === o ? ' actif' : ''}`} onClick={() => onChoisir(o)}>{o}</button>
      ))}
    </div>
  );
}
function compteARebours(secondes: number) {
  const m = Math.floor(secondes / 60); const s = secondes % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
function useMinuteur(actif: boolean, depart: number) {
  const [reste, setReste] = useState(depart);
  useEffect(() => {
    if (!actif) return;
    const id = window.setInterval(() => setReste((r) => Math.max(0, r - 1)), 1000);
    return () => window.clearInterval(id);
  }, [actif]);
  return [reste, setReste] as const;
}

/** Lecture photo sur l'appareil : miniature ≤512 px + couleur moyenne.
 *  Rien n'est envoyé ; l'appelant décide de conserver ou d'effacer. */
export async function lirePhoto098(fichier: File): Promise<{ dataUrl: string; couleur: [number, number, number]; sombre: boolean }> {
  const url = URL.createObjectURL(fichier);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image(); i.onload = () => resolve(i); i.onerror = () => reject(new Error('illisible')); i.src = url;
    });
    const echelle = Math.min(1, 512 / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(img.naturalWidth * echelle));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * echelle));
    const ctx = canvas.getContext('2d'); if (!ctx) throw new Error('illisible');
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const petit = document.createElement('canvas'); petit.width = 16; petit.height = 16;
    const pctx = petit.getContext('2d'); if (!pctx) throw new Error('illisible');
    pctx.drawImage(img, 0, 0, 16, 16);
    const px = pctx.getImageData(0, 0, 16, 16).data;
    let r = 0, g = 0, b = 0, n = 0;
    for (let i = 0; i < px.length; i += 4) { r += px[i]; g += px[i + 1]; b += px[i + 2]; n++; }
    const couleur: [number, number, number] = [r / n, g / n, b / n];
    const luminance = 0.2126 * couleur[0] + 0.7152 * couleur[1] + 0.0722 * couleur[2];
    return { dataUrl: canvas.toDataURL('image/jpeg', 0.8), couleur, sombre: luminance < 55 };
  } finally { URL.revokeObjectURL(url); }
}

function ChoixPhoto098({ onPhoto, libellePrendre = 'Prendre une photo' }: { onPhoto: (f: File) => void; libellePrendre?: string }) {
  const appareil = useRef<HTMLInputElement>(null);
  const galerie = useRef<HTMLInputElement>(null);
  const changer = (e: ChangeEvent<HTMLInputElement>) => { const f = e.target.files?.[0]; if (f) onPhoto(f); e.target.value = ''; };
  return (
    <div className="rangee-actions" style={{ flexWrap: 'wrap' }}>
      <button type="button" className="btn btn-primaire" onClick={() => appareil.current?.click()}>{libellePrendre}</button>
      <button type="button" className="btn btn-secondaire" onClick={() => galerie.current?.click()}>Choisir dans la galerie</button>
      <input ref={appareil} type="file" accept="image/*" capture="environment" hidden aria-label="Prendre une photo avec l’appareil" onChange={changer} />
      <input ref={galerie} type="file" accept="image/*" hidden aria-label="Choisir une photo dans la galerie" onChange={changer} />
      <p className="etiquette" style={{ width: '100%' }}>Photographiez le produit seul, bien éclairé. Pas de personne sur la photo. Si l’appareil photo n’est pas autorisé, choisissez une photo dans la galerie ou autorisez l’appareil dans les réglages du téléphone.</p>
    </div>
  );
}

// ============================ P-11 flux partagé ============================
export function FluxPartage098({ role }: { role: 'admin' | 'boutiquier' | 'livreur' | 'animateur' }) {
  const [etat] = useEtat098();
  const visibles = etat.evenements.filter((e) => e.vuPar.includes(role));
  return (
    <section aria-label="Flux d’opérations partagé">
      <h2>Flux d’opérations partagé</h2>
      <p className="etiquette">Le même événement, vu par chaque rôle. Admin : tout. Boutique : sa boutique uniquement. Livreur : ses arrêts et sa caisse. Animateur : alertes de son quartier, jamais les numéros de compte.</p>
      {visibles.map((e) => (
        <div key={e.id} className="carte">
          <strong>{e.titre}</strong>
          <p className="etiquette">{e.quand} · Vu par : {e.vuPar.join(', ')}</p>
          <p>{e.detail}</p>
        </div>
      ))}
    </section>
  );
}

// ============================ P-10 registre ================================
export function Registre098() {
  const [filtre, setFiltre] = useState<string>('Tout');
  const [journalOuvert, setJournalOuvert] = useState<string | null>('OM-SIM-2026-0147');
  const rec = reconcilier(); const recettes = recettesParMoyen();
  const filtres = ['Tout', 'Orange Money', 'Moov', 'Wave', 'Carte', 'Espèces', 'Remboursements', 'Échec'];
  const lignes = REGISTRE_098.filter((l) => {
    if (filtre === 'Tout') return true;
    if (filtre === 'Remboursements') return l.statut === 'rembourse';
    if (filtre === 'Échec') return l.statut === 'echec';
    if (filtre === 'Moov') return l.moyen === 'moov_money';
    return LIBELLE_MOYEN[l.moyen] === filtre;
  });
  return (
    <section aria-label="Registre des paiements">
      <h2>Registre des paiements</h2>
      <p className="etiquette">Grand livre — chaque franc est traçable. Les lignes de simulation sont séparées des lignes réelles.</p>
      <Onglets098 options={filtres} actif={filtre} onChoisir={setFiltre} />
      <div className="carte carte-verte">
        <h3 style={{ marginTop: 0 }}>Totaux qui se réconcilient — 13–19 déc. 2026 (EXEMPLE)</h3>
        <Ligne label="Payé (net, après remboursements)" valeur={fcfa(rec.payeNet)} fort />
        <Ligne label="En attente" valeur={fcfa(rec.enAttente)} />
        <Ligne label="Remboursé" valeur={fcfa(rec.rembourse)} />
        <Ligne label="Total des commandes (payé net + en attente)" valeur={fcfa(rec.totalCommandes)} fort />
        <p className="etiquette">Mêmes chiffres que le centre des opérations : une seule source, le registre.</p>
      </div>
      <h3>Transactions ({lignes.length})</h3>
      <p className="etiquette">La ligne OM-SIM-2026-0145 (12 déc.) est le paiement d’origine du remboursement : montrée pour la traçabilité, avant la période 13–19 déc., donc non comptée dans les totaux ci-dessus.</p>
      {lignes.map((l) => (
        <div key={l.reference} className="carte">
          <div className="ligne" style={{ justifyContent: 'space-between', gap: 8 }}>
            <strong>{l.reference} · {l.commandeId}</strong>{puceStatut(l.statut)}
          </div>
          <p className="etiquette">{l.boutique} · {LIBELLE_MOYEN[l.moyen]} · {l.compteMasque} · {l.date}{l.simulation ? ' · SIMULATION' : ''}{l.lieA ? ` · lié à ${l.lieA}` : ''}{l.horsPeriode ? ' · avant la période — non comptée dans les totaux' : ''}</p>
          <p><strong>{l.montant < 0 ? `− ${fcfa(-l.montant)}` : fcfa(l.montant)}</strong></p>
          <button type="button" className="btn btn-secondaire btn-petit" aria-expanded={journalOuvert === l.reference} onClick={() => setJournalOuvert(journalOuvert === l.reference ? null : l.reference)}>Journal d’audit</button>
          {journalOuvert === l.reference && (
            <ul className="liste-simple">{l.journal.map((j) => <li key={j}>{j}</li>)}</ul>
          )}
        </div>
      ))}
      <div className="carte">
        <h3 style={{ marginTop: 0 }}>Reçus par moyen</h3>
        <Ligne label="Orange Money — payé" valeur={fcfa(86500)} />
        <Ligne label="Orange Money — remboursé" valeur={`− ${fcfa(12500)}`} />
        <Ligne label="Moov Money — payé" valeur={fcfa(recettes.moov_money)} />
        <Ligne label="Carte — échec (non compté)" valeur={fcfa(rec.echec)} />
        <Ligne label="Espèces — payé" valeur={fcfa(recettes.especes)} />
        <Ligne label="Wave — en attente (simulation)" valeur={fcfa(58000)} />
        <Ligne label="Payé net" valeur={fcfa(rec.payeNet)} fort />
      </div>
    </section>
  );
}

// ====================== P-01 centre des opérations admin ===================
export function CentreOperationsAdmin({ magasin }: { magasin: Magasin }) {
  const [onglet, setOnglet] = useState('Aperçu');
  const [boutiqueFiltre, setBoutiqueFiltre] = useState('Toutes boutiques');
  const [statutFiltre, setStatutFiltre] = useState('Tous statuts');
  const [moyenFiltre, setMoyenFiltre] = useState('Tous moyens');
  const [etat, maj] = useEtat098();
  const rec = reconcilier(); const recettes = recettesParMoyen();
  const commandes = REGISTRE_098.filter((l) => !l.horsPeriode)
    .filter((l) => boutiqueFiltre === 'Toutes boutiques' || l.boutique.startsWith(boutiqueFiltre))
    .filter((l) => statutFiltre === 'Tous statuts' || (statutFiltre === 'Payé' && l.statut === 'paye') || (statutFiltre === 'En attente' && l.statut === 'en_attente') || (statutFiltre === 'Échec' && l.statut === 'echec') || (statutFiltre === 'Remboursé' && l.statut === 'rembourse'))
    .filter((l) => moyenFiltre === 'Tous moyens' || LIBELLE_MOYEN[l.moyen] === moyenFiltre);
  const retoursATraiter = etat.retours.filter((r) => r.statut === 'demandee');
  const caisse = caisseDepuisEncaissement(etat.encaissement0033Montant, etat.remiseCaisse === 'confirmee');
  const du104 = duCredit(etat.echeancesPayees, etat.creditPartiel);
  return (
    <div className="page">
      <h1>Opérations</h1>
      <p className="etiquette">Commandes · paiements · livraisons · crédit · retours — ADMIN · EXEMPLE</p>
      <Bandeau098 />
      <Onglets098 options={['Aperçu', 'Retours', 'Registre', 'Flux partagé', 'Photos à approuver', 'Demandes de produits']} actif={onglet} onChoisir={setOnglet} />
      {onglet === 'Registre' && <Registre098 />}
      {onglet === 'Flux partagé' && <FluxPartage098 role="admin" />}
      {onglet === 'Retours' && <RetoursAdmin etat={etat} maj={maj} />}
      {onglet === 'Photos à approuver' && <ApprobationPhotosAdmin magasin={magasin} etat={etat} maj={maj} />}
      {onglet === 'Demandes de produits' && <DemandesProduitAdmin etat={etat} maj={maj} />}
      {onglet === 'Aperçu' && (<>
        <div className="carte carte-verte">
          <h2 style={{ marginTop: 0 }}>Réconciliation — 13–19 déc. 2026 (EXEMPLE)</h2>
          <p className="etiquette">Une seule source : le registre. Payé net + en attente = total des commandes de la période.</p>
          <Ligne label="Payé (net)" valeur={fcfa(rec.payeNet)} fort />
          <Ligne label="En attente" valeur={fcfa(rec.enAttente)} fort />
          <Ligne label="Remboursé" valeur={fcfa(rec.rembourse)} fort />
          <Ligne label="Payé brut (avant remboursements)" valeur={fcfa(rec.payeBrut)} />
          <Ligne label="− Remboursements" valeur={`− ${fcfa(rec.rembourse)}`} />
          <Ligne label="Payé net + en attente" valeur={fcfa(rec.totalCommandes)} fort />
          <p className="etiquette">Réel et simulation sont séparés : les {fcfa(58000)} Wave en attente sont une simulation, jamais comptés comme recette.</p>
        </div>
        <Onglets098 options={['Toutes boutiques', '#104', '#109', '#112']} actif={boutiqueFiltre} onChoisir={setBoutiqueFiltre} />
        <Onglets098 options={['Tous statuts', 'Payé', 'En attente', 'Échec', 'Remboursé']} actif={statutFiltre} onChoisir={setStatutFiltre} />
        <Onglets098 options={['Tous moyens', 'Orange Money', 'Moov Money', 'Wave', 'Carte', 'Espèces']} actif={moyenFiltre} onChoisir={setMoyenFiltre} />
        <p className="etiquette">Période : 13–19 déc. 2026 · liste LP-2026-1213 · livraison sam. 19 déc. 2026 (EXEMPLE)</p>
        <h2>Commandes — par boutique</h2>
        {commandes.map((l) => (
          <div key={l.reference} className="carte">
            <div className="ligne" style={{ justifyContent: 'space-between', gap: 8 }}><strong>{l.commandeId} · {l.boutique}</strong>{puceStatut(l.statut)}</div>
            <p className="etiquette">{LIBELLE_MOYEN[l.moyen]} · {l.compteMasque} · {l.date}</p>
            <p><strong>{l.montant < 0 ? `− ${fcfa(-l.montant)}` : fcfa(l.montant)}</strong></p>
          </div>
        ))}
        {commandes.length === 0 && <p className="etat-vide">Aucune commande pour ces filtres (EXEMPLE).</p>}
        <p className="etiquette">Chaque carte montre le moyen et le statut du paiement — jamais le moyen seul.</p>
        <div className="carte">
          <h3 style={{ marginTop: 0 }}>Recettes par moyen — paiements payés uniquement</h3>
          <p className="etiquette">Une commande livrée mais non payée ne compte pas comme recette.</p>
          <Ligne label="Orange Money (payé)" valeur={fcfa(recettes.orange_money)} />
          <Ligne label="Espèces (payé)" valeur={fcfa(recettes.especes)} />
          <Ligne label="Moov Money (payé)" valeur={fcfa(recettes.moov_money)} />
          <Ligne label="Carte (payé)" valeur={fcfa(recettes.carte)} />
          <Ligne label="Total payé" valeur={fcfa(rec.payeNet)} fort />
          <Ligne label="Simulation en cours (Wave, non comptée)" valeur={fcfa(58000)} />
        </div>
        <div className="carte">
          <h3 style={{ marginTop: 0 }}>Espèces — tournée du sam. 19 déc. 2026</h3>
          <Ligne label="Total des arrêts de la tournée" valeur={fcfa(caisse.totalArrets)} />
          <Ligne label="Dont déjà payé (mobile money)" valeur={fcfa(caisse.dejaPayeMobile)} />
          <Ligne label="À encaisser (espèces seulement)" valeur={fcfa(caisse.aEncaisserEspeces)} fort />
          <Ligne label="Encaissé à ce jour" valeur={fcfa(caisse.encaisse)} />
          <Ligne label="Reste à encaisser (autres arrêts)" valeur={fcfa(caisse.resteAEncaisser)} />
          <Ligne label="Écart (KB-2026-0033, reste dû)" valeur={fcfa(caisse.ecart)} />
          <p className="etiquette">L’écart est affiché à part et reste dû — il ne disparaît pas.</p>
        </div>
        <ValidationRemisesAdmin etat={etat} maj={maj} />
        <div className="carte">
          <h3 style={{ marginTop: 0 }}>Crédit clients dû — détail par boutique</h3>
          <Ligne label="#104 Kalaban Coura — échéances restantes (versements partiels déduits)" valeur={fcfa(du104)} />
          <Ligne label="#109 Sébénikoro — 1 échéance · à jour" valeur={fcfa(12000)} />
          <Ligne label="Total réseau — crédit dû" valeur={fcfa(du104 + 12000)} fort />
        </div>
        <div className="carte">
          <h3 style={{ marginTop: 0 }}>Retours &amp; litiges — à traiter ({retoursATraiter.length})</h3>
          {retoursATraiter.map((r) => <p key={r.id}>{r.id} · {r.article} — {r.boutique} · {fcfa(r.montant)} · en attente de contrôle qualité <Pastille texte="À traiter" ton="ambre" /></p>)}
          <p>LIT-109-002 · 2 sacs manquants à la réception — #109 · {fcfa(9000)} · litige ouvert <Pastille texte="Litige" ton="rouge" /></p>
          <button type="button" className="btn btn-primaire" onClick={() => setOnglet('Retours')}>Traiter les retours</button>
        </div>
        <ComptesVerificationAdmin etat={etat} maj={maj} />
        {etat.diagnostics.length > 0 && (
          <div className="carte"><h3 style={{ marginTop: 0 }}>Diagnostics reçus de l’animateur</h3>
            {etat.diagnostics.map((d, i) => <p key={i}>« {d} » <Pastille texte="Reçu" ton="ok" /></p>)}
          </div>
        )}
        <div className="carte">
          <h3 style={{ marginTop: 0 }}>Photos et produits à approuver ({etat.propositions.filter((p) => p.statut === 'en_attente_validation').length})</h3>
          <p className="etiquette">Propositions des boutiquiers — vérifiez la photo et les informations avant de les mettre en ligne.</p>
          <button type="button" className="btn btn-primaire" onClick={() => setOnglet('Photos à approuver')}>Voir les propositions en attente</button>
        </div>
      </>)}
    </div>
  );
}

// ================= P-01/P-05 vérification des comptes (par compte) =========
function ComptesVerificationAdmin({ etat, maj }: { etat: Etat098; maj: (fn: (e: Etat098) => Etat098) => void }) {
  const [motifs, setMotifs] = useState<Record<string, string>>({});
  const [message, setMessage] = useState('');
  const enAttente = etat.comptesVerification.filter((c) => c.statut === 'en_attente').length;
  function decider(id: string, decision: 'verifier' | 'refuser') {
    const c = etat.comptesVerification.find((x) => x.id === id); if (!c) return;
    const res = deciderCompte(c, decision, motifs[id]);
    if (res.erreur || !res.compte) { setMessage(res.erreur ?? 'Décision impossible.'); return; }
    const compte = res.compte;
    maj((e) => ({ ...e, comptesVerification: e.comptesVerification.map((x) => x.id === id ? compte : x),
      evenements: [{ id: `ev-compte-${id}-${Date.now()}`, titre: decision === 'verifier' ? `Compte vérifié — ${compte.moyen} ${compte.boutique}` : `Compte refusé — ${compte.moyen} ${compte.boutique}`, detail: decision === 'verifier' ? `${compte.compteMasque} vérifié par l’admin (EXEMPLE) ; le statut de la boutique est mis à jour.` : `Motif envoyé à la boutique : « ${compte.motifRefus} »`, quand: '15 déc. 2026 (EXEMPLE)', vuPar: ['admin', 'boutiquier'] }, ...e.evenements] }));
    setMessage(decision === 'verifier'
      ? `Compte vérifié (EXEMPLE) : ${compte.moyen} · ${compte.boutique} — ${compte.compteMasque}. Le statut affiché à la boutique est mis à jour.`
      : `Compte refusé (EXEMPLE) : ${compte.moyen} · ${compte.boutique} — motif envoyé à la boutique : « ${compte.motifRefus} »`);
  }
  return (
    <div className="carte">
      <h3 style={{ marginTop: 0 }}>Comptes de paiement — vérification ({enAttente} en attente)</h3>
      <p className="etiquette">Décision compte par compte. Comptes masqués uniquement, même pour l’admin. Un refus exige un motif visible par la boutique.</p>
      {message && <div className="bandeau-info" role="status">{message}</div>}
      {etat.comptesVerification.map((c) => (
        <div key={c.id} style={{ borderTop: '1px solid var(--bordure, #ddd)', paddingTop: 8, marginTop: 8 }}>
          <div className="ligne" style={{ justifyContent: 'space-between', gap: 8 }}>
            <strong>{c.moyen} · {c.boutique}</strong>
            <Pastille texte={c.statut === 'verifie' ? 'Vérifié' : c.statut === 'refuse' ? 'Refusé' : 'En attente'} ton={c.statut === 'verifie' ? 'ok' : c.statut === 'refuse' ? 'rouge' : 'ambre'} />
          </div>
          <p className="etiquette">{c.compteMasque} · demandé le {c.date} (EXEMPLE)</p>
          {c.statut === 'refuse' && c.motifRefus && <p>Motif du refus : « {c.motifRefus} »</p>}
          {c.statut !== 'verifie' && (<>
            <label className="champ"><span>Motif du refus pour {c.moyen} {c.boutique} (obligatoire si refus)</span>
              <input value={motifs[c.id] ?? ''} onChange={(e) => setMotifs({ ...motifs, [c.id]: e.target.value })} placeholder="Expliquez le refus en français simple" /></label>
            <div className="rangee-actions" style={{ flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-primaire btn-petit" onClick={() => decider(c.id, 'verifier')}>Vérifier {c.moyen} {c.boutique}</button>
              <button type="button" className="btn btn-danger-doux btn-petit" onClick={() => decider(c.id, 'refuser')}>Refuser {c.moyen} {c.boutique}</button>
            </div>
          </>)}
        </div>
      ))}
    </div>
  );
}

// ============================ P-03 retours admin ===========================
function RetoursAdmin({ etat, maj }: { etat: Etat098; maj: (fn: (e: Etat098) => Etat098) => void }) {
  const [filtre, setFiltre] = useState('À traiter');
  const [controle, setControle] = useState<Record<string, string>>({});
  const [motifRefus, setMotifRefus] = useState<Record<string, string>>({});
  const [message, setMessage] = useState('');
  const liste = etat.retours.filter((r) => filtre === 'À traiter' ? r.statut === 'demandee' : filtre === 'Approuvées' ? (r.statut === 'approuvee' || r.statut === 'remboursee') : filtre === 'Refusées' ? r.statut === 'refusee' : r.statut === 'remboursee');
  function decider(id: string, decision: 'approuver' | 'refuser') {
    const r = etat.retours.find((x) => x.id === id); if (!r) return;
    const res = deciderRetour(r, decision, { controleQualite: controle[id], motifRefus: motifRefus[id] });
    if (res.erreur || !res.retour) { setMessage(res.erreur ?? 'Décision impossible.'); return; }
    const nouveau = res.retour;
    maj((e) => ({ ...e, retours: e.retours.map((x) => x.id === id ? nouveau : x),
      evenements: [{ id: `ev-${id}-${Date.now()}`, titre: decision === 'approuver' ? `Retour approuvé — ${nouveau.referenceRemboursement}` : `Retour refusé — ${id}`, detail: decision === 'approuver' ? `${fcfa(nouveau.montant)} vers ${nouveau.moyenOrigine} (SIMULÉ), nouveau transfert lié à ${nouveau.paiementOrigine}.` : `Motif envoyé à la boutique : « ${nouveau.motifRefus} »`, quand: '15 déc. 2026 (EXEMPLE)', vuPar: ['admin', 'boutiquier'] }, ...e.evenements] }));
    setMessage(decision === 'approuver' ? `Demande approuvée — remboursement ${nouveau.referenceRemboursement} · ${fcfa(nouveau.montant)} vers ${nouveau.moyenOrigine} (SIMULÉ), à envoyer depuis l’onglet « Approuvées ». La boutique est notifiée.` : `Demande refusée — motif envoyé à la boutique ${r.boutique} : « ${nouveau.motifRefus} » (EXEMPLE).`);
  }
  function envoyer(id: string) {
    const r = etat.retours.find((x) => x.id === id); if (!r) return;
    const res = envoyerRemboursement(r);
    if (res.erreur || !res.retour) { setMessage(res.erreur ?? 'Envoi impossible.'); return; }
    const nouveau = res.retour;
    maj((e) => ({ ...e, retours: e.retours.map((x) => x.id === id ? nouveau : x),
      evenements: [{ id: `ev-rmb-${id}-${Date.now()}`, titre: `Remboursement envoyé — ${nouveau.referenceRemboursement}`, detail: `${fcfa(nouveau.montant)} vers ${nouveau.moyenOrigine} (SIMULÉ), nouveau transfert lié à ${nouveau.paiementOrigine}.`, quand: '15 déc. 2026 (EXEMPLE)', vuPar: ['admin', 'boutiquier'] }, ...e.evenements] }));
    setMessage(`Remboursement envoyé (SIMULÉ) — ${nouveau.referenceRemboursement} · ${fcfa(nouveau.montant)} vers ${nouveau.moyenOrigine}.`);
  }
  return (
    <section aria-label="Retours à traiter">
      <h2>Retours à traiter</h2>
      <p className="etiquette">Demandes des boutiques · contrôle qualité d’abord. Aucun remboursement ne part sans contrôle qualité ni approbation. Approbateur par défaut (EXEMPLE, à confirmer par Issa) : l’admin.</p>
      <Onglets098 options={['À traiter', 'Approuvées', 'Refusées', 'Remboursées']} actif={filtre} onChoisir={setFiltre} />
      {message && <div className="bandeau-info" role="status">{message}</div>}
      {liste.length === 0 && <p className="etat-vide">Aucune demande dans cette liste (EXEMPLE).</p>}
      {liste.map((r) => (
        <div key={r.id} className="carte">
          <div className="ligne" style={{ justifyContent: 'space-between', gap: 8 }}><strong>{r.id} · {r.boutique}</strong>
            <Pastille texte={r.statut === 'demandee' ? 'À traiter' : r.statut === 'remboursee' ? 'Remboursée' : r.statut === 'refusee' ? 'Refusée' : 'Approuvée'} ton={r.statut === 'demandee' ? 'ambre' : r.statut === 'refusee' ? 'rouge' : 'ok'} /></div>
          <p className="etiquette">Demandée le {r.date} · par la boutique {r.boutique}</p>
          <Ligne label="Commande" valeur={r.commandeId} /><Ligne label="Article" valeur={`${r.article} × ${r.quantite}`} />
          <Ligne label="Motif" valeur={r.motif} /><Ligne label="Payé à l’origine" valeur={r.paiementOrigine} />
          <Ligne label="Moyen d’origine" valeur={r.moyenOrigine} /><Ligne label="Montant demandé" valeur={fcfa(r.montant)} fort />
          <PhotoJointe098 photo={r.photo} photoJointe={r.photoJointe} alt={`Photo jointe au retour ${r.id} — ${r.article}`} />
          {r.precision && <p>« {r.precision} »</p>}
          {r.statut === 'demandee' && (<>
            <h3>Étape 1 · Contrôle qualité (obligatoire)</h3>
            <p className="etiquette">Aucun argent ne bouge avant ce verdict.</p>
            {['Article bien endommagé', 'Article en bon état', 'Vérification sur place nécessaire'].map((c) => (
              <label key={c} className="ligne" style={{ gap: 8 }}>
                <input type="radio" name={`qc-${r.id}`} checked={controle[r.id] === c} onChange={() => setControle({ ...controle, [r.id]: c })} /> {c}
              </label>
            ))}
            <h3>Étape 2 · Décision</h3>
            <p className="etiquette">Remboursement vers {r.moyenOrigine} — nouveau transfert, jamais une annulation silencieuse. Frais : 0 FCFA (EXEMPLE). Délai de versement par défaut (EXEMPLE, à confirmer) : immédiat en simulation.</p>
            <button type="button" className="btn btn-primaire" onClick={() => decider(r.id, 'approuver')}>Approuver le remboursement — {fcfa(r.montant)}</button>
            <label className="champ"><span>Motif du refus (obligatoire si refus — visible par la boutique)</span>
              <input value={motifRefus[r.id] ?? ''} onChange={(e) => setMotifRefus({ ...motifRefus, [r.id]: e.target.value })} placeholder="Expliquez le refus en français simple" /></label>
            <button type="button" className="btn btn-danger-doux" onClick={() => decider(r.id, 'refuser')}>Refuser avec ce motif</button>
          </>)}
          {r.statut === 'refusee' && <p>Motif du refus : « {r.motifRefus} »</p>}
          {r.statut === 'approuvee' && (<>
            <p>Approuvée après contrôle qualité — remboursement {r.referenceRemboursement} · {fcfa(r.montant)} vers {r.moyenOrigine}, pas encore envoyé.</p>
            <button type="button" className="btn btn-primaire" onClick={() => envoyer(r.id)}>Envoyer le remboursement (SIMULÉ) — {r.referenceRemboursement}</button>
          </>)}
          {r.statut === 'remboursee' && <p>Remboursement {r.referenceRemboursement} · {fcfa(r.montant)} vers {r.moyenOrigine} (SIMULÉ).</p>}
        </div>
      ))}
      <div className="carte carte-ambre"><strong>Règle de refus d’une commande payée</strong>
        <p>Si l’admin refuse une commande déjà payée, un remboursement est créé automatiquement vers le moyen d’origine — jamais de refus sans remboursement.</p></div>
    </section>
  );
}

// ====================== P-09 validation remises (admin) ====================
function ValidationRemisesAdmin({ etat, maj }: { etat: Etat098; maj: (fn: (e: Etat098) => Etat098) => void }) {
  const caisse = caisseDepuisEncaissement(etat.encaissement0033Montant, etat.remiseCaisse === 'confirmee');
  const montantRemise = etat.remiseMontant ?? caisse.encaisse;
  return (
    <div className="carte">
      <h3 style={{ marginTop: 0 }}>Validation des remises d’espèces</h3>
      <p>Moussa — remise TRX-RMB-2026-1219-01 · {fcfa(montantRemise)} · 19 déc. 2026, 18:20 (EXEMPLE) · écart {fcfa(caisse.ecart)} en cours</p>
      {etat.remiseCaisse === 'a_remettre' && <p className="etiquette">En attente de la remise du livreur (voir sa caisse) — montant recalculé depuis les encaissements enregistrés.</p>}
      {etat.remiseCaisse === 'en_attente_admin' && (<>
        <Pastille texte="À confirmer" ton="ambre" />
        {etat.remiseEcartSignale
          ? <p className="texte-erreur" role="status">Écart signalé sur la remise TRX-RMB-2026-1219-01 — à vérifier avec Moussa avant confirmation. La remise reste en attente.</p>
          : null}
        <div className="rangee-actions" style={{ flexWrap: 'wrap', marginTop: 8 }}>
          <button type="button" className="btn btn-primaire" onClick={() => maj((e) => ({ ...e, remiseCaisse: 'confirmee', evenements: [{ id: `ev-remise-${Date.now()}`, titre: 'Remise d’espèces confirmée — TRX-RMB-2026-1219-01', detail: `${fcfa(montantRemise)} confirmés par l’admin (EXEMPLE) ; écart ${fcfa(caisse.ecart)} toujours ouvert.`, quand: '19 déc. 2026 (EXEMPLE)', vuPar: ['admin', 'livreur'] }, ...e.evenements] }))}>Confirmer la remise</button>
          <button type="button" className="btn btn-secondaire" disabled={etat.remiseEcartSignale} onClick={() => maj((e) => ({ ...e, remiseEcartSignale: true, diagnostics: [...e.diagnostics, 'Écart signalé sur la remise TRX-RMB-2026-1219-01 — à vérifier avec Moussa.'], evenements: [{ id: `ev-ecart-remise-${Date.now()}`, titre: 'Écart signalé — remise TRX-RMB-2026-1219-01', detail: 'L’admin signale un écart à vérifier avec Moussa ; la remise reste en attente de confirmation.', quand: '19 déc. 2026 (EXEMPLE)', vuPar: ['admin', 'livreur'] }, ...e.evenements] }))}>Signaler un écart</button>
        </div></>)}
      {etat.remiseCaisse === 'confirmee' && <p className="message-ok">Remise de {fcfa(montantRemise)} confirmée par l’admin (EXEMPLE). L’écart de {fcfa(caisse.ecart)} reste dû et suivi.</p>}
      <Ligne label="Espèces détenues par Moussa" valeur={fcfa(caisse.especesDetenues)} />
      <Ligne label="Espèces détenues par Awa (livreuse)" valeur={fcfa(15000)} />
      <Ligne label="Total réseau — espèces détenues (toutes boutiques)" valeur={fcfa(caisse.especesDetenues + 15000)} fort />
    </div>
  );
}

// ================= P-12 mes paiements + P-02/P-04/P-06/P-07/P-08 ============
export function MesPaiementsBoutiquier({ magasin, allerMoyens }: { magasin: Magasin; allerMoyens?: () => void }) {
  const [onglet, setOnglet] = useState('Mes paiements');
  const [etat, maj] = useEtat098();
  const repris = etat.paiementsRepris.includes('KB-2026-0148');
  return (
    <div className="page">
      <h1>Mes paiements</h1>
      <p className="etiquette">Historique, reprises et crédit — tout est ici · BOUTIQUE #104 · KALABAN COURA · EXEMPLE</p>
      <Bandeau098>Chaque paiement est une transaction du registre, avec sa référence.</Bandeau098>
      <Onglets098 options={['Mes paiements', 'Payer', 'Demander un retour', 'Suivi du remboursement', 'Scanner une carte', 'Flux partagé']} actif={onglet} onChoisir={setOnglet} />
      {onglet === 'Flux partagé' && <FluxPartage098 role="boutiquier" />}
      {onglet === 'Payer' && <Payer098 etat={etat} maj={maj} />}
      {onglet === 'Demander un retour' && <DemandeRetour098 etat={etat} maj={maj} onSuivi={() => setOnglet('Suivi du remboursement')} />}
      {onglet === 'Suivi du remboursement' && <SuiviRemboursement098 etat={etat} />}
      {onglet === 'Scanner une carte' && <ScanCarte098 magasin={magasin} />}
      {onglet === 'Mes paiements' && (<>
        <div className="carte carte-ambre">
          <div className="ligne" style={{ justifyContent: 'space-between', gap: 8 }}><strong>KB-2026-0148 · {fcfa(45000)}</strong>
            <Pastille texte={repris ? 'Payé (SIMULATION)' : 'En attente'} ton={repris ? 'ok' : 'ambre'} /></div>
          <p className="etiquette">Commandée le 14 déc. 2026 · paiement non terminé</p>
          {repris ? <p className="message-ok">Paiement repris et réussi (SIMULÉ) — référence OM-SIM-2026-0148. Aucun argent réel n’a bougé.</p>
            : <><p>Le paiement n’a pas abouti. Aucun argent n’a bougé. Vous pouvez reprendre le paiement ou changer de moyen.</p>
              <div className="rangee-actions" style={{ flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-primaire" onClick={() => setOnglet('Payer')}>Payer / reprendre</button>
                {allerMoyens && <button type="button" className="btn btn-secondaire" onClick={allerMoyens}>Changer de moyen</button>}
              </div></>}
        </div>
        <h2>Historique des paiements</h2>
        {[
          ['KB-2026-0147 · Orange Money', 'OM-SIM-2026-0147 · +223 ••• •• 01 · 13 déc. 2026', 86500, 'Payé'],
          ['KB-2026-0146 · Espèces', 'ESPECES-2026-0146 · remis à Moussa · 14 déc. 2026', 74000, 'Payé'],
          ['KB-2026-0145 · Orange Money', 'OM-SIM-2026-0145 · 12 déc. 2026 · remboursement OM-RMB-SIM-2026-0145 : − 12 500 FCFA', 74000, 'Payé · net'],
          ['KB-2026-0020 · Carte', 'CARTE-SIM-2026-0020 · Visa •••• 4242 · 16 déc. 2026', 28000, 'Échec'],
        ].map(([titre, detail, montant, statut]) => (
          <div key={titre as string} className="carte">
            <div className="ligne" style={{ justifyContent: 'space-between', gap: 8 }}><strong>{titre}</strong>
              <Pastille texte={statut as string} ton={statut === 'Échec' ? 'rouge' : 'ok'} /></div>
            <p className="etiquette">{detail}</p><p><strong>{fcfa(montant as number)}</strong></p>
            {statut === 'Échec' && <button type="button" className="btn btn-secondaire btn-petit" onClick={() => setOnglet('Payer')}>Réessayer le paiement</button>}
          </div>
        ))}
        <div className="carte">
          <h3 style={{ marginTop: 0 }}>Réception — KB-2026-0145</h3>
          <p className="etiquette">Livrée le 13 déc. 2026 · réception confirmée ligne par ligne</p>
          <Ligne label="Riz 25 kg × 4 — reçu 3, endommagé 1" valeur={fcfa(50000)} />
          <Ligne label="Huile 5 L × 2 — reçu 2" valeur={fcfa(12000)} />
          <Ligne label="Sucre 1 kg × 20 — reçu 20" valeur={fcfa(15000)} />
          <Ligne label="Autres articles de la commande — reçus (détail EXEMPLE)" valeur={fcfa(9500)} />
          <Ligne label="Total des lignes reçues" valeur={fcfa(50000 + 12000 + 15000 + 9500)} />
          <Ligne label="Payé à l’origine (12 déc. 2026)" valeur={fcfa(86500)} />
          <Ligne label="− Article endommagé (1 sac de riz)" valeur={`− ${fcfa(12500)}`} />
          <Ligne label="Valeur réellement reçue" valeur={fcfa(74000)} fort />
          <button type="button" className="btn btn-secondaire" onClick={() => setOnglet('Demander un retour')}>Demander le remboursement des 12 500 FCFA</button>
        </div>
        <Credit098 etat={etat} maj={maj} />
        <div className="carte">
          <h3 style={{ marginTop: 0 }}>Cahier clients — ce que vos clients vous doivent</h3>
          <p className="etiquette">Sens opposé — ne pas confondre : c’est l’inverse de votre crédit fournisseur, ici ce sont vos clients qui vous doivent de l’argent.</p>
          <Ligne label="Clients vous doivent (total)" valeur={fcfa(28500)} fort />
          <Ligne label="Awa D. — due le 18 déc. 2026 · riz + huile · Bientôt due" valeur={fcfa(12000)} />
          <Ligne label="Moussa K. — due le 20 déc. 2026 · sucre + lait · À venir" valeur={fcfa(16500)} />
        </div>
      </>)}
    </div>
  );
}

function Credit098({ etat, maj }: { etat: Etat098; maj: (fn: (e: Etat098) => Etat098) => void }) {
  const [montant, setMontant] = useState('15000');
  const [moyen, setMoyen] = useState('Orange Money · +223 ••• •• 01');
  const [message, setMessage] = useState('');
  const du = duCredit(etat.echeancesPayees, etat.creditPartiel);
  function payer() {
    const m = Number(montant);
    const res = appliquerPaiementCredit(m, etat.echeancesPayees, etat.creditPartiel);
    if ('erreur' in res) { setMessage(`Montant invalide : entre 1 et ${fcfa(du)}.`); return; }
    maj((e) => ({ ...e, echeancesPayees: res.echeancesPayees, creditPartiel: res.creditPartiel }));
    const partielle = CREDIT_EXEMPLE.echeances.find((e) => resteEcheance(e, res.echeancesPayees, res.creditPartiel) > 0 && (res.creditPartiel[String(e.id)] ?? 0) > 0);
    setMessage(`Paiement enregistré (SIMULÉ) : ${fcfa(m)} par ${moyen}. Montant dû restant : ${fcfa(res.duRestant)}.${partielle ? ` Échéance ${partielle.id} partiellement payée : il reste ${fcfa(resteEcheance(partielle, res.echeancesPayees, res.creditPartiel))} sur cette échéance — elle n’est pas marquée « Payée ».` : ''}`);
  }
  return (
    <div className="carte">
      <h3 style={{ marginTop: 0 }}>Mon crédit — plan d’échéances (SIMULÉ, EXEMPLE)</h3>
      <p className="etiquette">Valeurs calculées à partir de vos commandes à crédit — jamais saisies à la main. Le crédit est cantonné au stock, et le plafond grandit avec les remboursements à temps.</p>
      <Ligne label="Plafond de crédit" valeur={fcfa(CREDIT_EXEMPLE.plafond)} />
      <Ligne label="Montant dû" valeur={fcfa(du)} fort />
      <Ligne label="Crédit disponible" valeur={fcfa(CREDIT_EXEMPLE.plafond - du)} />
      {CREDIT_EXEMPLE.echeances.map((e) => {
        const payee = etat.echeancesPayees.includes(e.id);
        const reste = resteEcheance(e, etat.echeancesPayees, etat.creditPartiel);
        const partielle = !payee && reste < e.montant;
        return <div key={e.id} className="ligne" style={{ justifyContent: 'space-between', gap: 8 }}>
          <span>Échéance {e.id} · {fcfa(e.montant)} — due le {e.due}{partielle ? ` · déjà versé ${fcfa(e.montant - reste)}, reste ${fcfa(reste)}` : ''}</span>
          <Pastille texte={payee ? 'Payée' : partielle ? `Partielle — reste ${fcfa(reste)}` : e.statut === 'en_retard' ? 'En retard' : e.statut === 'bientot' ? 'Dans 3 jours' : 'À venir'} ton={payee ? 'ok' : e.statut === 'en_retard' && !partielle ? 'rouge' : 'ambre'} />
        </div>;
      })}
      <p className="etiquette">Un versement partiel (moins qu’une échéance) réduit vraiment le reste de l’échéance la plus ancienne et le montant dû total du même montant — l’échéance n’est marquée « Payée » que lorsqu’elle est entièrement couverte.</p>
      <label className="champ"><span>Montant à rembourser (FCFA)</span>
        <input inputMode="numeric" value={montant} onChange={(e) => setMontant(e.target.value.replace(/\D/g, ''))} /></label>
      <label className="champ"><span>Moyen de paiement</span>
        <select value={moyen} onChange={(e) => setMoyen(e.target.value)}>
          {['Orange Money · +223 ••• •• 01', 'Moov Money · +223 ••• •• 02', 'Wave · +223 ••• •• 03', 'Carte · Visa •••• 4242', 'Espèces (au livreur)'].map((m) => <option key={m}>{m}</option>)}
        </select></label>
      <button type="button" className="btn btn-primaire" onClick={payer} disabled={du === 0}>Payer le crédit</button>
      {message && <div className="bandeau-info" role="status">{message}</div>}
    </div>
  );
}

// ============================ P-06 Orange / P-07 Wave ======================
function Payer098({ etat, maj }: { etat: Etat098; maj: (fn: (e: Etat098) => Etat098) => void }) {
  const [moyen, setMoyen] = useState<'orange' | 'wave'>('orange');
  return (
    <section aria-label="Payer une commande">
      <Onglets098 options={['Orange Money', 'Wave']} actif={moyen === 'orange' ? 'Orange Money' : 'Wave'} onChoisir={(o) => setMoyen(o === 'Wave' ? 'wave' : 'orange')} />
      <p className="etiquette">Moov Money : parcours identique à Orange Money (intégration directe en attente de documentation officielle — en démonstration, parcours identique).</p>
      {moyen === 'orange' ? <PayerOrange098 etat={etat} maj={maj} /> : <PayerWave098 etat={etat} maj={maj} />}
    </section>
  );
}
function PayerOrange098({ etat, maj }: { etat: Etat098; maj: (fn: (e: Etat098) => Etat098) => void }) {
  const [etape, setEtape] = useState<'verifier' | 'code' | 'succes' | 'echec'>('verifier');
  const [code, setCode] = useState(''); const [essais, setEssais] = useState(3);
  const [reste, setReste] = useMinuteur(etape === 'code', 600);
  const codeExpire = etape === 'code' && reste === 0;
  const dejaPaye = etat.paiementsRepris.includes('KB-2026-0148');
  function regenererCode() { setReste(600); setEssais(3); setCode(''); }
  function validerCode() {
    if (codeExpire) return;
    if (code === '123456') {
      maj((e) => ({ ...e, paiementsRepris: [...new Set([...e.paiementsRepris, 'KB-2026-0148'])],
        evenements: [{ id: `ev-om-${Date.now()}`, titre: 'Commande payée — KB-2026-0148', detail: '45 000 FCFA par Orange Money (SIMULÉ), référence OM-SIM-2026-0148 — livreur : « Déjà payé — rien à encaisser ».', quand: '15 déc. 2026 (EXEMPLE)', vuPar: ['admin', 'livreur', 'boutiquier'] }, ...e.evenements] }));
      setEtape('succes'); return;
    }
    const restants = essais - 1; setEssais(restants); setCode('');
    if (restants <= 0) setEtape('echec');
  }
  return (
    <div className="carte">
      <h2 style={{ marginTop: 0 }}>Payer avec Orange Money</h2>
      <p className="etiquette">Commande KB-2026-0148 · {fcfa(45000)} · Paiement SIMULÉ (EXEMPLE) — votre code secret Orange Money ne se tape jamais ici.</p>
      {(etape === 'verifier') && (<>
        <h3>Étape 1 · Vérifiez avant de payer</h3>
        <Ligne label="Commande" valeur="KB-2026-0148" /><Ligne label="Moyen" valeur="Orange Money · +223 ••• •• 01" />
        <Ligne label="Articles (liste LP-2026-1213)" valeur={fcfa(45000)} /><Ligne label="Livraison" valeur="0 FCFA (EXEMPLE)" />
        <Ligne label="Frais Orange Money" valeur="0 FCFA (EXEMPLE)" /><Ligne label="Total à payer" valeur={fcfa(45000)} fort />
        <p className="etiquette">Les frais sont une ligne à part, jamais fondus dans le total.</p>
        {dejaPaye ? <p className="message-ok">Déjà payé (SIMULATION) — OM-SIM-2026-0148.</p>
          : <button type="button" className="btn btn-primaire" onClick={() => { setEtape('code'); setReste(600); setEssais(3); }}>Payer 45 000 FCFA</button>}
      </>)}
      {etape === 'code' && (<>
        <h3>Étape 2 · Confirmez dans Orange Money</h3>
        <p>Une demande de paiement de {fcfa(45000)} a été envoyée à votre Orange Money (SIMULATION). Ouvrez votre application Orange Money ou composez le menu USSD, puis validez avec votre code secret là-bas.</p>
        <p><strong>Votre code secret Orange Money ne se tape jamais ici</strong> — seulement dans l’application Orange Money ou sur le menu USSD.</p>
        <p>Code EXEMPLE : <strong>123 456</strong> · code de confirmation simulé · expire dans <strong>{compteARebours(reste)}</strong> · {essais} essai(s) maximum</p>
        {codeExpire && <div className="bandeau-erreur" role="alert">Code expiré — le compte à rebours est à 00:00, ce code ne peut plus être validé. Aucun argent n’a bougé. Demandez un nouveau code pour continuer.</div>}
        <label className="champ"><span>Code de confirmation simulé (6 chiffres)</span>
          <input inputMode="numeric" autoComplete="one-time-code" value={code} maxLength={6} disabled={codeExpire} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} placeholder="— — — — — —" /></label>
        <div className="puces" style={{ flexWrap: 'wrap' }} aria-label="Clavier du code simulé">
          {['1','2','3','4','5','6','7','8','9','⌫','0'].map((t) => (
            <button key={t} type="button" className="chip" disabled={codeExpire} aria-label={t === '⌫' ? 'Effacer un chiffre' : `Chiffre ${t}`}
              onClick={() => setCode((c) => t === '⌫' ? c.slice(0, -1) : (c + t).slice(0, 6))}>{t}</button>
          ))}
        </div>
        {essais < 3 && <p className="texte-erreur" role="alert">Code incorrect. Il vous reste {essais} essai(s), puis un nouveau code sera envoyé.</p>}
        <div className="rangee-actions" style={{ flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-primaire" disabled={codeExpire || code.length !== 6} onClick={validerCode}>OK — valider le code</button>
          <button type="button" className="btn btn-secondaire" onClick={regenererCode}>{codeExpire ? 'Demander un nouveau code' : 'Renvoyer un nouveau code'}</button>
          <button type="button" className="btn btn-secondaire" onClick={() => setEtape('echec')}>Voir l’état d’échec (démo)</button>
        </div>
      </>)}
      {etape === 'succes' && (<>
        <h3>Paiement réussi (SIMULÉ)</h3>
        <Ligne label="Référence" valeur="OM-SIM-2026-0148" /><Ligne label="Commande" valeur="KB-2026-0148" />
        <Ligne label="Moyen" valeur="Orange Money · +223 ••• •• 01" /><Ligne label="Date" valeur="15 déc. 2026, 09:47 (EXEMPLE)" />
        <Ligne label="Montant payé" valeur={fcfa(45000)} /><Ligne label="Frais" valeur="0 FCFA (EXEMPLE)" /><Ligne label="Total" valeur={fcfa(45000)} fort />
        <p className="etiquette">L’admin et le livreur voient ce paiement : la livraison est marquée « Déjà payé — rien à encaisser ».</p>
      </>)}
      {etape === 'echec' && (<>
        <h3>Paiement échoué</h3>
        <p>La validation n’a pas abouti (EXEMPLE : code expiré ou refusé par l’opérateur simulé). Aucun argent n’a bougé. Commande KB-2026-0148 — {fcfa(45000)} en attente.</p>
        <button type="button" className="btn btn-primaire" onClick={() => { setEtape('code'); setReste(600); setEssais(3); }}>Réessayer le paiement</button>
      </>)}
    </div>
  );
}
function PayerWave098({ etat, maj }: { etat: Etat098; maj: (fn: (e: Etat098) => Etat098) => void }) {
  const [etatSession, setEtatSession] = useState<'en_cours' | 'expiree' | 'payee'>('en_cours');
  const [reste, setReste] = useMinuteur(etatSession === 'en_cours', 29 * 60 + 41);
  useEffect(() => { if (reste === 0 && etatSession === 'en_cours') setEtatSession('expiree'); }, [reste, etatSession]);
  const dejaPaye = etat.paiementsRepris.includes('KB-2026-0031');
  return (
    <div className="carte">
      <h2 style={{ marginTop: 0 }}>Payer avec Wave</h2>
      <p className="etiquette">Commande KB-2026-0031 · {fcfa(58000)} · BOUTIQUE #109 · SÉBÉNIKORO · EXEMPLE — Wave fonctionne par session de 30 minutes, pas par code.</p>
      <p className="etiquette">Session EXEMPLE de la boutique #109 (référence WAVE-SIM-2026-0031, même numéro que la commande KB-2026-0031), montrée ici pour la démonstration : votre boutique #104 n’a pas de session Wave en cours.</p>
      {etatSession === 'en_cours' && !dejaPaye && (<>
        <div className="ligne" style={{ justifyContent: 'space-between' }}><strong>Session Wave créée</strong><Pastille texte="En cours" ton="ambre" /></div>
        <Ligne label="Référence de session" valeur="WAVE-SIM-2026-0031" /><Ligne label="Commande" valeur="KB-2026-0031" />
        <Ligne label="Montant" valeur={fcfa(58000)} /><Ligne label="Frais Wave" valeur="0 FCFA (EXEMPLE)" />
        <p style={{ fontSize: 28, fontWeight: 800 }}>{compteARebours(reste)}</p>
        <p className="etiquette">Temps restant pour valider dans Wave (session de 30 min)</p>
        <p>Ouvrez votre application Wave et validez le paiement de {fcfa(58000)}. Revenez ensuite ici et confirmez.</p>
        <div className="rangee-actions" style={{ flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-primaire" onClick={() => { maj((e) => ({ ...e, paiementsRepris: [...new Set([...e.paiementsRepris, 'KB-2026-0031'])] })); setEtatSession('payee'); }}>J’ai validé dans Wave</button>
          <button type="button" className="btn btn-secondaire" onClick={() => setEtatSession('expiree')}>Voir l’état expiré (démo)</button>
        </div></>)}
      {etatSession === 'expiree' && !dejaPaye && (<>
        <div className="ligne" style={{ justifyContent: 'space-between' }}><strong>Session Wave expirée</strong><Pastille texte="Expirée" ton="rouge" /></div>
        <p>Les 30 minutes sont passées. Aucun argent n’a bougé. Commande KB-2026-0031 — {fcfa(58000)} en attente.</p>
        <button type="button" className="btn btn-primaire" onClick={() => { setReste(1800); setEtatSession('en_cours'); }}>Créer une nouvelle session</button></>)}
      {(etatSession === 'payee' || dejaPaye) && (<>
        <div className="ligne" style={{ justifyContent: 'space-between' }}><strong>Paiement Wave réussi (SIMULÉ)</strong><Pastille texte="Payé" ton="ok" /></div>
        <Ligne label="Référence" valeur="WAVE-SIM-2026-0031" /><Ligne label="Commande" valeur="KB-2026-0031" />
        <Ligne label="Compte Wave" valeur="+223 ••• •• 03" /><Ligne label="Montant payé" valeur={fcfa(58000)} />
        <Ligne label="Frais" valeur="0 FCFA (EXEMPLE)" /><Ligne label="Total" valeur={fcfa(58000)} fort />
        <p className="etiquette">Le remboursement, s’il y en a un, repartira vers cette même session Wave — nouveau transfert WAVE-RMB-SIM-…, jamais une annulation silencieuse.</p></>)}
      <p className="etiquette">Pourquoi une session, pas un code ? Wave valide le paiement dans sa propre application. Koroboro crée une session de 30 minutes, attend votre validation, puis la ferme : ouverte, complétée ou expirée.</p>
    </div>
  );
}

// ============================ P-08 scan carte ==============================
export function ScanCarte098({ magasin }: { magasin: Magasin }) {
  const [etape, setEtape] = useState<'scan' | 'verifier' | 'enregistree'>('scan');
  const [tentatives, setTentatives] = useState(0);
  const [expiration, setExpiration] = useState('12/28');
  const [titulaire, setTitulaire] = useState('Boutique Exemple #104');
  const [message, setMessage] = useState('');
  // Détection SIMULÉE : le numéro complet n'existe jamais ici — seul le masque.
  const detectee = masquerCarte098('4242424242424242');
  function confirmer() {
    if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(expiration)) { setMessage('Carte expirée — vérifiez la date ou utilisez une autre carte.'); return; }
    const [mm, aa] = expiration.split('/').map(Number);
    if (2000 + aa < 2026 || (2000 + aa === 2026 && mm < 12)) { setMessage('Carte expirée — vérifiez la date ou utilisez une autre carte.'); return; }
    if (!detectee) { setMessage('Le numéro détecté semble incomplet, recommencez le scan ou saisissez manuellement.'); return; }
    const erreur = magasin.enregistrerMoyen({ boutiqueId: magasin.etat.boutiqueId, type: 'carte_bancaire', labelMasque: `Carte ${detectee.masque.replace('Visa ', '')}`, derniersChiffres: detectee.derniers, reseau: detectee.reseau, titulaire: titulaire.trim() || undefined, actif: true });
    if (erreur) { setMessage(erreur); return; }
    setMessage(''); setEtape('enregistree');
  }
  return (
    <section aria-label="Scanner une carte">
      <h2>Scanner une carte</h2>
      <p className="etiquette">Ajouter une carte bancaire sans la saisir · 1 · Scanner — 2 · Vérifier — 3 · Enregistrée</p>
      <div className="bandeau-simulation">SIMULATION (EXEMPLE) — le scan se fait sur l’appareil, aucune photo ne quitte le téléphone, le numéro complet n’est jamais conservé.</div>
      {etape === 'scan' && (<div className="carte">
        <h3 style={{ marginTop: 0 }}>Placez la carte dans le cadre</h3>
        <div aria-hidden="true" style={{ border: '3px dashed #14532d', borderRadius: 16, padding: 28, textAlign: 'center', fontWeight: 700 }}>Visa •••• •••• •••• 4242<br /><span className="etiquette">Cadre de scan (EXEMPLE)</span></div>
        <ul className="liste-simple"><li>Bonne lumière</li><li>Carte nette, sans reflet</li><li>Carte entière dans le cadre — recadrez légèrement</li></ul>
        <p><strong>Nous ne demandons jamais le CVV</strong> — ne retournez pas votre carte. Votre numéro complet n’est jamais conservé.</p>
        <div className="rangee-actions" style={{ flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-primaire" onClick={() => setEtape('verifier')}>Carte détectée — vérifier les détails (EXEMPLE)</button>
          <button type="button" className="btn btn-secondaire" onClick={() => { const t = tentatives + 1; setTentatives(t); setMessage(t >= 3 ? 'Après 3 tentatives ratées, la saisie manuelle est proposée dans « Mes moyens de paiement ».' : 'Image floue, reflet ou obscurité — l’application vous guide. Réessayez.'); }}>Simuler un échec de scan</button>
        </div>
        {message && <div className="bandeau-info" role="status">{message}</div>}
      </div>)}
      {etape === 'verifier' && (<div className="carte">
        <h3 style={{ marginTop: 0 }}>Vérifiez votre carte</h3>
        <p className="etiquette">Seules les données masquées sont affichées — le numéro complet n’est jamais montré.</p>
        <Ligne label="Réseau" valeur="Visa" /><Ligne label="Numéro" valeur="•••• •••• •••• 4242" fort />
        <label className="champ"><span>Date d’expiration (modifiable, MM/AA)</span>
          <input value={expiration} onChange={(e) => setExpiration(e.target.value)} placeholder="12/28" /></label>
        <label className="champ"><span>Nom du titulaire (modifiable)</span>
          <input value={titulaire} onChange={(e) => setTitulaire(e.target.value)} /></label>
        <p className="etiquette">Le numéro est masqué et en lecture seule : il ne peut pas être modifié ici — supprimez la carte et recommencez si besoin.</p>
        {message && <div className="bandeau-erreur" role="alert">{message}</div>}
        <div className="rangee-actions" style={{ flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-primaire" onClick={confirmer}>Confirmer et enregistrer</button>
          <button type="button" className="btn btn-secondaire" onClick={() => setEtape('scan')}>Recommencer le scan</button>
        </div>
      </div>)}
      {etape === 'enregistree' && (<div className="carte carte-verte">
        <h3 style={{ marginTop: 0 }}>Carte enregistrée</h3>
        <p><strong>Visa •••• 4242</strong> · Expire {expiration} · Titulaire : {titulaire}</p>
        <p className="etiquette">Enregistré le 13 déc. 2026 (EXEMPLE) · Vérifié</p>
        <p>Identique à une carte saisie manuellement — même affichage, même statut, même usage pour payer ou recevoir un remboursement.</p>
      </div>)}
    </section>
  );
}

// ============================ P-05 résumé moyens ===========================
export function ResumeMoyens098() {
  const [etat] = useEtat098();
  // Statuts Moov/Wave dérivés de la décision admin (même état partagé) :
  // vérifier/refuser dans le centre des opérations met cet écran à jour.
  const compte104 = (id: string) => etat.comptesVerification.find((c) => c.id === id);
  const statutDe = (id: string, defaut: string) => {
    const c = compte104(id);
    return !c ? defaut : c.statut === 'verifie' ? 'Vérifié' : c.statut === 'refuse' ? 'Refusé' : 'En attente';
  };
  const detailDe = (id: string, enAttente: string) => {
    const c = compte104(id);
    if (c?.statut === 'verifie') return 'Vérifié par l’admin (EXEMPLE) — utilisable pour payer et recevoir un remboursement.';
    if (c?.statut === 'refuse') return `Motif de l’admin : « ${c.motifRefus ?? ''} »`;
    return enAttente;
  };
  const moyens: [string, string, string, string][] = [
    ['Orange Money', 'Vérifié', '+223 ••• •• 01 · Titulaire : Boutique Exemple #104', `Reçu sur ce moyen (13–19 déc.) : ${fcfa(86500)} · Remboursements reçus : ${fcfa(12500)} · Moyen par défaut pour vos commandes.`],
    ['Moov Money', statutDe('moov-104', 'En attente'), '+223 ••• •• 02 · Titulaire : Boutique Exemple #104', detailDe('moov-104', 'Vérification par l’admin en cours (demandé le 14 déc. 2026). Vous pouvez payer avec, mais un remboursement devra attendre la vérification.')],
    ['Wave', statutDe('wave-104', 'Refusé'), '+223 ••• •• 03 · Titulaire : Boutique Exemple #104', detailDe('wave-104', 'Vérification par l’admin en cours (EXEMPLE).')],
    ['Carte bancaire', 'Vérifié', 'Visa •••• 4242 · expire 12/28 · Titulaire : Boutique Exemple #104', 'Numéro masqué : seul le titulaire peut supprimer puis ressaisir la carte — le numéro complet n’est jamais affiché.'],
    ['Espèces', 'Toujours disponible', 'Payez le livreur à la livraison.', 'Le montant est confirmé sur place et apparaît dans votre historique.'],
  ];
  return (
    <section aria-label="Statuts des moyens de paiement 0.9.10">
      <h2>Mes moyens — statuts de vérification (EXEMPLE)</h2>
      <p className="etiquette">Comment vous payez — et comment on vous rembourse. Vos numéros sont toujours masqués, même pour vous : le numéro complet n’est jamais conservé. Ordre : Orange (par défaut) → Moov → Wave → Carte → Espèces. Préfixe Mali +223 verrouillé — saisissez les 8 chiffres restants. Le nom du titulaire doit correspondre exactement au nom de la boutique, sinon la vérification sera refusée.</p>
      {moyens.map(([nom, statut, compte, detail]) => (
        <div key={nom} className="carte">
          <div className="ligne" style={{ justifyContent: 'space-between', gap: 8 }}><strong>{nom}</strong>
            <Pastille texte={statut} ton={statut === 'Vérifié' || statut === 'Toujours disponible' ? 'ok' : statut === 'Refusé' ? 'rouge' : 'ambre'} /></div>
          <p className="etiquette">{compte}</p><p>{detail}</p>
        </div>
      ))}
      <div className="carte">
        <h3 style={{ marginTop: 0 }}>Mes reçus — par moyen</h3>
        <p className="etiquette">Un reçu instantané par paiement, quel que soit le moyen — chacun avec sa référence et sa ligne de frais.</p>
        <Ligne label="OM-SIM-2026-0147 · Orange Money · 13 déc. · Frais : 0 FCFA (EXEMPLE)" valeur={fcfa(86500)} />
        <Ligne label="OM-RMB-SIM-2026-0145 · Remboursement · 15 déc. · Frais : 0 FCFA (EXEMPLE)" valeur={`+ ${fcfa(12500)}`} />
        <Ligne label="ESPECES-2026-0146 · Espèces · 14 déc. · remis au livreur Moussa" valeur={fcfa(74000)} />
      </div>
    </section>
  );
}

// ============================ P-02 demande retour ==========================
const ARTICLES_RETOUR = [
  { nom: 'Riz 25 kg', prix: 12500, detail: '12 500 FCFA / sac · Reçu : 4 sacs · 1 sac concerné' },
  { nom: 'Huile 5 L', prix: 6000, detail: '6 000 FCFA / bidon · Reçu : 2 bidons · 1 bidon concerné' },
  { nom: 'Sucre 1 kg', prix: 750, detail: '750 FCFA / kg · Reçu : 20 kg' },
];
function DemandeRetour098({ etat, maj, onSuivi }: { etat: Etat098; maj: (fn: (e: Etat098) => Etat098) => void; onSuivi: () => void }) {
  const [article, setArticle] = useState(ARTICLES_RETOUR[0]);
  const [motif, setMotif] = useState<string>(MOTIFS_RETOUR[0].label);
  const [quantite, setQuantite] = useState(1);
  const [precision, setPrecision] = useState('');
  const [photo, setPhoto] = useState<string | null>(null);
  const [envoyee, setEnvoyee] = useState<string | null>(null);
  const montant = article.prix * quantite;
  const [photoMessage, setPhotoMessage] = useState('');
  async function choisirPhoto(f: File) {
    try {
      const lue = await lirePhoto098(f);
      if (!photoBornee098(lue.dataUrl)) { setPhoto(null); setPhotoMessage('Photo trop lourde pour la démonstration (miniature 512 px maximum) — elle n’a pas été tronquée en silence. Reprenez la photo ou choisissez-en une autre.'); return; }
      setPhotoMessage(''); setPhoto(lue.dataUrl);
    } catch { setPhoto(null); setPhotoMessage('Photo illisible. Choisissez une autre photo.'); }
  }
  function envoyer() {
    const id = `R-104-${String(etat.retours.filter((r) => r.boutique.startsWith('#104')).length + 1).padStart(3, '0')}`;
    maj((e) => ({ ...e,
      retours: [{ id, boutique: '#104 Kalaban Coura', commandeId: 'KB-2026-0145', article: article.nom, motif, quantite, prixUnitaire: article.prix, montant, date: '15 déc. 2026', statut: 'demandee', paiementOrigine: 'OM-SIM-2026-0145', moyenOrigine: 'Orange Money · +223 ••• •• 01', precision: precision || undefined, photoJointe: !!photo, photo }, ...e.retours],
      evenements: [{ id: `ev-${id}`, titre: `Retour demandé — ${id}`, detail: `Boutique #104 demande ${fcfa(montant)} (${article.nom}, ${motif.toLowerCase()}).`, quand: '15 déc. 2026 (EXEMPLE)', vuPar: ['boutiquier', 'admin'] }, ...e.evenements] }));
    setEnvoyee(id);
  }
  if (envoyee) return (
    <div className="carte carte-verte" role="status">
      <h2 style={{ marginTop: 0 }}>Demande envoyée</h2>
      <p>Référence : <strong>{envoyee}</strong> · 15 déc. 2026 (EXEMPLE) · Montant demandé : <strong>{fcfa(montant)}</strong> — {article.nom}, {motif.toLowerCase()}.</p>
      <p>L’admin examine la demande et le contrôle qualité avant tout remboursement. Vous serez notifié de la décision ici et dans « Mes paiements ».</p>
      <button type="button" className="btn btn-primaire" onClick={onSuivi}>Suivre ma demande</button>
    </div>
  );
  return (
    <section aria-label="Demander un retour">
      <h2>Demander un retour</h2>
      <p className="etiquette">Commande KB-2026-0145 · livrée le 13 déc. 2026 — un retour approuvé est remboursé sur le moyen de paiement d’origine.</p>
      <div className="carte"><h3 style={{ marginTop: 0 }}>Commande concernée</h3>
        <Ligne label="Commande" valeur="KB-2026-0145" /><Ligne label="Payée" valeur={`${fcfa(86500)} · Orange Money`} />
        <Ligne label="Référence de paiement" valeur="OM-SIM-2026-0145" /><Ligne label="Statut du paiement" valeur="Payé" /></div>
      <h3>1 · Article concerné</h3>
      {ARTICLES_RETOUR.map((a) => (
        <label key={a.nom} className="carte ligne" style={{ gap: 8 }}>
          <input type="radio" name="article-retour" checked={article.nom === a.nom} onChange={() => setArticle(a)} />
          <span><strong>{a.nom}</strong> — {a.detail}</span>
        </label>
      ))}
      <h3>2 · Motif du retour</h3>
      <p className="etiquette">Liste proposée — à valider par Issa avant confirmation (défaut EXEMPLE). Fenêtre de retour par défaut (EXEMPLE, à confirmer) : demande après livraison, examinée par l’admin.</p>
      {MOTIFS_RETOUR.map((m) => (
        <label key={m.id} className="carte ligne" style={{ gap: 8 }}>
          <input type="radio" name="motif-retour" checked={motif === m.label} onChange={() => setMotif(m.label)} />
          <span><strong>{m.label}</strong> — {m.detail}</span>
        </label>
      ))}
      <h3>3 · Quantité et montant</h3>
      <div className="ligne" style={{ gap: 12 }}>
        <span>Quantité à retourner</span>
        <button type="button" className="btn btn-secondaire btn-petit" aria-label="Diminuer la quantité" onClick={() => setQuantite(Math.max(1, quantite - 1))}>−</button>
        <strong aria-label="Quantité">{quantite}</strong>
        <button type="button" className="btn btn-secondaire btn-petit" aria-label="Augmenter la quantité" onClick={() => setQuantite(Math.min(20, quantite + 1))}>+</button>
      </div>
      <Ligne label="Prix unitaire (EXEMPLE)" valeur={fcfa(article.prix)} />
      <Ligne label="Frais de retour" valeur="0 FCFA (EXEMPLE)" />
      <Ligne label="Montant à rembourser" valeur={fcfa(montant)} fort />
      <p className="etiquette">Le remboursement, s’il est approuvé, repart sur Orange Money (+223 ••• •• 01) — le moyen d’origine. Aucun argent ne bouge avant la décision de l’admin.</p>
      <h3>4 · Photo (recommandée)</h3>
      <p className="etiquette">Photographiez l’article endommagé. La photo aide l’admin à décider vite. Elle reste dans la demande, visible par l’admin uniquement.</p>
      {photo && <img src={photo} alt="Photo de l’article concerné" style={{ maxWidth: '100%', borderRadius: 12 }} />}
      {photoMessage && <div className="bandeau-erreur" role="alert">{photoMessage}</div>}
      <ChoixPhoto098 onPhoto={choisirPhoto} />
      <p className="etiquette">La photo jointe (miniature bornée) est conservée avec la demande et visible par l’admin uniquement, sur cet appareil en démonstration locale. Aucune personne ne doit apparaître.</p>
      <label className="champ"><span>Précision (facultatif)</span>
        <input value={precision} onChange={(e) => setPrecision(e.target.value)} placeholder="Ex. sac déchiré sur le côté" /></label>
      <button type="button" className="btn btn-primaire" onClick={envoyer}>Envoyer la demande de retour</button>
    </section>
  );
}

// ============================ P-04 suivi remboursement =====================
function SuiviRemboursement098({ etat }: { etat: Etat098 }) {
  const mes = etat.retours.filter((r) => r.boutique.startsWith('#104'));
  return (
    <section aria-label="Suivi du remboursement">
      <h2>Suivi du remboursement</h2>
      <p className="etiquette">Le remboursement est un nouveau transfert, jamais une annulation silencieuse.</p>
      {mes.map((r) => (
        <div key={r.id} className="carte">
          <div className="ligne" style={{ justifyContent: 'space-between', gap: 8 }}>
            <strong>{r.id} · {fcfa(r.montant)} — {r.article}</strong>
            <Pastille texte={r.statut === 'remboursee' ? 'Remboursée' : r.statut === 'refusee' ? 'Refusée' : r.statut === 'approuvee' ? 'Approuvée — envoi en cours' : 'En attente'} ton={r.statut === 'remboursee' || r.statut === 'approuvee' ? 'ok' : r.statut === 'refusee' ? 'rouge' : 'ambre'} />
          </div>
          <ol className="liste-simple">
            <li>Demandée — {r.date} (EXEMPLE), motif : {r.motif.toLowerCase()}</li>
            <li>{r.controleQualite ? `Contrôle qualité confirmé — ${r.controleQualite}` : 'En cours d’examen par l’admin — délai indicatif : réponse sous 24 h (EXEMPLE)'}</li>
            <li>{r.statut === 'refusee' ? `Refusée — motif de l’admin : « ${r.motifRefus} »` : r.statut === 'remboursee' || r.statut === 'approuvee' ? 'Approuvée par l’admin' : 'Approuvée / refusée'}</li>
            <li>{r.statut === 'remboursee' ? 'Remboursée — voir le reçu ci-dessous' : r.statut === 'approuvee' ? `Remboursement ${r.referenceRemboursement} à envoyer (SIMULÉ)` : 'Remboursée'}</li>
          </ol>
          {r.statut === 'remboursee' && (<>
            <h3>Reçu de remboursement</h3>
            <Ligne label="Remboursement" valeur={r.referenceRemboursement ?? ''} />
            <Ligne label="Paiement d’origine" valeur={r.paiementOrigine} />
            <Ligne label="Destination" valeur={r.moyenOrigine} />
            <Ligne label="Commande" valeur={r.commandeId} />
            <Ligne label="Montant remboursé" valeur={fcfa(r.montant)} />
            <Ligne label="Frais" valeur="0 FCFA (EXEMPLE)" />
            <Ligne label="Total reçu (SIMULÉ)" valeur={fcfa(r.montant)} fort />
            <h3>Effet sur votre grand livre</h3>
            <Ligne label={`Payé pour ${r.commandeId}`} valeur={fcfa(86500)} />
            <Ligne label={`− Remboursement ${r.id}`} valeur={`− ${fcfa(r.montant)}`} />
            <Ligne label="Net payé pour cette commande" valeur={fcfa(86500 - r.montant)} fort />
            <p className="etiquette">Votre crédit n’est pas touché : le remboursement corrige le paiement, il ne crée pas de dette.</p>
          </>)}
        </div>
      ))}
      <div className="carte"><strong>Et le livreur ?</strong>
        <p>Si un article retourné avait été payé en espèces au livreur, le montant est déduit de sa caisse à remettre — le livreur ne garde jamais l’argent d’un article retourné.</p></div>
    </section>
  );
}

// ============================ P-09 espèces livreur =========================
export function EspecesLivreur098() {
  const [etat, maj] = useEtat098();
  const [encaisse, setEncaisse] = useState(String(etat.encaissement0033Montant));
  const [motif, setMotif] = useState(MOTIFS_ECART[0]);
  const [message, setMessage] = useState('');
  const montant = Number(encaisse) || 0; const ecart = Math.max(0, 18000 - montant);
  function confirmer() {
    if (montant < 0 || montant > 18000) { setMessage('Montant réellement encaissé invalide (0 à 18 000 FCFA).'); return; }
    if (ecart > 0 && !motif) { setMessage('Motif de l’écart obligatoire si le montant diffère.'); return; }
    maj((e) => ({ ...e, encaissement0033: true, encaissement0033Montant: montant,
      evenements: [{ id: `ev-liv-${Date.now()}`, titre: 'Espèces encaissées — KB-2026-0033', detail: `Moussa encaisse ${fcfa(montant)} / ${fcfa(18000)}, écart ${fcfa(ecart)} ouvert (${motif}).`, quand: '15 déc. 2026 (EXEMPLE)', vuPar: ['livreur', 'admin'] }, ...e.evenements] }));
    const c = caisseDepuisEncaissement(montant, etat.remiseCaisse === 'confirmee');
    setMessage(`Encaissement enregistré : ${fcfa(montant)} (TRX-LIV-2026-0033), écart ${fcfa(ecart)} ouvert. Caisse mise à jour : espèces encaissées ${fcfa(c.encaisse)}, espèces détenues à remettre ${fcfa(c.especesDetenues)}. L’admin voit les deux lignes.`);
  }
  const caisse = caisseDepuisEncaissement(etat.encaissement0033Montant, etat.remiseCaisse === 'confirmee');
  const montantRemise = etat.remiseMontant ?? caisse.encaisse;
  return (
    <section aria-label="Espèces et caisse 0.9.10">
      <h2>Espèces &amp; caisse (0.9.10)</h2>
      <p className="etiquette">Tournée du sam. 19 déc. 2026 · LIVREUR · MOUSSA · EXEMPLE — la caisse, ce sont les espèces à remettre à l’admin, pas un revenu.</p>
      <Bandeau098 />
      <div className="carte carte-ambre">
        <div className="ligne" style={{ justifyContent: 'space-between', gap: 8 }}><strong>Arrêt 3 · #109 Sébénikoro</strong><Pastille texte="À encaisser" ton="ambre" /></div>
        <p className="etiquette">Près du marché · +223 ••• •• 09 · Commande KB-2026-0033</p>
        <Ligne label="À encaisser (espèces)" valeur={fcfa(18000)} fort />
        <label className="champ"><span>Montant réellement encaissé (FCFA)</span>
          <input inputMode="numeric" value={encaisse} onChange={(e) => setEncaisse(e.target.value.replace(/\D/g, ''))} /></label>
        <Ligne label="Écart" valeur={fcfa(ecart)} fort />
        <label className="champ"><span>Motif de l’écart (obligatoire si différent)</span>
          <select value={motif} onChange={(e) => setMotif(e.target.value)}>{MOTIFS_ECART.map((m) => <option key={m}>{m}</option>)}</select></label>
        <p className="etiquette">L’écart de {fcfa(ecart)} reste dû : il ne disparaît pas, il suit la boutique et le livreur jusqu’à résolution.</p>
        <button type="button" className="btn btn-primaire" onClick={confirmer}>Confirmer l’encaissement — TRX-LIV-2026-0033</button>
        {message && <div className="bandeau-info" role="status">{message}</div>}
        {etat.encaissement0033 && !message && <p className="message-ok">Encaissement déjà enregistré (EXEMPLE) : {fcfa(etat.encaissement0033Montant)} — corrigez le montant puis confirmez pour mettre la caisse à jour. Visible par l’admin dans le flux partagé.</p>}
      </div>
      <div className="carte carte-verte">
        <div className="ligne" style={{ justifyContent: 'space-between', gap: 8 }}><strong>Arrêt 2 · #104 Kalaban Coura</strong><Pastille texte="Déjà payé" ton="ok" /></div>
        <p>Commande KB-2026-0147 · Orange Money — <strong>Déjà payé par Orange Money — rien à encaisser.</strong></p>
        <p className="etiquette">{fcfa(86500)} payés par la boutique avant la livraison (SIMULÉ). Remettez les articles, faites confirmer le code de livraison, c’est tout.</p>
      </div>
      <div className="carte">
        <h3 style={{ marginTop: 0 }}>Caisse du jour — séparée, pas mélangée</h3>
        <Ligne label="Espèces encaissées" valeur={fcfa(caisse.encaisse)} />
        <Ligne label="Reste à encaisser (autres arrêts)" valeur={fcfa(caisse.resteAEncaisser)} />
        <Ligne label="Déjà payé en mobile money (jamais touché)" valeur={fcfa(caisse.dejaPayeMobile)} />
        <Ligne label="Écarts en cours (restent dus)" valeur={fcfa(caisse.ecart)} />
        <Ligne label="Espèces détenues (à remettre)" valeur={fcfa(caisse.especesDetenues)} fort />
        <p className="etiquette">Le total ne mélange plus espèces détenues et mobile money. La caisse = espèces à remettre.</p>
      </div>
      <div className="carte">
        <h3 style={{ marginTop: 0 }}>Remettre la caisse à l’admin</h3>
        <p className="etiquette">Comptez les billets avec l’admin avant de valider.</p>
        <Ligne label="Espèces à remettre" valeur={fcfa(montantRemise)} fort />
        <Ligne label="Écart non résolu (reste dû)" valeur={fcfa(caisse.ecart)} />
        {etat.remiseCaisse === 'a_remettre' && (
          <button type="button" className="btn btn-primaire" onClick={() => maj((e) => ({ ...e, remiseCaisse: 'en_attente_admin', remiseMontant: montantRemise,
            evenements: [{ id: `ev-remise-liv-${Date.now()}`, titre: 'Remise de caisse — TRX-RMB-2026-1219-01', detail: `${fcfa(montantRemise)} remis à l’admin, en attente de confirmation ; écart ${fcfa(caisse.ecart)} en cours.`, quand: '19 déc. 2026, 18:20 (EXEMPLE)', vuPar: ['livreur', 'admin'] }, ...e.evenements] }))}>Remettre la caisse — {fcfa(montantRemise)}</button>)}
        {etat.remiseCaisse !== 'a_remettre' && (
          <p className="message-ok" role="status">Reçu de remise TRX-RMB-2026-1219-01 — {fcfa(montantRemise)} remis à l’admin le 19 déc. 2026 à 18:20 (EXEMPLE). {etat.remiseCaisse === 'confirmee' ? 'Confirmée par l’admin — espèces détenues : 0 FCFA.' : 'En attente de confirmation par l’admin.'}{etat.remiseEcartSignale ? ' Écart signalé par l’admin — à vérifier ensemble.' : ''}</p>)}
      </div>
      <FluxPartage098 role="livreur" />
    </section>
  );
}

// ============================ P-13 alertes animateur =======================
export function AlertesAnimateur098() {
  const [etat, maj] = useEtat098();
  const [diagnostic, setDiagnostic] = useState('');
  const [message, setMessage] = useState('');
  function envoyer() {
    if (!diagnostic.trim()) { setMessage('Écrivez votre diagnostic avant de l’envoyer.'); return; }
    maj((e) => ({ ...e, diagnostics: [diagnostic.trim(), ...e.diagnostics],
      evenements: [{ id: `ev-diag-${Date.now()}`, titre: 'Diagnostic animateur — Kalaban Coura', detail: diagnostic.trim(), quand: '14 déc. 2026 (EXEMPLE)', vuPar: ['animateur', 'admin'] }, ...e.evenements] }));
    setDiagnostic(''); setMessage('Diagnostic envoyé à l’admin (EXEMPLE) — il apparaît dans le centre des opérations et dans le dossier de la boutique.');
  }
  return (
    <section aria-label="Alertes argent de l’animateur">
      <h2>Alertes argent</h2>
      <p className="etiquette">Ce que l’argent dit de votre quartier · ANIMATEUR · KALABAN COURA · EXEMPLE — l’animateur voit les alertes, jamais les numéros de compte (toujours masqués).</p>
      <h3>Alertes de votre quartier (3)</h3>
      {[
        ['Crédit en retard — #104 Kalaban Coura', 'Échéance 15 000 FCFA due le 16 déc. 2026 · 2 jours de retard', 'Urgent', 'rouge'],
        ['Commande impayée — #109 Sébénikoro', 'KB-2026-0031 · 58 000 FCFA · session Wave en cours', 'À suivre', 'ambre'],
        ['Litige ouvert — #109 Sébénikoro', 'LIT-109-002 · 2 sacs manquants · 9 000 FCFA', 'Litige', 'rouge'],
      ].map(([titre, detail, badge, ton]) => (
        <div key={titre} className="carte"><div className="ligne" style={{ justifyContent: 'space-between', gap: 8 }}><strong>{titre}</strong><Pastille texte={badge} ton={ton as 'rouge' | 'ambre'} /></div><p className="etiquette">{detail}</p></div>
      ))}
      <h3>Mes tâches — refus et litiges à relayer</h3>
      <div className="carte"><strong>Passer à la boutique #104</strong>
        <p>Comprendre le retard de crédit, proposer un plan — avant le 19 déc. 2026.</p>
        <label className="champ"><span>Votre diagnostic (visible par l’admin)</span>
          <textarea value={diagnostic} onChange={(e) => setDiagnostic(e.target.value)} rows={3} placeholder="Ex. Boutique #104 : vente ralentie par la pluie…" /></label>
        <button type="button" className="btn btn-primaire" onClick={envoyer}>Envoyer le diagnostic à l’admin</button>
        {message && <div className="bandeau-info" role="status">{message}</div>}
      </div>
      <div className="carte"><strong>Vérifier le litige LIT-109-002</strong><p>Compter les sacs reçus à la boutique #109 avec le boutiquier.</p></div>
      <div className="carte"><strong>Relayer le refus de la demande R-104-002</strong><p>Si l’admin refuse, expliquer le motif au boutiquier en personne.</p><Pastille texte="En attente de décision" ton="ambre" /></div>
      <div className="carte"><h3 style={{ marginTop: 0 }}>Ce que vos diagnostics deviennent (vue admin)</h3>
        <p>« Boutique #104 : vente ralentie par la pluie ; le boutiquier propose 7 500 FCFA le 18 déc., solde le 22 déc. Je recommande d’accepter. » — Kalaban Coura, 14 déc. 2026, 17:20 <Pastille texte="Reçu" ton="ok" /></p>
        <p>« Boutique #109 : comptage fait avec le boutiquier — 2 sacs manquent bien. Litige confirmé. » — Sébénikoro, 15 déc. 2026, 10:05 <Pastille texte="Reçu" ton="ok" /></p>
        {etat.diagnostics.map((d, i) => <p key={i}>« {d} » <Pastille texte="Reçu" ton="ok" /></p>)}
        <p className="etiquette">Ces diagnostics arrivent désormais chez l’admin, rattachés au dossier de la boutique et au litige concerné.</p>
      </div>
      <div className="carte"><strong>Ce que vous ne voyez pas (par design)</strong>
        <p>Numéros de compte complets, références bancaires, montants des autres quartiers : l’animateur voit les alertes et les montants de son quartier, pas les moyens de paiement.</p></div>
      <FluxPartage098 role="animateur" />
    </section>
  );
}

// ============================ H-01→H-03 proposer ===========================
export function ProposerProduit098({ magasin }: { magasin: Magasin }) {
  const [etat, maj] = useEtat098();
  const [nom, setNom] = useState('Riz local 25 kg');
  const [type, setType] = useState('Céréales');
  const [livreEn, setLivreEn] = useState('Sac');
  const [venduEn, setVenduEn] = useState('Au kilo et au bol de mesure');
  const [prix, setPrix] = useState('22500');
  const [ventes, setVentes] = useState('4');
  const [photo, setPhoto] = useState<string | null>(null);
  const [sombre, setSombre] = useState(false);
  const [etape, setEtape] = useState<'formulaire' | 'apercu' | 'envoye'>('formulaire');
  const [message, setMessage] = useState('');
  const [modifierId, setModifierId] = useState<string | null>(null);
  async function choisirPhoto(f: File) {
    try { const lue = await lirePhoto098(f); if (!photoBornee098(lue.dataUrl)) { setMessage('Photo trop lourde pour la démonstration (miniature 512 px maximum) — elle n’a pas été tronquée en silence. Reprenez la photo ou choisissez-en une autre.'); return; } setPhoto(lue.dataUrl); setSombre(lue.sombre); setEtape('apercu'); }
    catch { setMessage('Photo illisible. Choisissez une autre photo.'); }
  }
  function envoyer() {
    const p = Number(prix);
    if (nom.trim().length < 3) { setMessage('Donnez un nom au produit (3 lettres au moins).'); return; }
    if (!Number.isInteger(p) || p < 1000) { setMessage('Prix de vente proposé invalide (1 000 FCFA au moins).'); return; }
    const horsLigne = !magasin.enLigne;
    const proposition: PropositionProduit = {
      id: modifierId ?? `PROP-104-${String(etat.propositions.length + 1).padStart(3, '0')}`,
      nom: nom.trim(), type, livreEn, venduEn, prix: p, ventesSemaine: Number(ventes) || 0,
      photo, boutique: 'Boutique Exemple #104 — Kalaban Coura', date: '13 déc. 2026',
      statut: horsLigne ? 'en_attente_envoi' : 'en_attente_validation',
    };
    maj((e) => ({ ...e, propositions: modifierId ? e.propositions.map((x) => x.id === modifierId ? proposition : x) : [proposition, ...e.propositions] }));
    setModifierId(null); setEtape('envoye');
  }
  function modifierEtRenvoyer(p: PropositionProduit) {
    setNom(p.nom); setType(p.type); setLivreEn(p.livreEn); setVenduEn(p.venduEn);
    setPrix(String(p.prix)); setVentes(String(p.ventesSemaine)); setPhoto(p.photo); setModifierId(p.id); setEtape('formulaire');
  }
  const libelleStatut = (p: PropositionProduit) => p.statut === 'en_attente_validation' ? 'En attente de validation' : p.statut === 'en_attente_envoi' ? 'En attente d’envoi' : p.statut === 'approuvee' ? 'Approuvé — visible dans le catalogue' : 'Refusé';
  return (
    <div className="page">
      <h1>Proposer un produit</h1>
      <p className="etiquette">Votre proposition sera vérifiée par l’admin avant d’apparaître dans le catalogue. Rien ne va en ligne sans l’admin. Catalogue de ma boutique : 16 produits (EXEMPLE) · Liste LP-2026-1213 · 13–19 déc. 2026.</p>
      {etape === 'apercu' && photo && (
        <div className="carte">
          <h2 style={{ marginTop: 0 }}>Photo du produit — aperçu</h2>
          <p className="etiquette">Étape 2 sur 3 — Photo · puis envoi. Cadrez le produit seul, en entier, avec une bonne lumière. Évitez les personnes, les visages et les reflets.</p>
          <img src={photo} alt={`Photo proposée pour ${nom}`} style={{ maxWidth: '100%', borderRadius: 12 }} />
          {sombre && <div className="bandeau-info" role="status">Photo sombre ou floue — le produit sera peut-être difficile à reconnaître. Vous pouvez quand même l’utiliser : l’admin jugera à la vérification.</div>}
          <p className="etiquette">Photo du produit uniquement — aucune personne ne doit apparaître.</p>
          <div className="rangee-actions" style={{ flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-secondaire" onClick={() => { setPhoto(null); setEtape('formulaire'); }}>Reprendre</button>
            <button type="button" className="btn btn-primaire" onClick={() => setEtape('formulaire')}>Utiliser cette photo</button>
          </div>
        </div>
      )}
      {etape === 'envoye' && (
        <div className="carte carte-verte" role="status">
          <h2 style={{ marginTop: 0 }}>Proposition envoyée</h2>
          <p><strong>{nom}</strong> — {fcfa(Number(prix) || 0)} (EXEMPLE)</p>
          {magasin.enLigne
            ? <p>En attente de validation par l’admin. Vous serez informé(e) quand l’admin aura décidé. La photo reste sur votre téléphone en attendant la synchronisation.</p>
            : <p>Hors ligne : votre proposition partira au serveur au retour du réseau. <Pastille texte="En attente d’envoi" ton="gris" /> La photo est gardée sur le téléphone ; l’admin ne la voit qu’après la synchronisation.</p>}
          <button type="button" className="btn btn-secondaire" onClick={() => setEtape('formulaire')}>Terminer</button>
        </div>
      )}
      {etape === 'formulaire' && (<>
        <p className="etiquette">Étape 1 sur 3 — Informations · Photo · Envoi</p>
        <label className="champ"><span>Nom du produit</span><input value={nom} onChange={(e) => setNom(e.target.value)} /></label>
        <label className="champ"><span>Type de produit</span>
          <select value={type} onChange={(e) => setType(e.target.value)}>{['Céréales', 'Huiles', 'Sucre', 'Hygiène', 'Laitiers', 'Conserves', 'Boissons', 'Autre'].map((t) => <option key={t}>{t}</option>)}</select></label>
        <label className="champ"><span>Livré en</span>
          <select value={livreEn} onChange={(e) => setLivreEn(e.target.value)}>{['Sac', 'Carton', 'Bidon', 'Paquet', 'Boîte', 'Pièce'].map((t) => <option key={t}>{t}</option>)}</select></label>
        <label className="champ"><span>Vendu en boutique</span><input value={venduEn} onChange={(e) => setVenduEn(e.target.value)} /></label>
        <h2>Photo du produit (recommandée)</h2>
        {photo ? (<div className="carte">
            <img src={photo} alt={`Photo jointe pour ${nom}`} style={{ maxWidth: 160, borderRadius: 12 }} />
            <p><strong>{nom}</strong> · {fcfa(Number(prix) || 0)} · {type} · {livreEn} · {venduEn} (EXEMPLE)</p>
            <p className="etiquette">Photo ajoutée — elle sera vérifiée par l’admin.</p>
            <div className="rangee-actions" style={{ flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-secondaire" onClick={() => setEtape('apercu')}>Remplacer</button>
              <button type="button" className="btn btn-secondaire" onClick={() => setPhoto(null)}>Retirer la photo</button>
            </div>
            <p className="etiquette">Sans photo, la proposition reste possible (logo par défaut + pastille « Sans photo »).</p>
          </div>)
          : <ChoixPhoto098 onPhoto={choisirPhoto} />}
        {!photo && <p className="etiquette"><strong>Continuer sans photo</strong> — possible : le produit sera publié avec le logo par défaut et la pastille « Sans photo » (règle par défaut EXEMPLE, à confirmer par Issa).</p>}
        <label className="champ"><span>Prix de vente proposé (FCFA, 1 000 au moins)</span>
          <input inputMode="numeric" value={prix} onChange={(e) => setPrix(e.target.value.replace(/\D/g, ''))} /></label>
        <label className="champ"><span>Ventes estimées par semaine</span>
          <input inputMode="numeric" value={ventes} onChange={(e) => setVentes(e.target.value.replace(/\D/g, ''))} />
          <span className="champ-aide">Sert à calculer les jours de stock et la quantité suggérée. Sans prix d’achat (admin seul), sans remise.</span></label>
        {message && <div className="bandeau-erreur" role="alert">{message}</div>}
        <button type="button" className="btn btn-primaire" onClick={envoyer}>Envoyer pour validation</button>
      </>)}
      <h2>Mes demandes envoyées ({etat.propositions.length})</h2>
      {etat.propositions.map((p) => (
        <div key={p.id} className="carte">
          <div className="ligne" style={{ gap: 12 }}>
            <img src={p.photo ?? IMAGE_PAR_DEFAUT} alt="" style={{ width: 56, height: 56, objectFit: 'cover', borderRadius: 10 }} />
            <div>
              <strong>{p.nom}</strong>
              <p className="etiquette">{fcfa(p.prix)} (EXEMPLE) · Envoyée le {p.date}{p.photo ? '' : ' · Sans photo'}</p>
              <Pastille texte={libelleStatut(p)} ton={p.statut === 'approuvee' ? 'ok' : p.statut === 'refusee' ? 'rouge' : p.statut === 'en_attente_envoi' ? 'gris' : 'ambre'} />
              {p.statut === 'en_attente_envoi' && <p className="etiquette">Hors ligne — partira au retour du réseau.</p>}
              {p.statut === 'refusee' && <><p>Motif de l’admin : « {p.motifRefus} »</p>
                <button type="button" className="btn btn-secondaire btn-petit" onClick={() => modifierEtRenvoyer(p)}>Modifier et renvoyer</button></>}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

// ============================ H-04 approbation admin =======================
function ApprobationPhotosAdmin({ magasin, etat, maj }: { magasin: Magasin; etat: Etat098; maj: (fn: (e: Etat098) => Etat098) => void }) {
  const [ouverte, setOuverte] = useState<string | null>(null);
  const [prixCorrige, setPrixCorrige] = useState<Record<string, string>>({});
  const [typeCorrige, setTypeCorrige] = useState<Record<string, string>>({});
  const [prixAchat, setPrixAchat] = useState<Record<string, string>>({});
  const [motif, setMotif] = useState<Record<string, string>>({});
  const [message, setMessage] = useState('');
  const [ongletProp, setOngletProp] = useState('En attente');
  const enAttente = etat.propositions.filter((p) => p.statut === 'en_attente_validation');
  const approuvees = etat.propositions.filter((p) => p.statut === 'approuvee');
  const refusees = etat.propositions.filter((p) => p.statut === 'refusee');
  const traitees = ongletProp === 'Approuvées' ? approuvees : refusees;
  function approuver(p: PropositionProduit) {
    if (!magasin.enLigne) { setMessage('Hors ligne : la décision ne peut pas être mise en file — l’admin doit être en ligne pour approuver ou refuser.'); return; }
    const prix = Number(prixCorrige[p.id] ?? p.prix);
    const achat = Number(prixAchat[p.id] ?? Math.round(prix * 0.85));
    if (!Number.isInteger(prix) || prix < 1000 || !Number.isInteger(achat) || achat < 0 || achat >= prix) { setMessage('Prix invalides : prix de vente ≥ 1 000 FCFA et prix d’achat inférieur au prix de vente.'); return; }
    try {
      let produitId = p.produitId;
      if (p.nouvellePhotoPour) {
        const existant = magasin.produits.find((x) => x.id === p.nouvellePhotoPour);
        if (existant) { modifierProduit(existant.id, { ...ficheDe(existant), image: p.photo ?? existant.image }); produitId = existant.id; }
      } else {
        const produit = ajouterProduit({ nom: p.nom, categorie: typeCorrige[p.id] ?? p.type, formatLivraison: p.livreEn, formatVente: p.venduEn, prixVente: prix, prixAchat: achat, ventesSemaine: p.ventesSemaine, image: p.photo ?? undefined, boutiques: [] });
        produitId = produit.id;
      }
      maj((e) => ({ ...e, propositions: e.propositions.map((x) => x.id === p.id ? { ...x, statut: 'approuvee', prix, type: typeCorrige[p.id] ?? p.type, produitId } : x) }));
      setMessage(`${p.nom} est maintenant visible dans le catalogue. Pastille « Nouveau », commandable, stock 0. Étape suivante : « Allouer le stock de départ ».`);
      setOuverte(null);
    } catch { setMessage('Approbation impossible : vérifiez le nom et les prix.'); }
  }
  function refuser(p: PropositionProduit) {
    if (!magasin.enLigne) { setMessage('Hors ligne : la décision ne peut pas être mise en file — l’admin doit être en ligne pour approuver ou refuser.'); return; }
    if (!motif[p.id]?.trim()) { setMessage('Motif du refus obligatoire, visible par le boutiquier.'); return; }
    maj((e) => ({ ...e, propositions: e.propositions.map((x) => x.id === p.id ? { ...x, statut: 'refusee', motifRefus: motif[p.id].trim() } : x) }));
    setMessage(`Refus enregistré — la proposition passe dans « Traitées » et le boutiquier voit le motif.`);
    setOuverte(null);
  }
  return (
    <section aria-label="Photos et produits à approuver">
      <h2>Photos et produits à approuver</h2>
      <p className="etiquette">File d’attente admin — pas d’approbation en un geste depuis la liste : il faut ouvrir chaque proposition pour la vérifier.</p>
      {message && <div className="bandeau-info" role="status">{message}</div>}
      <Onglets098 options={['En attente', 'Approuvées', 'Refusées']} actif={ongletProp} onChoisir={setOngletProp} />
      {ongletProp === 'En attente' && (<>
      <h3>Propositions en attente ({enAttente.length})</h3>
      {enAttente.length === 0 && <p className="etat-vide">Aucune proposition en attente (EXEMPLE).</p>}
      {enAttente.map((p) => (
        <div key={p.id} className="carte">
          <div className="ligne" style={{ gap: 12 }}>
            <img src={p.photo ?? IMAGE_PAR_DEFAUT} alt="" style={{ width: 56, height: 56, objectFit: 'cover', borderRadius: 10 }} />
            <div><strong>{p.nom}</strong>
              <p className="etiquette">{p.type} · {fcfa(p.prix)} (EXEMPLE) · {p.boutique} · {p.date}{p.photo ? '' : ' · Sans photo'}</p></div>
          </div>
          <button type="button" className="btn btn-secondaire" aria-expanded={ouverte === p.id} onClick={() => setOuverte(ouverte === p.id ? null : p.id)}>Voir</button>
          {ouverte === p.id && (<div>
            <h3>Vérifier la proposition</h3>
            {p.photo ? <img src={p.photo} alt={`Photo proposée pour ${p.nom} — non publiée`} style={{ maxWidth: '100%', borderRadius: 12 }} />
              : <p className="etiquette">Sans photo — le produit sera publié avec le logo par défaut et la pastille « Sans photo ».</p>}
            <p className="etiquette">Photo proposée — non publiée. Vérifiez que la photo montre bien le produit seul.</p>
            <Ligne label="Produit" valeur={`${p.nom} · ${p.type} · ${p.livreEn}`} />
            <Ligne label="Vendu en boutique" valeur={p.venduEn} />
            <Ligne label="Prix proposé" valeur={`${fcfa(p.prix)} (EXEMPLE)`} />
            <Ligne label="Proposé par" valeur={`${p.boutique} · Envoyé le ${p.date}`} />
            <h3>Corriger avant d’approuver</h3>
            <label className="champ"><span>Prix de vente (FCFA)</span>
              <input inputMode="numeric" value={prixCorrige[p.id] ?? String(p.prix)} onChange={(e) => setPrixCorrige({ ...prixCorrige, [p.id]: e.target.value.replace(/\D/g, '') })} /></label>
            <label className="champ"><span>Type de produit</span>
              <select value={typeCorrige[p.id] ?? p.type} onChange={(e) => setTypeCorrige({ ...typeCorrige, [p.id]: e.target.value })}>
                {['Céréales', 'Huiles', 'Sucre', 'Hygiène', 'Laitiers', 'Conserves', 'Boissons', 'Autre'].map((t) => <option key={t}>{t}</option>)}</select></label>
            <label className="champ"><span>Prix d’achat (FCFA, admin seul — EXEMPLE à vérifier)</span>
              <input inputMode="numeric" value={prixAchat[p.id] ?? String(Math.round(p.prix * 0.85))} onChange={(e) => setPrixAchat({ ...prixAchat, [p.id]: e.target.value.replace(/\D/g, '') })} /></label>
            <button type="button" className="btn btn-primaire" disabled={!magasin.enLigne} onClick={() => approuver(p)}>Approuver et publier</button>
            <label className="champ"><span>Motif du refus (obligatoire, visible par le boutiquier)</span>
              <input value={motif[p.id] ?? ''} onChange={(e) => setMotif({ ...motif, [p.id]: e.target.value })} placeholder="Ex. le produit existe déjà au catalogue" /></label>
            <button type="button" className="btn btn-danger-doux" disabled={!magasin.enLigne} onClick={() => refuser(p)}>Confirmer le refus</button>
            {!magasin.enLigne && <p className="etiquette">Hors ligne : boutons désactivés, la décision ne peut pas être mise en file.</p>}
          </div>)}
        </div>
      ))}
      </>)}
      {ongletProp !== 'En attente' && (<>
      <h3>{ongletProp} ({traitees.length})</h3>
      {traitees.length === 0 && <p className="etat-vide">Aucune proposition {ongletProp.toLowerCase()} (EXEMPLE).</p>}
      {traitees.map((p) => (
        <div key={p.id} className="carte">
          <div className="ligne" style={{ gap: 12 }}>
            <img src={p.photo ?? IMAGE_PAR_DEFAUT} alt="" style={{ width: 56, height: 56, objectFit: 'cover', borderRadius: 10 }} />
            <div><strong>{p.nom}</strong>
              <p className="etiquette">{p.type} · {fcfa(p.prix)} (EXEMPLE) · {p.boutique} · {p.date}{p.photo ? '' : ' · Sans photo'}</p>
              <p>{p.statut === 'approuvee' ? `Approuvée le ${p.date} — visible dans le catalogue, pastille « Nouveau », commandable.` : `Refusée le ${p.date} · « ${p.motifRefus} »`}</p>
            </div>
          </div>
        </div>
      ))}
      </>)}
    </section>
  );
}

// ============================ H-08 demandes produit admin ==================
function DemandesProduitAdmin({ etat, maj }: { etat: Etat098; maj: (fn: (e: Etat098) => Etat098) => void }) {
  const [reponse, setReponse] = useState<Record<string, string>>({});
  return (
    <section aria-label="Demandes de produits">
      <h2>Demandes de produits ({etat.demandesProduit.filter((d) => d.statut === 'en_attente').length})</h2>
      <p className="etiquette">Demandes des boutiquiers après une recherche par photo sans résultat — à côté de la file « Photos et produits à approuver ».</p>
      {etat.demandesProduit.map((d) => (
        <div key={d.id} className="carte">
          <strong>{d.nom}</strong> <span className="etiquette">(nom indiqué par le boutiquier)</span>
          <p className="etiquette">{d.boutique} · {d.date} · Précision : « {d.precision} »</p>
          <PhotoJointe098 photo={d.photo} photoJointe={d.photoJointe} alt={`Photo jointe à la demande ${d.id} — ${d.nom}`} />
          {d.statut === 'repondue' ? <p className="message-ok">Réponse : « {d.reponse} » Elle apparaît dans « Mes demandes envoyées » du boutiquier.</p> : (<>
            <label className="champ"><span>Réponse au boutiquier</span>
              <input value={reponse[d.id] ?? ''} onChange={(e) => setReponse({ ...reponse, [d.id]: e.target.value })} placeholder="Ex. Produit déjà au catalogue : Thé Achoura (carton 20) — P06." /></label>
            <div className="rangee-actions" style={{ flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-primaire" onClick={() => maj((e) => ({ ...e, demandesProduit: e.demandesProduit.map((x) => x.id === d.id ? { ...x, statut: 'repondue', reponse: reponse[d.id]?.trim() || 'Produit créé au catalogue (EXEMPLE) — visible avec la pastille « Nouveau ».' } : x) }))}>Créer le produit</button>
              <button type="button" className="btn btn-secondaire" onClick={() => maj((e) => ({ ...e, demandesProduit: e.demandesProduit.map((x) => x.id === d.id ? { ...x, statut: 'repondue', reponse: reponse[d.id]?.trim() || 'Produit déjà au catalogue : Thé Achoura (carton 20) — P06.' } : x) }))}>Répondre « Déjà au catalogue »</button>
            </div></>)}
        </div>
      ))}
      <div className="carte"><h3 style={{ marginTop: 0 }}>Cas limites</h3>
        <ul className="liste-simple">
          <li>Autorisation refusée / pas d’appareil : même message que la capture, avec la galerie en repli.</li>
          <li>Photo illisible : « Photo illisible. Choisissez une autre photo. »</li>
          <li>Catalogue vide : « Aucune photo de catalogue à comparer pour le moment. » — la recherche par le nom est proposée.</li>
          <li>Photo de recherche non conservée : comparée sur l’appareil puis effacée — sauf demande explicite « Demander ce produit ».</li>
        </ul></div>
    </section>
  );
}

// ============================ H-05 photo catalogue =========================
export function PhotoCatalogue098({ magasin }: { magasin: Magasin }) {
  const [etat, maj] = useEtat098();
  const approuvees = etat.propositions.filter((p) => p.statut === 'approuvee');
  const [message, setMessage] = useState('');
  async function nouvellePhoto(p: PropositionProduit, f: File) {
    try {
      const lue = await lirePhoto098(f);
      maj((e) => ({ ...e, propositions: [{ ...p, id: `PROP-PHOTO-${Date.now().toString(36)}`, photo: lue.dataUrl, statut: 'en_attente_validation', date: '13 déc. 2026', nouvellePhotoPour: p.produitId }, ...e.propositions] }));
      setMessage('Nouvelle photo envoyée dans la file d’approbation. L’ancienne photo reste en ligne jusqu’à l’approbation de la nouvelle — jamais de produit sans image visible entre-temps.');
    } catch { setMessage('Photo illisible. Choisissez une autre photo.'); }
  }
  return (
    <section aria-label="Photos approuvées au catalogue">
      <h2>Photo approuvée au catalogue (EXEMPLE)</h2>
      <p className="etiquette">La photo proposée devient la photo du produit ; sans photo, le logo par défaut reste avec la pastille « Sans photo ». Prix EXEMPLE — liste LP-2026-1213 · 13–19 déc. 2026.</p>
      {approuvees.map((p) => {
        const produit = p.produitId ? magasin.produits.find((x) => x.id === p.produitId) : undefined;
        return (
          <div key={p.id} className="carte">
            <div className="ligne" style={{ gap: 12 }}>
              <img src={produit?.image ?? p.photo ?? IMAGE_PAR_DEFAUT} alt={p.nom} style={{ width: 72, height: 72, objectFit: 'cover', borderRadius: 12 }} />
              <div>
                <strong>{p.nom}</strong> <Pastille texte="Nouveau" ton="ambre" />{!p.photo && !produit?.image?.startsWith('data:') && <Pastille texte="Sans photo" ton="gris" />}
                <p className="etiquette">{p.livreEn} · {p.venduEn} (EXEMPLE) · En stock : {produit?.stockB104 ?? 0}</p>
                <p><strong>{fcfa(p.prix)}</strong> <span className="etiquette">« Nouveau » reste commandable dans le catalogue.</span></p>
                <p className="etiquette">Photo du produit — proposée par {p.boutique}, approuvée par l’admin le {p.date} (EXEMPLE).</p>
              </div>
            </div>
            <p className="etiquette">Proposer une nouvelle photo : elle repart dans la file d’approbation, l’ancienne reste en ligne.</p>
            <ChoixPhoto098 libellePrendre="Proposer une nouvelle photo" onPhoto={(f) => nouvellePhoto(p, f)} />
          </div>
        );
      })}
      {message && <div className="bandeau-info" role="status">{message}</div>}
      <p className="etiquette">Côté admin, le remplacement direct reste possible via la modification du produit, sans passer par la file d’approbation.</p>
    </section>
  );
}

// ============================ H-06→H-08 recherche photo ====================
export function RecherchePhoto098({ magasin, role, allerCatalogue }: { magasin: Magasin; role: 'admin' | 'boutiquier'; allerCatalogue?: () => void }) {
  const [etat, maj] = useEtat098(); void etat;
  const [photo, setPhoto] = useState<string | null>(null);
  const [couleur, setCouleur] = useState<[number, number, number] | null>(null);
  const [sombre, setSombre] = useState(false);
  const [phase, setPhase] = useState<'capture' | 'apercu' | 'recherche' | 'resultats'>('capture');
  const [message, setMessage] = useState('');
  const [nomDemande, setNomDemande] = useState('');
  const [precision, setPrecision] = useState('');
  const [demandeEnvoyee, setDemandeEnvoyee] = useState(false);
  async function choisir(f: File) {
    try { const lue = await lirePhoto098(f); if (!photoBornee098(lue.dataUrl)) { setMessage('Photo trop lourde pour la démonstration (miniature 512 px maximum) — elle n’a pas été tronquée en silence. Reprenez la photo ou choisissez-en une autre.'); return; } setPhoto(lue.dataUrl); setCouleur(lue.couleur); setSombre(lue.sombre); setPhase('apercu'); setMessage(''); }
    catch { setMessage('Photo illisible. Choisissez une autre photo.'); }
  }
  function lancer() {
    if (magasin.produits.length === 0) { setMessage('Aucune photo de catalogue à comparer pour le moment.'); return; }
    setPhase('recherche');
    window.setTimeout(() => setPhase('resultats'), 900);
  }
  function effacer() { setPhoto(null); setCouleur(null); setPhase('capture'); setDemandeEnvoyee(false); }
  const resultats = couleur ? magasin.produits
    .map((p) => ({ produit: p, bande: bandeDepuisDistance(distanceCouleur(couleur, COULEUR_REFERENCE[p.categorie] ?? COULEUR_REFERENCE.Autre)) }))
    .filter((r) => r.bande !== 'aucune')
    .sort((a, b) => ({ forte: 0, moyenne: 1, faible: 2 }[a.bande as 'forte' | 'moyenne' | 'faible'] - { forte: 0, moyenne: 1, faible: 2 }[b.bande as 'forte' | 'moyenne' | 'faible']))
    .slice(0, 3) : [];
  function demander() {
    maj((e) => ({ ...e, demandesProduit: [{ id: `DEM-104-${String(e.demandesProduit.length + 1).padStart(3, '0')}`, nom: nomDemande.trim() || 'Produit photographié (nom inconnu)', precision: precision.trim() || 'Photo jointe automatiquement à la demande.', boutique: 'Boutique Exemple #104 — Kalaban Coura', date: '13 déc. 2026', statut: 'en_attente', photoJointe: !!photo, photo }, ...e.demandesProduit] }));
    setDemandeEnvoyee(true);
  }
  return (
    <div className="page">
      <h1>Rechercher par photo</h1>
      <p className="etiquette">Photographiez un produit pour voir quelles boutiques l’ont en stock (EXEMPLE). Cadrez le produit seul, en entier, face à vous, avec une bonne lumière. Photographiez le produit, pas l’étiquette de prix ni une personne.</p>
      {message && <div className="bandeau-erreur" role="alert">{message}</div>}
      {phase === 'capture' && <ChoixPhoto098 onPhoto={choisir} />}
      {phase === 'apercu' && photo && (<div className="carte">
        <img src={photo} alt="Photo à comparer au catalogue" style={{ maxWidth: '100%', borderRadius: 12 }} />
        <p><strong>Comparaison avec les photos du catalogue (EXEMPLE)</strong> — pas une reconnaissance automatique. Vous devrez vérifier visuellement le résultat.</p>
        {sombre && <div className="bandeau-info" role="status">Photo trop sombre pour être comparée. Reprenez-la avec plus de lumière.</div>}
        <div className="rangee-actions" style={{ flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-secondaire" onClick={effacer}>Reprendre</button>
          <button type="button" className="btn btn-primaire" disabled={sombre} onClick={lancer}>Lancer la recherche</button>
        </div>
        <p className="etiquette">Votre photo de recherche n’est pas enregistrée — sauf si vous choisissez « Demander ce produit ».</p>
      </div>)}
      {phase === 'recherche' && (<div className="carte" role="status">
        <h2 style={{ marginTop: 0 }}>Recherche en cours…</h2>
        <p>Comparaison de votre photo avec les {magasin.produits.length} photos du catalogue (EXEMPLE). Pas de pourcentage, pas d’analyse automatique — la comparaison prend quelques secondes.</p>
        <p className="etiquette">Les photos de référence du catalogue sont des illustrations, pas de vraies photos : la bande « Faible ressemblance » sera fréquente tant que le catalogue n’a pas de vraies photos. C’est attendu dans la démo, pas un bug.</p>
      </div>)}
      {phase === 'resultats' && (<>
        <h2>Résultats — photo</h2>
        <p className="etiquette">Comparaison avec les photos du catalogue (EXEMPLE). Vérifiez visuellement : la ressemblance n’est qu’un indice, pas une certitude.</p>
        {resultats.length === 0 ? (<div className="carte">
          <h3 style={{ marginTop: 0 }}>Aucune ressemblance trouvée</h3>
          <p>Votre photo ne ressemble à aucune photo du catalogue (EXEMPLE). Le produit est peut-être absent, ou la photo est trop différente.</p>
          <div className="rangee-actions" style={{ flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-secondaire" onClick={effacer}>Reprendre une photo</button>
            {allerCatalogue && <button type="button" className="btn btn-secondaire" onClick={allerCatalogue}>Rechercher par le nom</button>}
          </div>
        </div>) : resultats.map(({ produit: p, bande }) => (
          <div key={p.id} className="carte">
            <div className="ligne" style={{ gap: 12 }}>
              <img src={p.image} alt="" style={{ width: 64, height: 64, objectFit: 'cover', borderRadius: 10 }} />
              <div><strong>{p.nom}</strong> <Pastille texte={LIBELLE_BANDE[bande as 'forte' | 'moyenne' | 'faible']} ton={bande === 'forte' ? 'ok' : bande === 'moyenne' ? 'ambre' : 'gris'} />
                <p className="etiquette">{fcfa(p.prixVente)} (EXEMPLE)</p></div>
            </div>
            <p>Boutique Exemple #104 — Kalaban Coura, près du marché (EXEMPLE)<br />
              <span className="etiquette">{p.stockB104 > 0 ? `En stock : ${p.stockB104}` : 'Rupture'} · {fcfa(p.prixVente)} (EXEMPLE)</span></p>
            <p>Boutique Exemple #109 — Sébénikoro (EXEMPLE)<br />
              <span className="etiquette">Rupture · {fcfa(p.prixVente)} (EXEMPLE)</span></p>
            <div className="rangee-actions" style={{ flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-secondaire" onClick={allerCatalogue}>Voir la boutique</button>
              {role === 'boutiquier' && <button type="button" className="btn btn-primaire" onClick={allerCatalogue}>Commander</button>}
            </div>
            {role === 'admin' && <p className="etiquette">L’admin voit « Voir la boutique » uniquement (pas de « Commander »).</p>}
          </div>
        ))}
        <p className="etiquette">Ce n’est pas le bon produit ? {allerCatalogue && <button type="button" className="btn btn-secondaire btn-petit" onClick={allerCatalogue}>Voir tout le catalogue</button>}</p>
        <div className="carte">
          <h3 style={{ marginTop: 0 }}>Vous ne trouvez pas le produit ? Demander ce produit</h3>
          {demandeEnvoyee ? <p className="message-ok" role="status">Demande envoyée à l’admin. Il vous répondra dans l’application.</p> : (<>
            {photo && <img src={photo} alt="Photo jointe automatiquement à la demande" style={{ maxWidth: 140, borderRadius: 10 }} />}
            <p className="etiquette">Photo jointe automatiquement à la demande (miniature bornée, visible par l’admin uniquement) — c’est la seule façon dont votre photo de recherche est conservée. Aucune personne ne doit apparaître.</p>
            <label className="champ"><span>Nom du produit (si vous le connaissez)</span>
              <input value={nomDemande} onChange={(e) => setNomDemande(e.target.value)} placeholder="Ex. Thé vert 200 g" /></label>
            <label className="champ"><span>Précision</span>
              <input value={precision} onChange={(e) => setPrecision(e.target.value)} placeholder="Ex. sac de 25 kg" /></label>
            <button type="button" className="btn btn-primaire" onClick={demander}>Envoyer la demande</button>
          </>)}
        </div>
        <button type="button" className="btn btn-secondaire" onClick={effacer}>Effacer ma photo de recherche</button>
      </>)}
    </div>
  );
}
