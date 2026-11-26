// Appelli condivisi con gli amici dello stesso corso e anno (supabase/gioco.sql, condividi_appelli e appelli_amici).
// Solo con il profilo di gioco e l'interruttore acceso: chi condivide le sue date vede quelle degli amici.
import { useEffect, useState } from 'react';
import { vociDaCondividere } from '@core/appelliamici.js';
import { dati, utente } from './supabase.js';
import { CHIAVI, leggi } from './archivio.js';

const rpc = (nome, corpo) => dati(`/rest/v1/rpc/${nome}`, { metodo: 'POST', corpo });
const ULTIMA = 'medlymate.appelliCondivisi'; // ultima versione mandata da questo dispositivo
const ultima = () => { try { return localStorage.getItem(ULTIMA) ?? ''; } catch { return ''; } };
const segna = (v) => { try { localStorage.setItem(ULTIMA, v); } catch { /* si rimanda */ } };

export const puoCondividere = (imp) => imp?.gamification !== false && Boolean(leggi(CHIAVI.giocatore, {})?.profilo);

export function useAppelliAmici({ imp, chiave, oggi }) {
  const [remoti, setRemoti] = useState([]);
  const attivo = puoCondividere(imp) && Boolean(utente());
  const condividi = attivo && imp.condividiAppelli === true;
  const voci = condividi ? vociDaCondividere(leggi(CHIAVI.appelli, {})[chiave] ?? {}, oggi) : null;
  const firma = `${chiave}|${JSON.stringify(voci)}`;

  // le mie date: 1,5 s dopo un cambio, solo se diverse dall'ultima volta (spento = si tolgono)
  useEffect(() => {
    if (!attivo || firma === ultima()) return undefined;
    if (!condividi && !ultima().startsWith(`${chiave}|[`)) return undefined; // mai condiviso: niente da togliere
    const t = setTimeout(() => {
      rpc('condividi_appelli', { p_corso: imp.corso, p_anno: imp.anno, p_voci: voci }).then(() => segna(firma)).catch(() => {});
    }, 1500);
    return () => clearTimeout(t);
  }, [firma, attivo]); // eslint-disable-line react-hooks/exhaustive-deps

  // le date degli amici
  useEffect(() => {
    if (!condividi) { setRemoti([]); return undefined; }
    let vivo = true;
    rpc('appelli_amici', { p_corso: imp.corso, p_anno: imp.anno }).then((r) => { if (vivo) setRemoti(r ?? []); }).catch(() => {});
    return () => { vivo = false; };
  }, [condividi, chiave]); // eslint-disable-line react-hooks/exhaustive-deps

  return { attivo, condividi, remoti };
}
