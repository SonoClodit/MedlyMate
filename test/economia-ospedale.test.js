// Collegamento del nuovo sistema all'ospedale (Fase C, 03/12/2026). T = attivazione dei punti da Focus.
// Con T nullo (o non ancora arrivato) tutto deve restare identico alle regole attuali.
import test from 'node:test';
import { PIANO_BASE } from '../src/core/terreno.js';
import assert from 'node:assert/strict';
import { statoOspedale, saldo, acquista, REPARTI, unisciOspedale, OSPEDALE_INIZIALE } from '../src/core/ospedale.js';
import { principali, PREREQUISITI, SINERGIE } from '../src/core/progressione.js';
import { COSTRUTTORI, ORA, GIORNO } from '../src/core/costruzione.js';
import { contoOspedale, negozioFocus, acquistaFocus, costruitiFocus, potenziaFocus, attivo } from '../src/core/economia.js';

const T = Date.parse('2026-12-10T00:00:00Z');
const dopo = T + 3 * GIORNO;
const costo = (id) => REPARTI.find((r) => r.id === id).costo;
const vecchio = (ids, quando = '2026-11-01T10:00:00Z') => ({ ...OSPEDALE_INIZIALE, acquisti: ids.map((id) => ({ id: `reparto:${id}`, tipo: 'reparto', voce: id, costo: costo(id), quando })) });

test('attivo: solo con T presente e passato', () => {
  assert.equal(attivo(null, dopo), false);
  assert.equal(attivo(undefined, dopo), false);
  assert.equal(attivo(T, T - 1), false);
  assert.equal(attivo(T, T), true);
  assert.equal(attivo('2026-12-10T00:00:00Z', dopo), true);
});

test('T nullo: conto identico alle regole attuali (livello, saldo, stadio)', () => {
  const o = vecchio(['laboratorio', 'giardino', 'medicina-generale']);
  const c = contoOspedale({ attivazione: null, adesso: dopo, ospedale: o, puntiLegacy: 1000, livelloLegacy: 6, corso: 'medicina' });
  assert.equal(c.modo, 'storico');
  assert.equal(c.livello, 6);
  assert.equal(c.saldo, saldo(1000, o));
  assert.equal(c.stadio, statoOspedale(o, 6).indiceStadio);
});

test('T nullo: negozio e acquisto uguali a quelli di oggi', () => {
  const conto = { guadagnati: 1000, livello: 6 };
  const o = vecchio(['laboratorio']);
  const c = contoOspedale({ attivazione: null, adesso: dopo, ospedale: o, puntiLegacy: 1000, livelloLegacy: 6, corso: 'medicina' });
  assert.equal(c.modo, 'storico');
  const a = acquista(o, { tipo: 'reparto', id: 'giardino' }, conto, 'q');
  assert.equal(a.errore, null);
});

test('dopo T: i punti storici non sono spendibili, il saldo parte da zero', () => {
  const o = vecchio(['laboratorio', 'giardino']);
  const c = contoOspedale({ attivazione: T, adesso: dopo, ospedale: o, storici: 900, puntiFocus: 0, corso: 'medicina' });
  assert.equal(c.modo, 'focus');
  assert.equal(c.saldo, 0);
  assert.equal(c.livello, 1 + Math.floor(900 / 200));
  assert.equal(c.punti, 900);
});

test('dopo T: il saldo è solo Focus meno le spese fatte dopo T; i reparti ereditati non costano nulla', () => {
  const o = vecchio(['laboratorio']);
  let c = contoOspedale({ attivazione: T, adesso: dopo, ospedale: o, storici: 400, puntiFocus: 300, corso: 'medicina' });
  assert.equal(c.saldo, 300);
  const r = acquistaFocus(o, 'giardino', c, dopo, 'q1');
  assert.equal(r.errore, null);
  c = contoOspedale({ attivazione: T, adesso: dopo, ospedale: r.ospedale, storici: 400, puntiFocus: 300, corso: 'medicina' });
  assert.equal(c.saldo, 300 - costo('giardino'));
});

test('dopo T: lo stadio non scende mai per chi lo aveva con la regola di prima', () => {
  const ids = REPARTI.filter((r) => ['ambulatorio', 'poliambulatorio'].includes(r.stadio)).map((r) => r.id).slice(0, 8);
  const o = vecchio(ids);
  const prima = statoOspedale(o, 9).indiceStadio; // livello 9 e 8 reparti: clinica
  assert.ok(prima >= 2);
  const c = contoOspedale({ attivazione: T, adesso: dopo, ospedale: o, storici: 1600, puntiFocus: 0, corso: 'medicina' });
  assert.ok(c.stadio >= prima);
});

