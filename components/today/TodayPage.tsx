import React from 'react';
import { DEFAULT_SETTINGS } from '../../constants';
import type { AppData } from '../../hooks/useAppData';
import type { Routine } from '../../types';
import { dayKey, formatClock, formatDate } from '../../services/dates';
import { activeRoutineOf } from '../../services/routines';
import { sessionTitle } from '../../services/sessions';
import { markTimeOff, toggleRestDay, weekSummary } from '../../services/stats';
import { ExerciseBadge } from '../Badges';
import { Button } from '../Button';
import { Card } from '../Card';
import { PageFrame, PageProps } from '../shell/PageFrame';
import { RecentSessions } from './RecentSessions';
import { StartCard } from './StartCard';
import { ThisWeek } from './ThisWeek';
import { TodayNote } from './TodayNote';
import { VoiceCard } from './VoiceCard';

const RECENT_SESSIONS = 30; // the list shows as many as fit

interface TodayPageProps extends PageProps {
  resting: boolean;
  onTrainAnyway: () => void;
  onStart: (kind: 'routine' | 'free', routineId?: string, halfTime?: boolean) => void;
  onVoiceCheck: () => void;
  onStatus: (status: string) => void;
}

// Start, the week and the voice on the left; the exercises and recent sessions on the right.
// Both columns fill the window: the voice chart and the session list take the height that is left.
export const TodayPage: React.FC<TodayPageProps> = ({
  data,
  voice,
  resting,
  onTrainAnyway,
  onStart,
  onVoiceCheck,
  onStatus,
  onNavigate,
  onOpenSession,
  hint,
}) => {
  const { settings, stats, setStats, training } = data;
  const routine = activeRoutineOf(settings);
  const hasSessions = training.length > 0;
  const openRoutine = () => onNavigate({ section: 'routines', sub: routine.id });

  return (
    <PageFrame
      title={greeting(settings.userName)}
      subtitle={encouragement(data, resting)}
      aside={
        <span className="text-[14px] font-medium text-text-muted">
          {formatDate(new Date(), 'today')}
        </span>
      }
      hint={hint(
        'today',
        'Start runs the routine shown here; click its name to switch routines. Free session is a stopwatch with live pitch and recording.',
      )}
    >
      <div className="flex-1 grid grid-cols-1 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] gap-5">
        <div className="flex flex-col gap-5 min-w-0">
          <StartCard
            data={data}
            resting={resting}
            onEditRoutine={openRoutine}
            onEditRoutines={() => onNavigate({ section: 'routines', sub: '' })}
            onStart={kind => onStart(kind)}
            onTrainAnyway={onTrainAnyway}
          />
          <TodayNote
            data={data}
            resting={resting}
            onShorterSession={() => onStart('routine', undefined, true)}
            onOpenJourney={() => onNavigate({ section: 'progress', sub: 'journey' })}
            onVoiceCheck={onVoiceCheck}
          />
          <div data-tour="week" className="rounded-3xl">
            <Card>
              <ThisWeek
                secondsByDay={stats.history}
                restDays={stats.sickDays}
                trainingDays={settings.trainingDays}
                {...weekSummary(stats.history, settings.trainingDays)}
                onToggleRest={day => setStats(prev => toggleRestDay(prev, day))}
                onTimeOff={(from, to) => {
                  setStats(prev => markTimeOff(prev, from, to));
                  onStatus('Time off marked as rest days');
                }}
              />
            </Card>
          </div>
          <VoiceCard
            trend={voice.trend}
            recent={voice.recent}
            range={settings.targetRange}
            onOpenProgress={() => onNavigate({ section: 'progress', sub: 'overview' })}
            onOpenSession={onOpenSession}
          />
        </div>
        <div className="flex flex-col gap-5 min-w-0">
          {!(resting && hasSessions) && (
            <ExercisesCard routine={routine} resting={resting} onEdit={openRoutine} />
          )}
          {hasSessions && (
            <RecentCard
              data={data}
              voice={voice}
              onOpenSession={onOpenSession}
              onOpenAll={() => onNavigate({ section: 'progress', sub: 'sessions' })}
            />
          )}
        </div>
      </div>
    </PageFrame>
  );
};

const greeting = (userName: string | undefined) => {
  const hour = new Date().getHours();
  let text = 'Good evening';
  if (hour >= 5 && hour < 12) text = 'Good morning';
  else if (hour >= 12 && hour < 18) text = 'Good afternoon';
  const name = userName?.trim();
  return name && name !== DEFAULT_SETTINGS.userName ? `${text}, ${name}` : text;
};

const encouragement = ({ stats }: AppData, resting: boolean) => {
  const minutesToday = Math.round((stats.history[dayKey()] || 0) / 60);
  if (minutesToday > 0) return `You trained ${minutesToday} min today. Nice work.`;
  if (resting) return 'A rest day. Your streak is safe.';
  if (stats.currentStreak > 1) return `${stats.currentStreak} days in a row. Keep it going.`;
  return 'Ready when you are.';
};

// What today's session will run
const ExercisesCard: React.FC<{ routine: Routine; resting: boolean; onEdit: () => void }> = ({
  routine,
  resting,
  onEdit,
}) => {
  const nothingToShow = resting || routine.blocks.length === 0;
  return (
    <Card
      title="Today’s exercises"
      action={
        !resting && (
          <Button variant="ghost" size="sm" onClick={onEdit}>
            Edit routine
          </Button>
        )
      }
    >
      {nothingToShow ? (
        <p className="py-2 text-[14px] text-text-muted">
          {resting ? 'Nothing planned today.' : 'This routine has no exercises yet.'}
        </p>
      ) : (
        <ol className="-mx-2">
          {routine.blocks.map(block => (
            <li
              key={block.id}
              className="grid grid-cols-[2.25rem_minmax(0,1fr)_auto] items-center gap-x-3 px-2 py-2.5 rounded-2xl hover:bg-text/[0.04] transition-colors"
            >
              <ExerciseBadge title={block.title} icon={block.icon} />
              <span className="min-w-0">
                <span className="block text-[14.5px] font-semibold truncate">{block.title}</span>
                {block.description && (
                  <span className="block mt-0.5 text-[13px] leading-relaxed text-text-muted line-clamp-2">
                    {block.description}
                  </span>
                )}
              </span>
              <span className="px-2.5 py-1 rounded-full bg-text/[0.06] font-mono tabular-nums text-[12px] text-text-muted">
                {block.duration ? formatClock(block.duration) : 'open'}
              </span>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
};

const RecentCard: React.FC<
  Pick<PageProps, 'data' | 'voice' | 'onOpenSession'> & { onOpenAll: () => void }
> = ({ data, voice, onOpenSession, onOpenAll }) => {
  const { training, settings } = data;
  const points = new Map(voice.trend.map(point => [point.id, point]));
  return (
    <Card
      title="Recent sessions"
      className={training.length > 5 ? 'flex-1 flex flex-col' : ''}
      action={
        <Button variant="ghost" size="sm" onClick={onOpenAll}>
          All sessions
        </Button>
      }
    >
      <RecentSessions
        onOpen={onOpenSession}
        rows={training.slice(0, RECENT_SESSIONS).map(session => ({
          id: session.id,
          title: sessionTitle(session, settings.routines),
          length: formatClock(session.duration),
          date: formatDate(session.startTime, 'short'),
          median: points.get(session.id)?.median ?? null,
          inRangePct: points.get(session.id)?.inRangePct ?? 0,
          pitchData: session.pitchData,
          range: session.targetRange ?? settings.targetRange,
        }))}
      />
    </Card>
  );
};
