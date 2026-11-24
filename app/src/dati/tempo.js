// Oggi e ora locali. ?oggi=AAAA-MM-GG e ?ora=HH:MM servono solo per provare un giorno preciso (come nell'app attuale).
import { useEffect, useState } from 'react';

const due = (n) => String(n).padStart(2, '0');
const parametri = () => new URLSearchParams(location.search);

export function oggiLocale(d = new Date()) {
  const p = parametri().get('oggi');
  if (p && /^\d{4}-\d{2}-\d{2}$/.test(p)) return p;
  return `${d.getFullYear()}-${due(d.getMonth() + 1)}-${due(d.getDate())}`;
}

export function oraLocale(d = new Date()) {
  const p = parametri().get('ora')?.match(/^(\d{1,2}):(\d{2})$/);
  if (p) return Number(p[1]) * 60 + Number(p[2]);
  return d.getHours() * 60 + d.getMinutes();
}

// Ridisegna allo scoccare di ogni minuto (giornata) o di ogni secondo (timer di Focus).
export function useOrologio(passoMs = 60_000) {
  const [ora, setOra] = useState(() => Date.now());
  useEffect(() => {
    let t;
    const giro = () => {
      setOra(Date.now());
      t = setTimeout(giro, passoMs - (Date.now() % passoMs) + 5);
    };
    t = setTimeout(giro, passoMs - (Date.now() % passoMs) + 5);
    const visibile = () => { if (document.visibilityState === 'visible') setOra(Date.now()); };
    document.addEventListener('visibilitychange', visibile);
    return () => { clearTimeout(t); document.removeEventListener('visibilitychange', visibile); };
  }, [passoMs]);
  return ora;
}
