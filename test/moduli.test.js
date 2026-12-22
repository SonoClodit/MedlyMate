import { test } from 'node:test';
import assert from 'node:assert/strict';
import { idModulo, esamiDelPiano, ripartisciFatti, costruisciStato } from '../src/core/stato.js';
import { gruppiModuli, idGruppo, unisciModuli, separaGruppo, appelliDopoUnione } from '../src/core/moduli.js';
import { fabbisognoMin } from '../src/core/carico.js';
import pianiVeri from '../src/data/piani.json' with { type: 'json' };
import { stimaMpe } from '../src/core/mpe/index.js';
const fabbMpe = (corso, anno, nome, cfu, cfuPratici = 0) => Math.round(stimaMpe({ corso, anno, nome, cfu, cfuPratici }).ore.consigliate * 60);

// I moduli vengono dal piano di studi ufficiale; lo studente può solo unire quelli che si fanno lo stesso giorno.
const ANA = 'C.I. ANATOMIA UMANA';
const piani = [
  { corso: 'medicina', anno: 2, nome: ANA, cfu: 13, tipo: 'mnemonico', semestre: 1,
    moduli: [{ nome: 'Anatomia umana', cfu: 8 }, { nome: 'Anatomia di superficie', cfu: 2 }, { nome: 'Neuroanatomia', cfu: 3 }] },
  { corso: 'medicina', anno: 2, nome: 'IMMUNOLOGIA', cfu: 5, tipo: 'misto', semestre: 2 },
];
const esame = piani[0];
const oggi = '2026-11-24';
const liberi = () => 240;
const N = (...x) => idModulo(ANA, x.join(' + '));

test('piano ufficiale: ogni insegnamento con moduli ha la somma dei CFU uguale a quella dell’esame', () => {
  for (const e of pianiVeri.filter((x) => x.moduli)) {
    assert.ok(e.moduli.length >= 2, e.nome);
    assert.equal(e.moduli.reduce((t, m) => t + m.cfu, 0), e.cfu, `${e.corso} ${e.anno} ${e.nome}`);
    assert.equal(new Set(e.moduli.map((m) => m.nome)).size, e.moduli.length, `nomi ripetuti in ${e.nome}`);
  }
  for (const e of pianiVeri) assert.ok([1, 2, 'annuale'].includes(e.semestre), `semestre di ${e.corso} ${e.anno} ${e.nome}`);
});

test('gruppiModuli: senza scelte ogni modulo è un esame a sé', () => {
  assert.deepEqual(gruppiModuli(esame, undefined), [['Anatomia umana'], ['Anatomia di superficie'], ['Neuroanatomia']]);
  assert.deepEqual(gruppiModuli(piani[1], undefined), null, 'senza moduli: nessun gruppo');
});

test('gruppiModuli: chi aveva già un appello per l’esame intero lo ritrova unito (nessun appello perso)', () => {
  const appelli = { [ANA]: { appelli: ['2027-01-12'], scelto: '2027-01-12' } };
  assert.deepEqual(gruppiModuli(esame, undefined, appelli), [['Anatomia umana', 'Anatomia di superficie', 'Neuroanatomia']]);
});

test('gruppiModuli: scelte salvate valide; quelle vecchie o incomplete tornano ai moduli separati', () => {
  const g = [['Anatomia umana', 'Neuroanatomia'], ['Anatomia di superficie']];
  assert.deepEqual(gruppiModuli(esame, g), g);
  const separati = [['Anatomia umana'], ['Anatomia di superficie'], ['Neuroanatomia']];
  assert.deepEqual(gruppiModuli(esame, [{ nome: 'A', cfu: 5 }, { nome: 'B', cfu: 8 }]), separati, 'formato vecchio con nomi scritti a mano');
  assert.deepEqual(gruppiModuli(esame, [['Anatomia umana']]), separati, 'manca un modulo');
  assert.deepEqual(gruppiModuli(esame, [['Anatomia umana', 'Neuroanatomia'], ['Neuroanatomia', 'Anatomia di superficie']]), separati, 'un modulo due volte');
  assert.deepEqual(gruppiModuli(esame, [['Anatomia umana'], ['Anatomia di superficie'], ['Neuroanatomia'], ['Inventato']]), separati, 'modulo che non esiste');
});

