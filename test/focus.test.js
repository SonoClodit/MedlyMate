import { test } from 'node:test';
import assert from 'node:assert/strict';
import { avvia, pausa, riprendi, cambiaAttivita, scartaProssima, obiettivoIniziale, studioMateriaMs, frazioneLibero, termina, tempi, segno, ripristina, rispondiAssenza, riepilogo, SOGLIA_ASSENZA_MS, pausaDovuta, confermaAvviso, pausaInCorsoMs, congelaSospesa } from '../src/core/focus.js';

const MIN = 60_000;
const T0 = Date.parse('2026-11-24T10:00:00Z');
const att = { esameId: 'IMMUNOLOGIA', argomento: 'Risposta adattativa', bloccoId: 'IMMUNOLOGIA|2026-11-24|studio' };
const nuova = (extra = {}) => avvia({ id: 's1', ora: T0, attivita: att, modo: 'programmato', obiettivoMin: 90, ...extra });

test('avvia: sessione attiva con un segmento di studio aperto', () => {
  const s = nuova();
  assert.equal(s.stato, 'attiva');
  assert.equal(s.inizio, T0);
  assert.equal(s.obiettivoMin, 90);
  assert.deepEqual(s.segmenti, [{ tipo: 'studio', da: T0, a: null, ...att }]);
});

test('avvia: senza modo è Free Flow, senza obiettivo', () => {
  const s = avvia({ id: 's2', ora: T0, attivita: att });
  assert.equal(s.modo, 'libero');
  assert.equal(s.obiettivoMin, null);
});

test('tempi: lo studio si calcola dai timestamp, non da un contatore', () => {
  const s = nuova();
  assert.deepEqual(tempi(s, T0 + 25 * MIN), { studioMs: 25 * MIN, pausaMs: 0, interruzioniMs: 0 });
});

test('pausa: il tempo di studio si ferma, la pausa si conta a parte', () => {
  let s = nuova();
  s = pausa(s, T0 + 30 * MIN);
  assert.equal(s.stato, 'pausa');
  assert.deepEqual(tempi(s, T0 + 40 * MIN), { studioMs: 30 * MIN, pausaMs: 10 * MIN, interruzioniMs: 0 });
});

test('riprendi: riparte con la stessa attività', () => {
  let s = pausa(nuova(), T0 + 30 * MIN);
  s = riprendi(s, T0 + 40 * MIN);
  assert.equal(s.stato, 'attiva');
  assert.deepEqual(s.segmenti.at(-1), { tipo: 'studio', da: T0 + 40 * MIN, a: null, ...att });
  assert.deepEqual(tempi(s, T0 + 60 * MIN), { studioMs: 50 * MIN, pausaMs: 10 * MIN, interruzioniMs: 0 });
});

test('pausa e riprendi fuori stato non cambiano nulla', () => {
  const s = nuova();
  assert.equal(riprendi(s, T0 + MIN), s);
  const p = pausa(s, T0 + MIN);
  assert.equal(pausa(p, T0 + 2 * MIN), p);
});

test('l\'obiettivo raggiunto non ferma la sessione', () => {
  const s = nuova({ obiettivoMin: 1 });
  assert.equal(tempi(s, T0 + 120 * MIN).studioMs, 120 * MIN);
  assert.equal(s.stato, 'attiva');
});

test('cambiaAttivita: chiude il segmento e ne apre uno nuovo, la cronologia resta', () => {
  const altra = { esameId: 'MICROBIOLOGIA', argomento: 'Gram-negativi', bloccoId: null };
  let s = cambiaAttivita(nuova(), T0 + 20 * MIN, altra);
  assert.equal(s.segmenti.length, 2);
  assert.equal(s.segmenti[0].a, T0 + 20 * MIN);
  assert.deepEqual(s.segmenti[1], { tipo: 'studio', da: T0 + 20 * MIN, a: null, ...altra });
  assert.equal(s.cambi, 1);
  s = termina(s, T0 + 50 * MIN);
  assert.deepEqual(riepilogo(s).perAttivita, [
    { esameId: 'IMMUNOLOGIA', argomento: 'Risposta adattativa', bloccoId: att.bloccoId, minuti: 20 },
    { esameId: 'MICROBIOLOGIA', argomento: 'Gram-negativi', bloccoId: null, minuti: 30 },
  ]);
});

