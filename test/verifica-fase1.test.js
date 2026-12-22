// Verifica conclusiva della Fase 1 (03/12/2026): collisioni di sincronia, quantità di oggi, studio autonomo.
// Solo test: nessuna modifica al comportamento. I test marcati "LIMITE NOTO" fissano un comportamento che è un limite documentato.
import test from 'node:test';
import assert from 'node:assert/strict';
import { unisciStati } from '../src/core/sincronia.js';
import { giornata } from '../src/core/oggi.js';
import { registraStudioAutonomo, togliStudioAutonomo } from '../src/core/giorno.js';
import { registraPasto, impostaPasto, togliPasto, pastiDelGiorno } from '../src/core/abitudini.js';
import { aggiornaImpegno } from '../src/core/occupazioni.js';
import { punti } from '../src/core/traguardi.js';

const h = (x) => { const [a, b = 0] = String(x).split(':').map(Number); return a * 60 + b; };
const imp = (impegni = [], extra = {}) => ({ impostazioni: { impegni, ...extra } });
const i1 = { id: 'i1', nome: 'Palestra', ricorrente: true, giorni: [1], data: null, daMin: h('18'), aMin: h('19') };
const i2 = { id: 'i2', nome: 'Cena', ricorrente: false, giorni: [], data: '2026-12-10', daMin: h('20'), aMin: h('22') };
const i3 = { id: 'i3', nome: 'Cinema', ricorrente: false, giorni: [], data: '2026-12-11', daMin: h('21'), aMin: h('23') };
const impegniDi = (s) => s.impostazioni.impegni;