test('unisciModuli e separaGruppo', () => {
  const sep = gruppiModuli(esame, undefined);
  assert.deepEqual(unisciModuli(sep, [0, 2]), [['Anatomia umana', 'Neuroanatomia'], ['Anatomia di superficie']]);
  assert.deepEqual(unisciModuli(sep, [2, 1]), [['Anatomia umana'], ['Anatomia di superficie', 'Neuroanatomia']], 'in ordine di piano');
  assert.deepEqual(unisciModuli(sep, [1]), sep, 'con un solo gruppo non cambia nulla');
  const uniti = unisciModuli(sep, [0, 1, 2]);
  assert.deepEqual(uniti, [['Anatomia umana', 'Anatomia di superficie', 'Neuroanatomia']]);
  assert.deepEqual(separaGruppo(uniti, 0), sep);
  assert.deepEqual(separaGruppo([['Anatomia umana', 'Neuroanatomia'], ['Anatomia di superficie']], 0), [['Anatomia umana'], ['Neuroanatomia'], ['Anatomia di superficie']]);
});

test('idGruppo: tutti i moduli insieme = l’esame intero, come prima', () => {
  assert.equal(idGruppo(esame, ['Anatomia umana', 'Anatomia di superficie', 'Neuroanatomia']), ANA);
  assert.equal(idGruppo(esame, ['Neuroanatomia']), idModulo(ANA, 'Neuroanatomia'));
  assert.equal(idGruppo(esame, ['Anatomia umana', 'Neuroanatomia']), N('Anatomia umana', 'Neuroanatomia'));
});

test('esamiDelPiano: un esame per gruppo, CFU sommati, il fabbisogno totale non cambia mai', () => {
  const tot = fabbMpe('medicina', 2, ANA, 13); // ore del MPE per l'insegnamento intero
  for (const g of [undefined, [['Anatomia umana', 'Neuroanatomia'], ['Anatomia di superficie']], [['Anatomia umana', 'Anatomia di superficie', 'Neuroanatomia']]]) {
    const e = esamiDelPiano({ piani, corso: 'medicina', anno: 2, appelli: {}, moduli: g ? { [ANA]: g } : {} });
    const parti = e.filter((x) => x.id !== 'IMMUNOLOGIA');
    assert.equal(parti.reduce((t, x) => t + x.cfu, 0), 13);
    assert.equal(parti.reduce((t, x) => t + x.fabbisognoMin, 0), tot);
    assert.ok(parti.every((x) => x.tipo === 'mnemonico'));
  }
  const e = esamiDelPiano({ piani, corso: 'medicina', anno: 2, appelli: {}, moduli: { [ANA]: [['Anatomia umana', 'Neuroanatomia'], ['Anatomia di superficie']] } });
  assert.deepEqual(e.map((x) => [x.id, x.nome, x.cfu, x.gruppo, x.moduli]), [
    [N('Anatomia umana', 'Neuroanatomia'), 'Anatomia umana + Neuroanatomia', 11, ANA, ['Anatomia umana', 'Neuroanatomia']],
    [idModulo(ANA, 'Anatomia di superficie'), 'Anatomia di superficie', 2, ANA, ['Anatomia di superficie']],
    ['IMMUNOLOGIA', 'IMMUNOLOGIA', 5, null, undefined],
  ]);
  const interi = esamiDelPiano({ piani, corso: 'medicina', anno: 2, appelli: {}, moduli: { [ANA]: [['Anatomia umana', 'Anatomia di superficie', 'Neuroanatomia']] } });
  assert.deepEqual([interi[0].id, interi[0].nome, interi[0].cfu, interi[0].gruppo], [ANA, ANA, 13, null]);
});

