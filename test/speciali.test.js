import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SPECIALI, statoOspedale, verificaSpeciale, costruisciSpeciale, OSPEDALE_INIZIALE, saldo } from '../src/core/ospedale.js';
import { profiloPubblico, statoDaProfilo } from '../src/core/gioco.js';

test('SPECIALI: tre reparti con soglie crescenti di sessioni insieme', () => {
  assert.deepEqual(SPECIALI.map((s) => s.insieme), [3, 10, 25]);
  assert.ok(SPECIALI.every((s) => s.nome && s.descrizione && /^#[0-9A-F]{6}$/i.test(s.colore)));
});

test('verificaSpeciale: servono le sessioni insieme, non i MedlyPoints', () => {
  const s = SPECIALI[0];
  assert.equal(verificaSpeciale(OSPEDALE_INIZIALE, s.id, 2).stato, 'insieme');
  assert.match(verificaSpeciale(OSPEDALE_INIZIALE, s.id, 2).errore, /ancora 1 sessione/);
  assert.equal(verificaSpeciale(OSPEDALE_INIZIALE, s.id, 3).stato, 'pronto');
  assert.equal(verificaSpeciale(OSPEDALE_INIZIALE, 'boh', 99).stato, 'sconosciuto');
});

test('costruisciSpeciale: gratis, una volta sola, non conta per gli stadi né per il saldo', () => {
  const s = SPECIALI[0];
  const r = costruisciSpeciale(OSPEDALE_INIZIALE, s.id, 3, '2026-11-26');
  assert.equal(r.errore, null);
  const st = statoOspedale(r.ospedale, 50);
  assert.deepEqual(st.speciali, [s.id]);
  assert.deepEqual(st.reparti, []);
  assert.equal(st.stadio, 'ambulatorio');
  assert.equal(saldo(100, r.ospedale), 100);
  assert.ok(costruisciSpeciale(r.ospedale, s.id, 3, '2026-11-26').errore);
  assert.ok(costruisciSpeciale(OSPEDALE_INIZIALE, s.id, 1, '2026-11-26').errore);
});

test('profilo pubblico: gli amici vedono anche i reparti speciali', () => {
  const o = costruisciSpeciale(OSPEDALE_INIZIALE, SPECIALI[0].id, 3, '2026-11-26').ospedale;
  const p = profiloPubblico({ nomeUtente: 'giulia.r', ospedale: o, punti: 10, livello: 1 });
  assert.ok(p.reparti.includes(SPECIALI[0].id));
  const st = statoDaProfilo({ ...p, nome_ospedale: p.nome_ospedale });
  assert.deepEqual(st.speciali, [SPECIALI[0].id]);
  assert.deepEqual(st.reparti, []);
});