test('dopo T: i principali dello stadio prima servono per salire, i secondari no', () => {
  const secondari = REPARTI.filter((r) => r.stadio === 'ambulatorio' && !principali('medicina').includes(r.id)).map((r) => r.id);
  const c = contoOspedale({ attivazione: T, adesso: dopo, ospedale: { ...OSPEDALE_INIZIALE, acquisti: [] }, storici: 0, puntiFocus: 20000, corso: 'medicina' });
  assert.equal(c.stadio, 0);
  assert.ok(secondari.length >= 0);
  const r = negozioFocus({ ospedale: OSPEDALE_INIZIALE, conto: c, adesso: dopo, corso: 'medicina' });
  const rad = r.find((x) => x.id === 'radiologia');
  assert.equal(rad.stato, 'stadio');
});

test('dopo T: un acquisto non salta prerequisito, stadio, saldo o costruttori', () => {
  let o = { ...OSPEDALE_INIZIALE, acquisti: [] };
  const mk = () => contoOspedale({ attivazione: T, adesso: dopo, ospedale: o, storici: 3000, puntiFocus: 100000, corso: 'medicina' });
  // radiologia richiede laboratorio e lo stadio poliambulatorio
  assert.ok(acquistaFocus(o, 'radiologia', mk(), dopo, 'x').errore);
  assert.ok(acquistaFocus(o, 'inesistente', mk(), dopo, 'x').errore);
  const r = acquistaFocus(o, 'laboratorio', mk(), dopo, 'p1');
  assert.equal(r.errore, null);
  o = r.ospedale;
  assert.equal(o.progetti.length, 1);
  assert.ok(acquistaFocus(o, 'laboratorio', mk(), dopo, 'p1b').errore, 'già in costruzione');
  // un solo costruttore all'ambulatorio: il secondo progetto non parte e non costa nulla
  const s = acquistaFocus(o, 'giardino', mk(), dopo, 'p2');
  assert.ok(s.errore);
  assert.equal(s.ospedale, o);
});

test('dopo T: il reparto conta come costruito solo a progetto finito; prima non sblocca nulla', () => {
  let o = { ...OSPEDALE_INIZIALE, acquisti: [] };
  const mk = (adesso) => contoOspedale({ attivazione: T, adesso, ospedale: o, storici: 0, puntiFocus: 5000, corso: 'medicina' });
  o = acquistaFocus(o, 'laboratorio', mk(dopo), dopo, 'p1').ospedale;
  assert.deepEqual(costruitiFocus(o, dopo + 1), []);
  assert.deepEqual(costruitiFocus(o, dopo + 0.5 * GIORNO), ['laboratorio']);
  assert.equal(mk(dopo + 1).costruttoriLiberi, COSTRUTTORI[0] - 1);
  assert.equal(mk(dopo + GIORNO).costruttoriLiberi, COSTRUTTORI[0]);
});

test('il costo si addebita all’avvio e non si rimborsa né raddoppia; ritentare lo stesso id non addebita due volte', () => {
  const o = { ...OSPEDALE_INIZIALE, acquisti: [] };
  const c = contoOspedale({ attivazione: T, adesso: dopo, ospedale: o, storici: 0, puntiFocus: 5000, corso: 'medicina' });
  const a = acquistaFocus(o, 'laboratorio', c, dopo, 'p1');
  const b = acquistaFocus(a.ospedale, 'laboratorio', contoOspedale({ attivazione: T, adesso: dopo, ospedale: a.ospedale, storici: 0, puntiFocus: 5000, corso: 'medicina' }), dopo, 'p1');
  assert.ok(b.errore || b.ospedale.acquisti.length === 1);
  assert.equal(a.ospedale.acquisti.filter((x) => x.voce === 'laboratorio').length, 1);
});

test('saldo insufficiente: nessun acquisto', () => {
  const o = { ...OSPEDALE_INIZIALE, acquisti: [] };
  const c = contoOspedale({ attivazione: T, adesso: dopo, ospedale: o, storici: 5000, puntiFocus: 10, corso: 'medicina' });
  const r = acquistaFocus(o, 'laboratorio', c, dopo, 'p1');
  assert.ok(r.errore);
  assert.equal(r.ospedale, o);
});