test('appelli: ogni gruppo i suoi; unendo, il gruppo nuovo eredita il primo appello già inserito', () => {
  const appelli = { [idModulo(ANA, 'Neuroanatomia')]: { appelli: ['2027-01-12'], scelto: '2027-01-12' } };
  const e = esamiDelPiano({ piani, corso: 'medicina', anno: 2, appelli, moduli: {} });
  assert.equal(e.find((x) => x.id === idModulo(ANA, 'Neuroanatomia')).data, '2027-01-12');
  assert.equal(e.find((x) => x.id === idModulo(ANA, 'Anatomia umana')).data, null);
  const vecchi = [idModulo(ANA, 'Anatomia umana'), idModulo(ANA, 'Neuroanatomia')];
  const dopo = appelliDopoUnione(appelli, vecchi, N('Anatomia umana', 'Neuroanatomia'));
  assert.deepEqual(dopo[N('Anatomia umana', 'Neuroanatomia')], { appelli: ['2027-01-12'], scelto: '2027-01-12' });
  assert.ok(dopo[idModulo(ANA, 'Neuroanatomia')], 'quelli vecchi restano: separando di nuovo si ritrovano');
  const giaSuo = { ...appelli, [ANA]: { appelli: ['2027-03-01'], scelto: null } };
  assert.deepEqual(appelliDopoUnione(giaSuo, vecchi, ANA)[ANA], { appelli: ['2027-03-01'], scelto: null }, 'se il gruppo ha già appelli non si toccano');
});

test('ripartisciFatti: le ore seguono i moduli quando si uniscono o si separano; il totale non cambia', () => {
  const separati = esamiDelPiano({ piani, corso: 'medicina', anno: 2, appelli: {}, moduli: {} });
  // esame intero → moduli separati, per CFU
  assert.deepEqual(ripartisciFatti({ [ANA]: 1300, IMMUNOLOGIA: 60 }, separati), {
    [idModulo(ANA, 'Anatomia umana')]: 800, [idModulo(ANA, 'Anatomia di superficie')]: 200, [idModulo(ANA, 'Neuroanatomia')]: 300, IMMUNOLOGIA: 60,
  });
  const r = ripartisciFatti({ [ANA]: 101 }, separati);
  assert.equal(Object.values(r).reduce((t, x) => t + x, 0), 101, 'resti: nessun minuto perso');
  // gruppo unito → solo ai moduli di quel gruppo
  assert.deepEqual(ripartisciFatti({ [N('Anatomia umana', 'Neuroanatomia')]: 110 }, separati), {
    [idModulo(ANA, 'Anatomia umana')]: 80, [idModulo(ANA, 'Neuroanatomia')]: 30,
  });
  // modulo separato → al gruppo che ora lo contiene
  const uniti = esamiDelPiano({ piani, corso: 'medicina', anno: 2, appelli: {}, moduli: { [ANA]: [['Anatomia umana', 'Neuroanatomia'], ['Anatomia di superficie']] } });
  assert.deepEqual(ripartisciFatti({ [idModulo(ANA, 'Neuroanatomia')]: 90, [idModulo(ANA, 'Anatomia di superficie')]: 30 }, uniti), {
    [N('Anatomia umana', 'Neuroanatomia')]: 90, [idModulo(ANA, 'Anatomia di superficie')]: 30,
  });
  // tutto unito → all'esame intero
  const interi = esamiDelPiano({ piani, corso: 'medicina', anno: 2, appelli: {}, moduli: { [ANA]: [['Anatomia umana', 'Anatomia di superficie', 'Neuroanatomia']] } });
  assert.deepEqual(ripartisciFatti({ [idModulo(ANA, 'Neuroanatomia')]: 90, [N('Anatomia umana', 'Anatomia di superficie')]: 30 }, interi), { [ANA]: 120 });
  // moduli scritti a mano con la versione precedente: le ore restano sull'insegnamento, divise per CFU
  const r2 = ripartisciFatti({ [idModulo(ANA, 'Parte scritta a mano')]: 130 }, separati);
  assert.equal(Object.values(r2).reduce((t, x) => t + x, 0), 130);
});

