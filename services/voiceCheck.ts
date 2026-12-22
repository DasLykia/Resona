import type { AppSettings, TrainingSession } from '../types';
import { DAY_MS, startOfDay } from './dates.ts';

// Weekly voice check: the same short text every time, so two recordings compare like with like
export const VOICE_CHECK_TEXT =
  'On Saturday morning I walked down to the river with my neighbour and her small brown dog. The sun was out, but the wind was still cold. Do you know that feeling, when spring is almost here? We talked about our plans for the summer, laughed about nothing at all, and shared a warm roll from the bakery. On the way home, the dog found a stick twice his size. Of course, he carried it all the way back!';
export const MIN_CHECK_SECONDS = 10;

// What to read: the user's own text if they set one
export const checkTextOf = (settings: Pick<AppSettings, 'voiceCheckText'>) =>
  settings.voiceCheckText ?? VOICE_CHECK_TEXT;

// Checks that count: some voice was picked up
export const isCheck = (s: TrainingSession) =>
  s.mode === 'check' && !!s.pitchData?.some(p => p.pitch > 0);
// Oldest first, only the ones that read this text
export const checksOf = (sessions: TrainingSession[], text: string | undefined) =>
  sessions
    .filter(s => isCheck(s) && s.checkText === text)
    .sort((a, b) => a.startTime - b.startTime);

// A week of calendar days after the last check, or after "Skip this week"
export const voiceCheckDue = (sessions: TrainingSession[], skippedAt = 0, now = Date.now()) => {
  const last = Math.max(skippedAt, ...sessions.filter(isCheck).map(s => s.startTime));
  return Math.round((+startOfDay(new Date(now)) - +startOfDay(new Date(last))) / DAY_MS) >= 7;
};
