import { STORAGE_KEYS } from '../constants';
import { AutoBackup, TrainingSession } from '../types';
import {
  clearAllAudioBlobs,
  getAudioBlob,
  listAudioIds,
  readSessions,
  replaceSessions,
  saveAudioBlob,
} from './storage';
import { packBackup, unpackBackup, BackupHeader } from './backupFormat';

const KEYS = Object.values(STORAGE_KEYS);
// Backups from version 1 keep the sessions as one string among the settings
const sessionsOf = (b: ParsedBackup): TrainingSession[] =>
  b.header.version === 1
    ? JSON.parse(b.header.storage[STORAGE_KEYS.SESSIONS] ?? '[]')
    : (b.sessions as TrainingSession[]);

// Settings, stats, goals and sessions (and optionally every recording) as one .resona file
const buildBackup = async (includeRecordings: boolean) => {
  const storage: Record<string, string> = {};
  for (const k of KEYS) {
    if (k === STORAGE_KEYS.SESSIONS) continue;
    const v = localStorage.getItem(k);
    if (v !== null) storage[k] = v;
  }
  const sessions = (await readSessions()).map(s => new Blob([JSON.stringify(s)]));
  const blobs: Blob[] = [...sessions],
    recordings: BackupHeader['recordings'] = [];
  if (includeRecordings) {
    for (const id of await listAudioIds()) {
      const b = await getAudioBlob(id);
      if (b) {
        blobs.push(b);
        recordings.push({ id, type: b.type, size: b.size });
      }
    }
  }
  const file = packBackup(
    {
      version: 2,
      createdAt: Date.now(),
      includesRecordings: includeRecordings,
      storage,
      sessions: sessions.map(s => s.size),
      recordings,
    },
    blobs,
  );
  return { file, sessions: sessions.length, recordings: recordings.length };
};

export const createBackup = async (includeRecordings: boolean) => {
  const { file, sessions, recordings } = await buildBackup(includeRecordings);
  const d = new Date(),
    p = (n: number) => String(n).padStart(2, '0');
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = `Resona backup ${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}.resona`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return { sessions, recordings, bytes: file.size };
};

const PIECE = 8_000_000; // recordings can add up to gigabytes, so the file goes to disk in pieces
let running = false;
// Writes a backup into the chosen folder if one is due. True if it did. Throws if it couldn't; older backups stay then.
export const runAutoBackup = async ({ everyDays, keepDays, recordings }: AutoBackup) => {
  const files = window.resonaFiles;
  if (!files?.backupInfo || !everyDays || running) return false;
  running = true;
  try {
    if (!(await files.backupInfo(everyDays)).due) return false;
    const { file, sessions } = await buildBackup(recordings);
    await files.beginBackup();
    for (let at = 0; at < file.size; at += PIECE)
      await files.appendBackup(await file.slice(at, at + PIECE).arrayBuffer());
    // An empty Resona must never push out backups that still have sessions
    await files.finishBackup(file.size, sessions ? keepDays : 0);
    return true;
  } finally {
    running = false;
  }
};
export const backupProblem = (e: unknown) =>
  /ENOSPC/.test(String(e))
    ? 'There isn’t enough free space for the backup.'
    : 'The backup folder can’t be used right now. Is the drive connected?';

export type ParsedBackup = Awaited<ReturnType<typeof unpackBackup>>;
export const readBackup = async (file: File) => {
  const b = await unpackBackup(file, KEYS);
  const sessions = sessionsOf(b);
  if (!Array.isArray(sessions) || sessions.some(s => typeof s?.id !== 'string'))
    throw new Error('This file can’t be restored: it is damaged.');
  return b;
};
export const summarize = (b: ParsedBackup) => ({
  createdAt: b.header.createdAt,
  sessions: sessionsOf(b).length,
  recordings: b.recordings.length,
  includesRecordings: b.header.includesRecordings,
});

// Replaces this PC's data with the backup. Without recordings in the backup, the audio already here stays.
export const applyBackup = async (b: ParsedBackup) => {
  if (b.header.includesRecordings) {
    // Read every blob first so a damaged file fails before anything is deleted
    const audio = await Promise.all(
      b.recordings.map(async r => ({
        id: r.id,
        blob: new Blob([await r.blob.arrayBuffer()], { type: r.blob.type }),
      })),
    );
    await clearAllAudioBlobs();
    for (const r of audio) await saveAudioBlob(r.id, r.blob);
  }
  await replaceSessions(sessionsOf(b));
  for (const k of KEYS) localStorage.removeItem(k);
  for (const [k, v] of Object.entries(b.header.storage))
    if (k !== STORAGE_KEYS.SESSIONS) localStorage.setItem(k, v);
  window.location.reload();
};
