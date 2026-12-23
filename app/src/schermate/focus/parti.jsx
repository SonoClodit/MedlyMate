// Pezzi comuni dell'ambiente Focus: marchio, pulsanti, foglio scuro, conferma, formati del tempo.
import { useBloccaPagina } from '../../componenti/bloccoPagina.js';
import { useEffect, useRef } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { orario } from '@core/testi.js';
import { molle, curvaUscita } from '@sistema/movimento.js';
import { Icona, Monogramma } from '../../componenti/Icona.jsx';
import { TastoChiudi } from '../../componenti/base.jsx';

const due = (n) => String(n).padStart(2, '0');

// 25:04 sotto l'ora, 1:25:04 da un'ora in su.
export function cronometro(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  return h ? `${h}:${due(Math.floor((s % 3600) / 60))}:${due(s % 60)}` : `${due(Math.floor(s / 60))}:${due(s % 60)}`;
}
export const oraDi = (ms) => { const d = new Date(ms); return orario(d.getHours() * 60 + d.getMinutes()); };

export function MarchioFocus({ piccolo = false }) {
  return (
    <span className="inline-flex items-center gap-2 text-focus-testo">
      <Monogramma size={piccolo ? 20 : 24} className="text-focus-accento" />
      <span className={`${piccolo ? 'text-[0.78rem]' : 'text-[0.85rem]'} whitespace-nowrap font-semibold tracking-[0.08em]`}>
        <span className={piccolo ? 'hidden tablet:inline' : ''}>MEDLY<span className="text-focus-accento">MATE</span> </span><span className="font-medium text-focus-testo-2">FOCUS</span>
      </span>
    </span>
  );
}

// Pulsante principale di Focus (Mint su scuro) e secondari a contorno.
export function FPulsante({ variante = 'principale', className = '', children, ...resto }) {
  const stili = {
    principale: 'bg-focus-accento text-[#0B1511] font-bold shadow-[inset_0_1px_0_rgba(255,255,255,0.45),0_12px_26px_-12px_rgba(0,0,0,0.85)]', // emerge con un'ombra, senza alone colorato
    secondario: 'text-focus-testo font-semibold shadow-[inset_0_0_0_1px_var(--focus-linea)] hover:bg-white/5',
    testo: 'text-focus-testo-2 font-semibold hover:text-focus-testo',
  }[variante];
  return (
    <button type="button" className={`focus-premi inline-flex h-12 min-w-11 items-center justify-center gap-2 rounded-full px-5 text-[0.95rem] disabled:opacity-50 ${stili} ${className}`} {...resto}>
      {children}
    </button>
  );
}

export function TastoTondo({ etichetta, onClick, grande = false, attivo = false, avviso = false, children, sotto }) {
  return (
    <div className="grid justify-items-center gap-2">
      <div className="grid h-[84px] place-items-center">
      <button type="button" onClick={onClick} aria-label={etichetta}
        className={`focus-premi grid place-items-center rounded-full transition-colors duration-300 ${grande
          ? `h-[84px] w-[84px] ${attivo ? 'bg-focus-accento text-[#0B1511] shadow-[0_16px_40px_-14px_rgba(54,217,149,0.7)]' : 'bg-focus-testo text-[#0B1511]'}`
          : avviso ? 'h-14 w-14 bg-[#EE9677] text-[#0B1511]' : 'h-14 w-14 bg-[var(--focus-tasto)] text-focus-testo shadow-[inset_0_0_0_1px_var(--focus-linea)] hover:bg-white/10'}`}>
        {children}
      </button>
      </div>
      {sotto && <span aria-live="polite" className={`text-[0.75rem] font-semibold ${avviso ? 'text-[#EE9677]' : 'text-focus-testo-2'}`}>{sotto}</span>}
    </div>
  );
}

