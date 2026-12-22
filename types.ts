export interface PitchRange {
  low: number; // Hz
  high: number; // Hz
}

export interface PitchDataPoint {
  time: number;
  pitch: number;
  brightness?: number; // spectral centroid in Hz above the fundamental (resonance estimate); voiced samples only
}

export interface BreathPattern {
  in: number;
  hold: number;
  out: number;
} // seconds; hold 0 = none

export interface ExerciseBlock {
  id: string;
  title: string;
  duration: number; // in seconds
  description: string;
  prompts?: string[]; // Custom phrases for this block
  icon?: string; // kind id from EXERCISE_KINDS; unset = guessed from the title
  noRecording?: boolean; // the audio recording waits while this exercise runs; pitch is still measured
  breath?: BreathPattern; // breathing exercises; unset = read from the description
}

export interface Routine {
  id: string;
  name: string;
  blocks: ExerciseBlock[];
}

export interface VocalHealthLog {
  strain?: number; // 1-5: Easy, Fine, Some effort, Strained, Hurt
  effort: number; // 1-10 (legacy scale; new logs store strain * 2)
  clarity?: number; // 1-5 (legacy)
  notes?: string;
}

// When an exercise ran, in ms of active session time (the clock pitchData uses)
export interface SessionExercise {
  id: string;
  title: string;
  kind: string; // id from EXERCISE_KINDS
  start: number;
  end: number;
  noRecording?: boolean; // left out of the audio recording
}

export interface TrainingSession {
  id: string;
  startTime: number;
  endTime: number;
  duration: number; // in seconds
  notes?: string;
  recordingId?: string;
  pitchData?: PitchDataPoint[];
  targetPitch?: number;
  targetRange?: PitchRange;
  healthLog?: VocalHealthLog;
  routineUsed?: string;
  milestone?: string; // user's title when marked as a milestone (Journey tab)
  routineName?: string; // name at the time of the session, so renaming or deleting the routine keeps history
  mode?: 'structured' | 'simple' | 'check'; // check: weekly voice check, not training (no streak, XP or trends)
  exercises?: SessionExercise[]; // routine sessions; unset before this was recorded
  checkText?: string; // what was read in a voice check; only checks of the same text are compared
}

export interface Recording {
  id: string;
  filename: string;
  date: number;
  duration: number;
  blob?: Blob;
  size: number;
  pitchData?: PitchDataPoint[];
  targetPitch?: number;
}

export interface Goal {
  id: string;
  type: 'streak' | 'duration' | 'sessions';
  target: number;
  current: number;
  startValue: number; // Snapshot of the stat when goal was created
  label: string;
  isCompleted: boolean;
  completedAt?: number;
}

export interface Achievement {
  id: string;
  title: string;
  description: string;
  icon: string;
  condition: (stats: UserStats, sessions: TrainingSession[]) => boolean;
  unlockedAt?: number;
}

export type ColorTheme =
  'violet' | 'emerald' | 'rose' | 'amber' | 'blue' | 'midnight' | 'neon' | 'custom';

// everyDays 0 = off; keepDays 0 = never delete old ones
export interface AutoBackup {
  everyDays: number;
  keepDays: number;
  recordings: boolean;
}

export interface AppSettings {
  userName: string;
  trainingDays: number[];
  enableRecording: boolean;
  inputDeviceId: string;
  outputDeviceId: string;
  micGain: number;

  // Routines: several saved, one used on Today
  routines: Routine[];
  activeRoutineId: string; // last routine picked; the fallback when a plan day has none
  weekPlan: (string | null)[]; // routine per weekday, index = Date.getDay(), null = rest. Training days are derived from it.
  todayOverride?: { date: string; routineId: string }; // "just today" pick from Today
  voiceCheckText?: string; // the user's own text; unset = VOICE_CHECK_TEXT
  voiceCheckSkipped?: number; // when "Skip this week" was clicked
  seenRecap?: string; // "2026-10": last month whose recap nudge was opened or dismissed on Today
  uiScale?: 'auto' | '1' | '1.15' | '1.3'; // interface size; auto picks from the window width
  // Background (installed app only): start at login, stay in the tray when closed, daily training reminder
  openAtLogin?: boolean;
  keepInTray?: boolean;
  reminder?: { on: boolean; time: string }; // "HH:MM", on days the week plan has a routine

  autoBackup?: AutoBackup; // unset = off

  // First-launch setup and page hints
  setupDone?: boolean;
  tourPending?: boolean; // the tour follows the setup; stays set until it is finished or skipped
  dismissedHints?: string[];

  // Legacy (≤1.0.5), read once for migration and no longer written by the UI
  planMode?: 'structured' | 'simple';
  currentRoutine?: Routine;
  simplePlanText?: string;
  practicePrompts?: string[];

  sessionFocus: string;

  // Appearance
  theme: 'system' | 'dark' | 'light';
  colorTheme: ColorTheme;
  customColors?: { primary: string; secondary: string }; // For Grand Master
  planFontSize?: number; // legacy

  targetPitch: number; // legacy single target, kept as the centre of targetRange
  targetRange: PitchRange;
  deleteSessionWithRecording: boolean;
  checkUpdatesOnStartup: boolean;
  retainAnalytics: boolean;

  // Progression
  disableLeveling: boolean; // "Unlock All" mode

  // Audio Feedback
  beepVolume: number; // 0.0 to 1.0
  skipPreflight: boolean;

  // Feature Toggles
  enableHistory: boolean;
  enableGoals: boolean;
  enableVisualizer: boolean;
  enableAchievements: boolean;
  enableStats: boolean;
}

export interface UserStats {
  totalSessions: number;
  totalTrainingTime: number;
  currentStreak: number;
  lastTrainingDate: number | null;
  history: { [dateString: string]: number }; // Date -> Duration
  sessionCounts: { [dateString: string]: number }; // Date -> Count
  healthTrends: { date: number; effort: number; duration: number }[]; // Persistent health data
  sickDays: { [dateString: string]: boolean };
  unlockedAchievements: string[];
  goalHistory: Goal[];
  xp: number;
  level: number;
}

export enum AppState {
  IDLE = 'IDLE',
  PRE_FLIGHT = 'PRE_FLIGHT',
  TRAINING = 'TRAINING',
  POST_SESSION = 'POST_SESSION',
  PAUSED = 'PAUSED',
}

export interface SetupData {
  installDir: string;
  createShortcut: boolean;
  completed: boolean;
}

export interface LevelReward {
  level: number;
  type: 'theme' | 'feature' | 'badge';
  label: string;
  value?: string; // e.g. theme id
  description: string;
}
