// C-8: niente più domande sui pasti né ripartenza del piano dall'ora di Focus. I campi già salvati si ignorano.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { calcolaGiornata } from '../src/core/calcolo.js';

const app = (f) => new URL(`../app/src/${f}`, import.meta.url);

test('App non chiede pasti, non riparte dall’ora di Focus e non propone di allungare la giornata', () => {
  const s = readFileSync(app('App.jsx'), 'utf8');
  assert.doesNotMatch(s, /domandaPasto|DomandaPasto|CambioPasti|passoPasti|cambioDrastico|registraPrimoAvvio|registraRipartenza|avviiTardivi|suggerisciFineGiornata|fineRifiutata|cambioPastoVisto|avviaConControllo/);
  for (const f of ['componenti/Pasto.jsx', 'componenti/DomandaPasto.jsx', 'componenti/CambioPasti.jsx']) assert.equal(existsSync(app(f)), false, f);
});

test('campi salvati di prima (ritardo, ripartenza, domande sui pasti) non cambiano la quota di oggi e non danno errori', () => {
  const oggi = '2026-12-01';
  const piani = [{ corso: 'medicina', anno: 2, nome: 'IMMUNOLOGIA', cfu: 5, tipo: 'misto', semestre: 2 }];
  const appelli = { IMMUNOLOGIA: { appelli: ['2026-12-28'], scelto: '2026-12-28' } };
  const calcola = (extra, perGiorno) => calcolaGiornata({
    oggi, piani, appelli, chiave: 'medicina|2',
    imp: { corso: 'medicina', anno: 2, oreStudio: { 0: 4, 1: 4, 2: 4, 3: 4, 4: 4, 5: 4, 6: 4 }, ...extra, perGiorno },
  });
  const quote = (r) => r.piano.blocchi.filter((b) => b.data === oggi).map((b) => [b.esameId, b.tipo, b.minuti]);
  const prima = calcola({}, {});
  const dopo = calcola({ avviiTardivi: { [oggi]: 1300 } }, { [oggi]: { ritardo: { da: 540, a: 700 }, ripartenza: 700, primoFocus: 700, pastiChiesti: ['pranzo'] } });
  assert.ok(quote(prima).length > 0);
  assert.deepEqual(quote(dopo), quote(prima));
});
