// D1 (03/12/2026): un doppio invio di "Registra" non deve registrare due volte lo studio autonomo.
import test from 'node:test';
import assert from 'node:assert/strict';
import { registraStudioAutonomo } from '../src/core/giorno.js';
import { creaSalvataggioAutonomo } from '../src/core/salvataggioautonomo.js';
import { calcolaGiornata } from '../src/core/calcolo.js';
import { unisciStati } from '../src/core/sincronia.js';

const oggi = '2026-11-25';
const impBase = { corso: 'medicina', anno: 2, oreStudio: { 0: 5, 1: 5, 2: 5, 3: 5, 4: 5, 5: 5, 6: 5 }, seguiti: null, tirocini: [], impegni: [], giornata: {}, sessioni: [], oreSessione: null, perGiorno: {} };
const piani = [{ corso: 'medicina', anno: 2, nome: 'IMMUNOLOGIA', cfu: 9, tipo: 'mnemonico' }];
const appelli = { IMMUNOLOGIA: { appelli: ['2027-01-15'], scelto: '2027-01-15' } };
const residuo = (fatti) => { const d = calcolaGiornata({ oggi, imp: impBase, piani, appelli, fatti, chiave: 'medicina|2' }); return d.piano.blocchi.reduce((t, b) => t + b.minuti, 0) + d.piano.rischi.reduce((t, r) => t + r.mancantiMin, 0); };
const autonomi = (f) => Object.values(f).filter((x) => x.autonomo);
const minutiAuto = (f) => autonomi(f).reduce((t, x) => t + x.minuti, 0);

// archivio finto, con ritardo opzionale
function archivio({ ritardo = 0, fallisci = 0 } = {}) {
  const a = { fatti: {}, scritture: 0, daFallire: fallisci };
  a.leggi = () => a.fatti;
  a.scrivi = async (v) => {
    if (ritardo) await new Promise((r) => setTimeout(r, ritardo));
    if (a.daFallire > 0) { a.daFallire--; throw new Error('rete'); }
    a.fatti = v; a.scritture++;
  };
  return a;
}
const dati = { esameId: 'IMMUNOLOGIA', minuti: 60, oggi };
const nuovo = (a, extra = {}) => creaSalvataggioAutonomo({ leggi: a.leggi, scrivi: a.scrivi, ...extra });

test('1 doppio tocco rapido: una sola registrazione e residuo ridotto una volta', async () => {
  const a = archivio(); const s = nuovo(a);
  const prima = residuo({});
  const [r1, r2] = await Promise.all([s.salva(dati), s.salva(dati)]);
  assert.equal(autonomi(a.fatti).length, 1);
  assert.equal(a.scritture, 1);
  assert.deepEqual([r1.stato, r2.stato].sort(), ['in-corso', 'ok']);
  assert.equal(prima - residuo(a.fatti), 60);
});

test('2 richieste simultanee anche con scrittura lenta: una sola registrazione', async () => {
  const a = archivio({ ritardo: 20 }); const s = nuovo(a);
  const prima = residuo({});
  await Promise.all([s.salva(dati), s.salva(dati), s.salva(dati)]);
  assert.equal(autonomi(a.fatti).length, 1);
  assert.equal(prima - residuo(a.fatti), 60);
});

test('3 secondo invio dopo una risposta lenta, con la stessa operazione: nessuna duplicazione', async () => {
  const a = archivio({ ritardo: 20 }); const s = nuovo(a);
  const idOperazione = s.idCorrente();
  const p = s.salva(dati);
  await new Promise((r) => setTimeout(r, 5));
  const durante = await s.salva(dati);                   // mentre il primo è in corso
  assert.equal(durante.stato, 'in-corso');
  await p;
  // anche a livello di logica pura: stesso id ripetuto non aggiunge né altera
  const ripetuto = registraStudioAutonomo(a.fatti, { ...dati, id: idOperazione });
  assert.deepEqual(ripetuto.fatti, a.fatti);
  assert.equal(autonomi(a.fatti).length, 1);
});

test('4 ricaricamento dopo il salvataggio: nessuna duplicazione, il residuo resta ridotto una volta', async () => {
  const a = archivio(); const s = nuovo(a);
  await s.salva(dati);
  const dopoRicarica = JSON.parse(JSON.stringify(a.fatti));      // dati riletti da localStorage
  assert.equal(autonomi(dopoRicarica).length, 1);
  assert.equal(residuo({}) - residuo(dopoRicarica), 60);
});

