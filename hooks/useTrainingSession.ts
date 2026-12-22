import { useRef, useState } from 'react';
import { celebrate } from '../components/celebrate';
import { guessKind } from '../components/Badges';
import { ACHIEVEMENTS_LIST } from '../constants';
import { AppState } from '../types';
import type { PitchDataPoint, Recording, SessionExercise, TrainingSession } from '../types';
import { audioService } from '../services/audio';
import { dayKey } from '../services/dates';
import { addXp, dailyXpMultiplier, updateGoals, xpForSession } from '../services/leveling';
import { rangeCenter } from '../services/pitchStats';
import { recordedSeconds } from '../services/recordingTime';
import { activeRoutineOf, halfTime } from '../services/routines';
import { addSession } from '../services/stats';
import { deleteAudioBlob, saveAudioBlob, saveSessions } from '../services/storage';
import { checkTextOf, MIN_CHECK_SECONDS } from '../services/voiceCheck';
import type { AppData } from './useAppData';

export type SessionKind = 'routine' | 'free' | 'check';
export type TrainingSessionControls = ReturnType<typeof useTrainingSession>;

const PITCH_EVERY_MS = 50;
const MIN_SAVED_SECONDS = 30; // shorter sessions were probably started by accident

// One session from the microphone check to the summary. Voice checks take the same path.
//
// The clock and the pitch data live in refs, not in state: the pitch timer writes to them 20 times a
// second and has to see their current value, and the live view reads them without a render each time.
export const useTrainingSession = (data: AppData, setStatus: (status: string) => void) => {
  const { settings, stats, sessions, goals } = data;

  const [state, setState] = useState<AppState>(AppState.IDLE);
  const [kind, setKind] = useState<SessionKind>('routine');
  const [routineId, setRoutineId] = useState('');
  const [isHalfTime, setIsHalfTime] = useState(false);
  const [recording, setRecording] = useState<Blob | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    sessionId: string;
    xpGained: number;
    levelUpTo: number | null;
  } | null>(null);
  const [xpMultiplier] = useState(() => dailyXpMultiplier());

  const startedAt = useRef(0);
  const endedAt = useRef(0);
  const paused = useRef(false);
  const pausedAt = useRef(0);
  const pausedTotal = useRef(0);
  const pitchData = useRef<PitchDataPoint[]>([]);
  const exercises = useRef<SessionExercise[]>([]);
  const skipRecording = useRef(false); // the exercise on screen isn't recorded
  const pitchTimer = useRef<number | null>(null);
  const finishing = useRef(false);
  const saved = useRef(false);

  const chosenRoutine =
    settings.routines.find(r => r.id === routineId) ?? activeRoutineOf(settings);
  const routine = isHalfTime ? halfTime(chosenRoutine) : chosenRoutine;
  const minSeconds = kind === 'check' ? MIN_CHECK_SECONDS : MIN_SAVED_SECONDS;

  // Time since the start in ms, without pauses. Pitch data, exercises and the recording all use this clock.
  const activeTime = (until: number) => until - startedAt.current - pausedTotal.current;
  const activeSeconds = () => Math.round(activeTime(endedAt.current) / 1000);

  // The routine is fixed here, so passing midnight during a session can't swap it
  const start = (
    newKind: 'routine' | 'free',
    newRoutineId = activeRoutineOf(settings).id,
    half = false,
  ) => {
    setIsHalfTime(half);
    setKind(newKind);
    setRoutineId(newRoutineId);
    // Set now, because without the microphone check beginRecording runs before the new routine has rendered
    const firstBlock = settings.routines.find(r => r.id === newRoutineId)?.blocks[0];
    skipRecording.current = newKind === 'routine' && !!firstBlock?.noRecording;
    if (settings.skipPreflight) begin();
    else setState(AppState.PRE_FLIGHT);
  };

  const startVoiceCheck = () => {
    skipRecording.current = false;
    setKind('check');
    setState(AppState.PRE_FLIGHT);
  };

  const begin = async () => {
    try {
      await audioService.initialize(settings.inputDeviceId);
      audioService.setGain(settings.micGain);
      await audioService.resume();

      startedAt.current = Date.now();
      paused.current = false;
      pausedTotal.current = 0;
      pitchData.current = [];
      exercises.current = [];
      finishing.current = false;
      saved.current = false;
      setSaveError(null);
      setRecording(null);
      setResult(null);

      if (settings.enableRecording) {
        audioService.startRecording();
        syncRecorder();
      }
      stopPitchTimer();
      pitchTimer.current = window.setInterval(samplePitch, PITCH_EVERY_MS);
      setState(AppState.TRAINING);
    } catch (e) {
      console.error('Failed to start session:', e);
      setStatus(
        "Microphone unavailable. Check it's connected and allowed in Windows privacy settings",
      );
      setState(AppState.IDLE);
    }
  };

  const samplePitch = () => {
    if (paused.current) return;
    const pitch = audioService.getPitch();
    const time = activeTime(Date.now());
    const brightness = pitch > 0 ? audioService.getBrightness(pitch) : null;
    pitchData.current.push(brightness ? { time, pitch, brightness } : { time, pitch });
  };

  const stopPitchTimer = () => {
    if (pitchTimer.current) clearInterval(pitchTimer.current);
  };

  // The recorder waits during pauses and during exercises that aren't recorded
  const syncRecorder = () => {
    if (paused.current || skipRecording.current) audioService.pauseRecording();
    else audioService.resumeRecording();
  };

  const setPaused = (pause: boolean) => {
    if (pause === paused.current) return;
    paused.current = pause;
    if (pause) pausedAt.current = Date.now();
    else pausedTotal.current += Date.now() - pausedAt.current;
    syncRecorder();
  };

  // Notes when each exercise starts and ends, for the results per exercise
  const markExercise = (index: number) => {
    const now = activeTime(paused.current ? pausedAt.current : Date.now());
    const previous = exercises.current.at(-1);
    if (previous) previous.end = now;
    const { id, title, icon, noRecording } = routine.blocks[index];
    exercises.current.push({
      id,
      title,
      kind: icon ?? guessKind(title),
      start: previous ? now : 0,
      end: now,
      noRecording,
    });
    skipRecording.current = !!noRecording;
    syncRecorder();
  };

  const finish = async () => {
    // A double click, or the last exercise running out while saving, must not save twice.
    // It stays set until the next session begins, because the screen can still be clicked while it leaves.
    if (finishing.current) return;
    finishing.current = true;
    stopPitchTimer();
    if (paused.current) setPaused(false); // so the open pause is subtracted too
    endedAt.current = Date.now();

    try {
      let blob: Blob | null = null;
      if (settings.enableRecording) {
        blob = await audioService.stopRecording();
        setRecording(blob);
      }
      audioService.close();
      // Very short sessions wait for "Save anyway"
      if (activeSeconds() >= minSeconds) await save(blob);
    } catch (e) {
      // Leave the session screen in any case; the next one offers a retry
      console.error('Failed to finish session', e);
      audioService.close();
      setSaveError(
        'Resona couldn’t save this session. Your disk may be full, or the recording failed. Try again, or discard it.',
      );
    }
    setState(AppState.POST_SESSION);
  };

  const retrySave = async () => {
    setSaveError(null);
    try {
      await save(recording);
    } catch (e) {
      console.error('Retry save failed', e);
      setSaveError('Saving failed again. Check free disk space, then try again.');
    }
  };

  // Resolves once the session is on disk. If it throws, nothing was kept and it can run again.
  const save = async (audio: Blob | null) => {
    if (saved.current) return;
    saved.current = true;
    const storedRecording = await saveRecording(audio).catch(e => {
      saved.current = false;
      throw e;
    });

    const isRoutine = kind === 'routine';
    const modes = { routine: 'structured', free: 'simple', check: 'check' } as const;
    const session: TrainingSession = {
      id: crypto.randomUUID(),
      startTime: startedAt.current,
      endTime: endedAt.current,
      duration: activeSeconds(),
      recordingId: storedRecording?.id,
      pitchData: pitchData.current,
      targetPitch: rangeCenter(settings.targetRange),
      targetRange: settings.targetRange,
      routineUsed: isRoutine ? routine.id : undefined,
      routineName: isRoutine ? routine.name : undefined,
      mode: modes[kind],
      exercises: isRoutine ? exercises.current : undefined,
      checkText: kind === 'check' ? checkTextOf(settings) : undefined,
    };
    const allSessions = [session, ...sessions];
    try {
      await saveSessions(allSessions);
    } catch (e) {
      saved.current = false;
      if (storedRecording) await deleteAudioBlob(storedRecording.id).catch(() => {});
      throw e;
    }

    if (storedRecording) data.setRecordings(prev => [storedRecording, ...prev]);
    data.setSessions(allSessions);
    if (kind === 'check') {
      setResult({ sessionId: session.id, xpGained: 0, levelUpTo: null });
      setStatus('Voice check saved');
    } else {
      reward(session, allSessions);
      setStatus('Session saved');
    }
  };

  const saveRecording = async (audio: Blob | null): Promise<Recording | undefined> => {
    const lastExercise = exercises.current.at(-1);
    if (lastExercise) lastExercise.end = activeTime(endedAt.current);
    const duration = recordedSeconds({
      duration: activeSeconds(),
      exercises: exercises.current,
    });
    if (!audio?.size || duration === 0) return undefined; // 0 when no exercise was recorded

    const id = crypto.randomUUID();
    await saveAudioBlob(id, audio);
    return {
      id,
      filename: `Session_${dayKey()}_${stats.totalSessions + 1}`,
      date: endedAt.current,
      duration,
      size: audio.size,
      targetPitch: rangeCenter(settings.targetRange),
    };
  };

  // Streak, XP, goals and achievements; training only, not voice checks
  const reward = (session: TrainingSession, allSessions: TrainingSession[]) => {
    const totals = addSession(stats, session, settings.trainingDays);
    let xpGained = 0;
    if (!settings.disableLeveling) {
      xpGained = xpForSession(session.duration, stats.level, xpMultiplier);
      Object.assign(totals, addXp(stats, xpGained));
    }
    const leveledUp = totals.level > stats.level;
    if (leveledUp) celebrate({ particleCount: 140, spread: 90, origin: { y: 0.6 } });

    const unlocked = ACHIEVEMENTS_LIST.filter(
      ({ id, condition }) =>
        !stats.unlockedAchievements.includes(id) && condition(totals, allSessions),
    );
    unlocked.forEach(() => celebrate({ particleCount: 90, spread: 70, origin: { y: 0.6 } }));

    data.setGoals(updateGoals(goals, totals));
    data.setStats({
      ...totals,
      unlockedAchievements: [...stats.unlockedAchievements, ...unlocked.map(a => a.id)],
    });
    setResult({
      sessionId: session.id,
      xpGained,
      levelUpTo: leveledUp ? totals.level : null,
    });
  };

  const lastSession = result ? sessions.find(s => s.id === result.sessionId) : undefined;

  const rateStrain = (strain: number) => {
    if (!lastSession) return;
    const effort = strain * 2; // the scale older versions used
    const { id, endTime, duration, healthLog } = lastSession;
    data.updateSession(id, { healthLog: { ...healthLog, strain, effort } });
    data.setStats(prev => ({
      ...prev,
      healthTrends: [
        ...(prev.healthTrends || []).filter(t => t.date !== endTime),
        { date: endTime, effort, duration },
      ].sort((a, b) => a.date - b.date),
    }));
  };

  // Stops without saving anything, e.g. to read the voice check text again
  const discard = async (next: AppState) => {
    if (finishing.current) return;
    finishing.current = true;
    stopPitchTimer();
    if (settings.enableRecording) await audioService.stopRecording().catch(() => {});
    audioService.close();
    setState(next);
  };

  const close = () => {
    setState(AppState.IDLE);
    setRecording(null);
    setResult(null);
  };

  return {
    state,
    active: state !== AppState.IDLE,
    kind,
    routine,
    pitchData,
    xpMultiplier,
    start,
    startVoiceCheck,
    begin,
    cancel: () => setState(AppState.IDLE),
    setPaused,
    markExercise,
    finish,
    discard,
    // after the session
    lastSession,
    result,
    recording,
    saveError,
    activeSeconds,
    minSeconds,
    retrySave,
    rateStrain,
    close,
  };
};
