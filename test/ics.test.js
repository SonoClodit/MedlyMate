import { test } from 'node:test';
import assert from 'node:assert/strict';
import { eventiCalendario, creaIcs, testoIcs } from '../src/core/ics.js';

const giorni = [
  { data: '2026-11-26', daFare: [
    { id: 'IMMUNOLOGIA|2026-11-26|studio#0', esame: 'Immunologia', etichetta: 'Studio', daMin: 9 * 60, aMin: 10 * 60 + 30, fatto: true },
    { id: 'IMMUNOLOGIA|2026-11-26|studio#1', esame: 'Immunologia', etichetta: 'Studio', daMin: 15 * 60, aMin: 16 * 60, fatto: false },
  ] },
  { data: '2026-11-27', daFare: [{ id: 'MICRO|2026-11-27|ripasso#0', esame: 'Microbiologia', etichetta: 'Ripasso', daMin: 8 * 60 + 5, aMin: 9 * 60 }] },
];
const esami = [{ id: 'IMMUNOLOGIA', nome: 'IMMUNOLOGIA', data: '2027-01-20' }, { id: 'X', nome: 'X', data: null }, { id: 'Y', nome: 'Y', data: '2026-11-01' }];

test('eventiCalendario: sessioni non ancora fatte da oggi in poi e appelli scelti futuri, giornata intera', () => {
  const e = eventiCalendario({ giorni, esami, oggi: '2026-11-26' });
  assert.deepEqual(e.map((x) => [x.titolo, x.data, x.daMin ?? null, x.aMin ?? null]), [
    ['Immunologia · Studio', '2026-11-26', 900, 960],
    ['Microbiologia · Ripasso', '2026-11-27', 485, 540],
    ['Esame: Immunologia', '2027-01-20', null, null],
  ]);
  assert.match(e[0].uid, /@medlymate$/);
  assert.notEqual(e[0].uid, e[1].uid);
});

test('testoIcs: virgole, punti e virgola, a capo e barre si proteggono', () => {
  assert.equal(testoIcs('a, b; c\\d\ne'), 'a\\, b\; c\\\\d\\ne');
});

test('creaIcs: calendario valido con orari locali, giornata intera per gli esami, righe CRLF e piegate a 75', () => {
  const ics = creaIcs(eventiCalendario({ giorni, esami, oggi: '2026-11-26' }), new Date(Date.UTC(2026, 10, 26, 8, 0, 0)));
  const righe = ics.split('\r\n');
  assert.equal(righe[0], 'BEGIN:VCALENDAR');
  assert.ok(righe.includes('VERSION:2.0'));
  assert.ok(righe.includes('DTSTART:20261126T150000'));
  assert.ok(righe.includes('DTEND:20261126T160000'));
  assert.ok(righe.includes('DTSTART;VALUE=DATE:20270120'));
  assert.ok(righe.includes('DTEND;VALUE=DATE:20270121'));
  assert.ok(righe.includes('DTSTAMP:20261126T080000Z'));
  assert.equal(righe.filter((r) => r === 'BEGIN:VEVENT').length, 3);
  assert.equal(righe.at(-2), 'END:VCALENDAR');
  assert.ok(righe.every((r) => Buffer.byteLength(r) <= 75));
  const lungo = creaIcs([{ uid: 'u@medlymate', titolo: 'x'.repeat(200), data: '2026-11-26', daMin: 60, aMin: 120 }], new Date(0));
  assert.ok(lungo.split('\r\n').some((r) => r.startsWith(' ')));
});
