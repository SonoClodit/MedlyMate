// Sezioni che si aprono e si chiudono (<details>): una sola regola per tutta l'app, con la libreria motion.
// Altezza e freccia partono nello stesso istante con la stessa molla (molle.sezione): un solo movimento coordinato.
// Chiusura: l'altezza torna al titolo e solo alla fine il contenuto sparisce (`open` si toglie a fine corsa).
// Con "riduci movimento" resta il comportamento nativo, istantaneo. Stato e attributo `open` non cambiano.
import { animate } from 'motion';
import { molle } from '@sistema/movimento.js';

const ridotto = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const inCorso = new WeakMap();

const freccia = (d) => d.querySelector(':scope > summary svg.rotate-90'); // il segno è l'icona stessa con rotate-90 (aperta: -90)

function muovi(d, daH, aH, aperto, fine) {
  inCorso.get(d)?.forEach((a) => a.stop?.());
  d.style.overflow = 'hidden';
  const f = freccia(d);
  const anim = [animate(daH, aH, {
    ...molle.sezione,
    onUpdate: (h) => { d.style.height = `${h}px`; },
    onComplete: () => { d.style.height = ''; d.style.overflow = ''; if (f) { f.style.transition = ''; f.style.rotate = ''; } inCorso.delete(d); fine?.(); },
  })];
  if (f) {
    f.style.transition = 'none'; // la freccia segue la molla, non anche la transizione CSS della classe
    const da = aperto ? 90 : (Number.parseFloat(getComputedStyle(f).rotate) || -90);
    anim.push(animate(da, aperto ? -90 : 90, { ...molle.sezione, onUpdate: (r) => { f.style.rotate = `${r}deg`; } }));
  }
  inCorso.set(d, anim);
}

function alClic(e) {
  const sommario = e.target instanceof Element ? e.target.closest('summary') : null;
  const d = sommario?.parentElement;
  if (!d || d.tagName !== 'DETAILS' || ridotto()) return;
  e.preventDefault(); // la animiamo noi
  const titolo = sommario.getBoundingClientRect().height;
  if (d.open) {
    const f = freccia(d);
    if (f) { f.style.transition = 'none'; f.style.rotate = getComputedStyle(f).rotate; } // la freccia parte da dove sta, adesso
    d.dataset.chiude = '1';
    muovi(d, d.getBoundingClientRect().height, titolo, false, () => { d.open = false; delete d.dataset.chiude; });
  } else {
    const da = d.getBoundingClientRect().height;
    const f = freccia(d);
    if (f) { f.style.transition = 'none'; f.style.rotate = '90deg'; } // chiusa: parte da giù, la classe `open` non la gira di colpo
    d.open = true;
    const a = d.scrollHeight;
    d.style.height = `${da}px`;
    muovi(d, da, a, true);
  }
}

export function attivaAnimazioneDetails() {
  if (typeof document === 'undefined') return;
  document.addEventListener('click', alClic);
}
