import type { TrainingSession, UserStats } from '../types';
import { addDays, dayKey, monthKey, parseDay, startOfDay, weekOf } from './dates.ts';

// Weekdays are numbered like Date.getDay(), 0 = Sunday. No days chosen means every day counts.
export const isTrainingDay = (date: Date, trainingDays: number[]) =>
  trainingDays.length === 0 || trainingDays.includes(date.getDay());

const MAX_DAYS_BACK = 5000; // about 13 years
const MAX_DAYS_SCANNED = 10_000;

// A streak counts the days you trained. Rest days and days without a planned routine don't add to it,
// but they don't break it either; only a planned day without training does.
// history has an entry for every day with a session (stats.history).
export const calculateStreaks = (
  history: Record<string, number>,
  restDays: Record<string, boolean>,
  trainingDays: number[],
  now = new Date(),
) => {
  const trained = (day: string) => day in history;
  const breaksStreak = (date: Date) => !restDays[dayKey(date)] && isTrainingDay(date, trainingDays);

  // Today only adds to the streak: without training yet, there is still time
  let currentStreak = trained(dayKey(now)) ? 1 : 0;
  for (let back = 1; back <= MAX_DAYS_BACK; back++) {
    const date = addDays(now, -back);
    if (trained(dayKey(date))) currentStreak++;
    else if (breaksStreak(date)) break;
  }

  const firstDay = [...Object.keys(history), ...Object.keys(restDays)].sort()[0];
  if (!firstDay) return { currentStreak, longestStreak: currentStreak };

  let longestStreak = currentStreak;
  let streak = 0;
  let date = parseDay(firstDay);
  const today = startOfDay(now);
  for (let i = 0; date <= today && i < MAX_DAYS_SCANNED; i++) {
    if (trained(dayKey(date))) streak++;
    else if (breaksStreak(date)) streak = 0;
    longestStreak = Math.max(longestStreak, streak);
    date = addDays(date, 1);
  }
  return { currentStreak, longestStreak };
};

export const toggleRestDay = (stats: UserStats, day: string): UserStats => {
  const sickDays = { ...stats.sickDays };
  if (sickDays[day]) delete sickDays[day];
  else sickDays[day] = true;
  return { ...stats, sickDays };
};

// Ill or away for a while: every day from first to last without training becomes a rest day
export const markTimeOff = (stats: UserStats, firstDay: string, lastDay: string): UserStats => {
  const sickDays = { ...stats.sickDays };
  for (let day = firstDay; day <= lastDay; day = dayKey(addDays(parseDay(day), 1))) {
    if (!stats.history[day]) sickDays[day] = true;
  }
  return { ...stats, sickDays };
};

// The totals after a training session, before XP and achievements
export const addSession = (
  stats: UserStats,
  { duration, endTime }: Pick<TrainingSession, 'duration' | 'endTime'>,
  trainingDays: number[],
): UserStats => {
  const today = dayKey();
  const history = { ...stats.history, [today]: (stats.history[today] || 0) + duration };
  return {
    ...stats,
    history,
    sessionCounts: { ...stats.sessionCounts, [today]: (stats.sessionCounts?.[today] || 0) + 1 },
    totalSessions: stats.totalSessions + 1,
    totalTrainingTime: stats.totalTrainingTime + duration,
    currentStreak: calculateStreaks(history, stats.sickDays, trainingDays).currentStreak,
    lastTrainingDate: endTime,
  };
};

export const weekSummary = (history: UserStats['history'], trainingDays: number[]) => {
  const week = weekOf();
  const planned = week.filter(date => isTrainingDay(date, trainingDays));
  const seconds = week.reduce((sum, date) => sum + (history[dayKey(date)] || 0), 0);
  return {
    planned: planned.length,
    trained: planned.filter(date => history[dayKey(date)]).length, // of the planned days
    minutes: seconds / 60,
  };
};

export const monthSummary = (history: UserStats['history']) => {
  const seconds = Object.keys(history)
    .filter(day => day.startsWith(monthKey()))
    .map(day => history[day]);
  return {
    days: seconds.filter(s => s > 0).length,
    minutes: Math.round(seconds.reduce((sum, s) => sum + s, 0) / 60),
  };
};

// Seconds trained on each day of the last weeks, this week last
export const recentWeeks = (history: UserStats['history'], count: number) => {
  const [monday] = weekOf();
  return Array.from({ length: count }, (_, week) =>
    Array.from({ length: 7 }, (_, day) => {
      const date = addDays(monday, (week + 1 - count) * 7 + day);
      return history[dayKey(date)] || 0;
    }),
  );
};
