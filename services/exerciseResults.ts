import type { PitchRange, SessionExercise, TrainingSession } from '../types';
import { computePitchStats } from './pitchStats.ts';

export interface ExerciseResult {
  id: string;
  title: string;
  kind: string;
  seconds: number;
  median: number | null;
  inRangePct: number;
}

const MIN_MS = 5000; // skipped past
const MIN_VOICED = 3; // seconds; breathing and panting give no meaningful pitch

// One result per exercise, in the order trained; going back to an exercise adds to it
export const exerciseResults = (
  s: Pick<TrainingSession, 'pitchData' | 'exercises'>,
  range: PitchRange,
): ExerciseResult[] => {
  const spans = new Map<string, SessionExercise[]>();
  for (const e of s.exercises ?? []) spans.set(e.id, [...(spans.get(e.id) ?? []), e]);
  return [...spans.values()].flatMap(list => {
    const ms = list.reduce((a, e) => a + e.end - e.start, 0);
    if (ms < MIN_MS) return [];
    const st = computePitchStats(
      (s.pitchData ?? []).filter(p => list.some(e => p.time >= e.start && p.time < e.end)),
      range,
    );
    const heard = st.voicedSeconds >= MIN_VOICED;
    const { id, title, kind } = list[0];
    return [
      {
        id,
        title,
        kind,
        seconds: Math.round(ms / 1000),
        median: heard ? st.median : null,
        inRangePct: heard ? st.inRangePct : 0,
      },
    ];
  });
};

// The one to practise more: lowest time in range, clearly below the goal. Only exercises that aim for the range;
// warm-ups, scales, resonance work (dark, then bright) and cool-downs leave it on purpose.
const AIMS_FOR_RANGE = ['pitch', 'speech'];
export const practiseMore = (results: ExerciseResult[]): ExerciseResult | null => {
  const xs = results
    .filter(r => r.median !== null && AIMS_FOR_RANGE.includes(r.kind))
    .sort((a, b) => a.inRangePct - b.inRangePct);
  return xs.length && xs[0].inRangePct < 80 ? xs[0] : null;
};
