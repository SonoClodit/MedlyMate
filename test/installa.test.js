import { test } from 'node:test';
import assert from 'node:assert/strict';
import { piattaforma, daProporre, dopoRisposta, PROMEMORIA_DOPO_GIORNI, modalita, modoInstallazione, statoInstallazione, dopoPromptDisponibile } from '../src/core/installa.js';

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

// ---- Rilevamento per dispositivo (02/12/2026): ogni dispositivo decide da sé, dall'apertura di adesso ----
const LENOVO = 'Mozilla/5.0 (Linux; Android 13; Lenovo TB-J606F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const LENOVO_DESKTOP = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const CHROMEOS = 'Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

test('piattaforma: tablet Android (anche col "sito desktop") è android, il computer Linux no', () => {
  assert.equal(piattaforma(LENOVO, 5), 'android');
  assert.equal(piattaforma(LENOVO_DESKTOP, 5), 'android', 'Linux con schermo tattile = tablet in modalità desktop');
  assert.equal(piattaforma(LENOVO_DESKTOP, 0, 'Android'), 'android', 'dichiara Android');
  assert.equal(piattaforma(LENOVO_DESKTOP, 0), 'computer', 'Linux senza tocco = computer');
  assert.equal(piattaforma(CHROMEOS, 5), 'computer');
});

test('modalita: dall\'icona (standalone, finestra, iOS, app Android) o browser; mai altro', () => {
  assert.equal(modalita({}), 'browser');
  assert.equal(modalita(), 'browser');
  assert.equal(modalita({ displayMode: true }), 'installata');
  assert.equal(modalita({ standaloneIos: true }), 'installata');
  assert.equal(modalita({ daAppAndroid: true }), 'installata');
  assert.equal(modalita({ standaloneIos: undefined, displayMode: false }), 'browser');
});

test('modoInstallazione: prompt nativo, istruzioni, oppure da aprire nel browser', () => {
  assert.equal(modoInstallazione({ piattaforma: 'android', puoInstallare: true }), 'prompt');
  assert.equal(modoInstallazione({ piattaforma: 'android', puoInstallare: false }), 'istruzioni');
  assert.equal(modoInstallazione({ piattaforma: 'ios', puoInstallare: true }), 'istruzioni', 'su iOS non esiste il prompt');
  assert.equal(modoInstallazione({ piattaforma: 'computer', puoInstallare: true }), 'prompt');
  assert.equal(modoInstallazione({ piattaforma: 'interno', puoInstallare: false }), 'non-disponibile');
});

test('statoInstallazione: installata, non pronta, dichiarata, ignorata, da proporre, mostrata, promemoria', () => {
  const b = { installata: false, configurato: true, oggi, stato: {} };
  assert.equal(statoInstallazione({ ...b, installata: true }), 'installata');
  assert.equal(statoInstallazione({ ...b, installata: true, stato: { basta: true } }), 'installata', 'aperta dall\'icona vince su tutto');
  assert.equal(statoInstallazione({ ...b, configurato: false }), 'non-pronta');
  assert.equal(statoInstallazione({ ...b, stato: { aggiunta: true } }), 'dichiarata');
  assert.equal(statoInstallazione({ ...b, stato: { basta: true } }), 'ignorata');
  assert.equal(statoInstallazione(b), 'da-proporre');
  assert.equal(statoInstallazione({ ...b, stato: { proposte: 1, prossima: '2026-11-27' } }), 'mostrata');
  assert.equal(statoInstallazione({ ...b, stato: { proposte: 1, prossima: '2026-11-24' } }), 'promemoria');
});

test('chiudere il suggerimento non vale come installazione: "più tardi" non segna mai "aggiunta"', () => {
  const s = dopoRisposta({}, 'piu-tardi', oggi);
  assert.equal(s.aggiunta, undefined);
  assert.equal(statoInstallazione({ installata: false, configurato: true, oggi, stato: s }), 'mostrata');
});

test('stesso account, due dispositivi: lo stato di uno non cambia la proposta dell\'altro', () => {
  // iPhone: installata, aperta dall'icona; tablet Android: aperto da Chrome, mai proposta
  const iphone = { installata: true, configurato: true, oggi, stato: { aggiunta: true } };
  const tablet = { installata: false, configurato: true, oggi, stato: {} };
  assert.equal(daProporre(iphone), null);
  assert.equal(daProporre(tablet), 'primo', 'sul tablet il suggerimento arriva');
  // il tablet ha una sua risposta: il telefono non ne risente e viceversa
  const dopo = dopoRisposta(tablet.stato, 'piu-tardi', oggi);
  assert.equal(daProporre({ ...tablet, stato: dopo }), null);
  assert.equal(daProporre({ ...iphone, installata: false, stato: {} }), 'primo', 'un iPhone senza icona riceve la sua proposta');
});

test('prima e dopo l\'installazione sullo stesso dispositivo', () => {
  const s0 = {};
  assert.equal(daProporre({ installata: false, configurato: true, oggi, stato: s0 }), 'primo');
  const s1 = dopoRisposta(s0, 'fatto', oggi); // l'installazione dichiara "aggiunta"
  assert.equal(daProporre({ installata: false, configurato: true, oggi, stato: s1 }), null);
  assert.equal(daProporre({ installata: true, configurato: true, oggi, stato: s1 }), null);
});

test('dopoPromptDisponibile: se il browser offre "Installa", l\'app non è installata: il vecchio "aggiunta" cade', () => {
  assert.deepEqual(dopoPromptDisponibile({ aggiunta: true, proposte: 1, prossima: '2026-11-27' }), { proposte: 1, prossima: '2026-11-27' });
  assert.deepEqual(dopoPromptDisponibile({ basta: true }), { basta: true }, 'non tocca la scelta "non chiedermelo più"');
  assert.deepEqual(dopoPromptDisponibile({}), {});
  assert.equal(daProporre({ installata: false, configurato: true, oggi, stato: dopoPromptDisponibile({ aggiunta: true }) }), 'primo');
});

test('lo stato dell\'installazione resta sul dispositivo: non è tra i dati sincronizzati con l\'account', async () => {
  const { readFileSync } = await import('node:fs');
  const archivio = readFileSync(new URL('../app/src/dati/archivio.js', import.meta.url), 'utf8');
  const sincronizzate = archivio.slice(archivio.indexOf('export const SINCRONIZZATE'), archivio.indexOf('const DA_SINCRONIZZARE'));
  assert.ok(sincronizzate.length > 20 && !/install/i.test(sincronizzate), 'medlymate.installa non deve essere sincronizzata');
  const installazione = readFileSync(new URL('../app/src/dati/installazione.js', import.meta.url), 'utf8');
  assert.ok(!/supabase|\/rest\/v1|fetch\(/.test(installazione), 'il rilevamento non parla con il database');
});
