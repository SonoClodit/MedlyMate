import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stimaPrior, stimaEsame, PARAMETRI, VERSIONE_MPE, ORE_BASE_PER_CFU } from '../src/core/mpe/modello.js';
import { fattorePersonale } from '../src/core/mpe/profilo.js';
import { stimaMpe, oreRimanenti } from '../src/core/mpe/index.js';
import MPE from '../src/data/mpe.json' with { type: 'json' };

// osservazione superata con le ore date (stima a occhio, voto 25 se non indicato)
const oss = (ore, x = {}) => ({ esito: 'superato', ore, qualita: 'occhio', voto: 25, lode: false, idoneita: false, regime: 'unico', ...x });
const serie = (ore, x) => ore.map((h) => oss(h, x));
const PRIOR = { mu: Math.log(15), tau2: 0.1, sigma: 0.6, nEsami: 8 };

test('versione del modello e parametri dichiarati', () => {
  assert.match(VERSIONE_MPE, /^mpe-\d+\.\d+/);
  assert.equal(PARAMETRI.quantileConsigliato, 0.75);
  assert.deepEqual(PARAMETRI.intervallo, [0.25, 0.9]);
});

test('esame con molti dati: consigliate sopra il tipico, intervallo ordinato, affidabilità discreta', () => {
  const s = stimaEsame({ oss: serie([60, 80, 90, 100, 110, 120, 130, 150, 180, 200]), cfu: 6, prior: PRIOR });
  assert.equal(s.n, 10);
  assert.ok(s.basso < s.centro && s.centro < s.consigliate && s.consigliate < s.alto, JSON.stringify(s));
  assert.equal(s.affidabilita, 'discreta', 'tutte stime a occhio: non può essere buona');
  assert.equal(s.fonte, 'questionario');
  // il tipico è vicino alla mediana delle risposte (115 h / 6 CFU), spostato poco verso il gruppo
  assert.ok(Math.abs(s.centro * 6 - 115) < 20, String(s.centro * 6));
});

test('con molte ore contate l’affidabilità diventa buona', () => {
  const s = stimaEsame({ oss: serie([60, 80, 90, 100, 110, 120, 130, 150, 180, 200], { qualita: 'contate' }), cfu: 6, prior: PRIOR });
  assert.equal(s.affidabilita, 'buona');
});

test('esame senza dati: stima dalla base, intervallo più largo, affidabilità bassa e minimo del regolamento', () => {
  const conDati = stimaEsame({ oss: serie([80, 90, 100, 110, 120, 130, 140, 150]), cfu: 6, prior: PRIOR });
  const senza = stimaEsame({ oss: [], cfu: 6, prior: PRIOR, studioUfficiale: 13 });
  assert.equal(senza.n, 0);
  assert.equal(senza.affidabilita, 'bassa');
  assert.equal(senza.fonte, 'piano');
  assert.ok(senza.alto / senza.basso > conDati.alto / conDati.basso, 'più incertezza');
  const altoMinimo = stimaEsame({ oss: [], cfu: 6, prior: { ...PRIOR, mu: Math.log(4) }, studioUfficiale: 13 });
  assert.ok(altoMinimo.consigliate >= 13, 'senza dati diretti mai sotto lo studio individuale del regolamento');
});

test('obiettivo eccellente mai sotto lo studio individuale del regolamento, anche con dati (le ore tipiche restano quelle dei dati)', () => {
  const s = stimaEsame({ oss: serie([4, 6, 8, 10, 12, 14, 16, 18]), cfu: 3, prior: PRIOR, studioUfficiale: 13 });
  assert.ok(s.consigliate >= 13);
  assert.ok(s.centro < 13 / 2, 'il tipico non viene gonfiato');
  assert.equal(s.minimoRegolamento, true);
});

test('pochi dati: la stima si avvicina al gruppo (regolarizzazione), affidabilità limitata', () => {
  const s = stimaEsame({ oss: serie([300, 320, 340]), cfu: 6, prior: PRIOR });
  assert.equal(s.affidabilita, 'limitata');
  const crudo = 320 / 6;
  assert.ok(s.centro < crudo && s.centro > 15, `${s.centro} tra il gruppo e i dati`);
});

