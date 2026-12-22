import { test } from 'node:test';
import assert from 'node:assert/strict';
import { avvia, pausa, riprendi, cambiaAttivita, termina, annulla, pausaInCorsoMs } from '../src/core/focus.js';
import { archiviaSessione, riepilogoOggi, unisciSessioni, LIMITE_STORICO } from '../src/core/storico.js';
import { scegliStato } from '../src/core/sincronia.js';

const MIN = 60_000;
const T0 = Date.parse('2026-11-25T09:00:00');
const att = { esameId: 'IMMUNOLOGIA', argomento: 'Studio', bloccoId: 'IMMUNOLOGIA|2026-11-25|studio' };
const nuova = () => avvia({ id: 's1', ora: T0, attivita: att, modo: 'programmato', obiettivoMin: 60 });

test('annulla: la sessione diventa annullata e non conta più nulla', () => {
  const s = annulla(nuova(), T0 + 10 * MIN);
  assert.equal(s.stato, 'annullata');
  assert.equal(s.fine, T0 + 10 * MIN);
  assert.equal(annulla(s, T0 + 20 * MIN), s);
});

test('pausaInCorsoMs: quanto dura la pausa in corso, 0 se si sta studiando', () => {
  let s = nuova();
  assert.equal(pausaInCorsoMs(s, T0 + 5 * MIN), 0);
  s = pausa(s, T0 + 10 * MIN);
  assert.equal(pausaInCorsoMs(s, T0 + 14 * MIN), 4 * MIN);
  s = riprendi(s, T0 + 15 * MIN);
  assert.equal(pausaInCorsoMs(s, T0 + 20 * MIN), 0);
});

test('archiviaSessione: tempi, segmenti, attività e risposte dello studente', () => {
  let s = pausa(nuova(), T0 + 30 * MIN);
  s = riprendi(s, T0 + 40 * MIN);
  s = cambiaAttivita(s, T0 + 50 * MIN, { esameId: 'MICROBIOLOGIA', argomento: 'Sessione libera', bloccoId: null });
  s = termina(s, T0 + 70 * MIN);
  const r = archiviaSessione(s, { esiti: { [att.bloccoId]: 'completata' }, nota: '  capitolo 4 ' });
  assert.equal(r.id, 's1');
  assert.equal(r.data, '2026-11-25');
  assert.equal(r.studioMin, 60);
  assert.equal(r.pausaMin, 10);
  assert.equal(r.segmenti, 4, 'studio, pausa, studio, studio dopo il cambio');
  assert.deepEqual(r.esami, ['IMMUNOLOGIA', 'MICROBIOLOGIA']);
  assert.deepEqual(r.perAttivita.map((a) => [a.esameId, a.minuti, a.esito]), [['IMMUNOLOGIA', 40, 'completata'], ['MICROBIOLOGIA', 20, null]]);
  assert.equal(r.obiettivoMin, 60);
  assert.equal(r.pagine, undefined, 'le pagine lette stanno nelle impostazioni, per esame');
  assert.equal(r.nota, 'capitolo 4');
  assert.equal(r.ripasso, undefined);
});

test('archiviaSessione: niente per una sessione aperta o annullata', () => {
  assert.equal(archiviaSessione(nuova(), {}), null);
  assert.equal(archiviaSessione(annulla(nuova(), T0 + MIN), {}), null);
});

test('riepilogoOggi: studio, sessioni, materie e attività completate del giorno', () => {
  const storico = [
    { id: 'a', data: '2026-11-25', studioMin: 50, esami: ['IMMUNOLOGIA'], perAttivita: [{ esito: 'completata' }, { esito: 'parziale' }] },
    { id: 'b', data: '2026-11-25', studioMin: 25, esami: ['MICROBIOLOGIA', 'IMMUNOLOGIA'], perAttivita: [{ esito: 'completata' }] },
    { id: 'c', data: '2026-11-24', studioMin: 90, esami: ['FISIOLOGIA'], perAttivita: [] },
  ];
  assert.deepEqual(riepilogoOggi(storico, '2026-11-25'), { studioMin: 75, sessioni: 2, esami: ['IMMUNOLOGIA', 'MICROBIOLOGIA'], completate: 2 });
  assert.deepEqual(riepilogoOggi([], '2026-11-25'), { studioMin: 0, sessioni: 0, esami: [], completate: 0 });
});

test('unisciSessioni: unione per id, ordine per fine, limite di lunghezza', () => {
  const a = [{ id: '1', fine: 1 }, { id: '2', fine: 3 }];
  const b = [{ id: '2', fine: 3 }, { id: '3', fine: 2 }];
  assert.deepEqual(unisciSessioni(a, b).map((x) => x.id), ['1', '3', '2']);
  assert.deepEqual(unisciSessioni(undefined, b).map((x) => x.id), ['3', '2']);
  const tante = Array.from({ length: LIMITE_STORICO + 5 }, (_, i) => ({ id: String(i), fine: i }));
  assert.equal(unisciSessioni(tante, []).length, LIMITE_STORICO);
  assert.equal(unisciSessioni(tante, [])[0].id, '5', 'si tengono le più recenti');
});

test('scegliStato: le sessioni di due dispositivi si uniscono, non si sovrascrivono', () => {
  const locale = { dati: { impostazioni: { anno: 2 }, sessioni: [{ id: 'iphone', fine: 5 }] }, aggiornato: '2026-11-25T08:00:00Z' };
  const remoto = { dati: { impostazioni: { anno: 3 }, sessioni: [{ id: 'ipad', fine: 6 }] }, aggiornato: '2026-11-25T10:00:00Z' };
  const r = scegliStato({ locale, remoto });
  assert.equal(r.usa, 'remoto');
  assert.deepEqual(r.dati.impostazioni, { anno: 3 });
  assert.deepEqual(r.dati.sessioni.map((x) => x.id), ['iphone', 'ipad']);
  assert.equal(r.carica, true, 'la sessione che mancava all’account va caricata');
  const pari = scegliStato({ locale: { ...locale, dati: { ...locale.dati, sessioni: [{ id: 'ipad', fine: 6 }] } }, remoto });
  assert.equal(pari.carica, false);
});

// Una sessione senza studio (avviata e chiusa subito) non va nello storico: niente punti né statistiche vuote.
test('archiviaSessione: niente storico per una sessione con 0 minuti di studio', () => {
  assert.equal(archiviaSessione(termina(nuova(), T0 + 20 * 1000)), null);
  assert.ok(archiviaSessione(termina(nuova(), T0 + 2 * MIN)), 'due minuti di studio si registrano');
});