test('cambiaAttivita in pausa: resta in pausa, la materia nuova è in attesa e non conta come studio', () => {
  const altra = { esameId: 'MICROBIOLOGIA', argomento: '', bloccoId: null };
  let s = pausa(nuova(), T0 + 10 * MIN);
  s = cambiaAttivita(s, T0 + 15 * MIN, altra);
  assert.equal(s.stato, 'pausa');
  assert.equal(s.cambi, 0);
  assert.deepEqual(s.prossima, altra);
  assert.deepEqual(tempi(s, T0 + 25 * MIN), { studioMs: 10 * MIN, pausaMs: 15 * MIN, interruzioniMs: 0 });
});

test('riprendi dopo un cambio in pausa: riparte con la materia nuova e la conta come cambio', () => {
  const altra = { esameId: 'MICROBIOLOGIA', argomento: '', bloccoId: null };
  let s = pausa(nuova(), T0 + 10 * MIN);
  s = cambiaAttivita(s, T0 + 15 * MIN, altra);
  s = riprendi(s, T0 + 20 * MIN);
  assert.equal(s.stato, 'attiva');
  assert.equal(s.prossima, undefined);
  assert.equal(s.cambi, 1);
  assert.deepEqual(s.segmenti.at(-1), { tipo: 'studio', da: T0 + 20 * MIN, a: null, ...altra });
  assert.deepEqual(tempi(s, T0 + 25 * MIN), { studioMs: 15 * MIN, pausaMs: 10 * MIN, interruzioniMs: 0 });
});

test('scartaProssima: annulla il cambio in attesa, la pausa resta come prima', () => {
  const altra = { esameId: 'MICROBIOLOGIA', argomento: '', bloccoId: null };
  let s = cambiaAttivita(pausa(nuova(), T0 + 10 * MIN), T0 + 15 * MIN, altra);
  s = scartaProssima(s);
  assert.equal(s.prossima, undefined);
  assert.equal(s.stato, 'pausa');
  s = riprendi(s, T0 + 20 * MIN);
  assert.deepEqual(s.segmenti.at(-1), { tipo: 'studio', da: T0 + 20 * MIN, a: null, ...att });
});

test('termina: chiude tutto, il tempo non cresce più', () => {
  let s = termina(nuova(), T0 + 45 * MIN);
  assert.equal(s.stato, 'finita');
  assert.equal(s.fine, T0 + 45 * MIN);
  assert.ok(s.segmenti.every((x) => x.a !== null));
  assert.equal(tempi(s, T0 + 300 * MIN).studioMs, 45 * MIN);
  assert.equal(termina(s, T0 + 400 * MIN), s);
});

test('termina in pausa: lo studio resta quello fatto, la pausa si chiude', () => {
  let s = pausa(nuova(), T0 + 30 * MIN);
  s = termina(s, T0 + 50 * MIN);
  assert.deepEqual(tempi(s, T0 + 90 * MIN), { studioMs: 30 * MIN, pausaMs: 20 * MIN, interruzioniMs: 0 });
});

test('ripristina: dopo un\'assenza breve la sessione continua senza domande', () => {
  let s = segno(nuova(), T0 + 10 * MIN);
  const r = ripristina(s, T0 + 10 * MIN + SOGLIA_ASSENZA_MS - 1);
  assert.equal(r.chiedere, false);
  assert.equal(r.sessione, s);
});

test('ripristina: 4 minuti di assenza non fanno domande; 5, 10 e 20 sì', () => {
  const s = segno(nuova(), T0 + 10 * MIN);
  assert.equal(ripristina(s, T0 + 14 * MIN).chiedere, false);
  for (const min of [5, 10, 20]) {
    const r = ripristina(s, T0 + (10 + min) * MIN);
    assert.equal(r.chiedere, true, `${min} minuti`);
    assert.equal(r.assenzaMs, min * MIN);
  }
});

test('ripristina: dopo un\'assenza lunga chiede, senza contare ancora nulla in più', () => {
  let s = segno(nuova(), T0 + 10 * MIN);
  const r = ripristina(s, T0 + 70 * MIN);
  assert.equal(r.chiedere, true);
  assert.equal(r.dalle, T0 + 10 * MIN);
  assert.equal(r.assenzaMs, 60 * MIN);
});

test('ripristina: una sessione in pausa o finita non chiede mai', () => {
  const p = segno(pausa(nuova(), T0 + 5 * MIN), T0 + 5 * MIN);
  assert.equal(ripristina(p, T0 + 500 * MIN).chiedere, false);
  const f = termina(nuova(), T0 + 5 * MIN);
  assert.equal(ripristina(f, T0 + 500 * MIN).chiedere, false);
});