test('valore anomalo: conservato e segnalato, ma non trascina la stima', () => {
  const base = serie([60, 70, 80, 90, 100, 110, 120, 130, 140]);
  const a = stimaEsame({ oss: base, cfu: 6, prior: PRIOR });
  const b = stimaEsame({ oss: [...base, oss(2000)], cfu: 6, prior: PRIOR });
  assert.equal(b.estremi, 1);
  assert.ok(b.consigliate / a.consigliate < 1.2, `${a.consigliate} → ${b.consigliate}`);
});

test('dati mancanti e non superati: fuori dalla stima, contati a parte', () => {
  const s = stimaEsame({ oss: [...serie([80, 90, 100, 110, 120, 130, 140, 150]), oss(null), oss(500, { esito: 'non-superato' })], cfu: 6, prior: PRIOR });
  assert.equal(s.n, 8);
  assert.equal(s.nonSuperati, 1);
});

test('massima preparazione: con almeno 5 risultati da 30 la soglia non scende sotto le loro ore', () => {
  const top = serie([300, 320, 340, 360, 380], { voto: 30 });
  const s = stimaEsame({ oss: [...serie([60, 70, 80, 90, 100]), ...top], cfu: 6, prior: PRIOR });
  assert.equal(s.nTop, 5);
  assert.ok(s.consigliate * 6 >= 340, String(s.consigliate * 6));
  assert.equal(s.fasce['30'].n, 5);
});

test('fasce di voto: le idoneità restano separate e non diventano 30', () => {
  const s = stimaEsame({ oss: [...serie([2, 3, 4], { voto: null, idoneita: true }), ...serie([5, 6, 7, 8, 9])], cfu: 3, prior: PRIOR });
  assert.equal(s.fasce.idoneita.n, 3);
  assert.equal(s.fasce['30']?.n ?? 0, 0);
});

test('pesi per affidabilità delle ore: opzionali, cambiano poco (analisi di sensibilità)', () => {
  const o = [...serie([60, 70, 80, 90, 100, 110]), ...serie([200, 220], { qualita: 'contate' })];
  const uguali = stimaEsame({ oss: o, cfu: 6, prior: PRIOR });
  const pesati = stimaEsame({ oss: o, cfu: 6, prior: PRIOR, par: { ...PARAMETRI, pesi: { contate: 1, precisa: 0.7, occhio: 0.4 } } });
  assert.ok(pesati.centro > uguali.centro, 'le ore contate pesano di più');
});

test('gruppo: media robusta degli esami misurati e varianza tra esami mai zero', () => {
  const p = stimaPrior([{ oss: serie([60, 70, 80, 90]), cfu: 6 }, { oss: serie([120, 130, 140, 150]), cfu: 6 }, { oss: serie([10, 12, 14]), cfu: 1 }]);
  assert.equal(p.nEsami, 3);
  assert.ok(p.tau2 >= PARAMETRI.tau2Min);
  assert.ok(p.mu > Math.log(11) && p.mu < Math.log(23));
});

test('deterministico: stessi dati, stesso risultato', () => {
  const o = serie([60, 80, 90, 100, 110, 120]);
  assert.deepEqual(stimaEsame({ oss: o, cfu: 6, prior: PRIOR }), stimaEsame({ oss: o, cfu: 6, prior: PRIOR }));
});

// --- profilo personale: graduale, regolarizzato, protetto dagli estremi ---
test('profilo: senza esami fattore 1; un esame solo sposta poco; molti esami di più ma con un tetto', () => {
  assert.equal(fattorePersonale([]).fattore, 1);
  const uno = fattorePersonale([{ oreConsigliate: 100, oreFatte: 200, esito: 'superato', voto: 24 }]);
  assert.ok(uno.fattore > 1 && uno.fattore < 1.25, String(uno.fattore));
  const tanti = fattorePersonale(Array.from({ length: 8 }, () => ({ oreConsigliate: 100, oreFatte: 400, esito: 'superato', voto: 22 })));
  assert.equal(tanti.fattore, 1.5, 'tetto');
});

