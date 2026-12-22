import React, { useState, useEffect, useLayoutEffect, useRef, useMemo } from 'react';
import confetti from 'canvas-confetti';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import type { UpdateInfo } from 'velopack';

import { Button } from './components/Button';
import { Modal } from './components/Modal';
import { Card } from './components/Card';
import { CountUp, Sparkline, MiniBars } from './components/Lively';
import { ExerciseBadge, guessKind, RoutineBar } from './components/Badges';
import type { BackgroundConfig } from './electron';
import { Segmented } from './components/Segmented';
import { Sidebar, Route, PROGRESS_PAGES, SETTINGS_PAGES } from './components/shell/Sidebar';
import { TitleBar } from './components/shell/TitleBar';
import { LevelProgressModal } from './components/LevelProgressModal';

import {
  AppSettings,
  AppState,
  Recording,
  Routine,
  UserStats,
  TrainingSession,
  Goal,
  PitchDataPoint,
  PitchRange,
  ColorTheme,
  SessionExercise,
} from './types';
import {
  DEFAULT_SETTINGS,
  INITIAL_STATS,
  STORAGE_KEYS,
  ACHIEVEMENTS_LIST,
  XP_PER_MINUTE,
  XP_PER_SESSION,
  XP_LEVEL_BASE,
  THEMES,
  DEFAULT_ROUTINE,
  DEFAULT_PLAN_TEXT,
  ROUTINE_TEMPLATES,
  VOICE_DIRECTIONS,
} from './constants';
import {
  loadFromStorage,
  saveToStorage,
  saveAudioBlob,
  getAudioBlob,
  deleteAudioBlob,
  clearAllAudioBlobs,
  saveSessions,
  replaceSessions,
} from './services/storage';
import { audioService, AudioService } from './services/audio';
import { calculateStreaks } from './services/stats';
import {
  migrateRoutines,
  routineLength,
  copyRoutine,
  planFromDays,
  daysFromPlan,
  fixPlan,
  todayRoutineId,
  WeekPlan,
} from './services/routines';
import { exportAll, ExportItem } from './services/exportRecordings';
import { exportName } from './services/wav';
import {
  RoutinePage,
  RoutinePicker,
  NewRoutineMenu,
  RoutineList,
  WeekPlanEditor,
} from './components/routines/RoutinesView';
import { RoutineNameTitle } from './components/routines/RoutineEditor';
import { ThisWeek } from './components/today/ThisWeek';
import { VoiceCheck, VoiceCheckResult } from './components/session/VoiceCheck';
import { recordedSeconds } from './services/recordingTime';
import {
  checksOf,
  MIN_CHECK_SECONDS,
  VOICE_CHECK_TEXT,
  voiceCheckDue,
} from './services/voiceCheck';
import { RecentSessions } from './components/today/RecentSessions';
import { useWide } from './components/useWide';
import { PageHint } from './components/PageHint';
import { backupProblem, runAutoBackup } from './services/backup';
import { Setup, SetupResult } from './components/onboarding/Setup';
import { Tour, TourStep } from './components/onboarding/Tour';
import { SettingsView } from './components/settings/SettingsView';
import { CommandMenu, Command, matches } from './components/CommandMenu';
import {
  computePitchStats,
  rangeAround,
  rangeCenter,
  strainFromEffort,
  STRAIN_LABELS,
} from './services/pitchStats';
import { RangeBand } from './components/session/RangeBand';
import { RangeEditor } from './components/session/RangeEditor';
import { FocusSession } from './components/session/FocusSession';
import { MicCheck } from './components/session/MicCheck';
import { SessionSummary } from './components/session/SessionSummary';
import { PitchTrend, TrendPoint } from './components/progress/PitchTrend';
import { CompareRecordings } from './components/progress/CompareRecordings';
import { ActivityCalendar } from './components/progress/ActivityCalendar';
import { SessionList, sessionStrain } from './components/progress/SessionList';
import { OtherRecordings } from './components/progress/OtherRecordings';
import { Goals, Achievements } from './components/progress/GoalsAndAchievements';
import { Journey } from './components/progress/Journey';
import { monthRecaps } from './services/recap';
import { medianBrightness } from './services/resonance';
import { version } from './package.json';

// --- INTERFACE SIZE ---
// Big windows (a 1440p monitor) get a larger interface; a fixed size in Settings or Ctrl +/− overrides it
const SIZES = [1, 1.15, 1.3];
const autoSize = (w: number) => (w >= 3400 ? 1.3 : w >= 3000 ? 1.15 : 1); // 1440p stays at 100%; 4K-class windows scale up
const useInterfaceSize = (
  uiScale: AppSettings['uiScale'],
  set: (s: AppSettings['uiScale']) => void,
) => {
  const factor = () =>
    uiScale && uiScale !== 'auto' ? Number(uiScale) : autoSize(window.outerWidth);
  useEffect(() => {
    if (!window.resonaWindow) return; // browser preview: no zoom
    const apply = () => window.resonaWindow!.setZoom(factor());
    apply();
    if (uiScale && uiScale !== 'auto') return;
    window.addEventListener('resize', apply);
    return () => window.removeEventListener('resize', apply);
  }, [uiScale]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const i = SIZES.indexOf(factor());
      if (e.key === '=' || e.key === '+')
        set(String(SIZES[Math.min(SIZES.length - 1, i < 0 ? 1 : i + 1)]) as AppSettings['uiScale']);
      else if (e.key === '-')
        set(String(SIZES[Math.max(0, i < 0 ? 0 : i - 1)]) as AppSettings['uiScale']);
      else if (e.key === '0') set('auto');
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [uiScale]);
};

// --- APPEARANCE ---
// Sets the colour mode and the two accent source colours; index.css derives every token from them in OKLCH.
const useAppearance = (settings: AppSettings) => {
  const [systemDark, setSystemDark] = useState(
    () => window.matchMedia('(prefers-color-scheme: dark)').matches,
  );

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const mode = settings.theme === 'system' ? (systemDark ? 'dark' : 'light') : settings.theme;
  const palette = THEMES[settings.colorTheme] || THEMES.violet;
  const useCustom = settings.colorTheme === 'custom' && settings.customColors;
  const accent = useCustom ? settings.customColors!.primary : palette.primary;
  const accent2 = useCustom ? settings.customColors!.secondary : palette.secondary;

  // Layout effect: tokens are in place before the first paint (index.html pre-sets the mode even earlier)
  useLayoutEffect(() => {
    const root = document.documentElement;
    root.dataset.mode = mode;
    root.style.setProperty('--accent-src', accent);
    root.style.setProperty('--accent2-src', accent2);
    root.classList.toggle('mica', !!window.resonaWindow);
  }, [mode, accent, accent2]);

  // Mica tint and the native caption buttons follow the chosen source
  useEffect(() => {
    window.resonaWindow?.setTheme(settings.theme);
  }, [settings.theme]);
};

