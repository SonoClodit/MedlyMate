import { test } from 'node:test';
import assert from 'node:assert/strict';
import { espandiTirocinio, minutiLiberi, finestreStudio, validaTirocinio, espandiImpegno, validaImpegno, inSessione, validaSessione, TUTTO_IL_GIORNO, occupazioniDaGiorni, opzioniDel, validaEvento } from '../src/core/occupazioni.js';

test('tirocinio: tutti i giorni tranne martedì e weekend, con esclusi', () => {
  const r = espandiTirocinio({
    reparto: 'Chirurgia', dal: '2026-12-07', al: '2026-12-13',
    giorni: [1, 3, 4, 5], esclusi: ['2026-12-08'], daMin: 480, aMin: 780,
  });
  assert.deepEqual(r.map((x) => x.data), ['2026-12-07', '2026-12-09', '2026-12-10', '2026-12-11']);
  assert.deepEqual(r[0], { data: '2026-12-07', daMin: 480, aMin: 780, tipo: 'tirocinio', titolo: 'Chirurgia' });
});
test('minutiLiberi: ore di studio del giorno meno occupazioni, mai sotto zero', () => {
  const ore = { 1: 4, 2: 4, 0: 0 };
  const occ = [{ data: '2026-12-07', daMin: 480, aMin: 780, tipo: 'tirocinio', titolo: 'x' }];
  assert.equal(minutiLiberi('2026-12-07', ore, []), 240);
  assert.equal(minutiLiberi('2026-12-07', ore, occ), 240); // 840-300=540, tetto 240
  assert.equal(minutiLiberi('2026-12-06', ore, []), 0);
  const tante = [{ data: '2026-12-07', daMin: 480, aMin: 1320, tipo: 'lezione', titolo: 'y' }];
  assert.equal(minutiLiberi('2026-12-07', ore, tante), 0);
});
test('minutiLiberi ignora le lezioni annullate e altri giorni', () => {
  const ore = { 1: 10 };
  const occ = [
    { data: '2026-12-07', daMin: 480, aMin: 780, tipo: 'lezione', titolo: 'a', stato: 'annullata' },
    { data: '2026-12-08', daMin: 480, aMin: 780, tipo: 'lezione', titolo: 'b' },
  ];
  assert.equal(minutiLiberi('2026-12-07', ore, occ), 600);
});

// Le stesse regole valgono per il piano (minutiLiberi) e per la schermata Oggi (finestreStudio):
// 30 min di margine attorno a ogni impegno, prima del primo impegno il tempo per prepararsi (60 min di base), buchi sotto i 30 min non contano.
const h = (hh, mm = 0) => hh * 60 + mm;
const giorno = (fasce) => fasce.map(([a, b]) => ({ data: '2026-12-07', daMin: a, aMin: b, tipo: 'lezione', titolo: 'L' }));

test('finestreStudio: margini, tempo per prepararsi prima del primo impegno, buchi corti scartati', () => {
  assert.deepEqual(finestreStudio(giorno([[h(9), h(11)], [h(14), h(16)]])), [[h(11, 30), h(13, 30)], [h(16, 30), h(22)]]);
  assert.deepEqual(finestreStudio(giorno([[h(9), h(10)], [h(11, 20), h(20)]])), [[h(20, 30), h(22)]]);
  assert.deepEqual(finestreStudio([]), [[h(8), h(22)]]);
  assert.deepEqual(finestreStudio(giorno([[h(8), h(22)]])), []);
});
test('minutiLiberi usa le stesse finestre (tetto delle ore di studio a parte)', () => {
  const ore = { 1: 10 };
  // 9–13, 14–17, 17–19: libero solo 19:30–22:00
  assert.equal(minutiLiberi('2026-12-07', ore, giorno([[h(9), h(13)], [h(14), h(17)], [h(17), h(19)]])), 150);
  // 9–11, 14–16: 11:30–13:30 + 16:30–22:00 = 120 + 330; la mattina 08:00–08:30 non conta
  assert.equal(minutiLiberi('2026-12-07', ore, giorno([[h(9), h(11)], [h(14), h(16)]])), 450);
  assert.equal(minutiLiberi('2026-12-07', { 1: 2 }, giorno([[h(9), h(11)], [h(14), h(16)]])), 120);
});

