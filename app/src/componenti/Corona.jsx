// Corona d'alloro: una foglia per ogni insegnamento del corso (tutti gli anni). Le foglie degli esami superati sono
// d'oro e crescono dal basso, alternando i due rami; le altre sono solo un contorno. Le foglie nuove (rispetto
// all'ultima volta che lo studente l'ha vista su questo dispositivo) spuntano una dopo l'altra.
import { useEffect, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { curvaUscita } from '@sistema/movimento.js';

const CHIAVE = 'medlymate.corona'; // foglie già viste su questo dispositivo
const leggiViste = () => { try { return Number(localStorage.getItem(CHIAVE)) || 0; } catch { return 0; } };
const scriviViste = (n) => { try { localStorage.setItem(CHIAVE, String(n)); } catch { /* memoria non disponibile */ } };

const C = 100; const R = 70;
const FOGLIA = 'M0 0 C 5.5 -4 5.5 -11 0 -16 C -5.5 -11 -5.5 -4 0 0 Z';
const gradi = (r) => (r * 180) / Math.PI;

// posizione e rotazione della foglia k (dal basso) su un ramo di n foglie; lato -1 sinistra, +1 destra
function posa(k, n, lato) {
  const t = n > 1 ? k / (n - 1) : 0;
  const theta = ((180 - 18 - t * 140) * Math.PI) / 180; // da 162° (in basso) a 22° (in alto), misurato dall'alto
  const esterno = k % 2 === 0;
  const r = R + (esterno ? 5 : -5);
  const x = C + lato * r * Math.sin(theta);
  const y = C - r * Math.cos(theta);
  // la foglia punta verso l'alto lungo il ramo, inclinata di 28° verso l'esterno o l'interno
  const tangente = lato > 0 ? gradi(theta) - 90 : 90 - gradi(theta);
  const ruota = tangente + (esterno ? 28 : -28) * lato;
  return { x, y, ruota };
}

export function Corona({ totale, superati, size = 168, children }) {
  const ridotto = useReducedMotion();
  const [viste] = useState(leggiViste);
  useEffect(() => { scriviViste(superati); }, [superati]);
  const foglie = useMemo(() => {
    const sinistra = Math.ceil(totale / 2); const destra = Math.floor(totale / 2);
    return Array.from({ length: totale }, (_, i) => {
      const lato = i % 2 === 0 ? -1 : 1;
      const k = Math.floor(i / 2);
      return { i, ...posa(k, lato < 0 ? sinistra : destra, lato) };
    });
  }, [totale]);
  const arco = (lato) => {
    const a = (162 * Math.PI) / 180; const b = (22 * Math.PI) / 180;
    return `M ${C + lato * R * Math.sin(a)} ${C - R * Math.cos(a)} A ${R} ${R} 0 0 ${lato > 0 ? 0 : 1} ${C + lato * R * Math.sin(b)} ${C - R * Math.cos(b)}`;
  };
  return (
    <div className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg viewBox="0 0 200 200" width={size} height={size} className="absolute inset-0" role="img"
        aria-label={`Corona d’alloro: ${superati} ${superati === 1 ? 'esame superato' : 'esami superati'} su ${totale}`}>
        <path d={arco(-1)} fill="none" stroke="var(--traccia)" strokeWidth="1.5" strokeLinecap="round" />
        <path d={arco(1)} fill="none" stroke="var(--traccia)" strokeWidth="1.5" strokeLinecap="round" />
        {foglie.map((f) => {
          const oro = f.i < superati;
          const nuova = oro && f.i >= viste && !ridotto;
          return (
            <g key={f.i} transform={`translate(${f.x.toFixed(2)} ${f.y.toFixed(2)}) rotate(${f.ruota.toFixed(1)})`}>
              <motion.path d={FOGLIA}
                fill={oro ? 'var(--sigillo)' : 'none'} stroke={oro ? 'var(--sigillo)' : 'var(--testo-3)'} strokeOpacity={oro ? 1 : 0.4} strokeWidth="1.3" strokeLinejoin="round"
                initial={nuova ? { scale: 0, opacity: 0 } : false} animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.55, ease: curvaUscita, delay: nuova ? 0.25 + (f.i - viste) * 0.12 : 0 }} />
              {oro && <path d="M0 -1 L0 -13" stroke="var(--superficie)" strokeOpacity="0.55" strokeWidth="0.8" strokeLinecap="round" />}
            </g>
          );
        })}
        {/* i due rami si incrociano in basso */}
        <path d="M80 166 L112 180 M120 166 L88 180" fill="none" stroke="var(--sigillo)" strokeWidth="2" strokeLinecap="round" />
      </svg>
      <div className="relative grid place-items-center text-center">{children}</div>
    </div>
  );
}
