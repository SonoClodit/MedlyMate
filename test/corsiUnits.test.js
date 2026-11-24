import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { leggiElencoCorsi, annoAccademico, sceltaOrari, linkOrari } from '../src/core/corsiUnits.js';
import { urlEsportazione } from '../src/core/linkOrari.js';

const testo = readFileSync(new URL('./fixtures/corsi-units.js.txt', import.meta.url), 'utf8');
const corsi = leggiElencoCorsi(testo);

test('leggiElencoCorsi: legge la variabile elenco_corsi; testo strano = errore chiaro', () => {
  assert.equal(corsi.length, 5);
  assert.equal(corsi[1].valore, 'ME03A');
  assert.throws(() => leggiElencoCorsi('<html>'), /elenco dei corsi/);
});

test('annoAccademico: da agosto vale l’anno nuovo', () => {
  assert.equal(annoAccademico('2026-11-24'), 2026);
  assert.equal(annoAccademico('2027-03-10'), 2026);
  assert.equal(annoAccademico('2027-07-31'), 2026);
  assert.equal(annoAccademico('2027-08-01'), 2027);
});

test('sceltaOrari: Medicina 2° anno → ME03A e il curriculum del 2° anno', () => {
  const s = sceltaOrari(corsi, { corso: 'medicina', anno: 2 });
  assert.equal(s.corso, 'ME03A');
  assert.deepEqual(s.anni, ['PDS0-2025|2']);
  assert.ok(s.insegnamenti.includes('FISIOLOGIA'));
  assert.ok(s.insegnamenti.includes('ANATOMIA DI SUPERFICIE E TOPOGRAFICA AD INTERESSE MEDICO-CHIRURGICO'));
});

test('sceltaOrari: dal 3° anno il corso è un altro (ospedale)', () => {
  assert.equal(sceltaOrari(corsi, { corso: 'medicina', anno: 3 }).corso, 'ME03_OSP');
  assert.deepEqual(sceltaOrari(corsi, { corso: 'medicina', anno: 6 }).anni, ['PDS0-2015|6']);
  const o = sceltaOrari(corsi, { corso: 'odontoiatria', anno: 3 });
  assert.equal(o.corso, 'ME04_OSP');
  assert.deepEqual(o.anni, ['PDS0-2023|3']);
  assert.equal(sceltaOrari(corsi, { corso: 'odontoiatria', anno: 1 }).corso, 'ME04A');
});

test('sceltaOrari: anno non pubblicato = errore chiaro', () => {
  const senza = corsi.map((c) => ({ ...c, elenco_anni: c.elenco_anni.filter((a) => !a.valore.endsWith('|4')) }));
  assert.throws(() => sceltaOrari(senza, { corso: 'medicina', anno: 4 }), /4° anno.*non (ci sono|sono)/);
});

test('linkOrari: link della pagina orari con anno accademico, corso e anno; accettato da urlEsportazione', () => {
  const s = sceltaOrari(corsi, { corso: 'medicina', anno: 2 });
  const link = linkOrari({ aa: 2026, ...s });
  assert.equal(link, 'https://orari.units.it/agendaweb/index.php?view=easycourse&form-type=corso&include=corso&anno=2026&corso=ME03A&anno2%5B%5D=PDS0-2025%7C2&_lang=it');
  assert.equal(urlEsportazione(link), 'https://orari.units.it/agendaweb/export/ec_download_ical_list.php?view=easycourse&form-type=corso&include=corso&anno=2026&corso=ME03A&anno2%5B%5D=PDS0-2025%7C2&_lang=it');
});
