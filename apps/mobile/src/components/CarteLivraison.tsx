// ---------------------------------------------------------------------------
// Carte GPS du livreur — Koroboro Boutiki (v0.9.0, circuit livreur, D39)
// ---------------------------------------------------------------------------
// Fond OpenStreetMap (Leaflet, tuiles en ligne, sans clé API — c'est une
// bibliothèque libre, pas un service payant). Les positions sont des EXEMPLE
// (Bamako et ses quartiers) : la carte place les repères, elle ne remplace
// pas l'adresse malienne (quartier + repère + téléphone) qui reste le moyen
// de trouver la boutique — surtout hors ligne, où la carte laisse la place
// à la fiche de chaque arrêt (quartier + repère + Appeler).
// Itinéraire : segments à vol d'oiseau entre les arrêts (tracé EXEMPLE) +
// heure estimée d'arrivée ; le bouton « Ouvrir la navigation » ouvre
// l'itinéraire dans l'app de navigation du téléphone (lien standard,
// sans clé API).
// ---------------------------------------------------------------------------

import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { CENTRE_CARTE_BAMAKO } from '../data/seed';
import type { PositionExemple } from '../data/seed';
import { distanceKm, dureeTrajetMinutes, heureArriveeEstimee, lienNavigationExterne } from '../lib/circuit';
import { fcfa } from '../lib/format';

export interface ArretCarte {
  commandeId: string;
  boutiqueNom: string;
  quartier: string;
  /** Repère malien (« près du marché », « derrière la mosquée »…). */
  adresse: string;
  telephone: string;
  lat: number;
  lng: number;
  statut: string;
  montant: number;
  livre: boolean;
  probleme: boolean;
}

function iconeArret(numero: number, etat: 'livre' | 'probleme' | 'prochain' | 'attente'): L.DivIcon {
  const couleurs = { livre: '#14532d', probleme: '#b91c1c', prochain: '#b45309', attente: '#57534e' };
  return L.divIcon({
    className: 'marqueur-livraison',
    html: `<span style="display:flex;align-items:center;justify-content:center;width:40px;height:40px;border-radius:50%;background:${couleurs[etat]};color:#fff;font-weight:800;font-size:15px;border:2px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.4)">${numero}</span>`,
    iconSize: [40, 40],
    iconAnchor: [20, 20],
  });
}

function iconeLivreur(): L.DivIcon {
  return L.divIcon({
    className: 'marqueur-livreur',
    html: '<span style="display:block;width:24px;height:24px;border-radius:50%;background:#2563eb;border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.4)"></span>',
    iconSize: [24, 24],
    iconAnchor: [12, 12],
  });
}

