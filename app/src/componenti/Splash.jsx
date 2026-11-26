// Animazione del logo all'apertura (design/brand/README.md, circa 2 s): compare MEDLYMATE, le altre lettere
// spariscono, le due M si avvicinano e si fondono nel monogramma, passa un riflesso Emerald/Mint e il logo si
// ferma. Una sola sequenza con ritardi e solo trasformazioni e opacità: il browser la anima fuori dal thread
// principale, così resta fluida mentre sotto si carica l'app. Una volta per sessione; niente con "riduci movimento".
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { PERCORSO_MM } from './Icona.jsx';

const CHIAVE = 'medlymate.splash';
const PAROLA = ['M', 'E', 'D', 'L', 'Y', 'M', 'A', 'T', 'E'];
const curva = [0.23, 1, 0.32, 1];
const DURATA_MS = 2000;

export function useSplash() {
  const ridotto = useReducedMotion();
  const [attivo, setAttivo] = useState(() => {
    try { return !sessionStorage.getItem(CHIAVE); } catch { return false; }
  });
  useEffect(() => { if (attivo) try { sessionStorage.setItem(CHIAVE, '1'); } catch { /* una volta sola */ } }, [attivo]);
  return { attivo: attivo && !ridotto, fine: () => setAttivo(false) };
}

function Logo({ onFine }) {
  const lettere = useRef([]);
  const [spinta, setSpinta] = useState(null); // di quanto si spostano le due M per incontrarsi al centro
  useLayoutEffect(() => {
    const [a, b] = [lettere.current[0], lettere.current[5]].map((el) => el.getBoundingClientRect());
    const centro = (a.left + b.right) / 2;
    // le due M si sovrappongono per un terzo, come nel monogramma
    setSpinta([centro - (a.left + a.width / 2) - a.width * 0.18, centro - (b.left + b.width / 2) + b.width * 0.18]);
  }, []);
  useEffect(() => { const t = setTimeout(onFine, DURATA_MS); return () => clearTimeout(t); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const pronto = spinta !== null;
  return (
    <div className="relative grid h-24 place-items-center">
      <motion.div className="flex items-center font-display text-[2.6rem] font-semibold leading-none tracking-[0.04em]"
        initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: curva }}>
        {PAROLA.map((l, i) => {
          const emme = i === 0 || i === 5;
          const anima = !pronto ? {} : emme
            ? { x: spinta[i === 0 ? 0 : 1], opacity: 0, transition: { x: { delay: 0.45, duration: 0.55, ease: curva }, opacity: { delay: 1.0, duration: 0.3 } } }
            : { opacity: 0, scale: 0.4, transition: { delay: 0.42 + Math.abs(i - 4.5) * 0.03, duration: 0.35, ease: curva } };
          return (
            <motion.span key={i} ref={(el) => { lettere.current[i] = el; }} className={`inline-block ${i >= 5 ? 'text-[#36D995]' : 'text-[#F7F8F5]'}`} animate={anima}>
              {l}
            </motion.span>
          );
        })}
      </motion.div>
      <motion.svg viewBox="0 0 256 256" className="absolute h-24 w-24" initial={{ opacity: 0, scale: 0.86 }}
        animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.95, duration: 0.45, ease: curva }}>
        <defs>
          <clipPath id="sagoma-mm"><path d={PERCORSO_MM} /></clipPath>
          <linearGradient id="banda-riflesso" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#36D995" stopOpacity="0" />
            <stop offset="0.45" stopColor="#36D995" stopOpacity="0.9" />
            <stop offset="0.5" stopColor="#F7F8F5" />
            <stop offset="0.55" stopColor="#36D995" stopOpacity="0.9" />
            <stop offset="1" stopColor="#36D995" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={PERCORSO_MM} fill="#A4E8C4" />
        <g clipPath="url(#sagoma-mm)">
          <motion.rect y="0" width="110" height="256" fill="url(#banda-riflesso)" initial={{ x: -120 }}
            animate={{ x: 280 }} transition={{ delay: 1.3, duration: 0.6, ease: [0.45, 0, 0.25, 1] }} />
        </g>
      </motion.svg>
    </div>
  );
}

export function Splash({ attivo, onFine }) {
  return (
    <AnimatePresence>
      {attivo && (
        <motion.div key="splash" aria-hidden="true" className="fixed inset-0 z-[100] grid place-items-center bg-[#10271F]"
          initial={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.35, ease: curva } }}>
          <Logo onFine={onFine} />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