// ---------- A. sincronia ----------
test('A1 due impegni aggiunti da dispositivi diversi: restano entrambi', () => {
  const u = unisciStati(imp([i1]), imp([i1, i2]), imp([i1, i3]));
  assert.deepEqual(impegniDi(u).map((x) => x.id).sort(), ['i1', 'i2', 'i3']);
});
test('A2 stesso impegno, campi diversi: si sommano; stesso campo: vince il dispositivo in uso (locale)', () => {
  const l = imp([{ ...i1, nome: 'Nuoto', aMin: h('19:30') }]);
  const r = imp([{ ...i1, nome: 'Yoga' }]);
  const x = impegniDi(unisciStati(imp([i1]), l, r))[0];
  assert.equal(x.nome, 'Nuoto', 'conflitto sullo stesso campo: locale');
  assert.equal(x.aMin, h('19:30'), 'campo cambiato solo in locale: tenuto');
});
test('A3 cancellato su un dispositivo, intatto sull’altro (offline): resta cancellato, non ricompare', () => {
  const u = unisciStati(imp([i1, i2]), imp([i1]), imp([i1, i2]));
  assert.deepEqual(impegniDi(u).map((x) => x.id), ['i1']);
  const v = unisciStati(imp([i1, i2]), imp([i1, i2]), imp([i1])); // simmetrico
  assert.deepEqual(impegniDi(v).map((x) => x.id), ['i1']);
});
test('A4 cancellato su uno, MODIFICATO sull’altro: vince il dispositivo in uso (LIMITE NOTO: può perdere o far ricomparire)', () => {
  const locCancella = unisciStati(imp([i1, i2]), imp([i1]), imp([i1, { ...i2, nome: 'Cena fuori' }]));
  assert.deepEqual(impegniDi(locCancella).map((x) => x.id), ['i1'], 'se il locale ha cancellato, la modifica remota si perde');
  const locModifica = unisciStati(imp([i1, i2]), imp([i1, { ...i2, nome: 'Cena fuori' }]), imp([i1]));
  assert.deepEqual(impegniDi(locModifica).map((x) => x.id).sort(), ['i1', 'i2'], 'se il locale ha modificato, l’elemento cancellato altrove ricompare');
});
test('A5 stesso impegno aggiunto con lo stesso id da due dispositivi: un solo elemento', () => {
  const u = unisciStati(imp([]), imp([i2]), imp([i2]));
  assert.equal(impegniDi(u).length, 1);
});
test('A6 pasti: registrazioni su dispositivi diversi, date diverse: si sommano', () => {
  const a = { id: '2026-12-01', data: '2026-12-01', daMin: h('13'), aMin: h('13:45') };
  const b = { id: '2026-12-02', data: '2026-12-02', daMin: h('13:10'), aMin: h('13:55') };
  const base = { pastiStorico: { pranzo: [], cena: [] } };
  const u = unisciStati(imp([], base), imp([], { pastiStorico: { pranzo: [a], cena: [] } }), imp([], { pastiStorico: { pranzo: [b], cena: [] } }));
  assert.deepEqual(u.impostazioni.pastiStorico.pranzo.map((x) => x.id).sort(), ['2026-12-01', '2026-12-02']);
});
test('A7 pasti: stesso giorno su due dispositivi con orari diversi: una sola registrazione (locale)', () => {
  const a = { id: '2026-12-01', data: '2026-12-01', daMin: h('13'), aMin: h('13:45') };
  const b = { id: '2026-12-01', data: '2026-12-01', daMin: h('14'), aMin: h('14:30') };
  const u = unisciStati(imp([], { pastiStorico: { pranzo: [], cena: [] } }), imp([], { pastiStorico: { pranzo: [a], cena: [] } }), imp([], { pastiStorico: { pranzo: [b], cena: [] } }));
  assert.equal(u.impostazioni.pastiStorico.pranzo.length, 1);
  assert.equal(u.impostazioni.pastiStorico.pranzo[0].daMin, h('13'));
});
test('A8 pasti: una registrazione cancellata (Togli) non ricompare dopo la sincronia', () => {
  const a = { id: '2026-12-01', data: '2026-12-01', daMin: h('13'), aMin: h('13:45') };
  const base = { pastiStorico: { pranzo: [a], cena: [] } };
  const u = unisciStati(imp([], base), imp([], { pastiStorico: { pranzo: [], cena: [] } }), imp([], base));
  assert.deepEqual(u.impostazioni.pastiStorico.pranzo, []);
});
test('A9 LIMITE NOTO: registrazioni scritte dalla versione precedente (senza id) non si uniscono per elemento: l’elenco intero segue il dispositivo in uso', () => {
  const v = (n) => ({ daMin: h('13'), aMin: h('13:45'), n });
  const u = unisciStati(imp([], { pastiStorico: { pranzo: [v(1)], cena: [] } }), imp([], { pastiStorico: { pranzo: [v(1), v(2)], cena: [] } }), imp([], { pastiStorico: { pranzo: [v(1), v(3)], cena: [] } }));
  assert.equal(u.impostazioni.pastiStorico.pranzo.length, 2, 'una delle due aggiunte si perde finché le voci non hanno id');
});
test('A10 check-in e pastiNo concorrenti: campi diversi dello stesso giorno si sommano', () => {
  const g = '2026-12-03';
  const base = imp([], { perGiorno: { [g]: { eventi: [] } } });
  const l = imp([], { perGiorno: { [g]: { eventi: [], checkin: { energia: 3, ore: 4 } } } });
  const r = imp([], { perGiorno: { [g]: { eventi: [], pastiNo: ['pranzo'] } } });
  const x = unisciStati(base, l, r).impostazioni.perGiorno[g];
  assert.deepEqual(x.checkin, { energia: 3, ore: 4 });
  assert.deepEqual(x.pastiNo, ['pranzo']);
});
test('A11 riconciliazione dopo il ritorno online: più modifiche offline su due dispositivi convergono allo stesso stato', () => {
  const base = imp([i1]);
  const dev1 = imp([i1, i2]);                       // aggiunge
  const dev2 = imp([{ ...i1, nome: 'Nuoto' }, i3]); // modifica e aggiunge
  const a = unisciStati(base, dev1, dev2);
  const b = unisciStati(base, dev2, dev1);
  const norm = (s) => JSON.stringify(impegniDi(s).map((x) => x.id).sort());
  assert.equal(norm(a), norm(b));
  assert.equal(impegniDi(a).find((x) => x.id === 'i1').nome, 'Nuoto');
  assert.equal(impegniDi(a).length, 3);
});
test('A12 studio autonomo: registrazioni su due dispositivi si sommano; cancellazione resta', () => {
  const a = { esameId: 'E', minuti: 30, data: '2026-12-03', manuale: true, autonomo: true };
  const b = { ...a, minuti: 45 };
  const st = (f) => ({ fatti: f });
  const u = unisciStati({ fatti: {} }, st({ 'E|autonomo|a': a }), st({ 'E|autonomo|b': b }));
  assert.deepEqual(Object.keys(u.fatti).sort(), ['E|autonomo|a', 'E|autonomo|b']);
  const v = unisciStati(st({ 'E|autonomo|a': a, 'E|autonomo|b': b }), st({ 'E|autonomo|a': a }), st({ 'E|autonomo|a': a, 'E|autonomo|b': b }));
  assert.deepEqual(Object.keys(v.fatti), ['E|autonomo|a']);
});

// ---------- B. quantità di oggi ----------
const oggi = '2026-11-25';
const esami = [{ id: 'A', nome: 'A', data: '2027-01-15' }, { id: 'B', nome: 'B', data: '2027-01-20' }];
const piano = [{ esameId: 'A', data: oggi, minuti: 180, tipo: 'studio' }, { esameId: 'B', data: oggi, minuti: 120, tipo: 'studio' }];
const occ = (daMin, aMin) => ({ data: oggi, daMin, aMin, tipo: 'impegno', titolo: 'impegno', margine: 0, viaggio: false });

