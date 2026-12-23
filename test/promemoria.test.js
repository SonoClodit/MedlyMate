import { test } from 'node:test';
import assert from 'node:assert/strict';
import { programmaNotifiche, RICHIAMI_ESITO, ORA_ESITO, ORA_ESAME } from '../src/core/promemoria.js';

// mercoledì 25/11/2026
const oggi = '2026-11-25';
const chiave = 'medicina|2';
const nomeDi = (id) => ({ MICROBIOLOGIA: 'Microbiologia', IMMUNOLOGIA: 'Immunologia' })[id] ?? id;
const base = (x = {}) => ({
  imp: { oreStudio: { 0: 0, 1: 3, 2: 3, 3: 4, 4: 3, 5: 4, 6: 5 }, giornata: { inizioMin: 9 * 60 }, ...x.imp },
  appelli: x.appelli ?? { MICROBIOLOGIA: { appelli: ['2026-12-10'], scelto: '2026-12-10' } },
  chiave, nomeDi, oggi, adesso: x.adesso ?? `${oggi}T07:00`, giorni: x.giorni ?? 14,
});
const di = (lista, tipo) => lista.filter((n) => n.tipo === tipo);

test('buongiorno ogni giorno di studio all’inizio della giornata, con le ore abituali e il check-in', () => {
  const l = programmaNotifiche(base());
  const m = di(l, 'mattino');
  assert.equal(m[0].quando, '2026-11-25T09:00');
  assert.match(m[0].titolo, /Buongiorno/);
  assert.match(m[0].testo, /4 h/); // mercoledì: 4 ore abituali
  assert.equal(m[0].url, '/?azione=checkin');
  assert.ok(!m.some((n) => n.quando.startsWith('2026-11-29')), 'domenica senza ore di studio: niente buongiorno');
  assert.equal(new Set(l.map((n) => n.chiave)).size, l.length, 'chiavi uniche');
});

test('il buongiorno usa l’inizio cambiato per quel giorno e salta oggi se il check-in è già fatto o l’ora è passata', () => {
  const l = programmaNotifiche(base({ imp: { perGiorno: { '2026-11-26': { inizioMin: 10 * 60 + 30 } } } }));
  assert.ok(di(l, 'mattino').some((n) => n.quando === '2026-11-26T10:30'));
  const fatto = programmaNotifiche(base({ imp: { perGiorno: { [oggi]: { checkin: { energia: 3, ore: 4 } } } } }));
  assert.ok(!di(fatto, 'mattino').some((n) => n.quando.startsWith(oggi)));
  const tardi = programmaNotifiche(base({ adesso: `${oggi}T09:30` }));
  assert.ok(!di(tardi, 'mattino').some((n) => n.quando.startsWith(oggi)));
});

test('senza nessun appello futuro scelto niente buongiorno (non c’è un piano da seguire)', () => {
  const l = programmaNotifiche(base({ appelli: { MICROBIOLOGIA: { appelli: ['2026-12-10'], scelto: null } } }));
  assert.equal(di(l, 'mattino').length, 0);
});

// Riscritto: la notifica non parte più 7 giorni prima per tutti, ma quando iniziano i giorni di ripasso (CFU ÷ 2).
test('inizio del ripasso finale: al primo giorno di ripasso per CFU, al posto del buongiorno di quel giorno', () => {
  const l = programmaNotifiche({ ...base(), esami: [{ id: 'MICROBIOLOGIA', cfu: 13 }] });
  const r = di(l, 'ripasso');
  assert.equal(r.length, 1);
  assert.equal(r[0].quando, '2026-12-03T09:00');
  assert.match(r[0].titolo, /ripasso finale/i);
  assert.match(r[0].titolo, /Microbiologia/);
  assert.ok(!di(l, 'mattino').some((n) => n.quando.startsWith('2026-12-03')));
  assert.match(r[0].testo, /Mancano 7 giorni/);
  const pochi = di(programmaNotifiche({ ...base({ giorni: 20 }), esami: [{ id: 'MICROBIOLOGIA', cfu: 1 }] }), 'ripasso')[0];
  assert.equal(pochi.quando, '2026-12-09T09:00');
  assert.match(pochi.testo, /Manca 1 giorno all/);
});

test('il giorno dell’esame: in bocca al lupo al mattino presto, niente buongiorno', () => {
  const l = programmaNotifiche(base({ giorni: 20 }));
  const e = di(l, 'esame');
  assert.equal(e.length, 1);
  assert.equal(e[0].quando, `2026-12-10T${ORA_ESAME}`);
  assert.match(e[0].titolo, /bocca al lupo/i);
  assert.ok(!di(l, 'mattino').some((n) => n.quando.startsWith('2026-12-10')));
});

