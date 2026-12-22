import { deleteAudioBlob } from '../services/storage';
import type { TrainingSession } from '../types';
import type { AppData } from './useAppData';

// Deletes sessions and recordings, following the two choices in Settings:
// whether a session and its recording go together, and whether strain marks outlive their session
export const useDeletes = (data: AppData) => {
  const { settings, sessions, setSessions, setRecordings, setStats } = data;

  const forgetStrain = (deleted: TrainingSession[]) => {
    if (settings.retainAnalytics) return;
    const endTimes = new Set(deleted.map(s => s.endTime));
    setStats(prev => ({
      ...prev,
      healthTrends: (prev.healthTrends || []).filter(t => !endTimes.has(t.date)),
    }));
  };

  const deleteSessions = async (ids: string[]) => {
    const deleted = sessions.filter(s => ids.includes(s.id));
    if (settings.deleteSessionWithRecording) {
      for (const { recordingId } of deleted) {
        if (!recordingId) continue;
        try {
          await deleteAudioBlob(recordingId);
          setRecordings(prev => prev.filter(r => r.id !== recordingId));
        } catch (e) {
          console.error('Failed to delete the recording of a session', e);
        }
      }
    }
    forgetStrain(deleted);
    setSessions(prev => prev.filter(s => !ids.includes(s.id)));
  };

  const deleteRecording = async (id: string) => {
    try {
      await deleteAudioBlob(id);
    } catch (e) {
      console.error('Failed to delete recording', e);
      return;
    }
    setRecordings(prev => prev.filter(r => r.id !== id));
    if (settings.deleteSessionWithRecording) {
      forgetStrain(sessions.filter(s => s.recordingId === id));
      setSessions(prev => prev.filter(s => s.recordingId !== id));
    } else {
      // The session stays, but its audio is gone
      setSessions(prev =>
        prev.map(s => (s.recordingId === id ? { ...s, recordingId: undefined } : s)),
      );
    }
  };

  return { deleteSessions, deleteRecording };
};
