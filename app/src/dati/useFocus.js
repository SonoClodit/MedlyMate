// Sessione Focus salvata sul dispositivo a ogni azione (PRD §7.6): sopravvive a cambio pagina,
// ricarica, chiusura dell'app e assenza di rete. Una sola sessione aperta alla volta.
import { useCallback, useEffect, useState } from 'react';
import * as focus from '@core/focus.js';
import { CHIAVI, leggi, scrivi, useVersioneDati } from './archivio.js';
import { oggiLocale } from './tempo.js';

const SEGNO_MS = 30_000;

export function useFocus() {
  useVersioneDati();
  const sessione = leggi(CHIAVI.focus, null);
  const aperta = sessione && sessione.stato !== 'finita' ? sessione : null;
  const [assenza, setAssenza] = useState(null);

  const salva = (s) => scrivi(CHIAVI.focus, s);

  // Alla riapertura e quando l'app torna visibile: un'assenza lunga non diventa studio da sola.
  useEffect(() => {
    const controlla = () => {
      const s = leggi(CHIAVI.focus, null);
      if (!s || s.stato === 'finita') { setAssenza(null); return; }
      const r = focus.ripristina(s, Date.now());
      if (r.chiedere) setAssenza({ dalle: r.dalle, assenzaMs: r.assenzaMs });
      else { setAssenza(null); salva(focus.segno(s, Date.now())); }
    };
    controlla();
    const visibile = () => { if (document.visibilityState === 'visible') controlla(); };
    document.addEventListener('visibilitychange', visibile);
    const t = setInterval(() => {
      const s = leggi(CHIAVI.focus, null);
      if (s && s.stato === 'attiva' && document.visibilityState === 'visible' && !focus.ripristina(s, Date.now()).chiedere) salva(focus.segno(s, Date.now()));
    }, SEGNO_MS);
    return () => { document.removeEventListener('visibilitychange', visibile); clearInterval(t); };
  }, []);

  const azione = useCallback((fn) => {
    const s = leggi(CHIAVI.focus, null);
    if (!s) return;
    salva(fn(s, Date.now()));
  }, []);

  return {
    sessione: aperta,
    finita: sessione?.stato === 'finita' ? sessione : null,
    assenza,
    avvia: ({ attivita, modo, obiettivoMin, ciclo }) => {
      const s = leggi(CHIAVI.focus, null);
      if (s && s.stato !== 'finita') return; // niente sessioni doppie
      const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
      salva(focus.avvia({ id, ora: Date.now(), attivita, modo, obiettivoMin, ciclo }));
    },
    pausa: () => azione(focus.pausa),
    riprendi: () => azione(focus.riprendi),
    cambia: (attivita) => azione((s, ora) => focus.cambiaAttivita(s, ora, attivita)),
    termina: () => azione(focus.termina),
    rispondiAssenza: (studiavo) => { azione((s, ora) => focus.rispondiAssenza(s, ora, studiavo)); setAssenza(null); },
    // Registra lo studio reale nel registro dei blocchi fatti e chiude il riepilogo.
    registra: (completati) => {
      const s = leggi(CHIAVI.focus, null);
      if (!s || s.stato !== 'finita') return;
      const esistenti = leggi(CHIAVI.fatti, {});
      const nuovi = focus.fattiDaSessione({ sessione: s, oggi: oggiLocale(new Date(s.fine)), completati, esistenti });
      scrivi(CHIAVI.fatti, { ...esistenti, ...nuovi });
      salva(null);
    },
    scarta: () => salva(null),
  };
}
