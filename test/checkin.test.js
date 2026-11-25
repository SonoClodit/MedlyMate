import { test } from 'node:test';
import assert from 'node:assert/strict';
import { impostaCheckin, serveCheckin, oreProposte, sessioneDaEnergia, modificaGiorno } from '../src/core/giorno.js';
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

test('oreProposte: dalle ore abituali secondo l’energia, a mezz’ore', () => {
  assert.equal(oreProposte(1, 4), 2);
  assert.equal(oreProposte(2, 4), 3);
  assert.equal(oreProposte(3, 4), 4);
  assert.equal(oreProposte(4, 4), 4);
  assert.equal(oreProposte(5, 4), 5);
  assert.equal(oreProposte(5, 15), 16, 'mai oltre 16');
  assert.equal(oreProposte(2, 3.5), 2.5);
});

test('sessioneDaEnergia: sessioni più corte con poca energia', () => {
  assert.deepEqual([1, 2, 3, 4, 5].map(sessioneDaEnergia), [45, 45, 60, 90, 90]);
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
  assert.deepEqual(r.pezzi.map((p) => p.aMin - p.daMin), [45, 45, 30]);
  assert.equal(r.pause.length, 2);
});

test('piano: meno ore oggi, il resto passa ai giorni dopo; il fabbisogno non cambia', () => {
  const piani = [{ corso: 'medicina', anno: 2, nome: 'IMMUNOLOGIA', cfu: 5, tipo: 'misto', semestre: 2 }];
  const appelli = { IMMUNOLOGIA: { appelli: ['2026-12-20'], scelto: '2026-12-20' } };
  const conCheckin = (pg) => costruisciStato({ oggi, piani, corso: 'medicina', anno: 2, appelli, liberi: (d) => minutiLiberi(d, oreStudio, [], { perGiorno: pg }) });
  const normale = conCheckin({});
  const stanco = conCheckin(modificaGiorno({}, oggi, (g) => impostaCheckin(g, { energia: 1, ore: 1 }).giorno));
  const oggiMin = (s) => s.piano.blocchi.filter((b) => b.data === oggi).reduce((t, b) => t + b.minuti, 0);
  const totale = (s) => s.piano.blocchi.reduce((t, b) => t + b.minuti, 0);
  assert.ok(oggiMin(stanco) <= 60);
  assert.ok(oggiMin(normale) > oggiMin(stanco));
  assert.equal(totale(stanco), totale(normale), 'le ore totali restano quelle');
});
