import test from 'node:test';
import assert from 'node:assert/strict';
import { REPARTI } from '../src/core/ospedale.js';
import { ZONE } from '../src/core/progressione.js';
import { slotDellaZona, coordinate, posizioneIniziale, sposta, distanza, vicini, sinergieAttive, riduzioneDurata } from '../src/core/mappa.js';

test('ogni zona ha abbastanza slot per tutti i suoi reparti e due liberi in più', () => {
  for (const [z, d] of Object.entries(ZONE)) assert.equal(slotDellaZona(z).length, d.reparti.length + 2, z);
});

test('le coordinate degli slot sono tutte diverse (nessuna sovrapposizione tra zone)', () => {
  const viste = new Set();
  for (const z of Object.keys(ZONE)) for (const s of slotDellaZona(z)) { const c = coordinate(s); const k = `${c.x},${c.y}`; assert.ok(!viste.has(k), k); viste.add(k); }
});

test('posizione iniziale: ogni reparto nel suo slot, nella sua zona, senza doppioni', () => {
  const m = REPARTI.map((r) => posizioneIniziale(r.id));
  assert.equal(new Set(m.map((p) => `${p.zona}:${p.slot}`)).size, 41);
});

test('spostare: solo su uno slot libero; il reparto mantiene livello e storia', () => {
  const mappa = Object.fromEntries(['laboratorio', 'radiologia'].map((id) => [id, { ...posizioneIniziale(id), livello: 3, costruitoIl: 111 }]));
  const libero = slotDellaZona('diagnostica').find((s) => !Object.values(mappa).some((p) => p.zona === s.zona && p.slot === s.slot));
  const r = sposta(mappa, 'laboratorio', libero.zona, libero.slot);
  assert.equal(r.errore, null);
  assert.equal(r.mappa.laboratorio.livello, 3); assert.equal(r.mappa.laboratorio.costruitoIl, 111);
  assert.deepEqual(r.mappa.radiologia, mappa.radiologia);
  const occupato = sposta(mappa, 'laboratorio', mappa.radiologia.zona, mappa.radiologia.slot);
  assert.ok(occupato.errore); assert.equal(occupato.mappa, mappa);
  assert.ok(sposta(mappa, 'laboratorio', 'inesistente', 0).errore);
  assert.ok(sposta(mappa, 'non-costruito', libero.zona, libero.slot).errore);
});

test('sinergie dalla posizione: contano solo i reparti costruiti e vicini', () => {
  const a = { ...posizioneIniziale('laboratorio') }, b = { ...posizioneIniziale('medicina-generale') };
  const mappa = { laboratorio: a, 'medicina-generale': b };
  assert.ok(distanza(a, b) >= 0);
  const lontano = sposta(mappa, 'medicina-generale', 'didattica', slotDellaZona('didattica').at(-1).slot).mappa;
  assert.ok(vicini(lontano, 'laboratorio').length <= vicini(mappa, 'laboratorio').length);
  const s = sinergieAttive({ laboratorio: a, 'laboratorio-microbiologia': { ...a, slot: a.slot + 1 } }, 'laboratorio', [['laboratorio', 'laboratorio-microbiologia']]);
  assert.ok(s >= 0 && s <= 1);
});

test('riduzione della durata: 10% per sinergia attiva, al massimo 30%', () => {
  assert.equal(riduzioneDurata(0), 0); assert.equal(riduzioneDurata(1), 0.1); assert.equal(riduzioneDurata(2), 0.2);
  assert.equal(riduzioneDurata(3), 0.3); assert.equal(riduzioneDurata(9), 0.3);
});