export function CarteLivraison({
  arrets,
  positionLivreur,
  prochainCommandeId,
  enLigne,
  compact = false,
}: {
  arrets: ArretCarte[];
  positionLivreur: PositionExemple;
  prochainCommandeId: string | null;
  enLigne: boolean;
  /** v0.9.1 (visibilité, D40) : aperçu compact pour l'écran « Ma tournée
   *  du jour » — sans le titre interne ni la liste des arrêts (les arrêts
   *  sont déjà listés comme cartes juste en dessous) ; la carte complète
   *  (titre + liste) reste celle du détail d'un arrêt. */
  compact?: boolean;
}) {
  const conteneur = useRef<HTMLDivElement | null>(null);
  const carte = useRef<L.Map | null>(null);
  const [cartePrete, setCartePrete] = useState(false);

  // Prochain arrêt : premier arrêt ni livré ni en problème.
  const prochain = arrets.find((a) => a.commandeId === prochainCommandeId) ?? arrets.find((a) => !a.livre && !a.probleme);
  // Durée estimée jusqu'au prochain arrêt (depuis ma position).
  const minutesProchain = prochain
    ? dureeTrajetMinutes(distanceKm(positionLivreur.lat, positionLivreur.lng, prochain.lat, prochain.lng))
    : 0;

  useEffect(() => {
    if (!enLigne || !conteneur.current || carte.current) return;
    try {
      const map = L.map(conteneur.current, { zoomControl: true }).setView(
        [CENTRE_CARTE_BAMAKO.lat, CENTRE_CARTE_BAMAKO.lng],
        12,
      );
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© contributeurs OpenStreetMap',
        maxZoom: 19,
      }).addTo(map);
      L.marker([positionLivreur.lat, positionLivreur.lng], { icon: iconeLivreur() })
        .addTo(map)
        .bindPopup('Ma position (EXEMPLE)');
      const points: [number, number][] = [[positionLivreur.lat, positionLivreur.lng]];
      arrets.forEach((a, i) => {
        const etat = a.livre ? 'livre' : a.probleme ? 'probleme' : a.commandeId === prochain?.commandeId ? 'prochain' : 'attente';
        L.marker([a.lat, a.lng], { icon: iconeArret(i + 1, etat) })
          .addTo(map)
          .bindPopup(`<strong>Arrêt ${i + 1} — ${a.boutiqueNom}</strong><br>${a.quartier} · ${a.adresse}<br>Commande ${a.commandeId} · ${fcfa(a.montant)}`);
        points.push([a.lat, a.lng]);
      });
      if (points.length > 1) {
        L.polyline(points, { color: '#14532d', weight: 4, dashArray: '8 6' }).addTo(map);
        map.fitBounds(L.latLngBounds(points).pad(0.15));
      }
      carte.current = map;
      setCartePrete(true);
    } catch {
      // Carte indisponible (ex. environnement sans DOM complet) : le repli
      // liste ci-dessous reste affiché.
      setCartePrete(false);
    }
    return () => {
      carte.current?.remove();
      carte.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enLigne]);

  return (
    <div className="carte-livraison">
      {!compact && <h2 style={{ marginTop: 0 }}>Carte de la tournée — Bamako</h2>}
      {enLigne ? (
        <>
          <div
            ref={conteneur}
            role="application"
            aria-label="Carte de la tournée à Bamako"
            style={{ height: compact ? 260 : 320, borderRadius: 12, overflow: 'hidden', background: '#e7e5e4' }}
          />
          {/* v0.9.4 (maquette 11) : légende des couleurs sous la carte. */}
          <div className="legende-carte" aria-label="Légende de la carte">
            <span><i aria-hidden="true" className="cle cle-vert" />Vert = Livré</span>
            {' · '}
            <span><i aria-hidden="true" className="cle cle-rouge" />Rouge = Problème</span>
            {' · '}
            <span><i aria-hidden="true" className="cle cle-ambre" />Ambre = Prochain</span>
            {' · '}
            <span><i aria-hidden="true" className="cle cle-gris" />Gris = À livrer</span>
          </div>
          <p className="etiquette">
            Fond OpenStreetMap · Positions EXEMPLE · Itinéraire à vol d'oiseau (EXEMPLE).
            {cartePrete ? '' : ' Carte en cours de chargement…'}
          </p>
          {prochain && (
            <div className="bandeau-info">
              Prochain arrêt : <strong>{prochain.boutiqueNom}</strong> — {prochain.quartier} · ≈{' '}
              {minutesProchain} min de route · Arrivée estimée {heureArriveeEstimee(minutesProchain)} (EXEMPLE).
              <div style={{ marginTop: 8 }}>
                <a
                  className="btn btn-primaire"
                  href={lienNavigationExterne(prochain.lat, prochain.lng)}
                  target="_blank"
                  rel="noreferrer"
                >
                  Ouvrir la navigation vers {prochain.boutiqueNom}
                </a>
              </div>
            </div>
          )}
        </>
      ) : (
        <div className="bandeau-info">
          Sans internet, la carte ne se charge pas — la fiche de chaque arrêt suffit : quartier, repère
          et téléphone du boutiquier pour trouver la boutique.
        </div>
      )}
      {!compact && (
        <>
          <h3>Arrêts de la tournée</h3>
          {arrets.length === 0 ? (
            <p className="etiquette">Aucun arrêt dans cette tournée.</p>
          ) : (
            arrets.map((a, i) => {
          const precedent = i === 0 ? positionLivreur : { lat: arrets[i - 1].lat, lng: arrets[i - 1].lng };
          const minutes = dureeTrajetMinutes(distanceKm(precedent.lat, precedent.lng, a.lat, a.lng));
          return (
            <div className="carte" key={a.commandeId}>
              <div className="ligne">
                <strong>
                  #{i + 1} · {a.boutiqueNom}
                </strong>
                <span className={`pastille ${a.livre ? 'pastille-ok' : a.probleme ? 'pastille-rouge' : 'pastille-ambre'}`}>
                  {a.livre ? 'Livré' : a.probleme ? 'Problème' : a.commandeId === prochain?.commandeId ? 'Prochain' : 'À livrer'}
                </span>
              </div>
              <p className="etiquette">
                {a.quartier} · {a.adresse}
              </p>
              <p className="etiquette">
                Commande {a.commandeId} · {fcfa(a.montant)} · ≈ {minutes} min depuis l’arrêt précédent (EXEMPLE)
              </p>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <a className="btn btn-secondaire" href={`tel:+223${a.telephone.replace(/\D/g, '')}`}>
                  Appeler {a.telephone}
                </a>
                {enLigne && (
                  <a className="btn btn-secondaire" href={lienNavigationExterne(a.lat, a.lng)} target="_blank" rel="noreferrer">
                    Itinéraire
                  </a>
                )}
              </div>
            </div>
          );
            })
          )}
        </>
      )}
    </div>
  );
}
