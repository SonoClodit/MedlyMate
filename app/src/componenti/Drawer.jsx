// Pannello laterale da destra (Drawer, 460 px) e finestra centrata (Modale). Stesse regole dei fogli: Esc e tocco sullo
// scrim chiudono, Tab resta dentro, la pagina dietro non scorre e il fuoco torna al controllo che l'aveva aperto.
// Con "riduci movimento" niente scorrimento: solo dissolvenza.
import { useEffect, useRef } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { molle, curvaIos, curvaUscita } from '@sistema/movimento.js';
import { TastoChiudi } from './base.jsx';
import { useBloccaPagina } from './bloccoPagina.js';

export function usaPannello(onChiudi) {
  const pannello = useRef(null);
  const chiudi = useRef(onChiudi);
  chiudi.current = onChiudi;
  useBloccaPagina();
  useEffect(() => {
    const prima = document.activeElement;
    pannello.current?.focus({ preventScroll: true });
    const esc = (e) => { if (e.key === 'Escape') chiudi.current?.(); };
    const tab = (e) => {
      if (e.key !== 'Tab' || !pannello.current) return;
      const el = [...pannello.current.querySelectorAll('a[href],button,input,select,textarea,summary,[tabindex]:not([tabindex="-1"])')].filter((x) => !x.disabled && x.offsetParent !== null);
      if (!el.length) { e.preventDefault(); pannello.current.focus(); return; }
      const att = document.activeElement, dentro = pannello.current.contains(att) && att !== pannello.current;
      if (e.shiftKey && (!dentro || att === el[0])) { e.preventDefault(); el[el.length - 1].focus(); }
      else if (!e.shiftKey && (!dentro || att === el[el.length - 1])) { e.preventDefault(); el[0].focus(); }
    };
    document.addEventListener('keydown', esc);
    document.addEventListener('keydown', tab);
    return () => { document.removeEventListener('keydown', esc); document.removeEventListener('keydown', tab); prima?.focus?.({ preventScroll: true }); };
  }, []);
  return pannello;
}

// corpo scorrevole + piede fisso. `piede` resta sempre visibile in fondo.
export function Drawer({ titolo, sottotitolo, soprattitolo, onChiudi, children, piede }) {
  const ridotto = useReducedMotion();
  const pannello = usaPannello(onChiudi);
  return (
    <motion.div className="fixed inset-0 z-40 overflow-hidden overscroll-contain bg-black/40" initial={{ opacity: 0 }} animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.18 } }} transition={{ duration: 0.22 }} onClick={onChiudi}>
      <motion.aside ref={pannello} tabIndex={-1} role="dialog" aria-modal="true" aria-label={titolo} onClick={(e) => e.stopPropagation()}
        initial={ridotto ? { opacity: 0 } : { x: '100%' }} animate={ridotto ? { opacity: 1 } : { x: 0 }}
        exit={ridotto ? { opacity: 0, transition: { duration: 0.12 } } : { x: '100%', transition: { duration: 0.24, ease: curvaIos } }}
        transition={molle.foglio}
        className="absolute inset-y-0 right-0 flex w-full max-w-[460px] flex-col bg-superficie text-testo shadow-[-12px_0_40px_-12px_rgba(0,0,0,0.35)] outline-none">
        <header className="flex shrink-0 items-start justify-between gap-3 border-b border-linea px-5 pb-4 pt-5">
          <div className="grid min-w-0 gap-1">
            {soprattitolo && <p className="text-dettaglio font-semibold text-testo-3">{soprattitolo}</p>}
            <h2 className="text-[1.5rem] font-[700] leading-tight">{titolo}</h2>
            {sottotitolo && <p className="text-dettaglio font-semibold text-testo-3 numeri">{sottotitolo}</p>}
          </div>
          <TastoChiudi onClick={onChiudi} className="-mr-2 -mt-1 bg-superficie-2" />
        </header>
        <div className="min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain px-5 py-4">{children}</div>
        {piede && <footer className="shrink-0 border-t border-linea bg-superficie px-5 pb-[max(16px,env(safe-area-inset-bottom))] pt-3">{piede}</footer>}
      </motion.aside>
    </motion.div>
  );
}

export function Modale({ titolo, onChiudi, children }) {
  const ridotto = useReducedMotion();
  const pannello = usaPannello(onChiudi);
  return (
    <motion.div className="fixed inset-0 z-40 grid place-items-center overscroll-contain bg-black/40 p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.16 } }} transition={{ duration: 0.2 }} onClick={onChiudi}>
      <motion.div ref={pannello} tabIndex={-1} role="dialog" aria-modal="true" aria-label={titolo} onClick={(e) => e.stopPropagation()}
        initial={ridotto ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 8 }} animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={ridotto ? { opacity: 0 } : { opacity: 0, scale: 0.98, transition: { duration: 0.16, ease: curvaUscita } }} transition={molle.foglio}
        className="grid max-h-[88dvh] w-full max-w-[480px] content-start gap-4 overflow-y-auto overscroll-contain rounded-[28px] bg-superficie p-5 text-testo shadow-scheda outline-none">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sezione font-[650]">{titolo}</h2>
          <TastoChiudi onClick={onChiudi} />
        </div>
        {children}
      </motion.div>
    </motion.div>
  );
}
