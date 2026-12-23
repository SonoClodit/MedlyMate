import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { MotionConfig } from 'motion/react';
import { attivaAnimazioneDetails } from './componenti/animaDetails.js';
import './dati/installazione.js'; // prima di tutto: il browser offre "Installa" una sola volta, subito
import { avvisaNuovaVersione } from './dati/aggiornamento.js';
import App from './App.jsx';
import { AvvisoProvider } from './componenti/Avviso.jsx';
import { gestisciFrecce } from './componenti/tastiera.js';
import './stile.css';

// Niente zoom con il pizzico (Safari su iPhone e iPad ignora user-scalable=no) né con ctrl + rotella su computer:
// MedlyMate si usa come un'app. La scena 3D usa il dito per ruotare, non questi eventi.
for (const tipo of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(tipo, (e) => e.preventDefault(), { passive: false });
document.addEventListener('keydown', gestisciFrecce); // schede e scelte unica: frecce, Home, Fine
document.addEventListener('touchmove', (e) => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
window.addEventListener('wheel', (e) => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });
// Il respiro della luce in Focus si ferma quando l'app non è visibile: niente animazioni in loop sullo sfondo
document.addEventListener('visibilitychange', () => document.documentElement.toggleAttribute('data-nascosta', document.hidden));

createRoot(document.getElementById('radice')).render(
  <StrictMode>
    {/* "Riduci movimento" del sistema vale per tutte le animazioni di Motion */}
    <MotionConfig reducedMotion="user">
      <AvvisoProvider>
        <App />
      </AvvisoProvider>
    </MotionConfig>
  </StrictMode>,
);

// App installabile e apribile senza rete (solo nella versione pubblicata, su https o in prova su localhost).
attivaAnimazioneDetails();
if (import.meta.env.PROD) avvisaNuovaVersione();
if (import.meta.env.PROD && 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => { /* senza service worker funziona lo stesso, solo online */ }); });
}
