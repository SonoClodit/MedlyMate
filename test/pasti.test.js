// Rifacimento dei pasti (02/12/2026): MedlyMate parte da una base e impara gli orari con 7 registrazioni, poi prevede pranzo e cena nel
// piano di ogni giorno. Una modifica occasionale vale solo per quel giorno; una ricorrente aggiorna il modello.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  REGISTRAZIONI_MINIME, fasciaDi, registraPasto, storicoPasti, modelloPasti, apprendimento, pastiDelGiorno, occupazioniPasti,
  modificaPastoOccasionale, modificaPastoRicorrente, rifiutaPasto,
} from '../src/core/abitudini.js';
import { addDays } from '../src/core/dates.js';
import { calcolaGiornata } from '../src/core/calcolo.js';
import { giornata, idSessione } from '../src/core/oggi.js';
import { espandiImpegno, validaImpegno, occupazioniDaGiorni, finestreStudio } from '../src/core/occupazioni.js';

const oggi = '2026-11-25';
const h = (x) => { const [a, b = 0] = String(x).split(':').map(Number); return a * 60 + b; };
const impBase = { corso: 'medicina', anno: 2, oreStudio: { 0: 5, 1: 5, 2: 5, 3: 5, 4: 5, 5: 5, 6: 5 }, seguiti: null, tirocini: [], impegni: [], giornata: {}, sessioni: [], oreSessione: null, perGiorno: {} };
// n registrazioni di pranzo (e opzionalmente cena) con gli orari dati
const registra = (imp, n, pranzo = [h('13'), h('13:45')], cena = null) => {
  let r = imp;
  for (let i = 0; i < n; i++) {
    r = { ...r, pastiStorico: registraPasto(r, { daMin: pranzo[0], aMin: pranzo[1] }) };
    if (cena) r = { ...r, pastiStorico: registraPasto(r, { daMin: cena[0], aMin: cena[1] }) };
  }
  return r;
};

test('fasce: il pranzo inizia tra le 11 e le 15, la cena tra le 18 e le 22:30', () => {
  assert.equal(fasciaDi(h('13')), 'pranzo');
  assert.equal(fasciaDi(h('20')), 'cena');
  assert.equal(fasciaDi(h('16')), null);
  assert.equal(REGISTRAZIONI_MINIME, 7);
});

test('apprendimento: con 6 registrazioni e senza base nessun modello, alla 7ª MedlyMate impara l’orario abituale', () => {
  assert.deepEqual(modelloPasti(storicoPasti(registra(impBase, 6))), {});
  assert.deepEqual(apprendimento(storicoPasti(registra(impBase, 6))).pranzo, { n: 6, mancano: 1 });
  const m = modelloPasti(storicoPasti(registra(impBase, 7)));
  assert.deepEqual({ daMin: m.pranzo.daMin, aMin: m.pranzo.aMin, n: m.pranzo.n }, { daMin: h('13'), aMin: h('13:45'), n: 7 });
  assert.equal(m.cena, undefined, 'la cena non ha registrazioni: niente previsione');
});

test('pranzo e cena si imparano separatamente', () => {
  const imp = registra(impBase, 14, [h('13'), h('13:45')], [h('20'), h('20:45')]);
  const m = modelloPasti(storicoPasti(imp));
  assert.deepEqual([m.pranzo.daMin, m.cena.daMin], [h('13'), h('20')]);
});

test('previsione: dopo l’apprendimento il pasto compare in ogni giorno, anche futuro', () => {
  const imp = registra(impBase, 14);
  for (const d of [oggi, addDays(oggi, 1), addDays(oggi, 30)]) {
    assert.deepEqual(pastiDelGiorno(imp, d).filter((p) => p.fascia === 'pranzo').map((p) => [p.fascia, p.daMin, p.aMin, p.origine]), [['pranzo', h('13'), h('13:45'), 'previsto']]);
  }
  const conBase = { ...impBase, pastiAbituali: { pranzo: { daMin: h('13'), aMin: h('13:45') }, cena: { daMin: h('20'), aMin: h('20:45') } } };
  assert.deepEqual(pastiDelGiorno(conBase, oggi).map((p) => [p.fascia, p.daMin, p.origine]), [['pranzo', h('13'), 'previsto'], ['cena', h('20'), 'previsto']], 'senza registrazioni vale la base impostata');
  assert.deepEqual(pastiDelGiorno(impBase, oggi).map((p) => [p.fascia, p.daMin]), [['pranzo', h('13')], ['cena', h('20')]], 'senza base impostata valgono i predefiniti');
});

