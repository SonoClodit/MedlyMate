// Frecce, Home e Fine sulle schede (role="tab") e sui pulsanti a scelta unica (role="radio"): il fuoco si sposta
// e la voce diventa scelta, come nei gruppi del browser. Gestore unico, montato una volta in main.jsx.
const TASTI = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'];

export function gestisciFrecce(e) {
  if (!TASTI.includes(e.key)) return;
  const el = document.activeElement;
  const ruolo = el?.getAttribute?.('role');
  if (ruolo !== 'tab' && ruolo !== 'radio') return;
  const gruppo = el.closest('[role="tablist"],[role="radiogroup"]') ?? el.parentElement;
  const voci = [...gruppo.querySelectorAll(`[role="${ruolo}"]`)].filter((x) => !x.disabled && x.offsetParent !== null);
  const i = voci.indexOf(el);
  if (i < 0 || voci.length < 2) return;
  const avanti = e.key === 'ArrowRight' || e.key === 'ArrowDown';
  const n = e.key === 'Home' ? 0 : e.key === 'End' ? voci.length - 1 : (i + (avanti ? 1 : -1) + voci.length) % voci.length;
  e.preventDefault();
  voci[n].focus();
  voci[n].click();
}
