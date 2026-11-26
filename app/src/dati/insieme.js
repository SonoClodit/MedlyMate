// Studiare insieme nell'app: manda agli amici se sono in Focus (solo stato e inizio, mai l'esame), legge chi degli
// amici sta studiando e gli inviti a studiare ricevuti, ogni 30 secondi con l'app aperta e visibile.
// Il bonus "studio insieme" lo calcola il database (supabase/gioco.sql): qui si legge soltanto.
import { useEffect, useRef, useState } from 'react';
import { presenzaDaSessione } from '@core/insieme.js';
import { dati, utente } from './supabase.js';
import { CHIAVI, leggi, scrivi } from './archivio.js';
import { avvisaAmici } from './notifiche.js';

const OGNI_MS = 30_000;
const rpc = (nome, corpo = {}) => dati(`/rest/v1/rpc/${nome}`, { metodo: 'POST', corpo });

export const invitaAStudiare = (amico) => rpc('invita_a_studiare', { amico });
export const togliInvitoStudio = (id) => dati(`/rest/v1/inviti_studio?id=eq.${id}`, { metodo: 'DELETE' });
const visibile = () => typeof document === 'undefined' || document.visibilityState === 'visible';

// sessione: la sessione Focus aperta (useFocus); attivo: gioco acceso, profilo di gioco e "mostra agli amici" acceso
export function useStudioInsieme({ sessione, attivo, mostra }) {
  const [amici, setAmici] = useState([]); // [{ user_id, nome_utente, stato, inizio }]
  const [inviti, setInviti] = useState([]); // [{ id, da, nome_utente, creato }]
  const [bonus, setBonus] = useState(() => leggi(CHIAVI.giocatore, {})?.bonusInsieme ?? 0);
  const [sessioni, setSessioni] = useState(() => leggi(CHIAVI.giocatore, {})?.sessioniInsieme ?? 0); // per i reparti speciali
  const ultima = useRef('');

  // la mia presenza: subito quando cambia (inizio, pausa, ripresa, fine) e ogni 30 s mentre la sessione è aperta
  const presenza = attivo && mostra ? presenzaDaSessione(sessione) : null;
  const firma = presenza ? `${presenza.stato}|${presenza.inizio}` : '';
  useEffect(() => {
    if (!attivo || !utente()) return undefined;
    const manda = () => {
      if (!visibile() && presenza) return;
      const nuova = presenza && !ultima.current; // una sessione appena aperta: dopo il segno di vita si avvisano gli amici
      rpc('aggiorna_presenza', presenza ? { stato: presenza.stato, inizio: presenza.inizio } : { stato: null, inizio: new Date().toISOString() })
        .then(() => { if (nuova && presenza.stato === 'studio') avvisaAmici(); }).catch(() => {});
      ultima.current = firma;
    };
    if (firma !== ultima.current) manda();
    if (!presenza) return undefined;
    const t = setInterval(manda, OGNI_MS);
    return () => clearInterval(t);
  }, [firma, attivo]); // eslint-disable-line react-hooks/exhaustive-deps

  // gli amici in Focus, gli inviti ricevuti e il bonus: all'apertura, ogni 30 s e quando l'app torna visibile
  useEffect(() => {
    if (!attivo || !utente()) return undefined;
    let vivo = true;
    const leggiTutto = () => {
      if (!visibile()) return;
      rpc('amici_in_studio').then((r) => { if (vivo) setAmici(r ?? []); }).catch(() => {});
      rpc('inviti_studio_per_me').then((r) => { if (vivo) setInviti(r ?? []); }).catch(() => {});
      rpc('mio_bonus_insieme').then((b) => {
        if (!vivo || typeof b !== 'number') return;
        setBonus(b);
        scrivi(CHIAVI.giocatore, { ...leggi(CHIAVI.giocatore, {}), bonusInsieme: b });
      }).catch(() => {});
      rpc('mie_sessioni_insieme').then((n) => {
        if (!vivo || typeof n !== 'number') return;
        setSessioni(n);
        scrivi(CHIAVI.giocatore, { ...leggi(CHIAVI.giocatore, {}), sessioniInsieme: n });
      }).catch(() => {});
    };
    leggiTutto();
    const t = setInterval(leggiTutto, OGNI_MS);
    document.addEventListener('visibilitychange', leggiTutto);
    return () => { vivo = false; clearInterval(t); document.removeEventListener('visibilitychange', leggiTutto); };
  }, [attivo]);

  const scarta = (id) => { setInviti((l) => l.filter((x) => x.id !== id)); togliInvitoStudio(id).catch(() => {}); };
  return { amici, inviti, bonus, sessioni, scarta };
}
