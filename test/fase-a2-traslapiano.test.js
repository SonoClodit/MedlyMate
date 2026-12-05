// Fase A.2: le due guardie di traslaPiano (src/core/oggi.js) cambiano il risultato su input realistici.
import test from 'node:test';
import assert from 'node:assert/strict';
import { giornata } from '../src/core/oggi.js';

const OGGI = '2026-11-25';
const h = (x) => { const [a, b = 0] = String(x).split(':').map(Number); return a * 60 + b; };
const esami = [{ id: 'B', nome: 'B', data: '2027-01-20' }];
const studio = (minuti) => ({ esameId: 'B', data: OGGI, minuti, tipo: 'studio' });

// Guardia (a): il piano cambia dopo la registrazione del ritardo. Il ritardo è stato registrato alle 18:59
// sul piano di allora; ora non ci sono più impegni e il pezzo ancora da fare cadrebbe alle 08:00, prima dell'ora reale (20:29).
test('piano cambiato dopo il ritardo: un pezzo ancora da fare non torna prima dell’ora reale', () => {
  const g = giornata({
    oggi: OGGI, occupazioni: [], pianificati: [studio(90)], esami, fatti: {},
    opzioni: { perGiorno: { [OGGI]: { ritardo: { da: h('18:59'), a: h('20:29') } } } },
  });
  const aperte = g.daFare.filter((s) => !s.fatto);
  assert.ok(aperte.length > 0, 'la sessione resta da fare');
  assert.ok(aperte.every((s) => s.daMin >= h('20:29')), `sessioni prima dell’ora reale: ${JSON.stringify(aperte.map((s) => [s.daMin, s.aMin]))}`);
});

// Guardia (b): una sessione già fatta fuori orario (spuntata alle 15:00) lascia senza il suo "prima". La pausa che
// seguiva il suo slot originale (09:30) slitterebbe alle 10:00, ma davanti non resta nessuna sessione: è una pausa orfana.
test('pausa che seguiva una sessione già fatta: non resta orfana dopo il ritardo', () => {
  const g = giornata({
    oggi: OGGI, occupazioni: [], pianificati: [studio(180)], esami,
    fatti: { [`B|${OGGI}|studio#0`]: { daMin: h('15:00'), aMin: h('16:30'), minuti: 90 } },
    opzioni: { perGiorno: { [OGGI]: { ritardo: { da: h('8:00'), a: h('8:30') } } } },
  });
  assert.ok(g.daFare.some((s) => !s.fatto), 'resta una sessione da fare');
  for (const p of g.pause) {
    assert.ok(g.daFare.some((s) => s.aMin === p.daMin), `pausa ${p.daMin} senza sessione prima`);
    assert.ok(g.daFare.some((s) => s.daMin >= p.aMin), `pausa ${p.daMin} senza sessione dopo`);
  }
});
