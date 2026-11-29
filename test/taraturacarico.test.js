import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stimaMpe } from '../src/core/mpe/index.js';
import { orePerCfuDi, ORE_PER_CFU_TIPO, TARATURA_SONDAGGIO } from '../src/core/taraturacarico.js';
import { fabbisognoMin } from '../src/core/carico.js';
import { esamiDelPiano } from '../src/core/stato.js';

// Sondaggio anonimo sul 1° anno di Medicina (13 risposte, 28/11/2026): ore per CFU per esame (60° percentile pesato,
// al massimo 1,3 volte la mediana). Per gli altri esami un valore per tipo, mai sotto i 15 di prima.
test('esami del 1° anno misurati dal sondaggio: le loro ore per CFU', () => {
  assert.equal(orePerCfuDi({ corso: 'medicina', anno: 1, nome: 'BIOLOGIA', tipo: 'mnemonico' }), 23.5);
  assert.equal(orePerCfuDi({ corso: 'medicina', anno: 1, nome: 'BIOCHIMICA', tipo: 'misto' }), 18.5);
  assert.equal(orePerCfuDi({ corso: 'medicina', anno: 1, nome: "ANATOMIA DELL'APPARATO LOCOMOTORE", tipo: 'mnemonico' }), 34.5);
  assert.equal(orePerCfuDi({ corso: 'medicina', anno: 1, nome: 'ISTOLOGIA ED EMBRIOLOGIA', tipo: 'mnemonico' }), 10);
  assert.equal(orePerCfuDi({ corso: 'medicina', anno: 1, nome: 'SCIENZE UMANE', tipo: 'mnemonico' }), 4.5);
});

test('esami non misurati (pochi dati, altri anni, Odontoiatria): valore del tipo, mai sotto 15', () => {
  assert.deepEqual(ORE_PER_CFU_TIPO, { mnemonico: 19, pratico: 15, misto: 15 });
  assert.equal(orePerCfuDi({ corso: 'medicina', anno: 2, nome: 'C.I. ANATOMIA UMANA', tipo: 'mnemonico' }), 19);
  assert.equal(orePerCfuDi({ corso: 'medicina', anno: 1, nome: 'LINGUA INGLESE – LIVELLO B2', tipo: 'pratico' }), 15, 'meno di 8 risposte');
  assert.equal(orePerCfuDi({ corso: 'odontoiatria', anno: 1, nome: 'BIOLOGIA', tipo: 'mnemonico' }), 19, 'stesso nome, altro corso: non misurato');
  for (const v of Object.values(ORE_PER_CFU_TIPO)) assert.ok(v >= 15);
});

test('ogni valore misurato viene da almeno 8 risposte e sta tra 2 e 60 ore per CFU', () => {
  for (const [k, v] of Object.entries(TARATURA_SONDAGGIO)) {
    assert.ok(v.n >= 8, k);
    assert.ok(v.orePerCfu >= 2 && v.orePerCfu <= 60, k);
  }
});

test('fabbisogno con le ore per CFU dell\'esame; i moduli pratici restano a 3', () => {
  assert.equal(fabbisognoMin({ cfu: 6, tipo: 'mnemonico', orePerCfu: 23.5 }), 6 * 23.5 * 60);
  assert.equal(fabbisognoMin({ cfu: 10, cfuPratici: 7, tipo: 'misto', orePerCfu: 19 }), (3 * 19 + 7 * 3) * 60);
});

test('esamiDelPiano: ogni esame (e ogni gruppo di moduli) ha le ore per CFU giuste', () => {
  const piani = [
    { corso: 'medicina', anno: 1, nome: 'BIOLOGIA', cfu: 6, tipo: 'mnemonico', semestre: 1 },
    { corso: 'medicina', anno: 1, nome: 'GENETICA MEDICA E BIOLOGIA MOLECOLARE', cfu: 7, tipo: 'misto', semestre: 2, moduli: [{ nome: 'Genetica medica', cfu: 4 }, { nome: 'Biologia molecolare 1', cfu: 3 }] },
  ];
  const e = esamiDelPiano({ piani, corso: 'medicina', anno: 1 });
  // dal 29/11/2026 le ore per CFU vengono dal Maximum Preparation Engine (src/core/mpe); questa taratura resta
  // come riferimento ("taratura-0") per la validazione in taratura/valida-mpe.mjs
  const opc = (nome, cfu) => stimaMpe({ corso: 'medicina', anno: 1, nome, cfu }).orePerCfu;
  const bio = e.find((x) => x.id === 'BIOLOGIA');
  assert.equal(bio.fabbisognoMin, Math.round(6 * opc('BIOLOGIA', 6) * 60));
  const gen = e.filter((x) => (x.gruppo ?? x.id) === 'GENETICA MEDICA E BIOLOGIA MOLECOLARE');
  assert.equal(gen.reduce((t, x) => t + x.fabbisognoMin, 0), Math.round(7 * opc('GENETICA MEDICA E BIOLOGIA MOLECOLARE', 7) * 60), 'i moduli si dividono le ore dell\'insegnamento');
});
