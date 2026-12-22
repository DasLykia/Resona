import { useEffect, useState } from 'react';
import { getAudioBlob, saveAudioBlob } from '../services/storage';
import type { AppData } from './useAppData';

const VISIBLE_MS = 6000;

export interface Undo {
  label: string;
  at: number;
  restore: () => void;
}

// Runs a delete and offers Undo for a few seconds. recordingIds: recordings whose audio the delete may remove.
export type Undoable = (
  label: string,
  run: () => unknown,
  recordingIds?: (string | undefined)[],
) => Promise<void>;

export const useUndo = (data: AppData, setStatus: (status: string) => void) => {
  const [undo, setUndo] = useState<Undo | null>(null);
  useEffect(() => {
    if (!undo) return;
    const timer = window.setTimeout(() => setUndo(null), VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [undo]);

  const undoable: Undoable = async (label, run, recordingIds = []) => {
    const { sessions, recordings, stats, goals } = data;
    const { routines, weekPlan, trainingDays, activeRoutineId, todayOverride } = data.settings;
    const audio = new Map<string, Blob>();
    for (const id of recordingIds) {
      const blob = id && (await getAudioBlob(id).catch(() => undefined));
      if (blob) audio.set(id, blob);
    }

    const restore = async () => {
      setUndo(null);
      try {
        for (const [id, blob] of audio) await saveAudioBlob(id, blob);
      } catch (e) {
        console.error('Undo: recording audio not restored', e);
      }
      data.setSessions(sessions);
      data.setRecordings(recordings);
      data.setStats(stats);
      data.setGoals(goals);
      data.updateSettings({ routines, weekPlan, trainingDays, activeRoutineId, todayOverride });
      setStatus('Restored');
    };

    await run();
    setUndo({ label, at: Date.now(), restore });
  };
  return { undo, undoable };
};