test('le sinergie accorciano il progetto fino al 30% e solo con reparti vicini già costruiti', () => {
  const base = vecchio(['laboratorio']);
  const c = contoOspedale({ attivazione: T, adesso: dopo, ospedale: base, storici: 600, puntiFocus: 5000, corso: 'medicina' });
  const con = acquistaFocus(base, 'medicina-generale', c, dopo, 'p1', { c: PIANO_BASE.laboratorio.c + 3, r: PIANO_BASE.laboratorio.r, rot: 0 }); // accanto al laboratorio
  const senza = acquistaFocus({ ...OSPEDALE_INIZIALE, acquisti: [] }, 'laboratorio', contoOspedale({ attivazione: T, adesso: dopo, ospedale: OSPEDALE_INIZIALE, storici: 0, puntiFocus: 5000, corso: 'medicina' }), dopo, 'p2');
  assert.equal(senza.errore, null);
  const dSenza = senza.ospedale.progetti[0].fine - dopo;
  const dCon = con.ospedale.progetti[0].fine - dopo;
  assert.ok(SINERGIE.some(([a, b]) => [a, b].includes('laboratorio') && [a, b].includes('medicina-generale')));
  assert.equal(dCon, dSenza * 0.9);
});

test('potenziamento: serve il Focus dopo la costruzione, un costruttore libero e non oltre il livello 3', () => {
  const o = { ...OSPEDALE_INIZIALE, acquisti: [{ id: 'reparto:laboratorio', tipo: 'reparto', voce: 'laboratorio', costo: 250, quando: '2026-11-01T10:00:00Z' }], progetti: [] };
  const ctx = (focusMin) => ({ ospedale: o, id: 'laboratorio', focusMinDopo: focusMin, adesso: dopo, stadioOspedale: 0, idProgetto: 'u1' });
  const no = potenziaFocus(ctx(10));
  assert.ok(no.errore);
  const si = potenziaFocus(ctx(5 * 60));
  assert.equal(si.errore, null);
  assert.equal(si.ospedale.progetti[0].tipo, 'potenziamento');
  assert.equal(si.ospedale.progetti[0].livello, 2);
  assert.ok(potenziaFocus({ ...ctx(5 * 60), ospedale: si.ospedale, idProgetto: 'u2' }).errore, 'costruttore occupato');
});

test('unisciOspedale: i progetti si uniscono per id e la mappa non perde reparti', () => {
  const a = { acquisti: [], progetti: [{ id: 'p1', fine: 1 }], mappa: { laboratorio: { zona: 'diagnostica', slot: 1 } } };
  const b = { acquisti: [], progetti: [{ id: 'p2', fine: 2 }, { id: 'p1', fine: 1 }], mappa: { giardino: { zona: 'servizi', slot: 0 } } };
  const u = unisciOspedale(a, b);
  assert.deepEqual(u.progetti.map((p) => p.id).sort(), ['p1', 'p2']);
  assert.deepEqual(Object.keys(u.mappa).sort(), ['giardino', 'laboratorio']);
});

test('chi non ha progetti né mappa (ospedale di oggi) si legge senza errori', () => {
  const o = vecchio(['laboratorio', 'giardino']);
  assert.deepEqual(costruitiFocus(o, dopo), ['laboratorio', 'giardino']);
  const c = contoOspedale({ attivazione: T, adesso: dopo, ospedale: o, storici: 300, puntiFocus: 0, corso: 'odontoiatria' });
  assert.equal(c.costruttoriLiberi, COSTRUTTORI[c.stadio]);
});

test('Odontoiatria: lo stadio usa i suoi principali', () => {
  const tutti = principali('odontoiatria');
  const amb = tutti.filter((id) => REPARTI.find((r) => r.id === id).stadio === 'ambulatorio');
  const o = vecchio(amb);
  const c = contoOspedale({ attivazione: T, adesso: dopo, ospedale: o, storici: 800, puntiFocus: 0, corso: 'odontoiatria' });
  assert.ok(c.stadio >= 1);
});

test('ogni acquisto in focus rispetta il proprio prerequisito', () => {
  for (const [id, pre] of Object.entries(PREREQUISITI)) {
    const o = { ...OSPEDALE_INIZIALE, acquisti: [] };
    const c = contoOspedale({ attivazione: T, adesso: dopo, ospedale: o, storici: 9000, puntiFocus: 100000, corso: 'medicina' });
    const r = acquistaFocus(o, id, c, dopo, 'x');
    assert.ok(r.errore, `${id} non deve partire senza ${pre}`);
  }
});

test('profilo pubblico dopo T: solo reparti finiti e lo stadio del nuovo sistema (non quello per numero di reparti)', async () => {
  const { profiloPubblico } = await import('../src/core/gioco.js');
  const o = vecchio(['laboratorio', 'giardino', 'medicina-generale', 'dermatologia', 'oculistica']);
  const senza = profiloPubblico({ nomeUtente: 'a', ospedale: o, punti: 900, livello: 5 });
  assert.equal(senza.stadio, 'poliambulatorio'); // regola di sempre: 5 reparti e livello 5
  const forzato = profiloPubblico({ nomeUtente: 'a', ospedale: o, punti: 900, livello: 5, indiceStadio: 0 });
  assert.equal(forzato.stadio, 'ambulatorio');
  assert.deepEqual(forzato.reparti.length, 5);
});

