// Completamento del sistema pasti (02/12/2026): una registrazione per fascia e per giorno, conferma rapida,
// "Togli" persistente, giorni futuri, merge sicuro tra dispositivi.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  registraPasto, storicoPasti, modelloPasti, apprendimento, pastiDelGiorno,
  impostaPasto, togliPasto, rifiutaPasto,
} from '../src/core/abitudini.js';
import { unisciStati } from '../src/core/sincronia.js';
import { addDays } from '../src/core/dates.js';

const h = (hh, mm = 0) => hh * 60 + mm;
const OGGI = '2026-11-25';
const giorni = (n) => Array.from({ length: n }, (_, i) => addDays('2026-11-01', i));
const conModello = (n = 14) => {
  let imp = {};
  for (const data of giorni(n)) imp = { ...imp, pastiStorico: registraPasto(imp, { data, daMin: h(13), aMin: h(13, 45) }) };
  return imp;
};

test('una sola registrazione per fascia e per giorno: tre salvataggi dello stesso pranzo ne contano una', () => {
  let imp = {};
  for (let i = 0; i < 3; i++) imp = { ...imp, pastiStorico: registraPasto(imp, { data: OGGI, daMin: h(13), aMin: h(13, 45) }) };
  assert.equal(imp.pastiStorico.pranzo.length, 1);
});

test('lo stesso giorno, un orario diverso: la registrazione si corregge, non si somma', () => {
  let imp = { pastiStorico: registraPasto({}, { data: OGGI, daMin: h(13), aMin: h(13, 45) }) };
  imp = { ...imp, pastiStorico: registraPasto(imp, { data: OGGI, daMin: h(13, 30), aMin: h(14, 15) }) };
  assert.deepEqual(imp.pastiStorico.pranzo.map((r) => [r.data, r.daMin]), [[OGGI, h(13, 30)]]);
});

test('pranzo e cena dello stesso giorno sono due registrazioni indipendenti', () => {
  let imp = {};
  imp = { ...imp, pastiStorico: registraPasto(imp, { data: OGGI, daMin: h(13), aMin: h(13, 45) }) };
  imp = { ...imp, pastiStorico: registraPasto(imp, { data: OGGI, daMin: h(20), aMin: h(20, 45) }) };
  assert.equal(imp.pastiStorico.pranzo.length, 1);
  assert.equal(imp.pastiStorico.cena.length, 1);
});

test('14 giorni diversi bastano, 13 giorni (anche con ripetizioni) no', () => {
  const tredici = conModello(13);
  assert.equal(apprendimento(storicoPasti(tredici)).pranzo.mancano, 1);
  assert.deepEqual(modelloPasti(storicoPasti(tredici)), {});
  const rip = { ...tredici, pastiStorico: registraPasto(tredici, { data: giorni(13)[12], daMin: h(13), aMin: h(13, 45) }) };
  assert.equal(apprendimento(storicoPasti(rip)).pranzo.n, 13, 'ripetere lo stesso giorno non conta');
  assert.ok(modelloPasti(storicoPasti(conModello(14))).pranzo);
});

test('la mediana usa le ultime 14 per data, anche se una vecchia data si registra dopo', () => {
  let imp = conModello(14); // 14 giorni alle 13:00
  imp = { ...imp, pastiStorico: registraPasto(imp, { data: '2026-10-01', daMin: h(11), aMin: h(11, 45) }) }; // più vecchia: fuori dalle ultime 14
  assert.equal(modelloPasti(storicoPasti(imp)).pranzo.daMin, h(13));
});

test('impostaPasto «Di solito» oggi: evento confermato e una registrazione', () => {
  const r = impostaPasto({}, OGGI, 'pranzo', { daMin: h(13), aMin: h(13, 45) }, { soloOggi: false, id: 'p1', oggi: OGGI });
  assert.equal(r.errore ?? null, null);
  assert.equal(r.pastiStorico.pranzo.length, 1);
  assert.equal(r.giorno.eventi[0].confermato, true);
  assert.equal(r.giorno.eventi[0].occasionale, undefined);
});

