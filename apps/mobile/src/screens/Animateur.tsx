// ---------------------------------------------------------------------------
// Écrans métier ANIMATEUR — Koroboro Boutiki (phase 2)
// ---------------------------------------------------------------------------
// Parcours SÉPARÉ de l'admin (décision confirmée, DECISIONS.md D8 Q3) :
// l'animateur a son propre parcours de terrain, limité à son quartier.
// N01 Tableau de bord du quartier : boutiques, visites du jour, diagnostics
//   à terminer, boutiques sans commande depuis 2 semaines, alertes de
//   rupture par boutique, signal de réachat.
// N02 Planning des visites : liste par jour, ajout, report en un appui.
// N03 Compte rendu de visite : champs courts (vu / fait / convenu) +
//   contrôle des standards du pilote.
// N04 Diagnostic des manques (B02) : 5 manques (stock, prix, crédit,
//   local, autre) avec remarque courte chacun, actions convenues, compte
//   rendu. Enregistré localement puis synchronisé ; visible par l'admin
//   dans la fiche boutique (A09).
// N05 Aide à la commande : étapes guidées — c'est toujours le boutiquier
//   qui confirme sa commande, jamais l'animateur à sa place.
// L'animateur ne voit jamais les marges du réseau ni les autres quartiers
// (DECISIONS.md D7). Toutes les actions passent par la file hors ligne
// (src/lib/store.ts) avec statut et synchronisation.
// ---------------------------------------------------------------------------

import { useEffect, useState } from 'react';
import {
  CONTROLE_STANDARDS,
  MANQUES_DIAGNOSTIC,
  REGLES,
  jourISO,
  joursDeStock,
  pastilleStock,
} from '../data/seed';
import type { ManqueDiagnosticId, Visite } from '../data/seed';
import { fcfa } from '../lib/format';
import type { useMagasin } from '../lib/store';
import { formaterDate } from '../lib/store';
import { BarreSynchro, FileActions } from '../components/ui';
import { TitreEtape } from '../components/parcours';

type Magasin = ReturnType<typeof useMagasin>;

// 0.9.5 : le quartier de l'animateur sert aussi à l'identité du tiroir
// hamburger (App.tsx) — un seul endroit où le définir.
export const QUARTIER = 'Kalaban Coura';

const MOTIFS_VISITE = [
  'Diagnostic des manques',
  'Aide à la commande',
  'Contrôle des standards',
  'Visite de suivi',
] as const;

function Synchro({ magasin }: { magasin: Magasin }) {
  return (
    <BarreSynchro
      enLigne={magasin.enLigne}
      derniereSynchro={magasin.etat.derniereSynchro}
      enAttente={magasin.enAttente}
      onSynchroniser={magasin.synchroniserMaintenant}
    />
  );
}

function labelManque(id: ManqueDiagnosticId): string {
  return MANQUES_DIAGNOSTIC.find((m) => m.id === id)?.label ?? id;
}

/* --- Carte d'une visite (N02/N03/N04) ----------------------------------------
   Composant de niveau module (pas défini dans le rendu) : son état de
   formulaire survit aux frappes sans perdre le focus. */
