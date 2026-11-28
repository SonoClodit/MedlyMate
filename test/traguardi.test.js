import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  livelloPreparazione, timbri, giorniConStudio, costanza, punti, livelloStudente, traguardi, progressoEsami, novita,
} from '../src/core/traguardi.js';

// Gamification discreta (PRD §9): tutto si calcola dai dati, niente penalità, niente serie che si azzerano.
const oggi = '2026-11-25'; // mercoledì

test('livelloPreparazione: Avvio, In corso dal 25%, Consolidato dal 60%, Pronto al 100%, con quanto manca al prossimo', () => {
  assert.deepEqual(livelloPreparazione({ fattiMin: 0, fabbisognoMin: 1000 }), { nome: 'Avvio', quota: 0, prossimo: { nome: 'In corso', mancaMin: 250 } });
  assert.equal(livelloPreparazione({ fattiMin: 250, fabbisognoMin: 1000 }).nome, 'In corso');
  assert.equal(livelloPreparazione({ fattiMin: 599, fabbisognoMin: 1000 }).nome, 'In corso');
  assert.deepEqual(livelloPreparazione({ fattiMin: 600, fabbisognoMin: 1000 }).prossimo, { nome: 'Pronto', mancaMin: 400 });
  assert.deepEqual(livelloPreparazione({ fattiMin: 1200, fabbisognoMin: 1000 }), { nome: 'Pronto', quota: 1, prossimo: null });
  assert.equal(livelloPreparazione({ fattiMin: 0, fabbisognoMin: 0 }).nome, 'Avvio', 'senza fabbisogno non si è pronti');
});

test('timbri: al 25, 50 e 75%, sigillo al 100%', () => {
  assert.deepEqual(timbri({ fattiMin: 0, fabbisognoMin: 100 }), { timbri: [false, false, false], sigillo: false, quanti: 0 });
  assert.deepEqual(timbri({ fattiMin: 50, fabbisognoMin: 100 }), { timbri: [true, true, false], sigillo: false, quanti: 2 });
  assert.deepEqual(timbri({ fattiMin: 100, fabbisognoMin: 100 }), { timbri: [true, true, true], sigillo: true, quanti: 3 });
});

test('progressoEsami: lo studio di oggi conta subito, senza superare il fabbisogno', () => {
  const esami = [{ id: 'imm', fattiMin: 100, fabbisognoMin: 300 }, { id: 'mic', fattiMin: 0, fabbisognoMin: 60 }];
  const fatti = { a: { esameId: 'imm', minuti: 90, data: oggi }, b: { esameId: 'imm', minuti: 30, data: '2026-11-20' }, c: { esameId: 'mic', minuti: 120, data: oggi } };
  assert.deepEqual(progressoEsami(esami, fatti, oggi).map((e) => e.fattiMin), [190, 60]);
});

test('giorniConStudio e costanza: giorni con studio vero (non le ore inserite a mano), settimana da lunedì', () => {
  const fatti = {
    a: { esameId: 'x', minuti: 60, data: '2026-11-23' },
    b: { esameId: 'x', minuti: 60, data: '2026-11-25' },
    'manuale|x': { esameId: 'x', minuti: 600, data: '2026-11-24', manuale: true },
    c: { esameId: 'x', minuti: 60, data: '2026-11-21' },
  };
  const sessioni = [{ data: '2026-11-24', studioMin: 40 }, { data: '2026-11-26', studioMin: 0 }];
  const giorni = giorniConStudio(fatti, sessioni);
  assert.deepEqual([...giorni].sort(), ['2026-11-21', '2026-11-23', '2026-11-24', '2026-11-25']);
  assert.deepEqual(costanza(giorni, oggi), { giorni: 3, trascorsi: 3, dal: '2026-11-23' });
  assert.deepEqual(costanza(giorni, '2026-11-29'), { giorni: 3, trascorsi: 7, dal: '2026-11-23' }, 'domenica');
  assert.deepEqual(costanza(new Set(), '2026-11-30'), { giorni: 0, trascorsi: 1, dal: '2026-11-30' }, 'lunedì: si riparte, senza penalità');
});

