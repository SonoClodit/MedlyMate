// Sessione Focus salvata sul dispositivo a ogni azione (PRD §7.6): sopravvive a cambio pagina,
// ricarica, chiusura dell'app e assenza di rete. Una sola sessione aperta alla volta.
import { useCallback, useEffect, useState } from 'react';
import * as focus from '@core/focus.js';
import { archiviaSessione, unisciSessioni } from '@core/storico.js';
import { segnaPagineSessione } from '@core/pagine.js';
import { CHIAVI, leggi, scrivi, useVersioneDati } from './archivio.js';
import { oggiLocale } from './tempo.js';
import { chiudiTurno } from './stanze.js';
import { avvisaTappa } from './notificaPausa.js';
import { dati, utente } from './supabase.js';

const SEGNO_MS = 30_000;

export function useFocus() {
  useVersioneDati();
  const sessione = leggi(CHIAVI.focus, null);
  const aperta = sessione && sessione.stato !== 'finita' ? sessione : null;
  const [assenza, setAssenza] = useState(null);


  const salva = (s) => scrivi(CHIAVI.focus, s);

  // Tappa di Focus (obiettivo, fine tratto dei cicli, fine materia del programma): con l'app aperta la notifica
  // arriva all'ora giusta (timer); con l'app chiusa la manda il server (focus_avvisa, più sotto).
  useEffect(() => {
    if (!aperta || aperta.stanza) return undefined;
    const t = focus.prossimaTappa(aperta, Date.now());
    if (!t) return undefined;
    const timer = setTimeout(() => avvisaTappa(t), Math.max(0, t.quando - Date.now()));
    return () => clearTimeout(timer);
  }, [aperta?.id, aperta?.stato, aperta?.obiettivoMin, aperta?.segmenti?.length]); // eslint-disable-line react-hooks/exhaustive-deps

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

  // Notifica di fine blocco: il server la manda all'ora giusta anche con l'app chiusa. Si ricalcola solo quando
  // cambia lo stato (avvio, pausa, ripresa, fine), non a ogni tick. Senza un obiettivo, o in stanza, si annulla.
  useEffect(() => {
    if (!utente()) return;
    const tappa = aperta && !aperta.stanza ? focus.prossimaTappa(aperta, Date.now()) : null;
    const corpo = tappa
      ? { p_quando: new Date(tappa.quando).toISOString(), p_titolo: tappa.titolo, p_testo: tappa.testo, p_url: '/#focus' }
      : { p_quando: null, p_titolo: '', p_testo: '', p_url: '/' };
    dati('/rest/v1/rpc/focus_avvisa', { metodo: 'POST', corpo }).catch(() => { /* senza rete: niente notifica */ });
  }, [aperta?.id, aperta?.stato, aperta?.obiettivoMin, aperta?.segmenti?.length]); // eslint-disable-line react-hooks/exhaustive-deps

  const azione = useCallback((fn) => {
    const s = leggi(CHIAVI.focus, null);
    if (!s) return;
    salva(fn(s, Date.now()));
  }, []);

  return {
    // con la domanda "Stavi studiando?" aperta il tempo non avanza: si mostra la sessione ferma all'ultimo segno
    sessione: assenza && aperta ? focus.congelaSospesa(aperta) : aperta,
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
    // quando: il momento in cui lo studente ha scelto la materia (non quello della risposta alla domanda)
    cambia: (attivita, quando) => azione((s, ora) => focus.cambiaAttivita(s, quando ?? ora, attivita)),
    correggi: (attivita) => azione((s, ora) => focus.correggiMateria(s, ora, attivita)),
    termina: () => azione(focus.termina),
    // ciclo finito: lo studente ha visto l'avviso (la pausa resta una sua decisione)
    confermaAvviso: () => azione((s, ora) => focus.confermaAvviso(s, ora)),
    rispondiAssenza: (studiavo) => { azione((s, ora) => focus.rispondiAssenza(s, ora, studiavo)); setAssenza(null); },
    // "Completa sessione": minuti reali nel registro dei blocchi fatti (il blocco conta come fatto solo se
    // lo studente lo dice completato) e la sessione nello storico sincronizzato; poi si torna alla casa di Focus.
    completa: ({ esiti = {}, pagine = {}, chiavePiano, nota } = {}) => {
      const s = leggi(CHIAVI.focus, null);
      if (!s || s.stato !== 'finita') return;
      const completati = Object.entries(esiti).filter(([, v]) => v === 'completata').map(([k]) => k);
      const esistenti = leggi(CHIAVI.fatti, {});
      const nuovi = focus.fattiDaSessione({ sessione: s, oggi: oggiLocale(new Date(s.fine)), completati, esistenti });
      scrivi(CHIAVI.fatti, { ...esistenti, ...nuovi });
      const imp = leggi(CHIAVI.impostazioni, {});
      const conPagine = segnaPagineSessione(imp, chiavePiano, s, pagine, oggiLocale(new Date(s.fine)));
      if (conPagine !== imp) scrivi(CHIAVI.impostazioni, conPagine);
      const record = archiviaSessione(s, { esiti, nota });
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
