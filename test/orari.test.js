import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseOrari, elencoInsegnamenti, filtraSeguite, riconciliaLezioni, ripetiLezione } from '../src/core/orari.js';

const fx = (n) => readFileSync(new URL(`./fixtures/${n}`, import.meta.url), 'utf8');
const NOMI = ['FISIOLOGIA', 'NEUROANATOMIA', 'BASI DI ISTOLOGIA E RICHIAMI PATOLOGICI SU VETRINO VIRTUALE', 'ANATOMIA DI SUPERFICIE E TOPOGRAFICA AD INTERESSE MEDICO-CHIRURGICO'];

test('settimana: 8 lezioni, orari locali in minuti, insegnamento separato dal docente', () => {
  const { lezioni, sospensioni } = parseOrari(fx('orari-settimana.ics'), { nomiNoti: NOMI });
  assert.equal(lezioni.length, 8);
  assert.deepEqual(sospensioni, []);
  const l = lezioni[0];
  assert.equal(l.data, '2026-11-23');
  assert.equal(l.daMin, 14 * 60);
  assert.equal(l.aMin, 17 * 60);
  assert.equal(l.insegnamento, 'FISIOLOGIA');
  assert.equal(l.docente, 'CINGOLANI LORENZO ANGELO');
  assert.equal(l.aula, 'Aula 1B [Edificio H3]');
  assert.equal(l.tipo, 'lezione');
  assert.equal(l.origine, 'sito');
  assert.equal(l.stato, 'normale');
  assert.equal(lezioni[7].insegnamento, 'BASI DI ISTOLOGIA E RICHIAMI PATOLOGICI SU VETRINO VIRTUALE');
});
test('elenco: sospensioni e festività a parte, non sono lezioni', () => {
  const { lezioni, sospensioni } = parseOrari(fx('orari-lista-estratto.ics'), { nomiNoti: NOMI });
  assert.equal(lezioni.length, 1);
  assert.equal(lezioni[0].insegnamento, 'ANATOMIA DI SUPERFICIE E TOPOGRAFICA AD INTERESSE MEDICO-CHIRURGICO');
  assert.deepEqual(sospensioni.map((s) => s.data), ['2026-11-02', '2026-11-03', '2026-12-08']);
});
test('senza dizionario: ripiego, il docente sono le ultime due parole', () => {
  const { lezioni } = parseOrari(fx('orari-lista-estratto.ics'));
  assert.equal(lezioni[0].docente, 'NICOLIN VANESSA');
});
test('elencoInsegnamenti e filtraSeguite', () => {
  const { lezioni } = parseOrari(fx('orari-settimana.ics'), { nomiNoti: NOMI });
  assert.deepEqual(elencoInsegnamenti(lezioni), ['BASI DI ISTOLOGIA E RICHIAMI PATOLOGICI SU VETRINO VIRTUALE', 'FISIOLOGIA', 'NEUROANATOMIA']);
  assert.equal(filtraSeguite(lezioni, null).length, 8);
  assert.equal(filtraSeguite(lezioni, ['FISIOLOGIA']).length, 3);
});

const L = (o) => ({ chiave: `${o.data}|${o.daMin}|${o.insegnamento}`, tipo: 'lezione', titolo: o.insegnamento, stato: 'normale', origine: 'sito', ...o });
const a = L({ data: '2026-12-01', daMin: 540, aMin: 660, insegnamento: 'FISIOLOGIA' });
const b = L({ data: '2026-12-02', daMin: 540, aMin: 660, insegnamento: 'NEUROANATOMIA' });

test('riconcilia: lezione sparita dal sito è annullata, non cancellata', () => {
  const r = riconciliaLezioni({ dalSito: [b], viste: [a, b], esclusioni: [], utente: [] });
  assert.equal(r.lezioni.find((l) => l.chiave === a.chiave).stato, 'annullata');
  assert.equal(r.lezioni.find((l) => l.chiave === b.chiave).stato, 'normale');
});
test('riconcilia: stesso insegnamento e giorno ma altro orario = cambiata', () => {
  const spostata = L({ data: '2026-12-01', daMin: 840, aMin: 960, insegnamento: 'FISIOLOGIA' });
  const r = riconciliaLezioni({ dalSito: [spostata, b], viste: [a, b], esclusioni: [], utente: [] });
  assert.equal(r.lezioni.find((l) => l.chiave === spostata.chiave).stato, 'cambiata');
  assert.equal(r.lezioni.find((l) => l.chiave === a.chiave), undefined);
});
test('riconcilia: sito vuoto o irraggiungibile non annulla nulla', () => {
  const r = riconciliaLezioni({ dalSito: [], viste: [a, b], esclusioni: [], utente: [] });
  assert.deepEqual(r.lezioni.map((l) => l.stato), ['normale', 'normale']);
  assert.deepEqual(r.nuoveViste, [a, b]);
});
test('riconcilia: esclusioni e aggiunte dell\'utente non vengono mai toccate', () => {
  const mia = L({ data: '2026-12-03', daMin: 540, aMin: 600, insegnamento: 'RECUPERO', origine: 'utente' });
  const r = riconciliaLezioni({ dalSito: [a, b], viste: [a, b], esclusioni: [b.chiave], utente: [mia] });
  assert.deepEqual(r.lezioni.map((l) => l.chiave).sort(), [a.chiave, mia.chiave].sort());
  assert.deepEqual(r.nuoveViste.map((l) => l.chiave), [a.chiave, b.chiave]);
});
test('ripetiLezione: solo i giorni scelti', () => {
  const r = ripetiLezione({ titolo: 'Corso a scelta', giorni: [1, 3], daMin: 840, aMin: 900, dal: '2026-12-07', al: '2026-12-13' });
  assert.deepEqual(r.map((l) => l.data), ['2026-12-07', '2026-12-09']);
  assert.equal(r[0].origine, 'utente');
  assert.equal(r[0].insegnamento, 'Corso a scelta');
});

test('filtraSeguite con i non seguiti: gli insegnamenti nuovi (2° semestre) sono seguiti di default', () => {
  const l = [{ insegnamento: 'FISIOLOGIA' }, { insegnamento: 'IMMUNOLOGIA' }, { insegnamento: 'NUOVO DEL 2° SEMESTRE' }];
  assert.deepEqual(filtraSeguite(l, null, ['IMMUNOLOGIA']).map((x) => x.insegnamento), ['FISIOLOGIA', 'NUOVO DEL 2° SEMESTRE']);
  assert.equal(filtraSeguite(l, null, []).length, 3);
});