test('i pasti previsti entrano direttamente nel piano: occupano il giorno senza margini', () => {
  const imp = { ...registra(impBase, 14), pastiAbituali: { pranzo: { daMin: h('13'), aMin: h('13:45') }, cena: { daMin: h('20'), aMin: h('20:45') } } };
  const occ = occupazioniPasti(imp, oggi, addDays(oggi, 2));
  assert.equal(occ.length, 6, 'pranzo e cena (base) per tre giorni');
  assert.deepEqual({ ...occ[0] }, { data: oggi, daMin: h('13'), aMin: h('13:45'), tipo: 'pasto', titolo: 'Pranzo', margine: 0, viaggio: false, previsto: true });
  // lo studio non cade nel pasto
  const f = finestreStudio(occ.filter((o) => o.data === oggi), {});
  assert.ok(f.every(([a, b]) => b <= h('13') || a >= h('13:45')));
});

test('modifica occasionale: vale solo per quel giorno e non tocca il modello', () => {
  const imp = registra(impBase, 14);
  const prima = modelloPasti(storicoPasti(imp));
  const giorno = modificaPastoOccasionale({ eventi: [] }, 'pranzo', { daMin: h('15'), aMin: h('15:45') }, 'p1');
  const dopo = { ...imp, perGiorno: { [oggi]: giorno } };
  assert.deepEqual(pastiDelGiorno(dopo, oggi).filter((p) => p.fascia === 'pranzo').map((p) => [p.daMin, p.origine]), [[h('15'), 'del-giorno']]);
  assert.equal(giorno.eventi[0].occasionale, true);
  assert.deepEqual(modelloPasti(storicoPasti(dopo)), prima, 'il modello è identico');
  assert.deepEqual(pastiDelGiorno(dopo, addDays(oggi, 1)).filter((p) => p.fascia === 'pranzo').map((p) => p.daMin), [h('13')], 'il giorno dopo torna l’orario abituale');
});

test('una sola eccezione non contamina le previsioni future, nemmeno ripetuta più volte', () => {
  let imp = registra(impBase, 14);
  for (let i = 0; i < 6; i++) {
    imp = { ...imp, perGiorno: { ...imp.perGiorno, [addDays(oggi, -i)]: modificaPastoOccasionale({ eventi: [] }, 'pranzo', { daMin: h('15'), aMin: h('15:45') }, `e${i}`) } };
  }
  assert.equal(modelloPasti(storicoPasti(imp)).pranzo.daMin, h('13'));
  assert.equal(storicoPasti(imp).pranzo.length, 14, 'le eccezioni non entrano tra le registrazioni');
});

test('modifica ricorrente: aggiorna il modello progressivamente, non di colpo', () => {
  let imp = registra(impBase, 14);
  // 3 giorni a pranzo alle 14: la mediana delle ultime 7 resta 13:00 (4 su 7 sono ancora alle 13)
  for (let i = 0; i < 3; i++) {
    const r = modificaPastoRicorrente(imp, { eventi: [] }, 'pranzo', { daMin: h('14'), aMin: h('14:45') }, `r${i}`);
    imp = { ...imp, pastiStorico: r.pastiStorico };
  }
  assert.equal(modelloPasti(storicoPasti(imp)).pranzo.daMin, h('13'));
  // dopo altre registrazioni alle 14 la maggioranza delle ultime 7 è alle 14: il modello si sposta
  for (let i = 0; i < 9; i++) imp = { ...imp, pastiStorico: modificaPastoRicorrente(imp, { eventi: [] }, 'pranzo', { daMin: h('14'), aMin: h('14:45') }, `s${i}`).pastiStorico };
  assert.equal(modelloPasti(storicoPasti(imp)).pranzo.daMin, h('14'));
});

test('modifica ricorrente: ritorna anche l’evento del giorno, senza segno di eccezione', () => {
  const r = modificaPastoRicorrente(registra(impBase, 14), { eventi: [] }, 'pranzo', { daMin: h('13:30'), aMin: h('14:15') }, 'r');
  assert.equal(r.giorno.eventi[0].occasionale, undefined);
  assert.equal(r.pastiStorico.pranzo.length, 15);
});

test('«Non oggi»: toglie la previsione solo per quel giorno', () => {
  const imp = { ...registra(impBase, 14), perGiorno: { [oggi]: rifiutaPasto({ eventi: [] }, 'pranzo') } };
  assert.deepEqual(pastiDelGiorno(imp, oggi).filter((p) => p.fascia === 'pranzo'), []);
  assert.equal(pastiDelGiorno(imp, addDays(oggi, 1)).filter((p) => p.fascia === 'pranzo').length, 1);
  assert.equal(occupazioniPasti(imp, oggi, addDays(oggi, 1)).filter((o) => o.data === oggi && o.titolo === 'Pranzo').length, 0);
});

