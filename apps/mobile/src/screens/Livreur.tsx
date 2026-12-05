// ---------------------------------------------------------------------------
// Écrans métier LIVREUR — Koroboro Boutiki (phase 2)
// ---------------------------------------------------------------------------
// L01/L06 Ma tournée : arrêts dans l'ordre, quantités recommandées par
//   boutique, confirmation par produit, réception par le boutiquier
//   (code de réception ou nom de la personne qui a reçu).
// L02 Encaissement : montant réellement encaissé saisi. Règle d'or reprise
//   du prototype corrigé (action driver-deliver) : une commande payée par
//   Orange Money / Moov Money / Wave est DÉJÀ payée — le livreur n'encaisse
//   rien et rien ne finit en espèces dans la caisse. Seules les espèces à
//   la livraison sont à encaisser. Un écart (montant réel ≠ attendu) est
//   enregistré avec un motif simple et signalé à l'admin (A11).
// L03 Signalement de problème : motif + texte, visible par l'admin (A07/A13).
//   Photo : impossible dans cette maquette — la prise de photo avec
//   l'appareil sera ajoutée en phase suivante (noté dans le formulaire).
// L04 Historique des tournées + caisse du jour.
// Le livreur ne voit NI les prix d'achat NI les marges NI les cahiers de
// crédit (DECISIONS.md D7). Toutes les actions passent par la file hors
// ligne (src/lib/store.ts) avec statut et synchronisation.
// ---------------------------------------------------------------------------

import { useState } from 'react';
import {
  MOTIFS_ECART,
  MOTIFS_SIGNALEMENT,
  TOURNEE,
  TOURNEES_PASSEES,
} from '../data/seed';
import type { MotifEcart, MotifSignalement, MoyenPaiement } from '../data/seed';
import { MOYENS_PAIEMENT } from '../data/seed';
import { fcfa } from '../lib/format';
import type { useMagasin } from '../lib/store';
import { formaterDate, moyenVersServeur } from '../lib/store';
import { useAdmin } from '../lib/adminStore';
import { ALLOCATION_STATUT_LABEL } from '../data/admin';
import type { Allocation } from '../data/admin';
import { BarreSynchro, FileActions } from '../components/ui';

type Magasin = ReturnType<typeof useMagasin>;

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

function labelMoyen(moyen: MoyenPaiement): string {
  return MOYENS_PAIEMENT.find((m) => m.id === moyen)?.label ?? moyen;
}

const estEspeces = (moyen: MoyenPaiement) => moyen === 'especes';

