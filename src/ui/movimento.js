// Animazioni dell'app (Motion, src/vendor/motion.js). Solo decorative: senza di esse l'app è identica.
// Con "riduci movimento" attivo non parte nulla.
import { animate, stagger, spring } from '../vendor/motion.js';

const ferma = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const DOLCE = [0.22, 1, 0.36, 1];
let premuti = new Set();
let anelloPrima = null;

// Dopo ogni disegno. `entrata` = schermata nuova (cambio di scheda o primo avvio).
export function dopoDisegno(main, { entrata = false } = {}) {
  const ora = new Set([...main.querySelectorAll('.spunta[aria-pressed="true"]')].map((b) => b.dataset.fatto));
  const anello = main.querySelector('.anello-valore');
  const valore = anello ? Number(anello.dataset.valore) : null;
  if (ferma()) { premuti = ora; anelloPrima = valore; return; }

  if (entrata) {
    animate(main.children, { opacity: [0, 1], transform: ['translateY(12px)', 'none'] }, { duration: 0.45, delay: stagger(0.05), ease: DOLCE });
    const seg = main.querySelectorAll('.barra-segmenti .seg');
    if (seg.length) animate(seg, { transform: ['scaleX(0)', 'scaleX(1)'] }, { duration: 0.6, delay: stagger(0.04, { startDelay: 0.15 }), ease: DOLCE });
  } else {
    // spunta appena premuta: piccolo rimbalzo
    for (const id of ora) {
      if (premuti.has(id)) continue;
      const b = main.querySelector(`.spunta[data-fatto="${CSS.escape(id)}"]`);
      if (b) animate(b, { transform: ['scale(0.7)', 'scale(1)'] }, { type: spring, stiffness: 500, damping: 14 });
    }
  }
  // anello dello studio di oggi: dal valore di prima (0 all'entrata) a quello nuovo
  if (anello) {
    const da = entrata || anelloPrima === null ? 0 : anelloPrima;
    if (da !== valore) animate(anello, { strokeDashoffset: [1 - da, 1 - valore] }, { duration: entrata ? 1 : 0.6, delay: entrata ? 0.2 : 0, ease: DOLCE });
  }
  premuti = ora;
  anelloPrima = valore;
}

// Schermata d'avvio (index.html): il monogramma esce e lascia il posto all'app.
export function togliSplash() {
  const s = document.querySelector('.splash');
  if (!s) return;
  if (ferma()) return s.remove();
  animate(s.querySelector('.monogramma'), { transform: ['scale(1)', 'scale(1.12)'] }, { duration: 0.5, ease: DOLCE });
  animate(s, { opacity: [1, 0] }, { duration: 0.45, delay: 0.15, ease: 'ease-out' }).finished.then(() => s.remove());
}
