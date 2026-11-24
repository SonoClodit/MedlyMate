// Aggiungere MedlyMate alla schermata Home: rileva se l'app è aperta dall'icona, cattura il pulsante
// "Installa" di Chrome/Edge (beforeinstallprompt, arriva una sola volta e presto: per questo il modulo
// si carica in main.jsx prima di tutto) e tiene sul dispositivo le risposte dello studente.
import { useEffect, useState, useSyncExternalStore } from 'react';
import { piattaforma as quale } from '@core/installa.js';
import { leggi, scrivi } from './archivio.js';

export const CHIAVE_INSTALLA = 'medlymate.installa'; // solo su questo dispositivo, non sincronizzata

let richiesta = null; // l'evento beforeinstallprompt, se il browser lo offre
const ascoltatori = new Set();
const avvisa = () => { for (const f of ascoltatori) f(); };

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); richiesta = e; avvisa(); });
  window.addEventListener('appinstalled', () => { richiesta = null; scrivi(CHIAVE_INSTALLA, { ...leggi(CHIAVE_INSTALLA, {}), aggiunta: true }); avvisa(); });
}

export const apertaDallaHome = () => {
  try { return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true; } catch { return false; }
};

export function useInstallazione() {
  const puoInstallare = useSyncExternalStore((f) => { ascoltatori.add(f); return () => ascoltatori.delete(f); }, () => Boolean(richiesta), () => false);
  const [installata, setInstallata] = useState(apertaDallaHome);
  useEffect(() => {
    // Aperta dall'icona: lo si ricorda, così (dove la memoria è condivisa, come su Android) il browser non lo propone più.
    if (installata) scrivi(CHIAVE_INSTALLA, { ...leggi(CHIAVE_INSTALLA, {}), aggiunta: true });
    const m = window.matchMedia?.('(display-mode: standalone)');
    const cambia = () => setInstallata(apertaDallaHome());
    m?.addEventListener?.('change', cambia);
    return () => m?.removeEventListener?.('change', cambia);
  }, [installata]);
  return {
    installata,
    piattaforma: quale(navigator.userAgent, navigator.maxTouchPoints ?? 0),
    puoInstallare,
    // Mostra la finestra del browser; ritorna true se lo studente ha accettato.
    installa: async () => {
      if (!richiesta) return false;
      const r = richiesta;
      richiesta = null; avvisa();
      await r.prompt();
      const { outcome } = await r.userChoice;
      return outcome === 'accepted';
    },
  };
}
