// Casi limite dell'apprendimento dei pasti (07/12/2026): base iniziale, apprendimento nella prima settimana,
// eccezioni isolate, correzioni, domande, sincronia tra dispositivi, riapertura, cambio degli orari abituali,
// registrazioni vecchie. Importa solo funzioni esportate. Dove il comportamento attuale è un difetto, il test
// Tutti i casi devono passare (i due difetti di fusione di pastiChiesti e pastiNo sono corretti in sincronia.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  modelloPasti, registraPasto, storicoPasti, domandaPasto, segnaPastoChiesto, pastiDelGiorno,
  impostaPasto, togliPasto, cambioDrastico,
} from '../src/core/abitudini.js';
import { unisciStati } from '../src/core/sincronia.js';
import { addDays } from '../src/core/dates.js';

const h = (hh, mm = 0) => hh * 60 + mm;
const OGGI = '2026-11-25';
const BASE = { pranzo: { daMin: h(13), aMin: h(13, 45) }, cena: { daMin: h(20), aMin: h(20, 45) } };
const fmt = (m) => (m == null ? 'nessuno' : `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`);

// Registrazioni di pranzo (45 minuti) da [giorniFa, daMin] (giorniFa 0 = oggi). Ogni voce è un giorno diverso.
function regs(voci, fascia = 'pranzo') {
  let imp = {};
  for (const [fa, daMin] of voci) {
    imp = { pastiStorico: registraPasto(imp, { data: addDays(OGGI, -fa), daMin, aMin: daMin + 45 }) };
  }
  return imp.pastiStorico ?? { pranzo: [], cena: [] };
}
// Sequenza di n giorni consecutivi che finiscono oggi, tutti alle stesse ore.
const consecutivi = (n, daMin) => Array.from({ length: n }, (_, i) => [n - 1 - i, daMin]);

// ---------------------------------------------------------------------------------------------------------------
// (a) Orari abituali = valori iniziali
// ---------------------------------------------------------------------------------------------------------------
test('(a) gli orari abituali sono il punto di partenza: senza registrazioni il modello è la base', () => {
  const m = modelloPasti({ pranzo: [], cena: [] }, BASE, OGGI);
  assert.equal(m.pranzo.daMin, h(13));
  assert.equal(m.pranzo.aMin, h(13, 45));
});

test('(a) una registrazione diversa dalla base non sposta il modello (la base pesa 6 posti su 7)', () => {
  const m = modelloPasti(regs([[0, h(14)]]), BASE, OGGI);
  assert.equal(m.pranzo.daMin, h(13), 'una sola registrazione alle 14:00 lascia 13:00');
});

test('(a) la base non è un vincolo: con 7 registrazioni il modello segue le registrazioni anche se la base era diversa', () => {
  const base1200 = { pranzo: { daMin: h(12), aMin: h(12, 45) }, cena: BASE.cena };
  const m = modelloPasti(regs(consecutivi(7, h(13, 30))), base1200, OGGI);
  assert.equal(fmt(m.pranzo.daMin), '13:30');
});

test('(a) passaggio dalla base: con 1, 2, 3 registrazioni alle 14:00 resta 13:00; con la quarta il pranzo passa a 14:00 di colpo (60 minuti in un giorno)', () => {
  // Comportamento osservato: la mediana su 7 posti cambia quando la metà più uno delle registrazioni è altrove.
  for (const n of [1, 2, 3]) {
    assert.equal(fmt(modelloPasti(regs(consecutivi(n, h(14))), BASE, OGGI).pranzo.daMin), '13:00', `n=${n}`);
  }
  assert.equal(fmt(modelloPasti(regs(consecutivi(4, h(14))), BASE, OGGI).pranzo.daMin), '14:00', 'n=4: salto di 60 minuti');
});

// ---------------------------------------------------------------------------------------------------------------
// (b) Apprendimento progressivo nella prima settimana: 1, 2, 3, 7 giorni consecutivi alle 14:00 su base 13:00
// ---------------------------------------------------------------------------------------------------------------
test('(b) 1, 2 e 3 registrazioni consecutive alle 14:00 su base 13:00: il modello resta 13:00 (13:00–13:45)', () => {
  for (const n of [1, 2, 3]) {
    const m = modelloPasti(regs(consecutivi(n, h(14))), BASE, OGGI).pranzo;
    assert.equal(fmt(m.daMin), '13:00', `n=${n}`);
    assert.equal(fmt(m.aMin), '13:45', `n=${n}`);
    assert.equal(m.affidabile, false, `n=${n}`);
  }
});

