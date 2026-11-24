import { test } from 'node:test';
import assert from 'node:assert/strict';
import { piattaforma, daProporre, dopoRisposta, PROMEMORIA_DOPO_GIORNI } from '../src/core/installa.js';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const IPAD = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15';
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';
const INSTAGRAM = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 350.0.0';
const CHROME_IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0 Mobile/15E148 Safari/604.1';
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15';
const WIN = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

test('piattaforma: iPhone, iPad (che si presenta come Mac ma è touch), Android, app con browser interno, computer', () => {
  assert.equal(piattaforma(IPHONE, 5), 'ios');
  assert.equal(piattaforma(IPAD, 5), 'ios');
  assert.equal(piattaforma(CHROME_IOS, 5), 'ios');
  assert.equal(piattaforma(ANDROID, 5), 'android');
  assert.equal(piattaforma(INSTAGRAM, 5), 'interno');
  assert.equal(piattaforma(MAC, 0), 'computer');
  assert.equal(piattaforma(WIN, 0), 'computer');
});

const oggi = '2026-11-24';
const base = { installata: false, configurato: true, oggi, stato: {} };

test('daProporre: mai se già aperta dalla Home o prima della configurazione', () => {
  assert.equal(daProporre({ ...base, installata: true }), null);
  assert.equal(daProporre({ ...base, configurato: false }), null);
});

test('daProporre: la prima volta il foglio con le istruzioni', () => {
  assert.equal(daProporre(base), 'primo');
});

test('dopoRisposta "più tardi": promemoria dopo 3, 7 e 14 giorni, poi basta', () => {
  assert.deepEqual(PROMEMORIA_DOPO_GIORNI, [3, 7, 14]);
  let s = dopoRisposta({}, 'piu-tardi', oggi);
  assert.deepEqual(s, { proposte: 1, prossima: '2026-11-27' });
  assert.equal(daProporre({ ...base, stato: s, oggi: '2026-11-26' }), null);
  assert.equal(daProporre({ ...base, stato: s, oggi: '2026-11-27' }), 'promemoria');
  s = dopoRisposta(s, 'piu-tardi', '2026-11-27');
  assert.deepEqual(s, { proposte: 2, prossima: '2026-12-04' });
  s = dopoRisposta(s, 'piu-tardi', '2026-12-04');
  assert.deepEqual(s, { proposte: 3, prossima: '2026-12-18' });
  s = dopoRisposta(s, 'piu-tardi', '2026-12-18');
  assert.equal(s.basta, true);
  assert.equal(daProporre({ ...base, stato: s, oggi: '2027-06-01' }), null);
});

test('dopoRisposta "mai": nessun altro promemoria', () => {
  const s = dopoRisposta({ proposte: 1, prossima: '2026-11-27' }, 'mai', oggi);
  assert.equal(s.basta, true);
  assert.equal(daProporre({ ...base, stato: s, oggi: '2026-12-30' }), null);
});

test('dopoRisposta "fatto": lo studente dice di averla aggiunta, niente promemoria su questo browser', () => {
  const s = dopoRisposta({}, 'fatto', oggi);
  assert.equal(s.aggiunta, true);
  assert.equal(daProporre({ ...base, stato: s, oggi: '2027-01-01' }), null);
});