/* --- Tournée du jour (L01 + L06 — quantités à livrer) ----------------------- */
export function TourneeLivreur({ magasin, onDeconnecter }: { magasin: Magasin; onDeconnecter?: () => void }) {
  const admin = useAdmin();
  // Allocations prévues par l'admin (v0.3.0) : allocations locales + celles
  // tirées du serveur, fusionnées par id — le serveur gagne en cas de
  // conflit sur le statut. « J'ai pris en charge » est local uniquement
  // (pas d'action de synchro) : le statut partira au serveur avec la
  // prochaine allocation envoyée par l'admin.
  const allocations: Allocation[] = (() => {
    const parId = new Map<string, Allocation>();
    admin.etat.allocations.forEach((a) => parId.set(a.id, a));
    (magasin.etat.donneesServeur?.allocations ?? []).forEach((s) => {
      const existante = parId.get(s.id);
      if (existante) {
        parId.set(s.id, {
          ...existante,
          statut:
            s.statut === 'en_tournee' || s.statut === 'livree' || s.statut === 'annulee'
              ? (s.statut as Allocation['statut'])
              : 'prevue',
        });
      } else {
        parId.set(s.id, {
          id: s.id,
          boutiqueId: s.boutiqueId,
          boutiqueNom: s.boutiqueNom,
          quartier: s.quartier,
          lignes: s.lignes,
          jour: s.jour,
          livreur: s.livreur,
          grossiste: s.grossiste,
          statut:
            s.statut === 'en_tournee' || s.statut === 'livree' || s.statut === 'annulee'
              ? (s.statut as Allocation['statut'])
              : 'prevue',
          creeLe: 'Tirée du serveur',
          creePar: 'Admin (serveur)',
        });
      }
    });
    return [...parId.values()];
  })();
  const [telechargee, setTelechargee] = useState(false);
  const [cochees, setCochees] = useState<Record<string, boolean[]>>({});
  const [recu, setRecu] = useState<Record<string, boolean>>({});
  const [montantSaisi, setMontantSaisi] = useState<Record<string, string>>({});
  const [motifEcart, setMotifEcart] = useState<Record<string, MotifEcart>>({});
  const [codeReception, setCodeReception] = useState<Record<string, string>>({});
  const [recuPar, setRecuPar] = useState<Record<string, string>>({});
  const [signalementOuvert, setSignalementOuvert] = useState<string | null>(null);
  const [motifSignalement, setMotifSignalement] = useState<MotifSignalement>('Boutique fermée');
  const [noteSignalement, setNoteSignalement] = useState('');
  const [message, setMessage] = useState('');

  const livraisons = magasin.etat.livraisons;
  const signalements = magasin.etat.signalements;

  const livraisonPour = (commandeId: string) => livraisons.find((l) => l.commandeId === commandeId);
  const signalementPour = (commandeId: string) => signalements.find((s) => s.commandeId === commandeId);

  const nbLivres = TOURNEE.arrets.filter((a) => livraisonPour(a.commandeId)).length;
  const nbProblemes = TOURNEE.arrets.filter((a) => !livraisonPour(a.commandeId) && signalementPour(a.commandeId)).length;
  const toutResolu = nbLivres + nbProblemes === TOURNEE.arrets.length;

  // Espèces seulement : les commandes payées par mobile money ne sont JAMAIS
  // comptées dans les montants à encaisser (règle d'or du prototype).
  const arretsEspeces = TOURNEE.arrets.filter((a) => {
    const c = magasin.etat.commandes.find((x) => x.id === a.commandeId);
    return c && estEspeces(c.paiement) && !livraisonPour(a.commandeId) && !signalementPour(a.commandeId);
  });
  const totalEspecesAEncaisser = arretsEspeces.reduce((s, a) => s + a.montant, 0);
  const totalEspecesEncaissees = livraisons
    .filter((l) => l.moyen === 'especes' && l.montantEncaisse !== null)
    .reduce((s, l) => s + (l.montantEncaisse ?? 0), 0);
  const totalMobileMoney = TOURNEE.arrets
    .filter((a) => {
      const c = magasin.etat.commandes.find((x) => x.id === a.commandeId);
      return c && !estEspeces(c.paiement);
    })
    .reduce((s, a) => s + a.montant, 0);

  function basculerProduit(commandeId: string, index: number, nbLignes: number) {
    setCochees((anc) => {
      const actuel = anc[commandeId] ?? Array(nbLignes).fill(false);
      const copie = [...actuel];
      copie[index] = !copie[index];
      return { ...anc, [commandeId]: copie };
    });
  }

  function confirmerLivraison(a: { commandeId: string; boutiqueNom: string; montant: number }) {
    const commande = magasin.etat.commandes.find((c) => c.id === a.commandeId);
    if (!commande) return;
    const moyen = commande.paiement;
    const montantAttendu = a.montant;

    let montantEncaisse: number | null = null;
    let ecart = 0;
    let motif: MotifEcart | null = null;
    if (estEspeces(moyen)) {
      const saisi = parseInt(montantSaisi[a.commandeId] ?? '', 10);
      montantEncaisse = Number.isNaN(saisi) || saisi < 0 ? montantAttendu : saisi;
      ecart = montantAttendu - montantEncaisse;
      if (ecart !== 0) {
        motif = motifEcart[a.commandeId];
        if (!motif) {
          setMessage('Le montant encaissé est différent du montant attendu : choisissez le motif de l’écart.');
          return;
        }
      }
    }

    const code = (codeReception[a.commandeId] ?? '').trim();
    const personne = (recuPar[a.commandeId] ?? '').trim();
    magasin.mettreAJour({
      livraisons: [
        {
          id: 'L' + Date.now().toString(36),
          commandeId: a.commandeId,
          boutiqueNom: a.boutiqueNom,
          montantAttendu,
          montantEncaisse,
          moyen,
          ecart,
          motifEcart: motif,
          codeReception: code,
          recuPar: personne,
          creeLe: formaterDate(new Date()),
        },
        ...magasin.etat.livraisons,
      ],
      commandes: magasin.etat.commandes.map((c) =>
        c.id === a.commandeId ? { ...c, statut: 'livree' as const } : c,
      ),
    });
    magasin.enregistrerAction(
      'livraison',
      estEspeces(moyen)
        ? `Livraison ${a.commandeId} confirmée — ${a.boutiqueNom} — ${fcfa(montantEncaisse ?? 0)} encaissés en espèces` +
            (ecart !== 0 ? ` — écart de ${fcfa(ecart)} (${motif})` : '') +
            (code ? ` — code de réception ${code}` : personne ? ` — reçu par ${personne}` : '')
        : `Livraison ${a.commandeId} confirmée — ${a.boutiqueNom} — déjà payée par ${labelMoyen(moyen)}, rien à encaisser` +
            (code ? ` — code de réception ${code}` : personne ? ` — reçu par ${personne}` : ''),
      // Charge POST /api/sync (phase finale, docs/SYNC.md §3) : le serveur
      // marque la commande LIVREE, conserve le montant réellement encaissé
      // et le motif d'écart (écart sans motif -> 422 côté serveur) ; pour
      // le mobile money, le montant encaissé est 0 (déjà payée).
      {
        commandeId: a.commandeId,
        moyen: moyenVersServeur(moyen),
        ...(estEspeces(moyen)
          ? { montantEncaisse: montantEncaisse ?? montantAttendu, ...(motif ? { motifEcart: motif } : {}) }
          : {}),
      },
    );
    setMessage(
      estEspeces(moyen)
        ? `Livraison ${a.commandeId} confirmée — ${fcfa(montantEncaisse ?? 0)} encaissés en espèces` +
            (ecart !== 0 ? ` (écart de ${fcfa(ecart)} signalé à l’admin).` : '.')
        : `Livraison ${a.commandeId} confirmée — déjà payée par ${labelMoyen(moyen)}, rien à encaisser.`,
    );
  }

  function envoyerSignalement(a: { commandeId: string; boutiqueNom: string }) {
    const note = noteSignalement.trim();
    magasin.mettreAJour({
      signalements: [
        {
          id: 'S' + Date.now().toString(36),
          commandeId: a.commandeId,
          boutiqueNom: a.boutiqueNom,
          motif: motifSignalement,
          note,
          creeLe: formaterDate(new Date()),
        },
        ...magasin.etat.signalements,
      ],
    });
    magasin.enregistrerAction(
      'signalement',
      `Problème signalé sur ${a.commandeId} — ${a.boutiqueNom} : ${motifSignalement}${note ? ' — ' + note : ''}`,
      // Charge POST /api/sync (phase finale) : type + message requis côté
      // serveur ; le message est la précision du livreur, sinon le motif.
      { commandeId: a.commandeId, type: motifSignalement, message: note || motifSignalement },
    );
    setSignalementOuvert(null);
    setNoteSignalement('');
    setMessage(
      `Signalement envoyé à l’admin : ${motifSignalement} (${a.commandeId}). ` +
        (magasin.enLigne ? '' : 'Il sera envoyé dès que internet revient.'),
    );
  }

  function terminerTournee() {
    magasin.mettreAJour({ tourneeTermineeLe: formaterDate(new Date()) });
    magasin.enregistrerAction(
      'tournee',
      `Tournée ${TOURNEE.id} terminée — ${nbLivres} arrêt(s) livré(s), ${nbProblemes} problème(s), ${fcfa(totalEspecesEncaissees)} en espèces`,
    );
    setMessage('Tournée terminée. Les confirmations et encaissements se synchronisent au retour du réseau.');
  }

  return (
    <div className="page">
      <Synchro magasin={magasin} />
      <h1>Ma tournée du jour</h1>
      <p className="etiquette">{TOURNEE.jour} · {TOURNEE.quartier} · Données EXEMPLE.</p>
      <p className="etiquette">
        Tournée téléchargée au départ — elle reste visible hors ligne. Vous ne
        voyez ni les prix d’achat, ni les marges, ni les cahiers de crédit.
      </p>

      <div className="carte">
        <h3 style={{ marginTop: 0 }}>Allocations prévues par l’admin</h3>
        {allocations.length === 0 ? (
          <p className="etiquette">Aucune allocation prévue pour l’instant.</p>
        ) : (
          allocations.map((a) => (
            <div key={a.id} style={{ marginBottom: 12, borderBottom: '1px solid #d9d9d9', paddingBottom: 12 }}>
              <div className="ligne">
                <strong>{a.boutiqueNom}</strong>
                <span className="pastille pastille-ok">{ALLOCATION_STATUT_LABEL[a.statut]}</span>
              </div>
              <p>{a.lignes.map((l) => `${l.quantite} × ${l.nom}`).join(', ')}</p>
              <p className="etiquette">{a.jour} · Livreur : {a.livreur} · {a.quartier}</p>
              {a.statut === 'prevue' && (
                <button
                  type="button"
                  className="btn btn-secondaire"
                  onClick={() => {
                    admin.changerStatutAllocation(a.id, 'en_tournee');
                    setMessage(`Allocation ${a.id} prise en charge — statut « En tournée » (local, pas d’envoi de synchro).`);
                  }}
                >
                  J’ai pris en charge
                </button>
              )}
            </div>
          ))
        )}
      </div>

      {!magasin.etat.tourneeDemarree ? (
        <div className="carte">
          <p>
            <strong>{TOURNEE.arrets.length} arrêts</strong> · {TOURNEE.grossiste} · Livreur : {TOURNEE.livreur}
          </p>
          {!telechargee ? (
            <button type="button" className="btn btn-primaire" onClick={() => setTelechargee(true)}>
              Télécharger la tournée
            </button>
          ) : (
            <>
              <div className="bandeau-info">Tournée téléchargée — elle reste visible même sans internet.</div>
              <button
                type="button"
                className="btn btn-primaire"
                onClick={() => {
                  magasin.mettreAJour({ tourneeDemarree: true });
                  magasin.enregistrerAction('tournee', `Tournée ${TOURNEE.id} démarrée — ${TOURNEE.arrets.length} arrêts (${TOURNEE.quartier})`);
                }}
              >
                Démarrer la tournée
              </button>
            </>
          )}
        </div>
      ) : (
        <div className="carte carte-verte">
          <div className="ligne"><span>Progression</span><strong>{nbLivres} arrêt(s) sur {TOURNEE.arrets.length} livré(s){nbProblemes > 0 ? ` · ${nbProblemes} problème(s)` : ''}</strong></div>
          <div className="ligne"><span>Espèces à encaisser</span><strong>{fcfa(totalEspecesAEncaisser)}</strong></div>
          <div className="ligne"><span>Espèces déjà encaissées</span><strong>{fcfa(totalEspecesEncaissees)}</strong></div>
          <div className="ligne"><span>Déjà payé par mobile money (rien à encaisser)</span><strong>{fcfa(totalMobileMoney)}</strong></div>
        </div>
      )}

      {magasin.etat.tourneeDemarree &&
        TOURNEE.arrets.map((a, i) => {
          const commande = magasin.etat.commandes.find((c) => c.id === a.commandeId);
          const livraison = livraisonPour(a.commandeId);
          const signalement = signalementPour(a.commandeId);
          const lignes = commande?.lignes ?? [];
          const coches = cochees[a.commandeId] ?? Array(lignes.length).fill(false);
          const toutCoche = lignes.length > 0 && coches.every(Boolean);
          const etapeRecu = recu[a.commandeId] === true;
          const montantAttendu = a.montant;
          const saisi = montantSaisi[a.commandeId];
          const montantEffectif = saisi === undefined || saisi === '' ? montantAttendu : parseInt(saisi, 10);
          const ecartCourant = Number.isNaN(montantEffectif) ? 0 : montantAttendu - montantEffectif;

          return (
            <div className="carte" key={a.commandeId}>
              <div className="ligne">
                <strong>Arrêt {i + 1} — {a.boutiqueNom}</strong>
                <span
                  className={`pastille ${livraison ? 'pastille-ok' : signalement ? 'pastille-rouge' : 'pastille-ambre'}`}
                >
                  {livraison ? 'Livré' : signalement ? 'Problème' : 'À livrer'}
                </span>
              </div>
              <p className="etiquette">{a.quartier} · Commande {a.commandeId}</p>

              {/* L06 — quantités recommandées par boutique, confirmation par produit */}
              <h3 style={{ marginTop: 8 }}>Quantités à livrer</h3>
              {lignes.length === 0 && <p className="etiquette">Aucun produit sur cette commande.</p>}
              {lignes.map((l, idx) => (
                <label key={idx} style={{ display: 'flex', gap: 12, alignItems: 'center', minHeight: 48, fontWeight: 400 }}>
                  <input
                    type="checkbox"
                    checked={coches[idx] === true}
                    disabled={Boolean(livraison || signalement)}
                    onChange={() => basculerProduit(a.commandeId, idx, lignes.length)}
                    style={{ minHeight: 24, width: 24, margin: 0 }}
                  />
                  <span style={{ textDecoration: coches[idx] ? 'line-through' : 'none' }}>
                    {l.quantite} × {l.nom}
                  </span>
                </label>
              ))}

              {commande && (
                estEspeces(commande.paiement) ? (
                  <div className="carte carte-ambre" style={{ marginTop: 12 }}>
                    <div className="ligne"><span>À encaisser (espèces)</span><span className="total">{fcfa(montantAttendu)}</span></div>
                  </div>
                ) : (
                  <div className="bandeau-info" style={{ marginTop: 12 }}>
                    Payé par {labelMoyen(commande.paiement)} (EXEMPLE) — <strong>rien à encaisser</strong>. Total de la commande : {fcfa(montantAttendu)}.
                  </div>
                )
              )}

              {livraison ? (
                <div className="bandeau-info">
                  {livraison.moyen === 'especes'
                    ? `${fcfa(livraison.montantEncaisse ?? 0)} encaissés en espèces`
                    : `Déjà payée par ${labelMoyen(livraison.moyen)} — rien encaissé`}
                  {livraison.ecart !== 0 && ` · Écart : ${fcfa(livraison.ecart)} (${livraison.motifEcart}) — signalé à l’admin`}
                  {livraison.codeReception && ` · Code de réception : ${livraison.codeReception}`}
                  {livraison.recuPar && ` · Reçu par ${livraison.recuPar}`}
                  {` · ${livraison.creeLe}`}
                </div>
              ) : signalement ? (
                <div className="bandeau-info">
                  Problème signalé : <strong>{signalement.motif}</strong>
                  {signalement.note && ` — ${signalement.note}`} · {signalement.creeLe}. L’admin a été prévenu.
                </div>
              ) : (
                <>
                  {!etapeRecu ? (
                    <button
                      type="button"
                      className="btn btn-primaire"
                      disabled={!toutCoche}
                      onClick={() => setRecu((anc) => ({ ...anc, [a.commandeId]: true }))}
                    >
                      Le boutiquier a reçu
                    </button>
                  ) : (
                    <>
                      {commande && estEspeces(commande.paiement) && (
                        <>
                          <label htmlFor={`montant-${a.commandeId}`}>Montant réellement encaissé (FCFA) — espèces</label>
                          <input
                            id={`montant-${a.commandeId}`}
                            type="number"
                            min={0}
                            inputMode="numeric"
                            value={saisi ?? String(montantAttendu)}
                            onChange={(e) => setMontantSaisi((anc) => ({ ...anc, [a.commandeId]: e.target.value }))}
                          />
                          {ecartCourant !== 0 && (
                            <>
                              <p className="etiquette">
                                Écart de {fcfa(ecartCourant)} avec le montant attendu ({fcfa(montantAttendu)}). L’écart est signalé à l’admin — la tournée continue.
                              </p>
                              <label htmlFor={`motif-${a.commandeId}`}>Motif de l’écart</label>
                              <select
                                id={`motif-${a.commandeId}`}
                                value={motifEcart[a.commandeId] ?? ''}
                                onChange={(e) => setMotifEcart((anc) => ({ ...anc, [a.commandeId]: e.target.value as MotifEcart }))}
                              >
                                <option value="">Choisir le motif…</option>
                                {MOTIFS_ECART.map((m) => (
                                  <option key={m} value={m}>{m}</option>
                                ))}
                              </select>
                            </>
                          )}
                        </>
                      )}
                      <label htmlFor={`code-${a.commandeId}`}>Code de réception donné par le boutiquier (4 chiffres, si donné)</label>
                      <input
                        id={`code-${a.commandeId}`}
                        type="text"
                        inputMode="numeric"
                        maxLength={4}
                        placeholder="Ex. 1234"
                        value={codeReception[a.commandeId] ?? ''}
                        onChange={(e) => setCodeReception((anc) => ({ ...anc, [a.commandeId]: e.target.value.replace(/[^0-9]/g, '') }))}
                      />
                      <label htmlFor={`recu-par-${a.commandeId}`}>Nom de la personne qui a reçu</label>
                      <input
                        id={`recu-par-${a.commandeId}`}
                        type="text"
                        placeholder="Ex. Gérant de la boutique"
                        value={recuPar[a.commandeId] ?? ''}
                        onChange={(e) => setRecuPar((anc) => ({ ...anc, [a.commandeId]: e.target.value }))}
                      />
                      <button type="button" className="btn btn-primaire" onClick={() => confirmerLivraison(a)}>
                        {commande && estEspeces(commande.paiement) ? 'Encaissement confirmé' : 'Confirmer la livraison'}
                      </button>
                    </>
                  )}
                  <div className="espacement-haut">
                    <button
                      type="button"
                      className="btn btn-secondaire"
                      onClick={() => setSignalementOuvert(signalementOuvert === a.commandeId ? null : a.commandeId)}
                    >
                      Signaler un problème
                    </button>
                  </div>
                  {signalementOuvert === a.commandeId && (
                    <div className="carte" style={{ marginTop: 12, background: 'var(--fond-doux)' }}>
                      <h3 style={{ marginTop: 0 }}>Signaler un problème (L03)</h3>
                      <p className="etiquette">L’admin voit le signalement. La photo est impossible dans cette maquette : décrivez le problème en texte, la prise de photo avec l’appareil sera ajoutée en phase suivante.</p>
                      <label htmlFor={`motif-sig-${a.commandeId}`}>Motif</label>
                      <select
                        id={`motif-sig-${a.commandeId}`}
                        value={motifSignalement}
                        onChange={(e) => setMotifSignalement(e.target.value as MotifSignalement)}
                      >
                        {MOTIFS_SIGNALEMENT.map((m) => (
                          <option key={m} value={m}>{m}</option>
                        ))}
                      </select>
                      <label htmlFor={`note-sig-${a.commandeId}`}>Précision (texte)</label>
                      <textarea
                        id={`note-sig-${a.commandeId}`}
                        rows={3}
                        placeholder="Ex. Boutique fermée, le gérant revient à 15h"
                        value={noteSignalement}
                        onChange={(e) => setNoteSignalement(e.target.value)}
                      />
                      <button type="button" className="btn btn-primaire" onClick={() => envoyerSignalement(a)}>
                        Envoyer le signalement
                      </button>
                    </div>
                  )}
                  {!toutCoche && !etapeRecu && (
                    <p className="etiquette">Cochez chaque produit livré, puis touchez « Le boutiquier a reçu ».</p>
                  )}
                </>
              )}
            </div>
          );
        })}

      {magasin.etat.tourneeDemarree && toutResolu && !magasin.etat.tourneeTermineeLe && (
        <button type="button" className="btn btn-ambre" onClick={terminerTournee}>
          Terminer la tournée
        </button>
      )}
      {magasin.etat.tourneeTermineeLe && (
        <div className="bandeau-info">Tournée terminée le {magasin.etat.tourneeTermineeLe} — {nbLivres} arrêt(s) livré(s), {nbProblemes} problème(s).</div>
      )}
      {message && <div className="bandeau-info">{message}</div>}
      {onDeconnecter && (
        <button
          type="button"
          onClick={onDeconnecter}
          aria-label="Se déconnecter"
          style={{
            width: '100%',
            minHeight: 56,
            marginTop: 16,
            background: '#b91c1c',
            color: '#fff',
            border: 'none',
            borderRadius: 12,
            fontSize: 18,
            fontWeight: 800,
          }}
        >
          Se déconnecter
        </button>
      )}
    </div>
  );
}

