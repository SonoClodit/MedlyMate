import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scarto, sincronizza, vistaMembri, voceStanza, MAX_MEMBRI, studioStanzaMs } from '../src/core/stanza.js';
import { tempi, riepilogo } from '../src/core/focus.js';

const MIN = 60_000;
const T0 = 1_800_000_000_000; // ora del server
const att = { esameId: 'BIOCHIMICA', argomento: 'Enzimi', bloccoId: null };
const stanza = (x) => ({ id: 's1', turno: 1, versione: 1, fase: 'studio', segmenti: [{ tipo: 'studio', da: T0, a: null }], ...x });
const base = { io: 'membro', offset: 0, attivita: att, nuovoId: 'loc1', entratoMs: T0 - 5 * MIN };

test('scarto dell’orologio: ora del server meno il punto medio tra invio e risposta', () => {
  assert.equal(scarto({ adesso: 10_500, inviata: 10_000, ricevuta: 10_200 }), 400);
  assert.equal(scarto({ adesso: 9_000, inviata: 10_000, ricevuta: 10_000 }), -1000);
  assert.equal(scarto({ adesso: null, inviata: 1, ricevuta: 2 }), 0);
});

test('l’host avvia: chi non ha una sessione la apre dall’inizio del turno, nell’ora del proprio orologio', () => {
  const r = sincronizza({ ...base, sessione: null, stanza: stanza(), offset: 2000, ora: T0 - 2000 + 10 * MIN });
  assert.equal(r.evento, 'avviata');
  assert.equal(r.sessione.inizio, T0 - 2000);
  assert.equal(r.sessione.stato, 'attiva');
  assert.deepEqual(r.sessione.stanza, { id: 's1', turno: 1, versione: 1 });
  assert.equal(r.sessione.segmenti[0].esameId, 'BIOCHIMICA');
  assert.equal(r.sessione.modo, 'libero');
});

test('chi entra a turno iniziato conta solo da quando è entrato', () => {
  const r = sincronizza({ ...base, sessione: null, stanza: stanza(), entratoMs: T0 + 20 * MIN, ora: T0 + 30 * MIN });
  assert.equal(r.sessione.inizio, T0 + 20 * MIN);
  assert.equal(Math.round(tempi(r.sessione, T0 + 30 * MIN).studioMs / MIN), 10);
});

test('entrando durante una pausa la sessione parte già in pausa e ripercorre i cambi dopo l’ingresso', () => {
  const s = stanza({ fase: 'pausa', versione: 3, segmenti: [{ tipo: 'studio', da: T0, a: T0 + 25 * MIN }, { tipo: 'pausa', da: T0 + 25 * MIN, a: null }] });
  const r = sincronizza({ ...base, sessione: null, stanza: s, entratoMs: T0 + 10 * MIN, ora: T0 + 30 * MIN });
  assert.equal(r.sessione.stato, 'pausa');
  const t = tempi(r.sessione, T0 + 30 * MIN);
  assert.equal(t.studioMs, 15 * MIN);
  assert.equal(t.pausaMs, 5 * MIN);
  assert.equal(r.sessione.stanza.versione, 3);
});

test('pausa e ripresa dell’host arrivano a tutti all’ora in cui le ha decise, una volta sola', () => {
  const avviata = sincronizza({ ...base, sessione: null, stanza: stanza(), ora: T0 + MIN }).sessione;
  const sp = stanza({ fase: 'pausa', versione: 2, segmenti: [{ tipo: 'studio', da: T0, a: T0 + 40 * MIN }, { tipo: 'pausa', da: T0 + 40 * MIN, a: null }] });
  const r1 = sincronizza({ ...base, sessione: avviata, stanza: sp, ora: T0 + 41 * MIN });
  assert.equal(r1.evento, 'pausa');
  assert.equal(r1.sessione.stato, 'pausa');
  assert.equal(r1.sessione.segmenti.at(-1).da, T0 + 40 * MIN);
  // la stessa versione riletta non cambia nulla
  const r1b = sincronizza({ ...base, sessione: r1.sessione, stanza: sp, ora: T0 + 42 * MIN });
  assert.equal(r1b.evento, null);
  assert.equal(r1b.sessione, r1.sessione);
  const sr = stanza({ fase: 'studio', versione: 3, segmenti: [...sp.segmenti.slice(0, 1), { tipo: 'pausa', da: T0 + 40 * MIN, a: T0 + 50 * MIN }, { tipo: 'studio', da: T0 + 50 * MIN, a: null }] });
  const r2 = sincronizza({ ...base, sessione: r1.sessione, stanza: sr, ora: T0 + 51 * MIN });
  assert.equal(r2.evento, 'ripresa');
  assert.equal(r2.sessione.stato, 'attiva');
  assert.equal(tempi(r2.sessione, T0 + 60 * MIN).studioMs, 50 * MIN);
});

