import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { MotionConfig } from 'motion/react';
import './dati/installazione.js'; // prima di tutto: il browser offre "Installa" una sola volta, subito
import App from './App.jsx';
import './stile.css';

createRoot(document.getElementById('radice')).render(
  <StrictMode>
    {/* "Riduci movimento" del sistema vale per tutte le animazioni di Motion */}
    <MotionConfig reducedMotion="user">
      <App />
    </MotionConfig>
  </StrictMode>,
);

// App installabile e apribile senza rete (solo nella versione pubblicata, su https o in prova su localhost).
if (import.meta.env.PROD && 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => { /* senza service worker funziona lo stesso, solo online */ }); });
}
