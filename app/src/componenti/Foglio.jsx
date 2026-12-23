// Foglio dal basso (telefono) che su iPad e desktop diventa un pannello centrato. Esc e tocco fuori chiudono.
// Senza onChiudi il foglio non si chiude da solo (niente X, Esc o tocco fuori): si esce solo con le sue azioni.
import { useEffect, useRef } from 'react';
import { motion, useDragControls, useReducedMotion } from 'motion/react';
import { molle, curvaIos } from '@sistema/movimento.js';
import { TastoChiudi } from './base.jsx';
import { useBloccaPagina } from './bloccoPagina.js';

export function Foglio({ titolo, onChiudi, children }) {
  const ridotto = useReducedMotion();
  const pannello = useRef(null);
  const trascina = useDragControls(); // si trascina dall'intestazione: il contenuto scorre ancora
  const chiudi = useRef(onChiudi);
  chiudi.current = onChiudi;
  useBloccaPagina();
  // All'apertura il fuoco va al foglio; alla chiusura torna al controllo che l'aveva aperto.
  useEffect(() => {
    const prima = document.activeElement;
    pannello.current?.focus({ preventScroll: true }); // senza scorrere: se no l'entrata del foglio salta
    const esc = (e) => { if (e.key === 'Escape') chiudi.current?.(); };
    // Tab resta dentro il foglio: senza, dal foglio si finiva nei controlli della pagina dietro.
    const tab = (e) => {
      if (e.key !== 'Tab' || !pannello.current) return;
      const el = [...pannello.current.querySelectorAll('a[href],button,input,select,textarea,[tabindex]:not([tabindex="-1"])')].filter((x) => !x.disabled && x.offsetParent !== null);
      if (!el.length) { e.preventDefault(); pannello.current.focus(); return; }
      const att = document.activeElement, dentro = pannello.current.contains(att) && att !== pannello.current;
      if (e.shiftKey && (!dentro || att === el[0])) { e.preventDefault(); el[el.length - 1].focus(); }
      else if (!e.shiftKey && (!dentro || att === el[el.length - 1])) { e.preventDefault(); el[0].focus(); }
    };
    document.addEventListener('keydown', esc);
    document.addEventListener('keydown', tab);
    return () => { document.removeEventListener('keydown', esc); document.removeEventListener('keydown', tab); prima?.focus?.({ preventScroll: true }); };
  }, []);
  return (
    <motion.div className="fixed inset-0 z-40 grid items-end overflow-hidden overscroll-contain bg-black/40 tablet:items-center tablet:p-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.2 } }} transition={{ duration: 0.25 }} onClick={onChiudi}>
      <motion.div ref={pannello} tabIndex={-1} role="dialog" aria-modal="true" aria-label={titolo} onClick={(e) => e.stopPropagation()}
        drag={!ridotto && onChiudi ? 'y' : false} dragListener={false} dragControls={trascina} dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 0.5 }}
        onDragEnd={(_, i) => { if (i.offset.y > 100 || i.velocity.y > 500) onChiudi?.(); }}
        initial={ridotto ? { opacity: 0 } : { y: '100%' }} animate={ridotto ? { opacity: 1 } : { y: 0 }} exit={ridotto ? { opacity: 0, transition: { duration: 0.12 } } : { y: '100%', transition: { duration: 0.26, ease: curvaIos } }} transition={molle.foglio}
        className="mx-auto grid max-h-[85dvh] w-full max-w-[560px] touch-pan-y gap-3 overflow-y-auto overscroll-contain rounded-t-[28px] bg-superficie p-5 pb-[max(20px,env(safe-area-inset-bottom))] text-testo shadow-scheda outline-none tablet:rounded-foglio">
        <div className="flex touch-none items-center justify-between gap-3" onPointerDown={(e) => { if (!ridotto && onChiudi) trascina.start(e); }}>
          <h2 className="text-sezione font-[650]">{titolo}</h2>
          {onChiudi && <TastoChiudi onClick={onChiudi} />}
        </div>
        {children}
      </motion.div>
    </motion.div>
  );
}