test('impostaPasto «Solo oggi»: eccezione, nessuna registrazione, e toglie quella già data per quel giorno', () => {
  const imp = { pastiStorico: registraPasto({}, { data: OGGI, daMin: h(13), aMin: h(13, 45) }), perGiorno: { [OGGI]: { eventi: [{ id: 'p1', tipo: 'pasto', daMin: h(13), aMin: h(13, 45), confermato: true }] } } };
  const r = impostaPasto(imp, OGGI, 'pranzo', { daMin: h(14), aMin: h(14, 30) }, { soloOggi: true, id: 'p2', oggi: OGGI });
  assert.equal(r.pastiStorico.pranzo.length, 0);
  assert.deepEqual(r.giorno.eventi.map((e) => [e.id, e.occasionale]), [['p2', true]]);
});

test('conferma rapida: «Pranzo fatto alle 13:00» registra l’orario previsto; mai automatica', () => {
  const imp = conModello(14);
  const prima = apprendimento(storicoPasti(imp)).pranzo.n;
  const previsto = pastiDelGiorno(imp, OGGI).find((p) => p.fascia === 'pranzo');
  assert.equal(previsto.origine, 'previsto');
  // l'orario trascorso non conferma nulla: senza conferma il conteggio non cambia
  assert.equal(apprendimento(storicoPasti(imp)).pranzo.n, prima);
  const r = impostaPasto(imp, OGGI, 'pranzo', { daMin: previsto.daMin, aMin: previsto.aMin }, { soloOggi: false, id: 'c1', oggi: OGGI });
  assert.equal(r.pastiStorico.pranzo.at(-1).data, OGGI);
  assert.equal(r.pastiStorico.pranzo.length, 15, 'oggi è un giorno nuovo: 15 giorni distinti, il modello usa le ultime 14');
});

test('conferma con orario corretto prima di confermare', () => {
  const imp = conModello(14);
  const r = impostaPasto(imp, OGGI, 'pranzo', { daMin: h(13, 20), aMin: h(14, 5) }, { soloOggi: false, id: 'c2', oggi: OGGI });
  assert.equal(r.giorno.eventi[0].daMin, h(13, 20));
  assert.equal(r.pastiStorico.pranzo.at(-1).daMin, h(13, 20));
});

test('non si conferma un pasto di un giorno futuro: è solo una modifica di quel giorno', () => {
  const futuro = addDays(OGGI, 3);
  const r = impostaPasto(conModello(14), futuro, 'pranzo', { daMin: h(14), aMin: h(14, 45) }, { soloOggi: false, id: 'f1', oggi: OGGI });
  assert.equal(r.giorno.eventi[0].occasionale, true);
  assert.equal(r.pastiStorico.pranzo.length, 14, 'nessuna registrazione dal futuro');
});

test('giornate future: pasto modificato solo per quella data, abitudine e altri giorni invariati', () => {
  const imp = conModello(14);
  const futuro = addDays(OGGI, 3);
  const r = impostaPasto(imp, futuro, 'pranzo', { daMin: h(14), aMin: h(14, 45) }, { soloOggi: true, id: 'f2', oggi: OGGI });
  const dopo = { ...imp, pastiStorico: r.pastiStorico, perGiorno: { [futuro]: r.giorno } };
  assert.equal(pastiDelGiorno(dopo, futuro).find((p) => p.fascia === 'pranzo').daMin, h(14));
  assert.equal(pastiDelGiorno(dopo, addDays(futuro, 1)).find((p) => p.fascia === 'pranzo').daMin, h(13));
  assert.equal(modelloPasti(storicoPasti(dopo)).pranzo.daMin, h(13));
});

