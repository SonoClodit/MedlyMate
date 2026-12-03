// Mappa 2.5D semi-libera a zone: posizioni, scelta del posto, spostamenti, sinergie (Hospital Builder, 03/12/2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import { REPARTI, OSPEDALE_INIZIALE, unisciOspedale } from '../src/core/ospedale.js';
import { ZONE, SINERGIE, principali } from '../src/core/progressione.js';
import { slotDellaZona, posizioneIniziale, distanza } from '../src/core/mappa.js';
import { GIORNO, ORA } from '../src/core/costruzione.js';
import { contoOspedale, acquistaFocus, posizioni, spostaReparto, sinergieDi, costruitiFocus, mondo } from '../src/core/economia.js';

const T = Date.parse('2026-12-10T00:00:00Z');
const t0 = T + 5 * GIORNO;
const costo = (id) => REPARTI.find((r) => r.id === id).costo;
const vecchio = (ids) => ({ ...OSPEDALE_INIZIALE, acquisti: ids.map((id) => ({ id: `reparto:${id}`, tipo: 'reparto', voce: id, costo: costo(id), quando: '2026-11-01T10:00:00Z' })) });
const conto = (o, adesso = t0, corso = 'medicina', focus = 100000, storici = 9000) => contoOspedale({ attivazione: T, adesso, ospedale: o, storici, puntiFocus: focus, corso });

test('mondo: ogni slot di ogni zona ha un posto distinto nella scena, lontano dal corpo e dal davanti', () => {
  const tutti = [];
  for (const z of Object.keys(ZONE)) for (const s of slotDellaZona(z)) tutti.push({ z, s: s.slot, ...mondo({ zona: z, slot: s.slot }) });
  assert.equal(tutti.length, Object.values(ZONE).reduce((t, z) => t + z.reparti.length + 2, 0));
  for (let i = 0; i < tutti.length; i++) {
    assert.ok(Math.hypot(tutti[i].x, tutti[i].z) > 9, 'dentro il corpo dell’ospedale');
    assert.ok(!(tutti[i].z > 6 && Math.abs(tutti[i].x) < 2.6), 'sul davanti, che resta libero');
    for (let j = i + 1; j < tutti.length; j++) assert.ok(Math.hypot(tutti[i].x - tutti[j].x, tutti[i].z - tutti[j].z) >= 2.4, `${tutti[i].z}:${tutti[i].s} troppo vicino a ${tutti[j].z}:${tutti[j].s}`);
  }
});

test('posizioni: un ospedale di oggi ha ogni reparto nel posto della sua zona, tutti distinti', () => {
  const ids = ['laboratorio', 'radiologia', 'medicina-generale', 'odontoiatria', 'sala-operatoria'];
  const p = posizioni(vecchio(ids), t0);
  for (const id of ids) assert.deepEqual(p[id], posizioneIniziale(id));
  assert.equal(new Set(Object.values(p).map((x) => `${x.zona}:${x.slot}`)).size, ids.length);
});

test('acquisto: si sceglie il posto, che deve esistere ed essere libero; senza scelta va nel primo libero della sua zona', () => {
  const o = vecchio(['laboratorio']);
  const c = conto(o);
  assert.ok(acquistaFocus(o, 'medicina-generale', c, t0, 'p', { zona: 'inesistente', slot: 0 }).errore);
  assert.ok(acquistaFocus(o, 'medicina-generale', c, t0, 'p', { zona: 'diagnostica', slot: 99 }).errore);
  assert.ok(acquistaFocus(o, 'medicina-generale', c, t0, 'p', posizioneIniziale('laboratorio')).errore, 'posto occupato');
  const r = acquistaFocus(o, 'medicina-generale', c, t0, 'p', { zona: 'diagnostica', slot: 1 });
  assert.equal(r.errore, null);
  assert.deepEqual(posizioni(r.ospedale, t0)['medicina-generale'], { zona: 'diagnostica', slot: 1 });
  const d = acquistaFocus(o, 'medicina-generale', c, t0, 'p');
  assert.deepEqual(posizioni(d.ospedale, t0)['medicina-generale'], posizioneIniziale('medicina-generale'));
});

test('se il posto di default è stato preso da un altro reparto, si va nel primo libero: nessuna sovrapposizione', () => {
  let o = vecchio(['laboratorio']);
  o = { ...o, acquisti: o.acquisti, mappa: { laboratorio: { ...posizioneIniziale('medicina-generale'), quando: 1 } } };
  const ids = ['laboratorio'];
  const r = acquistaFocus(o, 'medicina-generale', conto(o), t0, 'p');
  assert.equal(r.errore, null);
  const p = posizioni(r.ospedale, t0);
  assert.notDeepEqual(p['medicina-generale'], p.laboratorio);
  assert.ok(ids.length === 1);
});

