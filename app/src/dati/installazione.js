// Aggiungere MedlyMate alla schermata Home: rileva se l'app è aperta dall'icona, cattura il pulsante
// "Installa" di Chrome/Edge (beforeinstallprompt, arriva una sola volta e presto: per questo il modulo
// si carica in main.jsx prima di tutto) e tiene sul dispositivo le risposte dello studente.
import { useEffect, useState, useSyncExternalStore } from 'react';
import { piattaforma as quale, modalita, modoInstallazione, dopoPromptDisponibile } from '@core/installa.js';
import { leggi, scrivi } from './archivio.js';

export const CHIAVE_INSTALLA = 'medlymate.installa'; // solo su questo dispositivo, non sincronizzata

let richiesta = null; // l'evento beforeinstallprompt, se il browser lo offre
const ascoltatori = new Set();
const avvisa = () => { for (const f of ascoltatori) f(); };

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); richiesta = e;
    // il browser offre "Installa" solo se qui non è installata: un "aggiunta" vecchio non è più vero
    const prima = leggi(CHIAVE_INSTALLA, {});
    if (prima.aggiunta) scrivi(CHIAVE_INSTALLA, dopoPromptDisponibile(prima));
    avvisa();
  });
  window.addEventListener('appinstalled', () => { richiesta = null; scrivi(CHIAVE_INSTALLA, { ...leggi(CHIAVE_INSTALLA, {}), aggiunta: true }); avvisa(); });
}

// UN SOLO rilevamento della modalità, per il suggerimento, il Profilo e le notifiche. Vale per questo dispositivo e per
// come è aperta adesso: mai da dati dell'account. Non conta 'fullscreen' (è anche F11 nel browser del computer).
export const rilevaModalita = () => {
  try {
    const dm = (m) => window.matchMedia(`(display-mode: ${m})`).matches;
    return modalita({
      displayMode: ['standalone', 'minimal-ui', 'window-controls-overlay'].some(dm),
      standaloneIos: window.navigator.standalone === true,
      daAppAndroid: String(document.referrer || '').startsWith('android-app://'),
    });
  } catch { return 'browser'; }
};
export const apertaDallaHome = () => rilevaModalita() === 'installata';

export function useInstallazione() {
  const puoInstallare = useSyncExternalStore((f) => { ascoltatori.add(f); return () => ascoltatori.delete(f); }, () => Boolean(richiesta), () => false);
  const [installata, setInstallata] = useState(apertaDallaHome);
  useEffect(() => {
    // Aperta dall'icona: lo si ricorda, così (dove la memoria è condivisa, come su Android) il browser non lo propone più.
    if (installata) scrivi(CHIAVE_INSTALLA, { ...leggi(CHIAVE_INSTALLA, {}), aggiunta: true });
    const ms = ['standalone', 'minimal-ui', 'window-controls-overlay'].map((m) => window.matchMedia?.(`(display-mode: ${m})`));
    const cambia = () => setInstallata(apertaDallaHome());
    ms.forEach((m) => m?.addEventListener?.('change', cambia));
    return () => ms.forEach((m) => m?.removeEventListener?.('change', cambia));
  }, [installata]);
  const piattaforma = quale(navigator.userAgent, navigator.maxTouchPoints ?? 0, navigator.userAgentData?.platform ?? '');
  return {
    installata,
    modalita: installata ? 'installata' : 'browser',
    piattaforma,
    puoInstallare,
    modo: modoInstallazione({ piattaforma, puoInstallare }),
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