test('B le ore di oggi restano quelle: se lo spazio non basta la differenza è dichiarata; i campi di prima si ignorano', () => {
  for (const [occupazioni, fuori] of [[[occ(h('12'), h('13'))], 0], [[occ(h('8'), h('18'))], 60], [[occ(h('8'), h('22'))], 300]]) {
    const g = giornata({ oggi, occupazioni, pianificati: piano, esami });
    const avviso = g.avvisi.find((a) => a.tipo === 'senza-spazio');
    assert.equal(g.frase.includes('5 h di studio'), true);
    assert.equal(avviso?.titolo.startsWith(fuori === 60 ? '1 h non entra' : '5 h non entrano') ?? false, fuori > 0, `fuori ${fuori}`);
    const vecchio = giornata({ oggi, occupazioni, pianificati: piano, esami, opzioni: { perGiorno: { [oggi]: { ritardo: { da: 540, a: 700 }, ripartenza: 700 } } } });
    assert.deepEqual(vecchio, g);
  }
});

// ---------- C. studio autonomo ----------
test('C doppio invio nello stesso istante: stesso id, una sola registrazione; id diversi: due registrazioni (LIMITE NOTO dell’interfaccia)', () => {
  const x = registraStudioAutonomo({}, { esameId: 'E', minuti: 60, oggi: '2026-12-03', id: 'k' }).fatti;
  assert.equal(Object.keys(registraStudioAutonomo(x, { esameId: 'E', minuti: 60, oggi: '2026-12-03', id: 'k' }).fatti).length, 1);
  assert.equal(Object.keys(registraStudioAutonomo(x, { esameId: 'E', minuti: 60, oggi: '2026-12-03', id: 'k2' }).fatti).length, 2);
});
test('C nessun punto in nessuna combinazione di dati autonomi', () => {
  let f = {};
  for (let i = 0; i < 20; i++) f = registraStudioAutonomo(f, { esameId: 'E', minuti: 600, oggi: '2026-12-0' + (1 + (i % 3)), id: String(i) }).fatti;
  assert.equal(punti({ fatti: f, sessioni: [], esami: [] }).totale, 0);
  assert.deepEqual(Object.keys(togliStudioAutonomo(f, 'E|autonomo|3')).length, 19);
});

// ---------- D. pasti e impegni ----------
const base0 = { perGiorno: {}, pastiStorico: { pranzo: [], cena: [] }, impegni: [] };
test('D pasti: Togli vs Non oggi, conferma, solo oggi, di solito, futuro, un solo record per fascia/data', () => {
  const dom = '2026-12-03';
  let r = impostaPasto(base0, dom, 'pranzo', { daMin: h('13'), aMin: h('13:45') }, { id: 'a', oggi: dom });
  let s = { ...base0, pastiStorico: r.pastiStorico, perGiorno: { [dom]: r.giorno } };
  r = impostaPasto(s, dom, 'pranzo', { daMin: h('13:15'), aMin: h('14') }, { id: 'b', oggi: dom });
  s = { ...s, pastiStorico: r.pastiStorico, perGiorno: { [dom]: r.giorno } };
  assert.equal(s.pastiStorico.pranzo.length, 1);
  assert.equal(s.pastiStorico.pranzo[0].daMin, h('13:15'));
  const t = togliPasto(s, dom, 'pranzo');
  assert.equal(t.pastiStorico.pranzo.length, 0);
  assert.deepEqual(t.giorno.pastiNo, ['pranzo']);
  r = impostaPasto(s, '2026-12-09', 'cena', { daMin: h('20'), aMin: h('21') }, { id: 'c', oggi: dom });
  assert.equal(r.pastiStorico.cena.length, 0, 'futuro: non tocca l’abitudine');
  r = impostaPasto(s, dom, 'cena', { daMin: h('20'), aMin: h('21') }, { id: 'd', oggi: dom, soloOggi: true });
  assert.equal(r.pastiStorico.cena.length, 0, 'solo oggi: non tocca l’abitudine');
});
test('D impegni: modifica conserva id e campi, senza margini si toglie e si rimette, uscita improvvisa modificabile', () => {
  const uscita = { id: 'u1', nome: 'Uscita', ricorrente: false, giorni: [], data: '2026-12-03', daMin: h('15'), aMin: h('18'), senzaMargine: true };
  const r = aggiornaImpegno([uscita], 'u1', { aMin: h('19'), nome: 'Uscita con amici' });
  assert.deepEqual(r.impegni[0], { ...uscita, aMin: h('19'), nome: 'Uscita con amici' });
  const s = aggiornaImpegno(r.impegni, 'u1', { senzaMargine: false }).impegni[0];
  assert.equal(s.id, 'u1'); assert.equal(s.senzaMargine, undefined);
  assert.equal(aggiornaImpegno([s], 'u1', { senzaMargine: true }).impegni[0].senzaMargine, true);
});
