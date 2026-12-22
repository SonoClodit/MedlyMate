// Oggi (C-3): ore per materia, senza orari. Gli orari restano solo nell'elenco «Lezioni e impegni».
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const sorgente = readFileSync(new URL('../app/src/schermate/Oggi.jsx', import.meta.url), 'utf8');
const inizio = sorgente.indexOf('function LezioniImpegni');
const fine = sorgente.indexOf('\n}\n', inizio);
const fuori = sorgente.slice(0, inizio) + sorgente.slice(fine);

test('gli orari compaiono solo in «Lezioni e impegni»', () => {
  assert.ok(inizio >= 0 && sorgente.slice(inizio, fine).includes('orario('));
  assert.doesNotMatch(fuori, /orario\(|\.daMin|durataSessione/);
});

test('le barre vengono dall’avanzamento per materia, non dalle sessioni', () => {
  assert.match(sorgente, /prossimaMateria\(/);
  assert.match(sorgente, /d\.avanzamento/);
  assert.doesNotMatch(sorgente, /argoment(i|o)[A-Z]|Argomenti:/);
  assert.doesNotMatch(fuori, /g\.daFare\.(map|filter)\(\(?a\)? => \(\{ daMin|FoglioPasto|fasciaDi|Adesso|'sessioni'|> ?sessioni<|annullaChiusura/);
});

test('testi nuovi della giornata', () => {
  for (const t of ['Hai completato le ore di oggi', 'Oggi niente di obbligatorio, sei in anticipo', 'Lezioni e impegni', 'ancora ', 'Inizia Focus']) assert.ok(sorgente.includes(t), t);
  assert.ok(!sorgente.includes('intorno alle tue lezioni'));
});
