import assert from 'node:assert/strict';
import { breathAt, breathPattern } from './breath.ts';

const of = (description: string) => breathPattern({ description });
// The two texts Resona ships, a German one, and text without times
assert.deepEqual(
  of('3x breaths: In nose (4s), Hold (4s), Out mouth (6s). Focus on belly expansion.'),
  { in: 4, hold: 4, out: 6 },
);
assert.deepEqual(
  of(
    'Breathe low into the belly with relaxed shoulders: in through the nose (4s), out slowly (6s).',
  ),
  { in: 4, hold: 0, out: 6 },
);
assert.deepEqual(of('Einatmen (5s), halten (2s), ausatmen (7s)'), { in: 5, hold: 2, out: 7 });
assert.deepEqual(of('Breathe calmly.'), { in: 4, hold: 0, out: 6 });
assert.deepEqual(of('In for 90s, out for 6s'), { in: 4, hold: 0, out: 6 });
assert.deepEqual(
  breathPattern({ description: 'In (4s), out (6s)', breath: { in: 3, hold: 1, out: 5 } }),
  { in: 3, hold: 1, out: 5 },
);

const p = { in: 4, hold: 4, out: 6 };
const at = (s: number) => {
  const m = breathAt(p, s);
  return [m.phase, m.left, Math.round(m.size * 100) / 100, m.breath];
};
assert.deepEqual([0, 2, 4, 7.5, 8, 11, 14].map(at), [
  ['in', 4, 0, 1],
  ['in', 2, 0.5, 1],
  ['hold', 4, 1, 1],
  ['hold', 1, 1, 1],
  ['out', 6, 1, 1],
  ['out', 3, 0.5, 1],
  ['in', 4, 0, 2],
]);
assert.equal(breathAt({ in: 4, hold: 0, out: 6 }, 4).phase, 'out');
console.log('breath ok');