const pronto = () => {
  // stadio 1 (poliambulatorio) ereditato: 2 costruttori; radiologia, laboratorio, medicina generale già costruiti
  const ids = ['laboratorio', 'giardino', 'medicina-generale', 'radiologia', 'biblioteca', 'odontoiatria', 'igiene-orale', 'dermatologia'];
  return vecchio(ids);
};

test('spostamento: posti validi, occupato, uguale, giardino/eliporto fissi, non costruito', () => {
  const o = pronto();
  const c = conto(o);
  const posto = (z) => slotDellaZona(z).map((s) => ({ zona: z, slot: s.slot }));
  const occ = new Set(Object.values(posizioni(o, t0)).map((p) => `${p.zona}:${p.slot}`));
  const libero = posto('diagnostica').find((p) => !occ.has(`${p.zona}:${p.slot}`));
  assert.ok(libero);
  assert.ok(spostaReparto({ ospedale: o, id: 'radiologia', a: posizioneIniziale('laboratorio'), conto: c, adesso: t0, idProgetto: 'm' }).errore, 'occupato');
  assert.ok(spostaReparto({ ospedale: o, id: 'radiologia', a: posizioneIniziale('radiologia'), conto: c, adesso: t0, idProgetto: 'm' }).errore, 'stesso posto');
  assert.ok(spostaReparto({ ospedale: o, id: 'giardino', a: libero, conto: c, adesso: t0, idProgetto: 'm' }).errore, 'giardino fisso');
  assert.ok(spostaReparto({ ospedale: o, id: 'cardiologia', a: libero, conto: c, adesso: t0, idProgetto: 'm' }).errore, 'non costruito');
  assert.ok(spostaReparto({ ospedale: o, id: 'radiologia', a: { zona: 'x', slot: 0 }, conto: c, adesso: t0, idProgetto: 'm' }).errore, 'zona inesistente');
  const ok = spostaReparto({ ospedale: o, id: 'radiologia', a: libero, conto: c, adesso: t0, idProgetto: 'm1' });
  assert.equal(ok.errore, null);
  assert.deepEqual(ok.ospedale.acquisti, o.acquisti, 'nessun costo e nessun acquisto nuovo');
  assert.equal(conto(ok.ospedale).saldo, c.saldo);
  assert.equal(ok.ospedale.progetti.at(-1).tipo, 'spostamento');
  assert.deepEqual(posizioni(ok.ospedale, ok.ospedale.progetti.at(-1).fine + 1)['radiologia'], libero);
});

test('spostamento in corso: il reparto resta dov’è finché non finisce e il posto di arrivo è riservato', () => {
  // all'ospedale di zona i lavori piccoli durano 1–2 ore
  const ids = REPARTI.filter((r) => ['ambulatorio', 'poliambulatorio', 'clinica', 'zona'].includes(r.stadio)).map((r) => r.id).slice(0, 30);
  const o = vecchio(ids);
  const c = conto(o, t0, 'medicina', 100000, 20000);
  assert.ok(c.stadio >= 3);
  const mio = ids.find((id) => REPARTI.find((r) => r.id === id).stadio === 'zona' && id !== 'eliporto');
  const occ = new Set(Object.values(posizioni(o, t0)).map((p) => `${p.zona}:${p.slot}`));
  const libero = Object.keys(ZONE).flatMap((z) => slotDellaZona(z).map((s) => ({ zona: z, slot: s.slot }))).find((p) => !occ.has(`${p.zona}:${p.slot}`));
  const r = spostaReparto({ ospedale: o, id: mio, a: libero, conto: c, adesso: t0, idProgetto: 'm1' });
  assert.equal(r.errore, null);
  const p = r.ospedale.progetti.at(-1);
  assert.ok(p.fine > t0);
  assert.deepEqual(posizioni(r.ospedale, t0 + 1)[mio], posizioni(o, t0)[mio], 'ancora al posto di prima');
  assert.deepEqual(posizioni(r.ospedale, p.fine)[mio], libero);
  const c2 = conto(r.ospedale, t0 + 1, 'medicina', 100000, 20000);
  const altro = ids.find((id) => id !== mio && id !== 'giardino' && id !== 'eliporto');
  assert.ok(spostaReparto({ ospedale: r.ospedale, id: altro, a: libero, conto: c2, adesso: t0 + 1, idProgetto: 'm2' }).errore, 'posto riservato');
  assert.ok(spostaReparto({ ospedale: r.ospedale, id: mio, a: posizioni(o, t0)[altro], conto: c2, adesso: t0 + 1, idProgetto: 'm3' }).errore, 'è già in lavori');
});

