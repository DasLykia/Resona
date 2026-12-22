import type { PitchDataPoint, TrainingSession } from '../types';

// Speech melody: how far the pitch moves inside a phrase, in semitones (piano keys). A phrase is voice without a
// pause of a quarter second; the lowest and highest tenth are left out so single misread samples don't count.
// The middle value over all phrases, so one lively sentence doesn't decide it. Null with fewer than 3 phrases.
const PAUSE_MS = 250;
const MIN_SAMPLES = 10;
const MIN_PHRASES = 3;

export const speechMelody = (points: PitchDataPoint[] | undefined): number | null => {
  const phrases: number[][] = [];
  let last = -Infinity;
  for (const p of points ?? []) {
    if (p.pitch <= 0) continue;
    if (p.time - last > PAUSE_MS) phrases.push([]);
    phrases[phrases.length - 1].push(12 * Math.log2(p.pitch));
    last = p.time;
  }
  const spans = phrases
    .filter(x => x.length >= MIN_SAMPLES)
    .map(x => {
      x.sort((a, b) => a - b);
      return x[Math.floor((x.length - 1) * 0.9)] - x[Math.ceil((x.length - 1) * 0.1)];
    })
    .sort((a, b) => a - b);
  return spans.length < MIN_PHRASES
    ? null
    : Math.round(spans[Math.floor(spans.length / 2)] * 10) / 10;
};

// Rules of thumb, not medical limits
export const melodyLabel = (semitones: number) =>
  semitones < 3 ? 'Flat' : semitones < 6 ? 'Varied' : 'Lively';

// Only the speaking exercises when the session has any; otherwise everything, where scales and slides count too
export const sessionMelody = (
  s: Pick<TrainingSession, 'pitchData' | 'exercises' | 'mode'>,
): { value: number; mixed: boolean } | null => {
  const talking = (s.exercises ?? []).filter(e => e.kind === 'speech');
  const points = talking.length
    ? (s.pitchData ?? []).filter(p => talking.some(e => p.time >= e.start && p.time < e.end))
    : s.pitchData;
  const value = speechMelody(points);
  return value === null
    ? null
    : { value, mixed: !talking.length && s.mode !== 'check' && s.mode !== 'simple' };
};
