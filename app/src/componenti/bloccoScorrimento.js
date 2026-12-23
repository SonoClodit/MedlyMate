// Ferma lo scorrimento della pagina sotto un foglio SENZA spostare la pagina: la posizione di scorrimento resta quella.
// Non si usa `position: fixed` con `top` negativo: porta `scrollY` a 0 e le animazioni di layout (indicatori e schede,
// con `motion`) credono che tutto si sia spostato di altrettanto, e lo si vede scattare dietro al foglio.
// Senza React, così si prova con `node --test`. Con più fogli aperti si sblocca all'ultimo.
let aperti = 0;
let sblocca = null;
// chi anima la scena di sotto (l'ospedale 3D) si ferma mentre un foglio copre la pagina e riparte alla chiusura
const ascoltatori = new Set();
export const fogliAperti = () => aperti;
export function ascoltaFogli(f) { ascoltatori.add(f); return () => ascoltatori.delete(f); }
const avvisa = () => ascoltatori.forEach((f) => f());

export function bloccaPagina(win = window) {
  if (aperti++ === 0) sblocca = blocca(win);
  avvisa();
  let chiuso = false;
  return () => {
    if (chiuso) return;
    chiuso = true;
    if (--aperti === 0) { sblocca(); sblocca = null; }
    avvisa();
  };
}

// Vero se tra l'elemento toccato e la pagina c'è qualcosa che può scorrere da solo (il corpo del foglio, una riga di schede).
function scorreDaSe(win, el) {
  const { body, documentElement: html } = win.document;
  for (; el && el !== body && el !== html; el = el.parentElement) {
    if (el.type === 'range') return true; // il cursore si trascina col dito
    const s = win.getComputedStyle(el);
    if (/auto|scroll/.test(s.overflowY) && el.scrollHeight > el.clientHeight) return true;
    if (/auto|scroll/.test(s.overflowX) && el.scrollWidth > el.clientWidth) return true;
  }
  return false;
}

function blocca(win) {
  const doc = win.document;
  const html = doc.documentElement;
  const y = win.scrollY;
  const hash = win.location.hash;
  const prima = { overflow: html.style.overflow, gutter: html.style.scrollbarGutter, padding: doc.body.style.paddingRight };
  // Il posto della barra di scorrimento resta occupato: la pagina non si allarga e non si sposta di lato.
  const barra = win.innerWidth - html.clientWidth;
  if (barra > 0) {
    if (win.CSS?.supports?.('scrollbar-gutter', 'stable')) html.style.scrollbarGutter = 'stable';
    else doc.body.style.paddingRight = `${barra}px`;
  }
  html.style.overflow = 'hidden';
  html.classList.add('foglio-aperto'); // la barra in vetro non sfoca più sotto il foglio che entra
  // Su iPhone e iPad il dito può passare alla pagina dietro anche con overflow nascosto. Il pizzico (due dita) resta libero.
  const dito = (e) => { if (e.touches.length === 1 && e.cancelable && !scorreDaSe(win, e.target)) e.preventDefault(); };
  doc.addEventListener('touchmove', dito, { passive: false });
  return () => {
    doc.removeEventListener('touchmove', dito);
    html.style.overflow = prima.overflow;
    html.style.scrollbarGutter = prima.gutter;
    doc.body.style.paddingRight = prima.padding;
    html.classList.remove('foglio-aperto');
    // Se qualcosa l'ha mossa (tastiera di iOS), la pagina torna dov'era; non se nel frattempo si è cambiata pagina.
    if (win.location.hash === hash && win.scrollY !== y) win.scrollTo({ top: y, left: 0, behavior: 'instant' });
  };
}
