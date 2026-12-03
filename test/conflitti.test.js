// Conflitti tra dispositivi (03/12/2026): mai sovrapposizioni, mai edifici persi, stessa disposizione ovunque, niente spostamenti silenziosi.
import test from 'node:test';
import assert from 'node:assert/strict';
import { REPARTI, SPECIALI, OSPEDALE_INIZIALE, unisciOspedale } from '../src/core/ospedale.js';
import { GIORNO } from '../src/core/costruzione.js';
import { AREA, PIANO_BASE, collocaTutti, rettangolo } from '../src/core/terreno.js';
import { contoOspedale, acquistaFocus, spostaReparto, ricolloca, vistoAvviso, costruisciSpecialeSuTerreno as costruisciSpeciale, avvisiAperti, posizioni, ingombri, occupazione, riconcilia, costruitiFocus } from '../src/core/economia.js';
import { unisciStati } from '../src/core/sincronia.js';

const T = Date.parse('2026-12-10T00:00:00Z');
const t0 = T + 5 * GIORNO;
const FINE = t0 + 1000 * GIORNO;
const costo = (id) => REPARTI.find((r) => r.id === id).costo;
const vecchio = (ids) => ({ ...OSPEDALE_INIZIALE, acquisti: ids.map((id) => ({ id: `reparto:${id}`, tipo: 'reparto', voce: id, costo: costo(id), quando: '2026-11-01T10:00:00Z' })) });
const conto = (o, adesso = t0, puntiFocus = 100000) => contoOspedale({ attivazione: T, adesso, ospedale: o, storici: 9000, puntiFocus, corso: 'medicina' });
const compra = (o, id, posto, adesso = t0, tag = '') => acquistaFocus(o, id, conto(o, adesso), adesso, `cantiere:${id}:${adesso}${tag}`, posto);
const sovrapposti = (lista) => { for (let i = 0; i < lista.length; i++) for (let j = i + 1; j < lista.length; j++) { const a = lista[i], b = lista[j]; if (a.id !== b.id && a.c0 < b.c1 && b.c0 < a.c1 && a.r0 < b.r1 && b.r0 < a.r1) return [a.id, b.id]; } return null; };
const scenario = () => {
  const base = vecchio([]);
  const a = compra(base, 'igiene-orale', { c: 3, r: 3, rot: 0 }, t0, 'A').ospedale;
  const b = compra(base, 'oculistica', { c: 4, r: 4, rot: 0 }, t0 + 50, 'B').ospedale;
  return { a, b };
};

test('collocaTutti: chi arriva prima resta, chi arriva dopo passa al posto più vicino e il cambio è registrato', () => {
  const r = collocaTutti([{ id: 'igiene-orale', voluto: { c: 3, r: 3, rot: 0 }, quando: 1 }, { id: 'oculistica', voluto: { c: 4, r: 4, rot: 0 }, quando: 2 }]);
  assert.deepEqual(r.posti['igiene-orale'], { c: 3, r: 3, rot: 0 });
  assert.notDeepEqual(r.posti.oculistica, { c: 4, r: 4, rot: 0 });
  assert.equal(r.conflitti.length, 1);
  assert.equal(r.conflitti[0].id, 'oculistica');
  assert.deepEqual(r.conflitti[0].voluto, { c: 4, r: 4, rot: 0 });
  assert.equal(r.conflitti[0].con, 'igiene-orale');
  assert.deepEqual(r.senzaPosto, []);
});

test('collocaTutti: se non c’è più posto l’edificio NON si sovrappone e NON sparisce: resta senza posto, dichiarato', () => {
  const tutta = { id: 'muro', c0: AREA.c0, r0: AREA.r0, c1: AREA.c1, r1: AREA.r1 };
  const r = collocaTutti([{ id: 'laboratorio', voluto: { c: 3, r: 3, rot: 0 }, quando: 1 }], { ostacoli: [tutta] });
  assert.deepEqual(r.senzaPosto, ['laboratorio']);
  assert.equal(r.posti.laboratorio, undefined);
  assert.equal(r.lista.some((x) => x.id === 'laboratorio'), false, 'non occupa celle di nessuno');
  assert.equal(r.conflitti[0].assegnato, null);
});