test('più comandi persi (app chiusa): si ripercorrono tutti in ordine', () => {
  const avviata = sincronizza({ ...base, sessione: null, stanza: stanza(), ora: T0 + MIN }).sessione;
  const s = stanza({ fase: 'studio', versione: 5, segmenti: [
    { tipo: 'studio', da: T0, a: T0 + 20 * MIN }, { tipo: 'pausa', da: T0 + 20 * MIN, a: T0 + 25 * MIN },
    { tipo: 'studio', da: T0 + 25 * MIN, a: T0 + 45 * MIN }, { tipo: 'pausa', da: T0 + 45 * MIN, a: T0 + 50 * MIN },
    { tipo: 'studio', da: T0 + 50 * MIN, a: null }] });
  const r = sincronizza({ ...base, sessione: avviata, stanza: s, ora: T0 + 60 * MIN });
  const t = tempi(r.sessione, T0 + 60 * MIN);
  assert.equal(t.studioMs, 50 * MIN);
  assert.equal(t.pausaMs, 10 * MIN);
});

test('fine del turno: la sessione si chiude all’ora decisa dall’host e va al riepilogo', () => {
  const avviata = sincronizza({ ...base, sessione: null, stanza: stanza(), ora: T0 + MIN }).sessione;
  const s = stanza({ fase: 'attesa', versione: 2, segmenti: [{ tipo: 'studio', da: T0, a: T0 + 50 * MIN }] });
  const r = sincronizza({ ...base, sessione: avviata, stanza: s, ora: T0 + 52 * MIN });
  assert.equal(r.evento, 'finita');
  assert.equal(r.sessione.stato, 'finita');
  assert.equal(r.sessione.fine, T0 + 50 * MIN);
  assert.equal(riepilogo(r.sessione).studioMin, 50);
});

test('in sala d’attesa senza sessione non succede niente; un turno nuovo apre una sessione nuova', () => {
  assert.deepEqual(sincronizza({ ...base, sessione: null, stanza: stanza({ fase: 'attesa', segmenti: [] }), ora: T0 }), { sessione: null, evento: null });
  const r = sincronizza({ ...base, sessione: null, stanza: stanza({ turno: 2, versione: 9 }), ora: T0 + MIN });
  assert.equal(r.sessione.stanza.turno, 2);
});

test('una sessione da solo non viene mai toccata dalla stanza', () => {
  const sola = { id: 'x', modo: 'libero', stato: 'attiva', inizio: T0, segmenti: [{ tipo: 'studio', da: T0, a: null }], cambi: 0 };
  const r = sincronizza({ ...base, sessione: sola, stanza: stanza({ fase: 'pausa', versione: 2 }), ora: T0 + MIN });
  assert.equal(r.sessione, sola);
  assert.equal(r.evento, 'occupato');
});

test('una sessione finita in attesa del riepilogo non viene sostituita da quella della stanza', () => {
  const finita = { id: 'x', stato: 'finita', inizio: T0 - 60 * MIN, fine: T0 - MIN, segmenti: [], cambi: 0, stanza: { id: 's1', turno: 0, versione: 1 } };
  const r = sincronizza({ ...base, sessione: finita, stanza: stanza(), ora: T0 + MIN });
  assert.equal(r.sessione, finita);
  assert.equal(r.evento, null);
});

