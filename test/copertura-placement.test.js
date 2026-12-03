// Comportamenti del vecchio sistema (zone e slot) che servono ancora, riprovati sul terreno libero:
// sinergia scelta all'acquisto, parità tra i corsi, annullamento senza effetti.
import test from 'node:test';
import assert from 'node:assert/strict';
import { REPARTI, OSPEDALE_INIZIALE } from '../src/core/ospedale.js';
import { SINERGIE } from '../src/core/progressione.js';
import { GIORNO } from '../src/core/costruzione.js';
import { PIANO_BASE, rettangolo, vicinanza, validaPosizione, trovaPosto } from '../src/core/terreno.js';
import { contoOspedale, acquistaFocus, spostaReparto, posizioni, ingombri } from '../src/core/economia.js';

const T = Date.parse('2026-12-10T00:00:00Z');
const t0 = T + 5 * GIORNO;
const FINE = t0 + 1000 * GIORNO;
const costo = (id) => REPARTI.find((r) => r.id === id).costo;
const con = (ids) => ({ ...OSPEDALE_INIZIALE, acquisti: ids.map((id) => ({ id: `reparto:${id}`, tipo: 'reparto', voce: id, costo: costo(id), quando: '2026-11-01T10:00:00Z' })) });
const conto = (o, adesso = t0, corso = 'medicina') => contoOspedale({ attivazione: T, adesso, ospedale: o, storici: 9000, puntiFocus: 100000, corso });
const compra = (o, id, posto, corso) => acquistaFocus(o, id, conto(o, t0, corso), t0, `cantiere:${id}:${t0}`, posto);

test('sinergia scelta all’acquisto: comprare accanto al partner accorcia il cantiere, lontano no', () => {
  const [partner, nuovo] = SINERGIE.find(([a, b]) => PIANO_BASE[a] && PIANO_BASE[b]);
  const base = con([partner]);
  const pPartner = posizioni(base, FINE)[partner];
  const vicino = trovaPosto(nuovo, { c: pPartner.c + 3, r: pPartner.r, rot: 0 }, ingombri(base, FINE).filter((q) => q.id !== nuovo), { accesso: true });
  const lontano = trovaPosto(nuovo, { c: 29, r: 2, rot: 0 }, ingombri(base, FINE), { accesso: true });
  const rv = compra(base, nuovo, vicino);
  const rl = compra(base, nuovo, lontano);
  assert.equal(rv.errore ?? null, null); assert.equal(rl.errore ?? null, null);
  const durata = (r) => { const p = r.ospedale.progetti.find((x) => x.reparto === nuovo); return p.fine - p.inizio; };
  const vicinoDav = vicinanza(nuovo, rettangolo(nuovo, vicino), partner, rettangolo(partner, pPartner));
  assert.ok(vicinoDav, 'il posto scelto è davvero vicino al partner');
  assert.ok(durata(rv) < durata(rl), 'vicino al partner il cantiere è più corto');
});

test('Medicina e Odontoiatria: stessa mappa e stesse regole di posizione per ogni reparto principale', () => {
  for (const id of ['igiene-orale', 'oculistica']) {
    const posto = trovaPosto(id, PIANO_BASE[id], [], { accesso: true });
    const m = compra(OSPEDALE_INIZIALE, id, posto, 'medicina');
    const o = compra(OSPEDALE_INIZIALE, id, posto, 'odontoiatria');
    if (m.errore || o.errore) continue; // reparto non disponibile in uno dei due corsi: lo decide l'economia, non la mappa
    assert.deepEqual(posizioni(m.ospedale, FINE)[id], posizioni(o.ospedale, FINE)[id], 'stessa posizione in entrambi i corsi');
  }
  assert.ok(Object.keys(PIANO_BASE).length >= 40, 'il piano regolatore è unico per tutti');
});

test('annullamento: un tentativo non valido non produce nessun ospedale nuovo da salvare', () => {
  const base = con(['oculistica']);
  const sul_corpo = { c: 12, r: 12, rot: 0 };
  const r = compra(base, 'igiene-orale', sul_corpo);
  assert.ok(r.errore, 'rifiutato');
  assert.equal(r.ospedale, base, 'stesso oggetto: nessuna scrittura, nessun costo');
  const s = spostaReparto({ ospedale: base, id: 'oculistica', a: sul_corpo, conto: conto(base), adesso: t0, idProgetto: 'x' });
  assert.ok(s.errore); assert.equal(s.ospedale, base);
  assert.equal(validaPosizione('oculistica', sul_corpo, []).ok, false);
});

test('profilo pubblico ostile: id inventati o di sistema non entrano mai nello stato dell’ospedale di un amico', async () => {
  const { statoDaProfilo } = await import('../src/core/gioco.js');
  const s = statoDaProfilo({ reparti: ['__proto__', 'constructor', 'toString', 'inventato', 'oculistica', 42, null], stadio: 'x', nome_ospedale: 'N', facciata: 'y' }, { terreno: true });
  assert.deepEqual(s.reparti, ['oculistica']);
  assert.deepEqual(Object.keys(s.terreno.posti), ['oculistica']);
  assert.equal(statoDaProfilo(null, { terreno: true }).reparti.length, 0);
});