test('un conflitto fra dispositivi diventa un avviso esplicito, con id uguale su ogni dispositivo', () => {
  const { a, b } = scenario();
  const ab = riconcilia(unisciOspedale(a, b), FINE), ba = riconcilia(unisciOspedale(b, a), FINE);
  assert.equal(ab.avvisi.length, 1);
  const v = ab.avvisi[0];
  assert.equal(v.tipo, 'spostato'); assert.equal(v.reparto, 'oculistica'); assert.equal(v.visto, false);
  assert.deepEqual(v.da, { c: 4, r: 4, rot: 0 });
  assert.deepEqual(v.a, ab.mappa.oculistica && { c: ab.mappa.oculistica.c, r: ab.mappa.oculistica.r, rot: ab.mappa.oculistica.rot });
  assert.deepEqual(ab.avvisi, ba.avvisi, 'stesso avviso, stesso id, in qualunque ordine');
  assert.equal(riconcilia(ab, FINE), ab, 'rifarlo non cambia nulla e non duplica avvisi');
});

test('due dispositivi che riconciliano lo stesso conflitto e poi si sincronizzano: un solo avviso, stessa disposizione', () => {
  const { a, b } = scenario();
  const u = unisciOspedale(a, b);
  const su1 = riconcilia(u, FINE), su2 = riconcilia(u, FINE + 1000);
  const m = unisciOspedale(su1, su2);
  assert.equal(m.avvisi.length, 1);
  assert.deepEqual(posizioni(m, FINE), posizioni(u, FINE));
  assert.equal(sovrapposti(ingombri(m, FINE)), null);
  // anche passando dall'unione a tre vie dell'app
  const tre = unisciStati({ ospedale: a }, { ospedale: su1 }, { ospedale: su2 });
  assert.equal(tre.ospedale.avvisi.length, 1);
});

test('nessun edificio e nessun progresso si perde in un conflitto: acquisti, cantieri e livelli restano', () => {
  const { a, b } = scenario();
  const u = riconcilia(unisciOspedale(a, b), FINE);
  assert.deepEqual(u.acquisti.map((x) => x.voce).sort(), ['igiene-orale', 'oculistica']);
  assert.equal(u.progetti.length, 2);
  assert.deepEqual(costruitiFocus(u, FINE).sort(), ['igiene-orale', 'oculistica']);
});

test('"visto": l’utente conferma di aver capito; la conferma si sincronizza (OR tra dispositivi) e non torna', () => {
  const { a, b } = scenario();
  const u = riconcilia(unisciOspedale(a, b), FINE);
  assert.equal(avvisiAperti(u, FINE).length, 1);
  const visto = vistoAvviso(u, u.avvisi[0].id);
  assert.equal(avvisiAperti(visto, FINE).length, 0);
  const m = unisciOspedale(u, visto);
  assert.equal(m.avvisi[0].visto, true, 'visto su un dispositivo vale su tutti');
  assert.equal(riconcilia(m, FINE).avvisi.length, 1, 'non si rigenera');
});

test('ricolloca: chi è stato spostato dal sistema può scegliere un posto, gratis e senza costruttore; vale una volta sola', () => {
  const { a, b } = scenario();
  const u = riconcilia(unisciOspedale(a, b), FINE);
  const prima = u.progetti.length;
  const r = ricolloca({ ospedale: u, id: 'oculistica', a: { c: 20, r: 3, rot: 0 }, adesso: FINE });
  assert.equal(r.errore, null);
  assert.deepEqual(posizioni(r.ospedale, FINE).oculistica, { c: 20, r: 3, rot: 0 });
  assert.equal(r.ospedale.progetti.length, prima, 'nessun costruttore usato');
  assert.equal(r.ospedale.acquisti.length, u.acquisti.length, 'nessun costo');
  assert.equal(avvisiAperti(r.ospedale, FINE).length, 0);
  const di_nuovo = ricolloca({ ospedale: r.ospedale, id: 'oculistica', a: { c: 25, r: 3, rot: 0 }, adesso: FINE });
  assert.ok(di_nuovo.errore, 'senza un avviso aperto non è uno spostamento gratuito');
});

