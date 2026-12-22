import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bloccaPagina } from '../app/src/componenti/bloccoScorrimento.js';

function finta({ scrollY = 240, barra = 15, gutter = true } = {}) {
  const ascolti = {};
  const classi = new Set();
  const stile = () => ({ overflow: '', scrollbarGutter: '', paddingRight: '', position: '', top: '' });
  const html = { style: stile(), clientWidth: 800 - barra, classList: { add: (c) => classi.add(c), remove: (c) => classi.delete(c) } };
  const body = { style: stile(), parentElement: html };
  const win = {
    scrollY, innerWidth: 800, location: { hash: '#planner-esami' }, scorsi: [],
    CSS: { supports: () => gutter },
    document: { documentElement: html, body, addEventListener: (t, f) => { ascolti[t] = f; }, removeEventListener: (t) => { delete ascolti[t]; } },
    getComputedStyle: (el) => ({ overflowX: 'visible', overflowY: 'visible', ...el.css }),
    scrollTo(o) { this.scorsi.push(o.top); this.scrollY = o.top; },
  };
  return { win, html, body, classi, ascolti };
}
const tocca = (ascolti, target, dita = 1) => {
  let fermato = false;
  ascolti.touchmove({ target, touches: Array(dita).fill({}), cancelable: true, preventDefault: () => { fermato = true; } });
  return fermato;
};

test('foglio aperto: scorrimento bloccato senza muovere la pagina, barra al suo posto; alla chiusura tutto come prima', () => {
  const { win, html, body, classi, ascolti } = finta();
  const chiudi = bloccaPagina(win);
  assert.equal(html.style.overflow, 'hidden');
  assert.equal(html.style.scrollbarGutter, 'stable');
  assert.equal(body.style.position, ''); // niente position fixed: scrollY non deve cambiare
  assert.equal(body.style.top, '');
  assert.ok(classi.has('foglio-aperto'));
  chiudi();
  assert.equal(html.style.overflow, '');
  assert.equal(html.style.scrollbarGutter, '');
  assert.equal(classi.size, 0);
  assert.equal(ascolti.touchmove, undefined);
  assert.deepEqual(win.scorsi, []); // non si è mossa: niente scrollTo
});

test('la posizione si ripristina se qualcosa l’ha mossa, ma non dopo un cambio di pagina', () => {
  const a = finta();
  const chiudi = bloccaPagina(a.win);
  a.win.scrollY = 0;
  chiudi();
  assert.deepEqual(a.win.scorsi, [240]);
  const b = finta();
  const chiudiB = bloccaPagina(b.win);
  b.win.location.hash = '#oggi'; b.win.scrollY = 0;
  chiudiB();
  assert.deepEqual(b.win.scorsi, []);
});

test('due fogli: si sblocca solo alla chiusura dell’ultimo, anche chiudendo due volte lo stesso', () => {
  const { win, html } = finta();
  const uno = bloccaPagina(win), due = bloccaPagina(win);
  uno(); uno();
  assert.equal(html.style.overflow, 'hidden');
  due();
  assert.equal(html.style.overflow, '');
});

test('senza scrollbar-gutter la larghezza della barra diventa margine', () => {
  const { win, body } = finta({ gutter: false });
  const chiudi = bloccaPagina(win);
  assert.equal(body.style.paddingRight, '15px');
  chiudi();
  assert.equal(body.style.paddingRight, '');
});

test('il dito non scorre la pagina dietro, ma scorre il corpo del foglio e il pizzico resta', () => {
  const { win, body, ascolti } = finta();
  const chiudi = bloccaPagina(win);
  const sfondo = { parentElement: body };
  const corpo = { parentElement: body, css: { overflowY: 'auto' }, scrollHeight: 900, clientHeight: 500 };
  assert.equal(tocca(ascolti, sfondo), true);
  assert.equal(tocca(ascolti, { parentElement: corpo }), false);
  assert.equal(tocca(ascolti, sfondo, 2), false);
  chiudi();
});
