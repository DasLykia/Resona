import assert from 'node:assert/strict';
import {
  measureResonance,
  medianResonance,
  resonanceGoal,
  resonancePos,
  RESONANCE_MAX,
  RESONANCE_MIN,
} from './resonance.ts';

const RATE = 48000;
const VOWELS = {
  ah: [730, 1090, 2440, 3400, 4400],
  ee: [270, 2290, 3010, 3500, 4500],
  oo: [300, 870, 2240, 3300, 4300],
};

// A sung vowel: harmonics of the pitch, louder near the formants. `size` below 1 is a shorter throat.
const sing = (vowel: keyof typeof VOWELS, pitch: number, size = 1) => {
  const throat = VOWELS[vowel].map(f => f / size);
  const loudness = (hz: number) =>
    throat.reduce(
      (total, f, i) => (total * f * f) / Math.hypot(f * f - hz * hz, (60 + i * 40) * hz),
      1,
    );
  return Float32Array.from({ length: 2048 }, (_, i) => {
    let sample = 0;
    for (let k = 1; k * pitch < 5800; k++)
      sample += (loudness(k * pitch) / k) * Math.sin((2 * Math.PI * k * pitch * i) / RATE + k * k);
    return sample * 0.02;
  });
};
const measure = (...voice: Parameters<typeof sing>) => measureResonance(sing(...voice), RATE)!;

for (const vowel of ['ah', 'ee', 'oo'] as const) {
  // Pitch alone doesn't change it
  assert.ok(Math.abs(measure(vowel, 220) / measure(vowel, 120) - 1) < 0.03, `${vowel}: pitch`);
  // A 10% shorter throat reads about 10% brighter, at a low and a high pitch
  for (const pitch of [120, 220]) {
    const change = measure(vowel, pitch, 1 / 1.1) / measure(vowel, pitch);
    assert.ok(change > 1.06 && change < 1.14, `${vowel} at ${pitch} Hz: ${change}`);
  }
}
assert.equal(measureResonance(new Float32Array(2048), RATE), null); // silence

const points = (values: (number | undefined)[]) =>
  values.map((resonance, i) => ({ time: i, pitch: 200, resonance }));
assert.equal(medianResonance(points([1000, 1050, undefined, 1100, 1150, 1200])), 1100);
assert.equal(medianResonance(points([1000, 1050])), null); // too few voiced samples
assert.equal(medianResonance(undefined), null);
// Older sessions only have the old measure, which must not be mixed in
const old = Array.from({ length: 20 }, (_, i) => ({ time: i, pitch: 200, brightness: 900 }));
assert.equal(medianResonance(old), null);

assert.equal(resonanceGoal({ low: 165, high: 255 }), 'brighter');
assert.equal(resonanceGoal({ low: 85, high: 155 }), 'darker');
assert.equal(resonanceGoal({ low: 145, high: 185 }), 'neutral');
assert.equal(resonancePos(RESONANCE_MIN), 0);
assert.equal(resonancePos(RESONANCE_MAX), 1);
assert.equal(resonancePos(99999), 1);
console.log('resonance ok');
