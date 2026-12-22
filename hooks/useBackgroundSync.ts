import { useEffect } from 'react';
import type { BackgroundConfig } from '../electron';
import type { AppSettings, UserStats } from '../types';
import { dayKey } from '../services/dates';

// Tells the main process what the tray and the reminder need, since they also work while no window is open
export const useBackgroundSync = (settings: AppSettings, stats: UserStats) => {
  const { routines, weekPlan, todayOverride, openAtLogin, keepInTray, reminder } = settings;
  const nameOf = (id: string | null | undefined) => routines.find(r => r.id === id)?.name ?? null;
  const today = dayKey();
  const nameToday = nameOf(todayOverride?.routineId);

  const config: BackgroundConfig = {
    openAtLogin: !!openAtLogin,
    tray: !!keepInTray,
    reminder: reminder ?? { on: false, time: '18:00' },
    plan: weekPlan.map(nameOf),
    override: todayOverride && nameToday ? { date: todayOverride.date, name: nameToday } : null,
    skip: [
      ...Object.keys(stats.sickDays || {}).filter(day => day >= today),
      ...(stats.history[today] ? [today] : []),
    ],
  };
  useEffect(() => {
    window.resonaWindow?.setBackground?.(config);
  }, [JSON.stringify(config)]);
};
