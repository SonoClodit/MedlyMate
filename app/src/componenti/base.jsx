// Componenti di base del sistema "Libretto": scheda, pulsanti, anello, barra in tre parti, sigillo.
import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { pressione, durate, curvaUscita, sigillo as varSigillo } from '@sistema/movimento.js';
import { Icona, PERCORSO_MM } from './Icona.jsx';

// Chiusura (X) di fogli, avvisi e pannelli: stesso bersaglio da 44 px, fondo tenue sempre visibile, feedback al tocco.
// tono: 'chiaro' (schede), 'focus' (Focus, scuro), 'azione' (su fondo verde).
const TONI_CHIUDI = {
  chiaro: 'bg-superficie-2 text-testo-2 hover:text-testo',
  focus: 'bg-white/10 text-focus-testo-2 hover:text-focus-testo',
  azione: 'bg-white/15 text-su-azione hover:bg-white/25',
};
export function TastoChiudi({ onClick, etichetta = 'Chiudi', tono = 'chiaro', size = 20, className = '' }) {
  const ridotto = useReducedMotion();
  return (
    <motion.button type="button" onClick={onClick} aria-label={etichetta} whileTap={ridotto ? undefined : { scale: 0.9 }} transition={pressione.transition}
      className={`grid h-11 w-11 shrink-0 place-items-center rounded-full transition-colors ${TONI_CHIUDI[tono]} ${className}`}>
      <Icona nome="chiudi" size={size} />
    </motion.button>
  );
}

export function Scheda({ as: Tag = 'section', className = '', children, ...resto }) {
  return (
    <Tag className={`rounded-scheda p-4 shadow-scheda bg-superficie ${className}`} {...resto}>
      {children}
    </Tag>
  );
}

export function Pulsante({ variante = 'principale', className = '', children, ...resto }) {
  const ridotto = useReducedMotion();
  const stili = {
    principale: 'bg-azione text-su-azione font-bold px-5',
    secondario: 'shadow-[inset_0_0_0_1px_var(--bordo-campo)] text-testo font-semibold px-4',
    testo: 'text-azione font-semibold px-3',
  }[variante];
  return (
    <motion.button type="button" whileTap={ridotto ? undefined : { scale: pressione.scale }} transition={pressione.transition}
      className={`inline-flex ${variante === 'principale' ? 'h-12' : 'h-11'} min-w-11 items-center justify-center gap-2 rounded-full text-[0.95rem] whitespace-nowrap disabled:opacity-50 ${stili} ${className}`} {...resto}>
      {children}
    </motion.button>
  );
}

// Pulsante Salva con conferma: se il salvataggio riesce diventa verde con la spunta ("Salvato") per un attimo,
// poi torna com'era. Se non riesce non si anima: l'errore lo mostra chi lo usa, vicino al campo.
// salva() ritorna true se è andato a buon fine (anche una Promise).
export function PulsanteSalva({ salva, testo = 'Salva', className = '', ...resto }) {
  const ridotto = useReducedMotion();
  const [fatto, setFatto] = useState(false);
  const [inCorso, setInCorso] = useState(false);
  useEffect(() => { if (!fatto) return undefined; const t = setTimeout(() => setFatto(false), 1800); return () => clearTimeout(t); }, [fatto]);
  const premi = async (e) => {
    e?.preventDefault?.();
    if (inCorso) return;
    setInCorso(true);
    const ok = await salva();
    setInCorso(false);
    if (ok) setFatto(true);
  };
  return (
    <motion.button type="submit" onClick={premi} disabled={inCorso} aria-live="polite"
      whileTap={ridotto ? undefined : { scale: pressione.scale }} transition={pressione.transition}
      animate={fatto && !ridotto ? { scale: [1, 1.06, 1] } : { scale: 1 }}
      className={`relative inline-flex h-12 min-w-24 items-center justify-center gap-2 overflow-hidden rounded-full px-4 text-[0.95rem] font-semibold whitespace-nowrap transition-colors duration-300 ${fatto ? 'bg-grafica text-su-azione' : 'bordo-sottile text-testo-2'} ${className}`} {...resto}>
      <AnimatePresence mode="wait" initial={false}>
        {fatto ? (
          <motion.span key="ok" className="inline-flex items-center gap-1.5" initial={ridotto ? { opacity: 0 } : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.28, ease: curvaUscita }}>
            <motion.svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <motion.path d="M5 12.5l4.5 4.5L19 7.5" initial={ridotto ? false : { pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.4, ease: curvaUscita, delay: 0.08 }} />
            </motion.svg>
            Salvato
          </motion.span>
        ) : (
          <motion.span key="riposo" initial={ridotto ? { opacity: 0 } : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.22, ease: curvaUscita }}>
            {inCorso ? 'Salvo…' : testo}
          </motion.span>
        )}
      </AnimatePresence>
    </motion.button>
  );
}

