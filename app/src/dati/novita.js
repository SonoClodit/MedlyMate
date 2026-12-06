// Canale "Novità & Avvisi" nell'app: legge le novità (tutti gli utenti registrati), tiene lo stato letto / da leggere
// e, per l'amministratore, pubblica. Tabelle e regole in supabase/novita.sql; la push la manda la funzione avvisa-novita.
// Si aggiorna all'apertura, quando l'app torna visibile e ogni 60 s con l'app visibile (niente Realtime: basta il polling).
// In modalità prova (?prova=hospital) nulla va al database: tre novità d'esempio e lo stato letto restano in memoria.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { daAnnunciare, nonLette as contaNonLette, ordina, validaNovita } from '@core/novita.js';
import { dati, utente } from './supabase.js';
import { provaAttiva } from './prova.js';

const OGNI_MS = 60_000;
const visibile = () => typeof document === 'undefined' || document.visibilityState === 'visible';
const rpc = (nome, corpo = {}) => dati(`/rest/v1/rpc/${nome}`, { metodo: 'POST', corpo });

const DAY = 86_400_000;
const esempio = () => {
  const ora = Date.now();
  return [
    { id: 'prova-1', categoria: 'novita', etichetta: 'Aggiornamento v2.4', titolo: 'Focus più fluido, con pause che non perdono il tempo', estratto: 'Il quadrante ora si aggiorna dai timestamp anche se l’app resta in secondo piano.',
      testo: 'Abbiamo riscritto il modo in cui Focus calcola il tempo: la sessione continua a contare con lo schermo spento e, se torni dopo più di 15 minuti, ti chiede cosa è successo invece di contare lo studio a tua insaputa.', creata: new Date(ora - 1 * 3600_000).toISOString() },
    { id: 'prova-2', categoria: 'avviso', etichetta: '', titolo: 'Manutenzione programmata domenica notte', estratto: 'Dalle 02:00 alle 03:00 la sincronizzazione potrebbe essere lenta: i tuoi dati restano al sicuro.',
      testo: 'Aggiorneremo il database. Puoi continuare a studiare: tutto ciò che fai viene salvato sul dispositivo e sincronizzato appena possibile.', creata: new Date(ora - 1 * DAY).toISOString() },
    { id: 'prova-3', categoria: 'novita', etichetta: 'Nuova funzione', titolo: 'Stanze di studio con gli amici', estratto: 'Invita un amico, scegliete ognuno la vostra materia e studiate insieme con un solo Focus.',
      testo: '', creata: new Date(ora - 5 * DAY).toISOString() },
  ];
};

export function useNovita({ attivo = true } = {}) {
  const prova = provaAttiva();
  const [elenco, setElenco] = useState(() => (prova ? esempio() : []));
  const [lette, setLette] = useState(() => new Set());
  const [admin, setAdmin] = useState(prova);
  const [toast, setToast] = useState(null);
  const visti = useRef(null); // null finché non c'è stato il primo controllo: le novità già lì all'apertura non fanno toast

  useEffect(() => {
    if (!attivo || prova || !utente()) return undefined;
    let vivo = true;
    const leggiTutto = async () => {
      if (!visibile()) return;
      try {
        const [n, l, a] = await Promise.all([
          dati('/rest/v1/novita?select=id,categoria,etichetta,titolo,estratto,testo,creata&order=creata.desc&limit=50'),
          dati('/rest/v1/novita_lette?select=novita_id'),
          rpc('sono_admin_novita'),
        ]);
        if (!vivo || !Array.isArray(n)) return;
        const lett = new Set((l ?? []).map((x) => x.novita_id));
        setElenco(n); setLette(lett); setAdmin(a === true);
        if (visti.current) {
          const nuove = daAnnunciare(n, lett, visti.current);
          if (nuove.length) setToast(nuove[0]);
        }
        visti.current = new Set(n.map((x) => x.id));
      } catch { /* senza rete o prima della migrazione: resta quello che c'era */ }
    };
    leggiTutto();
    const t = setInterval(leggiTutto, OGNI_MS);
    document.addEventListener('visibilitychange', leggiTutto);
    window.addEventListener('online', leggiTutto);
    return () => { vivo = false; clearInterval(t); document.removeEventListener('visibilitychange', leggiTutto); window.removeEventListener('online', leggiTutto); };
  }, [attivo, prova]);

  const ordinate = useMemo(() => ordina(elenco), [elenco]);
  const conteggi = useMemo(() => contaNonLette(ordinate, lette), [ordinate, lette]);

  const segnaLetta = useCallback((id) => {
    setLette((p) => new Set(p).add(id));
    if (!prova) dati('/rest/v1/novita_lette?on_conflict=user_id,novita_id', { metodo: 'POST', corpo: { novita_id: id, user_id: utente()?.id }, intestazioni: { Prefer: 'resolution=ignore-duplicates,return=minimal' } }).catch(() => {});
  }, [prova]);

  const segnaTutte = useCallback(() => {
    setLette(new Set(elenco.map((n) => n.id)));
    if (!prova) rpc('segna_tutte_novita_lette').catch(() => {});
  }, [elenco, prova]);

  // ritorna { ok, errore }: il pannello mostra l'errore vicino al pulsante
  const pubblica = useCallback(async (v) => {
    const c = validaNovita(v);
    if (!c.ok) return { ok: false, errore: c.errore };
    const { voce } = c;
    if (prova) { // solo in memoria
      setElenco((p) => [{ id: `prova-${Date.now()}`, ...voce, creata: new Date().toISOString() }, ...p]);
      return { ok: true, errore: null };
    }
    try {
      const id = await rpc('pubblica_novita', { p_categoria: voce.categoria, p_etichetta: voce.etichetta, p_titolo: voce.titolo, p_estratto: voce.estratto, p_testo: voce.testo, p_push: voce.push });
      if (voce.push && typeof id === 'string') dati('/functions/v1/avvisa-novita', { metodo: 'POST', corpo: { novita: id } }).catch(() => {});
      if (typeof id === 'string') { // la mia novità non fa toast a me: l'ho appena scritta
        visti.current?.add(id);
        setElenco((p) => [{ id, ...voce, creata: new Date().toISOString() }, ...p]);
        setLette((p) => new Set(p).add(id));
        rpc('segna_tutte_novita_lette').catch(() => {});
      }
      return { ok: true, errore: null };
    } catch (e) {
      return { ok: false, errore: e?.message?.includes('autorizzato') ? 'Solo l’amministratore può pubblicare' : 'Non sono riuscito a pubblicare: riprova tra poco' };
    }
  }, [prova]);

  return { elenco: ordinate, lette, nonLette: conteggi, admin, toast, chiudiToast: () => setToast(null), segnaLetta, segnaTutte, pubblica };
}
