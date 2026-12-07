import { test } from 'node:test';
import assert from 'node:assert/strict';
import { singolare, formatoDurata, nomeLeggibile, dataLunga, giornoSettimana, orario } from '../src/core/testi.js';
import { collocaStudio, giornata } from '../src/core/oggi.js';

const h = (hh, mm = 0) => hh * 60 + mm;
const totale = (pezzi, id) => pezzi.filter((p) => p.id === id).reduce((s, p) => s + (p.aMin - p.daMin), 0);

test('formatoDurata', () => {
  assert.equal(formatoDurata(45), '45 min');
  assert.equal(formatoDurata(60), '1 h');
  assert.equal(formatoDurata(90), '1 h 30');
  assert.equal(formatoDurata(135), '2 h 15');
  assert.equal(formatoDurata(65), '1 h 05');
  assert.equal(formatoDurata(0), '0 min');
  assert.equal(singolare(60), true);
  assert.equal(singolare(90), true);
  assert.equal(singolare(45), false);
  assert.equal(singolare(120), false);
});

test('nomi, date e orari in italiano', () => {
  assert.equal(nomeLeggibile('C.I. ANATOMIA UMANA'), 'C.I. Anatomia umana');
  assert.equal(nomeLeggibile('IMMUNOLOGIA'), 'Immunologia');
  assert.equal(nomeLeggibile('MEDICINA BASATA SULLE PROVE DI EVIDENZA 2° ANNO'), 'Medicina basata sulle prove di evidenza 2° anno');
  assert.equal(dataLunga('2026-12-14'), '14 dicembre');
  assert.equal(giornoSettimana('2026-11-24'), 'Martedì');
  assert.equal(orario(h(9, 5)), '09:05');
});

test('collocaStudio: dopo l’ultima lezione, in ordine di priorità, senza pause programmate', () => {
  const occupazioni = [{ daMin: h(9), aMin: h(11) }, { daMin: h(14), aMin: h(19) }];
  const attivita = [{ id: 'r', minuti: 45 }, { id: 's', minuti: 90 }];
  const { pezzi, nonCollocati } = collocaStudio({ occupazioni, attivita });
  // la sera parte dopo la lezione (margine di 30 minuti): i due blocchi stanno uno dopo l'altro, senza pausa in mezzo
  assert.deepEqual(pezzi.map((p) => [p.id, p.daMin, p.aMin]), [['r', h(19, 30), h(20, 15)], ['s', h(20, 15), h(21, 45)]]);
  assert.equal(collocaStudio({ occupazioni, attivita }).pause, undefined);
  assert.deepEqual(nonCollocati, []);
});

test('collocaStudio: se la sera non basta usa i buchi prima, senza perdere minuti', () => {
  const occupazioni = [{ daMin: h(9), aMin: h(12) }, { daMin: h(14), aMin: h(20) }];
  const { pezzi, nonCollocati } = collocaStudio({ occupazioni, attivita: [{ id: 's', minuti: 120 }] });
  // 120 minuti: 90 nella sera (il blocco più lungo che entra) e 30 nel buco prima, riempito dalla fine
  assert.equal(totale(pezzi, 's'), 120);
  assert.deepEqual(nonCollocati, []);
  assert.deepEqual(pezzi.map((p) => [p.daMin, p.aMin]), [[h(13), h(13, 30)], [h(20, 30), h(22)]]);
});

test('collocaStudio: mai sovrapposto a lezioni, e quello che non entra viene dichiarato', () => {
  const occupazioni = [{ daMin: h(8), aMin: h(20) }];
  const attivita = [{ id: 'a', minuti: 60 }, { id: 'b', minuti: 60 }];
  const { pezzi, nonCollocati } = collocaStudio({ occupazioni, attivita });
  // libero solo 20:30–22:00 = 90 minuti
  assert.equal(totale(pezzi, 'a'), 60);
  assert.equal(totale(pezzi, 'b'), 30);
  assert.deepEqual(nonCollocati, [{ id: 'b', minuti: 30 }]);
  for (const p of pezzi) assert.ok(p.daMin >= h(20, 30) && p.aMin <= h(22));
});