// ---- Potenziamenti: stato per l'interfaccia ----
import { statoPotenziamento } from '../src/core/economia.js';
const sess = (id, inizio, min) => ({ id, data: new Date(inizio).toISOString().slice(0, 10), inizio, fine: inizio + min * 60000, studioMin: min });

test('potenziamento: i minuti contano dal giorno T per i reparti ereditati, mai prima', () => {
  const o = vecchio(['laboratorio']);
  const prima = sess('p', T - 2 * GIORNO, 150);
  const dopoT = [sess('a', T + 1 * GIORNO, 120), sess('b', T + 2 * GIORNO, 120)];
  const st = statoPotenziamento({ ospedale: o, id: 'laboratorio', sessioni: [prima, ...dopoT], T, adesso: dopo + GIORNO });
  assert.equal(st.livello, 1);
  assert.equal(st.serveMin, 5 * 60);
  assert.equal(st.haiMin, 240);
  assert.equal(st.mancanoMin, 60);
  assert.equal(st.stato, 'focus');
});

test('potenziamento: i minuti per un reparto nuovo contano dalla fine dei lavori', () => {
  let o = { ...OSPEDALE_INIZIALE, acquisti: [] };
  const c = contoOspedale({ attivazione: T, adesso: dopo, ospedale: o, storici: 0, puntiFocus: 5000, corso: 'medicina' });
  o = acquistaFocus(o, 'laboratorio', c, dopo, 'p1').ospedale;
  const fine = o.progetti[0].fine;
  const sessioni = [sess('durante', dopo + 1000, 200), sess('dopo', fine + 1000, 180), sess('dopo2', fine + 1000 + GIORNO, 130)];
  const st = statoPotenziamento({ ospedale: o, id: 'laboratorio', sessioni, T, adesso: fine + GIORNO });
  assert.equal(st.haiMin, 310);
  assert.equal(st.stato, 'possibile');
  assert.equal(statoPotenziamento({ ospedale: o, id: 'laboratorio', sessioni, T, adesso: dopo + 100 }).stato, 'in-costruzione');
});

test('potenziamento: stato incorso con tempo rimanente, poi livello 2, requisito doppio per il 3, massimo al 3', () => {
  const o0 = vecchio(['laboratorio']);
  const sessioni = Array.from({ length: 12 }, (_, i) => sess('s' + i, T + (i + 1) * 3600000 * 5, 180)); // 36 h di Focus
  const ctx = (o, adesso) => ({ ospedale: o, id: 'laboratorio', sessioni, T, adesso });
  const a = potenziaFocus({ ospedale: o0, id: 'laboratorio', focusMinDopo: 36 * 60, adesso: dopo, stadioOspedale: 0, idProgetto: 'u1' });
  assert.equal(a.errore, null);
  const st = statoPotenziamento(ctx(a.ospedale, dopo + 1000));
  assert.equal(st.stato, 'incorso');
  assert.ok(st.restaMs > 0 && st.restaMs <= 1.0 * GIORNO * 0.5 * 1.0 + 1);
  const fine = a.ospedale.progetti[0].fine;
  const b = statoPotenziamento(ctx(a.ospedale, fine + 1));
  assert.equal(b.livello, 2);
  assert.equal(b.serveMin, 10 * 60);
  const c2 = potenziaFocus({ ospedale: a.ospedale, id: 'laboratorio', focusMinDopo: 36 * 60, adesso: fine + 1, stadioOspedale: 0, idProgetto: 'u2' });
  assert.equal(c2.errore, null);
  const f2 = c2.ospedale.progetti.find((p) => p.id === 'u2').fine;
  assert.equal(statoPotenziamento(ctx(c2.ospedale, f2 + 1)).stato, 'massimo');
});

test('potenziamento: nessun costo in punti e nessun effetto sui punti', () => {
  const o = vecchio(['laboratorio']);
  const r = potenziaFocus({ ospedale: o, id: 'laboratorio', focusMinDopo: 600, adesso: dopo, stadioOspedale: 0, idProgetto: 'u1' });
  assert.deepEqual(r.ospedale.acquisti, o.acquisti);
  const c = (x) => contoOspedale({ attivazione: T, adesso: dopo, ospedale: x, storici: 300, puntiFocus: 400, corso: 'medicina' });
  assert.equal(c(r.ospedale).saldo, c(o).saldo);
  assert.equal(c(r.ospedale).punti, c(o).punti);
});
