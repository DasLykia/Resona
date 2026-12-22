import type { PitchDataPoint, PitchRange } from '../types';
import { formants } from './formants.ts';

// Resonance: the average distance between formants in Hz. A shorter, smaller throat and mouth space the formants
// further apart, which sounds brighter: around 1000 Hz for a typical low voice, 1150 to 1250 Hz for a high one.
//
// It is read from the 3rd and 4th formant. The first two mostly tell vowels apart, so with them "ee" would always
// look brighter than "oo". It does not depend on pitch and hardly on the microphone. An estimate, not a lab measure.
const LOWEST = 800;
const HIGHEST = 1500;

export const measureResonance = (samples: ArrayLike<number>, sampleRate: number): number | null => {
  const [, , third, fourth] = formants(samples, sampleRate);
  if (!third || !fourth) return null;
  // In an even tube they lie at 2.5 and 3.5 times the distance. This is the distance that fits both best.
  const spacing = (2.5 * third + 3.5 * fourth) / (2.5 ** 2 + 3.5 ** 2);
  return spacing >= LOWEST && spacing <= HIGHEST ? Math.round(spacing) : null;
};

// Median resonance of a session. Null when it wasn't measured: sessions from before this measure have only
// `brightness`, an older measure that depended on vowels and can't be compared with this one.
export const medianResonance = (points?: PitchDataPoint[]): number | null => {
  const xs = (points ?? [])
    .map(p => p.resonance)
    .filter((b): b is number => typeof b === 'number' && b > 0)
    .sort((a, b) => a - b);
  if (xs.length < 5) return null;
  const m = Math.floor(xs.length / 2);
  return Math.round(xs.length % 2 ? xs[m] : (xs[m - 1] + xs[m]) / 2);
};

// Which way counts as progress, from the target range: high ranges train brighter, low ones darker
export type ResonanceGoal = 'brighter' | 'darker' | 'neutral';
export const resonanceGoal = (range: PitchRange): ResonanceGoal => {
  const centre = (range.low + range.high) / 2;
  return centre >= 180 ? 'brighter' : centre <= 140 ? 'darker' : 'neutral'; // fem ~210, masc ~120, androgynous ~165
};

// Position on the meter, 0..1, on a log scale
export const RESONANCE_MIN = 850;
export const RESONANCE_MAX = 1400;
export const resonancePos = (hz: number) =>
  Math.max(
    0,
    Math.min(
      1,
      (Math.log(hz) - Math.log(RESONANCE_MIN)) /
        (Math.log(RESONANCE_MAX) - Math.log(RESONANCE_MIN)),
    ),
  );
