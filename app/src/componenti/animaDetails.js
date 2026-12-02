// Sezioni che si aprono e si chiudono (<details>): una sola regola per tutta l'app, con la libreria motion.
// Apertura: l'altezza cresce dal titolo al contenuto; chiusura: torna al titolo e solo allora il contenuto sparisce.
// Con "riduci movimento" o senza animazioni resta il comportamento nativo (istantaneo). Stato e attributo `open` non cambiano.
import { animate } from 'motion';

const MOLLA = { duration: 0.32, ease: [0.23, 1, 0.32, 1] };
const ridotto = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const inCorso = new WeakMap();

function alla(d, a, fine) {
  inCorso.get(d)?.stop?.();
  d.style.overflow = 'hidden';
  const anim = animate(d.getBoundingClientRect().height, a, {
    ...MOLLA,
    onUpdate: (h) => { d.style.height = `${h}px`; },
    onComplete: () => { d.style.height = ''; d.style.overflow = ''; inCorso.delete(d); fine?.(); },
  });
  inCorso.set(d, anim);
}

function alClic(e) {
  const sommario = e.target instanceof Element ? e.target.closest('summary') : null;
  const d = sommario?.parentElement;
  if (!d || d.tagName !== 'DETAILS' || sommario.parentElement !== d || ridotto()) return;
  e.preventDefault(); // la animiamo noi
  const titolo = sommario.getBoundingClientRect().height;
  if (d.open) {
    d.dataset.chiude = '1'; // il segno (freccia) si gira subito
    alla(d, titolo, () => { d.open = false; delete d.dataset.chiude; });
  } else {
    const da = d.getBoundingClientRect().height;
    d.open = true;
    const a = d.scrollHeight;
    d.style.height = `${da}px`;
    alla(d, a);
  }
}

export function attivaAnimazioneDetails() {
  if (typeof document === 'undefined') return;
  document.addEventListener('click', alClic);
}