test('collocaStudio: la mattina prima del primo impegno si usa se resta il tempo per prepararsi', () => {
  const occupazioni = [{ daMin: h(10), aMin: h(13) }, { daMin: h(14, 30), aMin: h(20) }];
  const { pezzi, nonCollocati } = collocaStudio({ occupazioni, attivita: [{ id: 's', minuti: 240 }] });
  // sera 20:30–22:00 (90), poi 13:30–14:00 (30), poi 08:00–09:00 (60): un'ora per prepararsi prima delle 10
  assert.deepEqual(pezzi.map((p) => [p.daMin, p.aMin]), [[h(8), h(9)], [h(13, 30), h(14)], [h(20, 30), h(22)]]);
  assert.deepEqual(nonCollocati, [{ id: 's', minuti: 60 }]);
});

test('collocaStudio: tirocinio come le lezioni; giorno senza impegni parte dall’inizio della giornata', () => {
  // il buco prima del tirocinio finisce alle 10 (un'ora per prepararsi): 120 minuti. In tutto entrano 570 minuti su 600,
  // gli altri 30 restano dichiarati fuori (non si perdono)
  const t = collocaStudio({ occupazioni: [{ daMin: h(11), aMin: h(14), tipo: 'tirocinio' }], attivita: [{ id: 's', minuti: 600 }] });
  assert.deepEqual(t.pezzi.map((p) => [p.daMin, p.aMin]), [[h(8), h(10)], [h(14, 30), h(18, 30)], [h(18, 30), h(22)]]);
  assert.equal(totale(t.pezzi, 's') + t.nonCollocati.reduce((x, n) => x + n.minuti, 0), 600);
  const libero = collocaStudio({ occupazioni: [], attivita: [{ id: 's', minuti: 60 }] });
  assert.deepEqual(libero.pezzi.map((p) => [p.daMin, p.aMin]), [[h(8), h(9)]]);
  const presto = collocaStudio({ occupazioni: [], attivita: [{ id: 's', minuti: 60 }], opzioni: { inizioMin: h(5) } });
  assert.deepEqual(presto.pezzi.map((p) => [p.daMin, p.aMin]), [[h(5), h(6)]]);
});

test('collocaStudio: con preferenza sera i buchi prima si riempiono dalla fine', () => {
  // lezione 17–19: sera 19:30–22:00 (150) e il buco 08:00–16:00 (prima della lezione, con un'ora per prepararsi).
  // 'a' (180) sta intera nel buco, riempito dalla fine: 13:00–16:00. 'b' (60) entra intera nella sera, la prima finestra.
  const { pezzi } = collocaStudio({ occupazioni: [{ daMin: h(17), aMin: h(19) }], attivita: [{ id: 'a', minuti: 180 }, { id: 'b', minuti: 60 }] });
  assert.deepEqual(pezzi.map((p) => [p.id, p.daMin, p.aMin]), [['a', h(13), h(16)], ['b', h(19, 30), h(20, 30)]]);
  assert.equal(totale(pezzi, 'a') + totale(pezzi, 'b'), 240);
});

test('collocaStudio: preferenza mattina o sera', () => {
  const occupazioni = [{ daMin: h(13), aMin: h(15) }];
  const sera = collocaStudio({ occupazioni, attivita: [{ id: 's', minuti: 60 }] });
  assert.deepEqual(sera.pezzi.map((p) => [p.daMin, p.aMin]), [[h(15, 30), h(16, 30)]]);
  const mattina = collocaStudio({ occupazioni, attivita: [{ id: 's', minuti: 60 }], opzioni: { preferenza: 'mattina' } });
  assert.deepEqual(mattina.pezzi.map((p) => [p.daMin, p.aMin]), [[h(8), h(9)]]);
  // la preferenza cambia solo l'ordine: le quantità restano le stesse
  const tanto = (o) => collocaStudio({ occupazioni, attivita: [{ id: 's', minuti: 500 }], opzioni: o });
  const somma = (r) => r.pezzi.reduce((t, p) => t + p.aMin - p.daMin, 0) + r.nonCollocati.reduce((t, n) => t + n.minuti, 0);
  assert.equal(somma(tanto({ preferenza: 'mattina' })), 500);
  assert.equal(somma(tanto({ preferenza: 'sera' })), 500);
});

