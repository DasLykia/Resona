import type { BreathPattern, ExerciseBlock } from '../types';

export const MAX_BREATH = 20; // seconds per phase
const DEFAULT: BreathPattern = { in: 4, hold: 0, out: 6 };

// Seconds behind a word, as in "In nose (4s), Hold (4s), Out mouth (6s)"
const after = (text: string, words: string) => {
  const n = Number(new RegExp(`\\b(?:${words})\\b[^\\d]*(\\d+)\\s*s`, 'i').exec(text)?.[1]);
  return n >= 1 && n <= MAX_BREATH ? n : null;
};

// The exercise's own pattern, else the one its instructions describe, else a gentle default
export const breathPattern = (b: Pick<ExerciseBlock, 'breath' | 'description'>): BreathPattern => {
  if (b.breath) return b.breath;
  const i = after(b.description, 'in|inhale|ein|einatmen');
  const o = after(b.description, 'out|exhale|aus|ausatmen');
  return i && o
    ? { in: i, hold: after(b.description, 'hold|halten|anhalten') ?? 0, out: o }
    : DEFAULT;
};

export interface BreathMoment {
  phase: 'in' | 'hold' | 'out';
  left: number;
  size: number;
  breath: number;
}

// Where in the cycle a moment is: the phase, whole seconds left in it, circle size 0..1, and which breath
export const breathAt = (p: BreathPattern, seconds: number): BreathMoment => {
  const total = p.in + p.hold + p.out;
  const t = seconds % total;
  const breath = Math.floor(seconds / total) + 1;
  const ease = (k: number) => (1 - Math.cos(Math.PI * k)) / 2;
  if (t < p.in) return { phase: 'in', left: Math.ceil(p.in - t), size: ease(t / p.in), breath };
  if (t < p.in + p.hold)
    return { phase: 'hold', left: Math.ceil(p.in + p.hold - t), size: 1, breath };
  return {
    phase: 'out',
    left: Math.ceil(total - t),
    size: 1 - ease((t - p.in - p.hold) / p.out),
    breath,
  };
};