test('(b) dopo 4, 5 e 6 registrazioni il modello è 14:00 (14:00–14:45), ancora non affidabile', () => {
  for (const n of [4, 5, 6]) {
    const m = modelloPasti(regs(consecutivi(n, h(14))), BASE, OGGI).pranzo;
    assert.equal(fmt(m.daMin), '14:00', `n=${n}`);
    assert.equal(fmt(m.aMin), '14:45', `n=${n}`);
    assert.equal(m.affidabile, false, `n=${n}`);
  }
});

test('(b) dopo 7 registrazioni consecutive il modello è 14:00 ed è affidabile (scarto 0)', () => {
  const m = modelloPasti(regs(consecutivi(7, h(14))), BASE, OGGI).pranzo;
  assert.equal(fmt(m.daMin), '14:00');
  assert.equal(m.n, 7);
  assert.equal(m.affidabile, true);
});

// ---------------------------------------------------------------------------------------------------------------
// (c) Una sola eccezione dopo 7 registrazioni a 13:30
// ---------------------------------------------------------------------------------------------------------------
test('(c) 7 registrazioni a 13:30 e un’eccezione alle 15:00: la mediana resta 13:30 e il modello resta affidabile', () => {
  const storico7 = regs(consecutivi(7, h(13, 30)));
  assert.equal(fmt(modelloPasti(storico7, BASE, OGGI).pranzo.daMin), '13:30');
  const conEccezione = regs([...consecutivi(7, h(13, 30)).slice(0, 6), [0, h(15)]]);
  const m = modelloPasti(conEccezione, BASE, OGGI).pranzo;
  assert.equal(fmt(m.daMin), '13:30', 'la mediana non cambia');
  assert.equal(fmt(m.aMin), '14:15');
  assert.equal(m.affidabile, true, 'scarto mediano 0: l’eccezione non rende il modello instabile');
});

// ---------------------------------------------------------------------------------------------------------------
// (d) Variazione ricorrente: 3 registrazioni alle 13:00 più 4 giorni di fila alle 14:00
// ---------------------------------------------------------------------------------------------------------------
test('(d) 4 giorni di fila alle 14:00 dopo 3 registrazioni alle 13:00: la mediana passa a 14:00, ma la previsione resta alla base (scarto di 60 minuti = domanda)', () => {
  const vecchie = [[7, h(13)], [6, h(13)], [5, h(13)]];
  const nuove = [[4, h(14)], [3, h(14)], [2, h(14)], [1, h(14)]];
  const prima = regs(vecchie);
  assert.equal(fmt(modelloPasti(prima, BASE, OGGI).pranzo.daMin), '13:00');
  const dopo = regs([...vecchie, ...nuove]);
  const m = modelloPasti(dopo, BASE, OGGI).pranzo;
  assert.equal(fmt(m.daMin), '14:00');
  assert.equal(m.affidabile, true);
  const previsto = pastiDelGiorno({ pastiAbituali: BASE, pastiStorico: dopo }, OGGI).find((p) => p.fascia === 'pranzo');
  assert.equal(previsto.daMin, h(13), 'niente salto: la previsione parte dalla base');
  assert.equal(cambioDrastico({ pastiAbituali: BASE, pastiStorico: dopo }, OGGI).pranzo.daMin, h(14));
});

// ---------------------------------------------------------------------------------------------------------------
// (e) Correzione di una risposta precedente
// ---------------------------------------------------------------------------------------------------------------
test('(e) impostaPasto sulla stessa data sostituisce la registrazione e il pasto del giorno, non li somma', () => {
  const r1 = impostaPasto({ pastiAbituali: BASE }, OGGI, 'pranzo', { daMin: h(13), aMin: h(13, 45) }, { id: 'p1', oggi: OGGI });
  const imp1 = { pastiAbituali: BASE, pastiStorico: r1.pastiStorico, perGiorno: { [OGGI]: r1.giorno } };
  const r2 = impostaPasto(imp1, OGGI, 'pranzo', { daMin: h(13, 30), aMin: h(14, 15) }, { id: 'p2', oggi: OGGI });
  assert.equal(r2.pastiStorico.pranzo.length, 1, 'una sola registrazione per quel giorno');
  assert.equal(r2.pastiStorico.pranzo[0].daMin, h(13, 30));
  assert.equal(r2.giorno.eventi.filter((e) => e.tipo === 'pasto').length, 1);
  assert.equal(r2.giorno.eventi[0].id, 'p2');
});

