// Automatic backups: where they go, when the next one is due, and which old ones may be deleted.
// The page builds the backup and sends it in pieces; it never chooses a path or a file name.
import fs from 'fs/promises';
import path from 'path';
import os from 'os';

// The PC's name keeps two computers that share a synced folder from replacing each other's files
const HOST =
  os
    .hostname()
    .replace(/[^\w-]/g, '_')
    .slice(0, 40) || 'PC';
const PREFIX = 'Resona auto backup ';
const SUFFIX = ` (${HOST}).resona`;
export const fileName = day => PREFIX + day + SUFFIX;
export const dayKey = d =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);

// This PC's automatic backups in a folder, newest first. Anything else in there, manual backups included, is not listed.
export const listBackups = async dir => {
  const names = await fs.readdir(dir).catch(e => {
    if (e.code === 'ENOENT') return [];
    throw e;
  });
  const days = names
    .filter(n => n.startsWith(PREFIX) && n.endsWith(SUFFIX))
    .map(n => n.slice(PREFIX.length, -SUFFIX.length))
    .filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(Date.parse(d)));
  return days
    .sort()
    .reverse()
    .map(day => ({ day, name: fileName(day) }));
};

// A newest file from the future means the clock was wrong: back up rather than wait for that day
export const isDue = (files, today, everyDays) => {
  if (!files.length) return true;
  const age = daysBetween(files[0].day, today);
  return age < 0 || age >= everyDays;
};

// Older than keepDays, but never the newest; keepDays 0 = keep all
export const expired = (files, today, keepDays) =>
  keepDays > 0 ? files.slice(1).filter(f => daysBetween(f.day, today) > keepDays) : [];

export const registerAutoBackup = (ipcMain, { getDir, chooseDir, openDir }) => {
  let open = null; // the file being written: { handle, part, target, dir, day }
  const abandon = async () => {
    const o = open;
    open = null;
    if (!o) return;
    await o.handle.close().catch(() => {});
    await fs.rm(o.part, { force: true }).catch(() => {});
  };

  ipcMain.handle('backup:info', async (event, everyDays) => {
    const dir = getDir();
    const files = await listBackups(dir);
    const bytes = files.length ? (await fs.stat(path.join(dir, files[0].name))).size : 0;
    return {
      dir,
      last: files.length ? { day: files[0].day, bytes } : null,
      count: files.length,
      due: isDue(files, dayKey(new Date()), Number(everyDays) || 7),
    };
  });
  ipcMain.handle('backup:choose-folder', chooseDir);
  ipcMain.handle('backup:open-folder', async () => {
    await fs.mkdir(getDir(), { recursive: true });
    await openDir(getDir());
  });

  ipcMain.handle('backup:begin', async () => {
    await abandon();
    const dir = getDir();
    const day = dayKey(new Date());
    await fs.mkdir(dir, { recursive: true });
    // Left behind when Resona was closed halfway through one
    for (const n of await fs.readdir(dir))
      if (n.startsWith(PREFIX) && n.endsWith(SUFFIX + '.part'))
        await fs.rm(path.join(dir, n), { force: true });
    const target = path.join(dir, fileName(day));
    const part = target + '.part';
    open = { handle: await fs.open(part, 'w'), part, target, dir, day };
  });
  ipcMain.handle('backup:append', async (event, data) => {
    if (!open) throw new Error('No backup in progress');
    try {
      await open.handle.writeFile(Buffer.from(data));
    } catch (e) {
      await abandon();
      throw e;
    }
  });
  // Only once the new file is complete on disk does it get its name, and only then may old ones go
  ipcMain.handle('backup:finish', async (event, bytes, keepDays) => {
    if (!open) throw new Error('No backup in progress');
    const { handle, part, target, dir, day } = open;
    try {
      await handle.sync();
      if ((await handle.stat()).size !== bytes) throw new Error('The backup is incomplete');
      await handle.close();
      await fs.rename(part, target);
      open = null;
    } catch (e) {
      await abandon();
      throw e;
    }
    let deleted = 0;
    for (const f of expired(await listBackups(dir), day, Number(keepDays) || 0))
      await fs.rm(path.join(dir, f.name)).then(
        () => deleted++,
        () => {},
      ); // in use: next time
    return { deleted };
  });
};
