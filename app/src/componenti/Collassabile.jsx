// Contenuto che compare e scompare sotto un titolo (le sezioni di Esami con la freccia): l'altezza si anima, il resto della
// pagina scorre di conseguenza. Con "riduci movimento" compare senza movimento.
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { curvaUscita } from '@sistema/movimento.js';

export function Collassabile({ aperto, id, className = '', children }) {
  const ridotto = useReducedMotion();
  const t = ridotto ? { duration: 0 } : { duration: 0.3, ease: curvaUscita };
  return (
    <AnimatePresence initial={false}>
      {aperto && (
        <motion.div key="corpo" id={id} initial={{ height: 0, opacity: 0, overflow: 'hidden' }} animate={{ height: 'auto', opacity: 1, transitionEnd: { overflow: 'visible' } }}
          exit={{ height: 0, opacity: 0, overflow: 'hidden' }} transition={t}>
          <div className={className}>{children}</div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
