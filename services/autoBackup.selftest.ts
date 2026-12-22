import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {
  dayKey,
  expired,
  fileName,
  isDue,
  listBackups,
  registerAutoBackup,
} from '../electron/autoBackup.js';

const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'resona-backup-'));
const ago = (n: number) => {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() - n);
  return dayKey(d);
};
const names = async () => (await fs.readdir(dir)).sort();
const put = (n: string) => fs.writeFile(path.join(dir, n), 'old');
const calls: Record<string, (...a: any[]) => Promise<any>> = {};
registerAutoBackup(
  {
    handle: (n: string, f: any) => {
      calls[n] = (...a) => f(null, ...a);
    },
  } as any,
  { getDir: () => dir, chooseDir: async () => {}, openDir: async () => {} } as any,
);
const save = async (text: string, keep: number, claim = text.length) => {
  await calls['backup:begin']();
  for (const c of text) await calls['backup:append'](new TextEncoder().encode(c).buffer);
  return calls['backup:finish'](claim, keep);
};

try {
  // When one is due
  const f = (...d: number[]) => d.map(n => ({ day: ago(n), name: '' }));
  assert.deepEqual(
    [
      isDue([], ago(0), 7),
      isDue(f(6), ago(0), 7),
      isDue(f(7), ago(0), 7),
      isDue(f(0), ago(0), 1),
      isDue(f(-3), ago(0), 7),
    ],
    [true, false, true, false, true],
  );
  // What may go: older than the limit, never the newest, nothing at all with 0
  assert.deepEqual(
    expired(f(0, 7, 14, 15, 21), ago(0), 14).map((x: any) => x.day),
    [ago(15), ago(21)],
  );
  assert.deepEqual(expired(f(60), ago(0), 14), []);
  assert.deepEqual(expired(f(0, 400), ago(0), 0), []);

  // Files that are not this PC's automatic backups survive
  const mine = [
    `Resona backup ${ago(300)}.resona`,
    `Resona auto backup ${ago(300)} (OTHER-PC).resona`,
    `Resona auto backup 2020-99-99${fileName('').slice('Resona auto backup '.length)}`,
    'holiday.jpg',
  ];
  for (const n of [
    ...mine,
    fileName(ago(7)),
    fileName(ago(20)),
    fileName(ago(30)),
    fileName(ago(8)) + '.part',
  ])
    await put(n);

  // A failed one deletes nothing, leaves no half file
  await assert.rejects(save('hello', 14, 99));
  assert.deepEqual(
    await names(),
    [...mine, fileName(ago(7)), fileName(ago(20)), fileName(ago(30))].sort(),
  );
  assert.equal((await calls['backup:info'](7)).due, true);

  assert.deepEqual(await save('hello', 14), { deleted: 2 });
  assert.deepEqual(await names(), [...mine, fileName(ago(0)), fileName(ago(7))].sort());
  assert.equal(await fs.readFile(path.join(dir, fileName(ago(0))), 'utf8'), 'hello');
  const info = await calls['backup:info'](7);
  assert.deepEqual([info.due, info.count, info.last], [false, 2, { day: ago(0), bytes: 5 }]);
  // Same day again replaces that day's file
  await save('hello again', 14);
  assert.equal(await fs.readFile(path.join(dir, fileName(ago(0))), 'utf8'), 'hello again');
  assert.deepEqual(await listBackups(path.join(dir, 'missing')), []);
} finally {
  await fs.rm(dir, { recursive: true, force: true });
}
console.log('auto backup ok');