test('esito da segnare: il giorno dopo, dopo una settimana e così via finché non è segnato', () => {
  const appelli = { IMMUNOLOGIA: { appelli: ['2026-11-24'], scelto: '2026-11-24' } };
  const l = programmaNotifiche(base({ appelli }));
  const v = di(l, 'esito');
  assert.deepEqual(RICHIAMI_ESITO, [1, 7, 14, 30, 60, 90]);
  assert.deepEqual(v.map((n) => n.quando), ['2026-11-25', '2026-12-01', '2026-12-08', '2026-12-24', '2027-01-23', '2027-02-22'].map((d) => `${d}T${ORA_ESITO}`));
  assert.match(v[0].titolo, /Immunologia/);
  assert.equal(v[0].url, '/?azione=esiti');
  // segnato: nessun richiamo
  const segnato = programmaNotifiche(base({ appelli, imp: { esiti: { 'medicina|2|IMMUNOLOGIA': [{ data: '2026-11-24', esito: 'superato', voto: 28 }] } } }));
  assert.equal(di(segnato, 'esito').length, 0);
  // superato con "Ho superato l'esame": nessun richiamo
  const superato = programmaNotifiche(base({ appelli, imp: { superati: { [chiave]: ['IMMUNOLOGIA'] } } }));
  assert.equal(di(superato, 'esito').length, 0);
});

test('i richiami dell’esito già passati non si rimandano', () => {
  const appelli = { IMMUNOLOGIA: { appelli: ['2026-10-01'], scelto: '2026-10-01' } };
  const v = di(programmaNotifiche(base({ appelli })), 'esito');
  assert.deepEqual(v.map((n) => n.quando.slice(0, 10)), ['2026-11-30', '2026-12-30']); // +60 e +90: gli unici ancora davanti
});

test('ordinate per ora, solo nel futuro', () => {
  const l = programmaNotifiche(base({ adesso: `${oggi}T08:00` }));
  assert.ok(l.every((n) => n.quando > `${oggi}T08:00`));
  assert.deepEqual(l.map((n) => n.quando), [...l.map((n) => n.quando)].sort());
});

test('i testi non danno per scontato che lo studente abbia studiato e parlano di "piano di oggi", non di "turno"', () => {
  const l = programmaNotifiche(base({ giorni: 20 }));
  const e = di(l, 'esame')[0];
  assert.doesNotMatch(e.testo, /il lavoro l’hai fatto/);
  assert.match(e.testo, /fidati/i);
  for (const n of [...di(l, 'mattino'), ...di(l, 'ripasso')]) {
    assert.doesNotMatch(n.testo, /turno/i, `"turno" in: ${n.testo}`);
    assert.match(n.testo, /piano di oggi/i);
  }
});

test('i richiami dell’esito cambiano tono nel tempo, senza insistere uguale e senza ripetere il voto', () => {
  const appelli = { IMMUNOLOGIA: { appelli: ['2026-11-24'], scelto: '2026-11-24' } };
  const v = di(programmaNotifiche(base({ appelli })), 'esito');
  assert.equal(new Set(v.map((n) => n.testo)).size, v.length, 'un testo diverso per ogni richiamo');
  assert.match(v[0].titolo, /Com’è andato Immunologia/);
  assert.match(v[1].titolo, /Immunologia/);
  assert.match(v[v.length - 1].testo, /non sono andato/i, 'l’ultimo richiamo offre l’uscita: segnare "non sono andato"');
  for (const n of v) assert.ok(n.testo.length <= 130, `testo troppo lungo (${n.testo.length}): ${n.testo}`);
});

test('il buongiorno dice quante ore almeno, dalla quota di quel giorno (senza richiami)', () => {
  const pianificati = [{ data: oggi, minuti: 200, tipo: 'studio' }, { data: oggi, minuti: 60, tipo: 'ripasso' }, { data: oggi, minuti: 30, tipo: 'richiamo' }];
  const [m, dopo] = di(programmaNotifiche({ ...base(), pianificati }), 'mattino');
  assert.equal(m.testo, 'Oggi almeno 4 h 20. Apri il piano di oggi.');
  assert.doesNotMatch(dopo.testo, /prima sessione/);
});

test('il buongiorno dice nel titolo quanto studiare oggi, non solo "si comincia" (C-06)', () => {
  const pianificati = [{ data: oggi, minuti: 200, tipo: 'studio' }];
  const [m] = di(programmaNotifiche({ ...base(), pianificati }), 'mattino');
  assert.equal(m.titolo, 'Buongiorno: oggi almeno 3 h 20 di studio');
  const senzaQuota = di(programmaNotifiche({ ...base() }), 'mattino')[0];
  assert.match(senzaQuota.titolo, /^Buongiorno: oggi circa \d/);
});
