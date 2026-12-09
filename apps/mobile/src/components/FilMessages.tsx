// ---------------------------------------------------------------------------
// Fil de discussion d'une livraison — Koroboro Boutiki (v0.9.0, D39)
// ---------------------------------------------------------------------------
// Le livreur, l'admin et le boutiquier de la commande échangent dans l'app,
// avec horodatage. Les messages suivent la file offline : envoyés dès le
// retour du réseau, sans doublon (idempotence). Aucun numéro réel inventé :
// les contacts utilisent les données EXEMPLE existantes (appel via tel:).
// ---------------------------------------------------------------------------

import { useEffect, useRef, useState } from 'react';
import { MessageErreur } from '../screens/Connexion';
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
  const finListe = useRef<HTMLLIElement | null>(null);

  // v0.9.4 : défilement automatique vers le dernier message à l'ouverture
  // et après envoi. Garde jsdom : scrollIntoView n'existe pas dans
  // l'environnement de test (le défilement reste un no-op là-bas).
  useEffect(() => {
    if (typeof finListe.current?.scrollIntoView === 'function') {
      finListe.current.scrollIntoView({ block: 'nearest' });
    }
  }, [messages.length]);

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
        <h3 style={{ marginTop: 0 }}>
          Messages — commande {commandeId}
          {messages.length > 0 ? ` (${messages.length})` : ''}
        </h3>
      </div>
      {messages.length === 0 ? (
        <p className="etiquette">Aucun message pour l’instant — écrivez le premier ci-dessous.</p>
      ) : (
        <ul className="liste-simple">
          {messages.map((m, i) => {
            // v0.9.4 (maquette 13 / audit C §4) : bulles différenciées par
            // auteur — mes messages à droite sur fond vert clair, les autres
            // à gauche sur fond neutre. Classes `.bulle-message` + `.moi` /
            // `.autre` (theme.css) ; la teinte `.auteur-*` reste en repli.
            const aMoi = m.auteurRole === auteurRole && m.auteurNom === auteurNom;
            return (
              <li
                key={m.id}
                ref={i === messages.length - 1 ? finListe : undefined}
                className={`bulle-message auteur-${m.auteurRole} ${aMoi ? 'moi' : 'autre'}`}
              >
                <div className="ligne">
                  <strong>
                    {LABEL_ROLE[m.auteurRole]} — {m.auteurNom}
                  </strong>
                  <span className="etiquette">{m.creeLe}</span>
                </div>
                <p style={{ margin: '4px 0 0' }}>{m.texte}</p>
                {!m.envoye && <p className="etiquette">En attente d’envoi — partira dès que internet revient.</p>}
              </li>
            );
          })}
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
      {erreur && <MessageErreur message={erreur} />}
    </div>
  );
}
