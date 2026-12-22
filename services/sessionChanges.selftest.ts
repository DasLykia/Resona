import assert from 'node:assert/strict';
import { sessionChanges, sessionsToMove } from './sessionChanges.ts';
import type { TrainingSession } from '../types.ts';

const s = (id: string, endTime = 1): TrainingSession => ({
  id,
  startTime: 0,
  endTime,
  duration: 60,
});
const a = s('a'),
  b = s('b'),
  c = s('c');

assert.deepEqual(sessionChanges([a, b], [a, b]), { put: [], remove: [] });
assert.deepEqual(sessionChanges([a, b], [c, a, b]), { put: [c], remove: [] });
assert.deepEqual(sessionChanges([a, b], [b]), { put: [], remove: ['a'] });
const edited = { ...a, notes: 'x' };
assert.deepEqual(sessionChanges([a, b], [edited, b]), { put: [edited], remove: [] });

assert.deepEqual(sessionsToMove([a, b], [], 0), [a, b]);
assert.deepEqual(sessionsToMove([a, b], [a], 0), [b]); // an interrupted move picks up the rest
assert.deepEqual(sessionsToMove([a, b], [a], 100), []); // b was deleted since: stays deleted
assert.deepEqual(
  sessionsToMove([s('new', 200), a], [a], 100).map(x => x.id),
  ['new'],
);
console.log('session changes ok');
