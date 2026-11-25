import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pastiAbituali, rifiutaPasto } from '../src/core/abitudini.js';
import { addDays } from '../src/core/dates.js';

// Pranzi e cene segnati nei giorni passati → una proposta per oggi, mai un evento aggiunto da solo.
const oggi = '2026-11-25';
const h = (x) => { const [a, b = 0] = String(x).split(':').map(Number); return a * 60 + b; };
const pasto = (da, a) => ({ id: `p${da}`, tipo: 'pasto', daMin: h(da), aMin: h(a) });
// giorni: { quanti giorni fa: [eventi] }
const con = (giorni, extra = {}) => ({ ...Object.fromEntries(Object.entries(giorni).map(([n, eventi]) => [addDays(oggi, -Number(n)), { eventi }])), ...extra });

test('pranzo in almeno 3 degli ultimi 7 giorni: proposto con orario mediano, arrotondato ai 5 minuti', () => {
  const pg = con({ 1: [pasto('13', '13:45')], 2: [pasto('12:50', '13:30')], 4: [pasto('13:10', '14')] });
  assert.deepEqual(pastiAbituali(pg, oggi), [{ pasto: 'pranzo', daMin: h('13'), aMin: h('13:45'), giorni: 3 }]);
});

test('meno di 3 volte negli ultimi 7 giorni: niente proposta', () => {
  assert.deepEqual(pastiAbituali(con({ 1: [pasto('13', '14')], 3: [pasto('13', '14')] }), oggi), []);
  // i giorni da 8 a 14 fa contano per l'orario, non per la frequenza
  assert.deepEqual(pastiAbituali(con({ 1: [pasto('13', '14')], 9: [pasto('13', '14')], 10: [pasto('13', '14')] }), oggi), []);
});

test('la mediana usa tutti i 14 giorni e non si sposta per un pasto fuori orario', () => {
  const pg = con({ 1: [pasto('13', '14')], 2: [pasto('13', '14')], 3: [pasto('14:55', '15:30')], 10: [pasto('13', '14')], 12: [pasto('13', '14')] });
  assert.deepEqual(pastiAbituali(pg, oggi), [{ pasto: 'pranzo', daMin: h('13'), aMin: h('14'), giorni: 3 }]);
});

test('pranzo e cena separati; pasti fuori dalle due fasce e altri eventi non contano', () => {
  const sera = (n) => [pasto('13', '13:30'), pasto('20', '20:45'), { id: 'x', tipo: 'pausa', daMin: h('16'), aMin: h('16:30') }];
  const pg = con({ 1: sera(), 2: sera(), 3: sera(), 5: [pasto('9', '9:30')], 6: [pasto('9', '9:30')], 7: [pasto('9', '9:30')] });
  assert.deepEqual(pastiAbituali(pg, oggi).map((p) => [p.pasto, p.daMin, p.aMin]), [['pranzo', h('13'), h('13:30')], ['cena', h('20'), h('20:45')]]);
});

test('oggi: non si propone se il pasto c’è già, se ho detto "Non oggi" o se l’ora è passata', () => {
  const base = { 1: [pasto('13', '14')], 2: [pasto('13', '14')], 3: [pasto('13', '14')] };
  assert.equal(pastiAbituali(con({ ...base, 0: [pasto('12:30', '13:15')] }), oggi).length, 0, 'già segnato oggi, anche a un altro orario della fascia');
  const rifiutato = con(base);
  rifiutato[oggi] = rifiutaPasto({ eventi: [] }, 'pranzo');
  assert.equal(pastiAbituali(rifiutato, oggi).length, 0, '"Non oggi"');
  assert.equal(pastiAbituali(con(base), oggi, h('14:10')).length, 0, 'pranzo già finito');
  assert.equal(pastiAbituali(con(base), oggi, h('13:20')).length, 1, 'ancora in corso: si può segnare');
});

test('rifiutaPasto: vale solo per quel pasto di quel giorno', () => {
  assert.deepEqual(rifiutaPasto({ eventi: [] }, 'pranzo'), { eventi: [], pastiNo: ['pranzo'] });
  assert.deepEqual(rifiutaPasto({ pastiNo: ['pranzo'] }, 'pranzo'), { pastiNo: ['pranzo'] });
  assert.deepEqual(rifiutaPasto({ pastiNo: ['pranzo'] }, 'cena'), { pastiNo: ['pranzo', 'cena'] });
});