test('ricolloca vale anche mentre il reparto è in cantiere: il lavoro non si ferma e non si perde', () => {
  const { a, b } = scenario();
  const u = riconcilia(unisciOspedale(a, b), FINE);
  const inCorso = { ...u, progetti: u.progetti.map((p) => (p.reparto === 'oculistica' ? { ...p, fine: FINE + 3600000 } : p)) };
  assert.ok(avvisiAperti(inCorso, FINE).some((v) => v.reparto === 'oculistica'));
  const r = ricolloca({ ospedale: inCorso, id: 'oculistica', a: { c: 20, r: 3, rot: 0 }, adesso: FINE });
  assert.equal(r.errore, null);
  assert.deepEqual(r.ospedale.progetti, inCorso.progetti, 'cantiere intatto');
  assert.equal(avvisiAperti(r.ospedale, FINE).length, 0);
});

test('ricolloca rifiuta posti non validi e reparti che non hanno un avviso', () => {
  const { a, b } = scenario();
  const u = riconcilia(unisciOspedale(a, b), FINE);
  assert.ok(ricolloca({ ospedale: u, id: 'oculistica', a: { c: 12, r: 12, rot: 0 }, adesso: FINE }).errore, 'sul corpo dell’ospedale');
  assert.ok(ricolloca({ ospedale: u, id: 'igiene-orale', a: { c: 20, r: 3, rot: 0 }, adesso: FINE }).errore, 'questo reparto non è stato toccato');
});

test('spostamenti concorrenti dello stesso reparto: un solo lavoro attivo, vale l’ultimo, uguale in ogni ordine', () => {
  const o = vecchio(['radiologia']);
  const c = conto(o);
  const a = spostaReparto({ ospedale: o, id: 'radiologia', a: { c: 3, r: 3, rot: 0 }, conto: c, adesso: t0, idProgetto: 'A' }).ospedale;
  const b = spostaReparto({ ospedale: o, id: 'radiologia', a: { c: 20, r: 3, rot: 0 }, conto: c, adesso: t0 + 60000, idProgetto: 'B' }).ospedale;
  for (const m of [unisciOspedale(a, b), unisciOspedale(b, a)]) {
    const sp = m.progetti.filter((p) => p.tipo === 'spostamento');
    assert.equal(sp.length, 1, 'il lavoro superato non occupa un costruttore');
    assert.equal(sp[0].id, 'B');
    assert.deepEqual(posizioni(m, FINE).radiologia, { c: 20, r: 3, rot: 0 });
  }
});

test('spostamenti uno dopo l’altro (non concorrenti) restano tutti nello storico', () => {
  let o = vecchio(['radiologia']);
  o = spostaReparto({ ospedale: o, id: 'radiologia', a: { c: 3, r: 3, rot: 0 }, conto: conto(o), adesso: t0, idProgetto: 'A' }).ospedale;
  const dopo = t0 + 10 * GIORNO;
  o = spostaReparto({ ospedale: o, id: 'radiologia', a: { c: 20, r: 3, rot: 0 }, conto: conto(o, dopo), adesso: dopo, idProgetto: 'B' }).ospedale;
  const m = unisciOspedale(o, o);
  assert.equal(m.progetti.filter((p) => p.tipo === 'spostamento').length, 2);
});

