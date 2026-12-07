import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './theme.css';

// v0.7.0 (design v2 « Comptoir », DESIGN-SYSTEM §4) : mode « Gros caractères »
// (corps 18 px, titres 29 px, boutons 19 px), choisi dans « Ma boutique ».
// Le réglage est lu au démarrage, avant le premier rendu.
try {
  if (localStorage.getItem('koroboro-gros-caracteres') === '1') {
    document.documentElement.classList.add('gros-caracteres');
  }
} catch {
  // Stockage indisponible (navigation privée…) : on ignore, taille normale.
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
