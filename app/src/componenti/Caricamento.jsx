// Mentre l'app si carica: il monogramma con un riflesso di luce che lo attraversa e un alone che respira piano,
// come la scialitica che si accende. Dura solo quanto il caricamento vero; con "riduci movimento" resta fermo.
import { useId } from 'react';
import { PERCORSO_MM } from './Icona.jsx';

export function Caricamento() {
  const id = useId().replace(/:/g, '');
  return (
    <main className="grid min-h-dvh place-items-center" aria-busy="true" aria-label="Caricamento">
      <div className="relative grid h-24 w-24 place-items-center">
        <span aria-hidden="true" className="caricamento-alone absolute inset-[-28%] rounded-full" />
        <svg viewBox="0 0 256 256" className="relative h-16 w-16 text-grafica" aria-hidden="true">
          <defs>
            <clipPath id={`mm-${id}`}><path d={PERCORSO_MM} /></clipPath>
            <linearGradient id={`luce-${id}`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0" stopColor="#fff" stopOpacity="0" />
              <stop offset="0.5" stopColor="#fff" stopOpacity="0.75" />
              <stop offset="1" stopColor="#fff" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={PERCORSO_MM} fill="currentColor" />
          <g clipPath={`url(#mm-${id})`}>
            <rect className="caricamento-riflesso" x="-120" y="-20" width="90" height="300" fill={`url(#luce-${id})`} />
          </g>
        </svg>
      </div>
    </main>
  );
}
