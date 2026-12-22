import assert from 'node:assert';
import type { UserStats } from '../types';
import { dayKey } from './dates.ts';
import {
  addSession,
  calculateStreaks,
  isTrainingDay,
  markTimeOff,
  monthSummary,
  recentWeeks,
  toggleRestDay,
  weekSummary,
} from './stats.ts';

const tuesday = new Date(2026, 11, 22, 18, 30);
const trainedOn = (...days: number[]) =>
  Object.fromEntries(days.map(d => [`2026-12-${String(d).padStart(2, '0')}`, 600]));
const restOn = (...days: number[]) =>
  Object.fromEntries(Object.keys(trainedOn(...days)).map(day => [day, true]));

assert.ok(isTrainingDay(tuesday, []));
assert.ok(isTrainingDay(tuesday, [2]));
assert.ok(!isTrainingDay(tuesday, [1, 3]));

// Not trained yet today: yesterday's streak still stands
assert.equal(calculateStreaks(trainedOn(20, 21), {}, [], tuesday).currentStreak, 2);
assert.equal(calculateStreaks(trainedOn(20, 21, 22), {}, [], tuesday).currentStreak, 3);
// A missed planned day ends it
assert.deepEqual(calculateStreaks(trainedOn(17, 18, 19, 21), {}, [], tuesday), {
  currentStreak: 1,
  longestStreak: 3,
});
// Rest days and unplanned days bridge the gap without adding to the streak
assert.equal(calculateStreaks(trainedOn(18, 19, 21), restOn(20), [], tuesday).currentStreak, 3);
assert.equal(calculateStreaks(trainedOn(18, 21), {}, [1, 2, 5], tuesday).currentStreak, 2);
assert.deepEqual(calculateStreaks({}, {}, [], tuesday), { currentStreak: 0, longestStreak: 0 });

const stats = {
  history: { '2026-12-21': 600 },
  sickDays: {},
  totalSessions: 1,
  totalTrainingTime: 600,
} as unknown as UserStats;

const marked = toggleRestDay(stats, '2026-12-22');
assert.deepEqual(marked.sickDays, { '2026-12-22': true });
assert.deepEqual(toggleRestDay(marked, '2026-12-22').sickDays, {});
assert.deepEqual(stats.sickDays, {}); // the original stays as it was

// Time off skips days with training and works across a month's end
assert.deepEqual(Object.keys(markTimeOff(stats, '2026-12-20', '2026-12-22').sickDays), [
  '2026-12-20',
  '2026-12-22',
]);
assert.equal(Object.keys(markTimeOff(stats, '2026-12-30', '2027-01-02').sickDays).length, 4);

const today = dayKey();
const after = addSession({ ...stats, history: { [today]: 60 } }, { duration: 90, endTime: 5 }, []);
assert.equal(after.history[today], 150);
assert.equal(after.sessionCounts[today], 1);
assert.equal(after.totalSessions, 2);
assert.equal(after.totalTrainingTime, 690);
assert.equal(after.currentStreak, 1);

const thisWeek = weekSummary({ [today]: 120 }, []);
assert.deepEqual(thisWeek, { planned: 7, trained: 1, minutes: 2 });
assert.deepEqual(monthSummary({ [today]: 120, '2020-01-01': 60 }), { days: 1, minutes: 2 });
const weeks = recentWeeks({ [today]: 120 }, 8);
assert.equal(weeks.length, 8);
assert.equal(weeks[7][(new Date().getDay() + 6) % 7], 120);
