// Terreno libero a griglia (03/12/2026): ingombri, validazione, collisioni, piano regolatore, spostamenti, sinergie, concorrenza.
import test from 'node:test';
import assert from 'node:assert/strict';
import { REPARTI, SPECIALI, OSPEDALE_INIZIALE, unisciOspedale } from '../src/core/ospedale.js';
import { SINERGIE } from '../src/core/progressione.js';
import { GIORNO } from '../src/core/costruzione.js';
import { CELLE, AREA, CORPO, INGRESSO, FISSI, PIANO_BASE, ingombroDi, dimensioni, rettangolo, centro, liberoDuro, validaPosizione, accessoGarantito, trovaPosto, distanzaRett, vicinanza } from '../src/core/terreno.js';
import { contoOspedale, acquistaFocus, spostaReparto, posizioni, ingombri, occupazione, riconcilia, sinergieDi, sinergiePerPosizione, costruitiFocus, livelloReparto, potenziaFocus } from '../src/core/economia.js';

const T = Date.parse('2026-12-10T00:00:00Z');
const t0 = T + 5 * GIORNO;
const FINE = t0 + 1000 * GIORNO;
const costo = (id) => REPARTI.find((r) => r.id === id).costo;
const vecchio = (ids) => ({ ...OSPEDALE_INIZIALE, acquisti: ids.map((id) => ({ id: `reparto:${id}`, tipo: 'reparto', voce: id, costo: costo(id), quando: '2026-11-01T10:00:00Z' })) });
const conto = (o, adesso = t0, corso = 'medicina') => contoOspedale({ attivazione: T, adesso, ospedale: o, storici: 9000, puntiFocus: 100000, corso });
const compra = (o, id, posto, adesso = t0, tag = '') => acquistaFocus(o, id, conto(o, adesso), adesso, `cantiere:${id}:${adesso}${tag}`, posto);
const tutti = (o, adesso = FINE) => ingombri(o, adesso);
const sovrapposti = (lista) => { for (let i = 0; i < lista.length; i++) for (let j = i + 1; j < lista.length; j++) { const a = lista[i], b = lista[j]; if (a.id !== b.id && a.c0 < b.c1 && b.c0 < a.c1 && a.r0 < b.r1 && b.r0 < a.r1) return [a.id, b.id]; } return null; };
const rnd = (seed) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };

test('ingombri: ogni reparto ne ha uno (giardino ed eliporto no), più grandi per gli stadi alti, ruotabili', () => {
  for (const r of REPARTI) assert.equal(Boolean(ingombroDi(r.id)), !FISSI.includes(r.id), r.id);
  for (const s of SPECIALI) assert.ok(ingombroDi(s.id));
  const area = (id) => { const g = ingombroDi(id); return g.w * g.h; };
  assert.ok(area('laboratorio') < area('sala-operatoria'));
  assert.ok(area('radiologia') <= area('neurochirurgia'));
  assert.deepEqual(dimensioni('radiologia', 1), { w: dimensioni('radiologia', 0).h, h: dimensioni('radiologia', 0).w });
  assert.deepEqual(rettangolo('radiologia', { c: 3, r: 4, rot: 1 }), { c0: 3, r0: 4, c1: 3 + dimensioni('radiologia', 1).w, r1: 4 + dimensioni('radiologia', 1).h });
  const c = centro('laboratorio', { c: 10, r: 10, rot: 0 });
  assert.equal(c.x, 10 + ingombroDi('laboratorio').w / 2 - CELLE / 2);
});

