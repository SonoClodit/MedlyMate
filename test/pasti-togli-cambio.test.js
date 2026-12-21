// Cambiare l'orario di un pasto nel Profilo riattiva quel pasto per oggi, anche se oggi era stato tolto o rifiutato.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cambiaAbituale, pastiDelGiorno, togliPasto, rifiutaPasto } from '../src/core/abitudini.js';

const OGGI = '2026-12-21';
const h = (hh, mm = 0) => hh * 60 + mm;
const fasce = (imp) => pastiDelGiorno(imp, OGGI, OGGI).map((p) => p.fascia);

test('dopo Togli, cambiare l\'orario nel Profilo riporta il pranzo di oggi', () => {
  let imp = { pastiAbituali: { pranzo: { daMin: h(13), aMin: h(13, 45) } } };
  const t = togliPasto(imp, OGGI, 'pranzo');
  imp = { ...imp, perGiorno: { [OGGI]: t.giorno }, pastiStorico: t.pastiStorico };
  assert.ok(!fasce(imp).includes('pranzo'));
  imp = { ...imp, ...cambiaAbituale(imp, 'pranzo', { daMin: h(13), aMin: h(13, 45) }, OGGI) };
  assert.ok(fasce(imp).includes('pranzo'));
});

test('dopo Non oggi, il cambio di orario riporta il pasto solo di quella fascia', () => {
  let imp = { pastiAbituali: { pranzo: { daMin: h(13), aMin: h(13, 45) }, cena: { daMin: h(20), aMin: h(20, 45) } } };
  imp = { ...imp, perGiorno: { [OGGI]: rifiutaPasto({ eventi: [] }, 'pranzo') } };
  assert.deepEqual(fasce(imp), ['cena']);
  imp = { ...imp, ...cambiaAbituale(imp, 'pranzo', { daMin: h(13, 15), aMin: h(14) }, OGGI) };
  assert.deepEqual(fasce(imp), ['pranzo', 'cena']);
  assert.deepEqual(imp.perGiorno[OGGI].pastiNo, []);
});

test('il cambio non tocca gli altri giorni né gli altri eventi di oggi', () => {
  const altro = '2026-12-22';
  const perGiorno = {
    [OGGI]: { eventi: [{ id: 'x', daMin: h(10), aMin: h(11), tipo: 'impegno' }], pastiNo: ['pranzo', 'cena'] },
    [altro]: { pastiNo: ['pranzo'] },
  };
  const r = cambiaAbituale({ perGiorno, pastiAbituali: {} }, 'pranzo', { daMin: h(13), aMin: h(13, 45) }, OGGI);
  assert.deepEqual(r.perGiorno[OGGI].pastiNo, ['cena']);
  assert.equal(r.perGiorno[OGGI].eventi.length, 1);
  assert.deepEqual(r.perGiorno[altro].pastiNo, ['pranzo']);
});
