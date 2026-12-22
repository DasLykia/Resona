import assert from 'node:assert/strict';
import { placeCard } from './tourPlacement.ts';

const card = { width: 360, height: 220 },
  win = { width: 1280, height: 800 };
assert.deepEqual(placeCard(null, card, win), { left: 460, top: 290 });
assert.deepEqual(placeCard({ left: 12, top: 260, width: 220, height: 44 }, card, win), {
  left: 248,
  top: 260,
}); // sidebar row: beside
assert.deepEqual(placeCard({ left: 280, top: 130, width: 900, height: 140 }, card, win), {
  left: 280,
  top: 286,
}); // wide card: below
assert.deepEqual(placeCard({ left: 280, top: 600, width: 900, height: 140 }, card, win), {
  left: 280,
  top: 364,
}); // no room below: above
assert.deepEqual(placeCard({ left: 900, top: 50, width: 370, height: 44 }, card, win), {
  left: 900,
  top: 110,
});
// Whatever the box and window, the card stays inside
for (const w of [
  { width: 880, height: 600 },
  { width: 2560, height: 1392 },
])
  for (let l = 0; l < w.width; l += 90)
    for (let t = 0; t < w.height; t += 70)
      for (const s of [40, 400, 2000]) {
        const p = placeCard({ left: l, top: t, width: s, height: s / 2 }, card, w);
        assert.ok(
          p.left >= 16 &&
            p.top >= 48 &&
            p.left + 360 <= w.width - 16 &&
            p.top + 220 <= w.height - 16,
          JSON.stringify({ l, t, s, p }),
        );
      }
console.log('tour placement ok');