test('rispondiAssenza "no": il tempo fuori è pausa da quando è uscito (non studio, non da quando riapre)', () => {
  let s = segno(nuova(), T0 + 10 * MIN);
  s = rispondiAssenza(s, T0 + 70 * MIN, false);
  assert.equal(s.stato, 'pausa');
  assert.deepEqual(tempi(s, T0 + 70 * MIN), { studioMs: 10 * MIN, pausaMs: 60 * MIN, interruzioniMs: 0 });
  assert.equal(s.segmenti.at(-1).tipo, 'pausa');
  assert.equal(s.segmenti.at(-1).da, T0 + 10 * MIN);
  assert.equal(pausaInCorsoMs(s, T0 + 70 * MIN), 60 * MIN, 'in pausa da 60 minuti, cioè da quando è uscito');
});

test('congelaSospesa: mentre la domanda è aperta lo studio si ferma all\'ultimo segno', () => {
  const s = segno(nuova(), T0 + 10 * MIN);
  const fermo = congelaSospesa(s);
  assert.equal(tempi(fermo, T0 + 70 * MIN).studioMs, 10 * MIN);
  assert.equal(tempi(s, T0 + 70 * MIN).studioMs, 70 * MIN, 'la sessione salvata non cambia');
});

test('rispondiAssenza "sì": il tempo resta studio e la sessione continua', () => {
  let s = segno(nuova(), T0 + 10 * MIN);
  s = rispondiAssenza(s, T0 + 70 * MIN, true);
  assert.equal(s.stato, 'attiva');
  assert.equal(s.ultimoSegno, T0 + 70 * MIN);
  assert.equal(tempi(s, T0 + 80 * MIN).studioMs, 80 * MIN);
});

test('riepilogo: minuti arrotondati per difetto, pause e interruzioni a parte', () => {
  let s = pausa(nuova(), T0 + 30 * MIN + 59_000);
  s = termina(s, T0 + 45 * MIN);
  const r = riepilogo(s);
  assert.equal(r.studioMin, 30);
  assert.equal(r.pausaMin, 14);
  assert.equal(r.interruzioniMin, 0);
  assert.equal(r.perAttivita[0].minuti, 30);
});

test('un orologio che torna indietro non dà tempi negativi', () => {
  const s = nuova();
  assert.deepEqual(tempi(s, T0 - 5 * MIN), { studioMs: 0, pausaMs: 0, interruzioniMs: 0 });
});

import { fattiDaSessione } from '../src/core/focus.js';
import { fattiPrimaDi } from '../src/core/stato.js';

test('fattiDaSessione: blocco confermato completato = minuti reali legati al blocco, che si chiude per oggi', () => {
  const s = termina(nuova(), T0 + 50 * MIN);
  const f = fattiDaSessione({ sessione: s, oggi: '2026-11-24', completati: [att.bloccoId] });
  assert.deepEqual(f, {
    'IMMUNOLOGIA|focus|s1|0': { esameId: 'IMMUNOLOGIA', minuti: 50, data: '2026-11-24', bloccoId: att.bloccoId },
    [att.bloccoId]: { esameId: 'IMMUNOLOGIA', minuti: 0, data: '2026-11-24', chiuso: true },
  });
});

test('fattiDaSessione: blocco non confermato = i minuti contano, il blocco resta aperto', () => {
  const s = termina(nuova(), T0 + 50 * MIN);
  const f = fattiDaSessione({ sessione: s, oggi: '2026-11-24' });
  assert.deepEqual(f, { 'IMMUNOLOGIA|focus|s1|0': { esameId: 'IMMUNOLOGIA', minuti: 50, data: '2026-11-24', bloccoId: att.bloccoId } });
  assert.equal(f[att.bloccoId], undefined);
});

test('fattiDaSessione: blocco già spuntato a mano = nessuna sovrascrittura, i minuti in più a parte', () => {
  const s = termina(nuova(), T0 + 30 * MIN);
  const esistenti = { [att.bloccoId]: { esameId: 'IMMUNOLOGIA', minuti: 90, data: '2026-11-24' } };
  const f = fattiDaSessione({ sessione: s, oggi: '2026-11-24', completati: [att.bloccoId], esistenti });
  assert.deepEqual(Object.keys(f), ['IMMUNOLOGIA|focus|s1|0']);
});