test('chi aveva già segnato dei pasti: le registrazioni dei giorni passati non vanno perse (migrazione)', () => {
  const perGiorno = {};
  for (let i = 1; i <= 14; i++) perGiorno[addDays(oggi, -i)] = { eventi: [{ id: `p${i}`, tipo: 'pasto', daMin: h('13:05'), aMin: h('13:50') }] };
  perGiorno[addDays(oggi, -20)] = modificaPastoOccasionale({ eventi: [] }, 'pranzo', { daMin: h('16'), aMin: h('16:30') }, 'x'); // 16:00 non è una fascia
  perGiorno[addDays(oggi, -21)] = { eventi: [{ id: 'q', tipo: 'pasto', daMin: h('14:30'), aMin: h('15'), occasionale: true }] };
  const imp = { ...impBase, perGiorno };
  assert.equal(storicoPasti(imp).pranzo.length, 14);
  assert.equal(modelloPasti(storicoPasti(imp)).pranzo.daMin, h('13:05'));
});

test('le registrazioni conservate sono al massimo 30 e il modello usa le ultime 7', () => {
  let imp = registra(impBase, 40);
  assert.equal(storicoPasti(imp).pranzo.length, 30);
  imp = registra(imp, 14, [h('12'), h('12:40')]);
  assert.equal(modelloPasti(storicoPasti(imp)).pranzo.daMin, h('12'));
});

// ---- uscite, imprevisti e impegni: un solo archivio (imp.impegni) con margini standard disattivabili ----
test('impegno con margini standard: attorno resta tempo per spostarsi; senza margini no', () => {
  const con = espandiImpegno({ nome: 'Uscita', ricorrente: false, data: oggi, daMin: h('15'), aMin: h('17') }, oggi, oggi);
  const senza = espandiImpegno({ nome: 'Uscita', ricorrente: false, data: oggi, daMin: h('15'), aMin: h('17'), senzaMargine: true }, oggi, oggi);
  const buchi = (occ) => finestreStudio(occ, { inizioMin: h('8'), fineMin: h('22') });
  assert.ok(buchi(con).every(([a, b]) => b <= h('14:30') || a >= h('17:30')), 'margine di 30 minuti');
  assert.ok(buchi(senza).some(([a, b]) => b === h('15') || a === h('17')), 'senza margini si studia fino all’ora esatta');
});

test('impegni con date future: compaiono solo nel loro giorno', () => {
  const futuro = addDays(oggi, 9);
  const occ = espandiImpegno({ nome: 'Cena', ricorrente: false, data: futuro, daMin: h('19'), aMin: h('23') }, oggi, addDays(oggi, 400));
  assert.deepEqual(occ.map((o) => o.data), [futuro]);
  assert.equal(validaImpegno({ nome: 'Cena', ricorrente: false, data: futuro, daMin: h('19'), aMin: h('23') }), null);
});

test('i vecchi eventi (uscita e pausa) salvati nei giorni sono ancora letti dal piano', () => {
  const occ = occupazioniDaGiorni({ [oggi]: { eventi: [{ id: 'u', tipo: 'uscita', daMin: h('15'), aMin: h('18') }, { id: 'p', tipo: 'pausa', daMin: h('11'), aMin: h('11:30') }] } });
  assert.deepEqual(occ.map((o) => o.tipo).sort(), ['pausa', 'uscita']);
});

const esami = [{ id: 'IMMUNOLOGIA', nome: 'IMMUNOLOGIA', data: '2027-01-15' }];
const piani = [{ corso: 'medicina', anno: 2, nome: 'IMMUNOLOGIA', cfu: 9, tipo: 'mnemonico' }];
const appelli = { IMMUNOLOGIA: { appelli: ['2027-01-15'], scelto: '2027-01-15' } };
const calcola = (imp, fatti = {}) => calcolaGiornata({ oggi, imp, piani, appelli, fatti, chiave: 'medicina|2' });

test('piano: i pasti previsti riducono la disponibilità ma non cambiano le quantità di studio da fare', () => {
  const senza = calcola(impBase);
  const con = calcola(registra(impBase, 14));
  assert.ok(con.liberi(oggi) <= senza.liberi(oggi));
  const tot = (d) => d.piano.blocchi.reduce((t, b) => t + b.minuti, 0) + d.piano.rischi.reduce((t, r) => t + r.mancantiMin, 0);
  assert.equal(tot(con), tot(senza), 'stesso fabbisogno: ciò che non entra oggi passa ai giorni dopo o diventa rischio dichiarato');
});

