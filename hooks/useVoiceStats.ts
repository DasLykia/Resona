import { useMemo } from 'react';
import type { TrendPoint } from '../components/progress/PitchTrend';
import { strainFromEffort } from '../services/pitchStats';
import { monthRecaps } from '../services/recap';
import { medianBrightness } from '../services/resonance';
import { sessionPitch, sessionStrain } from '../services/sessions';
import { calculateStreaks } from '../services/stats';
import type { AppData } from './useAppData';

export type VoiceStats = ReturnType<typeof useVoiceStats>;

// What the pages show about your voice. Worked out here once, so switching pages doesn't repeat it.
export const useVoiceStats = ({ sessions, training, stats, settings }: AppData) => {
  const { targetRange, trainingDays } = settings;

  // Up to ten sessions in which a pitch was picked up, newest first
  const recent = useMemo(
    () =>
      training
        .slice(0, 10)
        .map(s => sessionPitch(s, targetRange))
        .flatMap(({ median, inRangePct }) => (median === null ? [] : [{ median, inRangePct }])),
    [training, targetRange],
  );

  // The middle of the last ten sessions that measured resonance
  const usualBrightness = useMemo(() => {
    const values = training
      .map(s => medianBrightness(s.pitchData))
      .filter(brightness => brightness !== null)
      .slice(0, 10)
      .sort((a, b) => a - b);
    return values.length ? values[Math.floor(values.length / 2)] : null;
  }, [training]);

  const trend = useMemo((): TrendPoint[] => {
    const points = training.map(s => {
      const { median, inRangePct } = sessionPitch(s, targetRange);
      return {
        id: s.id,
        date: s.startTime,
        median,
        inRangePct,
        strain: sessionStrain(s),
        brightness: medianBrightness(s.pitchData),
      };
    });
    // Strain marks can outlive their session (Settings › Progress and data); they are found by its end time
    const endTimes = new Set(sessions.map(s => s.endTime));
    const kept = (stats.healthTrends || [])
      .filter(t => !endTimes.has(t.date))
      .map(t => ({
        id: `kept-${t.date}`,
        date: t.date,
        median: null,
        inRangePct: 0,
        strain: strainFromEffort(t.effort),
        kept: true,
      }));
    return [...points, ...kept].sort((a, b) => a.date - b.date);
  }, [training, sessions, stats.healthTrends, targetRange]);

  const recaps = useMemo(
    () =>
      monthRecaps(
        training.map(s => ({
          startTime: s.startTime,
          median: sessionPitch(s, targetRange).median,
          brightness: medianBrightness(s.pitchData),
        })),
        stats.history,
      ),
    [training, stats.history, targetRange],
  );

  const longestStreak = useMemo(
    () => calculateStreaks(stats.history, stats.sickDays, trainingDays).longestStreak,
    [stats.history, stats.sickDays, trainingDays],
  );

  return { recent, usualBrightness, trend, recaps, longestStreak };
};