test('fattiDaSessione: più attività, segmenti sotto il minuto e sessioni libere senza esame esclusi', () => {
  const altra = { esameId: 'MICROBIOLOGIA', argomento: '', bloccoId: null };
  let s = cambiaAttivita(nuova(), T0 + 20 * MIN, altra);
  s = cambiaAttivita(s, T0 + 50 * MIN, { esameId: null, argomento: 'Libera', bloccoId: null });
  s = termina(s, T0 + 50 * MIN + 30_000);
  const f = fattiDaSessione({ sessione: s, oggi: '2026-11-24' });
  assert.deepEqual(f, {
    'IMMUNOLOGIA|focus|s1|0': { esameId: 'IMMUNOLOGIA', minuti: 20, data: '2026-11-24', bloccoId: att.bloccoId },
    'MICROBIOLOGIA|focus|s1|1': { esameId: 'MICROBIOLOGIA', minuti: 30, data: '2026-11-24' },
  });
});

test('fattiDaSessione: il piano di domani conta esattamente lo studio reale', () => {
  const s = termina(nuova(), T0 + 50 * MIN);
  const f = fattiDaSessione({ sessione: s, oggi: '2026-11-24', completati: [att.bloccoId] });
  assert.deepEqual(fattiPrimaDi(f, '2026-11-25'), { IMMUNOLOGIA: 50 });
  assert.deepEqual(fattiPrimaDi(f, '2026-11-24'), {});
});

test('fattiDaSessione: una sessione non finita non registra nulla', () => {
  assert.deepEqual(fattiDaSessione({ sessione: nuova(), oggi: '2026-11-24' }), {});
});

import { statoCiclo } from '../src/core/focus.js';

const ciclica = () => avvia({ id: 'c1', ora: T0, attivita: att, modo: 'cicli', ciclo: { studioMin: 50, pausaMin: 10 } });

test('cicli: avvia salva il ciclo e nessun obiettivo', () => {
  const s = ciclica();
  assert.equal(s.modo, 'cicli');
  assert.deepEqual(s.ciclo, { studioMin: 50, pausaMin: 10 });
  assert.equal(s.obiettivoMin, null);
  assert.equal(avvia({ id: 'x', ora: T0, attivita: att, modo: 'libero', ciclo: { studioMin: 50, pausaMin: 10 } }).ciclo, null);
});

test('cicli: durante lo studio conta il tratto in corso', () => {
  assert.deepEqual(statoCiclo(ciclica(), T0 + 30 * MIN), { fase: 'studio', numero: 1, trascorsoMs: 30 * MIN, durataMs: 50 * MIN, raggiunto: false });
});

test('cicli: raggiunto il tempo di studio la sessione NON va in pausa da sola', () => {
  const s = ciclica();
  const c = statoCiclo(s, T0 + 55 * MIN);
  assert.equal(c.raggiunto, true);
  assert.equal(c.fase, 'studio');
  assert.equal(s.stato, 'attiva');
  assert.equal(tempi(s, T0 + 55 * MIN).studioMs, 55 * MIN);
});

test('cicli: in pausa conta la pausa; finita la pausa prevista non riprende da sola', () => {
  const s = pausa(ciclica(), T0 + 52 * MIN);
  assert.deepEqual(statoCiclo(s, T0 + 56 * MIN), { fase: 'pausa', numero: 1, trascorsoMs: 4 * MIN, durataMs: 10 * MIN, raggiunto: false });
  const tardi = statoCiclo(s, T0 + 70 * MIN);
  assert.equal(tardi.raggiunto, true);
  assert.equal(s.stato, 'pausa');
});

test('cicli: dopo la ripresa parte il ciclo 2', () => {
  let s = pausa(ciclica(), T0 + 50 * MIN);
  s = riprendi(s, T0 + 60 * MIN);
  assert.deepEqual(statoCiclo(s, T0 + 75 * MIN), { fase: 'studio', numero: 2, trascorsoMs: 15 * MIN, durataMs: 50 * MIN, raggiunto: false });
});

test('cicli: cambiare attività non azzera il tratto di studio', () => {
  const s = cambiaAttivita(ciclica(), T0 + 20 * MIN, { esameId: 'MICROBIOLOGIA', argomento: '', bloccoId: null });
  assert.equal(statoCiclo(s, T0 + 45 * MIN).trascorsoMs, 45 * MIN);
});

test('cicli: un\'interruzione dopo un\'assenza conta come pausa del ciclo', () => {
  let s = segno(ciclica(), T0 + 30 * MIN);
  s = rispondiAssenza(s, T0 + 90 * MIN, false);
  s = riprendi(s, T0 + 95 * MIN);
  assert.equal(statoCiclo(s, T0 + 100 * MIN).numero, 2);
  assert.equal(statoCiclo(s, T0 + 100 * MIN).trascorsoMs, 5 * MIN);
});