test('sinergie: spostando un reparto vicino al suo partner si attivano, allontanandolo si spengono, senza toccare altro', () => {
  const o = pronto();
  const c = conto(o);
  const [a, b] = ['laboratorio', 'medicina-generale'];
  assert.ok(SINERGIE.some(([x, y]) => (x === a && y === b) || (x === b && y === a)));
  assert.deepEqual(sinergieDi(o, a, t0), []);
  const r = spostaReparto({ ospedale: o, id: b, a: { zona: 'diagnostica', slot: 3 }, conto: c, adesso: t0, idProgetto: 'm1' });
  assert.equal(r.errore, null);
  const dopo = r.ospedale.progetti.at(-1).fine + 1;
  assert.ok(sinergieDi(r.ospedale, a, dopo).includes(b));
  assert.ok(sinergieDi(r.ospedale, b, dopo).includes(a));
  const via = spostaReparto({ ospedale: r.ospedale, id: b, a: posizioneIniziale(b), conto: conto(r.ospedale, dopo), adesso: dopo, idProgetto: 'm2' });
  assert.equal(via.errore, null);
  assert.deepEqual(sinergieDi(via.ospedale, a, via.ospedale.progetti.at(-1).fine + 1), []);
  assert.equal(distanza(posizioni(r.ospedale, dopo)[a], posizioni(r.ospedale, dopo)[b]) <= 1, true);
});

test('sinergie: il posto scelto per un reparto nuovo accorcia il suo cantiere', () => {
  const o = vecchio(['laboratorio', 'giardino', 'medicina-generale']);
  const c = conto(o);
  const vicino = acquistaFocus(o, 'laboratorio-microbiologia', c, t0, 'p1', { zona: 'diagnostica', slot: 1 }); // a 1 da laboratorio (slot 0)
  const lontano = acquistaFocus(o, 'laboratorio-microbiologia', c, t0, 'p2', { zona: 'didattica', slot: 4 });
  assert.equal(vicino.errore, null); assert.equal(lontano.errore, null);
  const d = (r) => r.ospedale.progetti.at(-1).fine - t0;
  assert.ok(d(vicino) < d(lontano));
  assert.equal(d(vicino), d(lontano) * 0.9);
});

test('sincronizzazione: due dispositivi che spostano reparti diversi non perdono nessuno spostamento', () => {
  const o = pronto();
  const c = conto(o);
  const a = spostaReparto({ ospedale: o, id: 'radiologia', a: { zona: 'diagnostica', slot: 7 }, conto: c, adesso: t0, idProgetto: 'mA' });
  const b = spostaReparto({ ospedale: o, id: 'medicina-generale', a: { zona: 'medica', slot: 9 }, conto: c, adesso: t0 + 1000, idProgetto: 'mB' });
  assert.equal(a.errore, null); assert.equal(b.errore, null);
  const u = unisciOspedale(a.ospedale, b.ospedale);
  const fine = Math.max(...u.progetti.map((p) => p.fine)) + 1;
  const p = posizioni(u, fine);
  assert.deepEqual(p.radiologia, { zona: 'diagnostica', slot: 7 });
  assert.deepEqual(p['medicina-generale'], { zona: 'medica', slot: 9 });
  assert.equal(new Set(Object.values(p).map((x) => `${x.zona}:${x.slot}`)).size, Object.keys(p).length);
});

test('due spostamenti sullo stesso posto da dispositivi diversi: nessuna sovrapposizione dopo l’unione', () => {
  const o = pronto();
  const c = conto(o);
  const posto = { zona: 'diagnostica', slot: 7 };
  const a = spostaReparto({ ospedale: o, id: 'radiologia', a: posto, conto: c, adesso: t0, idProgetto: 'mA' });
  const b = spostaReparto({ ospedale: o, id: 'medicina-generale', a: posto, conto: c, adesso: t0 + 1000, idProgetto: 'mB' });
  const u = unisciOspedale(a.ospedale, b.ospedale);
  const p = posizioni(u, t0 + 10 * GIORNO);
  assert.equal(new Set(Object.values(p).map((x) => `${x.zona}:${x.slot}`)).size, Object.keys(p).length);
});

test('Medicina e Odontoiatria: la mappa è la stessa e ogni principale ha un posto', () => {
  for (const corso of ['medicina', 'odontoiatria']) {
    const o = vecchio(principali(corso));
    const p = posizioni(o, t0);
    assert.equal(Object.keys(p).length, principali(corso).length);
    assert.equal(new Set(Object.values(p).map((x) => `${x.zona}:${x.slot}`)).size, principali(corso).length);
    assert.equal(costruitiFocus(o, t0).length, principali(corso).length);
  }
});
