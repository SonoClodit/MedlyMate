// Distanza minima tra reparti: vale solo per i NUOVI posizionamenti (acquisto, spostamento, ricerca del posto), mai per i dati già salvati.
import test from 'node:test';
import assert from 'node:assert/strict';
import { REPARTI, OSPEDALE_INIZIALE } from '../src/core/ospedale.js';
import { GIORNO } from '../src/core/costruzione.js';
import { DISTANZA_MINIMA, validaNuovaPosizione, validaPosizione, trovaPosto, rettangolo, distanzaRett, vicinanza } from '../src/core/terreno.js';
import { contoOspedale, acquistaFocus, spostaReparto, ricolloca, riconcilia, avvisiAperti, ingombri, posizioni } from '../src/core/economia.js';

const T = Date.parse('2026-12-10T00:00:00Z');
const t0 = T + 5 * GIORNO;
const FINE = t0 + 1000 * GIORNO;
const costo = (id) => REPARTI.find((r) => r.id === id).costo;
const con = (ids, mappa) => ({ ...OSPEDALE_INIZIALE, acquisti: ids.map((id) => ({ id: `reparto:${id}`, tipo: 'reparto', voce: id, costo: costo(id), quando: '2026-11-01T10:00:00Z' })), ...(mappa ? { mappa } : {}) });
const conto = (o, adesso = t0) => contoOspedale({ attivazione: T, adesso, ospedale: o, storici: 9000, puntiFocus: 100000, corso: 'medicina' });
const compra = (o, id, posto, adesso = t0) => acquistaFocus(o, id, conto(o, adesso), adesso, `cantiere:${id}:${adesso}`, posto);
const A = 'laboratorio', B = 'medicina-generale';
const PA = { c: 3, r: 3, rot: 0 };
const ing = (id, p) => ({ id, ...rettangolo(id, p) });
const accanto = (gap) => ({ c: rettangolo(A, PA).c1 + gap, r: 3, rot: 0 });
const base = () => con([A], { [A]: { ...PA, quando: 1 } });

test('DISTANZA_MINIMA è una casella libera', () => assert.equal(DISTANZA_MINIMA, 1));

test('validaNuovaPosizione: a contatto → errore distanza con l’altro reparto', () => {
  const v = validaNuovaPosizione(B, accanto(0), [ing(A, PA)]);
  assert.equal(v.ok, false); assert.equal(v.codice, 'distanza'); assert.equal(v.con, A);
  assert.match(v.motivo, /casella libera/);
});
test('validaNuovaPosizione: con una casella libera è ok; validaPosizione semplice resta permissiva sul contatto', () => {
  assert.equal(validaNuovaPosizione(B, accanto(1), [ing(A, PA)]).ok, true);
  assert.equal(validaPosizione(B, accanto(0), [ing(A, PA)]).ok, true);
});
test('validaNuovaPosizione: le altre regole prevalgono (occupato resta occupato)', () => {
  assert.equal(validaNuovaPosizione(B, PA, [ing(A, PA)]).codice, 'occupato');
});
test('sinergia ancora possibile a 1 e 2 caselle di distanza', () => {
  for (const gap of [1, 2]) {
    assert.equal(validaNuovaPosizione(B, accanto(gap), [ing(A, PA)]).ok, true);
    assert.equal(vicinanza(A, rettangolo(A, PA), B, rettangolo(B, accanto(gap))), true);
  }
});
test('acquistaFocus con posizione esplicita a contatto → errore e nessun cambiamento; con margine ok', () => {
  const o = base();
  const no = compra(o, B, accanto(0));
  assert.ok(no.errore); assert.equal(no.ospedale, o);
  const si = compra(o, B, accanto(1));
  assert.equal(si.errore, null);
});
test('acquistaFocus senza posto rispetta la distanza dagli altri reparti', () => {
  const o = base();
  const r = compra(o, B);
  assert.equal(r.errore, null);
  const p = r.ospedale.mappa[B];
  assert.ok(distanzaRett(rettangolo(B, p), rettangolo(A, PA)) >= DISTANZA_MINIMA);
});
test('trovaPosto con distanza: rispetta il margine; senza resta com’era', () => {
  const altri = [ing(A, PA)];
  const p = trovaPosto(B, accanto(0), altri, { distanza: true });
  assert.ok(distanzaRett(rettangolo(B, p), altri[0]) >= DISTANZA_MINIMA);
  const q = trovaPosto(B, accanto(0), altri, {});
  assert.deepEqual(q, accanto(0));
});
test('spostaReparto a contatto → errore; con margine ok', () => {
  const o = con([A, B], { [A]: { ...PA, quando: 1 }, [B]: { c: 20, r: 20, rot: 0, quando: 2 } });
  const no = spostaReparto({ ospedale: o, id: B, a: accanto(0), conto: conto(o), adesso: t0, idProgetto: 'x' });
  assert.ok(no.errore);
  const si = spostaReparto({ ospedale: o, id: B, a: accanto(1), conto: conto(o), adesso: t0, idProgetto: 'y' });
  assert.equal(si.errore, null);
});
test('layout salvato con edifici a contatto: riconcilia restituisce lo stesso oggetto e nessun avviso', () => {
  const o = con([A, B], { [A]: { ...PA, quando: 1 }, [B]: { ...accanto(0), quando: 2 } });
  assert.equal(riconcilia(o, FINE), o);
  assert.equal(avvisiAperti(o, FINE).length, 0);
  assert.deepEqual(posizioni(o, FINE)[B], accanto(0));
  assert.equal(ingombri(o, FINE).length, 2);
});
test('ricolloca a contatto resta permessa (non applica la distanza)', () => {
  // un conflitto d'ufficio: B voluto sopra A, quindi spostato e con avviso aperto
  const o0 = con([A, B], { [A]: { ...PA, quando: 1 }, [B]: { ...PA, quando: 2 } });
  const o = riconcilia(o0, FINE);
  assert.ok(avvisiAperti(o, FINE).some((v) => v.reparto === B));
  const r = ricolloca({ ospedale: o, id: B, a: accanto(0), adesso: FINE });
  assert.equal(r.errore, null);
});
