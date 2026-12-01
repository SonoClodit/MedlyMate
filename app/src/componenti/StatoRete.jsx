// Senza rete l'app continua a funzionare (i dati stanno sul dispositivo e si uniscono al ritorno), ma prima non lo
// diceva: chi studiava in aula senza segnale non sapeva se il lavoro fosse al sicuro.
import { useEffect, useState } from 'react';
import { Icona } from './Icona.jsx';

export function useOnline() {
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine !== false));
  useEffect(() => {
    const su = () => setOnline(true), giu = () => setOnline(false);
    window.addEventListener('online', su); window.addEventListener('offline', giu);
    return () => { window.removeEventListener('online', su); window.removeEventListener('offline', giu); };
  }, []);
  return online;
}

export function StatoRete() {
  const online = useOnline();
  if (online) return null;
  return (
    <p role="status" className="gutter mx-auto mb-2 flex max-w-[1080px] items-start gap-2 rounded-riga bg-tenue p-3 text-[0.9rem] text-testo-2">
      <Icona nome="info" size={18} className="mt-0.5 shrink-0" />
      <span><b className="text-testo">Sei senza rete.</b> Puoi continuare: lo studio resta sul dispositivo e si salva online appena torna il collegamento.</span>
    </p>
  );
}
