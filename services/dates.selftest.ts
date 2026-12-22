import assert from 'node:assert';
import {
  addDays,
  dayKey,
  formatClock,
  formatDate,
  formatMinutes,
  monthKey,
  parseDay,
  weekOf,
} from './dates.ts';

const lateEvening = new Date(2026, 11, 22, 23, 59);
assert.equal(dayKey(lateEvening), '2026-12-22'); // local day, whatever the UTC day is
assert.equal(monthKey(lateEvening), '2026-12');
assert.equal(dayKey(parseDay('2026-03-01')), '2026-03-01');
assert.equal(dayKey(addDays(new Date(2026, 11, 31), 1)), '2027-01-01');

// Weeks run Monday to Sunday, also for a Sunday
const week = ['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26'];
assert.deepEqual(weekOf(lateEvening).map(dayKey), [...week, '2026-12-27']);
assert.deepEqual(weekOf(new Date(2026, 11, 27, 9)).map(dayKey), [...week, '2026-12-27']);

assert.equal(formatDate(lateEvening, 'short'), 'Dec 22');
assert.equal(formatDate(lateEvening, 'full'), 'Tuesday, December 22, 2026');
assert.equal(formatClock(185), '3:05');
assert.equal(formatClock(59.9), '0:59');
assert.equal(formatMinutes(45), '45 min');
assert.equal(formatMinutes(125), '2 h 5 min');