test('validazione: fuori area, sul corpo, sul viale, su un altro edificio, in posizione non valida', () => {
  const libero = { c: AREA.c0, r: AREA.r0, rot: 0 };
  assert.equal(validaPosizione('laboratorio', libero, []).ok, true);
  assert.equal(liberoDuro('laboratorio', { c: 0, r: 5, rot: 0 }, []).codice, 'fuori');
  assert.equal(liberoDuro('laboratorio', { c: AREA.c1 - 1, r: 5, rot: 0 }, []).codice, 'fuori');
  assert.equal(liberoDuro('laboratorio', { c: 5, r: AREA.r1 - 1, rot: 0 }, []).codice, 'fuori');
  assert.equal(liberoDuro('laboratorio', { c: CORPO.c0 + 2, r: CORPO.r0 + 2, rot: 0 }, []).codice, 'ostacolo');
  assert.equal(liberoDuro('laboratorio', { c: CORPO.c0 - 1, r: CORPO.r0, rot: 0 }, []).codice, 'ostacolo', 'a cavallo del bordo del corpo');
  assert.equal(liberoDuro('laboratorio', { c: INGRESSO.c0, r: INGRESSO.r0 + 1, rot: 0 }, []).codice, 'ostacolo');
  const altro = [{ id: 'radiologia', ...rettangolo('radiologia', { c: 3, r: 3, rot: 0 }) }];
  assert.equal(liberoDuro('laboratorio', { c: 4, r: 4, rot: 0 }, altro).codice, 'occupato');
  assert.equal(liberoDuro('laboratorio', { c: 3 + dimensioni('radiologia', 0).w, r: 3, rot: 0 }, altro).ok, true, 'affiancato: valido');
  assert.equal(liberoDuro('laboratorio', { c: 1.5, r: 3, rot: 0 }, []).ok, false);
  assert.equal(liberoDuro('laboratorio', { c: 3, r: 3, rot: 2 }, []).ok, false);
  assert.equal(liberoDuro('giardino', libero, []).ok, false);
  assert.equal(liberoDuro('laboratorio', null, []).ok, false);
  assert.equal(liberoDuro('inesistente', libero, []).ok, false);
});

test('rotazione: cambia l’ingombro, e una posizione valida da dritto può non esserlo ruotata', () => {
  const { w, h } = dimensioni('sala-operatoria', 0);
  assert.notEqual(w, h);
  const stretto = { c: AREA.c1 - w, r: AREA.r0, rot: 0 };
  assert.equal(liberoDuro('sala-operatoria', stretto, []).ok, true);
  assert.equal(liberoDuro('sala-operatoria', { ...stretto, rot: 1 }, []).ok, h > w ? false : true, 'ruotato esce dall’area');
});

test('accesso: un reparto circondato da altri edifici non è raggiungibile e la posizione che lo chiude è rifiutata', () => {
  const l = dimensioni('laboratorio', 0);
  const centroC = 4, centroR = 4;
  const bersaglio = { id: 'laboratorio', ...rettangolo('laboratorio', { c: centroC, r: centroR, rot: 0 }) };
  // muri di edifici attorno al bersaglio, senza lasciare nessuna cella libera accanto
  const muri = [];
  let k = 0;
  const muro = (c, r, id) => muri.push({ id, ...rettangolo(id, { c, r, rot: 0 }) });
  const ids = REPARTI.filter((x) => !FISSI.includes(x.id) && x.id !== 'laboratorio').map((x) => x.id);
  for (let c = centroC - 2; c < centroC + l.w + 2; c += 2) { muro(c, centroR - 2, ids[k++]); muro(c, centroR + l.h, ids[k++]); }
  for (let r = centroR; r < centroR + l.h; r += 2) { muro(centroC - 2, r, ids[k++]); muro(centroC + l.w, r, ids[k++]); }
  const rett = [bersaglio, ...muri];
  assert.equal(accessoGarantito([bersaglio]), true);
  assert.equal(sovrapposti(rett), null, 'il muro di prova non deve sovrapporsi');
  assert.equal(accessoGarantito(rett), false, 'racchiuso');
  const ultimo = muri.pop();
  const v = validaPosizione(ultimo.id, { c: ultimo.c0, r: ultimo.r0, rot: 0 }, [bersaglio, ...muri]);
  assert.equal(v.ok, false); assert.equal(v.codice, 'accesso');
});

test('piano regolatore: tutti i 42 edifici hanno un posto, dentro l’area, fuori da corpo e viale, senza sovrapposizioni, tutti raggiungibili', () => {
  const ids = [...REPARTI.filter((r) => !FISSI.includes(r.id)).map((r) => r.id), ...SPECIALI.map((s) => s.id)];
  assert.equal(ids.length, 42);
  const lista = ids.map((id) => ({ id, ...rettangolo(id, PIANO_BASE[id]) }));
  assert.equal(sovrapposti(lista), null);
  for (const q of lista) assert.equal(liberoDuro(q.id, PIANO_BASE[q.id], lista).ok, true, q.id);
  assert.equal(accessoGarantito(lista), true);
});