test('Togli: la previsione non ricompare per quella data, l’abitudine resta', () => {
  const imp = conModello(14);
  const conEvento = { ...imp, perGiorno: { [OGGI]: { eventi: [{ id: 'x', tipo: 'pasto', daMin: h(14), aMin: h(14, 30), occasionale: true }] } } };
  const r = togliPasto(conEvento, OGGI, 'pranzo');
  const dopo = { ...conEvento, pastiStorico: r.pastiStorico, perGiorno: { [OGGI]: r.giorno } };
  assert.deepEqual(pastiDelGiorno(dopo, OGGI).filter((p) => p.fascia === 'pranzo'), []);
  assert.deepEqual(r.giorno.pastiNo, ['pranzo']);
  assert.equal(pastiDelGiorno(dopo, addDays(OGGI, 1)).find((p) => p.fascia === 'pranzo').daMin, h(13), 'domani il pranzo c’è ancora');
  assert.equal(modelloPasti(storicoPasti(dopo)).pranzo.daMin, h(13));
});

test('Togli su un pasto confermato: la registrazione di quel giorno sparisce (non l’ha consumato)', () => {
  const imp = conModello(14);
  const c = impostaPasto(imp, OGGI, 'pranzo', { daMin: h(13), aMin: h(13, 45) }, { soloOggi: false, id: 'c1', oggi: OGGI });
  const conferma = { ...imp, pastiStorico: c.pastiStorico, perGiorno: { [OGGI]: c.giorno } };
  const r = togliPasto(conferma, OGGI, 'pranzo');
  assert.equal(r.pastiStorico.pranzo.some((x) => x.data === OGGI), false);
});

test('Aggiungi dopo Togli: il pasto torna per quella data', () => {
  const imp = conModello(14);
  const t = togliPasto(imp, OGGI, 'pranzo');
  const dopo = { ...imp, perGiorno: { [OGGI]: t.giorno } };
  const r = impostaPasto(dopo, OGGI, 'pranzo', { daMin: h(13, 30), aMin: h(14, 15) }, { soloOggi: true, id: 'a1', oggi: OGGI });
  assert.deepEqual(r.giorno.pastiNo ?? [], []);
  assert.equal(r.giorno.eventi.length, 1);
});

test('«Non oggi» su una previsione: nessun evento, nessuna registrazione', () => {
  const imp = conModello(14);
  const g = rifiutaPasto({ eventi: [] }, 'pranzo');
  assert.deepEqual(g.pastiNo, ['pranzo']);
  assert.equal(storicoPasti(imp).pranzo.length, 14);
});

test('eccezioni ripetute «Solo oggi» in 10 giorni diversi non cambiano il modello', () => {
  let imp = conModello(14);
  for (const data of giorni(10).map((d) => addDays(d, 40))) {
    const r = impostaPasto(imp, data, 'pranzo', { daMin: h(14, 30), aMin: h(15) }, { soloOggi: true, id: `e${data}`, oggi: data });
    imp = { ...imp, pastiStorico: r.pastiStorico, perGiorno: { ...(imp.perGiorno ?? {}), [data]: r.giorno } };
  }
  assert.equal(modelloPasti(storicoPasti(imp)).pranzo.daMin, h(13));
  assert.equal(storicoPasti(imp).pranzo.length, 14);
});

test('cena e pranzo: togliere il pranzo non tocca la cena', () => {
  let imp = {};
  for (const data of giorni(14)) {
    imp = { ...imp, pastiStorico: registraPasto(imp, { data, daMin: h(13), aMin: h(13, 45) }) };
    imp = { ...imp, pastiStorico: registraPasto(imp, { data, daMin: h(20), aMin: h(20, 45) }) };
  }
  const t = togliPasto(imp, OGGI, 'pranzo');
  assert.deepEqual(t.giorno.pastiNo, ['pranzo']);
  assert.ok(pastiDelGiorno({ ...imp, perGiorno: { [OGGI]: t.giorno } }, OGGI).some((p) => p.fascia === 'cena'));
});

// ---- Sincronizzazione tra dispositivi: i due insiemi si uniscono per id, senza sostituire l'intero elenco ----
const reg = (data, daMin = h(13)) => ({ id: data, data, daMin, aMin: daMin + 45 });
const stato = (pranzo, extra = {}) => ({ impostazioni: { configurato: true, pastiStorico: { pranzo, cena: [] }, ...extra } });

