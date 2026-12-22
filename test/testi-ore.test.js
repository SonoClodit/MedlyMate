// C-7: testi di Esami, Andamento, check-in, notifiche e scorciatoie. Si parla di materie e ore, non di turni e blocchi.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const file = (f) => readFileSync(new URL(`../app/${f}`, import.meta.url), 'utf8');
const senzaCommenti = (s) => s.replace(/\{\/\*[\s\S]*?\*\/\}/g, '').replace(/^\s*\/\/.*$/gm, '');

test('check-in: ore, non blocchi, turno o fascia', () => {
  const s = senzaCommenti(file('src/componenti/Checkin.jsx'));
  assert.doesNotMatch(s, /Blocchi di studio|il turno|>fascia |fascia \{|sessioneDaEnergia/);
});

test('notifiche, programma, profilo e scorciatoie senza sessioni del turno', () => {
  assert.doesNotMatch(file('src/componenti/Notifiche.jsx'), /prima sessione/);
  assert.doesNotMatch(file('src/componenti/Programma.jsx'), /del turno|ogni sessione/);
  assert.doesNotMatch(file('src/schermate/Profilo.jsx'), /parti da una sessione/);
  assert.doesNotMatch(file('public/manifest.webmanifest'), /turno/i);
  assert.match(file('src/dati/promemoria.js'), /pianificati/);
});

test('Andamento: studio segnato a mano', () => {
  const s = file('src/schermate/Andamento.jsx');
  assert.doesNotMatch(s, /blocchi/i);
  assert.match(s, /Studio segnato a mano/);
});

test('Esami: la quota di oggi e il ripasso previsto, senza orari', () => {
  const s = file('src/schermate/Esami.jsx');
  assert.match(s, /d\.avanzamento/);
  assert.match(s, /Oggi \$\{|Oggi \{/);
  assert.match(s, /Ripasso previsto/);
  assert.doesNotMatch(s, /daMin|orario\(/);
});
