// Un solo messaggio di esito per tutta l'app: "Costruito", "Appello aggiunto", "Amicizia accettata"…
// Compare in basso (sopra la barra), resta 3 secondi e si sostituisce se ne arriva un altro.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { molle } from '@sistema/movimento.js';
import { Icona } from './Icona.jsx';

const DURATA_MS = 3000;
const Contesto = createContext(() => {});

export function AvvisoProvider({ children }) {
  const [avviso, setAvviso] = useState(null); // { id, testo, tono }
  const timer = useRef(null);
  const mostra = useCallback((testo, tono = 'ok') => {
    if (!testo) return;
    clearTimeout(timer.current);
    setAvviso({ id: Date.now() + Math.random(), testo, tono });
    timer.current = setTimeout(() => setAvviso(null), DURATA_MS);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);
  const valore = useMemo(() => mostra, [mostra]);
  return (
    <Contesto.Provider value={valore}>
      {children}
      <Avviso avviso={avviso} />
    </Contesto.Provider>
  );
}

// Restituisce la funzione per mostrare un messaggio: mostra(testo) oppure mostra(testo, 'errore')
export const useAvviso = () => useContext(Contesto);

function Avviso({ avviso }) {
  const ridotto = useReducedMotion();
  return (
    <AnimatePresence>
      {avviso && (
        <motion.p key={avviso.id} role={avviso.tono === 'errore' ? 'alert' : 'status'} aria-live="polite"
          initial={ridotto ? { opacity: 0 } : { opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.16 } }} transition={molle.foglio}
          className="pointer-events-none fixed inset-x-4 bottom-[calc(96px+env(safe-area-inset-bottom))] z-[45] mx-auto flex max-w-[400px] items-center gap-2 rounded-full bg-superficie px-4 py-3 text-[0.92rem] font-bold text-testo shadow-scheda bordo-sottile desktop:bottom-8">
          <Icona nome={avviso.tono === 'errore' ? 'avviso' : 'spunta'} size={18} className={`shrink-0 ${avviso.tono === 'errore' ? 'text-recupero' : 'text-grafica'}`} />
          <span>{avviso.testo}</span>
        </motion.p>
      )}
    </AnimatePresence>
  );
}
