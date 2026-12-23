// MedlyPoints: la Moneta MM (il monogramma del marchio coniato su una moneta d'oro) e il saldo che conta.
import { useEffect, useId, useRef, useState } from 'react';
import { animate, useReducedMotion } from 'motion/react';
import { curvaUscita } from '@sistema/movimento.js';
import { PERCORSO_MM } from './Icona.jsx';

export function Moneta({ size = 20, className = '' }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} className={className} aria-hidden="true">
      <defs>
        <radialGradient id={`oro-${id}`} cx="35%" cy="30%" r="75%">
          <stop offset="0" stopColor="#FFE29A" /><stop offset="0.55" stopColor="#F0B94A" /><stop offset="1" stopColor="#B57A12" />
        </radialGradient>
      </defs>
      <circle cx="20" cy="20" r="18.5" fill={`url(#oro-${id})`} />
      <circle cx="20" cy="20" r="15" fill="none" stroke="#8A5A00" strokeOpacity="0.5" strokeWidth="1.1" />
      <svg x="9" y="9" width="22" height="22" viewBox="0 0 256 256"><path fill="#6B4400" d={PERCORSO_MM} /></svg>
    </svg>
  );
}

const formato = (n) => Math.round(n).toLocaleString('it-IT');

// Numero che scorre verso il nuovo valore (solo quando cambia mentre si guarda).
export function Contatore({ valore, className = '' }) {
  const ridotto = useReducedMotion();
  const [mostrato, setMostrato] = useState(valore);
  const prima = useRef(valore);
  useEffect(() => {
    if (ridotto || prima.current === valore) { setMostrato(valore); prima.current = valore; return undefined; }
    const c = animate(prima.current, valore, { duration: 0.65, ease: curvaUscita, onUpdate: setMostrato });
    prima.current = valore;
    return () => c.stop();
  }, [valore, ridotto]);
  return <span className={`numeri ${className}`}>{formato(mostrato)}</span>;
}

// Il saldo nella testata: moneta e numero, dentro una pillola che porta al negozio.
export function Saldo({ valore, href = '#ospedale-costruisci', scuro = false, compatto = false }) {
  return (
    <a href={href} aria-label={`${formato(valore)} MedlyPoints: apri Costruisci`}
      className={`inline-flex items-center rounded-full font-display font-bold no-underline ${compatto ? "relative h-9 gap-1.5 pl-1 pr-3 text-[0.95rem] before:absolute before:-inset-1 before:content-['']" : 'h-11 gap-2 pl-1.5 pr-3.5 text-[1rem]'} ${scuro ? 'bg-black/30 text-moneta' : 'bg-superficie-2 text-moneta-testo'}`}>
      <Moneta size={compatto ? 26 : 30} />
      <Contatore valore={valore} />
    </a>
  );
}