test('collocaStudio: se lo spazio totale basta, tutto viene collocato anche se un buco resta a metà', () => {
  // sera 20:30–22:00 (90) e 12:30–13:30 (60): 150 minuti per due attività da 75. Senza pezzi sotto 30 minuti
  // non si incastrano esatti: 'a' sta intera nella sera, 'b' entra nel buco di 60 per 45, e 30 minuti restano
  // dichiarati fuori (tornano come recupero, non si perdono)
  const occupazioni = [{ daMin: h(9), aMin: h(12) }, { daMin: h(14), aMin: h(20) }];
  const { pezzi, nonCollocati } = collocaStudio({ occupazioni, attivita: [{ id: 'a', minuti: 75 }, { id: 'b', minuti: 75 }] });
  assert.equal(totale(pezzi, 'a'), 75);
  assert.equal(totale(pezzi, 'b'), 45);
  assert.deepEqual(nonCollocati, [{ id: 'b', minuti: 30 }]);
  assert.ok(pezzi.every((p) => p.aMin - p.daMin >= 30));
});

test('collocaStudio: lezioni annullate liberano tempo, buchi troppo corti saltati', () => {
  const occupazioni = [{ daMin: h(10), aMin: h(12), stato: 'annullata' }, { daMin: h(8, 30), aMin: h(9, 40) }, { daMin: h(10), aMin: h(21) }];
  const { pezzi, nonCollocati } = collocaStudio({ occupazioni, attivita: [{ id: 's', minuti: 60 }] });
  // con i margini 08:00–21:30 è tutto occupato: resta solo 21:30–22:00
  assert.equal(totale(pezzi, 's'), 30);
  assert.deepEqual(nonCollocati, [{ id: 's', minuti: 30 }]);
});

test('collocaStudio: la somma collocata + non collocata è sempre uguale al richiesto', () => {
  const occupazioni = [{ daMin: h(9), aMin: h(10) }, { daMin: h(11), aMin: h(13) }, { daMin: h(15), aMin: h(18) }];
  const attivita = [45, 90, 60, 120, 75].map((m, i) => ({ id: `x${i}`, minuti: m }));
  const { pezzi, nonCollocati } = collocaStudio({ occupazioni, attivita });
  for (const a of attivita) {
    const nc = nonCollocati.find((n) => n.id === a.id)?.minuti ?? 0;
    assert.equal(totale(pezzi, a.id) + nc, a.minuti, a.id);
  }
  const ordinati = [...pezzi].sort((x, y) => x.daMin - y.daMin);
  for (let i = 1; i < ordinati.length; i++) assert.ok(ordinati[i].daMin >= ordinati[i - 1].aMin);
});

const esami = [
  { id: 'imm', nome: 'IMMUNOLOGIA', data: '2027-01-20' },
  { id: 'ana', nome: 'C.I. ANATOMIA UMANA', data: '2027-02-02' },
  { id: 'fis', nome: 'C.I. FISIOLOGIA', data: '2026-12-14' },
];
const lezioni = [
  { data: '2026-11-24', daMin: h(9), aMin: h(13), tipo: 'lezione', titolo: 'NEUROANATOMIA', docente: 'Nicolin', aula: 'Aula 1A [Edificio H3]', stato: 'normale' },
  { data: '2026-11-24', daMin: h(14), aMin: h(17), tipo: 'lezione', titolo: 'NEUROANATOMIA', docente: 'Nicolin', aula: 'Aula 1A [Edificio H3]', stato: 'normale' },
  { data: '2026-11-24', daMin: h(17), aMin: h(19), tipo: 'lezione', titolo: 'FISIOLOGIA', docente: 'Fabris', aula: 'Aula 1A [Edificio H3]', stato: 'normale' },
  { data: '2026-11-25', daMin: h(9), aMin: h(13), tipo: 'lezione', titolo: 'FISIOLOGIA', stato: 'normale' },
];
// Il piano di oggi (costruisciPiano): il recupero è un blocco di oggi con la data del giorno saltato.
const pianificati = [
  { esameId: 'ana', data: '2026-11-24', minuti: 90, tipo: 'studio', fatto: false },
  { esameId: 'imm', data: '2026-11-24', minuti: 45, tipo: 'recupero', daData: '2026-11-23', fatto: false },
  { esameId: 'imm', data: '2026-11-25', minuti: 60, tipo: 'studio', fatto: false },
];

