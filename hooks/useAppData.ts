import { useEffect, useMemo, useState } from 'react';
import { INITIAL_STATS, STORAGE_KEYS } from '../constants';
import type { AppSettings, Goal, Recording, TrainingSession, UserStats } from '../types';
import { loadSettings } from '../services/settings';
import { calculateStreaks } from '../services/stats';
import { loadFromStorage, saveSessions, saveToStorage } from '../services/storage';

export type AppData = ReturnType<typeof useAppData>;

// Everything Resona remembers. Each part is saved whenever it changes.
export const useAppData = (initialSessions: TrainingSession[], onSaveFailed: () => void) => {
  const [settings, setSettings] = useState(loadSettings);
  const [stats, setStats] = useState<UserStats>(() =>
    loadFromStorage(STORAGE_KEYS.STATS, INITIAL_STATS),
  );
  const [recordings, setRecordings] = useState<Recording[]>(() =>
    loadFromStorage(STORAGE_KEYS.RECORDINGS, []),
  );
  const [sessions, setSessions] = useState(initialSessions); // newest first
  const [goals, setGoals] = useState<Goal[]>(() => loadFromStorage(STORAGE_KEYS.GOALS, []));

  const save = (key: string, value: unknown) => {
    if (!saveToStorage(key, value)) onSaveFailed();
  };
  useEffect(() => save(STORAGE_KEYS.SETTINGS, settings), [settings]);
  useEffect(() => save(STORAGE_KEYS.STATS, stats), [stats]);
  useEffect(() => save(STORAGE_KEYS.RECORDINGS, recordings), [recordings]);
  useEffect(() => save(STORAGE_KEYS.GOALS, goals), [goals]);
  useEffect(() => {
    saveSessions(sessions).catch(e => {
      console.error('Sessions not saved', e);
      onSaveFailed();
    });
  }, [sessions]);

  // The streak also moves without a session: when days pass, and when the plan or the rest days change
  useEffect(() => {
    const { currentStreak } = calculateStreaks(
      stats.history,
      stats.sickDays,
      settings.trainingDays,
    );
    if (currentStreak !== stats.currentStreak) setStats(prev => ({ ...prev, currentStreak }));
  }, [settings.trainingDays, stats.sickDays]);

  // Voice checks are kept with the sessions but aren't training, so trends and recaps leave them out
  const training = useMemo(() => sessions.filter(s => s.mode !== 'check'), [sessions]);

  const updateSettings = (patch: Partial<AppSettings>) => setSettings(s => ({ ...s, ...patch }));
  const updateSession = (id: string, patch: Partial<TrainingSession>) =>
    setSessions(prev => prev.map(s => (s.id === id ? { ...s, ...patch } : s)));

  return {
    settings,
    setSettings,
    updateSettings,
    stats,
    setStats,
    recordings,
    setRecordings,
    sessions,
    setSessions,
    updateSession,
    training,
    goals,
    setGoals,
  };
};