// Helper for consistent date keys (YYYY-MM-DD Local)
const getLocalISODate = (d: Date = new Date()) => {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

// --- MAIN APP ---
const App: React.FC<{ initialSessions: TrainingSession[]; loadFailed: boolean }> = ({
  initialSessions,
  loadFailed,
}) => {
  const [appState, setAppState] = useState<AppState>(AppState.IDLE);

  const [settings, setSettings] = useState<AppSettings>(() => {
    const loaded = loadFromStorage(STORAGE_KEYS.SETTINGS, DEFAULT_SETTINGS);
    const migrated = migrateRoutines(
      loaded,
      { routine: DEFAULT_ROUTINE, planText: DEFAULT_PLAN_TEXT },
      () => crypto.randomUUID(),
    );
    // Before the week plan: training days plus one routine. Those days get that routine, the rest are rest days.
    const weekPlan = fixPlan(
      loaded.weekPlan ?? planFromDays(loaded.trainingDays ?? [], migrated.activeRoutineId),
      migrated.routines,
    );
    return {
      ...DEFAULT_SETTINGS,
      ...loaded,
      // ≤1.0.5 had one routine plus a free-text plan; both carry over into the routines list
      ...migrated,
      weekPlan,
      trainingDays: daysFromPlan(weekPlan),
      // Older versions stored one target pitch; turn it into a range around it
      targetRange:
        loaded.targetRange ?? rangeAround(loaded.targetPitch ?? DEFAULT_SETTINGS.targetPitch),
    };
  });

  const [stats, setStats] = useState<UserStats>(() =>
    loadFromStorage(STORAGE_KEYS.STATS, INITIAL_STATS),
  );
  const [recordings, setRecordings] = useState<Recording[]>(() =>
    loadFromStorage(STORAGE_KEYS.RECORDINGS, []),
  );
  const [sessions, setSessions] = useState<TrainingSession[]>(initialSessions);
  // Voice checks are kept with the sessions but aren't training: trends, medians and recaps leave them out
  const training = useMemo(() => sessions.filter(s => s.mode !== 'check'), [sessions]);
  const [goals, setGoals] = useState<Goal[]>(() => loadFromStorage(STORAGE_KEYS.GOALS, []));
  const [appVersion, setAppVersion] = useState(version);

  // Update State
  const [updateAvailable, setUpdateAvailable] = useState<UpdateInfo | null>(null);

  // Modals & UI State
  const [route, setRoute] = useState<Route>({ section: 'today', sub: '' });
  const [showLevelModal, setShowLevelModal] = useState(false);
  const [showCommands, setShowCommands] = useState(false);

  // Navigation State
  // `at` makes a repeat jump to the same session a new request
  const [highlight, setHighlight] = useState<{ id: string; at: number } | null>(null);

  // Session State
  const [sessionKind, setSessionKind] = useState<'routine' | 'free' | 'check'>('routine');
  const [sessionRoutineId, setSessionRoutineId] = useState('');
  const [trainAnyway, setTrainAnyway] = useState(false); // rest day on Today, but the user wants to train
  const [halfTime, setHalfTime] = useState(false); // "Shorter session" after a strained week
  const baseRoutine =
    settings.routines.find(r => r.id === sessionRoutineId) ?? activeRoutineOf(settings);
  const sessionRoutine = halfTime
    ? {
        ...baseRoutine,
        name: `${baseRoutine.name} (half time)`,
        blocks: baseRoutine.blocks.map(b =>
          b.duration ? { ...b, duration: Math.max(15, Math.round(b.duration / 2)) } : b,
        ),
      }
    : baseRoutine;
  const [lastResult, setLastResult] = useState<{
    sessionId: string;
    xpGained: number;
    levelUpTo: number | null;
  } | null>(null);
  const startTimeRef = useRef<number>(0);
  const endTimeRef = useRef<number>(0);
  // Refs (not state) so the 50ms pitch interval sees the live value
  const pausedRef = useRef(false);
  const pauseStartRef = useRef(0);
  const pausedTotalRef = useRef(0);
  const pitchDataRef = useRef<PitchDataPoint[]>([]);
  const exercisesRef = useRef<SessionExercise[]>([]);
  const skipRecordingRef = useRef(false); // the exercise on screen isn't recorded
  const pitchIntervalRef = useRef<number | null>(null);
  const finishingRef = useRef(false);
  const savedRef = useRef(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [tempRecordingBlob, setTempRecordingBlob] = useState<Blob | null>(null);

  // Status: transient title-bar note that clears itself
  const [statusMessage, setStatusMessage] = useState('Ready');
  useEffect(() => {
    if (statusMessage === 'Ready') return;
    const id = window.setTimeout(() => setStatusMessage('Ready'), 5000);
    return () => clearTimeout(id);
  }, [statusMessage]);

  //XP Event Logic
  const dailyXpBonus = useMemo(() => {
    const d = new Date();
    const dateStr = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    let hash = 0;
    for (let i = 0; i < dateStr.length; i++) {
      hash = (hash << 5) - hash + dateStr.charCodeAt(i);
      hash |= 0;
    }
    const rand = Math.abs(hash % 100);

    // 1% Chance for 5x
    if (rand < 1) return 5;
    // 5% Chance for 3x (1 to 6)
    if (rand < 6) return 3;
    // 15% Chance for 2x (6 to 21)
    if (rand < 21) return 2;

    return 1;
  }, []);

  useEffect(() => {
    if (window.velopackApi) {
      window.velopackApi.getVersion().then(setAppVersion);
      if (settings.checkUpdatesOnStartup) {
        window.velopackApi
          .checkForUpdates()
          .then(update => {
            if (update) setUpdateAvailable(update);
          })
          .catch(console.error);
      }
    }
  }, []);

  // Persistence
  const [loadNotice, setLoadNotice] = useState(loadFailed);
  const warnUnsaved = () =>
    setStatusMessage('Your last change couldn’t be saved. Check free disk space');
  const persist = (key: string, value: unknown) => {
    if (!saveToStorage(key, value)) warnUnsaved();
  };
  useEffect(() => persist(STORAGE_KEYS.SETTINGS, settings), [settings]);
  useEffect(() => persist(STORAGE_KEYS.STATS, stats), [stats]);
  useEffect(() => persist(STORAGE_KEYS.RECORDINGS, recordings), [recordings]);
  useEffect(() => {
    saveSessions(sessions).catch(e => {
      console.error('Sessions not saved', e);
      warnUnsaved();
    });
  }, [sessions]);
  useEffect(() => persist(STORAGE_KEYS.GOALS, goals), [goals]);

  // Recalc streak on load, when the schedule changes, and when rest days change
  useEffect(() => {
    const { currentStreak } = calculateStreaks(
      Object.fromEntries(Object.keys(stats.history).map(k => [k, true])),
      stats.sickDays,
      settings.trainingDays,
    );
    if (currentStreak !== stats.currentStreak) {
      setStats(prev => ({ ...prev, currentStreak }));
    }
  }, [settings.trainingDays, stats.sickDays]);

  // --- XP & Level System ---
  const levelProgress = useMemo(() => {
    const xpForNextLevel = stats.level * XP_LEVEL_BASE;
    if (xpForNextLevel <= 0) return 0;
    return Math.min(100, (stats.xp / xpForNextLevel) * 100);
  }, [stats.xp, stats.level]);

  // --- Navigation Helpers ---
  const jumpToSession = (sessionId: string) => {
    if (!sessions.some(s => s.id === sessionId)) return; // e.g. a kept strain mark whose session was deleted
    setHighlight({ id: sessionId, at: Date.now() });
    setRoute({ section: 'progress', sub: 'sessions' });
  };

  // --- Session Flow ---

  // The routine is fixed when the session starts, so passing midnight mid-session can't swap it
  const initiateSession = (
    kind: 'routine' | 'free',
    routineId = activeRoutineOf(settings).id,
    half = false,
  ) => {
    setHalfTime(half);
    setSessionKind(kind);
    setSessionRoutineId(routineId);
    // Set here, not in startWorkout: skipping the mic check starts before the new kind and routine have rendered
    skipRecordingRef.current =
      kind === 'routine' &&
      !!settings.routines.find(r => r.id === routineId)?.blocks[0]?.noRecording;
    if (settings.skipPreflight) {
      startWorkout();
    } else {
      setAppState(AppState.PRE_FLIGHT);
    }
  };

  const startWorkout = async () => {
    try {
      await audioService.initialize(settings.inputDeviceId);
      audioService.setGain(settings.micGain);
      await audioService.resume();

      startTimeRef.current = Date.now();
      pausedRef.current = false;
      pausedTotalRef.current = 0;
      pitchDataRef.current = [];
      exercisesRef.current = [];
      finishingRef.current = false;
      savedRef.current = false;
      setSaveError(null);
      setTempRecordingBlob(null);
      setLastResult(null);

      if (settings.enableRecording) {
        audioService.startRecording();
        syncRecorder(); // held from the very start when the first exercise isn't recorded
      }

      if (pitchIntervalRef.current) clearInterval(pitchIntervalRef.current);
      pitchIntervalRef.current = window.setInterval(() => {
        if (pausedRef.current) return;
        const p = audioService.getPitch();
        // Active time (pauses excluded) so pitch data lines up with the paused recording
        const time = Date.now() - startTimeRef.current - pausedTotalRef.current;
        // The live view reads this ref directly; no React state per sample
        const brightness = p > 0 ? audioService.getBrightness(p) : null;
        pitchDataRef.current.push(brightness ? { time, pitch: p, brightness } : { time, pitch: p });
      }, 50);

      setAppState(AppState.TRAINING);
    } catch (e) {
      console.error('Failed to start session:', e);
      setStatusMessage(
        "Microphone unavailable. Check it's connected and allowed in Windows privacy settings",
      );
      setAppState(AppState.IDLE);
    }
  };

  // The recorder runs unless the session is paused or the current exercise isn't recorded
  const syncRecorder = () => {
    if (pausedRef.current || skipRecordingRef.current) audioService.pauseRecording();
    else audioService.resumeRecording();
  };

  const setPaused = (paused: boolean) => {
    if (paused === pausedRef.current) return;
    pausedRef.current = paused;
    if (paused) {
      pauseStartRef.current = Date.now();
    } else {
      pausedTotalRef.current += Date.now() - pauseStartRef.current;
    }
    syncRecorder();
  };

  // Notes when each exercise starts and ends, on the pitch data's clock, for the results per exercise
  const markExercise = (index: number) => {
    const at =
      (pausedRef.current ? pauseStartRef.current : Date.now()) -
      startTimeRef.current -
      pausedTotalRef.current;
    const last = exercisesRef.current.at(-1),
      b = sessionRoutine.blocks[index];
    if (last) last.end = at;
    exercisesRef.current.push({
      id: b.id,
      title: b.title,
      kind: b.icon ?? guessKind(b.title),
      start: last ? at : 0,
      end: at,
      noRecording: b.noRecording,
    });
    skipRecordingRef.current = !!b.noRecording;
    syncRecorder();
  };

  const startVoiceCheck = () => {
    skipRecordingRef.current = false;
    setSessionKind('check');
    setAppState(AppState.PRE_FLIGHT);
  };
  // Drops the reading without saving it
  const discardVoiceCheck = async (next: AppState) => {
    if (finishingRef.current) return;
    finishingRef.current = true;
    if (pitchIntervalRef.current) clearInterval(pitchIntervalRef.current);
    if (settings.enableRecording) await audioService.stopRecording().catch(() => {});
    audioService.close();
    setAppState(next);
  };

  const finishWorkout = async () => {
    // A double click or the last block timing out mid-save must not save twice
    if (finishingRef.current) return;
    finishingRef.current = true;
    if (pitchIntervalRef.current) clearInterval(pitchIntervalRef.current);
    if (pausedRef.current) setPaused(false); // close the open pause so it's subtracted
    endTimeRef.current = Date.now();

    let blob: Blob | null = null;
    try {
      if (settings.enableRecording) {
        blob = await audioService.stopRecording();
        setTempRecordingBlob(blob);
      }
      audioService.close();
      // Autosave, except accidental starts: very short sessions wait for "Save anyway"
      if (activeSeconds() >= minSeconds) await saveSession(blob);
    } catch (e) {
      // Never trap the user in focus mode: land on the not-saved screen with a retry
      console.error('Failed to finish session', e);
      audioService.close();
      setSaveError(
        'Resona couldn’t save this session. Your disk may be full, or the recording failed. Try again, or discard it.',
      );
    }
    setAppState(AppState.POST_SESSION);
    // finishingRef stays set until the next startWorkout: the exiting session view is still clickable
  };

  const retrySave = async () => {
    setSaveError(null);
    try {
      await saveSession(tempRecordingBlob);
    } catch (e) {
      console.error('Retry save failed', e);
      setSaveError('Saving failed again. Check free disk space, then try again.');
    }
  };

  const minSeconds = sessionKind === 'check' ? MIN_CHECK_SECONDS : MIN_SAVED_SECONDS;
  const activeSeconds = () =>
    Math.round((endTimeRef.current - startTimeRef.current - pausedTotalRef.current) / 1000);

  // Milestone confetti in the accent palette, after the summary has entered
  const celebrate = (opts: confetti.Options) => {
    const probe = document.createElement('span');
    document.body.appendChild(probe);
    const hex = (token: string) => {
      probe.style.color = `var(${token})`;
      const c = document.createElement('canvas').getContext('2d')!;
      c.fillStyle = getComputedStyle(probe).color;
      c.fillRect(0, 0, 1, 1);
      const [r, g, b] = c.getImageData(0, 0, 1, 1).data;
      return '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');
    };
    const colors = [hex('--col-primary'), hex('--col-secondary'), hex('--text-main')];
    probe.remove();
    window.setTimeout(() => confetti({ ...opts, colors, disableForReducedMotion: true }), 350);
  };

  const saveSession = async (recordingBlob: Blob | null) => {
    // One save per session, whichever path asks (autosave, "Save anyway", double clicks)
    if (savedRef.current) return;
    savedRef.current = true;
    // Measured at Stop, not at Save, and without paused time
    const endTime = endTimeRef.current;
    const duration = Math.round((endTime - startTimeRef.current - pausedTotalRef.current) / 1000);
    const todayStr = getLocalISODate();

    if (exercisesRef.current.length)
      exercisesRef.current.at(-1)!.end = endTime - startTimeRef.current - pausedTotalRef.current;
    const recordedLength = recordedSeconds({ duration, exercises: exercisesRef.current });
    if (recordedLength === 0) recordingBlob = null; // every exercise was set to not record
    let recordingId: string | undefined;
    let newRec: Recording | undefined;

    if (recordingBlob && recordingBlob.size > 0) {
      recordingId = crypto.randomUUID();
      const filename = `Session_${todayStr}_${stats.totalSessions + 1}`;
      newRec = {
        id: recordingId,
        filename,
        date: endTime,
        duration: recordedLength,
        size: recordingBlob.size,
        targetPitch: rangeCenter(settings.targetRange),
      };
      try {
        await saveAudioBlob(recordingId, recordingBlob);
      } catch (e) {
        savedRef.current = false; // nothing was committed, so a retry may save
        throw e;
      }
    }

    // --- XP Calculation ---
    // Formula: (Base + (Level * Scaling)) + (Mins * PerMin)
    // Scaling: 10 XP per level
    let xpGained = 0;

    if (!settings.disableLeveling) {
      const levelBonus = stats.level * 10;
      const sessionBase = XP_PER_SESSION + levelBonus;
      const durationBonus = Math.round((duration / 60) * XP_PER_MINUTE);

      xpGained = sessionBase + durationBonus;

      // Apply Daily Multiplier
      xpGained *= dailyXpBonus;
    }

    let newXp = stats.xp + xpGained;
    let newLevel = stats.level;

    // Loop: one big session (e.g. on a 5x day) can cross several levels
    while (!settings.disableLeveling && newXp >= newLevel * XP_LEVEL_BASE) {
      newXp -= newLevel * XP_LEVEL_BASE;
      newLevel++;
    }

    const isRoutine = sessionKind === 'routine',
      isCheck = sessionKind === 'check';
    const newSession: TrainingSession = {
      id: crypto.randomUUID(),
      startTime: startTimeRef.current,
      endTime,
      duration,
      recordingId,
      pitchData: pitchDataRef.current,
      targetPitch: rangeCenter(settings.targetRange),
      targetRange: settings.targetRange,
      routineUsed: isRoutine ? sessionRoutine.id : undefined,
      routineName: isRoutine ? sessionRoutine.name : undefined,
      mode: isCheck ? 'check' : isRoutine ? 'structured' : 'simple',
      exercises: isRoutine ? exercisesRef.current : undefined,
      checkText: isCheck ? checkText : undefined,
    };

    const updatedSessions = [newSession, ...sessions];
    // On disk before anything says it's saved; otherwise the not-saved screen offers a retry
    try {
      await saveSessions(updatedSessions);
    } catch (e) {
      savedRef.current = false;
      if (recordingId) await deleteAudioBlob(recordingId).catch(() => {}); // a retry stores it again
      throw e;
    }
    if (newRec) setRecordings(prev => [newRec, ...prev]);
    if (isCheck) {
      // not training: no XP, streak, goals or achievements
      setSessions(updatedSessions);
      setLastResult({ sessionId: newSession.id, xpGained: 0, levelUpTo: null });
      setStatusMessage('Voice check saved');
      return;
    }
    if (newLevel > stats.level) celebrate({ particleCount: 140, spread: 90, origin: { y: 0.6 } });

    // Update Stats & Persistent History
    const tempHistory = { ...stats.history };
    tempHistory[todayStr] = (tempHistory[todayStr] || 0) + duration;

    // Update Session Counts (New Persistent Store)
    const tempSessionCounts = { ...stats.sessionCounts };
    tempSessionCounts[todayStr] = (tempSessionCounts[todayStr] || 0) + 1;

    const streakMap: { [key: string]: boolean } = {};
    Object.keys(tempHistory).forEach(k => (streakMap[k] = true));
    const { currentStreak } = calculateStreaks(streakMap, stats.sickDays, settings.trainingDays);

    // Health trends get their entry when the user rates strain on the summary
    const tempStats: UserStats = {
      ...stats,
      totalSessions: stats.totalSessions + 1,
      totalTrainingTime: stats.totalTrainingTime + duration,
      currentStreak,
      lastTrainingDate: endTime,
      history: tempHistory,
      sessionCounts: tempSessionCounts,
      xp: newXp,
      level: newLevel,
    };

    // Update Goals - Relative Tracking Logic
    const updatedGoals = goals.map(g => {
      let currentTotal = 0;
      switch (g.type) {
        case 'sessions':
          currentTotal = tempStats.totalSessions;
          break;
        case 'duration':
          currentTotal = Math.floor(tempStats.totalTrainingTime / 60);
          break;
        case 'streak':
          currentTotal = tempStats.currentStreak;
          break;
      }

      const startVal = g.startValue || 0;
      const relativeProgress = currentTotal - startVal;

      return {
        ...g,
        current: currentTotal,
        isCompleted: relativeProgress >= g.target,
      };
    });
    setGoals(updatedGoals);

    // Achievement Check
    const newUnlocks: string[] = [];
    ACHIEVEMENTS_LIST.forEach(ach => {
      if (!stats.unlockedAchievements.includes(ach.id)) {
        if (ach.condition(tempStats, updatedSessions)) {
          newUnlocks.push(ach.id);
          celebrate({ particleCount: 90, spread: 70, origin: { y: 0.6 } });
        }
      }
    });

    tempStats.unlockedAchievements = [...stats.unlockedAchievements, ...newUnlocks];

    setSessions(updatedSessions);
    setStats(tempStats);
    setLastResult({
      sessionId: newSession.id,
      xpGained,
      levelUpTo: newLevel > stats.level ? newLevel : null,
    });
    setStatusMessage('Session saved');
  };

  // Summary edits patch the already-saved session (optimistic, no separate save step)
  const updateLastSession = (patch: (s: TrainingSession) => TrainingSession) => {
    if (!lastResult) return;
    setSessions(prev => prev.map(s => (s.id === lastResult.sessionId ? patch(s) : s)));
  };

  const handleStrain = (strain: number) => {
    const session = sessions.find(s => s.id === lastResult?.sessionId);
    if (!session) return;
    updateLastSession(s => ({ ...s, healthLog: { ...s.healthLog, strain, effort: strain * 2 } }));
    // One health-trend entry per session, keyed by its end time
    const entry = { date: session.endTime, effort: strain * 2, duration: session.duration };
    setStats(prev => ({
      ...prev,
      healthTrends: [
        ...(prev.healthTrends || []).filter(t => t.date !== session.endTime),
        entry,
      ].sort((a, b) => a.date - b.date),
    }));
  };

  const handleSessionNote = (note: string) =>
    updateLastSession(s => ({ ...s, notes: note.trim() || undefined }));

  const closeSummary = () => {
    setAppState(AppState.IDLE);
    setTempRecordingBlob(null);
    setLastResult(null);
  };

  const handleClaimGoal = (goalId: string) => {
    const goal = goals.find(g => g.id === goalId);
    if (!goal) return;

    // Confetti Effect
    celebrate({ particleCount: 120, spread: 80, origin: { y: 0.7 } });

    // Move to history
    const completedGoal = { ...goal, completedAt: Date.now() };
    const newHistory = [completedGoal, ...(stats.goalHistory || [])];

    setStats(prev => ({ ...prev, goalHistory: newHistory }));
    setGoals(prev => prev.filter(g => g.id !== goalId));
  };

  // Confirmation happens in the UI (ConfirmButton)
  const handleDeleteHistoryEntry = (goalId: string) => {
    setStats(prev => ({
      ...prev,
      goalHistory: (prev.goalHistory || []).filter(g => g.id !== goalId),
    }));
  };

  const toggleRestDay = (day: string) => {
    setStats(prev => {
      const sickDays = { ...prev.sickDays };
      if (sickDays[day]) delete sickDays[day];
      else sickDays[day] = true;
      return { ...prev, sickDays };
    });
  };

  // A stretch of days off (ill, travelling): every day without training becomes a rest day
  const markTimeOff = (from: string, to: string) => {
    setStats(prev => {
      const sickDays = { ...prev.sickDays };
      const [y, m, d] = from.split('-').map(Number);
      for (
        let day = new Date(y, m - 1, d), k = from;
        k <= to;
        day.setDate(day.getDate() + 1), k = getLocalISODate(day)
      ) {
        if (!prev.history[k]) sickDays[k] = true;
      }
      return { ...prev, sickDays };
    });
    setStatusMessage('Time off marked as rest days');
  };

  // Delete Session
  const handleDeleteSession = async (id: string) => {
    const session = sessions.find(s => s.id === id);
    if (!session) return;

    if (settings.deleteSessionWithRecording && session.recordingId) {
      try {
        await deleteAudioBlob(session.recordingId);
        setRecordings(prev => prev.filter(r => r.id !== session.recordingId));
      } catch (e) {
        console.error('Failed to delete sync recording', e);
      }
    }

    if (!settings.retainAnalytics) {
      const newTrends = (stats.healthTrends || []).filter(t => t.date !== session.endTime);
      setStats(prev => ({ ...prev, healthTrends: newTrends }));
    }

    setSessions(prev => prev.filter(s => s.id !== id));
  };

  // Delete Recording
  const handleDeleteRecording = async (id: string) => {
    try {
      await deleteAudioBlob(id);
      setRecordings(prev => prev.filter(r => r.id !== id));

      if (settings.deleteSessionWithRecording) {
        const session = sessions.find(s => s.recordingId === id);
        if (session && !settings.retainAnalytics) {
          const newTrends = (stats.healthTrends || []).filter(t => t.date !== session.endTime);
          setStats(prev => ({ ...prev, healthTrends: newTrends }));
        }
        setSessions(prev => prev.filter(s => s.recordingId !== id));
      } else {
        // Keep the session, but stop pointing at audio that no longer exists
        setSessions(prev =>
          prev.map(s => (s.recordingId === id ? { ...s, recordingId: undefined } : s)),
        );
      }
    } catch (e) {
      console.error('Failed to delete recording', e);
    }
  };

  const handleBulkDeleteSessions = async (ids: string[]) => {
    const sessionsToDelete = sessions.filter(s => ids.includes(s.id));

    if (settings.deleteSessionWithRecording) {
      for (const s of sessionsToDelete) {
        if (s.recordingId) {
          try {
            await deleteAudioBlob(s.recordingId);
          } catch (e) {}
        }
      }
      const recordingIds = sessionsToDelete.map(s => s.recordingId).filter(Boolean) as string[];
      setRecordings(prev => prev.filter(r => !recordingIds.includes(r.id)));
    }

    if (!settings.retainAnalytics) {
      const timestamps = sessionsToDelete.map(s => s.endTime);
      const newTrends = (stats.healthTrends || []).filter(t => !timestamps.includes(t.date));
      setStats(prev => ({ ...prev, healthTrends: newTrends }));
    }

    setSessions(prev => prev.filter(s => !ids.includes(s.id)));
  };

  // The button already says "Install and restart", so no second confirmation
  const installUpdate = async (update: UpdateInfo | null = updateAvailable) => {
    if (!update || !window.velopackApi) return;
    setStatusMessage('Downloading update…');
    try {
      await window.velopackApi.downloadUpdates(update);
      await window.velopackApi.applyUpdates(update);
    } catch (e) {
      console.error('Update failed', e);
      setStatusMessage('Update failed. Try again from Settings');
    }
  };

  // Every stored recording: session ones named by date and routine, loose ones as "Recording"
  const exportItems = (): ExportItem[] => [
    ...sessions
      .filter(s => s.recordingId)
      .map(s => ({ recordingId: s.recordingId!, name: exportName(s.startTime, titleOf(s)) })),
    ...recordings
      .filter(r => !sessions.some(s => s.recordingId === r.id))
      .map(r => ({ recordingId: r.id, name: exportName(r.date, 'Recording') })),
  ];
  const handleExportAll = async () => {
    const res = await exportAll(exportItems(), (done, total) =>
      setStatusMessage(`Exporting ` + (done + 1) + ` of ` + total + `…`),
    );
    if (!res) return null;
    setStatusMessage('Export finished');
    return (
      `Exported ` +
      res.written +
      (res.written === 1 ? ' recording' : ' recordings') +
      (res.failed ? `. ` + res.failed + ` couldn’t be read.` : '.')
    );
  };

  const handleResetApp = async () => {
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

  // --- LAYOUT ---
  useAppearance(settings);
  const wide = useWide();
  useInterfaceSize(settings.uiScale, uiScale => setSettings(s => ({ ...s, uiScale })));

  // --- BACKGROUND (installed app) ---
  // The main process keeps its own copy, so the tray and reminder work while no page is loaded
  const todayISO = getLocalISODate();
  const nameOfRoutine = (id: string | null | undefined) =>
    settings.routines.find(r => r.id === id)?.name ?? null;
  const overrideName = nameOfRoutine(settings.todayOverride?.routineId);
  const background: BackgroundConfig = {
    openAtLogin: !!settings.openAtLogin,
    tray: !!settings.keepInTray,
    reminder: settings.reminder ?? { on: false, time: '18:00' },
    plan: settings.weekPlan.map(nameOfRoutine),
    override:
      settings.todayOverride && overrideName
        ? { date: settings.todayOverride.date, name: overrideName }
        : null,
    skip: [
      ...Object.keys(stats.sickDays || {}).filter(d => d >= todayISO),
      ...(stats.history[todayISO] ? [todayISO] : []),
    ],
  };
  const backgroundKey = JSON.stringify(background);
  useEffect(() => {
    window.resonaWindow?.setBackground?.(background);
  }, [backgroundKey]);

  // Closing mid-session: main asks the page, which saves what was recorded before letting it close
  const [askClose, setAskClose] = useState(false);
  useEffect(() => {
    window.resonaWindow?.setBusy?.(appState === AppState.TRAINING);
  }, [appState]);
  useEffect(() => window.resonaWindow?.onCloseRequested?.(() => setAskClose(true)), []);
  useEffect(() => window.resonaWindow?.onGo?.(() => navigate({ section: 'today', sub: '' })), []);
  const endAndClose = async () => {
    setAskClose(false);
    if (sessionKind === 'check') await discardVoiceCheck(AppState.IDLE);
    else await finishWorkout();
    await new Promise(r => setTimeout(r, 300)); // let the storage effects write before the page unloads
    window.resonaWindow?.closeNow();
  };

  // --- UNDO for deletes (after their confirm) ---
  // Keeps the state from before, plus the audio of any recording the delete may remove
  const [undo, setUndo] = useState<{ label: string; at: number; restore: () => void } | null>(null);
  useEffect(() => {
    if (!undo) return;
    const id = window.setTimeout(() => setUndo(null), 6000);
    return () => clearTimeout(id);
  }, [undo]);
  const undoable = async (
    label: string,
    run: () => unknown,
    recordingIds: (string | undefined)[] = [],
  ) => {
    const before = {
      sessions,
      recordings,
      stats,
      goals,
      plan: {
        routines: settings.routines,
        weekPlan: settings.weekPlan,
        trainingDays: settings.trainingDays,
        activeRoutineId: settings.activeRoutineId,
        todayOverride: settings.todayOverride,
      },
    };
    const audio: [string, Blob][] = [];
    for (const id of new Set(recordingIds.filter((x): x is string => !!x))) {
      const blob = await getAudioBlob(id).catch(() => undefined);
      if (blob) audio.push([id, blob]);
    }
    await run();
    setUndo({
      label,
      at: Date.now(),
      restore: async () => {
        setUndo(null);
        try {
          for (const [id, blob] of audio) await saveAudioBlob(id, blob);
        } catch (e) {
          console.error('Undo: recording audio not restored', e);
        }
        setSessions(before.sessions);
        setRecordings(before.recordings);
        setStats(before.stats);
        setGoals(before.goals);
        setSettings(s => ({ ...s, ...before.plan }));
        setStatusMessage('Restored');
      },
    });
  };
  const inSession = appState !== AppState.IDLE;
  const routineBlocks = activeRoutineOf(settings).blocks;
  const routineIsEmpty = routineBlocks.length === 0;
  const routineMinutes = Math.round(routineBlocks.reduce((a, b) => a + b.duration, 0) / 60);
  const dateLabel = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
  const sessionTitle = sessionKind === 'routine' ? sessionRoutine.name : 'Free session';
  // During a session the exercise card already names it; the title bar stays quiet
  const titleStatus = inSession || statusMessage === 'Ready' ? undefined : statusMessage;
  const setRange = (targetRange: PitchRange) =>
    setSettings(s => ({ ...s, targetRange, targetPitch: rangeCenter(targetRange) }));

  // Median pitch of the last sessions, newest first, for the range band on Today
  const recentMedians = useMemo(
    () =>
      training
        .slice(0, 10)
        .map(s => ({
          id: s.id,
          stats: computePitchStats(s.pitchData, s.targetRange ?? settings.targetRange),
        }))
        .filter(x => x.stats.median !== null),
    [training, settings.targetRange],
  );
  const latest = recentMedians[0];
  // Your usual resonance: the middle of your last 10 sessions that measured it
  const usualBrightness = useMemo(() => {
    const xs = training
      .map(s => medianBrightness(s.pitchData))
      .filter((b): b is number => b !== null)
      .slice(0, 10)
      .sort((a, b) => a - b);
    return xs.length ? xs[Math.floor(xs.length / 2)] : null;
  }, [training]);

  const finishSetup = (r: SetupResult) => {
    audioService.close();
    const isUpdate = sessions.length > 0 || stats.totalSessions > 0;
    setSettings(s => {
      const tpl = ROUTINE_TEMPLATES.find(
        t => t.key === VOICE_DIRECTIONS.find(d => d.key === r.direction)?.template,
      );
      let routines = s.routines,
        activeRoutineId = s.activeRoutineId;
      if (tpl) {
        const copy = copyRoutine(
          { name: tpl.name, blocks: tpl.blocks.map(b => ({ ...b, id: '' })) },
          tpl.name,
          () => crypto.randomUUID(),
        );
        // New install: replace the untouched default. Update: keep everything and add the template.
        routines = isUpdate ? [...s.routines, copy] : [copy];
        activeRoutineId = copy.id;
      }
      const targetRange = r.range ?? s.targetRange;
      const weekPlan = planFromDays(r.trainingDays, activeRoutineId);
      return {
        ...s,
        routines,
        activeRoutineId,
        targetRange,
        targetPitch: rangeCenter(targetRange),
        weekPlan,
        trainingDays: daysFromPlan(weekPlan),
        todayOverride: undefined,
        setupDone: true,
        tourPending: true,
      };
    });
    navigate({ section: 'today', sub: '' });
  };

  // The tour runs after the setup, and again from Settings
  const [tour, setTour] = useState(false);
  const showSetup = !settings.setupDone && !inSession;
  const showTour = (!!settings.tourPending || tour) && !showSetup && !inSession;
  // During setup and tour the app behind can't be used, not with Tab either
  const covered = showSetup || showTour;
  useEffect(() => {
    document.querySelectorAll<HTMLElement>('nav[aria-label="Main"], main').forEach(el => {
      el.inert = covered;
    });
  }, [covered]);

  // Automatic backup: looks shortly after opening and every hour, never during a session. Nothing changes while Resona is closed,
  // so a backup that fell due then is made the next time it opens. Skipped when the sessions couldn't be loaded.
  const auto = settings.autoBackup;
  const [backupRun, setBackupRun] = useState<{ at: number; problem: string | null }>({
    at: 0,
    problem: null,
  });
  const [folderPicks, setFolderPicks] = useState(0); // a newly chosen folder is tried right away
  const mayBackUp = !!auto?.everyDays && !loadFailed && !inSession && !covered;
  useEffect(() => {
    if (!mayBackUp || !auto) return;
    const check = () =>
      runAutoBackup(auto).then(
        saved => {
          if (saved) {
            setBackupRun({ at: Date.now(), problem: null });
            setStatusMessage('Backup saved');
          }
        },
        e => {
          console.error('Automatic backup failed', e);
          setBackupRun({ at: Date.now(), problem: backupProblem(e) });
          setStatusMessage('Automatic backup failed. See Settings › Backup');
        },
      );
    const first = window.setTimeout(check, 4000),
      hourly = window.setInterval(check, 3600_000);
    return () => {
      clearTimeout(first);
      clearInterval(hourly);
    };
  }, [mayBackUp, auto?.everyDays, auto?.keepDays, auto?.recordings, folderPicks]);

  const endTour = (completed: boolean) => {
    // Someone who took the whole tour has read what the page hints say
    setSettings(s => ({
      ...s,
      tourPending: undefined,
      dismissedHints: completed
        ? [
            ...new Set([
              ...(s.dismissedHints || []),
              'today',
              'progress',
              'routines-week',
              'settings',
            ]),
          ]
        : s.dismissedHints,
    }));
    setTour(false);
    navigate({ section: 'today', sub: '' });
  };

  // Opens Then and now on two given sessions; any other way in picks its own
  const [comparePair, setComparePair] = useState<[string, string] | null>(null);
  const compareWithFirst = (id: string, first?: string) => {
    navigate({ section: 'progress', sub: 'compare' });
    if (first) setComparePair([first, id]);
  };
  const navigate = (r: Route) => {
    setRoute(r);
    setHighlight(null);
    setComparePair(null);
  };
  // Week plan: training days are derived from it so the streak code keeps working unchanged
  const setWeekPlan = (weekPlan: WeekPlan) =>
    setSettings(s => ({ ...s, weekPlan, trainingDays: daysFromPlan(weekPlan) }));
  const setRoutines = (routines: AppSettings['routines']) =>
    setSettings(s => {
      const weekPlan = fixPlan(s.weekPlan, routines);
      return { ...s, routines, weekPlan, trainingDays: daysFromPlan(weekPlan) };
    });
  // A pick on Today changes today only; the plan stays
  const pickForToday = (id: string) =>
    setSettings(s => ({
      ...s,
      activeRoutineId: id,
      todayOverride: { date: getLocalISODate(), routineId: id },
    }));

  const goRoutine = (id = activeRoutineOf(settings).id) =>
    navigate({ section: 'routines', sub: id });
  // Settings is one page; the command menu's Settings entries scroll to their heading
  useEffect(() => {
    if (route.section === 'settings' && route.sub)
      document
        .getElementById(`settings-${route.sub}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [route]);

  // One-line explanations, shown until dismissed (Settings › Appearance can bring them back)
  const showHint = (k: string) => !(settings.dismissedHints || []).includes(k);
  const dismissHint = (k: string) =>
    setSettings(s => ({ ...s, dismissedHints: [...(s.dismissedHints || []), k] }));
  const hint = (k: string, text: string) => ({
    show: showHint(k) && !showTour,
    onDismiss: () => dismissHint(k),
    text,
  });

  const trendPoints: TrendPoint[] = useMemo(() => {
    const live: TrendPoint[] = training.map(s => {
      const st = computePitchStats(s.pitchData, s.targetRange ?? settings.targetRange);
      return {
        id: s.id,
        date: s.startTime,
        median: st.median,
        inRangePct: st.inRangePct,
        strain: sessionStrain(s),
        brightness: medianBrightness(s.pitchData),
      };
    });
    // "Persist Analytics": strain from deleted sessions lives on in stats.healthTrends (keyed by end time)
    const ends = new Set(sessions.map(s => s.endTime));
    const kept: TrendPoint[] = (stats.healthTrends || [])
      .filter(t => !ends.has(t.date))
      .map(t => ({
        id: `kept-${t.date}`,
        date: t.date,
        median: null,
        inRangePct: 0,
        strain: strainFromEffort(t.effort),
        kept: true,
      }));
    return [...live, ...kept].sort((a, b) => a.date - b.date);
  }, [training, sessions, stats.healthTrends, settings.targetRange]);

  // Rest today: nothing planned, or the day is marked as time off
  const markedOffToday = !!stats.sickDays[getLocalISODate()];
  // A day without a routine in the week plan is a rest day, whatever was picked or started earlier today.
  // "Train anyway" opens it up; a pick for today only changes which routine runs on a planned day.
  const restToday =
    (settings.weekPlan[new Date().getDay()] == null || markedOffToday) && !trainAnyway;
  const weekDays = (() => {
    const t = new Date();
    t.setHours(0, 0, 0, 0);
    const mon = new Date(t);
    mon.setDate(t.getDate() - ((t.getDay() + 6) % 7));
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(mon);
      d.setDate(mon.getDate() + i);
      return d;
    });
  })();
  const isPlannedDay = (d: Date) =>
    settings.trainingDays.length === 0 || settings.trainingDays.includes(d.getDay());
  const weekPlanned = weekDays.filter(isPlannedDay).length;
  const weekTrained = weekDays.filter(
    d => isPlannedDay(d) && stats.history[getLocalISODate(d)],
  ).length;
  const weekMinutes =
    weekDays.reduce((a, d) => a + (stats.history[getLocalISODate(d)] || 0), 0) / 60;
  const monthPrefix = getLocalISODate().slice(0, 7);
  const monthDays = Object.keys(stats.history).filter(
    k => k.startsWith(monthPrefix) && stats.history[k] > 0,
  ).length;
  const monthMinutes = Math.round(
    Object.keys(stats.history)
      .filter(k => k.startsWith(monthPrefix))
      .reduce((a, k) => a + stats.history[k], 0) / 60,
  );

  // On a rest day: the next day the plan has a routine for
  const nextUp = (() => {
    for (let i = 1; i <= 7; i++) {
      const d = new Date();
      d.setDate(d.getDate() + i);
      const routine = settings.routines.find(x => x.id === settings.weekPlan[d.getDay()]);
      if (routine && !stats.sickDays[getLocalISODate(d)])
        return {
          day: i === 1 ? 'tomorrow' : d.toLocaleDateString('en-US', { weekday: 'long' }),
          routine,
        };
    }
    return null;
  })();

  // The hero card: what today holds and the one big Start button, tinted in the accent like a One UI widget
  const todayStart = restToday ? (
    <section
      data-tour="start"
      className="glass hero-tint rounded-3xl p-6 flex items-center justify-between gap-6"
    >
      <div className="min-w-0">
        <h2 className="text-[28px] font-bold tracking-[-0.025em] leading-tight">
          {markedOffToday ? 'Time off today' : 'Rest day'}
        </h2>
        <p className="mt-1.5 text-[14px] text-text-muted max-w-[46ch]">
          {markedOffToday
            ? 'Today is marked as a rest day, so your streak waits for you.'
            : 'Resting is part of training, and it never breaks your streak.'}
          {nextUp && (
            <>
              {' '}
              Next up {nextUp.day}:{' '}
              <span className="text-text font-medium">{nextUp.routine.name}</span>.
            </>
          )}
        </p>
      </div>
      <Button
        variant="secondary"
        size="lg"
        className="shrink-0"
        onClick={() => setTrainAnyway(true)}
      >
        Train anyway
      </Button>
    </section>
  ) : (
    <section data-tour="start" className="glass hero-tint rounded-3xl p-6">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
        <div className="min-w-0">
          <RoutinePicker
            routines={settings.routines}
            activeId={activeRoutineOf(settings).id}
            onPick={pickForToday}
            onEdit={() => navigate({ section: 'routines', sub: '' })}
          />
          <p className="mt-1 text-[14px] text-text-muted">
            {routineIsEmpty ? (
              <>
                No exercises yet.{' '}
                <button
                  onClick={() => goRoutine()}
                  className="font-medium text-primary hover:underline"
                >
                  Add exercises
                </button>
              </>
            ) : (
              <>
                Today’s routine ·{' '}
                <span className="font-mono tabular-nums">{routineBlocks.length}</span>{' '}
                {routineBlocks.length === 1 ? 'exercise' : 'exercises'} ·{' '}
                {routineLength(activeRoutineOf(settings))}
              </>
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="lg"
            onClick={() => initiateSession('routine')}
            disabled={routineIsEmpty}
            className="min-w-[168px]"
          >
            Start session
          </Button>
          <Button variant="secondary" size="lg" onClick={() => initiateSession('free')}>
            Free session
          </Button>
        </div>
      </div>
      {!routineIsEmpty && <RoutineBar blocks={routineBlocks} className="mt-5" />}
    </section>
  );

  // Your voice: where it started, where it is now (average of the first and last three sessions, as on Progress)
  const voiceTrend = (() => {
    const meds = trendPoints.flatMap(p => (p.median === null ? [] : [{ t: p.date, m: p.median }]));
    if (meds.length < 4) return null;
    const avg = (xs: typeof meds) => Math.round(xs.reduce((a, x) => a + x.m, 0) / xs.length);
    return { from: avg(meds.slice(0, 3)), to: avg(meds.slice(-3)), since: meds[0].t };
  })();
  const pitchCount = trendPoints.filter(p => p.median !== null).length;
  const todayVoice = (
    <Card
      title="Your voice"
      className={pitchCount > 1 ? 'flex-1 flex flex-col' : ''}
      action={
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate({ section: 'progress', sub: 'overview' })}
        >
          Progress
        </Button>
      }
    >
      {voiceTrend && (
        <p className="mb-3 flex flex-wrap items-center gap-x-2.5">
          <span className="tabular-nums text-[28px] font-bold tracking-[-0.03em] leading-tight">
            {voiceTrend.from} → <CountUp value={voiceTrend.to} /> Hz
          </span>
          {voiceTrend.to !== voiceTrend.from && (
            <span className="px-2.5 py-0.5 rounded-full bg-primary/[0.14] text-primary text-[13px] font-semibold tabular-nums">
              {voiceTrend.to > voiceTrend.from ? '+' : '−'}
              {Math.abs(voiceTrend.to - voiceTrend.from)} Hz
            </span>
          )}
          <span className="text-[13.5px] text-text-muted">
            median since {new Date(voiceTrend.since).toLocaleDateString('en-US', { month: 'long' })}
          </span>
        </p>
      )}
      {pitchCount > 1 ? (
        <PitchTrend
          compact
          points={trendPoints}
          range={settings.targetRange}
          onSelect={jumpToSession}
        />
      ) : (
        <RangeBand
          range={settings.targetRange}
          markers={recentMedians.map(m => ({
            hz: m.stats.median!,
            current: true,
            label: String(m.stats.median),
          }))}
        />
      )}
      <p className="mt-3 text-[13px] text-text-muted">
        {latest ? (
          <>
            Last session <span className="tabular-nums text-text">{latest.stats.median}</span> Hz,{' '}
            <span className="tabular-nums text-text">{latest.stats.inRangePct}%</span> in your range
            of{' '}
            <span className="tabular-nums">
              {settings.targetRange.low}–{settings.targetRange.high}
            </span>{' '}
            Hz.
          </>
        ) : (
          'After your first session, your median pitch shows on this scale.'
        )}
      </p>
    </Card>
  );

  // One job: start today's session; the week underneath shows how it's going. Centered, calm on wide screens.
  // Average strain of the last 7 days above "Some effort": suggest a rest day or a shorter session (not once trained or resting today)
  const recentStrain = sessions
    .filter(s => s.startTime >= Date.now() - 7 * 86400000)
    .map(sessionStrain)
    .filter((x): x is number => x !== null);
  const avgStrain = recentStrain.length
    ? recentStrain.reduce((a, b) => a + b, 0) / recentStrain.length
    : 0;
  const strainNote = avgStrain > 3 && !restToday && !stats.history[getLocalISODate()] && (
    <div className="rounded-3xl bg-[oklch(0.75_0.15_70/0.14)] px-5 py-4 text-[14px] leading-relaxed">
      <p>
        Your sessions this week felt{' '}
        <span className="font-medium">
          {STRAIN_LABELS[Math.min(4, Math.round(avgStrain) - 1)].toLowerCase()}
        </span>{' '}
        on average. Going easier today helps your voice recover.
      </p>
      <p className="mt-3 flex flex-wrap gap-2">
        <Button variant="secondary" size="sm" onClick={() => toggleRestDay(getLocalISODate())}>
          Take a rest day
        </Button>
        {!routineIsEmpty && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => initiateSession('routine', undefined, true)}
          >
            Shorter session (half time)
          </Button>
        )}
      </p>
    </div>
  );

  // First week of a month: one line pointing at last month's recap, until opened or dismissed
  const lastMonth = (() => {
    const d = new Date();
    d.setDate(0);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  })();
  const recapNote = new Date().getDate() <= 7 &&
    settings.seenRecap !== lastMonth &&
    Object.keys(stats.history).some(k => k.startsWith(lastMonth)) && (
      <div className="glass rounded-3xl px-5 py-4 flex flex-wrap items-center gap-x-4 gap-y-2">
        <p className="flex-1 min-w-[16rem] text-[14px]">
          <span className="font-semibold">
            Your {new Date(lastMonth + '-01T12:00').toLocaleDateString('en-US', { month: 'long' })}{' '}
            recap is ready.
          </span>{' '}
          <span className="text-text-muted">See how your voice changed last month.</span>
        </p>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            setSettings(s => ({ ...s, seenRecap: lastMonth }));
            navigate({ section: 'progress', sub: 'journey' });
          }}
        >
          See your month
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setSettings(s => ({ ...s, seenRecap: lastMonth }))}
        >
          Dismiss
        </Button>
      </div>
    );

  // Weekly voice check: due a week after the last one, on Today until done or skipped
  const checkText = settings.voiceCheckText ?? VOICE_CHECK_TEXT;
  const checks = checksOf(sessions, checkText);
  const voiceCheckNote = !markedOffToday && voiceCheckDue(sessions, settings.voiceCheckSkipped) && (
    <div className="glass rounded-3xl px-5 py-4 flex flex-wrap items-center gap-x-4 gap-y-2">
      <p className="flex-1 min-w-[16rem] text-[14px]">
        <span className="font-semibold">
          {checks.length ? 'Time for your weekly voice check.' : 'Record your starting point.'}
        </span>{' '}
        <span className="text-text-muted">
          {checks.length
            ? 'Same text, about 30 seconds.'
            : 'Read a short text once a week, about 30 seconds, and hear how your voice changes.'}
        </span>
      </p>
      <div className="flex items-center gap-2">
        <Button variant="secondary" size="sm" onClick={startVoiceCheck}>
          Voice check
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setSettings(s => ({ ...s, voiceCheckSkipped: Date.now() }))}
        >
          Skip this week
        </Button>
      </div>
    </div>
  );
  const voiceCheckRow = (
    <div
      data-tour="voice-check"
      className="flex items-center justify-between gap-4 px-4 py-3 rounded-2xl bg-text/[0.04]"
    >
      <p className="text-[13px] leading-relaxed text-text-muted">
        <span className="block text-[13.5px] font-semibold text-text">Weekly voice check</span>
        {checks.length ? (
          <>
            Last one{' '}
            {new Date(checks.at(-1)!.startTime).toLocaleDateString('en-US', {
              month: 'long',
              day: 'numeric',
            })}
            . Same text every time, so you compare like with like.
          </>
        ) : (
          'The same short text every week, so you compare like with like.'
        )}
      </p>
      <Button variant="secondary" size="sm" onClick={startVoiceCheck}>
        Start
      </Button>
    </div>
  );

  // What today's session will run
  const fmtLen = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const todayExercises = (
    <Card
      title="Today’s exercises"
      action={
        !restToday && (
          <Button variant="ghost" size="sm" onClick={() => goRoutine()}>
            Edit routine
          </Button>
        )
      }
    >
      {restToday || routineIsEmpty ? (
        <p className="py-2 text-[14px] text-text-muted">
          {restToday ? 'Nothing planned today.' : 'This routine has no exercises yet.'}
        </p>
      ) : (
        <ol className="-mx-2">
          {routineBlocks.map(b => (
            <li
              key={b.id}
              className="grid grid-cols-[2.25rem_minmax(0,1fr)_auto] items-center gap-x-3 px-2 py-2.5 rounded-2xl hover:bg-text/[0.04] transition-colors"
            >
              <ExerciseBadge title={b.title} icon={b.icon} />
              <span className="min-w-0">
                <span className="block text-[14.5px] font-semibold truncate">{b.title}</span>
                {b.description && (
                  <span className="block mt-0.5 text-[13px] leading-relaxed text-text-muted line-clamp-2">
                    {b.description}
                  </span>
                )}
              </span>
              <span className="px-2.5 py-1 rounded-full bg-text/[0.06] font-mono tabular-nums text-[12px] text-text-muted">
                {b.duration ? fmtLen(b.duration) : 'open'}
              </span>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );

  const titleOf = (s: TrainingSession) =>
    s.mode === 'check'
      ? 'Voice check'
      : s.mode === 'simple'
        ? 'Free session'
        : (s.routineName ?? settings.routines.find(r => r.id === s.routineUsed)?.name ?? 'Routine');

  // The last sessions; a row opens it in Progress › Sessions. The card stretches only when there are enough to fill it.
  const pointById = new Map(trendPoints.map(p => [p.id, p]));
  const todayRecent = training.length > 0 && (
    <Card
      title="Recent sessions"
      className={training.length > 5 ? 'flex-1 flex flex-col' : ''}
      action={
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate({ section: 'progress', sub: 'sessions' })}
        >
          All sessions
        </Button>
      }
    >
      <RecentSessions
        onOpen={jumpToSession}
        rows={training.slice(0, 30).map(s => ({
          id: s.id,
          title: titleOf(s),
          length: fmtLen(s.duration),
          date: new Date(s.startTime).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
          }),
          median: pointById.get(s.id)?.median ?? null,
          inRangePct: pointById.get(s.id)?.inRangePct ?? 0,
          pitchData: s.pitchData,
          range: s.targetRange ?? settings.targetRange,
        }))}
      />
    </Card>
  );

  const hour = new Date().getHours();
  const name =
    settings.userName?.trim() === DEFAULT_SETTINGS.userName ? '' : settings.userName?.trim(); // the built-in placeholder isn't a name
  const greeting = `${hour < 5 ? 'Good evening' : hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'}${name ? `, ${name}` : ''}`;
  const trainedTodayMin = Math.round((stats.history[getLocalISODate()] || 0) / 60);
  const todayLine =
    trainedTodayMin > 0
      ? `You trained ${trainedTodayMin} min today. Nice work.`
      : restToday
        ? 'A rest day. Your streak is safe.'
        : stats.currentStreak > 1
          ? `${stats.currentStreak} days in a row. Keep it going.`
          : 'Ready when you are.';

  // Start, the week and the voice on the left; the exercises and recent sessions on the right. Both columns fill the
  // window: the voice chart and the session list take whatever height is left.
  const todayPage = (
    <PageFrame
      title={greeting}
      subtitle={todayLine}
      aside={<span className="text-[14px] font-medium text-text-muted">{dateLabel}</span>}
      hint={hint(
        'today',
        'Start runs the routine shown here; click its name to switch routines. Free session is a stopwatch with live pitch and recording.',
      )}
    >
      <div className="flex-1 grid grid-cols-1 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] gap-5">
        <div className="flex flex-col gap-5 min-w-0">
          {todayStart}
          {/* One note at a time: health first, then the recap (first week of a month only), then the voice check */}
          {strainNote || recapNote || voiceCheckNote}
          <div data-tour="week" className="rounded-3xl">
            <Card>
              <ThisWeek
                secondsByDay={stats.history}
                restDays={stats.sickDays}
                trainingDays={settings.trainingDays}
                trained={weekTrained}
                planned={weekPlanned}
                minutes={weekMinutes}
                onToggleRest={toggleRestDay}
                onTimeOff={markTimeOff}
              />
            </Card>
          </div>
          {todayVoice}
        </div>
        <div className="flex flex-col gap-5 min-w-0">
          {!(restToday && todayRecent) && todayExercises}
          {todayRecent}
        </div>
      </div>
    </PageFrame>
  );

  const lastSession = lastResult ? sessions.find(s => s.id === lastResult.sessionId) : undefined;
  const firstRecorded = training.filter(x => x.recordingId && x.id !== lastSession?.id).at(-1); // sessions are newest first
  // The session before the one just finished, for "vs last time" on the summary
  const previousStats = useMemo(() => {
    if (!lastSession) return undefined;
    const prev = training
      .filter(x => x.id !== lastSession.id && x.startTime < lastSession.startTime)
      .sort((a, b) => b.startTime - a.startTime)[0];
    if (!prev) return undefined;
    const st = computePitchStats(prev.pitchData, prev.targetRange ?? settings.targetRange);
    return { median: st.median, inRangePct: st.inRangePct };
  }, [lastSession?.id]);
  // Best time in range ever (or this week) earns a badge on the summary; needs earlier sessions to compare with
  const summaryBadge = useMemo(() => {
    if (!lastSession) return undefined;
    const pct = (x: TrainingSession) => {
      const st = computePitchStats(x.pitchData, x.targetRange ?? settings.targetRange);
      return st.median === null ? -1 : st.inRangePct;
    };
    const mine = pct(lastSession),
      before = training.filter(x => x.id !== lastSession.id);
    if (mine <= 0 || before.length === 0) return undefined;
    if (mine > Math.max(...before.map(pct))) return 'New personal best';
    const week = before.filter(x => x.startTime >= Date.now() - 7 * 86400000);
    if (week.length && mine > Math.max(...week.map(pct))) return 'Best this week';
    return undefined;
  }, [lastSession?.id]);

  // Full-window focus layer: mic check → training → summary
  const focusLayer = (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={appState}
        className="absolute inset-0"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1, transition: { duration: 0.2, ease: EASE_OUT } }}
        exit={{ opacity: 0, transition: { duration: 0.16, ease: EASE_OUT } }}
      >
        {sessionKind === 'check' &&
          (appState === AppState.PRE_FLIGHT || appState === AppState.TRAINING) && (
            <VoiceCheck
              reading={appState === AppState.TRAINING}
              text={checkText}
              onTextChange={voiceCheckText => setSettings(s => ({ ...s, voiceCheckText }))}
              hasEarlier={checks.length > 0}
              recordingOn={settings.enableRecording}
              dataRef={pitchDataRef}
              onStart={startWorkout}
              onDone={finishWorkout}
              onRestart={() => discardVoiceCheck(AppState.PRE_FLIGHT)}
              onCancel={() => setAppState(AppState.IDLE)}
            />
          )}
        {sessionKind !== 'check' && appState === AppState.PRE_FLIGHT && (
          <MicCheck
            deviceId={settings.inputDeviceId}
            gain={settings.micGain}
            setGain={g => setSettings(s => ({ ...s, micGain: g }))}
            skipNextTime={settings.skipPreflight}
            setSkipNextTime={v => setSettings(s => ({ ...s, skipPreflight: v }))}
            onReady={startWorkout}
            onCancel={() => {
              audioService.close();
              setAppState(AppState.IDLE);
            }}
          />
        )}
        {sessionKind !== 'check' && appState === AppState.TRAINING && (
          <FocusSession
            kind={sessionKind}
            routine={sessionRoutine}
            beepVolume={settings.beepVolume}
            dataRef={pitchDataRef}
            range={settings.targetRange}
            onRangeChange={setRange}
            onPauseChange={setPaused}
            onExercise={markExercise}
            recordingOn={settings.enableRecording}
            onEnd={finishWorkout}
            focus={settings.sessionFocus}
            onFocusChange={sessionFocus => setSettings(s => ({ ...s, sessionFocus }))}
            usualBrightness={usualBrightness}
          />
        )}
        {appState === AppState.POST_SESSION &&
          lastSession?.mode === 'check' &&
          (() => {
            const first = checksOf(sessions, lastSession.checkText).find(
              s => s.id !== lastSession.id,
            );
            return (
              <VoiceCheckResult
                session={lastSession}
                range={lastSession.targetRange ?? settings.targetRange}
                recording={tempRecordingBlob}
                first={first}
                onDone={closeSummary}
                onCompare={
                  first?.recordingId && lastSession.recordingId
                    ? () => compareWithFirst(lastSession.id, first.id)
                    : undefined
                }
              />
            );
          })()}
        {appState === AppState.POST_SESSION &&
          lastSession &&
          lastSession.mode !== 'check' &&
          lastResult && (
            <SessionSummary
              session={lastSession}
              range={lastSession.targetRange ?? settings.targetRange}
              recording={tempRecordingBlob}
              xpGained={lastResult.xpGained}
              levelUpTo={lastResult.levelUpTo}
              onStrain={handleStrain}
              onNote={handleSessionNote}
              onDone={closeSummary}
              badge={summaryBadge}
              previous={previousStats}
              onCompare={
                firstRecorded && lastSession.recordingId
                  ? () => compareWithFirst(lastSession.id, firstRecorded.id)
                  : undefined
              }
            />
          )}
        {appState === AppState.POST_SESSION && !lastResult && (
          <div className="h-full flex p-6">
            <div className="glass rounded-[32px] p-8 w-full max-w-[560px] m-auto">
              <h1 className="text-[30px] font-bold tracking-[-0.03em] leading-tight">
                {sessionKind === 'check' ? 'Voice check' : 'Session'} not saved
              </h1>
              <p
                className={`mt-2 text-[14px] leading-relaxed max-w-[52ch] ${saveError ? 'text-danger' : 'text-text-muted'}`}
              >
                {saveError ?? (
                  <>
                    It lasted{' '}
                    <span className="font-mono tabular-nums text-text">{activeSeconds()}</span> s,
                    under {minSeconds} seconds, so{' '}
                    {sessionKind === 'check'
                      ? 'there’s little to compare. Save it anyway, or discard it and read the text again.'
                      : 'Resona treated it as an accidental start. It doesn’t count toward your streak or XP.'}
                  </>
                )}
              </p>
              <div className="mt-8 flex gap-2">
                <Button variant="ghost" onClick={closeSummary}>
                  Discard
                </Button>
                <Button onClick={retrySave}>{saveError ? 'Try again' : 'Save anyway'}</Button>
              </div>
            </div>
          </div>
        )}
      </motion.div>
    </AnimatePresence>
  );

  // --- PROGRESS ---

  const longestStreak = useMemo(
    () =>
      calculateStreaks(
        Object.fromEntries(Object.keys(stats.history).map(k => [k, true])),
        stats.sickDays,
        settings.trainingDays,
      ).longestStreak,
    [stats.history, stats.sickDays, settings.trainingDays],
  );

  const linkedRecordingIds = new Set(sessions.map(s => s.recordingId).filter(Boolean));
  const otherRecordings = recordings.filter(r => !linkedRecordingIds.has(r.id));
  const totalMinutes = Math.round(stats.totalTrainingTime / 60);
  // The last 8 weeks, this one last: seconds trained per day
  const lastWeeks = Array.from({ length: 8 }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => {
      const day = new Date(weekDays[0]);
      day.setDate(day.getDate() - (7 - w) * 7 + d);
      return stats.history[getLocalISODate(day)] || 0;
    }),
  );

  const openDay = (day: string) => {
    const s = training.find(x => getLocalISODate(new Date(x.startTime)) === day);
    if (s) jumpToSession(s.id);
  };

  const recaps = useMemo(
    () =>
      monthRecaps(
        training.map(s => ({
          startTime: s.startTime,
          median: computePitchStats(s.pitchData, s.targetRange ?? settings.targetRange).median,
          brightness: medianBrightness(s.pitchData),
        })),
        stats.history,
      ),
    [training, stats.history, settings.targetRange],
  );

  const progressTab = PROGRESS_PAGES.some(p => p.id === route.sub) ? route.sub : 'overview';
  const progressTabs: Record<string, React.ReactNode> = {
    // Wide windows: the trend on the left, everything else stacked in a side column, so it fits one screen
    overview: (
      <div className="space-y-5">
        {/* At a glance, like the tiles at the top of a health app */}
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-5">
          <StatTile
            label="Last session"
            value={latest?.stats.median ?? '–'}
            unit="Hz"
            note={`Range ${settings.targetRange.low}–${settings.targetRange.high} Hz`}
            chart={<Sparkline values={recentMedians.map(m => m.stats.median!).reverse()} />}
          />
          <StatTile
            label="Time in range"
            value={latest ? latest.stats.inRangePct : '–'}
            unit="%"
            note="Last session"
            chart={<Sparkline values={recentMedians.map(m => m.stats.inRangePct).reverse()} />}
          />
          <StatTile
            label="This month"
            value={monthDays}
            unit={plural(monthDays, 'day')}
            note={
              longestStreak >= 2
                ? `Longest streak ${longestStreak} days`
                : `${monthMinutes} min trained`
            }
            chart={<MiniBars values={lastWeeks.map(w => w.filter(Boolean).length)} />}
          />
          <StatTile
            label="Total training"
            value={totalMinutes >= 60 ? Math.floor(totalMinutes / 60) : totalMinutes}
            unit={totalMinutes >= 60 ? 'h' : 'min'}
            note={`${stats.totalSessions} ${plural(stats.totalSessions, 'session')}`}
            chart={<MiniBars values={lastWeeks.map(w => w.reduce((a, x) => a + x, 0) / 60)} />}
          />
        </div>
        {/* Trend over two thirds; range and goals stacked beside it, the goals card stretching so both columns end together */}
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
          <Card title="Pitch over time" className="min-w-0 !p-6 xl:col-span-2">
            <PitchTrend
              points={trendPoints}
              range={settings.targetRange}
              onSelect={jumpToSession}
            />
          </Card>
          <div className="flex flex-col gap-5 min-w-0">
            <Card
              title="Your target range"
              action={<RangeEditor range={settings.targetRange} onChange={setRange} />}
            >
              <RangeBand
                range={settings.targetRange}
                markers={recentMedians
                  .map((m, i) => ({
                    hz: m.stats.median!,
                    current: i === 0,
                    label: i === 0 ? String(m.stats.median) : undefined,
                  }))
                  .reverse()}
              />
              <p className="mt-3 text-[13px] text-text-muted">
                {latest ? (
                  <>
                    Last session: median{' '}
                    <span className="font-mono tabular-nums text-text">{latest.stats.median}</span>{' '}
                    Hz,{' '}
                    <span className="font-mono tabular-nums text-text">
                      {latest.stats.inRangePct}%
                    </span>{' '}
                    in range.{recentMedians.length > 1 && ' Grey marks are the sessions before.'}
                  </>
                ) : (
                  'After your first session, your median pitch shows on this scale.'
                )}
              </p>
            </Card>
            <div className="glass rounded-3xl p-5 flex-1">
              <Goals
                goals={goals}
                stats={stats}
                onAdd={g => setGoals(p => [...p, g])}
                onRemove={id =>
                  undoable('Goal removed', () => setGoals(p => p.filter(g => g.id !== id)))
                }
                onClaim={handleClaimGoal}
                onRemoveHistory={id =>
                  undoable('Goal removed from history', () => handleDeleteHistoryEntry(id))
                }
              />
            </div>
          </div>
          <Card className="xl:col-span-3">
            <ActivityCalendar
              minutesByDay={stats.history}
              restDays={stats.sickDays}
              trainingDays={settings.trainingDays}
              onToggleRest={toggleRestDay}
              onOpenDay={openDay}
            />
          </Card>
        </div>
      </div>
    ),
    journey: (
      <Journey
        recaps={recaps}
        sessions={sessions}
        title={titleOf}
        onOpenSession={jumpToSession}
        achievements={<Achievements unlockedIds={stats.unlockedAchievements} />}
      />
    ),

    compare: (
      <div className="glass rounded-3xl p-5">
        <CompareRecordings
          key={comparePair?.join() ?? checks.length}
          sessions={sessions}
          range={settings.targetRange}
          title={titleOf}
          initial={comparePair}
          voiceCheck={voiceCheckRow}
        />
      </div>
    ),
    sessions: (
      <>
        <SessionList
          sessions={sessions}
          range={settings.targetRange}
          title={titleOf}
          highlight={highlight}
          syncDelete={settings.deleteSessionWithRecording}
          onUpdateNote={(id, note) =>
            setSessions(prev =>
              prev.map(s => (s.id === id ? { ...s, notes: note.trim() || undefined } : s)),
            )
          }
          onSetMilestone={(id, milestone) =>
            setSessions(prev => prev.map(s => (s.id === id ? { ...s, milestone } : s)))
          }
          onDelete={id =>
            undoable('Session deleted', () => handleDeleteSession(id), [
              sessions.find(s => s.id === id)?.recordingId,
            ])
          }
          onBulkDelete={ids =>
            undoable(
              `${ids.length} ${ids.length === 1 ? 'session' : 'sessions'} deleted`,
              () => handleBulkDeleteSessions(ids),
              sessions.filter(s => ids.includes(s.id)).map(s => s.recordingId),
            )
          }
          onRemoveRecording={id =>
            undoable('Recording removed', () => handleDeleteRecording(id), [id])
          }
        />
        {otherRecordings.length > 0 && (
          <div className="mt-5 glass rounded-3xl p-5">
            <h3 className="text-[16px] font-bold mb-1">Recordings without a session</h3>
            <p className="text-[13px] text-text-muted mb-3">Kept when their session was deleted.</p>
            <OtherRecordings
              recordings={otherRecordings}
              onDelete={id => undoable('Recording deleted', () => handleDeleteRecording(id), [id])}
            />
          </div>
        )}
      </>
    ),
  };
  const progressPage = (
    <PageFrame
      title="Progress"
      aside={
        <PageTabs
          tabs={PROGRESS_PAGES}
          value={progressTab}
          onChange={sub => navigate({ section: 'progress', sub })}
        />
      }
      hint={hint(
        'progress',
        'Overview shows your pitch over time, your calendar and goals. Then and now plays an early recording against a recent one. Sessions lists everything you saved.',
      )}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.div
          key={progressTab}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: { duration: 0.12, ease: EASE_OUT } }}
          exit={{ opacity: 0, transition: { duration: 0.05 } }}
        >
          {progressTabs[progressTab]}
        </motion.div>
      </AnimatePresence>
    </PageFrame>
  );

  // Routines. Wide windows: week plan on top, list beside the editor. Narrow: the list, or one routine's editor with a way back.
  const shownRoutine = settings.routines.find(r => r.id === route.sub);
  const renameRoutine = (id: string) => (name: string) =>
    setSettings(s => ({ ...s, routines: s.routines.map(r => (r.id === id ? { ...r, name } : r)) }));
  const routineEditor = (routine: Routine) => (
    <RoutinePage
      routine={routine}
      recordingOn={settings.enableRecording}
      routines={settings.routines}
      activeId={plannedTodayId(settings) ?? ''}
      plan={settings.weekPlan}
      onChange={setRoutines}
      onSetActive={pickForToday}
      onSelect={id => goRoutine(id)}
      onStart={id => initiateSession('routine', id)}
      undoable={undoable}
    />
  );
  const newRoutineMenu = (
    <NewRoutineMenu
      onCreate={r => {
        setSettings(s => ({ ...s, routines: [...s.routines, r] }));
        goRoutine(r.id);
      }}
    />
  );
  const selectedRoutine = shownRoutine ?? activeRoutineOf(settings);
  const routinePage = wide ? (
    <PageFrame
      title="Routines"
      aside={newRoutineMenu}
      hint={hint(
        'routines-week',
        'Pick a routine for each day in the week plan; Start runs the one for today. Choose a routine on the left to edit its exercises.',
      )}
    >
      <WeekPlanEditor
        plan={settings.weekPlan}
        routines={settings.routines}
        onChange={setWeekPlan}
      />
      <div className="grid grid-cols-[20rem_minmax(0,1fr)] gap-5 items-start">
        <RoutineList
          routines={settings.routines}
          plan={settings.weekPlan}
          todayId={plannedTodayId(settings)}
          selectedId={selectedRoutine.id}
          onOpen={id => goRoutine(id)}
        />
        <div className="glass rounded-3xl p-6">
          <div className="mb-1 text-[24px] font-bold tracking-[-0.02em]">
            <RoutineNameTitle
              routine={selectedRoutine}
              onRename={renameRoutine(selectedRoutine.id)}
            />
          </div>
          {routineEditor(selectedRoutine)}
        </div>
      </div>
    </PageFrame>
  ) : shownRoutine ? (
    <PageFrame
      back={{ label: 'Routines', onClick: () => goRoutine('') }}
      title={<RoutineNameTitle routine={shownRoutine} onRename={renameRoutine(shownRoutine.id)} />}
    >
      <div className="glass rounded-3xl p-6">{routineEditor(shownRoutine)}</div>
    </PageFrame>
  ) : (
    <PageFrame
      title="Routines"
      aside={newRoutineMenu}
      hint={hint(
        'routines-week',
        'Pick a routine for each day in the week plan; Start runs the one for today. Click a routine below to edit its exercises.',
      )}
    >
      <WeekPlanEditor
        plan={settings.weekPlan}
        routines={settings.routines}
        onChange={setWeekPlan}
      />
      <RoutineList
        routines={settings.routines}
        plan={settings.weekPlan}
        todayId={plannedTodayId(settings)}
        onOpen={id => goRoutine(id)}
      />
    </PageFrame>
  );
  const settingsPage = (
    <PageFrame
      title="Settings"
      hint={hint('settings', 'Changes apply right away. There is nothing to save.')}
    >
      <SettingsView
        settings={settings}
        update={patch => setSettings(s => ({ ...s, ...patch }))}
        stats={stats}
        appVersion={appVersion}
        onReset={handleResetApp}
        onInstallUpdate={installUpdate}
        onShowHintsAgain={() => {
          setSettings(s => ({ ...s, dismissedHints: [] }));
          setStatusMessage('Page hints will show again');
        }}
        backupRun={backupRun}
        onBackupFolder={() => {
          setBackupRun({ at: Date.now(), problem: null });
          setFolderPicks(n => n + 1);
        }}
        onTour={() => setTour(true)}
        onOpenWeekPlan={() => navigate({ section: 'routines', sub: '' })}
        recordingCount={exportItems().length}
        onExportAll={handleExportAll}
      />
    </PageFrame>
  );

  const currentPage =
    route.section === 'today'
      ? todayPage
      : route.section === 'progress'
        ? progressPage
        : route.section === 'routines'
          ? routinePage
          : settingsPage;

  const tourSteps: TourStep[] = [
    {
      go: { section: 'today', sub: '' },
      title: 'Take a look around',
      text: (
        <p>
          Resona listens while you practise and shows how your voice changes over the weeks. Here’s
          a one-minute look at where everything is.
        </p>
      ),
    },
    {
      go: { section: 'today', sub: '' },
      target: 'start',
      title: 'Start training here',
      text: (
        <>
          {restToday && (
            <p>
              Today is a rest day. On training days, <b>Start session</b> is here.
            </p>
          )}
          <p>
            {!restToday && (
              <>
                <b>Start session</b> runs today’s routine.{' '}
              </>
            )}
            First comes a quick microphone check, then each exercise with its timer and your pitch
            live, and a summary at the end.
          </p>
          <p>
            <b>Free session</b> is the same without exercises.
          </p>
        </>
      ),
    },
    {
      go: { section: 'today', sub: '' },
      target: 'week',
      title: 'Your week',
      text: (
        <p>
          Which days are planned and which you’ve trained. Need a break? Click a day to mark it as
          rest. Rest never breaks your streak.
        </p>
      ),
    },
    {
      go: { section: 'progress', sub: 'overview' },
      target: 'tabs',
      title: 'See how your voice changes',
      text: (
        <>
          <p>
            <b>Overview</b>: your pitch over time, target range, goals and calendar.
          </p>
          <p>
            <b>Then and now</b>: play an early recording against a recent one.
          </p>
          <p>
            <b>Sessions</b>: every session with its recording and notes.
          </p>
          <p>
            <b>Journey</b>: month by month.
          </p>
        </>
      ),
    },
    {
      go: { section: 'progress', sub: 'compare' },
      target: 'voice-check',
      title: 'A voice check each week',
      text: (
        <p>
          Read the same short text once a week, about 30 seconds. It’s the clearest way to hear the
          difference later. Today reminds you when it’s time.
        </p>
      ),
    },
    {
      go: { section: 'routines', sub: activeRoutineOf(settings).id },
      target: 'exercise',
      title: 'Change your exercises',
      text: (
        <>
          <p>
            Click an exercise to change its name, length or instructions, and drag it to reorder.
          </p>
          {settings.enableRecording && (
            <p>The microphone symbol leaves an exercise out of the recording.</p>
          )}
        </>
      ),
    },
    {
      go: { section: 'routines', sub: '' },
      target: 'week-plan',
      title: 'Plan your days',
      text: (
        <p>
          Pick a routine for each day. Days set to Rest are free, and Today always shows the right
          one.
        </p>
      ),
    },
    {
      go: { section: 'settings', sub: '' },
      target: 'nav-settings',
      title: 'Make it yours',
      text: (
        <>
          <p>Your name, colors, microphone and a training reminder are in Settings.</p>
          <p>
            Everything stays on this computer, so save a <b>backup</b> there now and then.
          </p>
        </>
      ),
    },
    {
      go: { section: 'today', sub: '' },
      target: 'search',
      title: 'Can’t find something?',
      text: (
        <p>
          Search opens any page, routine or session. <b>Ctrl K</b> does the same. You can take this
          tour again in Settings.
        </p>
      ),
    },
  ];

  // --- COMMAND MENU (Ctrl+K) ---
  const todayKey = getLocalISODate();
  const trainedToday = !!stats.history[todayKey];
  const commands: Command[] = [
    {
      id: 'go-today',
      group: 'Go to',
      label: 'Today',
      run: () => navigate({ section: 'today', sub: '' }),
    },
    ...PROGRESS_PAGES.map(p => ({
      id: `go-progress-${p.id}`,
      group: 'Go to',
      label: p.label,
      detail: 'Progress',
      run: () => navigate({ section: 'progress', sub: p.id }),
    })),
    ...settings.routines.map(r => ({
      id: `go-routine-${r.id}`,
      group: 'Go to',
      label: r.name,
      detail: 'Routine',
      keywords: 'edit routine',
      run: () => goRoutine(r.id),
    })),
    ...SETTINGS_PAGES.map(p => ({
      id: `go-settings-${p.id}`,
      group: 'Go to',
      label: p.label,
      detail: 'Settings',
      keywords: 'settings options',
      run: () => navigate({ section: 'settings', sub: p.id }),
    })),
    ...settings.routines
      .filter(r => r.blocks.length > 0)
      .map(r => ({
        id: `start-${r.id}`,
        group: 'Start a session',
        label: r.name,
        detail: routineLength(r),
        keywords: 'start train routine',
        run: () => initiateSession('routine', r.id),
      })),
    {
      id: 'start-free',
      group: 'Start a session',
      label: 'Free session',
      keywords: 'start train stopwatch',
      run: () => initiateSession('free'),
    },
    {
      id: 'start-check',
      group: 'Start a session',
      label: 'Weekly voice check',
      keywords: 'start read text compare',
      run: startVoiceCheck,
    },
    ...(trainedToday
      ? []
      : [
          {
            id: 'rest-today',
            group: 'Today',
            label: stats.sickDays[todayKey]
              ? 'Unmark today as a rest day'
              : 'Mark today as a rest day',
            keywords: 'sick rest streak',
            run: () => toggleRestDay(todayKey),
          },
        ]),
    {
      id: 'tour',
      group: 'Help',
      label: 'Take the tour',
      keywords: 'help onboarding introduction how',
      run: () => setTour(true),
    },
    ...(['system', 'light', 'dark'] as const)
      .filter(t => t !== settings.theme)
      .map(t => ({
        id: `theme-${t}`,
        group: 'Appearance',
        label: t === 'system' ? 'Follow Windows light or dark' : `Use ${t} mode`,
        keywords: 'theme color mode appearance',
        run: () => setSettings(s => ({ ...s, theme: t })),
      })),
  ];
  // Sessions only show once you type, e.g. "nov 12" or a routine name
  const searchSessions = (q: string): Command[] =>
    sessions
      .map(s => ({
        s,
        label: new Date(s.startTime).toLocaleDateString('en-US', {
          weekday: 'long',
          month: 'long',
          day: 'numeric',
          year: 'numeric',
        }),
      }))
      .filter(({ s, label }) =>
        matches(
          {
            label,
            detail: titleOf(s),
            keywords: new Date(s.startTime).toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
            }),
          },
          q,
        ),
      )
      .slice(0, 8)
      .map(({ s, label }) => ({
        id: `session-${s.id}`,
        group: 'Sessions',
        label,
        detail: titleOf(s),
        run: () => jumpToSession(s.id),
      }));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (appState === AppState.IDLE && !showSetup && !showTour) setShowCommands(o => !o); // not during a session
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [appState, showSetup, showTour]);

  return (
    <MotionConfig reducedMotion="user">
      {/* Sidebar flush on the left from the very top; the title bar is a thin drag strip laid over everything */}
      <div className="h-full relative flex flex-col text-text bg-background">
        <TitleBar status={titleStatus} onDark={showTour} />

        <div className="flex-1 flex min-h-0 relative">
          <Sidebar
            route={route}
            onNavigate={navigate}
            disabled={inSession}
            streak={stats.currentStreak}
            monthDays={monthDays}
            level={stats.level}
            levelProgress={levelProgress}
            showLevel={!settings.disableLeveling}
            xpMultiplier={dailyXpBonus}
            onOpenLevel={() => setShowLevelModal(true)}
            updateVersion={updateAvailable?.TargetFullRelease.Version}
            onUpdate={() => installUpdate()}
            onOpenCommands={() => setShowCommands(true)}
          />

          {/* Content sits right on the canvas; pages group it into cards */}
          <main className="flex-1 min-w-0 relative overflow-clip">
            <AnimatePresence initial={false}>
              <motion.div
                key={
                  route.section === 'routines' && !wide ? `routines/${route.sub}` : route.section
                }
                // Starts below the title strip: nothing scrolls under the window buttons, and everything stays clickable
                className="absolute inset-x-0 bottom-0 top-[var(--titlebar-h)] overflow-y-auto [scrollbar-gutter:stable]"
                // The cards carry the entrance; the old page leaves at once so the two never show through each other
                initial={{ opacity: 0 }}
                animate={{ opacity: 1, transition: { duration: 0.12, ease: EASE_OUT } }}
                exit={{ opacity: 0, transition: { duration: 0.05 } }}
              >
                {currentPage}
              </motion.div>
            </AnimatePresence>
          </main>

          {/* Undo after a delete: bottom centre of the content pane, gone after a few seconds */}
          <div className="pointer-events-none absolute inset-x-0 bottom-5 z-20 flex justify-center">
            <AnimatePresence>
              {undo && (
                <motion.div
                  key={undo.at}
                  role="status"
                  className="pointer-events-auto flex items-center gap-3 h-12 pl-5 pr-2 rounded-full bg-solid border border-[var(--glass-edge)] shadow-pop text-[13.5px] font-medium"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0, transition: { duration: 0.2, ease: EASE_OUT } }}
                  exit={{ opacity: 0, transition: { duration: 0.16, ease: EASE_OUT } }}
                >
                  <span>{undo.label}</span>
                  <Button variant="secondary" size="sm" onClick={undo.restore}>
                    Undo
                  </Button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Focus mode: the session takes the whole window below the title bar; nothing else competes */}
          <AnimatePresence>
            {inSession && (
              <motion.div
                className="absolute inset-0 z-30 bg-background"
                initial={{ opacity: 0, scale: 0.985 }}
                animate={{ opacity: 1, scale: 1, transition: { duration: 0.22, ease: EASE_OUT } }}
                exit={{ opacity: 0, scale: 0.985, transition: { duration: 0.18, ease: EASE_OUT } }}
              >
                {focusLayer}
              </motion.div>
            )}
          </AnimatePresence>

          {/* First launch (and once after updating from 1.0.5): three steps that set things up */}
          <AnimatePresence>
            {showSetup && (
              <motion.div
                className="absolute inset-0 z-40 bg-background"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1, transition: { duration: 0.22, ease: EASE_OUT } }}
                exit={{ opacity: 0, scale: 0.985, transition: { duration: 0.18, ease: EASE_OUT } }}
              >
                <Setup
                  isUpdate={sessions.length > 0 || stats.totalSessions > 0}
                  currentRange={settings.targetRange}
                  trainingDays={settings.trainingDays}
                  deviceId={settings.inputDeviceId}
                  gain={settings.micGain}
                  setGain={g => setSettings(s => ({ ...s, micGain: g }))}
                  onFinish={finishSetup}
                  onSkip={() => {
                    audioService.close();
                    setSettings(s => ({ ...s, setupDone: true, tourPending: true }));
                  }}
                />
              </motion.div>
            )}
          </AnimatePresence>
          <AnimatePresence>
            {showTour && <Tour steps={tourSteps} onGo={navigate} onEnd={endTour} />}
          </AnimatePresence>
        </div>

        <Modal isOpen={askClose} onClose={() => setAskClose(false)} title="End the session?">
          <p className="text-[13.5px] text-text-muted">
            Resona is closing.{' '}
            {sessionKind === 'check'
              ? 'This voice check isn’t finished, so it won’t be saved.'
              : 'What you’ve recorded so far is saved as a session.'}
          </p>
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setAskClose(false)}>
              Keep training
            </Button>
            <Button onClick={endAndClose}>End and close</Button>
          </div>
        </Modal>
        <Modal
          isOpen={loadNotice}
          onClose={() => setLoadNotice(false)}
          title="Your sessions couldn’t be loaded"
        >
          <p className="text-[13.5px] text-text-muted">
            They haven’t been deleted. Close Resona and open it again. Anything you record until
            then is kept too.
          </p>
          <div className="mt-5 flex justify-end">
            <Button onClick={() => setLoadNotice(false)}>OK</Button>
          </div>
        </Modal>
        <LevelProgressModal
          isOpen={showLevelModal}
          onClose={() => setShowLevelModal(false)}
          stats={stats}
        />
        <CommandMenu
          open={showCommands}
          onClose={() => setShowCommands(false)}
          commands={commands}
          search={searchSessions}
        />
      </div>
    </MotionConfig>
  );
};