test('un ospedale di prima (senza posizioni scelte) si vede nel piano regolatore, identico a ogni lettura', () => {
  const ids = ['laboratorio', 'giardino', 'medicina-generale', 'radiologia', 'odontoiatria'];
  const o = vecchio(ids);
  const p = posizioni(o, t0);
  assert.deepEqual(Object.keys(p).sort(), ids.filter((x) => !FISSI.includes(x)).sort());
  for (const id of Object.keys(p)) assert.deepEqual(p[id], { ...PIANO_BASE[id] });
  assert.deepEqual(posizioni(JSON.parse(JSON.stringify(o)), t0), p);
});

test('acquisto: si sceglie un posto libero; con un posto non valido non si compra nulla e non si spende niente', () => {
  const o = vecchio(['laboratorio']);
  const lib = { c: 3, r: 3, rot: 0 };
  const r = compra(o, 'igiene-orale', lib);
  assert.equal(r.errore, null);
  assert.deepEqual(posizioni(r.ospedale, t0)['igiene-orale'], lib);
  assert.equal(r.ospedale.acquisti.length, o.acquisti.length + 1);
  for (const [posto, motivo] of [[{ c: 0, r: 0, rot: 0 }, /area/], [{ c: CORPO.c0, r: CORPO.r0, rot: 0 }, /corpo/], [{ ...PIANO_BASE.laboratorio }, /occupato/], [{ c: 1.2, r: 3 }, /non valida/]]) {
    const x = compra(o, 'igiene-orale', posto);
    assert.match(x.errore, motivo); assert.equal(x.ospedale, o, 'nulla cambia');
  }
  const senza = compra(o, 'igiene-orale');
  assert.equal(senza.errore, null);
  assert.equal(validaPosizione('igiene-orale', posizioni(senza.ospedale, t0)['igiene-orale'], ingombri(o, t0)).ok, true, 'senza scelta: primo posto valido');
});

test('un reparto in costruzione occupa già il suo posto (nessuno ci può mettere un altro edificio)', () => {
  const lib = { c: 3, r: 3, rot: 0 };
  const a = compra(vecchio([]), 'laboratorio', lib).ospedale;
  assert.ok(!costruitiFocus(a, t0).includes('laboratorio'));
  assert.equal(validaPosizione('igiene-orale', { c: 4, r: 3, rot: 0 }, ingombri(a, t0 + 1000)).codice, 'occupato');
});

test('spostamento: stesse regole dell’acquisto, nessun costo, un costruttore per la durata, livello e storico restano', () => {
  let o = vecchio(['laboratorio', 'medicina-generale']);
  o = { ...o, progetti: [{ id: 'pot', tipo: 'potenziamento', reparto: 'laboratorio', livello: 2, inizio: t0 - 9 * GIORNO, fine: t0 - 8 * GIORNO, stato: 'incorso' }] };
  assert.equal(livelloReparto(o, 'laboratorio', t0), 2);
  const c = conto(o);
  const nuova = { c: 3, r: 3, rot: 1 };
  const r = spostaReparto({ ospedale: o, id: 'laboratorio', a: nuova, conto: c, adesso: t0, idProgetto: 'sp1' });
  assert.equal(r.errore, null);
  assert.deepEqual(r.ospedale.acquisti, o.acquisti, 'nessun costo, nessun acquisto nuovo');
  assert.equal(livelloReparto(r.ospedale, 'laboratorio', t0), 2, 'livello e potenziamenti restano');
  assert.ok(r.ospedale.progetti.some((p) => p.tipo === 'potenziamento' && p.reparto === 'laboratorio'));
  assert.deepEqual(posizioni(r.ospedale, FINE).laboratorio, nuova);
  assert.equal(spostaReparto({ ospedale: o, id: 'laboratorio', a: { ...PIANO_BASE.laboratorio }, conto: c, adesso: t0, idProgetto: 'x' }).errore, 'Il reparto è già lì');
  assert.match(spostaReparto({ ospedale: o, id: 'laboratorio', a: { ...PIANO_BASE['medicina-generale'] }, conto: c, adesso: t0, idProgetto: 'x' }).errore, /occupato/);
  assert.match(spostaReparto({ ospedale: o, id: 'laboratorio', a: { c: 0, r: 0, rot: 0 }, conto: c, adesso: t0, idProgetto: 'x' }).errore, /area/);
  assert.ok(spostaReparto({ ospedale: o, id: 'giardino', a: nuova, conto: c, adesso: t0, idProgetto: 'x' }).errore);
  assert.ok(spostaReparto({ ospedale: o, id: 'radiologia', a: nuova, conto: c, adesso: t0, idProgetto: 'x' }).errore, 'non costruito');
});

