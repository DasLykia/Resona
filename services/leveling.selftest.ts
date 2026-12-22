import assert from 'node:assert';
import type { Goal, UserStats } from '../types';
import {
  addXp,
  dailyXpMultiplier,
  levelPercent,
  updateGoals,
  xpForNextLevel,
  xpForSession,
} from './leveling.ts';

assert.equal(xpForNextLevel(3), 3000);
assert.equal(levelPercent({ xp: 500, level: 2 }), 25);

assert.equal(xpForSession(600, 1, 1), 210); // 100 + 10 for level 1 + 10 minutes
assert.equal(xpForSession(600, 1, 3), 630);
assert.equal(xpForSession(45, 5, 1), 158); // parts of a minute are rounded

assert.deepEqual(addXp({ xp: 900, level: 1 }, 99), { xp: 999, level: 1 });
assert.deepEqual(addXp({ xp: 900, level: 1 }, 100), { xp: 0, level: 2 });
assert.deepEqual(addXp({ xp: 0, level: 1 }, 3500), { xp: 500, level: 3 });

// About 1% of days give 5x, 5% give 3x and 15% give 2x
const days = Array.from({ length: 20_000 }, (_, i) => dailyXpMultiplier(new Date(2026, 0, i)));
const share = (multiplier: number) => days.filter(m => m === multiplier).length / days.length;
assert.ok(share(5) > 0 && share(5) < 0.03);
assert.ok(share(3) > 0.02 && share(3) < 0.09);
assert.ok(share(2) > 0.1 && share(2) < 0.2);
assert.equal(
  dailyXpMultiplier(new Date(2026, 11, 22, 1)),
  dailyXpMultiplier(new Date(2026, 11, 22, 23)),
);

const goal = { type: 'sessions', target: 5, startValue: 10 } as Goal;
const stats = { totalSessions: 14, totalTrainingTime: 0, currentStreak: 0 } as UserStats;
assert.equal(updateGoals([goal], stats)[0].isCompleted, false);
assert.equal(updateGoals([goal], { ...stats, totalSessions: 15 })[0].isCompleted, true);