test('sync: due dispositivi registrano giorni diversi → restano entrambe le registrazioni', () => {
  const base = stato([reg('2026-11-01')]);
  const iphone = stato([reg('2026-11-01'), reg('2026-11-02')]);
  const ipad = stato([reg('2026-11-01'), reg('2026-11-03')]);
  const u = unisciStati(base, iphone, ipad).impostazioni.pastiStorico.pranzo.map((r) => r.id).sort();
  assert.deepEqual(u, ['2026-11-01', '2026-11-02', '2026-11-03']);
});

test('sync: lo stesso giorno registrato su due dispositivi resta una sola registrazione', () => {
  const base = stato([]);
  const u = unisciStati(base, stato([reg('2026-11-02')]), stato([reg('2026-11-02')])).impostazioni.pastiStorico.pranzo;
  assert.equal(u.length, 1);
});

test('sync: un dispositivo toglie una registrazione e l’altro ne aggiunge un’altra → la tolta resta tolta', () => {
  const base = stato([reg('2026-11-01'), reg('2026-11-02')]);
  const iphone = stato([reg('2026-11-01')]); // ha tolto il 2
  const ipad = stato([reg('2026-11-01'), reg('2026-11-02'), reg('2026-11-03')]);
  assert.deepEqual(unisciStati(base, iphone, ipad).impostazioni.pastiStorico.pranzo.map((r) => r.id).sort(), ['2026-11-01', '2026-11-03']);
});

test('sync: conflitto sullo stesso elemento (orario diverso) → vince il dispositivo in uso, esplicitamente', () => {
  const base = stato([reg('2026-11-01', h(13))]);
  const u = unisciStati(base, stato([reg('2026-11-01', h(14))]), stato([reg('2026-11-01', h(12))])).impostazioni.pastiStorico.pranzo;
  assert.equal(u.length, 1);
  assert.equal(u[0].daMin, h(14));
});

test('sync: impegni diversi aggiunti su due dispositivi si sommano', () => {
  const i = (id) => ({ id, nome: id, ricorrente: false, giorni: [], data: '2026-12-01', daMin: h(18), aMin: h(19) });
  const base = stato([], { impegni: [i('a')] });
  const u = unisciStati(base, stato([], { impegni: [i('a'), i('b')] }), stato([], { impegni: [i('a'), i('c')] })).impostazioni.impegni.map((x) => x.id).sort();
  assert.deepEqual(u, ['a', 'b', 'c']);
});

test('sync: modifica di un impegno su un dispositivo e di un altro su un altro → entrambe restano', () => {
  const i = (id, nome) => ({ id, nome, ricorrente: false, giorni: [], data: '2026-12-01', daMin: h(18), aMin: h(19) });
  const base = stato([], { impegni: [i('a', 'Palestra'), i('b', 'Cena')] });
  const u = unisciStati(base, stato([], { impegni: [i('a', 'Nuoto'), i('b', 'Cena')] }), stato([], { impegni: [i('a', 'Palestra'), i('b', 'Cena fuori')] })).impostazioni.impegni;
  assert.deepEqual(u.map((x) => [x.id, x.nome]), [['a', 'Nuoto'], ['b', 'Cena fuori']]);
});

test('sync: un impegno tolto su un dispositivo e modificato sull’altro → conflitto risolto a favore del dispositivo in uso (la modifica)', () => {
  const i = (nome) => ({ id: 'a', nome, ricorrente: false, giorni: [], data: '2026-12-01', daMin: h(18), aMin: h(19) });
  const base = stato([], { impegni: [i('Palestra')] });
  const u = unisciStati(base, stato([], { impegni: [i('Nuoto')] }), stato([], { impegni: [] })).impostazioni.impegni;
  assert.deepEqual(u.map((x) => x.nome), ['Nuoto']);
});
