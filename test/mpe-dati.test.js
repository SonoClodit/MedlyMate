import { test } from 'node:test';
import assert from 'node:assert/strict';
import { quantilePesato, medianaPesata, madPesata, spearman } from '../src/core/mpe/statistica.js';
import { normalizzaRisposta, regimeDi } from '../src/core/mpe/osservazioni.js';
import { classificaModalita, attivitaPer, studioUfficialePerCfu } from '../src/core/mpe/modalita.js';

// --- statistica robusta, con pesi ---
test('quantile e mediana pesati: con pesi uguali sono quelli soliti', () => {
  assert.equal(medianaPesata([3, 1, 2]), 2);
  assert.equal(medianaPesata([1, 2, 3, 4]), 2.5);
  assert.equal(quantilePesato([1, 2, 3, 4, 5], null, 0), 1);
  assert.equal(quantilePesato([1, 2, 3, 4, 5], null, 1), 5);
  assert.equal(quantilePesato([1, 2, 3, 4, 5], null, 0.5), 3);
});

test('quantile pesato: un peso più alto sposta la mediana verso quel valore', () => {
  assert.ok(medianaPesata([1, 10], [1, 3]) > 5);
  assert.ok(medianaPesata([1, 10], [3, 1]) < 5);
});

test('MAD: dispersione robusta, un valore estremo non la fa esplodere', () => {
  const base = madPesata([10, 11, 12, 13, 14]);
  const conEstremo = madPesata([10, 11, 12, 13, 400]);
  assert.ok(Math.abs(base - conEstremo) < 1e-9 || conEstremo < base * 1.6);
});

test('spearman: monotona crescente 1, decrescente -1, troppo pochi dati null', () => {
  assert.equal(spearman([1, 2, 3, 4], [10, 20, 30, 40]), 1);
  assert.equal(spearman([1, 2, 3, 4], [4, 3, 2, 1]), -1);
  assert.equal(spearman([1, 2], [1, 2]), null);
});

// --- risposte del questionario: esiti distinti, idoneità non è un 30 ---
const r = (x) => normalizzaRisposta({ esame: 'BIOLOGIA', cfu: 6, immatricolazione: '2025/26', ...x });

test('esame non sostenuto: nessuna osservazione (anche se ha scritto 1 ora)', () => {
  assert.equal(r({ dato: 'No', ore: '1', qualita: 'Stima a occhio', tentativi: '1', voto: 'Preferisco non dirlo' }).esito, 'non-sostenuto');
  assert.equal(r({ dato: 'No', ore: '0', qualita: 'Non pertinente', tentativi: 'Non pertinente', voto: 'Non pertinente' }).esito, 'non-sostenuto');
});

test('esame sostenuto ma non superato: resta un dato a parte', () => {
  const o = r({ dato: 'No', ore: '1', qualita: 'Contate (app, diario, timer)', tentativi: 'Non ancora superato', voto: 'Non ancora superato' });
  assert.equal(o.esito, 'non-superato');
  assert.equal(o.voto, null);
  assert.equal(o.qualita, 'contate');
});

test('voto numerico, 30 e lode, idoneità e voto non dichiarato', () => {
  const v = r({ dato: 'Sì, superato', ore: '120', qualita: 'Stima a occhio', settimane: '2', tentativi: '1', voto: '27' });
  assert.deepEqual([v.esito, v.voto, v.lode, v.idoneita, v.ore, v.qualita, v.settimane, v.tentativi], ['superato', 27, false, false, 120, 'occhio', 2, 1]);
  const l = r({ dato: 'Sì, superato', ore: '40', qualita: 'Stima abbastanza precisa', tentativi: '1', voto: '30 e lode' });
  assert.deepEqual([l.voto, l.lode, l.qualita], [30, true, 'precisa']);
  const i = r({ dato: 'Sì, superato', ore: '2', qualita: 'Stima a occhio', tentativi: '1', voto: 'Idoneità' });
  assert.deepEqual([i.voto, i.idoneita], [null, true], 'un’idoneità non è un 30');
  const n = r({ dato: 'Sì, superato', ore: '50', qualita: 'Stima a occhio', tentativi: '1', voto: 'Preferisco non dirlo' });
  assert.deepEqual([n.esito, n.voto], ['superato', null]);
});

