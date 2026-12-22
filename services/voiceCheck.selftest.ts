import assert from 'node:assert/strict';
import { checksOf, voiceCheckDue } from './voiceCheck.ts';
import type { TrainingSession } from '../types.ts';

const at = (d: number, h: number) => new Date(2026, 9, d, h).getTime(); // October: crosses the clock change on the 25th
const check = (id: string, t: number, pitch = 200, checkText = 'a'): TrainingSession =>
  ({ id, startTime: t, endTime: t + 30000, duration: 30, mode: 'check', checkText, pitchData: [{ time: 0, pitch }] });

assert.equal(voiceCheckDue([]), true);
assert.equal(voiceCheckDue([check('x', at(20, 20))], 0, at(26, 23)), false);
assert.equal(voiceCheckDue([check('x', at(20, 20))], 0, at(27, 7)), true);           // same weekday, earlier in the day
assert.equal(voiceCheckDue([check('x', at(20, 20), -1)], 0, at(21, 7)), true);       // nothing heard: doesn't count
assert.equal(voiceCheckDue([{ ...check('x', at(20, 20)), mode: 'simple' }], 0, at(21, 7)), true);
assert.equal(voiceCheckDue([], at(20, 20), at(22, 7)), false);                       // skipped this week
assert.deepEqual(checksOf([check('new', 3), check('other', 2, 200, 'b'), check('old', 1)], 'a').map(s => s.id), ['old', 'new']);
console.log('voice check ok');
