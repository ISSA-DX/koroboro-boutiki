// ---------------------------------------------------------------------------
// Fil de discussion d'une livraison — Koroboro Boutiki (v0.9.0, D39)
// ---------------------------------------------------------------------------
// Le livreur, l'admin et le boutiquier de la commande échangent dans l'app,
// avec horodatage. Les messages suivent la file offline : envoyés dès le
// retour du réseau, sans doublon (idempotence). Aucun numéro réel inventé :
// les contacts utilisent les données EXEMPLE existantes (appel via tel:).
// ---------------------------------------------------------------------------

import { useState } from 'react';
import type { MessageLivraison } from '../data/seed';

const LABEL_ROLE: Record<MessageLivraison['auteurRole'], string> = {
  livreur: 'Livreur',
  admin: 'Admin Koroboro',
  boutiquier: 'Boutiquier',
};

export function FilMessages({
  messages,
  commandeId,
  auteurRole,
  auteurNom,
  onEnvoyer,
  enLigne,
}: {
  messages: MessageLivraison[];
  commandeId: string;
  auteurRole: MessageLivraison['auteurRole'];
  auteurNom: string;
  onEnvoyer: (texte: string) => string | undefined;
  enLigne: boolean;
}) {
  const [texte, setTexte] = useState('');
  const [erreur, setErreur] = useState<string | null>(null);

  function envoyer() {
    if (texte.trim() === '') {
      setErreur('Écrivez un message.');
      return;
    }
    const erreurEnvoi = onEnvoyer(texte);
    if (erreurEnvoi) {
      setErreur(erreurEnvoi);
      return;
    }
    setTexte('');
    setErreur(null);
  }

  return (
    <div className="fil-messages">
      <div className="ligne">
        <h3 style={{ marginTop: 0 }}>Messages — commande {commandeId}</h3>
        {/* v0.9.1 (visibilité, D40) : repère « Nouveau » sur la messagerie. */}
        <span className="pastille pastille-nouveau">Nouveau</span>
      </div>
      {messages.length === 0 ? (
        <p className="etiquette">Aucun message pour l’instant — écrivez le premier ci-dessous.</p>
      ) : (
        <ul className="liste-simple">
          {messages.map((m) => (
            <li key={m.id}>
              <div className="ligne">
                <strong>
                  {LABEL_ROLE[m.auteurRole]} — {m.auteurNom}
                </strong>
                <span className="etiquette">{m.creeLe}</span>
              </div>
              <p style={{ margin: '4px 0 0' }}>{m.texte}</p>
              {!m.envoye && <p className="etiquette">En attente d’envoi — partira dès que internet revient.</p>}
            </li>
          ))}
        </ul>
      )}
      <p className="etiquette">Vous écrivez en tant que {auteurNom} ({LABEL_ROLE[auteurRole]}).</p>
      <label htmlFor={`message-${commandeId}`}>Écrire un message (livreur, admin et boutiquier de la commande)</label>
      <textarea
        id={`message-${commandeId}`}
        rows={2}
        maxLength={500}
        placeholder="Ex. Je suis devant la boutique, le gérant est absent."
        value={texte}
        onChange={(e) => setTexte(e.target.value)}
      />
      <button type="button" className="btn btn-primaire" onClick={envoyer}>
        Envoyer le message
      </button>
      {!enLigne && (
        <p className="etiquette">Sans internet, le message reste en file et partira dès que internet revient.</p>
      )}
      {erreur && <p style={{ color: '#b91c1c' }}>{erreur}</p>}
    </div>
  );
}
