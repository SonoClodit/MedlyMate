// Attività a scelta del piano (Medicina e Odontoiatria, coorte 2025): lo studente le segna e diventano esami
// come gli altri, con appelli e ore dal motore. Test scritti prima del codice (TDD, regola del progetto).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { elencoAttivita, pianiConScelte, sceltaAttivita } from '../src/core/attivitaScelta.js';
import { esamiDelPiano } from '../src/core/stato.js';
import piani from '../src/data/piani.json' with { type: 'json' };

const per = (codice) => elencoAttivita().find((x) => x.codice === codice);

test('elenco: le attività di Medicina e Odontoiatria, ognuna con corso e anno del piano', () => {
  const e = elencoAttivita();
  assert.equal(e.length, 6);
  assert.deepEqual([per('1133ME').corso, per('1133ME').anno], ['medicina', 2]);
  assert.deepEqual([per('593ME').corso, per('593ME').anno], ['medicina', 2]);
  assert.deepEqual([per('726ME').corso, per('726ME').anno], ['medicina', 1]);
  assert.deepEqual([per('1275ME').corso, per('1275ME').anno], ['odontoiatria', 1]);
  assert.deepEqual([per('1344ME').corso, per('1344ME').anno], ['odontoiatria', 2]);
  assert.ok(e.every((x) => x.cfu === 1));
});

test('una scelta entra come esame del corso, nell’anno del piano, nella sezione annuale', () => {
  const p = pianiConScelte({ piani, corso: 'medicina', scelte: [{ codice: '593ME', anno: 2 }] });
  assert.equal(p.length, piani.length + 1);
  const x = p.at(-1);
  assert.deepEqual([x.corso, x.anno, x.nome, x.cfu, x.semestre, x.scelta], ['medicina', 2, 'Medicina umanitaria e delle migrazioni', 1, 'annuale', true]);
});

test('uno studente di Medicina può scegliere un’attività di Odontoiatria, e viceversa', () => {
  const p = pianiConScelte({ piani, corso: 'medicina', scelte: [{ codice: '1275ME', anno: 2 }] });
  assert.equal(p.at(-1).corso, 'medicina');
  assert.equal(p.at(-1).nome, 'Farmaci biologici');
  const d = pianiConScelte({ piani, corso: 'odontoiatria', scelte: [{ codice: '593ME', anno: 1 }] });
  assert.equal(d.at(-1).corso, 'odontoiatria');
});

test('codice sconosciuto o nessuna scelta non aggiungono esami', () => {
  assert.equal(pianiConScelte({ piani, corso: 'medicina', scelte: [] }).length, piani.length);
  assert.equal(pianiConScelte({ piani, corso: 'medicina', scelte: [{ codice: 'XXXME', anno: 2 }] }).length, piani.length);
});

test('i nomi delle attività non coincidono con gli esami del piano (l’id è il nome)', () => {
  const nomi = new Set(piani.map((e) => e.nome));
  assert.ok(elencoAttivita().every((x) => !nomi.has(x.nome)));
});

test('sceltaAttivita: segna, non duplica, toglie', () => {
  const dentro = sceltaAttivita([], '593ME', 2, true);
  assert.deepEqual(dentro, [{ codice: '593ME', anno: 2 }]);
  assert.deepEqual(sceltaAttivita(dentro, '593ME', 2, true), dentro);
  assert.deepEqual(sceltaAttivita(dentro, '593ME', 2, false), []);
});

test('un’attività scelta ha ore di studio e appelli come gli altri esami', () => {
  const nome = 'Medicina umanitaria e delle migrazioni';
  const p = pianiConScelte({ piani, corso: 'medicina', scelte: [{ codice: '593ME', anno: 2 }] });
  const e = esamiDelPiano({ piani: p, corso: 'medicina', anno: 2, appelli: {} }).find((x) => x.id === nome);
  assert.ok(e, 'l’attività scelta è nel piano');
  assert.ok(Number.isFinite(e.fabbisognoMin) && e.fabbisognoMin > 0, 'ore di studio calcolate');
  assert.equal(e.cfu, 1);
  const con = esamiDelPiano({ piani: p, corso: 'medicina', anno: 2, appelli: { [nome]: { appelli: ['2027-01-15'], scelto: '2027-01-15' } } }).find((x) => x.id === nome);
  assert.equal(con.data, '2027-01-15');
});

test('aggiungere un’attività scelta non cambia le ore degli altri esami', () => {
  const prima = esamiDelPiano({ piani, corso: 'medicina', anno: 2, appelli: {} });
  const dopo = esamiDelPiano({ piani: pianiConScelte({ piani, corso: 'medicina', scelte: [{ codice: '1133ME', anno: 2 }] }), corso: 'medicina', anno: 2, appelli: {} });
  for (const e of prima) assert.equal(dopo.find((x) => x.id === e.id).fabbisognoMin, e.fabbisognoMin, e.id);
});

test('un’attività del 1° anno resta al 1° anche se lo studente l’ha segnata da secondo', () => {
  const p = pianiConScelte({ piani, corso: 'medicina', scelte: [{ codice: '726ME', anno: 2 }] });
  const x = p.at(-1);
  assert.equal(x.nome, 'Tecniche di colorazione istologica e allestimento vetrini');
  assert.equal(x.anno, 1);
});