test('spostamento: ci si può spostare anche sopra le proprie vecchie celle (come nei city-builder)', () => {
  const o = vecchio(['radiologia']);
  const p = PIANO_BASE.radiologia;
  const r = spostaReparto({ ospedale: o, id: 'radiologia', a: { ...p, c: p.c + 1 }, conto: conto(o), adesso: t0, idProgetto: 'sp' });
  assert.equal(r.errore, null);
});

test('spostamento con durata (stadio alto): il reparto resta dov’è, l’arrivo è riservato, poi si sposta', () => {
  const o = vecchio(['neurochirurgia']);
  const nuova = { c: 3, r: 3, rot: 0 };
  const r = spostaReparto({ ospedale: o, id: 'neurochirurgia', a: nuova, conto: conto(o), adesso: t0, idProgetto: 'sp' });
  assert.equal(r.errore, null);
  const fino = r.ospedale.mappa.neurochirurgia.fino;
  assert.ok(fino > t0);
  assert.deepEqual(posizioni(r.ospedale, t0).neurochirurgia, PIANO_BASE.neurochirurgia);
  assert.deepEqual(posizioni(r.ospedale, fino).neurochirurgia, nuova);
  // durante il viaggio il posto di arrivo è riservato
  assert.equal(validaPosizione('igiene-orale', { c: 3, r: 3, rot: 0 }, ingombri(r.ospedale, t0 + 1)).codice, 'occupato');
  assert.equal(sovrapposti(ingombri(r.ospedale, t0)), null);
});

test('sinergie sul terreno libero: vicini sì, lontani no, ricalcolate a ogni spostamento', () => {
  const [a, b] = SINERGIE.find(([x, y]) => ingombroDi(x) && ingombroDi(y) && !(x === 'radiologia'));
  const o = vecchio([a, b]);
  const pa = posizioni(o, t0)[a];
  const qa = rettangolo(a, pa);
  const vicino = { c: qa.c1 + 1, r: qa.r0, rot: 0 };
  const lontano = { c: AREA.c0, r: AREA.r0, rot: 0 };
  const mossoVicino = spostaReparto({ ospedale: o, id: b, a: vicino, conto: conto(o), adesso: t0, idProgetto: 'v' });
  if (!mossoVicino.errore) assert.deepEqual(sinergieDi(mossoVicino.ospedale, a, FINE), [b]);
  const mossoLontano = spostaReparto({ ospedale: o, id: b, a: lontano, conto: conto(o), adesso: t0, idProgetto: 'l' });
  assert.equal(mossoLontano.errore, null);
  assert.deepEqual(sinergieDi(mossoLontano.ospedale, a, FINE), []);
  assert.deepEqual(sinergiePerPosizione(o, b, vicino, t0).includes(a), true, 'anteprima prima di confermare');
  assert.deepEqual(sinergiePerPosizione(o, b, lontano, t0), []);
  // una coppia a un reparto non ancora finito non conta
  const inCorso = compra(vecchio([a]), b, { c: qa.c1 + 1, r: qa.r0, rot: 0 });
  assert.deepEqual(sinergieDi(inCorso.ospedale, a, t0), []);
});

test('sinergie: stessa area tematica = soglia più larga; il resto entro 2 celle', () => {
  const q = (c) => ({ c0: c, r0: 5, c1: c + 2, r1: 7 });
  assert.equal(vicinanza('laboratorio', q(1), 'radiologia', q(5)), true, 'stessa area, 2 celle di distanza... e fino a 4');
  assert.equal(vicinanza('laboratorio', q(1), 'radiologia', q(7)), true);
  assert.equal(vicinanza('laboratorio', q(1), 'radiologia', q(9)), false);
  assert.equal(vicinanza('laboratorio', q(1), 'cardiologia', q(5)), true);
  assert.equal(vicinanza('laboratorio', q(1), 'cardiologia', q(6)), false);
  assert.equal(distanzaRett(q(1), q(3)), 0);
});

