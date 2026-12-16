// Sessione Focus salvata sul dispositivo a ogni azione (PRD §7.6): sopravvive a cambio pagina,
// ricarica, chiusura dell'app e assenza di rete. Una sola sessione aperta alla volta.
import { useCallback, useEffect, useState } from 'react';
import * as focus from '@core/focus.js';
import { archiviaSessione, unisciSessioni } from '@core/storico.js';
import { CHIAVI, leggi, scrivi, useVersioneDati } from './archivio.js';
import { oggiLocale } from './tempo.js';
import { chiudiTurno } from './stanze.js';
import { mostraNotificaFocus, chiudiNotificaFocus } from './notificaFocus.js';

const SEGNO_MS = 30_000;

// Pausa o ripresa dalla notifica di Focus o da ?azione=focus&op=…: il tempo resta quello dei timestamp.
// In una stanza la sessione è condivisa: lì non si tocca dalla notifica.
export function operaFocus(op) {
  const s = leggi(CHIAVI.focus, null);
  if (!s || s.stato === 'finita' || s.stanza) return;
  const ora = Date.now();
  if (op === 'pausa' && s.stato === 'attiva') scrivi(CHIAVI.focus, focus.pausa(s, ora));
  if (op === 'riprendi' && s.stato === 'pausa') scrivi(CHIAVI.focus, focus.riprendi(s, ora));
}

const ultimoEsame = (s) => [...s.segmenti].reverse().find((x) => x.tipo === 'studio')?.esameId;

export function useFocus(nomeDi = (id) => id) {
  useVersioneDati();
  const sessione = leggi(CHIAVI.focus, null);
  const aperta = sessione && sessione.stato !== 'finita' ? sessione : null;
  const [assenza, setAssenza] = useState(null);

  // notifica sul telefono mentre la sessione è aperta: si aggiorna ogni minuto e cambia solo con stato o sessione
  const chiave = aperta ? `${aperta.id}|${aperta.stato}` : null;
  useEffect(() => {
    if (!chiave) { chiudiNotificaFocus(); return undefined; }
    const mostra = () => {
      const s = leggi(CHIAVI.focus, null);
      if (s && s.stato !== 'finita') mostraNotificaFocus(s, Date.now(), nomeDi(ultimoEsame(s)));
    };
    mostra();
    const t = setInterval(mostra, 60_000);
    return () => clearInterval(t);
  }, [chiave]); // eslint-disable-line react-hooks/exhaustive-deps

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
    // "Completa sessione": minuti reali nel registro dei blocchi fatti (il blocco conta come fatto solo se
    // lo studente lo dice completato) e la sessione nello storico sincronizzato; poi si torna alla casa di Focus.
    completa: ({ esiti = {}, pagine, nota, ripasso } = {}) => {
      const s = leggi(CHIAVI.focus, null);
      if (!s || s.stato !== 'finita') return;
      const completati = Object.entries(esiti).filter(([, v]) => v === 'completata').map(([k]) => k);
      const esistenti = leggi(CHIAVI.fatti, {});
      const nuovi = focus.fattiDaSessione({ sessione: s, oggi: oggiLocale(new Date(s.fine)), completati, esistenti });
      scrivi(CHIAVI.fatti, { ...esistenti, ...nuovi });
      const record = archiviaSessione(s, { esiti, pagine, nota, ripasso });
      if (record) scrivi(CHIAVI.sessioni, unisciSessioni(leggi(CHIAVI.sessioni, []), [record]));
      if (s.stanza) chiudiTurno(s.stanza.id, s.stanza.turno); // il turno della stanza non si riapre da solo
      salva(null);
    },
    // "Non registrare": la sessione è annullata e non lascia traccia.
    scarta: () => { const s = leggi(CHIAVI.focus, null); if (s?.stanza) chiudiTurno(s.stanza.id, s.stanza.turno); if (s) salva(null); },
    // Stanza: l'host mette in pausa, riprende o termina; nella mia sessione si segna la versione della stanza
    // così la stessa decisione non si applica due volte (src/core/stanza.js).
    versioneStanza: (v) => { const s = leggi(CHIAVI.focus, null); if (s?.stanza && typeof v === 'number') salva({ ...s, stanza: { ...s.stanza, versione: Math.max(v, s.stanza.versione) } }); },
    // Esco dalla stanza ma continuo a studiare da solo
    stacca: () => { const s = leggi(CHIAVI.focus, null); if (s?.stanza) salva({ ...s, stanza: null }); },
  };
}