// Foglio dal basso su telefono, pannello centrato da tablet in su. Esc e tocco fuori chiudono; il fuoco torna al pulsante.
export function FoglioScuro({ titolo, onChiudi, children, largo = false }) {
  const ridotto = useReducedMotion();
  const pannello = useRef(null);
  const chiudi = useRef(onChiudi);
  chiudi.current = onChiudi;
  useBloccaPagina();
  useEffect(() => {
    const prima = document.activeElement;
    pannello.current?.focus({ preventScroll: true }); // senza scorrere: se no l'entrata del foglio salta
    const esc = (e) => { if (e.key === 'Escape') chiudi.current(); };
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('keydown', esc); prima?.focus?.(); };
  }, []);
  return (
    <motion.div className="fixed inset-0 z-50 grid items-end overflow-hidden overscroll-contain bg-black/55 tablet:items-center tablet:p-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.18 } }} onClick={onChiudi}>
      <motion.div ref={pannello} tabIndex={-1} role="dialog" aria-modal="true" aria-label={titolo} onClick={(e) => e.stopPropagation()}
        initial={ridotto ? { opacity: 0 } : { y: '100%' }} animate={ridotto ? { opacity: 1 } : { y: 0 }}
        exit={ridotto ? { opacity: 0 } : { y: '100%', transition: { duration: 0.22, ease: curvaUscita } }} transition={molle.foglio}
        className={`mx-auto grid max-h-[86dvh] w-full ${largo ? 'max-w-[640px]' : 'max-w-[520px]'} content-start touch-pan-y gap-4 overflow-y-auto overscroll-contain rounded-t-[28px] bg-focus-superficie p-5 pb-[max(20px,env(safe-area-inset-bottom))] text-focus-testo shadow-[inset_0_0_0_1px_var(--focus-linea)] outline-none tablet:rounded-foglio`}>
        <div className="mx-auto h-1 w-10 rounded-full bg-white/15 tablet:hidden" aria-hidden="true" />
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sezione font-[650]">{titolo}</h2>
          <TastoChiudi onClick={onChiudi} tono="focus" />
        </div>
        {children}
      </motion.div>
    </motion.div>
  );
}

// Dialogo di conferma centrato (modale: resta al centro, scala leggera).
// basso: in fondo allo schermo, con il velo più chiaro, così dietro si vedono quadrante e luce
export function Conferma({ titolo, children, onSi, onNo, onEsc = onNo ?? onSi, si, no, pericolo = false, basso = false }) {
  const ridotto = useReducedMotion();
  const pannello = useRef(null);
  const esci = useRef(onEsc);
  esci.current = onEsc;
  useEffect(() => { // solo all'apertura: i ridisegni (l'orologio) non devono spostare il fuoco
    const prima = document.activeElement;
    pannello.current?.querySelector('[data-azioni] button')?.focus();
    const esc = (e) => { if (e.key === 'Escape') esci.current(); };
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('keydown', esc); prima?.focus?.(); };
  }, []);
  return (
    <motion.div className={`fixed inset-0 z-50 grid justify-items-center p-4 ${basso ? 'items-end bg-black/35 pb-[max(16px,env(safe-area-inset-bottom))]' : 'items-center bg-black/60'}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.15 } }}>
      <motion.div ref={pannello} role="alertdialog" aria-modal="true" aria-labelledby="conferma-titolo"
        initial={ridotto ? { opacity: 0 } : { opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: ridotto ? 1 : 0.98 }}
        transition={{ duration: 0.22, ease: curvaUscita }}
        className="focus-scheda grid w-full max-w-[420px] gap-4 rounded-foglio p-6 text-focus-testo">
        <h2 id="conferma-titolo" className="text-sezione font-[650]">{titolo}</h2>
        <div className="text-[0.95rem] text-focus-testo-2">{children}</div>
        <div className="grid gap-2" data-azioni>
          <FPulsante className={`!h-auto min-h-12 py-2 text-center ${pericolo ? '!bg-[#EE9677]' : ''}`} onClick={onSi}>{si}</FPulsante>
          {no && <FPulsante variante="testo" onClick={onNo}>{no}</FPulsante>}
        </div>
      </motion.div>
    </motion.div>
  );
}

// Avviso breve in alto (salvataggio, cambio attività), annunciato ai lettori di schermo.
export function Avviso({ testo }) {
  return (
    <motion.p role="status" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8, transition: { duration: 0.16 } }}
      transition={{ duration: 0.24, ease: curvaUscita }}
      className="focus-vetro pointer-events-none fixed bottom-[max(24px,calc(env(safe-area-inset-bottom)+12px))] left-1/2 z-50 w-max max-w-[calc(100vw-32px)] -translate-x-1/2 rounded-full px-4 py-2.5 text-center text-[0.88rem] font-semibold text-focus-testo">
      {testo}
    </motion.p>
  );
}

// Uscita da Focus, ben visibile: pillola piena con icona e testo. La sessione aperta continua in background.
export function TastoEsci({ onClick, sessione = false }) {
  return (
    <button type="button" onClick={onClick} aria-label={sessione ? 'Esci da Focus, la sessione continua' : 'Esci da Focus'}
      className="focus-premi inline-flex h-11 shrink-0 items-center gap-2 rounded-full bg-focus-elevata pl-3 pr-4 text-[0.9rem] font-bold text-focus-testo shadow-[inset_0_0_0_1px_rgba(247,248,245,0.22),0_8px_20px_-10px_rgba(0,0,0,0.8)] transition-colors hover:bg-[#24402F]">
      <Icona nome="indietro" size={18} className="text-focus-accento" />
      <span>Esci<span className="hidden tablet:inline"> da Focus</span></span>
      {sessione && <span className="hidden text-[0.78rem] font-semibold text-focus-testo-2 tablet:inline">· la sessione continua</span>}
    </button>
  );
}
