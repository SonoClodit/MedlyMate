import { test } from 'node:test';
import assert from 'node:assert/strict';
import { impostaCheckin, serveCheckin, intervalloEnergia, oreDaEnergia, energiaDaOre, sessioneDaEnergia, modificaGiorno } from '../src/core/giorno.js';
import { minutiLiberi, opzioniDel } from '../src/core/occupazioni.js';
import { collocaStudio } from '../src/core/oggi.js';
import { costruisciStato } from '../src/core/stato.js';

// Check-in del mattino: quanta energia hai e quante ore vuoi studiare oggi. Il piano si adatta subito.
const oggi = '2026-11-25'; // mercoledì
const oreStudio = { 0: 4, 1: 4, 2: 4, 3: 4, 4: 4, 5: 4, 6: 4 };

test('impostaCheckin: energia da 1 a 5, ore a mezz’ore tra 0 e 16, con messaggi chiari', () => {
  assert.deepEqual(impostaCheckin({ eventi: [] }, { energia: 3, ore: 2.5 }), { giorno: { eventi: [], checkin: { energia: 3, ore: 2.5 } }, errore: null });
  assert.equal(impostaCheckin({}, { energia: 0, ore: 2 }).errore, 'Scegli quanta energia hai, da 1 a 5');
  assert.equal(impostaCheckin({}, { energia: 6, ore: 2 }).errore, 'Scegli quanta energia hai, da 1 a 5');
  assert.equal(impostaCheckin({}, { energia: 3, ore: -1 }).errore, 'Le ore vanno da 0 a 16');
  assert.equal(impostaCheckin({}, { energia: 3, ore: 17 }).errore, 'Le ore vanno da 0 a 16');
  assert.equal(impostaCheckin({}, { energia: 3, ore: 1.2 }).errore, 'Indica le ore a passi di mezz’ora');
});

test('serveCheckin: solo se oggi non c’è ancora', () => {
  assert.equal(serveCheckin({}, oggi), true);
  const pg = modificaGiorno({}, oggi, (g) => impostaCheckin(g, { energia: 4, ore: 3 }).giorno);
  assert.equal(serveCheckin(pg, oggi), false);
  assert.equal(serveCheckin(pg, '2026-11-26'), true, 'il giorno dopo si richiede');
});

test('batteria: ogni livello ha una fascia di ore e un valore proposto', () => {
  assert.deepEqual([1, 2, 3, 4, 5].map(intervalloEnergia), [[0, 1.5], [2, 3], [3.5, 5], [5.5, 7], [7.5, 16]]);
  assert.deepEqual([1, 2, 3, 4, 5].map(oreDaEnergia), [1, 2.5, 4, 6, 8]);
  for (const n of [1, 2, 3, 4, 5]) {
    const [da, a] = intervalloEnergia(n);
    assert.ok(oreDaEnergia(n) >= da && oreDaEnergia(n) <= a);
  }
});

test('energiaDaOre: le ore fuori dalla fascia spostano la batteria sul livello giusto', () => {
  assert.equal(energiaDaOre(0), 1);
  assert.equal(energiaDaOre(1.5), 1);
  assert.equal(energiaDaOre(2), 2);
  assert.equal(energiaDaOre(3), 2);
  assert.equal(energiaDaOre(3.5), 3);
  assert.equal(energiaDaOre(5), 3);
  assert.equal(energiaDaOre(5.5), 4);
  assert.equal(energiaDaOre(7), 4);
  assert.equal(energiaDaOre(7.5), 5);
  assert.equal(energiaDaOre(16), 5);
  // dentro la fascia la batteria resta quella scelta
  for (let o = 0; o <= 16; o += 0.5) { const n = energiaDaOre(o); const [da, a] = intervalloEnergia(n); assert.ok(o >= da && o <= a, String(o)); }
});

test('sessioneDaEnergia: sessioni più corte con poca energia', () => {
  assert.deepEqual([1, 2, 3, 4, 5].map(sessioneDaEnergia), [45, 45, 60, 120, 240]);
});

test('minutiLiberi: le ore del check-in sostituiscono quelle abituali di oggi, solo oggi', () => {
  const perGiorno = modificaGiorno({}, oggi, (g) => impostaCheckin(g, { energia: 2, ore: 2 }).giorno);
  assert.equal(minutiLiberi(oggi, oreStudio, [], { perGiorno }), 120);
  assert.equal(minutiLiberi('2026-11-26', oreStudio, [], { perGiorno }), 240);
  const tanto = modificaGiorno({}, oggi, (g) => impostaCheckin(g, { energia: 5, ore: 8 }).giorno);
  assert.equal(minutiLiberi(oggi, oreStudio, [], { perGiorno: tanto }), 480, 'si può anche studiare di più');
  const zero = modificaGiorno({}, oggi, (g) => impostaCheckin(g, { energia: 1, ore: 0 }).giorno);
  assert.equal(minutiLiberi(oggi, oreStudio, [], { perGiorno: zero }), 0, 'giornata di riposo');
});

test('collocaStudio: con poca energia sessioni da 45 minuti', () => {
  const perGiorno = modificaGiorno({}, oggi, (g) => impostaCheckin(g, { energia: 1, ore: 2 }).giorno);
  const r = collocaStudio({ occupazioni: [], attivita: [{ id: 's', minuti: 120 }], opzioni: opzioniDel(oggi, { perGiorno }) });
  assert.deepEqual(r.pezzi.map((p) => p.aMin - p.daMin), [45, 45, 30]); // con poca energia blocchi da 45 al massimo, nessuna pausa programmata
  assert.equal(r.pause, undefined);
});

test('piano: meno ore oggi, il resto passa ai giorni dopo; il fabbisogno non cambia', () => {
  const piani = [{ corso: 'medicina', anno: 2, nome: 'IMMUNOLOGIA', cfu: 5, tipo: 'misto', semestre: 2 }];
  const appelli = { IMMUNOLOGIA: { appelli: ['2026-12-28'], scelto: '2026-12-28' } }; // ritmo sufficiente: l'esame è già nel piano di oggi
  const conCheckin = (pg) => costruisciStato({ oggi, piani, corso: 'medicina', anno: 2, appelli, liberi: (d) => minutiLiberi(d, oreStudio, [], { perGiorno: pg }) });
  const normale = conCheckin({});
  const stanco = conCheckin(modificaGiorno({}, oggi, (g) => impostaCheckin(g, { energia: 1, ore: 1 }).giorno));
  const oggiMin = (s) => s.piano.blocchi.filter((b) => b.data === oggi).reduce((t, b) => t + b.minuti, 0);
  // il richiamo (30 min) è fuori dalle ore dell'esame: non si somma come studio
  const totale = (s) => s.piano.blocchi.filter((b) => b.tipo !== 'richiamo').reduce((t, b) => t + b.minuti, 0);
  assert.ok(oggiMin(stanco) <= 60);
  assert.ok(oggiMin(normale) > oggiMin(stanco));
  assert.equal(totale(stanco), totale(normale), 'le ore totali restano quelle');
});
