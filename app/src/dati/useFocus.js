// Sessione Focus salvata sul dispositivo a ogni azione (PRD §7.6): sopravvive a cambio pagina,
// ricarica, chiusura dell'app e assenza di rete. Una sola sessione aperta alla volta.
import { useCallback, useEffect, useState } from 'react';
import * as focus from '@core/focus.js';
import { archiviaSessione, unisciSessioni } from '@core/storico.js';
import { CHIAVI, leggi, scrivi, useVersioneDati } from './archivio.js';
import { oggiLocale } from './tempo.js';
import { chiudiTurno } from './stanze.js';
import { avvisaPausa } from './notificaPausa.js';
import { mostraAvanzamento, chiudiAvanzamento } from './avanzamentoNotifica.js';
import { testoAvanzamento } from '@core/avanzamentoFocus.js';
import { dati, utente } from './supabase.js';

const SEGNO_MS = 30_000;

export function useFocus() {
  useVersioneDati();
  const sessione = leggi(CHIAVI.focus, null);
  const aperta = sessione && sessione.stato !== 'finita' ? sessione : null;
  const [assenza, setAssenza] = useState(null);


  const salva = (s) => scrivi(CHIAVI.focus, s);

  // Alla riapertura e quando l'app torna visibile: un'assenza lunga non diventa studio da sola.
  // modo cicli: a fine tratto una notifica (una volta sola per tratto); l'avviso in app resta finché non confermato
  useEffect(() => {
    if (!aperta) return undefined;
    const controlla = () => {
      const s = leggi(CHIAVI.focus, null);
      const dovuta = s && focus.pausaDovuta(s, Date.now());
      if (dovuta) avvisaPausa({ sessione: s, numero: dovuta.numero, minuti: Math.round(focus.statoCiclo(s, Date.now()).durataMs / 60_000) });
    };
    controlla();
    const t = setInterval(controlla, 30_000);
    return () => clearInterval(t);
  }, [aperta?.id]); // eslint-disable-line react-hooks/exhaustive-deps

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

  // Avanzamento sul dispositivo: subito all'avvio, poi ogni 60 s, solo con l'interruttore acceso e l'app visibile.
  const avanzamentoAcceso = leggi(CHIAVI.avanzamento, true) === true; // acceso di default: senza permesso non compare nulla
  useEffect(() => {
    if (!aperta || !avanzamentoAcceso) { chiudiAvanzamento(); return undefined; }
    const aggiorna = () => {
      if (document.visibilityState !== 'visible') return;
      mostraAvanzamento(testoAvanzamento(leggi(CHIAVI.focus, null), Date.now()));
    };
    aggiorna();
    const t = setInterval(aggiorna, 60_000);
    return () => clearInterval(t);
  }, [aperta?.id, avanzamentoAcceso]); // eslint-disable-line react-hooks/exhaustive-deps

  // Notifica di fine blocco: il server la manda all'ora giusta anche con l'app chiusa. Si ricalcola solo quando
  // cambia lo stato (avvio, pausa, ripresa, fine), non a ogni tick. Senza un obiettivo, o in stanza, si annulla.
  useEffect(() => {
    if (!utente()) return;
    const quando = aperta && !aperta.stanza ? focus.fineBlocco(aperta, Date.now()) : null;
    const corpo = quando
      ? { p_quando: new Date(quando).toISOString(), p_titolo: 'Blocco completato', p_testo: 'Tocca per fare una pausa o continuare.', p_url: '/#focus' }
      : { p_quando: null, p_titolo: '', p_testo: '', p_url: '/' };
    dati('/rest/v1/rpc/focus_avvisa', { metodo: 'POST', corpo }).catch(() => { /* senza rete: niente notifica */ });
  }, [aperta?.id, aperta?.stato, aperta?.obiettivoMin]); // eslint-disable-line react-hooks/exhaustive-deps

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
    cambia: (attivita) => azione((s, ora) => focus.cambiaAttivita(s, ora, attivita)),
    termina: () => azione(focus.termina),
    // ciclo finito: lo studente ha visto l'avviso (la pausa resta una sua decisione)
    confermaAvviso: () => azione((s, ora) => focus.confermaAvviso(s, ora)),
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
