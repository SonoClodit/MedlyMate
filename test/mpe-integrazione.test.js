import { test } from 'node:test';
import assert from 'node:assert/strict';
import { esamiDelPiano, costruisciStato } from '../src/core/stato.js';
import { calcolaGiornata } from '../src/core/calcolo.js';
import { registraEsito } from '../src/core/esiti.js';
import { stimaMpe, VERSIONE_MPE } from '../src/core/mpe/index.js';
import { profiloDaImpostazioni, minutiStudiati } from '../src/core/mpe/personale.js';
import piani from '../src/data/piani.json' with { type: 'json' };

const oggi = '2026-11-29';
const liberi = () => 240;
const appelli = { BIOCHIMICA: { appelli: ['2027-02-15'], scelto: '2027-02-15' } };

test('il piano usa le ore del MPE: fabbisogno = ore consigliate, con la stima attaccata all’esame', () => {
  const e = esamiDelPiano({ piani, corso: 'medicina', anno: 1, appelli }).find((x) => x.id === 'BIOCHIMICA');
  const s = stimaMpe({ corso: 'medicina', anno: 1, nome: 'BIOCHIMICA', cfu: 7 });
  assert.equal(e.orePerCfu, s.orePerCfu);
  assert.equal(e.stima.versione, VERSIONE_MPE);
  const stato = costruisciStato({ oggi, piani, corso: 'medicina', anno: 1, appelli, liberi });
  const b = stato.esami.find((x) => x.id === 'BIOCHIMICA');
  assert.equal(b.fabbisognoMin, Math.round(s.ore.consigliate * 60));
});

test('esami a moduli separati: la somma dei gruppi è uguale all’esame intero (niente ore in doppio)', () => {
  const intero = { stima: stimaMpe({ corso: 'medicina', anno: 1, nome: 'GENETICA MEDICA E BIOLOGIA MOLECOLARE', cfu: 7 }) };
  const stato = costruisciStato({ oggi, piani, corso: 'medicina', anno: 1, appelli: {}, liberi });
  const tot = stato.esami.filter((x) => (x.gruppo ?? x.id) === 'GENETICA MEDICA E BIOLOGIA MOLECOLARE').reduce((t, x) => t + x.fabbisognoMin, 0);
  assert.equal(tot, Math.round(intero.stima.ore.consigliate * 60));
});

test('fattore personale nel piano: tutte le ore dell’esame crescono nella stessa proporzione', () => {
  const base = costruisciStato({ oggi, piani, corso: 'medicina', anno: 1, appelli, liberi }).esami.find((x) => x.id === 'BIOCHIMICA');
  const piu = costruisciStato({ oggi, piani, corso: 'medicina', anno: 1, appelli, liberi, fattore: 1.2 }).esami.find((x) => x.id === 'BIOCHIMICA');
  assert.ok(Math.abs(piu.fabbisognoMin / base.fabbisognoMin - 1.2) < 0.01);
});

test('esito con la stima del momento: versione, ore consigliate e ore fatte restano tracciabili', () => {
  const r = registraEsito({}, 'medicina|1', 'BIOCHIMICA', { data: '2027-02-15', esito: 'superato', voto: 29, stima: { versione: VERSIONE_MPE, oreConsigliate: 155, oreFatte: 140 } });
  const v = r.imp.esiti['medicina|1|BIOCHIMICA'][0];
  assert.deepEqual(v.stima, { versione: VERSIONE_MPE, oreConsigliate: 155, oreFatte: 140 });
});

test('minuti studiati per un esame: piano, Focus e ore a mano insieme, ognuno una volta sola, anche i moduli', () => {
  const fatti = {
    'BIOCHIMICA|2026-11-20#0': { esameId: 'BIOCHIMICA', minuti: 60 },
    'BIOCHIMICA|focus|s1|0': { esameId: 'BIOCHIMICA', minuti: 45 },
    'manuale|BIOCHIMICA': { esameId: 'BIOCHIMICA', minuti: 600, manuale: true },
    'GEN|x': { esameId: 'GENETICA MEDICA E BIOLOGIA MOLECOLARE › Genetica medica', minuti: 30 },
    'altro': { esameId: 'FISICA', minuti: 99 },
  };
  assert.equal(minutiStudiati(fatti, 'BIOCHIMICA'), 705);
  assert.equal(minutiStudiati(fatti, 'GENETICA MEDICA E BIOLOGIA MOLECOLARE'), 30);
  // la stessa sessione sincronizzata due volte ha lo stesso id: è una voce sola
  assert.equal(minutiStudiati({ ...fatti, 'BIOCHIMICA|focus|s1|0': { esameId: 'BIOCHIMICA', minuti: 45 } }, 'BIOCHIMICA'), 705);
});

