import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays, weekdayOf, daysBetween, eachDay } from '../src/core/dates.js';

test('addDays attraversa mesi, anni e ora legale', () => {
  assert.equal(addDays('2026-11-30', 1), '2026-12-01');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2026-03-28', 2), '2026-03-30');
  assert.equal(addDays('2026-10-25', -1), '2026-10-24');
});
test('weekdayOf: 0=domenica ... 6=sabato', () => {
  assert.equal(weekdayOf('2026-11-24'), 2);
  assert.equal(weekdayOf('2026-11-22'), 0);
});
test('daysBetween e eachDay', () => {
  assert.equal(daysBetween('2026-12-01', '2026-12-21'), 20);
  assert.deepEqual(eachDay('2026-12-01', '2026-12-03'), ['2026-12-01', '2026-12-02', '2026-12-03']);
  assert.deepEqual(eachDay('2026-12-03', '2026-12-01'), []);
});