function CarteVisite(props: {
  v: Visite;
  magasin: Magasin;
  ouverte: boolean;
  onOuvrir: () => void;
  onFermer: () => void;
  onMessage: (m: string) => void;
}) {
  const { v, magasin, ouverte, onOuvrir, onFermer, onMessage } = props;

  // Formulaire de visite en cours (N03 + N04).
  const [vu, setVu] = useState('');
  const [fait, setFait] = useState('');
  const [convenu, setConvenu] = useState('');
  const [standards, setStandards] = useState<string[]>([]);
  const [manques, setManques] = useState<ManqueDiagnosticId[]>([]);
  const [remarques, setRemarques] = useState<Record<string, string>>({});
  const [actionsConvenues, setActionsConvenues] = useState('');
  const [compteRendu, setCompteRendu] = useState('');

  // Formulaire remis à zéro à chaque ouverture.
  useEffect(() => {
    if (!ouverte) return;
    setVu('');
    setFait('');
    setConvenu('');
    setStandards([]);
    setManques([]);
    setRemarques({});
    setActionsConvenues('');
    setCompteRendu('');
  }, [ouverte]);

  const faite = v.statut === 'faite' || magasin.etat.visitesFaites.includes(v.id);
  const reportee = magasin.etat.visitesReportees.includes(v.id) && !faite;
  const diag = magasin.etat.diagnostics.find((d) => d.visiteId === v.id);

  function basculerStandard(label: string) {
    setStandards((anc) => (anc.includes(label) ? anc.filter((s) => s !== label) : [...anc, label]));
  }

  function basculerManque(id: ManqueDiagnosticId) {
    setManques((anc) => (anc.includes(id) ? anc.filter((m) => m !== id) : [...anc, id]));
  }

  function reporterVisite() {
    // Sans charge : le serveur n'a pas d'état « reportée » pour une
    // visite (seulement A_FAIRE / FAITE) — le report reste local.
    magasin.mettreAJour({ visitesReportees: [...magasin.etat.visitesReportees, v.id] });
    magasin.enregistrerAction('visite', `Visite reportée — ${v.boutiqueNom} (${v.motif})`);
    onMessage(`Visite chez ${v.boutiqueNom} reportée.`);
  }

  function enregistrerDiagnostic() {
    const manquesLabels = manques.map(labelManque);
    magasin.mettreAJour({
      diagnostics: [
        {
          id: 'D' + Date.now().toString(36),
          visiteId: v.id,
          boutiqueId: v.boutiqueId,
          boutiqueNom: v.boutiqueNom,
          quartier: v.quartier,
          manques: [...manques],
          remarques: manques
            .map((m) => ({ manque: m, texte: (remarques[m] ?? '').trim() }))
            .filter((r) => r.texte !== ''),
          actionsConvenues: actionsConvenues.trim(),
          compteRendu: compteRendu.trim(),
          creeLe: formaterDate(new Date()),
        },
        ...magasin.etat.diagnostics,
      ],
      visitesFaites: [...magasin.etat.visitesFaites, v.id],
    });
    magasin.enregistrerAction(
      'diagnostic',
      `Diagnostic enregistré — ${v.boutiqueNom} : ` +
        (manquesLabels.length > 0 ? manquesLabels.join(', ') : 'Aucun manque coché — visite de suivi') +
        (compteRendu.trim() ? ` — « ${compteRendu.trim()} »` : '') +
        ` · Standards contrôlés : ${standards.length > 0 ? standards.join(', ') : 'aucun'}` +
        (vu.trim() || fait.trim() || convenu.trim()
          ? ` · Vu : ${vu.trim()} · Fait : ${fait.trim()} · Convenu : ${convenu.trim()}`
          : ''),
      // Charge POST /api/sync (phase finale, docs/SYNC.md §3). Le serveur
      // stocke `produitsManquants` tel quel (JSON) : ici les 5 manques du
      // diagnostic N04 (stock / prix / crédit / local / autre) avec leur
      // remarque — ce ne sont pas des références du catalogue (voir
      // DECISIONS.md D12). Le compte rendu complet part dans `note`.
      {
        boutiqueId: v.boutiqueId,
        produitsManquants: manques.map((m) => ({
          produitId: m,
          motif: (remarques[m] ?? '').trim() || undefined,
        })),
        note: [
          vu.trim() ? `Vu : ${vu.trim()}` : '',
          fait.trim() ? `Fait : ${fait.trim()}` : '',
          convenu.trim() ? `Convenu : ${convenu.trim()}` : '',
          standards.length > 0 ? `Standards : ${standards.join(', ')}` : '',
          actionsConvenues.trim() ? `Actions convenues : ${actionsConvenues.trim()}` : '',
          compteRendu.trim() ? `Compte rendu : ${compteRendu.trim()}` : '',
        ]
          .filter(Boolean)
          .join(' · '),
      },
    );
    // La visite graine correspondante est marquée FAITE côté serveur
    // (charge 'visite', POST /api/sync) — seulement pour les visites
    // graine V1–V4, dont les ids sont alignés avec la graine serveur
    // (server/src/seed.ts). Une visite planifiée ici n'existe pas sur le
    // serveur : elle reste locale (pas d'endpoint de création).
    if (/^V[1-4]$/.test(v.id)) {
      magasin.enregistrerAction('visite', `Visite ${v.id} faite — ${v.boutiqueNom} (${v.motif})`, {
        visiteId: v.id,
      });
    }
    onFermer();
    onMessage(
      `Diagnostic enregistré pour ${v.boutiqueNom}. ` +
        (magasin.enLigne ? 'Visible par l’admin dans la fiche boutique.' : 'Il sera envoyé dès que internet revient.'),
    );
  }

  return (
    <div className="carte">
      <div className="ligne">
        <strong>{v.boutiqueNom}</strong>
        <span className={`pastille ${faite ? 'pastille-ok' : reportee ? 'pastille-gris' : 'pastille-ambre'}`}>
          {faite ? 'Faite' : reportee ? 'Reportée' : 'À faire'}
        </span>
      </div>
      <p className="etiquette">{v.quartier} · {v.jour ?? 'Jour non précisé'}</p>
      <p>Motif : {v.motif}</p>

      {diag && (
        <div className="bandeau-info">
          Diagnostic enregistré :{' '}
          {diag.manques.length > 0 ? diag.manques.map(labelManque).join(', ') : 'Aucun manque coché — visite de suivi'}
          {diag.compteRendu && ` — « ${diag.compteRendu} »`}
          {` (${diag.creeLe})`}
        </div>
      )}

      {!faite && !reportee && !ouverte && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <button type="button" className="btn btn-primaire" onClick={onOuvrir}>
            Commencer la visite
          </button>
          <button type="button" className="btn btn-secondaire" onClick={reporterVisite}>
            Reporter la visite
          </button>
        </div>
      )}

      {ouverte && (
        <div style={{ marginTop: 12 }}>
          {/* N03 — Compte rendu de visite : champs courts */}
          <h3>Compte rendu de visite (N03)</h3>
          <label htmlFor={`vu-${v.id}`}>Ce qui a été vu</label>
          <input id={`vu-${v.id}`} type="text" placeholder="Ex. Huile en rupture, prix affichés" value={vu} onChange={(e) => setVu(e.target.value)} />
          <label htmlFor={`fait-${v.id}`}>Ce qui a été fait</label>
          <input id={`fait-${v.id}`} type="text" placeholder="Ex. Aide à la commande" value={fait} onChange={(e) => setFait(e.target.value)} />
          <label htmlFor={`convenu-${v.id}`}>Ce qui a été convenu</label>
          <input id={`convenu-${v.id}`} type="text" placeholder="Ex. Commander 2 sacs de riz samedi" value={convenu} onChange={(e) => setConvenu(e.target.value)} />

          <h3>Contrôle des standards du pilote</h3>
          {CONTROLE_STANDARDS.map((s) => (
            <label key={s} style={{ display: 'flex', gap: 12, alignItems: 'center', minHeight: 48, fontWeight: 400 }}>
              <input
                type="checkbox"
                checked={standards.includes(s)}
                onChange={() => basculerStandard(s)}
                style={{ minHeight: 24, width: 24, margin: 0 }}
              />
              <span style={{ flex: 1, minWidth: 0 }}>{s}</span>
            </label>
          ))}

          {/* N04 — Diagnostic des manques : 5 manques */}
          <h3>Diagnostic des manques (N04)</h3>
          <p className="etiquette">Que manque-t-il dans cette boutique ? Cochez, puis ajoutez une remarque courte.</p>
          {MANQUES_DIAGNOSTIC.map((m) => (
            <div key={m.id} style={{ marginBottom: 8 }}>
              <label style={{ display: 'flex', gap: 12, alignItems: 'center', minHeight: 48, fontWeight: 400 }}>
                <input
                  type="checkbox"
                  checked={manques.includes(m.id)}
                  onChange={() => basculerManque(m.id)}
                  style={{ minHeight: 24, width: 24, margin: 0 }}
                />
                <span><strong>{m.label}</strong></span>
              </label>
              {manques.includes(m.id) && (
                <input
                  type="text"
                  placeholder={`Remarque — ${m.label} (ex. à commander, à réparer…)`}
                  value={remarques[m.id] ?? ''}
                  onChange={(e) => setRemarques((anc) => ({ ...anc, [m.id]: e.target.value }))}
                  aria-label={`Remarque pour ${m.label}`}
                />
              )}
            </div>
          ))}
          <label htmlFor={`actions-${v.id}`}>Actions convenues avec le boutiquier</label>
          <input
            id={`actions-${v.id}`}
            type="text"
            placeholder="Ex. Ajouter une étagère, commander le riz samedi"
            value={actionsConvenues}
            onChange={(e) => setActionsConvenues(e.target.value)}
          />
          <label htmlFor={`cr-${v.id}`}>Compte rendu</label>
          <textarea
            id={`cr-${v.id}`}
            rows={3}
            placeholder="Résumé de la visite (exemple)"
            value={compteRendu}
            onChange={(e) => setCompteRendu(e.target.value)}
          />
          <button type="button" className="btn btn-primaire" onClick={enregistrerDiagnostic}>
            Enregistrer le diagnostic
          </button>
          <div className="espacement-haut">
            <button type="button" className="btn btn-secondaire" onClick={onFermer}>
              Fermer sans enregistrer
            </button>
          </div>
          <p className="etiquette">
            Le diagnostic est enregistré sur le téléphone puis synchronisé. Il
            est visible par l’admin dans la fiche boutique (A09).
          </p>
        </div>
      )}
    </div>
  );
}