test('giornata: lezioni del giorno, recupero prima dello studio, frase e avvisi', () => {
  const g = giornata({ oggi: '2026-11-24', occupazioni: lezioni, pianificati, esami, rischi: [{ esameId: 'fis', mancantiMin: 130 }] });
  assert.equal(g.giorno, 'Martedì');
  assert.equal(g.titolo, '24 novembre');
  assert.equal(g.lezioni.length, 3);
  assert.equal(g.lezioni[0].titolo, 'Neuroanatomia');
  assert.deepEqual(g.daFare.map((a) => [a.tipo, a.esame, a.daMin, a.aMin]), [
    ['recupero', 'Immunologia', h(19, 30), h(20, 15)],
    ['studio', 'C.I. Anatomia umana', h(20, 15), h(21, 45)],
  ]);
  assert.equal(g.pause, undefined, 'nessuna pausa programmata nella giornata');
  assert.equal(g.daFare[0].etichetta, 'Recupero da ieri');
  assert.equal(g.titoloDaFare, 'Da fare stasera');
  assert.equal(g.frase, '3 lezioni e 1 h 30 di studio. Da ieri restano 45 min da recuperare.');
  assert.deepEqual(g.avvisi, [{
    tipo: 'ritardo',
    titolo: 'C.I. Fisiologia è in ritardo',
    testo: 'Al 14 dicembre mancano 2 h 10 anche usando tutto il tempo libero. Aumenta le ore di studio in Profilo o valuta un appello successivo.',
  }]);
});

test('giornata: blocchi di oggi già fatti restano in lista come fatti', () => {
  const p = pianificati.map((b) => (b.tipo === 'studio' ? { ...b, fatto: true } : b));
  const g = giornata({ oggi: '2026-11-24', occupazioni: lezioni, pianificati: p, esami, rischi: [] });
  assert.equal(g.daFare.find((a) => a.tipo === 'studio').fatto, true);
  assert.equal(g.daFare.find((a) => a.tipo === 'recupero').fatto, false);
  assert.deepEqual(g.avvisi, []);
});

test('giornata: se arriva più studio di quanto entri, lo dichiara (rete di sicurezza)', () => {
  const p = [
    { esameId: 'imm', data: '2026-11-24', minuti: 60, tipo: 'recupero', daData: '2026-11-20', fatto: false },
    { esameId: 'ana', data: '2026-11-24', minuti: 240, tipo: 'studio', fatto: false },
  ];
  const g = giornata({ oggi: '2026-11-24', occupazioni: lezioni, pianificati: p, esami, rischi: [] });
  assert.equal(g.daFare.find((a) => a.tipo === 'recupero').etichetta, 'Recupero di venerdì');
  assert.deepEqual(g.daFare.map((a) => a.daMin), [h(19, 30), h(20, 30)]);
  const collocati = g.daFare.reduce((s, a) => s + a.minuti, 0);
  // libero: solo 19:30–22:00 (prima delle 9 non si studia) → 150 su 300 richiesti
  assert.equal(collocati, 150);
  assert.deepEqual(g.avvisi.map((a) => a.tipo), ['senza-spazio']);
  assert.equal(g.avvisi[0].titolo, '2 h 30 non entrano nella giornata');
  assert.equal(g.frase, '3 lezioni e 4 h di studio. Resta 1 h da recuperare.');
});

test('giornata: giorno libero e tirocinio', () => {
  const g = giornata({ oggi: '2026-11-26', occupazioni: [], pianificati: [], esami, rischi: [] });
  assert.equal(g.frase, 'Nessuna lezione e nessuno studio in programma.');
  assert.equal(g.titoloDaFare, 'Da fare oggi');
  const t = giornata({ oggi: '2026-11-26', occupazioni: [{ data: '2026-11-26', daMin: h(8), aMin: h(13), tipo: 'tirocinio', titolo: 'Cardiologia' }], pianificati: [{ esameId: 'ana', data: '2026-11-26', minuti: 60, tipo: 'studio', fatto: false }], esami, rischi: [] });
  assert.equal(t.frase, 'Tirocinio in Cardiologia e 1 h di studio.');
});