test('(e) togliPasto elimina la registrazione di quel giorno e il pasto, e non fa ricomparire la previsione', () => {
  const r1 = impostaPasto({ pastiAbituali: BASE }, OGGI, 'pranzo', { daMin: h(13, 30), aMin: h(14, 15) }, { id: 'p1', oggi: OGGI });
  const imp1 = { pastiAbituali: BASE, pastiStorico: r1.pastiStorico, perGiorno: { [OGGI]: r1.giorno } };
  const t = togliPasto(imp1, OGGI, 'pranzo');
  assert.equal(t.pastiStorico.pranzo.length, 0);
  assert.equal(t.giorno.eventi.filter((e) => e.tipo === 'pasto').length, 0);
  assert.deepEqual(t.giorno.pastiNo, ['pranzo']);
  const dopo = { pastiAbituali: BASE, pastiStorico: t.pastiStorico, perGiorno: { [OGGI]: t.giorno } };
  assert.deepEqual(pastiDelGiorno(dopo, OGGI).filter((p) => p.fascia === 'pranzo'), []);
});

// ---------------------------------------------------------------------------------------------------------------
// (f) Risposta «Sì» con orario modificato vs «No»
// ---------------------------------------------------------------------------------------------------------------
test('(f) «Sì» con orario modificato: registra l’orario scelto e spegne la domanda del giorno', () => {
  const imp = { pastiAbituali: BASE };
  assert.deepEqual(domandaPasto(imp, OGGI, h(14)), { fascia: 'pranzo', daMin: h(13), aMin: h(13, 45) });
  const r = impostaPasto(imp, OGGI, 'pranzo', { daMin: h(13, 20), aMin: h(14, 5) }, { id: 's1', oggi: OGGI });
  assert.equal(r.pastiStorico.pranzo.length, 1);
  assert.equal(r.pastiStorico.pranzo[0].daMin, h(13, 20));
  assert.equal(r.giorno.eventi[0].confermato, true);
  const dopo = { ...imp, pastiStorico: r.pastiStorico, perGiorno: { [OGGI]: r.giorno } };
  assert.equal(domandaPasto(dopo, OGGI, h(14, 30)), null);
});

test('(f) «No»: segna la domanda come fatta, non crea registrazioni e non chiede più il pranzo oggi', () => {
  const imp = { pastiAbituali: BASE };
  const g = segnaPastoChiesto({ eventi: [] }, 'pranzo');
  const dopo = { ...imp, perGiorno: { [OGGI]: g } };
  assert.deepEqual(storicoPasti(dopo), { pranzo: [], cena: [] });
  assert.equal(domandaPasto(dopo, OGGI, h(14)), null);
  assert.equal(domandaPasto(dopo, OGGI, h(21))?.fascia, 'cena', 'la cena si chiede ancora');
});

// ---------------------------------------------------------------------------------------------------------------
// (g) Giorni senza pranzo / senza cena
// ---------------------------------------------------------------------------------------------------------------
const chiesti = (n, fascia) => Object.fromEntries(Array.from({ length: n }, (_, i) => [addDays(OGGI, -(i + 1)), { eventi: [], pastiChiesti: [fascia], pastiSaltati: [fascia] }]));

test('(g) tre giorni di cena chiesti senza registrazione: la domanda di cena smette; il pranzo no', () => {
  const imp3 = { pastiAbituali: BASE, perGiorno: chiesti(3, 'cena') };
  assert.equal(domandaPasto(imp3, OGGI, h(21)), null, 'cena: dopo 3 giorni non si chiede più');
  assert.equal(domandaPasto(imp3, OGGI, h(14))?.fascia, 'pranzo', 'pranzo: nessuna serie, si chiede');
  const imp2 = { pastiAbituali: BASE, perGiorno: chiesti(2, 'cena') };
  assert.equal(domandaPasto(imp2, OGGI, h(21))?.fascia, 'cena', 'con 2 giorni si chiede ancora');
});