test('statoCiclo: null fuori dalla modalità cicli o a sessione finita', () => {
  assert.equal(statoCiclo(nuova(), T0 + MIN), null);
  assert.equal(statoCiclo(termina(ciclica(), T0 + MIN), T0 + 2 * MIN), null);
});

test('cicli: a fine tratto di studio la pausa è dovuta, ma la sessione non cambia stato da sola', () => {
  const c = avvia({ id: 'c1', ora: T0, attivita: att, modo: 'cicli', ciclo: { studioMin: 25, pausaMin: 5 } });
  assert.equal(pausaDovuta(c, T0 + 24 * MIN), null);
  assert.deepEqual(pausaDovuta(c, T0 + 25 * MIN), { numero: 1 });
  assert.equal(c.stato, 'attiva');
});

test('cicli: confermare l\'avviso chiude la richiesta per quel tratto, senza toccare il tempo', () => {
  const c = avvia({ id: 'c1', ora: T0, attivita: att, modo: 'cicli', ciclo: { studioMin: 25, pausaMin: 5 } });
  const ok = confermaAvviso(c, T0 + 26 * MIN);
  assert.equal(pausaDovuta(ok, T0 + 27 * MIN), null);
  assert.equal(tempi(ok, T0 + 26 * MIN).studioMs, 26 * MIN);
});

test('cicli: dopo pausa e ripresa il tratto successivo chiede di nuovo', () => {
  let c = avvia({ id: 'c1', ora: T0, attivita: att, modo: 'cicli', ciclo: { studioMin: 25, pausaMin: 5 } });
  c = confermaAvviso(c, T0 + 25 * MIN);
  c = riprendi(pausa(c, T0 + 26 * MIN), T0 + 31 * MIN);
  assert.equal(pausaDovuta(c, T0 + 30 * MIN), null);
  assert.deepEqual(pausaDovuta(c, T0 + 56 * MIN), { numero: 2 });
});

test('obiettivoIniziale: 50 minuti, o meno se ne resta meno nella quota di oggi', () => {
  assert.equal(obiettivoIniziale(325), 50);
  assert.equal(obiettivoIniziale(50), 50);
  assert.equal(obiettivoIniziale(35), 35);
  assert.equal(obiettivoIniziale(0), 50);
  assert.equal(obiettivoIniziale(null), 50);
});

test('studioMateriaMs: somma solo il tempo della materia indicata, anche nei tratti ancora aperti', () => {
  const altra = { esameId: 'MICROBIOLOGIA', argomento: '', bloccoId: null };
  let s = nuova();
  s = cambiaAttivita(s, T0 + 20 * MIN, altra);
  assert.equal(studioMateriaMs(s, T0 + 30 * MIN, 'IMMUNOLOGIA'), 20 * MIN);
  assert.equal(studioMateriaMs(s, T0 + 30 * MIN, 'MICROBIOLOGIA'), 10 * MIN);
  assert.equal(studioMateriaMs(s, T0 + 30 * MIN, 'ALTRO'), 0);
});

test('frazioneLibero: va fino alla quota di oggi della materia (fatto + da fare)', () => {
  assert.deepEqual(frazioneLibero({ fattoMin: 0, quotaMin: 120, studioMs: 0 }), { quota: 0, obiettivoMs: 120 * MIN, mancaMs: 120 * MIN, raggiunto: false });
  assert.deepEqual(frazioneLibero({ fattoMin: 60, quotaMin: 120, studioMs: 30 * MIN }), { quota: 0.75, obiettivoMs: 120 * MIN, mancaMs: 30 * MIN, raggiunto: false });
});

test('frazioneLibero: cambiando materia si riadatta a quanto resta di quella nuova', () => {
  // materia già fatta per 100 di 120 minuti: il cerchio parte a circa 83%, non da zero
  assert.equal(frazioneLibero({ fattoMin: 100, quotaMin: 120, studioMs: 0 }).quota, 100 / 120);
  assert.equal(frazioneLibero({ fattoMin: 100, quotaMin: 120, studioMs: 0 }).mancaMs, 20 * MIN);
});

test('frazioneLibero: oltre la quota si ferma a 1 e segna raggiunto; senza quota non c\'è lettura', () => {
  const r = frazioneLibero({ fattoMin: 130, quotaMin: 120, studioMs: 5 * MIN });
  assert.equal(r.quota, 1);
  assert.equal(r.raggiunto, true);
  assert.equal(r.mancaMs, 0);
  assert.equal(frazioneLibero({ fattoMin: 0, quotaMin: 0, studioMs: 0 }), null);
  assert.equal(frazioneLibero({ fattoMin: 0, quotaMin: null, studioMs: 0 }), null);
});
