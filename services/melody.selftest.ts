import assert from 'node:assert/strict';
import { melodyLabel, sessionMelody, speechMelody } from './melody.ts';

// n phrases of 2 s with a 0.5 s pause, swinging ±st semitones around 200 Hz (drifting up per phrase)
const talk = (n: number, st: number, from = 0, drift = 0) => Array.from({ length: n }, (_, k) => [
  ...Array.from({ length: 40 }, (_, i) => ({ time: from + k * 2500 + i * 50, pitch: 200 * 2 ** ((drift * k + st * Math.sin(i / 6)) / 12) })),
  ...Array.from({ length: 10 }, (_, i) => ({ time: from + k * 2500 + 2000 + i * 50, pitch: -1 })),
]).flat();

assert.ok(speechMelody(talk(5, 0.3))! < 1);
const lively = speechMelody(talk(5, 4))!;
assert.ok(lively > 6 && lively <= 8, String(lively));
assert.equal(speechMelody(talk(5, 4, 0, 3)), lively);             // a drift between phrases is not melody
assert.equal(speechMelody(talk(2, 4)), null);                     // too little speech
assert.equal(speechMelody(undefined), null);
const slips = talk(5, 0.3); slips[5].pitch = 800; slips[60].pitch = 60;
assert.ok(speechMelody(slips)! < 1);                              // single misread samples don't count
assert.deepEqual([1, 3, 5.9, 6].map(melodyLabel), ['Flat', 'Varied', 'Varied', 'Lively']);

// Slides first, then flat reading: only the reading counts once the session knows its exercises
const pitchData = [...talk(5, 6), ...talk(5, 0.3, 20000)];
const ex = (id: string, kind: string, start: number, end: number) => ({ id, title: id, kind, start, end });
const known = sessionMelody({ pitchData, mode: 'structured', exercises: [ex('a', 'scale', 0, 20000), ex('b', 'speech', 20000, 40000)] })!;
assert.ok(known.value < 1 && !known.mixed);
assert.equal(sessionMelody({ pitchData, mode: 'structured' })!.mixed, true);
assert.equal(sessionMelody({ pitchData, mode: 'check' })!.mixed, false);
console.log('melody ok');
