import type { TrainingSession } from '../types';

// What has to be written to go from the stored sessions to the current ones. Unchanged sessions keep their object.
export const sessionChanges = (stored: TrainingSession[], next: TrainingSession[]) => {
  const had = new Set(stored);
  const keep = new Set(next.map(s => s.id));
  return {
    put: next.filter(s => !had.has(s)),
    remove: stored.filter(s => !keep.has(s.id)).map(s => s.id),
  };
};

// Sessions from the old localStorage copy that still need copying: everything the first time (movedAt 0),
// later only what an older version recorded since, so deleted sessions don't come back
export const sessionsToMove = (
  old: TrainingSession[],
  stored: TrainingSession[],
  movedAt: number,
) => {
  const ids = new Set(stored.map(s => s.id));
  return old.filter(s => s.endTime > movedAt && !ids.has(s.id));
};
