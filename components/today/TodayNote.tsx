import React from 'react';
import type { AppData } from '../../hooks/useAppData';
import { addDays, dayKey, formatDate, monthKey, parseDay } from '../../services/dates';
import { STRAIN_LABELS } from '../../services/pitchStats';
import { activeRoutineOf } from '../../services/routines';
import { averageStrainThisWeek } from '../../services/sessions';
import { toggleRestDay } from '../../services/stats';
import { checksOf, checkTextOf, voiceCheckDue } from '../../services/voiceCheck';
import { Button } from '../Button';

const CARD = 'glass rounded-3xl px-5 py-4 flex flex-wrap items-center gap-x-4 gap-y-2';
const SOME_EFFORT = 3; // on the strain scale from 1 to 5

interface TodayNoteProps {
  data: AppData;
  resting: boolean;
  onShorterSession: () => void;
  onOpenJourney: () => void;
  onVoiceCheck: () => void;
}

// At most one note at a time: health first, then last month's recap, then the weekly voice check
export const TodayNote: React.FC<TodayNoteProps> = props => {
  const { stats, settings, sessions } = props.data;
  const today = dayKey();
  const lastMonth = monthKey(addDays(new Date(), -new Date().getDate()));

  const strain = averageStrainThisWeek(sessions);
  if (strain > SOME_EFFORT && !props.resting && !stats.history[today]) {
    return (
      <div className="rounded-3xl bg-[oklch(0.75_0.15_70/0.14)] px-5 py-4 text-[14px] leading-relaxed">
        <StrainNote {...props} strain={strain} />
      </div>
    );
  }

  const isFirstWeek = new Date().getDate() <= 7;
  const trainedLastMonth = Object.keys(stats.history).some(day => day.startsWith(lastMonth));
  if (isFirstWeek && trainedLastMonth && settings.seenRecap !== lastMonth) {
    return (
      <div className={CARD}>
        <RecapNote {...props} month={lastMonth} />
      </div>
    );
  }

  if (!stats.sickDays[today] && voiceCheckDue(sessions, settings.voiceCheckSkipped)) {
    return (
      <div className={CARD}>
        <VoiceCheckNote {...props} />
      </div>
    );
  }
  return null;
};

const StrainNote: React.FC<TodayNoteProps & { strain: number }> = ({
  data,
  strain,
  onShorterSession,
}) => {
  const label = STRAIN_LABELS[Math.min(4, Math.round(strain) - 1)].toLowerCase();
  const hasExercises = activeRoutineOf(data.settings).blocks.length > 0;
  return (
    <>
      <p>
        Your sessions this week felt <span className="font-medium">{label}</span> on average. Going
        easier today helps your voice recover.
      </p>
      <p className="mt-3 flex flex-wrap gap-2">
        <Button
          variant="secondary"
          size="sm"
          onClick={() => data.setStats(stats => toggleRestDay(stats, dayKey()))}
        >
          Take a rest day
        </Button>
        {hasExercises && (
          <Button variant="ghost" size="sm" onClick={onShorterSession}>
            Shorter session (half time)
          </Button>
        )}
      </p>
    </>
  );
};

const RecapNote: React.FC<TodayNoteProps & { month: string }> = ({
  data,
  month,
  onOpenJourney,
}) => {
  const markSeen = () => data.updateSettings({ seenRecap: month });
  return (
    <>
      <p className="flex-1 min-w-[16rem] text-[14px]">
        <span className="font-semibold">
          Your {formatDate(parseDay(`${month}-01`), 'monthName')} recap is ready.
        </span>{' '}
        <span className="text-text-muted">See how your voice changed last month.</span>
      </p>
      <Button
        variant="secondary"
        size="sm"
        onClick={() => {
          markSeen();
          onOpenJourney();
        }}
      >
        See your month
      </Button>
      <Button variant="ghost" size="sm" onClick={markSeen}>
        Dismiss
      </Button>
    </>
  );
};

const VoiceCheckNote: React.FC<TodayNoteProps> = ({ data, onVoiceCheck }) => {
  const isFirst = checksOf(data.sessions, checkTextOf(data.settings)).length === 0;
  return (
    <>
      <p className="flex-1 min-w-[16rem] text-[14px]">
        <span className="font-semibold">
          {isFirst ? 'Record your starting point.' : 'Time for your weekly voice check.'}
        </span>{' '}
        <span className="text-text-muted">
          {isFirst
            ? 'Read a short text once a week, about 30 seconds, and hear how your voice changes.'
            : 'Same text, about 30 seconds.'}
        </span>
      </p>
      <div className="flex items-center gap-2">
        <Button variant="secondary" size="sm" onClick={onVoiceCheck}>
          Voice check
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => data.updateSettings({ voiceCheckSkipped: Date.now() })}
        >
          Skip this week
        </Button>
      </div>
    </>
  );
};