// Anello di progresso: fatto su pianificato. Si anima solo quando il valore cambia.
export function Anello({ valore, totale, size = 88, spessore = 9, colore = 'var(--grafica)', traccia = 'var(--traccia)', children, etichetta }) {
  const ridotto = useReducedMotion();
  const r = 50 - spessore / 2 - 1;
  const c = 2 * Math.PI * r;
  const quota = totale > 0 ? Math.min(1, valore / totale) : 0;
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={etichetta}>
      <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90">
        <circle cx="50" cy="50" r={r} fill="none" stroke={traccia} strokeWidth={spessore} />
        <motion.circle cx="50" cy="50" r={r} fill="none" stroke={colore} strokeWidth={spessore} strokeLinecap="round"
          strokeDasharray={c} initial={false} animate={{ strokeDashoffset: c * (1 - quota), opacity: quota > 0 ? 1 : 0 }}
          transition={{ duration: ridotto ? 0 : durate.progresso, ease: curvaUscita }} />
      </svg>
      <div className="absolute inset-0 grid place-content-center justify-items-center gap-0.5 text-center leading-none">{children}</div>
    </div>
  );
}

// Barra in tre parti: fatto (pieno) + pianificato (tratteggio) + mancante (traccia) = fabbisogno.
export function BarraTreParti({ fatto, pianificato, fabbisogno, etichetta }) {
  const p = (x) => (fabbisogno > 0 ? `${Math.max(0, Math.min(100, (x / fabbisogno) * 100))}%` : '0%');
  return (
    <div className="flex h-1.5 overflow-hidden rounded-full bg-traccia" role="img" aria-label={etichetta}>
      <span className="block h-full bg-grafica" style={{ width: p(fatto) }} />
      <span className="tratteggio block h-full" style={{ width: p(pianificato) }} />
    </div>
  );
}

// Sigillo: monogramma MM in un doppio cerchio, impresso quando le ore di un esame sono coperte.
export function Sigillo({ size = 38, className = '' }) {
  const ridotto = useReducedMotion();
  return (
    <motion.svg viewBox="0 0 64 64" width={size} height={size} className={`text-sigillo ${className}`} role="img" aria-label="Sigillo: ore coperte"
      initial={ridotto ? varSigillo.ridotto : varSigillo.iniziale} animate={ridotto ? varSigillo.ridotto : varSigillo.visibile}>
      <circle cx="32" cy="32" r="29" fill="none" stroke="currentColor" strokeWidth="2.2" />
      <circle cx="32" cy="32" r="24.5" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="1.5 2.5" />
      <svg x="17" y="17" width="30" height="30" viewBox="0 0 256 256"><path fill="currentColor" d={PERCORSO_MM} /></svg>
    </motion.svg>
  );
}

export function Badge({ tono = 'neutro', children }) {
  const stili = {
    neutro: 'bg-superficie-2 text-testo-2',
    verde: 'bg-tenue text-azione',
    recupero: 'text-recupero bordo-sottile',
  }[tono];
  return <span className={`inline-flex h-6 items-center rounded-full px-2.5 text-dettaglio font-bold whitespace-nowrap ${stili}`}>{children}</span>;
}
