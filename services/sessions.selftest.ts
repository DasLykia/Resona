import assert from 'node:assert';
import type { TrainingSession } from '../types';
import { DAY_MS } from './dates.ts';
import {
  averageStrainThisWeek,
  pitchLastTime,
  sessionStrain,
  sessionTitle,
  summaryBadge,
} from './sessions.ts';

const now = new Date(2026, 11, 22, 18).getTime();
const range = { low: 180, high: 220 };

// A session in which `inRange` of 100 pitch samples lie in the target range
const session = (id: string, daysAgo: number, inRange = 0, rest = {}): TrainingSession => ({
  id,
  startTime: now - daysAgo * DAY_MS,
  endTime: now - daysAgo * DAY_MS + 60_000,
  duration: 60,
  pitchData: Array.from({ length: 100 }, (_, i) => ({
    time: i * 50,
    pitch: i < inRange ? 200 : 150,
  })),
  targetRange: range,
  ...rest,
});

const routines = [{ id: 'r1', name: 'New name', blocks: [] }];
assert.equal(sessionTitle(session('a', 0, 0, { mode: 'check' }), routines), 'Voice check');
assert.equal(sessionTitle(session('a', 0, 0, { mode: 'simple' }), routines), 'Free session');
assert.equal(sessionTitle(session('a', 0, 0, { routineUsed: 'r1' }), routines), 'New name');
// A renamed routine keeps its old name in the history
assert.equal(
  sessionTitle(session('a', 0, 0, { routineUsed: 'r1', routineName: 'Old name' }), routines),
  'Old name',
);
assert.equal(sessionTitle(session('a', 0), routines), 'Routine');

const strained = (id: string, daysAgo: number, strain: number) =>
  session(id, daysAgo, 0, { healthLog: { strain, effort: strain * 2 } });
assert.equal(sessionStrain(session('a', 0)), null);
assert.equal(sessionStrain(strained('a', 0, 4)), 4);
assert.equal(averageStrainThisWeek([], now), 0);
assert.equal(
  averageStrainThisWeek([strained('a', 1, 5), strained('b', 2, 4), strained('c', 9, 1)], now),
  4.5,
);

const latest = session('latest', 0, 60);
const older = [session('week', 2, 50), session('best', 20, 80)];
assert.equal(summaryBadge(latest, [latest], range, now), undefined);
assert.equal(summaryBadge(latest, [latest, ...older], range, now), 'Best this week');
assert.equal(summaryBadge(latest, [latest, older[0]], range, now), 'New personal best');
assert.equal(summaryBadge(session('low', 0, 40), older, range, now), undefined);

assert.equal(pitchLastTime(older[1], older, range), undefined);
assert.equal(pitchLastTime(latest, [latest, ...older], range)?.inRangePct, 50);
