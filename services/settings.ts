import {
  DEFAULT_PLAN_TEXT,
  DEFAULT_ROUTINE,
  DEFAULT_SETTINGS,
  ROUTINE_TEMPLATES,
  STORAGE_KEYS,
  VOICE_DIRECTIONS,
} from '../constants';
import type { AppSettings, Routine } from '../types';
import type { SetupResult } from '../components/onboarding/Setup';
import { dayKey } from './dates';
import { rangeAround, rangeCenter } from './pitchStats';
import { copyRoutine, daysFromPlan, fixPlan, migrateRoutines, planFromDays } from './routines';
import type { WeekPlan } from './routines';
import { loadFromStorage } from './storage';

const newId = () => crypto.randomUUID();

// Reads the saved settings and brings those from older versions up to date
export const loadSettings = (): AppSettings => {
  const loaded = loadFromStorage(STORAGE_KEYS.SETTINGS, DEFAULT_SETTINGS);
  // Up to 1.0.5 there was one routine and a written plan; both carry over into the list of routines
  const routines = migrateRoutines(
    loaded,
    { routine: DEFAULT_ROUTINE, planText: DEFAULT_PLAN_TEXT },
    newId,
  );
  // Before the week plan there were training days and one routine for all of them
  const plan = loaded.weekPlan ?? planFromDays(loaded.trainingDays ?? [], routines.activeRoutineId);
  const settings = {
    ...DEFAULT_SETTINGS,
    ...loaded,
    ...routines,
    // Before the target range there was a single target pitch
    targetRange:
      loaded.targetRange ?? rangeAround(loaded.targetPitch ?? DEFAULT_SETTINGS.targetPitch),
  };
  return withWeekPlan(settings, fixPlan(plan, routines.routines));
};

// The training days follow from the week plan, so the two always change together
export const withWeekPlan = (settings: AppSettings, weekPlan: WeekPlan): AppSettings => ({
  ...settings,
  weekPlan,
  trainingDays: daysFromPlan(weekPlan),
});

export const withRoutines = (settings: AppSettings, routines: Routine[]): AppSettings => ({
  ...withWeekPlan(settings, fixPlan(settings.weekPlan, routines)),
  routines,
});

// A pick on Today counts for today only; the week plan stays
export const withRoutineToday = (settings: AppSettings, routineId: string): AppSettings => ({
  ...settings,
  activeRoutineId: routineId,
  todayOverride: { date: dayKey(), routineId },
});

export const withTargetRange = (
  settings: AppSettings,
  targetRange: AppSettings['targetRange'],
): AppSettings => ({ ...settings, targetRange, targetPitch: rangeCenter(targetRange) });

// The answers from the first-launch setup. Someone updating from an old version keeps their routines.
export const withSetup = (
  settings: AppSettings,
  { direction, range, trainingDays }: SetupResult,
  isUpdate: boolean,
): AppSettings => {
  let { routines, activeRoutineId } = settings;
  const templateKey = VOICE_DIRECTIONS.find(d => d.key === direction)?.template;
  const template = ROUTINE_TEMPLATES.find(t => t.key === templateKey);
  if (template) {
    const routine = routineFromTemplate(template);
    routines = isUpdate ? [...routines, routine] : [routine];
    activeRoutineId = routine.id;
  }
  const planned = withWeekPlan(settings, planFromDays(trainingDays, activeRoutineId));
  return {
    ...withTargetRange(planned, range ?? settings.targetRange),
    routines,
    activeRoutineId,
    todayOverride: undefined,
    setupDone: true,
    tourPending: true,
  };
};

export const routineFromTemplate = ({ name, blocks }: (typeof ROUTINE_TEMPLATES)[number]) =>
  copyRoutine({ name, blocks: blocks.map(block => ({ ...block, id: '' })) }, name, newId);