test('uscita improvvisa (impegno senza margini di 3 ore): lo studio si riorganizza fuori da quelle ore', () => {
  const imp = { ...impBase, impegni: [{ id: 'i1', nome: 'Uscita', ricorrente: false, giorni: [], data: oggi, daMin: h('15'), aMin: h('18'), senzaMargine: true }] };
  const d = calcola(imp);
  const g = giornata({ oggi, occupazioni: d.occupazioni, pianificati: d.pianificati, esami: d.esami ?? [], rischi: d.piano.rischi, opzioni: d.opzioni });
  assert.ok(g.daFare.every((s) => s.aMin <= h('15') || s.daMin >= h('18')), 'nessuna sessione dentro l’uscita');
  assert.ok(g.impegni.some((o) => o.daMin === h('15') && o.aMin === h('18')));
});

test('ricalcolo della giornata: un’uscita di oggi non cambia i giorni dopo', () => {
  const base = calcola(impBase);
  const imp = { ...impBase, impegni: [{ id: 'i1', nome: 'Uscita', ricorrente: false, giorni: [], data: oggi, daMin: h('9'), aMin: h('20') }] };
  const mod = calcola(imp);
  for (const n of [1, 2, 3, 10]) assert.equal(mod.liberi(addDays(oggi, n)), base.liberi(addDays(oggi, n)), `capacità del giorno +${n}`);
  assert.ok(mod.liberi(oggi) < base.liberi(oggi));
});

test('ricalcolo della giornata: le sessioni già fatte restano dove sono, nessun duplicato', () => {
  const pianificati = [{ esameId: 'IMMUNOLOGIA', data: oggi, minuti: 240, tipo: 'studio', fatto: false }];
  const blocco = `IMMUNOLOGIA|${oggi}|studio`;
  // la prima sessione (09:00–10:30) è già stata fatta e segnata col suo orario
  const fatti = { [idSessione(blocco, 0)]: { esameId: 'IMMUNOLOGIA', minuti: 90, data: oggi, daMin: h('9'), aMin: h('10:30') } };
  const prima = giornata({ oggi, occupazioni: [], pianificati, esami, fatti, opzioni: {} });
  // arriva un impegno imprevisto 14–17: si ricalcola solo ciò che non è stato fatto
  const occ = [{ data: oggi, daMin: h('14'), aMin: h('17'), tipo: 'impegno', titolo: 'Uscita', margine: 0, viaggio: false }];
  const dopo = giornata({ oggi, occupazioni: occ, pianificati, esami, fatti, opzioni: {} });
  const fatta = (g) => g.daFare.filter((s) => s.fatto);
  assert.deepEqual(fatta(dopo).map((s) => [s.id, s.daMin, s.aMin]), [[idSessione(blocco, 0), h('9'), h('10:30')]], 'la sessione fatta non si sposta');
  assert.deepEqual(fatta(prima).map((s) => [s.id, s.daMin, s.aMin]), fatta(dopo).map((s) => [s.id, s.daMin, s.aMin]));
  const ids = dopo.daFare.map((s) => s.id);
  assert.equal(new Set(ids).size, ids.length, 'nessun id duplicato');
  assert.equal(dopo.daFare.reduce((t, s) => t + s.minuti, 0) + dopo.avvisi.filter((a) => a.tipo === 'senza-spazio').length * 0, 240, 'le quantità non cambiano: 90 fatti + 150 ancora da fare');
  assert.ok(dopo.daFare.filter((s) => !s.fatto).every((s) => s.aMin <= h('14') || s.daMin >= h('17')), 'le sessioni non iniziate si riorganizzano attorno all’impegno');
  // le sessioni nuove non riusano l’id di quella già fatta
  assert.ok(!dopo.daFare.filter((s) => !s.fatto).some((s) => s.id === idSessione(blocco, 0)));
});

test('una sessione fatta senza orario (versione precedente o Focus) continua a funzionare come prima', () => {
  const pianificati = [{ esameId: 'IMMUNOLOGIA', data: oggi, minuti: 120, tipo: 'studio', fatto: false }];
  const blocco = `IMMUNOLOGIA|${oggi}|studio`;
  const g = giornata({ oggi, occupazioni: [], pianificati, esami, fatti: { [idSessione(blocco, 0)]: { esameId: 'IMMUNOLOGIA', minuti: 60, data: oggi } }, opzioni: {} });
  // 120 minuti stanno in un solo blocco (sotto il tetto di 240): spuntato senza orari, il blocco risulta fatto per intero.
  // Decisione aperta: con 60 minuti registrati i restanti 60 non tornano in piano (vedi rapporto).
  assert.deepEqual(g.daFare.map((s) => [s.id, s.fatto]), [[idSessione(blocco, 0), true]]);
});