test('validaTirocinio: messaggi chiari, null se va bene', () => {
  const ok = { reparto: 'Cardiologia', dal: '2026-12-07', al: '2026-12-18', giorni: [1, 3], daMin: h(8), aMin: h(13) };
  assert.equal(validaTirocinio(ok), null);
  assert.equal(validaTirocinio({ ...ok, reparto: '  ' }), 'Scrivi il reparto');
  assert.equal(validaTirocinio({ ...ok, al: '2026-12-01' }), 'La data di fine viene prima di quella di inizio');
  assert.equal(validaTirocinio({ ...ok, dal: '' }), 'Indica le date di inizio e fine');
  assert.equal(validaTirocinio({ ...ok, giorni: [] }), 'Scegli almeno un giorno della settimana');
  assert.equal(validaTirocinio({ ...ok, aMin: h(8) }), 'L’orario di fine deve venire dopo quello di inizio');
});

test('finestreStudio: con lezioni il pomeriggio la mattina si usa', () => {
  // lezione alle 17: dalle 8 alle 16 (un'ora per prepararsi e arrivare), poi dalle 19:30
  assert.deepEqual(finestreStudio(giorno([[h(17), h(19)]])), [[h(8), h(16)], [h(19, 30), h(22)]]);
});

test('finestreStudio: giornata personale (inizio, fine, tempo per prepararsi)', () => {
  // chi si sveglia alle 5 studia prima delle lezioni delle 9
  assert.deepEqual(finestreStudio(giorno([[h(9), h(13)]]), { inizioMin: h(5) }), [[h(5), h(8)], [h(13, 30), h(22)]]);
  assert.deepEqual(finestreStudio([], { inizioMin: h(6), fineMin: h(23, 30) }), [[h(6), h(23, 30)]]);
  // senza tempo per prepararsi resta il margine normale di 30 minuti
  assert.deepEqual(finestreStudio(giorno([[h(9), h(13)]]), { preparazioneMin: 0 }), [[h(8), h(8, 30)], [h(13, 30), h(22)]]);
  // impegni personali contano come le lezioni
  const sport = [{ data: '2026-12-07', daMin: h(18), aMin: h(20), tipo: 'impegno', titolo: 'Palestra' }];
  assert.deepEqual(finestreStudio(sport), [[h(8), h(17)], [h(20, 30), h(22)]]);
});

test('minutiLiberi: tiene conto della giornata personale', () => {
  const ore = { 1: 14 };
  assert.equal(minutiLiberi('2026-12-07', ore, giorno([[h(9), h(13)]]), { inizioMin: h(5) }), 180 + 510);
  assert.equal(minutiLiberi('2026-12-07', ore, giorno([[h(9), h(13)]])), 510);
});

test('impegni personali: ogni settimana o una volta sola', () => {
  const palestra = { nome: 'Palestra', ricorrente: true, giorni: [1, 3], daMin: h(18), aMin: h(20) };
  assert.deepEqual(espandiImpegno(palestra, '2026-12-07', '2026-12-13').map((o) => o.data), ['2026-12-07', '2026-12-09']);
  assert.deepEqual(espandiImpegno(palestra, '2026-12-07', '2026-12-07')[0], { data: '2026-12-07', daMin: h(18), aMin: h(20), tipo: 'impegno', titolo: 'Palestra' });
  const festa = { nome: 'Festa di Giulia', ricorrente: false, data: '2026-12-12', daMin: h(20), aMin: h(24) };
  assert.deepEqual(espandiImpegno(festa, '2026-12-07', '2026-12-13').map((o) => [o.data, o.aMin]), [['2026-12-12', h(24)]]);
  assert.deepEqual(espandiImpegno(festa, '2026-12-14', '2026-12-20'), []);
});

test('validaImpegno: messaggi chiari', () => {
  const ok = { nome: 'Palestra', ricorrente: true, giorni: [1], daMin: h(18), aMin: h(20) };
  assert.equal(validaImpegno(ok), null);
  assert.equal(validaImpegno({ ...ok, nome: ' ' }), 'Scrivi che impegno è');
  assert.equal(validaImpegno({ ...ok, giorni: [] }), 'Scegli almeno un giorno della settimana');
  assert.equal(validaImpegno({ ...ok, ricorrente: false, data: '' }), 'Scegli il giorno');
  assert.equal(validaImpegno({ ...ok, aMin: h(17) }), 'L’orario di fine deve venire dopo quello di inizio');
  assert.equal(validaImpegno({ ...ok, ricorrente: false, data: '2026-12-12' }), null);
});

