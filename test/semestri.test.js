import { test } from 'node:test';
import assert from 'node:assert/strict';
import { semestreDi, periodiDaCorsi } from '../src/core/semestri.js';

// Insegnamenti pubblicati su orari.units.it con il loro periodo (oggi solo il 1° semestre)
const periodi = periodiDaCorsi([{ periodi: [{ id: '90', label: 'Primo semestre (S1)' }, { id: '91', label: 'Secondo semestre (S2)' }], elenco_anni: [{ valore: 'PDS0-2026|1', elenco_insegnamenti: [
  { label: 'BIOLOGIA', id_periodo: 90 },
  { label: 'FISICA', id_periodo: 90 },
  { label: 'BIOCHIMICA', id_periodo: 91 },
  { label: 'ISTOLOGIA', id_periodo: 90 },
  { label: 'ISTOLOGIA', id_periodo: 91 },
] }] }], 1);

test('periodiDaCorsi: per ogni insegnamento i semestri in cui ha lezioni', () => {
  assert.deepEqual([...periodi.get('BIOLOGIA')], [1]);
  assert.deepEqual([...periodi.get('ISTOLOGIA')].sort(), [1, 2]);
});

test('semestreDi: senza il dato del piano, regole dagli orari', () => {
  assert.equal(semestreDi({ nome: 'BIOLOGIA' }, periodi), 1);
  assert.equal(semestreDi({ nome: 'BIOCHIMICA' }, periodi), 2);
  assert.equal(semestreDi({ nome: 'ISTOLOGIA' }, periodi), 2, 'annuale = 2° semestre');
  assert.equal(semestreDi({ nome: 'STATISTICA MEDICA' }, periodi), 2, 'senza lezioni pubblicate = 2° semestre');
  assert.equal(semestreDi({ nome: 'C.I. ANATOMIA UMANA', moduli: ['Neuroanatomia'] }, new Map([['NEUROANATOMIA', new Set([1])]])), 1, 'corso integrato con lezioni solo nel 1° semestre = 1°');
  assert.equal(semestreDi({ nome: 'C.I. FISIOLOGIA' }, new Map([['FISIOLOGIA', new Set([1, 2])]])), 2, 'corso integrato con lezioni nei due semestri = annuale');
});

test('semestreDi: nomi scritti in modo diverso tra piano di studi e Agenda Web (errore segnalato a Odontoiatria 2° anno)', () => {
  const odonto = periodiDaCorsi([{ periodi: [{ id: '90', label: 'Primo semestre (S1)' }], elenco_anni: [{ valore: 'PDS0-2025|2', elenco_insegnamenti: [
    { label: 'ANATOMIA UMANA', id_periodo: 90 }, { label: 'NEUROANATOMIA', id_periodo: 90 }, { label: 'IGIENE GENERALE E APPLICATA', id_periodo: 90 },
    { label: 'FISIOLOGIA', id_periodo: 90 }, { label: 'MATERIALI DENTARI 1', id_periodo: 90 },
  ] }] }], 2);
  assert.equal(semestreDi({ nome: 'C.I. ANATOMIA UMANA' }, odonto), 1);
  assert.equal(semestreDi({ nome: 'IGIENE GENERALE ED APPLICATA' }, odonto), 1, '"ed" e "e"');
  assert.equal(semestreDi({ nome: 'FISIOLOGIA' }, odonto), 1);
  assert.equal(semestreDi({ nome: 'MICROBIOLOGIA CLINICA' }, odonto), 2, 'senza lezioni nel 1° semestre');
  assert.equal(semestreDi({ nome: 'MATERIALI DENTARI E TECNOLOGIE PROTESICHE' }, odonto), 2, 'un nome solo simile non basta');
});

test('semestreDi: numeri di parte, apostrofi, accenti e note tra parentesi', () => {
  const p = periodiDaCorsi([{ periodi: [{ id: '88', label: 'Primo semestre (S1)' }], elenco_anni: [{ valore: 'PDS0-2015|4', elenco_insegnamenti: [
    { label: 'C.I. ANATOMIA PATOLOGICA 1', id_periodo: 88 }, { label: 'C.I. ANATOMIA PATOLOGICA 2', id_periodo: 88 },
    { label: 'FARMACOLOGIA E FARMACOVIGILANZA (non mutuato)', id_periodo: 88 }, { label: "SANITÀ PUBBLICA", id_periodo: 88 },
  ] }] }], 4);
  assert.equal(semestreDi({ nome: 'ANATOMIA PATOLOGICA' }, p), 1);
  assert.equal(semestreDi({ nome: 'FARMACOLOGIA E FARMACOVIGILANZA' }, p), 1);
  assert.equal(semestreDi({ nome: "SANITA' PUBBLICA" }, p), 1);
});

test('semestreDi: vale quello del piano di studi ufficiale (1, 2 o annuale), anche se gli orari dicono altro', () => {
  assert.equal(semestreDi({ nome: 'BIOCHIMICA', semestre: 1 }, periodi), 1);
  assert.equal(semestreDi({ nome: 'BIOLOGIA', semestre: 2 }, periodi), 2);
  assert.equal(semestreDi({ nome: 'ISTOLOGIA', semestre: 'annuale' }, periodi), 'annuale');
});

import pianiVeri from '../src/data/piani.json' with { type: 'json' };
test('piano ufficiale 2025/26: semestri segnalati (Odontoiatria 2° anno) e corsi integrati', () => {
  const s = (corso, anno, nome) => semestreDi(pianiVeri.find((e) => e.corso === corso && e.anno === anno && e.nome === nome), new Map());
  assert.equal(s('odontoiatria', 2, 'C.I. ANATOMIA UMANA'), 1);
  assert.equal(s('odontoiatria', 2, 'IGIENE GENERALE ED APPLICATA'), 1);
  assert.equal(s('odontoiatria', 2, 'MATERIALI DENTARI E TECNOLOGIE PROTESICHE'), 'annuale');
  assert.equal(s('odontoiatria', 4, 'C.I. DISCIPLINE ODONTOSTOMATOLOGICHE 2'), 1);
  assert.equal(s('medicina', 2, 'C.I. FISIOLOGIA'), 'annuale');
  assert.equal(s('medicina', 3, 'C.I. SEMEIOTICA E MEDICINA DI LABORATORIO'), 1);
  assert.equal(s('medicina', 6, 'MEDICINA SIMULATA E DI PRECISIONE'), 2);
});