// ---- Concorrenza e sincronizzazione ----
test('due sessioni scelgono la stessa area per reparti diversi: dopo l’unione nessuna sovrapposizione e stesso risultato in entrambi gli ordini', () => {
  const base = vecchio(['laboratorio']);
  const x = { c: 3, r: 3, rot: 0 };
  const a = compra(base, 'igiene-orale', x, t0, 'A').ospedale;
  const b = compra(base, 'oculistica', { c: 4, r: 4, rot: 0 }, t0 + 50, 'B').ospedale; // si tocca con x
  const ab = unisciOspedale(a, b), ba = unisciOspedale(b, a);
  assert.equal(sovrapposti(tutti(ab)), null); assert.equal(sovrapposti(tutti(ba)), null);
  assert.deepEqual(posizioni(ab, FINE), posizioni(ba, FINE));
  assert.deepEqual(posizioni(ab, FINE)['igiene-orale'], x, 'ha scelto prima: resta dov’è');
  assert.notDeepEqual(posizioni(ab, FINE)['oculistica'], { c: 4, r: 4, rot: 0 });
  for (const id of ['igiene-orale', 'oculistica']) assert.equal(liberoDuro(id, posizioni(ab, FINE)[id], tutti(ab)).ok, true);
});

test('stesso reparto comprato su due sessioni: un solo acquisto, un solo cantiere, un solo posto (il più recente), uguale in ogni ordine', () => {
  const base = vecchio([]);
  const a = compra(base, 'laboratorio', { c: 3, r: 3, rot: 0 }, t0, 'A').ospedale;
  const b = compra(base, 'laboratorio', { c: 8, r: 3, rot: 0 }, t0 + 700, 'B').ospedale;
  for (const u of [unisciOspedale(a, b), unisciOspedale(b, a)]) {
    assert.equal(u.acquisti.length, 1); assert.equal(u.progetti.length, 1);
    assert.deepEqual(posizioni(u, FINE).laboratorio, { c: 8, r: 3, rot: 0 });
    assert.equal(Object.keys(posizioni(u, FINE)).length, 1);
  }
});

test('spostamenti concorrenti dello stesso reparto o di reparti diversi verso lo stesso posto: nessuna collisione, risultato uguale', () => {
  const o = vecchio(['laboratorio', 'radiologia']);
  const c = conto(o);
  const mira = { c: 3, r: 3, rot: 0 };
  const a = spostaReparto({ ospedale: o, id: 'laboratorio', a: mira, conto: c, adesso: t0, idProgetto: 'a' }).ospedale;
  const b = spostaReparto({ ospedale: o, id: 'radiologia', a: { c: 4, r: 3, rot: 0 }, conto: c, adesso: t0 + 10, idProgetto: 'b' }).ospedale;
  const ab = unisciOspedale(a, b), ba = unisciOspedale(b, a);
  assert.deepEqual(posizioni(ab, FINE), posizioni(ba, FINE));
  assert.equal(sovrapposti(tutti(ab)), null);
  const x = spostaReparto({ ospedale: o, id: 'laboratorio', a: { c: 20, r: 3, rot: 0 }, conto: c, adesso: t0 + 99, idProgetto: 'x' }).ospedale;
  const y = unisciOspedale(a, x);
  assert.deepEqual(posizioni(y, FINE).laboratorio, { c: 20, r: 3, rot: 0 }, 'vale lo spostamento più recente');
  assert.deepEqual(posizioni(y, FINE), posizioni(unisciOspedale(x, a), FINE));
});

test('riconcilia: dopo un conflitto la posizione salvata coincide con quella mostrata, e rifarlo non cambia più nulla', () => {
  const base = vecchio([]);
  const a = compra(base, 'igiene-orale', { c: 3, r: 3, rot: 0 }, t0, 'A').ospedale;
  const b = compra(base, 'oculistica', { c: 4, r: 4, rot: 0 }, t0 + 50, 'B').ospedale;
  const u = unisciOspedale(a, b);
  const r = riconcilia(u, FINE);
  assert.notDeepEqual(r.mappa, u.mappa);
  for (const [id, p] of Object.entries(posizioni(u, FINE))) assert.deepEqual({ c: r.mappa[id].c, r: r.mappa[id].r, rot: r.mappa[id].rot }, p);
  assert.equal(riconcilia(r, FINE), r, 'idempotente');
  assert.deepEqual(posizioni(r, FINE), posizioni(u, FINE));
  assert.deepEqual(r.mappa['igiene-orale'].quando, u.mappa['igiene-orale'].quando, 'la data della scelta resta');
});