/* --- Caisse du jour (L02) ---------------------------------------------------
   Espèces UNIQUEMENT : les commandes payées par mobile money n'y figurent
   jamais. Le « reste à encaisser » ne compte que les espèces. */
export function CaisseLivreur({ magasin }: { magasin: Magasin }) {
  const livraisons = magasin.etat.livraisons;
  const especes = livraisons.filter((l) => l.moyen === 'especes');
  const mobileMoney = livraisons.filter((l) => l.moyen !== 'especes');
  const totalEspeces = especes.reduce((s, l) => s + (l.montantEncaisse ?? 0), 0);
  const totalEcarts = especes.reduce((s, l) => s + l.ecart, 0);

  const resteAEncaisser = TOURNEE.arrets
    .filter((a) => {
      const c = magasin.etat.commandes.find((x) => x.id === a.commandeId);
      return (
        c && estEspeces(c.paiement) &&
        !livraisons.some((l) => l.commandeId === a.commandeId) &&
        !magasin.etat.signalements.some((s) => s.commandeId === a.commandeId)
      );
    })
    .reduce((s, a) => s + a.montant, 0);

  return (
    <div className="page">
      <Synchro magasin={magasin} />
      <h1>Ma caisse du jour</h1>
      <p className="etiquette">{TOURNEE.jour} · Données EXEMPLE.</p>
      <div className="bandeau-exemple">
        Espèces uniquement. Une commande payée par Orange Money, Moov Money ou
        Wave ne figure jamais ici : elle est déjà payée, rien ne finit en
        espèces dans la caisse.
      </div>
      <div className="carte carte-verte">
        <div className="ligne"><span>Espèces encaissées aujourd’hui</span></div>
        <div className="total" style={{ color: '#fff', fontSize: 28 }}>{fcfa(totalEspeces)}</div>
        <div className="ligne"><span>Reste à encaisser (espèces)</span><strong>{fcfa(resteAEncaisser)}</strong></div>
        {totalEcarts !== 0 && (
          <div className="ligne"><span>Écarts avec l’attendu (à vérifier avec l’admin)</span><strong>{fcfa(totalEcarts)}</strong></div>
        )}
      </div>

      <h2>Encaissements en espèces</h2>
      {especes.length === 0 ? (
        <div className="carte">
          <p>Aucun encaissement en espèces pour l’instant.</p>
          <p className="etiquette">Confirmez une livraison en espèces dans l’onglet « Tournée » pour la voir ici.</p>
        </div>
      ) : (
        especes.map((l) => (
          <div className="carte" key={l.id}>
            <div className="ligne"><strong>{l.boutiqueNom}</strong><span className="total">{fcfa(l.montantEncaisse ?? 0)}</span></div>
            <p className="etiquette">Commande {l.commandeId} · Attendu : {fcfa(l.montantAttendu)} · {l.creeLe}</p>
            {l.ecart !== 0 && (
              <p>Écart : {fcfa(l.ecart)} — motif : {l.motifEcart ?? 'Non précisé'} (signalé à l’admin).</p>
            )}
            {l.codeReception && <p className="etiquette">Code de réception : {l.codeReception}</p>}
          </div>
        ))
      )}

      <h2>Payé par mobile money — rien à encaisser</h2>
      {mobileMoney.length === 0 ? (
        <p className="etiquette">Aucune livraison payée par mobile money confirmée pour l’instant.</p>
      ) : (
        mobileMoney.map((l) => (
          <div className="carte" key={l.id}>
            <div className="ligne"><strong>{l.boutiqueNom}</strong><span>{fcfa(l.montantAttendu)}</span></div>
            <p className="etiquette">
              Commande {l.commandeId} · Payé par {labelMoyen(l.moyen)} · Déjà payé — non compté dans la caisse espèces · {l.creeLe}
            </p>
          </div>
        ))
      )}
    </div>
  );
}