const EASE_OUT = [0.23, 1, 0.32, 1] as const;
// The routine Start runs; one always exists (the Routines page never deletes the last)
const plannedTodayId = (s: AppSettings) =>
  todayRoutineId(s.weekPlan, s.todayOverride, getLocalISODate(), new Date().getDay());
// Today's routine from the week plan; on a rest day, the last one picked
const activeRoutineOf = (s: AppSettings) =>
  s.routines.find(r => r.id === plannedTodayId(s)) ??
  s.routines.find(r => r.id === s.activeRoutineId) ??
  s.routines[0];
const plural = (n: number, word: string) => (n === 1 ? word : `${word}s`);
const MIN_SAVED_SECONDS = 30; // shorter sessions are treated as accidental until "Save anyway"

// A big number with its label, like the summary tiles of a health app
const StatTile: React.FC<{
  label: string;
  value: number | string;
  unit?: string;
  note?: string;
  chart?: React.ReactNode;
}> = ({ label, value, unit, note, chart }) => (
  <div className="glass rounded-3xl px-5 py-4 flex items-end justify-between gap-4">
    <div className="min-w-0">
      <p className="text-[13px] font-semibold text-text-muted">{label}</p>
      <p className="mt-1.5 flex items-baseline gap-1.5">
        <span className="font-mono tabular-nums text-[32px] font-bold tracking-[-0.03em] leading-none">
          {typeof value === 'number' ? <CountUp value={value} /> : value}
        </span>
        {unit && <span className="text-[14px] font-medium text-text-muted">{unit}</span>}
      </p>
      {note && <p className="mt-1.5 text-[12.5px] text-text-muted truncate">{note}</p>}
    </div>
    {chart && <div className="shrink-0 hidden 2xl:block pb-1">{chart}</div>}
  </div>
);

