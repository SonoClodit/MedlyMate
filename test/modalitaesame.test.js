import { test } from 'node:test';
import assert from 'node:assert/strict';
import { avanzamentoOggi } from '../src/core/avanzamento.js';
import { modalitaEsame } from '../src/core/modalitaesame.js';

// Riscritti: la modalità non dura più 7 giorni fissi ma i giorni di ripasso dell'esame (CFU ÷ 2, ripasso.js), e
// "Ripasso finale" è solo il blocco di ripasso: lo studio non finito resta "Studio".
const esami = [
  { id: 'imm', nome: 'IMMUNOLOGIA', data: '2026-12-01', cfu: 13, fabbisognoMin: 600 },
  { id: 'mic', nome: 'MICROBIOLOGIA', data: '2027-01-20', cfu: 6, fabbisognoMin: 600 },
];

test('modalitaEsame: gli esami nei loro giorni di ripasso (il giorno dell\'esame escluso), dal più vicino', () => {
  assert.deepEqual(modalitaEsame(esami, '2026-11-26').map((e) => [e.id, e.giorni, e.totale]), [['imm', 5, 7]]);
  assert.deepEqual(modalitaEsame(esami, '2026-11-24').map((e) => e.giorni), [7]);
  assert.deepEqual(modalitaEsame(esami, '2026-11-23'), []);
  assert.deepEqual(modalitaEsame(esami, '2026-12-01'), []); // il giorno dell'appello si chiede l'esito
  assert.deepEqual(modalitaEsame([{ id: 'x', nome: 'X', data: null }], '2026-11-26'), []);
  assert.deepEqual(modalitaEsame([{ ...esami[1], data: '2026-11-30' }], '2026-11-26'), []); // 6 CFU: solo 3 giorni
});

test('oggi: il ripasso si conta a parte dallo studio, senza cambiare i minuti', () => {
  const quote = [
    { esameId: 'imm', data: '2026-11-26', minuti: 90, tipo: 'ripasso' },
    { esameId: 'mic', data: '2026-11-26', minuti: 60, tipo: 'studio' },
  ];
  const { materie } = avanzamentoOggi({ quote, fatti: {}, oggi: '2026-11-26', esami });
  assert.deepEqual(materie.map((m) => [m.esameId, m.quota, m.ripasso]).sort(), [['imm', 90, 90], ['mic', 60, 0]]);
});