test('sessione: nei giorni di sessione si studia tutto il tempo libero (o fino al massimo scelto)', () => {
  const ore = { 1: 3 };
  const lezione = giorno([[h(9), h(11)]]); // 07/12/2026, lunedì: libero 11:30–22:00 = 630
  assert.equal(minutiLiberi('2026-12-07', ore, lezione), 180);
  const sessioni = [{ dal: '2026-12-01', al: '2026-12-20' }];
  assert.equal(minutiLiberi('2026-12-07', ore, lezione, { sessioni }), 630);
  assert.equal(minutiLiberi('2026-12-07', ore, lezione, { sessioni, oreSessione: 8 }), 480);
  assert.equal(minutiLiberi('2026-12-07', ore, lezione, { sessioni: [{ dal: '2026-12-08', al: '2026-12-20' }] }), 180, 'fuori dalla sessione vale il limite normale');
  assert.equal(inSessione('2026-12-20', sessioni), true);
  assert.equal(inSessione('2026-12-21', sessioni), false);
});

test('ore di studio: "tutto il giorno" toglie il limite in quel giorno della settimana', () => {
  const lezione = giorno([[h(9), h(11)]]);
  assert.equal(minutiLiberi('2026-12-07', { 1: TUTTO_IL_GIORNO }, lezione), 630);
});

test('validaSessione: date in ordine', () => {
  assert.equal(validaSessione({ dal: '2027-01-07', al: '2027-02-28' }), null);
  assert.equal(validaSessione({ dal: '', al: '2027-02-28' }), 'Indica inizio e fine della sessione');
  assert.equal(validaSessione({ dal: '2027-03-01', al: '2027-02-28' }), 'La fine viene prima dell’inizio');
});

// Modifiche rapide della giornata (schermata Oggi): pause, pasti, uscite, ora d'inizio.
test('eventi del giorno: niente margine e niente tempo per prepararsi', () => {
  const lezione = giorno([[h(9), h(11)]]);
  const pausa = occupazioniDaGiorni({ '2026-12-07': { eventi: [{ id: 'a', tipo: 'pausa', daMin: h(16), aMin: h(16, 30) }] } });
  assert.deepEqual(pausa, [{ data: '2026-12-07', daMin: h(16), aMin: h(16, 30), tipo: 'pausa', titolo: 'Pausa', margine: 0, viaggio: false }]);
  assert.deepEqual(finestreStudio([...lezione, ...pausa]), [[h(11, 30), h(16)], [h(16, 30), h(22)]]);
  // un pasto di mattina presto non conta come "primo impegno" per cui prepararsi
  const pasto = occupazioniDaGiorni({ '2026-12-07': { eventi: [{ id: 'b', tipo: 'pasto', daMin: h(8, 30), aMin: h(9) }] } });
  assert.deepEqual(finestreStudio([...giorno([[h(14), h(16)]]), ...pasto]), [[h(8), h(8, 30)], [h(9), h(13)], [h(16, 30), h(22)]]);
});

test('uscita improvvisata: da lì a fine giornata niente studio', () => {
  const esco = occupazioniDaGiorni({ '2026-12-07': { eventi: [{ id: 'c', tipo: 'uscita', daMin: h(19), aMin: h(22) }] } });
  assert.equal(esco[0].titolo, 'Uscita');
  assert.deepEqual(finestreStudio(esco), [[h(8), h(19)]]);
});

test('ora d’inizio di oggi: vale solo per quel giorno', () => {
  const ore = { 1: 14, 2: 14 };
  const perGiorno = { '2026-12-07': { inizioMin: h(15) } };
  assert.equal(minutiLiberi('2026-12-07', ore, [], { perGiorno }), h(22) - h(15));
  assert.equal(minutiLiberi('2026-12-08', ore, [], { perGiorno }), h(22) - h(8));
  assert.deepEqual(opzioniDel('2026-12-07', { inizioMin: h(6), perGiorno }).inizioMin, h(15));
});

test('validaEvento: orari in ordine', () => {
  assert.equal(validaEvento({ tipo: 'pausa', daMin: h(16), aMin: h(16, 30) }), null);
  assert.equal(validaEvento({ tipo: 'pausa', daMin: h(16), aMin: h(16) }), 'L’orario di fine deve venire dopo quello di inizio');
  assert.equal(validaEvento({ tipo: 'boh', daMin: h(16), aMin: h(17) }), 'Scegli pausa, pasto o uscita');
});