/* --- Visites : planning (N02), compte rendu (N03), diagnostic (N04) -------- */
export function VisitesAnimateur({ magasin }: { magasin: Magasin }) {
  const [message, setMessage] = useState('');
  const [nouvelleOuverte, setNouvelleOuverte] = useState(false);
  const [nouvelleBoutique, setNouvelleBoutique] = useState('');
  const [nouveauMotif, setNouveauMotif] = useState<string>(MOTIFS_VISITE[0]);
  // v0.9.4 (maquette 04) : vrai champ date, pré-rempli avec aujourd'hui —
  // plus de « Samedi 12 déc. 2026 » figé en texte libre.
  const [nouveauJour, setNouveauJour] = useState(jourISO());
  const [visiteOuverte, setVisiteOuverte] = useState<string | null>(null);

  const visites = magasin.visites;

  const estFaite = (v: Visite) => v.statut === 'faite' || magasin.etat.visitesFaites.includes(v.id);
  const estReportee = (v: Visite) => magasin.etat.visitesReportees.includes(v.id) && !estFaite(v);

  const aFaire = visites.filter((v) => !estFaite(v) && !estReportee(v));
  const faites = visites.filter((v) => estFaite(v));
  const reportees = visites.filter((v) => estReportee(v));

  const boutiquesQuartier = magasin.boutiques.filter((b) => b.quartier === QUARTIER);

  function ajouterVisite() {
    const boutique = magasin.boutiques.find((b) => b.id === nouvelleBoutique);
    if (!boutique) {
      setMessage('Choisissez une boutique pour planifier la visite.');
      return;
    }
    const visite: Visite = {
      id: 'V' + Date.now().toString(36),
      boutiqueId: boutique.id,
      boutiqueNom: boutique.nom,
      quartier: boutique.quartier,
      motif: nouveauMotif,
      statut: 'a_faire',
      jour: nouveauJour.trim() || jourISO(),
    };
    magasin.mettreAJour({ visitesAjoutees: [visite, ...magasin.etat.visitesAjoutees] });
    // Sans charge : la visite planifiée ici n'existe pas sur le serveur
    // (pas d'endpoint de création via /api/sync) — elle reste locale.
    magasin.enregistrerAction('visite', `Visite planifiée — ${boutique.nom} (${nouveauMotif}, ${visite.jour})`);
    setNouvelleOuverte(false);
    setMessage(`Visite planifiée chez ${boutique.nom} (${visite.jour}).`);
  }

  return (
    <div className="page">
      <Synchro magasin={magasin} />
      <h1>Mes visites</h1>
      <p className="etiquette">Quartier : {QUARTIER} (EXEMPLE) · {aFaire.length} visite(s) à faire.</p>

      {!nouvelleOuverte ? (
        <button type="button" className="btn btn-primaire" onClick={() => setNouvelleOuverte(true)}>
          Nouvelle visite
        </button>
      ) : (
        <div className="carte">
          <h3 style={{ marginTop: 0 }}>Planifier une visite (N02)</h3>
          <label htmlFor="nouvelle-boutique">Boutique</label>
          <select id="nouvelle-boutique" value={nouvelleBoutique} onChange={(e) => setNouvelleBoutique(e.target.value)}>
            <option value="">Choisir une boutique…</option>
            {boutiquesQuartier.map((b) => (
              <option key={b.id} value={b.id}>{b.nom}</option>
            ))}
          </select>
          <label htmlFor="nouveau-motif">Motif</label>
          <select id="nouveau-motif" value={nouveauMotif} onChange={(e) => setNouveauMotif(e.target.value)}>
            {MOTIFS_VISITE.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
          <label htmlFor="nouveau-jour">Jour de la visite</label>
          <input id="nouveau-jour" type="date" value={nouveauJour} onChange={(e) => setNouveauJour(e.target.value)} />
          <p className="etiquette">Choisissez le jour dans le calendrier.</p>
          <button type="button" className="btn btn-primaire" onClick={ajouterVisite}>
            Planifier la visite
          </button>
          <div className="espacement-haut">
            <button type="button" className="btn btn-secondaire" onClick={() => setNouvelleOuverte(false)}>
              Annuler
            </button>
          </div>
        </div>
      )}

      <h2>À faire</h2>
      {aFaire.length === 0 && <p className="etiquette">Aucune visite à faire.</p>}
      {aFaire.map((v) => (
        <CarteVisite
          key={v.id}
          v={v}
          magasin={magasin}
          ouverte={visiteOuverte === v.id}
          onOuvrir={() => setVisiteOuverte(v.id)}
          onFermer={() => setVisiteOuverte(null)}
          onMessage={setMessage}
        />
      ))}

      {reportees.length > 0 && (
        <>
          <h2>Reportées</h2>
          {reportees.map((v) => (
            <CarteVisite
              key={v.id}
              v={v}
              magasin={magasin}
              ouverte={false}
              onOuvrir={() => setVisiteOuverte(v.id)}
              onFermer={() => setVisiteOuverte(null)}
              onMessage={setMessage}
            />
          ))}
        </>
      )}

      <h2>Faites</h2>
      {faites.length === 0 && <p className="etiquette">Aucune visite faite pour l’instant.</p>}
      {faites.map((v) => (
        <CarteVisite
          key={v.id}
          v={v}
          magasin={magasin}
          ouverte={false}
          onOuvrir={() => setVisiteOuverte(v.id)}
          onFermer={() => setVisiteOuverte(null)}
          onMessage={setMessage}
        />
      ))}

      {message && <div className="bandeau-info">{message}</div>}
    </div>
  );
}

/* --- Tableau de bord du quartier (N01) + aide à la commande (N05) ----------- */
export function QuartierAnimateur({ magasin }: { magasin: Magasin }) {
  const [boutiqueAide, setBoutiqueAide] = useState('');

  const boutiques = magasin.boutiques.filter((b) => b.quartier === QUARTIER);
  const visites = magasin.visites.filter((v) => v.quartier === QUARTIER);
  const aFaire = visites.filter(
    (v) => v.statut !== 'faite' && !magasin.etat.visitesFaites.includes(v.id) && !magasin.etat.visitesReportees.includes(v.id),
  );
  const diagnosticsATerminer = aFaire.filter(
    (v) => !magasin.etat.diagnostics.some((d) => d.visiteId === v.id),
  );

  // Boutiques sans commande récente (EXEMPLE) : aucune commande dans l'app.
  const sansCommande = boutiques.filter(
    (b) => !magasin.etat.commandes.some((c) => c.boutiqueId === b.id),
  );

  // Alertes de rupture par boutique — seuils en jours de stock (prototype) :
  // ambre ≤ 3 jours, rouge ≤ 1 jour (REGLES, EXEMPLE — à confirmer).
  // Seule la boutique B104 a des données de stock dans cette maquette.
  const alertesB104 = magasin.produits
    .filter((p) => pastilleStock(p).niveau !== 'ok')
    .map((p) => ({ produit: p.nom, label: pastilleStock(p).label, niveau: pastilleStock(p).niveau, jours: Math.floor(joursDeStock(p)) }));

  // Signal de réachat : une boutique avec une alerte rouge ou ambre doit être
  // revisitée en priorité et se voir proposer une commande.
  const signalReachat = alertesB104.length > 0 || sansCommande.length > 0;

  return (
    <div className="page">
      <Synchro magasin={magasin} />
      <h1>Mon quartier</h1>
      <p className="etiquette">{QUARTIER} · Données EXEMPLE. Vous ne voyez jamais les marges du réseau ni les autres quartiers.</p>

      <div className="carte carte-verte">
        <div className="ligne"><span>Boutiques du quartier</span><strong>{boutiques.length} ({boutiques.filter((b) => b.statut === 'active').length} actives)</strong></div>
        <div className="ligne"><span>Visites à faire</span><strong>{aFaire.length}</strong></div>
        <div className="ligne"><span>Diagnostics à terminer</span><strong>{diagnosticsATerminer.length}</strong></div>
        <div className="ligne"><span>Boutiques sans commande récente</span><strong>{sansCommande.length}</strong></div>
      </div>

      <h2>Boutiques de mon quartier</h2>
      {sansCommande.length === 0 && (
        <p className="etiquette">Aucune boutique sans visite cette semaine.</p>
      )}
      {boutiques.map((b) => (
        <div className="carte" key={b.id}>
          <div className="ligne">
            <strong>{b.nom}</strong>
            <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {sansCommande.some((s) => s.id === b.id) && (
                <span className="pastille pastille-ambre">À visiter en priorité</span>
              )}
              <span className={`pastille ${b.statut === 'active' ? 'pastille-ok' : 'pastille-ambre'}`}>
                {b.statut === 'active' ? 'Active' : 'En attente'}
              </span>
            </span>
          </div>
          <p className="etiquette">
            {b.gerant} · {b.capacite} · Commandes : {magasin.etat.commandes.filter((c) => c.boutiqueId === b.id).length}
          </p>
          {sansCommande.some((s) => s.id === b.id) && (
            <p className="etiquette">Aucune commande depuis plus de 2 semaines (EXEMPLE) — à visiter en priorité.</p>
          )}
        </div>
      ))}

      <h2>Alertes rupture — Boutique Exemple #104</h2>
      <p className="etiquette">
        Seuils EXEMPLE — à confirmer : alerte ambre à {REGLES.seuilAmbreJours} jours de stock restants, rouge à {REGLES.seuilRougeJours} jour.
      </p>
      <div className="carte">
        <h3 style={{ marginTop: 0 }}>Boutique Exemple #104</h3>
        {alertesB104.length === 0 ? (
          <p>Aucune alerte de rupture pour cette boutique.</p>
        ) : (
          alertesB104.map((al) => (
            <div className="ligne" key={al.produit}>
              <span>{al.produit} — {al.label}</span>
              <span className={`pastille ${al.niveau === 'rouge' ? 'pastille-rouge' : 'pastille-ambre'}`}>
                {al.niveau === 'rouge' ? 'Rupture bientôt' : 'Bientôt en rupture'}
              </span>
            </div>
          ))
        )}
        <p className="etiquette">Stock de la boutique #104 uniquement dans cette maquette (EXEMPLE). Les autres boutiques n’ont pas déclaré leur stock — aucune alerte inventée.</p>
      </div>
      {signalReachat && (
        <div className="carte carte-ambre">
          <h3 style={{ marginTop: 0 }}>Signal de réachat</h3>
          {/* v0.9.4 (maquette 04) : deux puces distinctes, une par cause. */}
          {(() => {
            const riz = magasin.produits.find((p) => p.id === 'P01');
            const huile = magasin.produits.find((p) => p.id === 'P02');
            return (
              <>
                {riz && riz.ventes14j > 0 && (
                  <p>
                    <span className="chip">Riz Gambiaka vendu {riz.ventes14j} fois en 14 jours</span>
                  </p>
                )}
                {huile && (
                  <p>
                    <span className="chip">
                      Huile Dinor : {huile.stockB104} bidon(s), couverture ~{Math.max(0, Math.floor(joursDeStock(huile)))} jour(s)
                    </span>
                  </p>
                )}
                {sansCommande.length > 0 && (
                  <p className="etiquette">
                    {sansCommande.map((b) => b.nom).join(', ')} n’a pas commandé depuis plus de 2 semaines : visitez
                    pour comprendre et proposer une commande.
                  </p>
                )}
              </>
            );
          })()}
        </div>
      )}

      <div id="ancre-diagnostics">
        <h2>Diagnostics enregistrés</h2>
        {magasin.etat.diagnostics.length === 0 ? (
          <p className="etiquette">Aucun diagnostic enregistré pour l’instant. Les diagnostics faits dans « Visites » apparaissent ici et sont visibles par l’admin (fiche boutique A09).</p>
        ) : (
        magasin.etat.diagnostics.map((d) => (
          <div className="carte" key={d.id}>
            <div className="ligne"><strong>{d.boutiqueNom}</strong><span className="pastille pastille-ok">Diagnostic fait</span></div>
            <p>
              Manques : {d.manques.length > 0 ? d.manques.map(labelManque).join(', ') : 'Aucun manque coché — visite de suivi'}
            </p>
            {d.remarques.map((r) => (
              <p key={r.manque} className="etiquette">{labelManque(r.manque)} : {r.texte}</p>
            ))}
            {d.actionsConvenues && <p>Actions convenues : {d.actionsConvenues}</p>}
            {d.compteRendu && <p>Compte rendu : « {d.compteRendu} »</p>}
            <p className="etiquette">{d.creeLe} · Visible par l’admin (A09)</p>
          </div>
        ))
      )}
      </div>

      <div id="ancre-aide-commande">
        <h2>Aide à la commande (N05)</h2>
        <div className="carte">
          <p className="etiquette">Accompagnez le boutiquier sur sa commande, sans jamais commander à sa place sans sa validation.</p>
          <p>
            <strong>Minimum de commande : {fcfa(REGLES.commandeMinimaleFcfa)} par commande (EXEMPLE).</strong>
          </p>
          <label htmlFor="boutique-aide">Boutique à aider</label>
          <select id="boutique-aide" value={boutiqueAide} onChange={(e) => setBoutiqueAide(e.target.value)}>
            <option value="">Choisir une boutique…</option>
            {boutiques.map((b) => (
              <option key={b.id} value={b.id}>{b.nom}</option>
            ))}
          </select>
          {boutiqueAide && (
            <div>
              {/* v0.9.4 (maquette 04) : les 3 étapes N05 en frise visuelle. */}
              <TitreEtape numero={1} titre="Choisir les produits" sous="Dans le catalogue du quartier, avec le boutiquier." />
              <TitreEtape numero={2} titre="Vérifier le total ensemble" sous={`Minimum ${fcfa(REGLES.commandeMinimaleFcfa)} par commande (EXEMPLE).`} />
              <TitreEtape numero={3} titre="Le boutiquier confirme lui-même" sous="Sur son téléphone ou avec son accord explicite." />
              <div className="bandeau-exemple">
                C’est toujours le boutiquier qui confirme sa commande. L’animateur guide, il ne décide pas à sa place.
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* --- File hors ligne de l'animateur ------------------------------------------ */
export function FileAnimateur({ magasin, onRevoirGuide }: { magasin: Magasin; onRevoirGuide?: () => void }) {
  return (
    <div className="page">
      <Synchro magasin={magasin} />
      <h1>Ma file hors ligne</h1>
      <p className="etiquette">
        Visites, comptes rendus et diagnostics faits sur le terrain. Chaque
        action part dans l’ordre dès que internet revient.
      </p>
      <FileActions
        file={magasin.etat.file}
        enLigne={magasin.enLigne}
        derniereSynchro={magasin.etat.derniereSynchro}
        onSynchroniser={magasin.synchroniserMaintenant}
      />
      {onRevoirGuide && (
        <div className="espacement-haut">
          <button type="button" className="btn btn-secondaire" onClick={onRevoirGuide}>
            Revoir le guide de l’animateur
          </button>
        </div>
      )}
    </div>
  );
}