test('giornata: un recupero fatto resta in lista come fatto e non conta più', () => {
  const p = pianificati.map((b) => (b.tipo === 'recupero' ? { ...b, fatto: true } : b));
  const g = giornata({ oggi: '2026-11-24', occupazioni: lezioni, pianificati: p, esami, rischi: [] });
  const r = g.daFare.find((a) => a.tipo === 'recupero');
  assert.equal(r.fatto, true);
  assert.equal(r.daMin, h(19, 30));
  assert.equal(g.frase, '3 lezioni e 1 h 30 di studio.');
});

test('giornata: ignora blocchi di altri giorni, idBlocco distingue i recuperi', () => {
  const p = [
    ...pianificati,
    { esameId: 'imm', data: '2026-11-23', minuti: 45, tipo: 'studio', fatto: false },
    { esameId: 'imm', data: '2026-11-24', minuti: 30, tipo: 'recupero', daData: '2026-11-20', fatto: false },
  ];
  const g = giornata({ oggi: '2026-11-24', occupazioni: lezioni, pianificati: p, esami, rischi: [] });
  const rec = g.daFare.filter((a) => a.tipo === 'recupero');
  assert.deepEqual(rec.map((a) => a.etichetta), ['Recupero di venerdì', 'Recupero da ieri']);
  assert.equal(new Set(rec.map((a) => a.id)).size, 2);
  assert.equal(g.frase, '3 lezioni e 1 h 30 di studio. Resta 1 h 15 da recuperare.');
});

test('giornata: l’ora d’inizio di oggi sposta lo studio', () => {
  const p = [{ esameId: 'ana', data: '2026-11-26', minuti: 120, tipo: 'studio', fatto: false }];
  const g = giornata({ oggi: '2026-11-26', occupazioni: [], pianificati: p, esami, opzioni: { perGiorno: { '2026-11-26': { inizioMin: h(15) } } } });
  // un solo blocco continuo dall'ora d'inizio, non più due sessioni con una pausa in mezzo
  assert.deepEqual(g.daFare.map((a) => [a.daMin, a.aMin]), [[h(15), h(17)]]);
});

test('giornata: il blocco scelto da te va dopo i recuperi e prima dello studio previsto', () => {
  const p = [
    { esameId: 'ana', data: '2026-11-24', minuti: 30, tipo: 'studio', fatto: false },
    { esameId: 'imm', data: '2026-11-24', minuti: 60, tipo: 'scelto', fatto: false },
    { esameId: 'fis', data: '2026-11-24', minuti: 30, tipo: 'recupero', daData: '2026-11-23', fatto: false },
  ];
  const g = giornata({ oggi: '2026-11-24', occupazioni: lezioni, pianificati: p, esami });
  assert.deepEqual(g.daFare.map((a) => [a.tipo, a.etichetta]), [['recupero', 'Recupero da ieri'], ['scelto', 'Scelto da te'], ['studio', 'Studio']]);
});

// Sessioni e pause consigliate: niente blocchi lunghi, lo studio si distribuisce nella giornata.
const sp = (r) => r.pezzi.map((p) => [p.id, p.daMin, p.aMin]);
const pa = (r) => (r.pause ?? []).map((p) => [p.daMin, p.aMin]); // nessuna pausa programmata: resta vuoto

test('collocaStudio: uno studio di 4 ore sta in un blocco solo, senza pause', () => {
  const r = collocaStudio({ occupazioni: [], attivita: [{ id: 's', minuti: 240 }] });
  assert.deepEqual(sp(r), [['s', h(8), h(12)]]);
  assert.deepEqual(pa(r), []);
  assert.deepEqual(r.nonCollocati, []);
});