test('ore senza valore: "Non pertinente" come affidabilità le rende inutilizzabili', () => {
  const o = r({ dato: 'Sì, superato', ore: '0', qualita: 'Non pertinente', tentativi: '1', voto: '20' });
  assert.equal(o.ore, null);
  assert.equal(r({ dato: 'Sì, superato', ore: '20 ', qualita: 'Stima a occhio', tentativi: '1', voto: '30' }).ore, 20, 'spazi tolti');
});

test('regime didattico: semestre filtro solo per Biologia, Chimica e Fisica dalla coorte 2025/26', () => {
  assert.equal(regimeDi('BIOLOGIA', '2025/26'), 'semestre-filtro');
  assert.equal(regimeDi('FISICA', '2024/25'), 'pre-filtro');
  assert.equal(regimeDi('CHIMICA E PROPEDEUTICA BIOCHIMICA', '2025/26'), 'semestre-filtro');
  assert.equal(regimeDi('BIOCHIMICA', '2025/26'), 'unico');
  assert.equal(regimeDi('BIOCHIMICA', '2024/25'), 'unico');
});

// --- modalità d'esame dal testo ufficiale della verifica ---
test('modalità: classificata dal testo della scheda, non dal campo generico', () => {
  assert.equal(classificaModalita('La verifica avverrà attraverso una PROVA ORALE, con almeno 3 domande a risposta aperta'), 'orale');
  assert.equal(classificaModalita('Test scritto composto da 33 domande a scelta multipla da completarsi in 33 minuti'), 'scritto-multipla');
  assert.equal(classificaModalita('prova scritta con domande a scelta multipla, domande aperte a risposta breve'), 'scritto-misto');
  assert.equal(classificaModalita('esame scritto con domande aperte'), 'scritto-aperta');
  assert.equal(classificaModalita('Prova scritta a quiz seguita da un colloquio orale'), 'scritto-orale');
  assert.equal(classificaModalita('Esame pratico: valutazione degli items descritti nel Vademecum Tirocini'), 'pratico');
  assert.equal(classificaModalita('https://www.mur.gov.it/sites/default/files/2025-06/Decreto%20MInisteriale%20n.%20418%20Allegato%202.pdf'), 'quiz-nazionale');
  assert.equal(classificaModalita(''), null, 'senza testo: non classificabile, non si indovina');
});

test('attività consigliate: somma 100, un orale ha l’esposizione, uno scritto le simulazioni', () => {
  for (const m of ['orale', 'scritto-multipla', 'scritto-aperta', 'scritto-misto', 'scritto-orale', 'pratico', 'quiz-nazionale', null]) {
    const a = attivitaPer(m);
    assert.equal(a.reduce((t, x) => t + x.quota, 0), 100, String(m));
  }
  assert.ok(attivitaPer('orale').some((x) => x.id === 'esposizione'));
  assert.ok(!attivitaPer('scritto-multipla').some((x) => x.id === 'esposizione'));
  assert.ok(attivitaPer('scritto-multipla').some((x) => x.id === 'simulazioni'));
});

test('studio individuale previsto dal regolamento: 25 h per CFU meno le ore di didattica', () => {
  assert.equal(studioUfficialePerCfu({ cfu: 6, ore: { LEZ: 72 } }), 13);
  assert.equal(studioUfficialePerCfu({ cfu: 1, ore: { TIR: 25 } }), 0);
  assert.equal(studioUfficialePerCfu({ cfu: 3, ore: {} }), null, 'senza ore ufficiali non si inventa');
});