test('profilo: meno ore del consigliato abbassa solo con un voto alto, e mai sotto 0,85', () => {
  const basso = fattorePersonale(Array.from({ length: 6 }, () => ({ oreConsigliate: 100, oreFatte: 60, esito: 'superato', voto: 23 })));
  assert.equal(basso.fattore, 1, 'meno ore e voto basso non vuol dire studente veloce');
  const bravo = fattorePersonale(Array.from({ length: 10 }, () => ({ oreConsigliate: 100, oreFatte: 55, esito: 'superato', voto: 30, lode: true })));
  assert.equal(bravo.fattore, 0.85);
});

test('profilo: esami con poche ore registrate nell’app non contano (non sappiamo quanto ha studiato)', () => {
  const p = fattorePersonale([{ oreConsigliate: 100, oreFatte: 10, esito: 'superato', voto: 30 }]);
  assert.equal(p.n, 0);
  assert.equal(p.fattore, 1);
});

test('profilo: un esame non superato non abbassa mai il fattore', () => {
  const p = fattorePersonale([{ oreConsigliate: 100, oreFatte: 60, esito: 'non-superato', voto: null }]);
  assert.ok(p.fattore >= 1);
});

// --- dati veri: Medicina e Odontoiatria, semestre filtro, esami integrati ---
const piano = (corso, anno, nome, cfu, cfuPratici = 0) => stimaMpe({ corso, anno, nome, cfu, cfuPratici });

test('Medicina 1° anno, Biologia: dal questionario, solo risposte del semestre filtro', () => {
  const s = piano('medicina', 1, 'BIOLOGIA', 6);
  assert.equal(s.fonte, 'questionario');
  assert.equal(s.regime, 'semestre-filtro');
  assert.equal(s.n, 14, 'la risposta del 2024/25 resta fuori');
  assert.ok(s.ore.consigliate > s.ore.tipiche);
  assert.equal(s.versione, VERSIONE_MPE);
  assert.equal(s.modalita, 'quiz-nazionale');
});

test('Odontoiatria: Biologia del semestre filtro usa la stessa prova nazionale, ma dichiarandolo e con meno affidabilità', () => {
  const m = piano('medicina', 1, 'BIOLOGIA', 6);
  const o = piano('odontoiatria', 1, 'BIOLOGIA', 6);
  assert.equal(o.fonte, 'questionario-medicina');
  assert.match(o.motivazione, /Medicina/);
  const livelli = ['bassa', 'limitata', 'discreta', 'buona'];
  assert.ok(livelli.indexOf(o.affidabilita) < livelli.indexOf(m.affidabilita));
  assert.equal(Math.round(o.ore.consigliate), Math.round(m.ore.consigliate));
});

test('Odontoiatria, esame senza dati: dal piano di studi, mai presentato come dato di Odontoiatria', () => {
  const s = piano('odontoiatria', 2, 'ANATOMIA UMANA', 10);
  assert.equal(s.fonte, 'piano');
  assert.equal(s.affidabilita, 'bassa');
  assert.match(s.motivazione, /nessuna risposta/i);
});

test('esame con molti non superati: lo dice nella motivazione', () => {
  const s = piano('medicina', 1, 'INGLESE MEDICO E COMMUNICATION SKILLS', 2);
  assert.ok(s.nonSuperati >= 1);
  assert.match(s.motivazione, /non l’hanno ancora superato/);
  assert.ok(s.ore.consigliate >= 26, 'scheda: 2 CFU con 24 h di lezione, 13 h/CFU di studio individuale');
});

test('esame integrato con moduli di tirocinio: ore teoriche per CFU, tirocinio a 3 h/CFU, niente doppioni', () => {
  const intero = piano('medicina', 2, 'C.I. FISIOLOGIA', 12, 0);
  const metà = piano('medicina', 2, 'C.I. FISIOLOGIA', 6, 0);
  assert.ok(Math.abs(intero.ore.consigliate - 2 * metà.ore.consigliate) < 1);
  const conTirocinio = piano('medicina', 2, 'C.I. FISIOLOGIA', 12, 2);
  assert.ok(Math.abs(conTirocinio.ore.consigliate - (intero.orePerCfu * 10 + 3 * 2)) < 0.01);
});