// One UI page: a large bold title, content below in cards that fill the width beside the sidebar
const PageFrame: React.FC<{
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  aside?: React.ReactNode;
  children: React.ReactNode;
  hint?: { show: boolean; onDismiss: () => void; text: string };
  back?: { label: string; onClick: () => void };
}> = ({ title, subtitle, aside, children, hint, back }) => {
  // Number the cards in reading order, so CSS can stagger their entrance
  const page = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    page.current
      ?.querySelectorAll<HTMLElement>('.glass')
      .forEach((el, i) => el.style.setProperty('--i', String(i)));
  }, []);
  return (
    // The right padding is 10px less than the left: the scrollbar gutter makes up the rest
    <div
      ref={page}
      className="page-in min-h-full flex flex-col pt-3 pb-6 pl-6 pr-3.5 xl:pl-8 xl:pr-[22px]"
    >
      {back && (
        <button
          onClick={back.onClick}
          className="-mt-2 mb-3 -ml-2 h-8 pl-2 pr-3.5 inline-flex items-center gap-1.5 rounded-full text-[13.5px] font-medium text-text-muted hover:text-text hover:bg-text/[0.07] transition-colors"
        >
          <svg width="12" height="12" viewBox="0 0 10 10" aria-hidden="true">
            <path
              d="M6.5 2l-3 3 3 3"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          {back.label}
        </button>
      )}
      <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3 mb-5 min-h-11">
        <div className="flex-1 min-w-fit max-w-full">
          <h1 className="text-[34px] font-bold tracking-[-0.03em] leading-none">{title}</h1>
          {subtitle && <p className="mt-2 text-[15px] text-text-muted">{subtitle}</p>}
        </div>
        {aside}
      </header>
      {hint && (
        <PageHint show={hint.show} onDismiss={hint.onDismiss}>
          {hint.text}
        </PageHint>
      )}
      {children}
    </div>
  );
};

// Tabs inside a page: One UI pill tabs, the filled pill slides between them
const PageTabs: React.FC<{
  tabs: readonly { id: string; label: string }[];
  value: string;
  onChange: (id: string) => void;
}> = ({ tabs, value, onChange }) => (
  <div
    role="tablist"
    data-tour="tabs"
    className="inline-flex p-1 gap-1 rounded-full bg-text/[0.06]"
  >
    {tabs.map(t => (
      <button
        key={t.id}
        role="tab"
        aria-selected={t.id === value}
        onClick={() => onChange(t.id)}
        className={`relative h-9 px-5 rounded-full text-[13.5px] transition-colors ${t.id === value ? 'text-on-primary font-semibold' : 'text-text-muted hover:text-text font-medium'}`}
      >
        {t.id === value && (
          <motion.span
            layoutId="page-tab"
            className="absolute inset-0 rounded-full bg-primary"
            transition={{ duration: 0.25, ease: [0.65, 0, 0.35, 1] }}
          />
        )}
        <span className="relative">{t.label}</span>
      </button>
    ))}
  </div>
);

export default App;