test('profilo dalle impostazioni: usa la stima registrata con l’esito; senza esiti fattore 1', () => {
  assert.equal(profiloDaImpostazioni({ imp: {}, piani, fatti: {} }).fattore, 1);
  const imp = { esiti: {
    'medicina|1|BIOCHIMICA': [{ data: '2026-02-15', esito: 'superato', voto: 24, stima: { versione: VERSIONE_MPE, oreConsigliate: 100, oreFatte: 200 } }],
    'medicina|1|FISICA': [{ data: '2026-02-20', esito: 'superato', voto: 22, stima: { versione: VERSIONE_MPE, oreConsigliate: 100, oreFatte: 180 } }],
  } };
  const p = profiloDaImpostazioni({ imp, piani, fatti: {} });
  assert.equal(p.n, 2);
  assert.ok(p.fattore > 1.1 && p.fattore <= 1.5);
});

test('profilo senza stima registrata: ricalcola le ore consigliate e prende le ore fatte dall’app', () => {
  const imp = { esiti: { 'medicina|1|BIOCHIMICA': [{ data: '2026-02-15', esito: 'superato', voto: 30, lode: true }] } };
  const s = stimaMpe({ corso: 'medicina', anno: 1, nome: 'BIOCHIMICA', cfu: 7 });
  const fatti = { 'manuale|BIOCHIMICA': { esameId: 'BIOCHIMICA', minuti: Math.round(s.ore.consigliate * 0.7 * 60) } };
  const p = profiloDaImpostazioni({ imp, piani, fatti });
  assert.equal(p.n, 1);
  assert.ok(p.fattore < 1, 'con 30 e lode e meno ore il fattore scende, poco');
});

test('calcolaGiornata applica il profilo personale al piano', () => {
  const imp0 = { corso: 'medicina', anno: 1, oreStudio: Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((d) => [d, 4])) };
  const esiti = { 'medicina|1|FISICA': [{ data: '2026-02-20', esito: 'superato', voto: 22, stima: { versione: VERSIONE_MPE, oreConsigliate: 100, oreFatte: 250 } }],
    'medicina|1|CHIMICA E PROPEDEUTICA BIOCHIMICA': [{ data: '2026-02-21', esito: 'superato', voto: 22, stima: { versione: VERSIONE_MPE, oreConsigliate: 100, oreFatte: 250 } }] };
  const a = calcolaGiornata({ oggi, imp: imp0, piani, appelli, chiave: 'medicina|1' }).esami.find((x) => x.id === 'BIOCHIMICA');
  const b = calcolaGiornata({ oggi, imp: { ...imp0, esiti }, piani, appelli, chiave: 'medicina|1' }).esami.find((x) => x.id === 'BIOCHIMICA');
  assert.ok(b.fabbisognoMin > a.fabbisognoMin);
  assert.ok(b.fattore > 1);
});

test('riepilogo degli esami: porta la stima e le ore già studiate vere (anche oltre il consigliato)', async () => {
  const { riepilogoEsami } = await import('../src/core/esami.js');
  const stato = costruisciStato({ oggi, piani, corso: 'medicina', anno: 1, appelli, liberi });
  const r = riepilogoEsami({ esami: stato.esami, oggi, liberi, fattiMin: { BIOCHIMICA: 99999 }, piano: stato.piano }).find((x) => x.id === 'BIOCHIMICA');
  assert.equal(r.stima.versione, VERSIONE_MPE);
  assert.equal(r.studiateMin, 99999);
  assert.ok(r.fattiMin <= r.fabbisognoMin, 'per il piano le ore fatte restano entro il fabbisogno');
});