/* --- Historique des tournées (L04) ------------------------------------------ */
export function HistoriqueLivreur({ magasin }: { magasin: Magasin }) {
  const livraisons = magasin.etat.livraisons;
  const especesJour = livraisons
    .filter((l) => l.moyen === 'especes')
    .reduce((s, l) => s + (l.montantEncaisse ?? 0), 0);
  const mobileJour = livraisons
    .filter((l) => l.moyen !== 'especes')
    .reduce((s, l) => s + l.montantAttendu, 0);

  return (
    <div className="page">
      <Synchro magasin={magasin} />
      <h1>Mes tournées passées</h1>
      <p className="etiquette">Données EXEMPLE.</p>

      <h2>Tournée du jour</h2>
      <div className="carte">
        <div className="ligne"><span>{TOURNEE.jour}</span><strong>{livraisons.length} arrêt(s) livré(s) sur {TOURNEE.arrets.length}</strong></div>
        <p className="etiquette">Quartier : {TOURNEE.quartier} · Grossiste : {TOURNEE.grossiste}</p>
        <div className="ligne"><span>Espèces encaissées</span><strong>{fcfa(especesJour)}</strong></div>
        <div className="ligne"><span>Payé par mobile money (rien encaissé)</span><strong>{fcfa(mobileJour)}</strong></div>
        <div className="ligne"><span>Problèmes signalés</span><strong>{magasin.etat.signalements.length}</strong></div>
        {magasin.etat.tourneeTermineeLe && <p className="etiquette">Terminée le {magasin.etat.tourneeTermineeLe}</p>}
      </div>

      <h2>Tournées précédentes</h2>
      {TOURNEES_PASSEES.map((t) => (
        <div className="carte" key={t.id}>
          <div className="ligne"><span>{t.jour}</span><strong>{t.arretsLivres}/{t.arretsTotal} arrêt(s) livré(s)</strong></div>
          <p className="etiquette">Quartier : {t.quartier}</p>
          <div className="ligne"><span>Espèces encaissées</span><strong>{fcfa(t.especesEncaissees)}</strong></div>
          <div className="ligne"><span>Payé par mobile money</span><strong>{fcfa(t.mobileMoney)}</strong></div>
          {t.problemes.length > 0 && (
            <p>Problèmes : {t.problemes.join(' ; ')}</p>
          )}
        </div>
      ))}

      <h2>Mes signalements</h2>
      {magasin.etat.signalements.length === 0 ? (
        <p className="etiquette">Aucun problème signalé.</p>
      ) : (
        magasin.etat.signalements.map((s) => (
          <div className="carte" key={s.id}>
            <div className="ligne"><strong>{s.motif}</strong><span className="pastille pastille-rouge">Problème</span></div>
            <p>{s.boutiqueNom} · Commande {s.commandeId}</p>
            {s.note && <p>{s.note}</p>}
            <p className="etiquette">{s.creeLe} · Visible par l’admin</p>
          </div>
        ))
      )}
    </div>
  );
}

/* --- File hors ligne du livreur ---------------------------------------------- */
export function FileLivreur({ magasin }: { magasin: Magasin }) {
  return (
    <div className="page">
      <Synchro magasin={magasin} />
      <h1>Ma file hors ligne</h1>
      <p className="etiquette">
        Livraisons, encaissements et signalements faits sur le terrain. Chaque
        action part dans l’ordre dès que internet revient.
      </p>
      <FileActions
        file={magasin.etat.file}
        enLigne={magasin.enLigne}
        derniereSynchro={magasin.etat.derniereSynchro}
        onSynchroniser={magasin.synchroniserMaintenant}
      />
    </div>
  );
}