test('uscito dalla stanza o stanza chiusa: la sessione continua da sola', () => {
  const avviata = sincronizza({ ...base, sessione: null, stanza: stanza(), ora: T0 + MIN }).sessione;
  const r = sincronizza({ ...base, sessione: avviata, stanza: null, ora: T0 + 5 * MIN });
  assert.equal(r.evento, 'staccata');
  assert.equal(r.sessione.stanza, null);
  assert.equal(r.sessione.stato, 'attiva');
  const r2 = sincronizza({ ...base, io: 'ospite', sessione: avviata, stanza: stanza(), ora: T0 + 5 * MIN });
  assert.equal(r2.evento, 'staccata');
});

test('l’assenza "no, metti in pausa" del membro resta sua finché l’host non cambia fase', () => {
  const avviata = sincronizza({ ...base, sessione: null, stanza: stanza(), ora: T0 + MIN }).sessione;
  const inPausa = { ...avviata, stato: 'pausa', segmenti: [{ ...avviata.segmenti[0], a: T0 + 10 * MIN }, { tipo: 'pausa', da: T0 + 10 * MIN, a: null }] };
  const r = sincronizza({ ...base, sessione: inPausa, stanza: stanza(), ora: T0 + 20 * MIN });
  assert.equal(r.sessione.stato, 'pausa', 'stessa versione: non si riprende da solo');
});

test('solo chi è nella stanza (host o membro) segue il turno', () => {
  for (const io of ['invitato', 'richiesta', 'ospite']) {
    assert.equal(sincronizza({ ...base, io, sessione: null, stanza: stanza(), ora: T0 }).sessione, null);
  }
  assert.equal(sincronizza({ ...base, io: 'host', sessione: null, stanza: stanza(), ora: T0 }).evento, 'avviata');
});

test('tempo di studio del turno dalla stanza (per chi guarda dalla sala d’attesa)', () => {
  const s = stanza({ segmenti: [{ tipo: 'studio', da: T0, a: T0 + 20 * MIN }, { tipo: 'pausa', da: T0 + 20 * MIN, a: T0 + 25 * MIN }, { tipo: 'studio', da: T0 + 25 * MIN, a: null }] });
  assert.equal(studioStanzaMs(s, T0 + 30 * MIN), 25 * MIN);
  assert.equal(studioStanzaMs(null, 0), 0);
});

test('membri: host per primo, poi per ingresso; collegato se ha dato segno negli ultimi 90 s', () => {
  const m = vistaMembri([
    { user_id: 'b', nome_utente: 'bea', entrato: 2, segno: T0 - 200_000 },
    { user_id: 'h', nome_utente: 'host', entrato: 3, segno: T0 - 10_000, host: true },
    { user_id: 'a', nome_utente: 'ale', entrato: 1, segno: T0 - 30_000 },
  ], T0);
  assert.deepEqual(m.map((x) => x.user_id), ['h', 'a', 'b']);
  assert.deepEqual(m.map((x) => x.collegato), [true, true, false]);
  assert.equal(MAX_MEMBRI, 8);
});

test('voce di una stanza nell’elenco: cosa posso fare', () => {
  assert.deepEqual(voceStanza({ mio: 'invitato', nome_host: 'bea', fase: 'attesa', membri: 2, accesso: 'inviti' }).azione, { id: 'entra', testo: 'Entra' });
  assert.equal(voceStanza({ mio: 'aperta', nome_host: 'bea', fase: 'studio', membri: 3, accesso: 'libero' }).azione.id, 'entra');
  assert.equal(voceStanza({ mio: 'su_richiesta', nome_host: 'bea', fase: 'attesa', membri: 1, accesso: 'inviti' }).azione.testo, 'Chiedi di entrare');
  assert.equal(voceStanza({ mio: 'richiesta', nome_host: 'bea', fase: 'attesa', membri: 1, accesso: 'inviti' }).azione, null);
  assert.equal(voceStanza({ mio: 'membro', nome_host: 'bea', fase: 'attesa', membri: 1 }).azione.testo, 'Torna nella stanza');
  assert.equal(voceStanza({ mio: 'aperta', nome_host: 'bea', fase: 'studio', membri: MAX_MEMBRI, accesso: 'libero' }).azione, null, 'piena');
  const v = voceStanza({ mio: 'invitato', nome_host: 'bea', fase: 'studio', membri: 2, accesso: 'inviti' });
  assert.match(v.titolo, /bea/);
  assert.match(v.stato, /studiando/);
});