test('5 nuova apertura del foglio: nuova registrazione distinta, la precedente resta', async () => {
  const a = archivio();
  await nuovo(a).salva(dati);
  const prima = JSON.stringify(a.fatti);
  await nuovo(a).salva({ ...dati, minuti: 30 });                 // foglio riaperto = nuovo controllore
  assert.equal(autonomi(a.fatti).length, 2);
  assert.ok(Object.entries(JSON.parse(prima)).every(([k, v]) => JSON.stringify(a.fatti[k]) === JSON.stringify(v)));
  assert.equal(minutiAuto(a.fatti), 90);
});

test('6 due registrazioni volute nello stesso foglio: entrambe valide', async () => {
  const a = archivio(); const s = nuovo(a);
  const r1 = await s.salva(dati);
  const r2 = await s.salva({ ...dati, minuti: 45 });
  assert.equal(r1.stato, 'ok'); assert.equal(r2.stato, 'ok');
  assert.equal(autonomi(a.fatti).length, 2);
  assert.equal(residuo({}) - residuo(a.fatti), 105);
});

test('7 salvataggio fallito: nessun dato perso, si può riprovare, e il tentativo riuscito conta una volta', async () => {
  const a = archivio({ fallisci: 1 }); const s = nuovo(a);
  const id = s.idCorrente();
  const r1 = await s.salva(dati);
  assert.equal(r1.stato, 'errore');
  assert.equal(autonomi(a.fatti).length, 0);
  assert.equal(s.idCorrente(), id);                              // stessa operazione nel tentativo ripetuto
  const r2 = await s.salva(dati);                                // il pulsante non è rimasto bloccato
  assert.equal(r2.stato, 'ok');
  assert.equal(autonomi(a.fatti).length, 1);
  assert.equal(residuo({}) - residuo(a.fatti), 60);
});

test('7b dati non validi non consumano l’operazione né bloccano', async () => {
  const a = archivio(); const s = nuovo(a);
  assert.equal((await s.salva({ ...dati, minuti: 0 })).stato, 'non-valido');
  assert.equal((await s.salva(dati)).stato, 'ok');
  assert.equal(autonomi(a.fatti).length, 1);
});

test('8 sincronizzazione: il recupero dei dati remoti non duplica', async () => {
  const a = archivio(); const s = nuovo(a);
  await Promise.all([s.salva(dati), s.salva(dati)]);
  const locale = { fatti: a.fatti }; const remoto = { fatti: JSON.parse(JSON.stringify(a.fatti)) };
  const unito = unisciStati({ fatti: {} }, locale, remoto);
  assert.equal(autonomi(unito.fatti).length, 1);
  assert.equal(residuo({}) - residuo(unito.fatti), 60);
  const unito2 = unisciStati({ fatti: a.fatti }, locale, remoto);  // rientro dopo una sincronia già fatta
  assert.equal(autonomi(unito2.fatti).length, 1);
});

test('logica pura: stesso id ripetuto è un no-op, id nuovo aggiunge, le altre voci non cambiano', () => {
  const base = { 'X|manuale': { esameId: 'X', minuti: 10, data: oggi, manuale: true } };
  const r1 = registraStudioAutonomo(base, { ...dati, id: 'op1' });
  const r2 = registraStudioAutonomo(r1.fatti, { ...dati, id: 'op1' });
  assert.deepEqual(r2.fatti, r1.fatti);
  const r3 = registraStudioAutonomo(r2.fatti, { ...dati, id: 'op2' });
  assert.equal(autonomi(r3.fatti).length, 2);
  assert.deepEqual(r3.fatti['X|manuale'], base['X|manuale']);
});

test('1b secondo tocco dopo che il primo è già finito (doppio tocco reale): una sola registrazione', async () => {
  const a = archivio(); let t = 1000; const s = nuovo(a, { adesso: () => t });
  const r1 = await s.salva(dati); t += 120;                       // il secondo tocco arriva 120 ms dopo
  const r2 = await s.salva(dati);
  assert.equal(r1.stato, 'ok'); assert.equal(r2.stato, 'gia');
  assert.equal(autonomi(a.fatti).length, 1);
  assert.equal(residuo({}) - residuo(a.fatti), 60);
});

test('6b stessa registrazione ripetuta di proposito dopo la finestra: è una nuova, valida', async () => {
  const a = archivio(); let t = 1000; const s = nuovo(a, { adesso: () => t });
  await s.salva(dati); t += 5000;
  assert.equal((await s.salva(dati)).stato, 'ok');
  assert.equal(autonomi(a.fatti).length, 2);
  assert.equal(residuo({}) - residuo(a.fatti), 120);
});
