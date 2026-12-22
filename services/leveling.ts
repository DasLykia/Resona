import type { Goal, UserStats } from '../types';

export const XP_PER_MINUTE = 10;
export const XP_PER_SESSION = 100;
export const XP_LEVEL_BASE = 1000; // level 1 takes 1000 XP, level 2 takes 2000, and so on
const XP_BONUS_PER_LEVEL = 10;

export const xpForNextLevel = (level: number) => level * XP_LEVEL_BASE;

export const levelPercent = ({ xp, level }: Pick<UserStats, 'xp' | 'level'>) =>
  level > 0 ? Math.min(100, (xp / xpForNextLevel(level)) * 100) : 0;

// Some days give double, triple or five times the XP. The date decides, so it stays the same all day.
export const dailyXpMultiplier = (date = new Date()) => {
  const text = `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
  let hash = 0;
  for (let i = 0; i < text.length; i++) {
    hash = ((hash << 5) - hash + text.charCodeAt(i)) | 0;
  }
  const roll = Math.abs(hash % 100);
  if (roll < 1) return 5;
  if (roll < 6) return 3;
  if (roll < 21) return 2;
  return 1;
};

export const xpForSession = (seconds: number, level: number, multiplier: number) =>
  (XP_PER_SESSION + level * XP_BONUS_PER_LEVEL + Math.round((seconds / 60) * XP_PER_MINUTE)) *
  multiplier;

// One long session on a 5x day can cross several levels
export const addXp = (current: Pick<UserStats, 'xp' | 'level'>, gained: number) => {
  let { level } = current;
  let xp = current.xp + gained;
  while (xp >= xpForNextLevel(level)) {
    xp -= xpForNextLevel(level);
    level++;
  }
  return { xp, level };
};

// Goals count from the moment they were set: startValue is what the total was then
export const updateGoals = (goals: Goal[], stats: UserStats): Goal[] => {
  const totals = {
    sessions: stats.totalSessions,
    duration: Math.floor(stats.totalTrainingTime / 60),
    streak: stats.currentStreak,
  };
  return goals.map(goal => {
    const current = totals[goal.type];
    return { ...goal, current, isCompleted: current - (goal.startValue || 0) >= goal.target };
  });
};