test('collocaStudio: due materie di seguito, nessuna pausa tra di loro', () => {
  const r = collocaStudio({ occupazioni: [], attivita: [{ id: 'a', minuti: 60 }, { id: 'b', minuti: 60 }] });
  assert.deepEqual(sp(r), [['a', h(8), h(9)], ['b', h(9), h(10)]]);
  assert.deepEqual(pa(r), []);
});

test('collocaStudio: lo studio entra nella finestra senza pause, e il minimo spazio non si perde', () => {
  // lezione 12:00–22:00 con un'ora per prepararsi: resta 08:00–11:00 (180 min) per 180 min di studio
  const r = collocaStudio({ occupazioni: [{ daMin: h(12), aMin: h(22) }], attivita: [{ id: 's', minuti: 180 }] });
  assert.deepEqual(r.nonCollocati, []);
  assert.equal(totale(r.pezzi, 's'), 180);
  assert.deepEqual(pa(r), []);
  // con 10 minuti in più la finestra si sposta: il blocco occupa l'ultimo tratto utile prima della lezione
  const r2 = collocaStudio({ occupazioni: [{ daMin: h(12, 10), aMin: h(22) }], attivita: [{ id: 's', minuti: 180 }] });
  assert.deepEqual(r2.nonCollocati, []);
  assert.deepEqual(sp(r2), [['s', h(8, 10), h(11, 10)]]);
  assert.deepEqual(pa(r2), []);
});

test('collocaStudio: un pasto o una pausa segnati non spostano tutto lo studio al pomeriggio', () => {
  const pasto = { daMin: h(12), aMin: h(13), tipo: 'pasto', margine: 0, viaggio: false };
  const r = collocaStudio({ occupazioni: [pasto], attivita: [{ id: 's', minuti: 120 }] });
  assert.equal(r.pezzi[0].daMin, h(8), 'la mattina resta la mattina');
  assert.deepEqual(r.nonCollocati, []);
  // e lo studio non si sovrappone al pasto
  const lungo = collocaStudio({ occupazioni: [pasto], attivita: [{ id: 's', minuti: 300 }] });
  assert.ok(lungo.pezzi.every((p) => p.aMin <= h(12) || p.daMin >= h(13)));
  assert.equal(totale(lungo.pezzi, 's'), 300);
});

import { idSessione, minutiFatti } from '../src/core/oggi.js';
test('giornata: ogni sessione ha il suo id e si spunta da sola', () => {
  const p = [{ esameId: 'ana', data: '2026-11-26', minuti: 240, tipo: 'studio', fatto: false }];
  const blocco = 'ana|2026-11-26|studio';
  const g = giornata({ oggi: '2026-11-26', occupazioni: [], pianificati: p, esami });
  assert.deepEqual(g.daFare.map((a) => [a.id, a.blocco, a.minuti, Boolean(a.fatto)]), [[`${blocco}#0`, blocco, 240, false]]);
  // la sessione spuntata con i suoi minuti risulta fatta
  const fatta = giornata({ oggi: '2026-11-26', occupazioni: [], pianificati: p, esami, fatti: { [idSessione(blocco, 0)]: { esameId: 'ana', minuti: 240, data: '2026-11-26' } } });
  assert.deepEqual(fatta.daFare.map((a) => [a.id, Boolean(a.fatto)]), [[`${blocco}#0`, true]]);
  // blocco segnato intero (versione precedente o Focus): tutte le sessioni fatte
  const tutto = giornata({ oggi: '2026-11-26', occupazioni: [], pianificati: [{ ...p[0], fatto: true }], esami, fatti: {} });
  assert.ok(tutto.daFare.every((a) => a.fatto));
});

test('minutiFatti: blocco intero più le sue sessioni, niente degli altri blocchi', () => {
  const b = 'ana|2026-11-26|studio';
  const fatti = { [`${b}#0`]: { minuti: 90 }, [`${b}#2`]: { minuti: 40 }, 'ana|2026-11-27|studio#0': { minuti: 60 }, [b + 'x']: { minuti: 5 } };
  assert.equal(minutiFatti(fatti, b), 130);
  assert.equal(minutiFatti({ [b]: { minuti: 240 } }, b), 240);
  assert.equal(minutiFatti({}, b), 0);
});