test('ricarica: salvare e rileggere l’ospedale (JSON) dà le stesse posizioni', () => {
  let o = vecchio(['laboratorio']);
  o = compra(o, 'radiologia', { c: 3, r: 3, rot: 1 }).ospedale;
  o = spostaReparto({ ospedale: o, id: 'laboratorio', a: { c: 10, r: 3, rot: 0 }, conto: conto(o), adesso: t0 + 5, idProgetto: 'sp' }).ospedale;
  const letto = JSON.parse(JSON.stringify(o));
  for (const t of [t0, t0 + 5, FINE]) assert.deepEqual(posizioni(letto, t), posizioni(o, t));
});

test('dati incoerenti (scritti male o da un client scorretto): mai sovrapposizioni né edifici fuori area, qualunque sia il caos', () => {
  const caso = (seed) => {
    const r = rnd(seed);
    const ids = REPARTI.filter((x) => !FISSI.includes(x.id)).map((x) => x.id).sort(() => r() - 0.5).slice(0, 8 + Math.floor(r() * 25));
    const mappa = {};
    for (const id of ids) mappa[id] = r() < 0.15 ? { zona: 'vecchia', slot: 3 } : { c: Math.floor(r() * 50) - 8, r: Math.floor(r() * 50) - 8, rot: Math.floor(r() * 3) - 0, quando: Math.floor(r() * 5) };
    return { ...vecchio(ids), mappa };
  };
  for (let s = 1; s <= 60; s++) {
    const o = caso(s);
    const { posti, lista } = occupazione(o, t0);
    assert.equal(sovrapposti(lista), null, `seed ${s}`);
    for (const id of Object.keys(posti)) assert.equal(liberoDuro(id, posti[id], lista).ok, true, `seed ${s} ${id}`);
    assert.deepEqual(Object.keys(posti).sort(), o.acquisti.map((a) => a.voce).filter((x) => !FISSI.includes(x)).sort());
    assert.deepEqual(occupazione(JSON.parse(JSON.stringify(o)), t0).posti, posti, 'deterministico');
  }
});

test('trovaPosto: il posto valido più vicino a quello voluto, mai uno occupato', () => {
  const lista = [{ id: 'x', ...rettangolo('radiologia', { c: 3, r: 3, rot: 0 }) }];
  const p = trovaPosto('laboratorio', { c: 3, r: 3, rot: 0 }, lista);
  assert.equal(liberoDuro('laboratorio', p, lista).ok, true);
  assert.ok(Math.abs(p.c - 3) <= 3 && Math.abs(p.r - 3) <= 3);
});

test('potenziamento e spostamento non si sovrappongono: un reparto in lavori non si sposta', () => {
  const o = compra(vecchio([]), 'laboratorio', { c: 3, r: 3, rot: 0 }).ospedale;
  assert.equal(spostaReparto({ ospedale: o, id: 'laboratorio', a: { c: 9, r: 3, rot: 0 }, conto: conto(o), adesso: t0, idProgetto: 's' }).errore, 'Il reparto non è ancora costruito');
  const fatto = vecchio(['laboratorio']);
  const pot = potenziaFocus({ ospedale: fatto, id: 'laboratorio', focusMinDopo: 100000, adesso: t0, stadioOspedale: 1, idProgetto: 'p' }).ospedale;
  assert.equal(spostaReparto({ ospedale: pot, id: 'laboratorio', a: { c: 9, r: 3, rot: 0 }, conto: conto(pot), adesso: t0, idProgetto: 's' }).errore, 'Il reparto è già in lavori');
});

test('unione con la stessa data di scelta: vince sempre la stessa posizione, in qualunque ordine', () => {
  const base = vecchio(['laboratorio']);
  const x = { ...base, mappa: { laboratorio: { c: 9, r: 3, rot: 0, quando: 5 } } };
  const y = { ...base, mappa: { laboratorio: { c: 3, r: 9, rot: 1, quando: 5 } } };
  assert.deepEqual(unisciOspedale(x, y).mappa, unisciOspedale(y, x).mappa);
});
