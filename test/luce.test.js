// Luce dinamica dell'ospedale 3D: valori dentro intervalli sensati, passaggi graduali, fallback.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PRESET, luceAllOra, fasciaOra, mescola, prestazioniLimitate } from '../app/src/ospedale3d/luce.js';

const HEX = /^#[0-9a-f]{6}$/i;
function visita(o, f) { for (const v of Object.values(o)) (v && typeof v === 'object') ? visita(v, f) : f(v); }

test('ogni preset ha colori validi e intensità positive', () => {
  for (const [nome, p] of Object.entries(PRESET)) {
    visita(p, (v) => { if (typeof v === 'string') assert.match(v, HEX, nome); else assert.ok(v >= 0, nome); });
    assert.ok(p.esposizione >= 0.8 && p.esposizione <= 1.3, `${nome}: esposizione`);
    assert.ok(p.finestre >= 0 && p.finestre <= 1);
  }
});
test('di giorno finestre spente, di sera accese, il faro cresce la sera', () => {
  assert.equal(luceAllOra(12 * 60).finestre, 0);
  assert.equal(luceAllOra(22 * 60).finestre, 1);
  assert.ok(luceAllOra(22 * 60).faro.i > luceAllOra(12 * 60).faro.i);
  assert.ok(luceAllOra(12 * 60).emisfero.i > luceAllOra(22 * 60).emisfero.i);
});
test('il passaggio tra giorno e sera è graduale: nessun salto tra minuti vicini', () => {
  let prima = luceAllOra(0).emisfero.i;
  for (let m = 1; m <= 1440; m++) {
    const ora = luceAllOra(m).emisfero.i;
    assert.ok(Math.abs(ora - prima) < 0.02, `salto alle ${m}`);
    prima = ora;
  }
});
test('mezzanotte è continua con il giorno dopo, e orari fuori giorno si riportano nel giorno', () => {
  assert.deepEqual(luceAllOra(0), luceAllOra(1440));
  assert.deepEqual(luceAllOra(-60), luceAllOra(1380));
  assert.deepEqual(luceAllOra(1440 + 720), luceAllOra(720));
});
test('fasce: giorno, tramonto, sera', () => {
  assert.equal(fasciaOra(12 * 60), 'giorno');
  assert.equal(fasciaOra(18 * 60 + 30), 'tramonto');
  assert.equal(fasciaOra(7 * 60), 'tramonto');
  assert.equal(fasciaOra(23 * 60), 'sera');
  assert.equal(fasciaOra(3 * 60), 'sera');
});
test('mescola agli estremi dà i preset', () => {
  const min = (o) => JSON.parse(JSON.stringify(o).toLowerCase());
  assert.deepEqual(mescola(PRESET.giorno, PRESET.sera, 0), min(PRESET.giorno));
  assert.deepEqual(mescola(PRESET.giorno, PRESET.sera, 1), min(PRESET.sera));
});
test('prestazioni limitate: poca memoria o pochi processori', () => {
  assert.equal(prestazioniLimitate({ deviceMemory: 2 }), true);
  assert.equal(prestazioniLimitate({ hardwareConcurrency: 2 }), true);
  assert.equal(prestazioniLimitate({ deviceMemory: 8, hardwareConcurrency: 8 }), false);
  assert.equal(prestazioniLimitate({}), false);
});
