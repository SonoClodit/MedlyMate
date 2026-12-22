// Notifiche programmate: dal piano dello studente (src/core/promemoria.js) all'elenco nel database
// (programma_notifiche, supabase/notifiche.sql), che il server manda all'ora giusta. Si carica solo quando
// l'elenco cambia (firma sul dispositivo) e al massimo ogni 30 secondi; gli orari locali diventano istanti assoluti.
import { useEffect } from 'react';
import { programmaNotifiche } from '@core/promemoria.js';
import { nomeLeggibile } from '@core/testi.js';
import { dati, utente } from './supabase.js';
import { CHIAVI, leggi } from './archivio.js';

const FIRMA = 'medlymate.notificheFirma'; // solo sul dispositivo
const istante = (locale) => new Date(`${locale}:00`).toISOString();

export function useProgrammaNotifiche({ imp, chiave, oggi, attivo, esami, pianificati }) {
  const appelli = leggi(CHIAVI.appelli, {})[chiave] ?? {};
  const ora = new Date();
  const adesso = `${oggi}T${String(ora.getHours()).padStart(2, '0')}:${String(ora.getMinutes()).padStart(2, '0')}`;
  const voci = attivo ? programmaNotifiche({ imp, appelli, chiave, oggi, adesso, nomeDi: nomeLeggibile, esami, pianificati }) : [];
  const firma = attivo ? JSON.stringify(voci.map((v) => [v.chiave, v.quando, v.titolo, v.testo])) : '';
  useEffect(() => {
    if (!attivo || !utente()) return undefined;
    let prima = null;
    try { prima = localStorage.getItem(FIRMA); } catch { /* niente memoria: si carica */ }
    if (prima === firma) return undefined;
    const t = setTimeout(() => {
      dati('/rest/v1/rpc/programma_notifiche', { metodo: 'POST', corpo: { p_voci: voci.slice(0, 80).map((v) => ({ ...v, quando: istante(v.quando) })) } })
        .then(() => { try { localStorage.setItem(FIRMA, firma); } catch { /* si riprova */ } })
        .catch(() => { /* senza rete: alla prossima apertura */ });
    }, 1500);
    return () => clearTimeout(t);
  }, [firma, attivo]); // eslint-disable-line react-hooks/exhaustive-deps
}
