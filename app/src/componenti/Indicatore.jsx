// Indicatore di selezione condiviso: un unico elemento che scivola tra le opzioni di un gruppo (layoutId).
// Uso: nel bottone (position: relative) <Indicatore attivo={scelto} gruppo={id} className="bg-azione" /> e il testo in
// <span className="relative">. Con "riduci movimento" passa da un'opzione all'altra senza scivolare.
import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { molle } from '@sistema/movimento.js';

const VIVI = new Map(); // quanti indicatori sono montati per gruppo

export function Indicatore({ attivo, gruppo, className = '', raggio = 9999 }) {
  const ridotto = useReducedMotion();
  // Se nel gruppo c'è già un indicatore montato (la selezione cambia), il nuovo scivola da subito dalla vecchia posizione.
  // Se il gruppo è vuoto (la pagina si apre), aspetta un frame: così non scende dalla posizione della pagina precedente.
  const [pronto, setPronto] = useState(() => (VIVI.get(gruppo) ?? 0) > 0);
  useEffect(() => {
    VIVI.set(gruppo, (VIVI.get(gruppo) ?? 0) + 1);
    const t = pronto ? null : requestAnimationFrame(() => setPronto(true));
    return () => { if (t) cancelAnimationFrame(t); VIVI.set(gruppo, (VIVI.get(gruppo) ?? 1) - 1); };
  }, [gruppo]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!attivo) return null;
  return <motion.span layoutId={pronto ? gruppo : undefined} aria-hidden="true" className={`absolute inset-0 ${className}`} style={{ borderRadius: raggio }} transition={ridotto ? { duration: 0 } : molle.indicatore} />;
}
