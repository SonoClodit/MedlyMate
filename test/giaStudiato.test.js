import { test } from 'node:test';
import assert from 'node:assert/strict';
import { impostaGiaStudiato, giaStudiato, idGiaStudiato } from '../src/core/giorno.js';
import { costruisciStato } from '../src/core/stato.js';
import { fabbisognoMin } from '../src/core/carico.js';
import { stimaMpe } from '../src/core/mpe/index.js';
const fabbMpe = (corso, anno, nome, cfu, cfuPratici = 0) => Math.round(stimaMpe({ corso, anno, nome, cfu, cfuPratici }).ore.consigliate * 60);

// "Hai già studiato per questo esame?": ore inserite a mano, che contano come studio fatto prima di oggi.
const oggi = '2026-11-25';
const piani = [{ corso: 'medicina', anno: 2, nome: 'IMMUNOLOGIA', cfu: 5, tipo: 'misto', semestre: 2 }];
const appelli = { IMMUNOLOGIA: { appelli: ['2027-01-15'], scelto: '2027-01-15' } };

test('impostaGiaStudiato: una sola voce per esame, in minuti, datata ieri; zero la toglie', () => {
  const r = impostaGiaStudiato({}, 'IMMUNOLOGIA', 10, oggi);
  assert.equal(r.errore, null);
  assert.deepEqual(r.fatti[idGiaStudiato('IMMUNOLOGIA')], { esameId: 'IMMUNOLOGIA', minuti: 600, data: '2026-11-24', manuale: true });
  const cambiata = impostaGiaStudiato(r.fatti, 'IMMUNOLOGIA', 12.5, oggi).fatti;
  assert.equal(Object.keys(cambiata).length, 1, 'si sostituisce, non si somma');
  assert.equal(giaStudiato(cambiata, 'IMMUNOLOGIA'), 750);
  assert.deepEqual(impostaGiaStudiato(cambiata, 'IMMUNOLOGIA', 0, oggi).fatti, {});
  const altri = { x: { esameId: 'IMMUNOLOGIA', minuti: 90, data: '2026-11-20' } };
  assert.deepEqual(impostaGiaStudiato(altri, 'IMMUNOLOGIA', 2, oggi).fatti.x, altri.x, 'il resto dello studio non si tocca');
});

test('impostaGiaStudiato: controlli con messaggi chiari', () => {
  assert.equal(impostaGiaStudiato({}, 'IMMUNOLOGIA', NaN, oggi).errore, 'Scrivi un numero di ore');
  assert.equal(impostaGiaStudiato({}, 'IMMUNOLOGIA', -1, oggi).errore, 'Le ore non possono essere negative');
  assert.equal(impostaGiaStudiato({}, 'IMMUNOLOGIA', 1.3, oggi).errore, 'Indica le ore a passi di mezz’ora');
  assert.equal(impostaGiaStudiato({}, 'IMMUNOLOGIA', 1001, oggi).errore, 'Al massimo 1000 ore');
});

test('le ore già studiate riducono quello che resta da pianificare, il fabbisogno resta lo stesso', () => {
  const liberi = () => 240;
  const senza = costruisciStato({ oggi, piani, corso: 'medicina', anno: 2, appelli, liberi });
  const { fatti } = impostaGiaStudiato({}, 'IMMUNOLOGIA', 20, oggi);
  const con = costruisciStato({ oggi, piani, corso: 'medicina', anno: 2, appelli, liberi, fatti });
  // il richiamo (30 min) è fuori dalle ore dell'esame: non si somma come studio
  const pianificati = (s) => s.piano.blocchi.filter((b) => b.tipo !== 'ripasso' && b.tipo !== 'prova' && b.tipo !== 'richiamo').reduce((t, b) => t + b.minuti - (b.arrotondatoMin ?? 0), 0); // l'arrotondamento al minimo non è ore necessarie
  assert.equal(con.fattiMin.IMMUNOLOGIA, 1200);
  assert.equal(pianificati(senza) - pianificati(con), 1200);
  assert.equal(pianificati(con) + 1200, fabbMpe('medicina', 2, 'IMMUNOLOGIA', 5));
});
