import { STORAGE_KEYS } from '../constants';
import { TrainingSession } from '../types';
import { sessionChanges, sessionsToMove } from './sessionChanges';

// Helper to interact with LocalStorage safely
export const loadFromStorage = <T>(key: string, defaultValue: T): T => {
  try {
    const item = localStorage.getItem(key);
    return item ? JSON.parse(item) : defaultValue;
  } catch (error) {
    console.error(`Error loading ${key}`, error);
    return defaultValue;
  }
};

// False when it could not be saved
export const saveToStorage = <T>(key: string, value: T): boolean => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    // Full: the old copy of the sessions can go, they are in their own database by now
    if (oldSessionsCopied && localStorage.getItem(STORAGE_KEYS.SESSIONS) !== null) {
      localStorage.removeItem(STORAGE_KEYS.SESSIONS);
      return saveToStorage(key, value);
    }
    console.error(`Error saving ${key}`, error);
    return false;
  }
};

// --- Sessions: one record each in their own database. localStorage holds about 50 MB, which their pitch data
// can fill. Separate from ResonaDB, because versions up to 2026.12.2 can't open that one at a newer version.
const MOVED_KEY = 'resona_sessions_moved';
let oldSessionsCopied = false;
let stored: TrainingSession[] = [];
let queue: Promise<unknown> = Promise.resolve();

const withSessions = async <T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T> | void,
): Promise<T | undefined> => {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('ResonaSessions', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('sessions', { keyPath: 'id' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    return await new Promise((resolve, reject) => {
      // Strict: done means it is on the disk, not only handed to the system
      const tx = db.transaction('sessions', mode, { durability: 'strict' });
      let request: IDBRequest<T> | void;
      tx.oncomplete = () => resolve(request ? request.result : undefined);
      tx.onabort = () => reject(tx.error);
      // Undo what this transaction did so far, e.g. the clear before a failed restore
      try {
        request = run(tx.objectStore('sessions'));
      } catch (e) {
        reject(e);
        tx.abort();
      }
    });
  } finally {
    db.close();
  }
};

const readAll = async () =>
  ((await withSessions<TrainingSession[]>('readonly', store => store.getAll())) ?? []).sort(
    (a, b) => b.startTime - a.startTime,
  );
const inOrder = <T>(job: () => Promise<T>): Promise<T> => {
  const run = queue.then(job);
  queue = run.catch(() => {});
  return run;
};

// Everything saved so far, newest first
export const readSessions = () => inOrder(readAll);

// At start: also moves sessions over from localStorage.
// shortcut: the old copy stays there so 2026.12.2 still works next to this version; remove it in a later release
export const loadSessions = () =>
  inOrder(async () => {
    stored = await readAll();
    const move = sessionsToMove(
      loadFromStorage<TrainingSession[]>(STORAGE_KEYS.SESSIONS, []),
      stored,
      loadFromStorage(MOVED_KEY, 0),
    );
    if (move.length) {
      await withSessions('readwrite', store => move.forEach(s => store.put(s)));
      stored = await readAll();
    }
    oldSessionsCopied = true;
    if (move.length) saveToStorage(MOVED_KEY, Date.now());
    return stored;
  });

// Writes only what changed; rejects when it could not be saved, and the next call tries again
export const saveSessions = (next: TrainingSession[]) =>
  inOrder(async () => {
    const { put, remove } = sessionChanges(stored, next);
    if (put.length || remove.length) {
      await withSessions('readwrite', store => {
        put.forEach(s => store.put(s));
        remove.forEach(id => store.delete(id));
      });
    }
    stored = next;
  });

// Restore and reset; all or nothing
export const replaceSessions = (next: TrainingSession[]) =>
  inOrder(async () => {
    await withSessions('readwrite', store => {
      store.clear();
      next.forEach(s => store.put(s));
    });
    stored = next;
  });

// Simple wrapper for IndexedDB to store audio blobs
const DB_NAME = 'ResonaDB';
const STORE_NAME = 'recordings';

const openDB = (): Promise<IDBDatabase> => {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
    request.onupgradeneeded = event => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
  });
};

export const saveAudioBlob = async (id: string, blob: Blob): Promise<void> => {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const request = store.put(blob, id);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
};

export const getAudioBlob = async (id: string): Promise<Blob | undefined> => {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const request = store.get(id);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
};

// Clears the store instead of deleteDatabase, which gets blocked by the connections openDB leaves open
export const clearAllAudioBlobs = async (): Promise<void> => {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE_NAME, 'readwrite').objectStore(STORE_NAME).clear();
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
};

export const deleteAudioBlob = async (id: string): Promise<void> => {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const request = store.delete(id);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
};
// Ids of every stored audio blob (for backups)
export const listAudioIds = async (): Promise<string[]> => {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE_NAME, 'readonly').objectStore(STORE_NAME).getAllKeys();
    request.onsuccess = () => resolve(request.result.map(String));
    request.onerror = () => reject(request.error);
  });
};

// Deletes everything and starts Resona like new
export const resetApp = async () => {
  try {
    await clearAllAudioBlobs();
    await replaceSessions([]);
  } catch (e) {
    console.error('Failed to delete recordings or sessions', e);
  }
  window.velopackApi?.clearAppData();
  localStorage.clear();
  window.location.reload();
};
