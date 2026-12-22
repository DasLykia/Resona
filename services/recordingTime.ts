import type { TrainingSession } from '../types';

// Exercises marked "don't record" are missing from the audio but not from the pitch data, so a position in the
// recording has to be moved past them to land on the right spot of the chart.
type S = Pick<TrainingSession, 'duration' | 'exercises'>;
const gaps = (s: S) => (s.exercises ?? []).filter(e => e.noRecording); // in the order trained, never overlapping

export const recordedSeconds = (s: S) =>
  Math.max(0, Math.round(s.duration - gaps(s).reduce((a, g) => a + g.end - g.start, 0) / 1000));

// Milliseconds in the recording → milliseconds of the session
export const audioToSession = (s: S, ms: number) =>
  gaps(s).reduce((t, g) => (t >= g.start ? t + g.end - g.start : t), ms);
