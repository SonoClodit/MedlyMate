// Anteprima 3D di un reparto nel negozio (caricata a parte, come l'ospedale).
import { useEffect, useRef } from 'react';
import { useReducedMotion } from 'motion/react';
import { creaAnteprima } from './scena.js';

export default function Anteprima3D({ reparto, etichetta }) {
  const box = useRef(null);
  const scena = useRef(null);
  const ridotto = useReducedMotion();
  useEffect(() => {
    try { scena.current = creaAnteprima(box.current, { ridotto }); } catch { /* senza WebGL resta il testo */ }
    return () => { scena.current?.distruggi(); scena.current = null; };
  }, [ridotto]);
  useEffect(() => { if (reparto) scena.current?.mostra(reparto); }, [reparto, ridotto]);
  return <div ref={box} role="img" aria-label={etichetta} className="h-full w-full" />;
}
