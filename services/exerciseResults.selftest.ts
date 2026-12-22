import assert from 'node:assert/strict';
import { exerciseResults, practiseMore } from './exerciseResults.ts';

const range = { low: 200, high: 250 };
const part = (from: number, ms: number, pitch: (i: number) => number) =>
  Array.from({ length: ms / 50 }, (_, i) => ({ time: from + i * 50, pitch: pitch(i) }));
const ex = (id: string, kind: string, start: number, end: number) => ({
  id,
  title: id,
  kind,
  start,
  end,
});
const s = {
  pitchData: [
    ...part(0, 10000, () => -1),
    ...part(10000, 10000, () => 220),
    ...part(20000, 10000, i => (i % 2 ? 220 : 150)),
    ...part(30000, 10000, () => 100),
    ...part(40000, 1000, () => 220),
    ...part(41000, 10000, () => 100),
  ],
  exercises: [
    ex('breathe', 'breath', 0, 10000),
    ex('match', 'pitch', 10000, 20000),
    ex('read', 'speech', 20000, 30000),
    ex('cool', 'calm', 30000, 40000),
    ex('skipped', 'pitch', 40000, 41000),
    ex('match', 'pitch', 41000, 51000),
  ],
};
const r = exerciseResults(s, range);
assert.deepEqual(
  r.map(x => [x.id, x.seconds, x.inRangePct]),
  [
    ['breathe', 10, 0],
    ['match', 20, 50],
    ['read', 10, 50],
    ['cool', 10, 0],
  ],
);
assert.equal(r[0].median, null); // no voice: no result, not 0%
assert.notEqual(practiseMore(r)!.id, 'cool'); // low on purpose
assert.equal(practiseMore([{ ...r[1], kind: 'resonance', inRangePct: 20 }]), null);
assert.equal(
  practiseMore([
    { ...r[1], inRangePct: 92 },
    { ...r[2], inRangePct: 61 },
  ])!.id,
  'read',
);
assert.equal(
  practiseMore([
    { ...r[1], inRangePct: 92 },
    { ...r[2], inRangePct: 85 },
  ]),
  null,
);
assert.deepEqual(exerciseResults({ pitchData: s.pitchData }, range), []); // sessions from before this existed
console.log('exercise results ok');
