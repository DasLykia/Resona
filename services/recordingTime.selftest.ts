import assert from 'node:assert/strict';
import { audioToSession, recordedSeconds } from './recordingTime.ts';

const ex = (start: number, end: number, noRecording?: boolean) => ({
  id: String(start),
  title: '',
  kind: '',
  start,
  end,
  noRecording,
});
// breathing (off) 0–10 s, pitch 10–20, breathing (off) 20–25, reading 25–40
const s = {
  duration: 40,
  exercises: [ex(0, 10000, true), ex(10000, 20000), ex(20000, 25000, true), ex(25000, 40000)],
};
assert.equal(recordedSeconds(s), 25);
assert.deepEqual(
  [0, 9999, 10000, 24000].map(t => audioToSession(s, t)),
  [10000, 19999, 25000, 39000],
);
assert.equal(recordedSeconds({ duration: 40 }), 40); // sessions from before this existed
assert.equal(audioToSession({ duration: 40 }, 5000), 5000);
assert.equal(recordedSeconds({ duration: 10, exercises: [ex(0, 10040, true)] }), 0);
console.log('recording time ok');
