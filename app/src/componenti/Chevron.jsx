// Freccia di una sezione comprimibile: gira con la stessa molla del contenuto che si apre o si chiude.
import { motion, useReducedMotion } from 'motion/react';
import { molle } from '@sistema/movimento.js';
import { Icona } from './Icona.jsx';

export function Chevron({ aperto, size = 16, className = '' }) {
  const ridotto = useReducedMotion();
  return (
    <motion.span aria-hidden="true" className={`inline-grid shrink-0 place-items-center ${className}`} initial={false} animate={{ rotate: aperto ? -90 : 90 }} transition={ridotto ? { duration: 0 } : molle.sezione}>
      <Icona nome="freccia" size={size} />
    </motion.span>
  );
}
