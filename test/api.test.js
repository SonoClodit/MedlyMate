import { test } from 'node:test';
import assert from 'node:assert/strict';
import { urlEsportazione } from '../src/core/linkOrari.js';
import { leggi } from '../api/orari.js';

const LINK = 'https://orari.units.it/agendaweb/index.php?view=easycourse&corso=ME03A&anno2%5B%5D=PDS0-2025%7C2';

test('il link della pagina diventa quello dell\'esportazione, stessi filtri', () => {
  assert.equal(urlEsportazione(LINK), 'https://orari.units.it/agendaweb/export/ec_download_ical_list.php?view=easycourse&corso=ME03A&anno2%5B%5D=PDS0-2025%7C2');
});
test('rifiuta altri siti e link senza filtri', () => {
  assert.throws(() => urlEsportazione('https://example.com/?a=bbbbb'), /orari\.units\.it/);
  assert.throws(() => urlEsportazione('https://orari.units.it/agendaweb/index.php'), /filtri/);
  assert.throws(() => urlEsportazione('boh'), /non valido/);
});
test('leggi: errore se il sito risponde male o con contenuto strano', async () => {
  await assert.rejects(leggi(LINK, async () => ({ ok: false, status: 500 })), /500/);
  await assert.rejects(leggi(LINK, async () => ({ ok: true, text: async () => '<html>' })), /non valida/);
  assert.match(await leggi(LINK, async () => ({ ok: true, text: async () => 'BEGIN:VCALENDAR\nEND:VCALENDAR' })), /VCALENDAR/);
});
test('link della pagina iniziale, senza corso scelto: messaggio chiaro', () => {
  assert.throws(() => urlEsportazione('https://orari.units.it/agendaweb/index.php?view=easycourse'), /manca il corso/);
  assert.throws(() => urlEsportazione('https://orari.units.it/agendaweb/index.php?view=easycourse&corso='), /manca il corso/);
});