test('(g) tre giorni di pranzo chiesti senza registrazione: la domanda di pranzo smette; la cena no', () => {
  const imp3 = { pastiAbituali: BASE, perGiorno: chiesti(3, 'pranzo') };
  assert.equal(domandaPasto(imp3, OGGI, h(14)), null, 'pranzo fermo');
  assert.equal(domandaPasto(imp3, OGGI, h(21))?.fascia, 'cena', 'cena: si chiede');
});

// ---------------------------------------------------------------------------------------------------------------
// (h) Più giorni consecutivi senza registrazione
// ---------------------------------------------------------------------------------------------------------------
test('(h) cinque giorni di fila senza registrazione (domanda fatta, nessuna risposta «Sì»): il modello non cambia, non è affidabile', () => {
  // 7 registrazioni a 13:30 tra 10 e 16 giorni fa, poi 5 giorni senza nulla
  const storico = regs(Array.from({ length: 7 }, (_, i) => [10 + i, h(13, 30)]));
  const senza = { pastiAbituali: BASE, pastiStorico: storico, perGiorno: chiesti(5, 'pranzo') };
  const prima = modelloPasti(storico, BASE, OGGI).pranzo;
  const dopo = modelloPasti(storicoPasti(senza), BASE, OGGI).pranzo;
  assert.equal(fmt(dopo.daMin), '13:30');
  assert.deepEqual(dopo, prima, 'i giorni senza registrazione non cambiano il modello');
  assert.equal(dopo.affidabile, false, 'nei 14 giorni restano 4 registrazioni: non affidabile');
});

// ---------------------------------------------------------------------------------------------------------------
// (i) affidabile vero dopo 7 registrazioni nei 14 giorni: niente più domande
// ---------------------------------------------------------------------------------------------------------------
test('(i) con 7 registrazioni nei 14 giorni (scarto ≤ 15 min) il pranzo non si chiede più; con 6 si chiede ancora', () => {
  const sette = regs(consecutivi(7, h(13, 30)).map(([fa, m]) => [fa + 1, m]));
  assert.equal(modelloPasti(sette, BASE, OGGI).pranzo.affidabile, true);
  assert.equal(domandaPasto({ pastiAbituali: BASE, pastiStorico: sette }, OGGI, h(15)), null);
  const sei = regs(consecutivi(6, h(13, 30)).map(([fa, m]) => [fa + 1, m]));
  assert.equal(domandaPasto({ pastiAbituali: BASE, pastiStorico: sei }, OGGI, h(15))?.fascia, 'pranzo');
});

test('(i) con 7 registrazioni ma scarto oltre 15 minuti il modello non è affidabile e la domanda continua', () => {
  const sparse = regs([[1, h(11)], [2, h(12)], [3, h(13)], [4, h(14)], [5, h(15)], [6, h(11)], [7, h(15)]]);
  assert.equal(modelloPasti(sparse, BASE, OGGI).pranzo.affidabile, false);
  assert.equal(domandaPasto({ pastiAbituali: BASE, pastiStorico: sparse }, OGGI, h(16))?.fascia, 'pranzo');
});

// ---------------------------------------------------------------------------------------------------------------
// (j) Nessuna domanda oltre 3 ore dalla fine prevista
// ---------------------------------------------------------------------------------------------------------------
test('(j) la domanda sul pranzo scade 3 ore dopo la fine prevista (13:45 → 16:45)', () => {
  const imp = { pastiAbituali: BASE };
  assert.equal(domandaPasto(imp, OGGI, h(16, 45))?.fascia, 'pranzo');
  assert.equal(domandaPasto(imp, OGGI, h(16, 46)), null);
});

test('(j) la domanda sulla cena scade 3 ore dopo la fine prevista (20:45 → 23:45)', () => {
  const imp = { pastiAbituali: BASE };
  assert.equal(domandaPasto(imp, OGGI, h(23, 45))?.fascia, 'cena');
  assert.equal(domandaPasto(imp, OGGI, h(23, 46)), null);
});

test('(j) con il pranzo previsto 13:30–14:15 la finestra della domanda è 14:15 → 17:15', () => {
  // registrazioni dal giorno -6 al giorno -1 (oggi no: una registrazione di oggi spegne la domanda); lo spostamento
  // graduale ha portato la previsione a 13:30–14:15, la finestra segue la previsione
  const imp = { pastiAbituali: BASE, pastiMobili: { pranzo: { daMin: h(13, 30), aMin: h(14, 15), dal: OGGI } }, pastiStorico: regs(consecutivi(6, h(13, 30)).map(([fa, m]) => [fa + 1, m])) };
  assert.equal(domandaPasto(imp, OGGI, h(14, 14)), null, 'prima della fine prevista non si chiede');
  assert.equal(domandaPasto(imp, OGGI, h(17, 15))?.fascia, 'pranzo');
  assert.equal(domandaPasto(imp, OGGI, h(17, 16)), null);
});