test('punti: impegno e continuità, con le voci in chiaro; le ore inserite a mano non danno punti', () => {
  const fatti = {
    'imm|2026-11-25|studio#0': { esameId: 'imm', minuti: 90, data: oggi },
    'imm|2026-11-25|studio#1': { esameId: 'imm', minuti: 90, data: oggi },
    'imm|focus|s1|0': { esameId: 'imm', minuti: 50, data: '2026-11-24' },
    'manuale|imm': { esameId: 'imm', minuti: 6000, data: '2026-11-24', manuale: true },
  };
  const sessioni = [{ id: 's1', data: '2026-11-24', studioMin: 50 }, { id: 's2', data: oggi, studioMin: 95 }];
  const esami = [{ id: 'imm', fattiMin: 300, fabbisognoMin: 1000 }, { id: 'mic', fattiMin: 60, fabbisognoMin: 60 }];
  const p = punti({ fatti, sessioni, esami });
  assert.deepEqual(p.voci, [
    { voce: 'Sessioni del piano completate', quante: 2, punti: 20 },
    { voce: 'Sessioni Focus', quante: 2, punti: 30 },
    { voce: 'Sessioni Focus di almeno 90 minuti', quante: 1, punti: 10 },
    { voce: 'Giorni con studio', quante: 2, punti: 10 },
    { voce: 'Timbri sul libretto', quante: 4, punti: 80 },
    { voce: 'Esami pronti', quante: 1, punti: 50 },
  ]);
  assert.equal(p.totale, 200);
});

test('livelloStudente: un livello ogni 200 punti, con quanto manca', () => {
  assert.deepEqual(livelloStudente(0), { livello: 1, punti: 0, prossimoA: 200, manca: 200 });
  assert.deepEqual(livelloStudente(450), { livello: 3, punti: 450, prossimoA: 600, manca: 150 });
});

test('traguardi: sei, con come si ottengono', () => {
  const vuoto = traguardi({ fatti: {}, sessioni: [], esami: [] });
  assert.deepEqual(vuoto.map((t) => t.id), ['primo-focus', 'focus-profondo', 'costanza', 'ripassi', 'dieci-ore', 'pronto']);
  assert.ok(vuoto.every((t) => !t.ottenuto && t.titolo && t.descrizione));
  const ripassi = Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`imm|2026-11-${String(10 + i).padStart(2, '0')}|ripasso#0`, { esameId: 'imm', minuti: 30, data: `2026-11-${10 + i}` }]));
  const settimana = Object.fromEntries(['23', '24', '25', '26', '27'].map((g) => [`mic|2026-11-${g}|studio#0`, { esameId: 'mic', minuti: 60, data: `2026-11-${g}` }]));
  const t = traguardi({
    fatti: { ...ripassi, ...settimana },
    sessioni: [{ data: oggi, studioMin: 95 }],
    esami: [{ id: 'imm', fattiMin: 600, fabbisognoMin: 1200 }, { id: 'mic', fattiMin: 60, fabbisognoMin: 60 }],
  });
  assert.ok(t.every((x) => x.ottenuto), JSON.stringify(t.filter((x) => !x.ottenuto).map((x) => x.id)));
  // 4 giorni nella stessa settimana non bastano per la costanza
  const quattro = traguardi({ fatti: Object.fromEntries(Object.entries(settimana).slice(0, 4)), sessioni: [], esami: [] });
  assert.equal(quattro.find((x) => x.id === 'costanza').ottenuto, false);
});

test('novita: timbri e traguardi nuovi rispetto a quelli già visti su questo dispositivo', () => {
  const ora = { timbri: { imm: 2, mic: 3 }, sigilli: ['mic'], traguardi: ['primo-focus', 'costanza'] };
  const visti = { timbri: { imm: 1, mic: 3 }, sigilli: ['mic'], traguardi: ['primo-focus'] };
  assert.deepEqual(novita(ora, visti), [{ tipo: 'timbro', esameId: 'imm', numero: 2 }, { tipo: 'traguardo', id: 'costanza' }]);
  assert.deepEqual(novita(ora, null), [], 'la prima volta non si festeggia lo storico');
  assert.deepEqual(novita({ ...ora, sigilli: ['mic', 'imm'] }, ora), [{ tipo: 'sigillo', esameId: 'imm' }]);
});

// Una sessione Focus vale punti solo da 10 minuti di studio: aprire e chiudere Focus non fa guadagnare.
test('punti: le sessioni Focus sotto i 10 minuti non valgono punti', () => {
  const sessioni = [{ id: 'a', data: '2026-11-20', studioMin: 3 }, { id: 'b', data: '2026-11-20', studioMin: 9 }, { id: 'c', data: '2026-11-20', studioMin: 10 }];
  const v = punti({ sessioni }).voci.find((x) => x.voce === 'Sessioni Focus');
  assert.equal(v.quante, 1);
  assert.equal(v.punti, 15);
});
