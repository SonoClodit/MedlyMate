// Indicatore di selezione condiviso: un unico elemento che scivola tra le opzioni di un gruppo (layoutId).
// Uso: nel bottone (position: relative) <Indicatore attivo={scelto} gruppo={id} className="bg-azione" /> e il testo in
// <span className="relative">. Con "riduci movimento" passa da un'opzione all'altra senza scivolare.
import { motion, useReducedMotion } from 'motion/react';
import { molle } from '@sistema/movimento.js';

export function Indicatore({ attivo, gruppo, className = '', raggio = 9999 }) {
  const ridotto = useReducedMotion();
  if (!attivo) return null;
  return <motion.span layoutId={gruppo} aria-hidden="true" className={`absolute inset-0 ${className}`} style={{ borderRadius: raggio }} transition={ridotto ? { duration: 0 } : molle.indicatore} />;
}