test('costruisciStato con moduli: quantità giuste per ogni gruppo nel piano', () => {
  const g = [['Anatomia umana', 'Neuroanatomia'], ['Anatomia di superficie']];
  const uno = N('Anatomia umana', 'Neuroanatomia');
  const appelli = { [uno]: { appelli: ['2027-04-12'], scelto: '2027-04-12' } }; // abbastanza giorni per tutte le ore
  const fatti = { x: { esameId: ANA, minuti: 1300, data: '2026-11-20' } };
  const s = costruisciStato({ oggi, piani, corso: 'medicina', anno: 2, appelli, moduli: { [ANA]: g }, liberi, fatti, pianoPrecedente: null });
  assert.equal(s.fattiMin[uno], 1100);
  // l'ultima quota può essere arrotondata al minimo per CFU: quei minuti (arrotondatoMin) non sono ore necessarie
  // il richiamo (30 min) è fuori dalle ore dell'esame: non si somma come studio
  const pianificati = s.piano.blocchi.filter((b) => b.esameId === uno && b.tipo !== 'ripasso' && b.tipo !== 'prova' && b.tipo !== 'richiamo').reduce((t, b) => t + b.minuti - (b.arrotondatoMin ?? 0), 0);
  assert.equal(pianificati + 1100, fabbMpe('medicina', 2, ANA, 11));
  assert.ok(!s.piano.blocchi.some((b) => b.esameId === idModulo(ANA, 'Anatomia di superficie')), 'senza data non entra');
});

import { nomeLeggibile } from '../src/core/testi.js';
test('nomeLeggibile: ogni modulo di un gruppo con la maiuscola', () => {
  assert.equal(nomeLeggibile('Anatomia umana + Neuroanatomia'), 'Anatomia umana + Neuroanatomia');
  assert.equal(nomeLeggibile('C.I. ANATOMIA UMANA'), 'C.I. Anatomia umana');
});

test('moduli TAF F: pesano 3 ore per CFU, uniti o separati il totale è lo stesso', () => {
  const pianiF = [{ corso: 'odontoiatria', anno: 6, nome: 'TERAPIA 1', cfu: 10, tipo: 'misto', semestre: 1,
    moduli: [{ nome: 'Clinica 1', cfu: 2 }, { nome: 'Estetica', cfu: 1 }, { nome: 'Clinica 1 – tirocinio', cfu: 7, taf: 'F' }] }];
  const opc = stimaMpe({ corso: 'odontoiatria', anno: 6, nome: 'TERAPIA 1', cfu: 10 }).orePerCfu;
  const atteso = Math.round((3 * opc + 7 * 3) * 60);
  for (const g of [undefined, [['Clinica 1', 'Clinica 1 – tirocinio'], ['Estetica']], [['Clinica 1', 'Estetica', 'Clinica 1 – tirocinio']]]) {
    const e = esamiDelPiano({ piani: pianiF, corso: 'odontoiatria', anno: 6, appelli: {}, moduli: g ? { 'TERAPIA 1': g } : {} });
    assert.equal(e.reduce((t, x) => t + x.fabbisognoMin, 0), atteso);
  }
  const sep = esamiDelPiano({ piani: pianiF, corso: 'odontoiatria', anno: 6, appelli: {}, moduli: {} });
  assert.equal(sep.find((x) => x.nome === 'Clinica 1 – tirocinio').fabbisognoMin, 7 * 3 * 60);
  assert.equal(sep.find((x) => x.nome === 'Clinica 1 – tirocinio').cfuPratici, 7);
});

test('piano ufficiale: i moduli TAF F sono tirocini e laboratori', () => {
  const f = pianiVeri.flatMap((e) => (e.moduli ?? []).filter((m) => m.taf === 'F'));
  assert.equal(f.length, 16);
  assert.ok(f.every((m) => / – tirocinio$/.test(m.nome) || /^Laboratorio: approccio ragionato/.test(m.nome)));
});