test('fattore personale applicato a tutte le ore dell’esame', () => {
  const a = stimaMpe({ corso: 'medicina', anno: 1, nome: 'BIOCHIMICA', cfu: 7 });
  const b = stimaMpe({ corso: 'medicina', anno: 1, nome: 'BIOCHIMICA', cfu: 7 }, { fattore: 1.2 });
  assert.ok(Math.abs(b.ore.consigliate - a.ore.consigliate * 1.2) < 0.01);
  assert.equal(b.fattore, 1.2);
});

test('ore rimanenti: mai sotto zero, e sottraggono tutte le ore già fatte', () => {
  assert.equal(oreRimanenti(100, 30), 70);
  assert.equal(oreRimanenti(100, 130), 0);
});

test('tutti gli esami del piano hanno una stima finita e positiva', async () => {
  const piani = (await import('../src/data/piani.json', { with: { type: 'json' } })).default;
  for (const e of piani) {
    const s = stimaMpe({ corso: e.corso, anno: e.anno, nome: e.nome, cfu: e.cfu });
    assert.ok(Number.isFinite(s.ore.consigliate) && s.ore.consigliate > 0, `${e.corso} ${e.anno} ${e.nome}`);
    assert.ok(s.ore.basso <= s.ore.tipiche && s.ore.tipiche <= s.ore.consigliate && s.ore.consigliate <= s.ore.alto, e.nome);
  }
  assert.ok(Object.keys(MPE.osservazioni).length >= 9);
});

// --- base dal piano di studi e dalle pagine (29/12/2026): il questionario corregge solo gli esami a cui si riferisce ---
test('esame senza risposte: base per CFU, 25 pagine per CFU, e non cambia quando arrivano risposte su altri esami', () => {
  const e = { corso: 'medicina', anno: 2, nome: 'IMMUNOLOGIA', cfu: 5 };
  const vuoto = { ...MPE, osservazioni: Object.fromEntries(Object.entries(MPE.osservazioni).filter(([k]) => /INGLESE/.test(k))) };
  const leggere = { ...MPE, osservazioni: { ...MPE.osservazioni, 'medicina|1|BIOCHIMICA': serie([1, 1, 1, 1, 1, 1, 1, 1]) } };
  const s = stimaMpe(e);
  assert.equal(s.fonte, 'piano');
  assert.equal(s.orePerCfu, ORE_BASE_PER_CFU);
  assert.equal(s.paginePreviste, 125);
  assert.deepEqual(stimaMpe(e, { dati: vuoto }).ore, s.ore);
  assert.deepEqual(stimaMpe(e, { dati: leggere }).ore, s.ore);
  assert.match(s.motivazione, /125 pagine/);
});

test('pagine previste: solo sui CFU teorici, come le ore', () => {
  assert.equal(stimaMpe({ corso: 'medicina', anno: 2, nome: 'C.I. FISIOLOGIA', cfu: 12, cfuPratici: 2 }).paginePreviste, 250);
});

test('risposte molto disperse verso l’alto: le consigliate non scendono sotto il quarto che ha studiato di più', () => {
  // la dispersione robusta guarda solo il centro (tanti 40) e da sola consiglierebbe circa la metà
  const s = stimaEsame({ oss: serie([25, 30, 40, 40, 40, 40, 80, 120, 120, 180, 375]), cfu: 3, prior: PRIOR });
  assert.ok(s.consigliate * 3 >= 120 - 1e-9, String(s.consigliate * 3));
  assert.ok(s.alto >= s.consigliate);
});

test('con meno di 8 risposte il quarto più alto non è affidabile: vale solo il modello', () => {
  const s = stimaEsame({ oss: serie([40, 40, 40, 300]), cfu: 6, prior: PRIOR });
  assert.ok(s.consigliate * 6 < 200, String(s.consigliate * 6));
});

test('ore consigliate mai sotto lo studio individuale UniTS, in tutti gli esami del piano', async () => {
  const piani = (await import('../src/data/piani.json', { with: { type: 'json' } })).default;
  for (const e of piani) {
    const s = stimaMpe(e);
    if (s.studioUfficialePerCfu) assert.ok(s.orePerCfu >= s.studioUfficialePerCfu - 0.05, `${e.nome} ${s.orePerCfu}`);
  }
});
