import type { PitchRange, Routine, TrainingSession } from '../types';
import { DAY_MS } from './dates.ts';
import { computePitchStats, strainFromEffort } from './pitchStats.ts';

export const sessionTitle = (session: TrainingSession, routines: Routine[]) => {
  if (session.mode === 'check') return 'Voice check';
  if (session.mode === 'simple') return 'Free session';
  const routine = routines.find(r => r.id === session.routineUsed);
  return session.routineName ?? routine?.name ?? 'Routine';
};

// 1 (easy) to 5 (hurt). Older versions stored effort on a scale of 10 instead.
export const sessionStrain = ({ healthLog }: TrainingSession) =>
  healthLog ? (healthLog.strain ?? strainFromEffort(healthLog.effort)) : null;

// Median pitch and time in range, measured against the range the session was trained with
export const sessionPitch = (session: TrainingSession, currentRange: PitchRange) =>
  computePitchStats(session.pitchData, session.targetRange ?? currentRange);

export const averageStrainThisWeek = (sessions: TrainingSession[], now = Date.now()) => {
  const strains = sessions
    .filter(s => s.startTime >= now - 7 * DAY_MS)
    .map(sessionStrain)
    .filter(strain => strain !== null);
  return strains.length ? strains.reduce((sum, strain) => sum + strain, 0) / strains.length : 0;
};

// The session trained before this one, for "vs last time" on the summary
export const pitchLastTime = (
  session: TrainingSession,
  training: TrainingSession[],
  currentRange: PitchRange,
) => {
  const [previous] = training
    .filter(s => s.id !== session.id && s.startTime < session.startTime)
    .sort((a, b) => b.startTime - a.startTime);
  if (!previous) return undefined;
  const { median, inRangePct } = sessionPitch(previous, currentRange);
  return { median, inRangePct };
};

// The most time in range ever, or this week, earns a badge. It takes earlier sessions to compare with.
export const summaryBadge = (
  session: TrainingSession,
  training: TrainingSession[],
  currentRange: PitchRange,
  now = Date.now(),
) => {
  const inRange = (s: TrainingSession) => {
    const { median, inRangePct } = sessionPitch(s, currentRange);
    return median === null ? -1 : inRangePct;
  };
  const best = (list: TrainingSession[]) => Math.max(...list.map(inRange));

  const result = inRange(session);
  const others = training.filter(s => s.id !== session.id);
  if (result <= 0 || others.length === 0) return undefined;
  if (result > best(others)) return 'New personal best';
  const thisWeek = others.filter(s => s.startTime >= now - 7 * DAY_MS);
  if (thisWeek.length && result > best(thisWeek)) return 'Best this week';
  return undefined;
};