// ---------------------------------------------------------------------------------------------------------------
// (k) Due dispositivi: fusione con la vera funzione di unione (base comune compresa)
// ---------------------------------------------------------------------------------------------------------------
const giornoPasto = (data, daMin) => ({ id: data, data, daMin, aMin: daMin + 45 });

test('(k) registrazioni diverse sui due dispositivi: si fondono, nessuna si perde, nessuna duplicata per data', () => {
  const base = { impostazioni: { pastiStorico: { pranzo: [giornoPasto(addDays(OGGI, -3), h(13))], cena: [] } } };
  const locale = { impostazioni: { pastiStorico: { pranzo: [giornoPasto(addDays(OGGI, -3), h(13)), giornoPasto(addDays(OGGI, -2), h(13, 30))], cena: [] } } };
  const remoto = { impostazioni: { pastiStorico: { pranzo: [giornoPasto(addDays(OGGI, -3), h(13)), giornoPasto(addDays(OGGI, -1), h(14)), giornoPasto(OGGI, h(12, 50))], cena: [] } } };
  const u = unisciStati(base, locale, remoto).impostazioni.pastiStorico.pranzo;
  assert.deepEqual(u.map((r) => [r.data, r.daMin]), [
    [addDays(OGGI, -3), h(13)], [addDays(OGGI, -2), h(13, 30)], [addDays(OGGI, -1), h(14)], [OGGI, h(12, 50)],
  ]);
});

test('(k) lo stesso giorno registrato su due dispositivi con orari diversi: una sola registrazione (vince il dispositivo in uso)', () => {
  const base = { impostazioni: { pastiStorico: { pranzo: [], cena: [] } } };
  const locale = { impostazioni: { pastiStorico: { pranzo: [giornoPasto(OGGI, h(13))], cena: [] } } };
  const remoto = { impostazioni: { pastiStorico: { pranzo: [giornoPasto(OGGI, h(13, 40))], cena: [] } } };
  const u = unisciStati(base, locale, remoto).impostazioni.pastiStorico.pranzo;
  assert.equal(u.length, 1);
  assert.equal(u[0].daMin, h(13));
});

test('(k) la registrazione del pranzo di un dispositivo e la domanda «No» dell’altro: la fusione deve tenerle entrambe', () => {
  const base = { impostazioni: { perGiorno: {} } };
  const locale = { impostazioni: { perGiorno: { [OGGI]: { eventi: [], pastiChiesti: ['cena'] } } } };
  const remoto = { impostazioni: { perGiorno: { [OGGI]: { eventi: [], pastiChiesti: ['pranzo'] } } } };
  const u = unisciStati(base, locale, remoto).impostazioni.perGiorno[OGGI].pastiChiesti;
  assert.deepEqual([...u].sort(), ['cena', 'pranzo']);
});

test('(k) «Non oggi» messi su due dispositivi per fasce diverse: devono restare entrambi', () => {
  const base = { impostazioni: { perGiorno: {} } };
  const locale = { impostazioni: { perGiorno: { [OGGI]: { eventi: [], pastiNo: ['pranzo'] } } } };
  const remoto = { impostazioni: { perGiorno: { [OGGI]: { eventi: [], pastiNo: ['cena'] } } } };
  const u = unisciStati(base, locale, remoto).impostazioni.perGiorno[OGGI].pastiNo;
  assert.deepEqual([...u].sort(), ['cena', 'pranzo']);
});