test('acquisti simultanei di reparti diversi con un solo costruttore libero: nessuno si perde, il tetto si dichiara', () => {
  const base = vecchio([]);                        // stadio 0: un solo costruttore
  const a = compra(base, 'laboratorio', { c: 3, r: 3, rot: 0 }, t0, 'A').ospedale;
  const b = compra(base, 'medicina-generale', { c: 8, r: 3, rot: 0 }, t0 + 10, 'B').ospedale;
  const m = unisciOspedale(a, b);
  assert.equal(m.progetti.length, 2, 'nessun lavoro viene cancellato');
  const c = conto(m, t0 + 20);
  assert.equal(c.costruttoriLiberi, 0, 'nessun nuovo lavoro finché uno non finisce');
  assert.ok(c.costruttoriOltre >= 1, 'il sovraccarico è dichiarato, non nascosto');
});

test('saldo superato da due acquisti simultanei: si dichiara il debito, i prossimi punti lo coprono, nessuna perdita', () => {
  const base = vecchio([]);
  const poveri = 260;                              // basta per un solo reparto da 250
  const a = acquistaFocus(base, 'laboratorio', conto(base, t0, poveri), t0, 'cA', { c: 3, r: 3, rot: 0 }).ospedale;
  const b = acquistaFocus(base, 'medicina-generale', conto(base, t0, poveri), t0 + 10, 'cB', { c: 8, r: 3, rot: 0 }).ospedale;
  const m = unisciOspedale(a, b);
  const c = conto(m, t0 + 20, poveri);
  assert.equal(c.saldo, 0);
  assert.ok(c.debito > 0, 'il debito è visibile');
  assert.equal(conto(m, t0 + 20, poveri + c.debito).debito, 0, 'guadagnando di più il debito sparisce');
});

test('reparti speciali: si scelgono il posto e si spostano subito, senza costo né costruttore', () => {
  const s = SPECIALI[0];
  const o = vecchio([]);
  const x = costruisciSpeciale(o, s.id, s.insieme, new Date(t0).toISOString(), { c: 3, r: 3, rot: 0 });
  assert.equal(x.errore, null);
  assert.deepEqual(posizioni(x.ospedale, FINE)[s.id], { c: 3, r: 3, rot: 0 });
  const y = spostaReparto({ ospedale: x.ospedale, id: s.id, a: { c: 20, r: 3, rot: 0 }, conto: conto(x.ospedale), adesso: t0 + 1, idProgetto: 'sp' });
  assert.equal(y.errore, null);
  assert.deepEqual(posizioni(y.ospedale, t0 + 1)[s.id], { c: 20, r: 3, rot: 0 }, 'subito, non a tempo');
  assert.equal((y.ospedale.progetti ?? []).length, 0);
  assert.ok(costruisciSpeciale(o, s.id, s.insieme, 'x', { c: 12, r: 12, rot: 0 }).errore, 'stesse regole: non sul corpo');
});

test('dopo i conflitti la disposizione dei 42 reparti non ha sovrapposizioni, in qualunque ordine di unione', () => {
  const ids = [...REPARTI.filter((r) => !['giardino', 'eliporto'].includes(r.id)).map((r) => r.id)];
  const mia = vecchio(ids); const altra = vecchio(ids);
  mia.mappa = {}; altra.mappa = {};
  ids.forEach((id, i) => { mia.mappa[id] = { ...PIANO_BASE[id], quando: 100 + i }; altra.mappa[id] = { c: 5 + (i % 6) * 3, r: 3 + Math.floor(i / 6) * 3, rot: 0, quando: 100 + i }; });
  const ab = unisciOspedale(mia, altra), ba = unisciOspedale(altra, mia);
  assert.equal(sovrapposti(ingombri(ab, FINE)), null);
  assert.deepEqual(posizioni(ab, FINE), posizioni(ba, FINE));
  assert.equal(Object.keys(posizioni(ab, FINE)).length, ids.length, 'nessuno sparisce');
});