test('un turno già chiuso da me (riepilogo fatto) non si riapre finché l’host non ne avvia un altro', () => {
  assert.equal(sincronizza({ ...base, sessione: null, stanza: stanza({ turno: 3 }), turnoChiuso: 3, ora: T0 + MIN }).sessione, null);
  assert.equal(sincronizza({ ...base, sessione: null, stanza: stanza({ turno: 4 }), turnoChiuso: 3, ora: T0 + MIN }).evento, 'avviata');
});

test('proposte di pausa: valgono solo mentre si studia, dopo l’ultimo cambio e per 5 minuti', async () => {
  const { proposteVisibili, PROPOSTA_MS } = await import('../src/core/stanza.js');
  const s = stanza({ segmenti: [{ tipo: 'studio', da: T0, a: T0 + 10 * MIN }, { tipo: 'pausa', da: T0 + 10 * MIN, a: T0 + 15 * MIN }, { tipo: 'studio', da: T0 + 15 * MIN, a: null }],
    proposte: [
      { user_id: 'a', nome_utente: 'ale', creata: T0 + 12 * MIN }, // prima della ripresa: superata
      { user_id: 'b', nome_utente: 'bea', creata: T0 + 20 * MIN },
      { user_id: 'c', nome_utente: 'cri', creata: T0 + 18 * MIN },
    ] });
  assert.deepEqual(proposteVisibili(s, T0 + 21 * MIN).map((x) => x.user_id), ['c', 'b']);
  assert.deepEqual(proposteVisibili(s, T0 + 18 * MIN + PROPOSTA_MS + 1).map((x) => x.user_id), ['b']);
  assert.deepEqual(proposteVisibili({ ...s, fase: 'pausa' }, T0 + 21 * MIN), []);
  assert.deepEqual(proposteVisibili(null, T0), []);
  assert.equal(PROPOSTA_MS, 5 * MIN);
});

test('chi segue finisce quando vuole: la sua sessione chiusa non viene riaperta né toccata dalla stanza', () => {
  const avviata = sincronizza({ ...base, sessione: null, stanza: stanza(), ora: T0 + MIN }).sessione;
  const finita = { ...avviata, stato: 'finita', fine: T0 + 20 * MIN };
  const r = sincronizza({ ...base, sessione: finita, stanza: stanza({ fase: 'pausa', versione: 4, segmenti: [{ tipo: 'studio', da: T0, a: T0 + 30 * MIN }, { tipo: 'pausa', da: T0 + 30 * MIN, a: null }] }), ora: T0 + 31 * MIN });
  assert.equal(r.sessione, finita);
  // dopo il riepilogo il turno è chiuso: non si riapre finché l'host non ne avvia un altro
  assert.equal(sincronizza({ ...base, sessione: null, stanza: stanza(), turnoChiuso: 1, ora: T0 + 32 * MIN }).sessione, null);
});

test('membri: chi ha già finito il turno risulta "ha finito", anche se ha ancora l’app aperta', () => {
  const m = vistaMembri([
    { user_id: 'h', nome_utente: 'host', entrato: 1, segno: T0, host: true, finito: false },
    { user_id: 'a', nome_utente: 'ale', entrato: 2, segno: T0, finito: true },
  ], T0);
  assert.deepEqual(m.map((x) => [x.collegato, x.finito]), [[true, false], [true, true]]);
  assert.equal(m[1].stato, 'Ha finito');
  assert.equal(m[0].stato, 'Guida la stanza');
  assert.equal(vistaMembri([{ user_id: 'b', entrato: 1, segno: T0 - 200_000 }], T0)[0].stato, 'Fuori dall’app');
  assert.equal(vistaMembri([{ user_id: 'c', entrato: 1, segno: T0 }], T0)[0].stato, 'Collegato');
});