// ---------------------------------------------------------------------------------------------------------------
// (l) Riapertura dell'app
// ---------------------------------------------------------------------------------------------------------------
test('(l) dopo JSON.parse(JSON.stringify) il modello, i pasti e la domanda sono gli stessi', () => {
  const imp = {
    pastiAbituali: BASE,
    pastiStorico: regs([...consecutivi(5, h(13, 30)), [0, h(14)]]),
    perGiorno: {
      [OGGI]: { eventi: [{ id: 'x', tipo: 'pasto', daMin: h(20), aMin: h(20, 40), confermato: true }], pastiChiesti: ['pranzo'], pastiNo: [] },
      [addDays(OGGI, -1)]: { eventi: [], pastiChiesti: ['cena'] },
    },
  };
  const riaperto = JSON.parse(JSON.stringify(imp));
  assert.deepEqual(modelloPasti(storicoPasti(riaperto), BASE, OGGI), modelloPasti(storicoPasti(imp), BASE, OGGI));
  assert.deepEqual(pastiDelGiorno(riaperto, OGGI), pastiDelGiorno(imp, OGGI));
  for (const ora of [h(12), h(14), h(15), h(21), h(23)]) {
    assert.deepEqual(domandaPasto(riaperto, OGGI, ora), domandaPasto(imp, OGGI, ora), `ora ${fmt(ora)}`);
  }
});

// ---------------------------------------------------------------------------------------------------------------
// (m) Cambio degli orari abituali in Profilo
// ---------------------------------------------------------------------------------------------------------------
test('(m) cambiare gli orari abituali non tocca le registrazioni già fatte', () => {
  const storico = regs(consecutivi(3, h(13, 30)));
  const imp = { pastiAbituali: BASE, pastiStorico: storico };
  const cambiato = { ...imp, pastiAbituali: { pranzo: { daMin: h(12), aMin: h(12, 45) }, cena: BASE.cena } };
  assert.deepEqual(storicoPasti(cambiato), storicoPasti(imp));
  assert.deepEqual(storicoPasti(cambiato).pranzo.map((r) => r.daMin), [h(13, 30), h(13, 30), h(13, 30)]);
});

test('(m) con meno di 7 registrazioni la base copre i posti mancanti: cambiarla sposta il modello (3 registrazioni: 13:00 → 12:00)', () => {
  const storico = regs(consecutivi(3, h(13, 30)));
  const base1200 = { pranzo: { daMin: h(12), aMin: h(12, 45) }, cena: BASE.cena };
  assert.equal(fmt(modelloPasti(storico, BASE, OGGI).pranzo.daMin), '13:00');
  assert.equal(fmt(modelloPasti(storico, base1200, OGGI).pranzo.daMin), '12:00');
});

test('(m) con 7 registrazioni la base non conta più: cambiarla non sposta il modello', () => {
  const storico = regs(consecutivi(7, h(13, 30)));
  const base1200 = { pranzo: { daMin: h(12), aMin: h(12, 45) }, cena: BASE.cena };
  assert.deepEqual(modelloPasti(storico, BASE, OGGI).pranzo.daMin, modelloPasti(storico, base1200, OGGI).pranzo.daMin);
  assert.equal(fmt(modelloPasti(storico, base1200, OGGI).pranzo.daMin), '13:30');
});

// ---------------------------------------------------------------------------------------------------------------
// (n) Registrazioni molto vecchie (60 giorni): comportamento attuale, non una decisione
// ---------------------------------------------------------------------------------------------------------------
test('(n) 7 registrazioni di 60–66 giorni fa: con la data di oggi non contano più (torna la base), non sono affidabili', () => {
  const vecchie = regs(Array.from({ length: 7 }, (_, i) => [60 + i, h(13, 30)]));
  const imp = { pastiAbituali: BASE, pastiStorico: vecchie };
  const m = modelloPasti(storicoPasti(imp), BASE, OGGI).pranzo;
  assert.equal(fmt(m.daMin), '13:00', 'oltre 28 giorni la registrazione non entra nel modello');
  assert.equal(m.affidabile, false);
  assert.equal(domandaPasto(imp, OGGI, h(14))?.fascia, 'pranzo', 'la domanda continua');
  // senza data di oggi il modello le usa ancora
  assert.equal(fmt(modelloPasti(vecchie, BASE).pranzo.daMin), '13:30');
});

test('(n) registrazioni di 20 giorni fa: entrano nel modello ma non rendono affidabile il modello (fuori dai 14 giorni)', () => {
  const imp = { pastiAbituali: BASE, pastiStorico: regs(Array.from({ length: 7 }, (_, i) => [20 + i, h(13, 30)])) };
  const m = modelloPasti(storicoPasti(imp), BASE, OGGI).pranzo;
  assert.equal(fmt(m.daMin), '13:30');
  assert.equal(m.affidabile, false);
});
