// Notifiche delle tappe di Focus (obiettivo, fine tratto e fine pausa dei cicli, ore di oggi della materia).
// App in primo piano: c'è il popup (componenti/AvvisoTappa.jsx). App in secondo piano: notifica dal timer qui sotto.
// App chiusa: la manda il server all'ora prenotata con focus_avvisa (una sola per studente, supabase/notifiche_focus.sql;
// il server controlla ogni 5 minuti). Si riprenota a ogni avvio, cambio, pausa o ripresa; con la domanda
// "Stavi studiando?" senza risposta si annulla.
import { useEffect } from 'react';
import * as focus from '@core/focus.js';
import { avvisaTappa } from './notificaPausa.js';
import { dati, utente } from './supabase.js';

export function prenotaNotifica(tappa) {
  if (!utente()) return;
  const corpo = tappa
    ? { p_quando: new Date(tappa.quando).toISOString(), p_titolo: tappa.titolo, p_testo: tappa.testo, p_url: '/#focus' }
    : { p_quando: null, p_titolo: '', p_testo: '', p_url: '/' };
  dati('/rest/v1/rpc/focus_avvisa', { metodo: 'POST', corpo }).catch(() => { /* senza rete: niente notifica */ });
}

export function useTappeFocus(f, materie, nomeDi) {
  const s = f.sessione;
  const sospesa = Boolean(f.assenza) || Boolean(s && document.visibilityState === 'visible' && focus.ripristina(s, Date.now()).chiedere);
  const tappa = s && !s.stanza && !sospesa ? focus.tappaDaProgrammare(s, { materie, nome: nomeDi }) : null;
  const chiave = tappa ? `${tappa.quando}|${tappa.titolo}|${tappa.testo}` : '';

  useEffect(() => { prenotaNotifica(tappa); }, [s?.id, chiave]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!tappa || tappa.quando <= Date.now()) return undefined;
    const t = setTimeout(() => { if (document.visibilityState !== 'visible') avvisaTappa(tappa); }, tappa.quando - Date.now());
    return () => clearTimeout(t);
  }, [chiave]); // eslint-disable-line react-hooks/exhaustive-deps
}
