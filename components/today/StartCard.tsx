import React from 'react';
import type { AppData } from '../../hooks/useAppData';
import { dayKey } from '../../services/dates';
import { activeRoutineOf, nextPlanned, routineLength } from '../../services/routines';
import { withRoutineToday } from '../../services/settings';
import { plural } from '../../services/text';
import { RoutineBar } from '../Badges';
import { Button } from '../Button';
import { RoutinePicker } from '../routines/RoutinesView';

interface StartCardProps {
  data: AppData;
  resting: boolean;
  onEditRoutine: () => void;
  onEditRoutines: () => void;
  onStart: (kind: 'routine' | 'free') => void;
  onTrainAnyway: () => void;
}

// The big card on Today: today's routine with the Start button, or what comes after a rest day
export const StartCard: React.FC<StartCardProps> = props => (
  <section
    data-tour="start"
    className={
      props.resting
        ? 'glass hero-tint rounded-3xl p-6 flex items-center justify-between gap-6'
        : 'glass hero-tint rounded-3xl p-6'
    }
  >
    {props.resting ? <RestDay {...props} /> : <TrainingDay {...props} />}
  </section>
);

const TrainingDay: React.FC<StartCardProps> = ({
  data,
  onEditRoutine,
  onEditRoutines,
  onStart,
}) => {
  const { settings, setSettings } = data;
  const routine = activeRoutineOf(settings);
  const { blocks } = routine;
  const isEmpty = blocks.length === 0;
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
        <div className="min-w-0">
          <RoutinePicker
            routines={settings.routines}
            activeId={routine.id}
            onPick={id => setSettings(s => withRoutineToday(s, id))}
            onEdit={onEditRoutines}
          />
          <p className="mt-1 text-[14px] text-text-muted">
            {isEmpty ? (
              <>
                No exercises yet.{' '}
                <button
                  onClick={onEditRoutine}
                  className="font-medium text-primary hover:underline"
                >
                  Add exercises
                </button>
              </>
            ) : (
              <>
                Today’s routine · <span className="font-mono tabular-nums">{blocks.length}</span>{' '}
                {plural(blocks.length, 'exercise')} · {routineLength(routine)}
              </>
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="lg"
            onClick={() => onStart('routine')}
            disabled={isEmpty}
            className="min-w-[168px]"
          >
            Start session
          </Button>
          <Button variant="secondary" size="lg" onClick={() => onStart('free')}>
            Free session
          </Button>
        </div>
      </div>
      {!isEmpty && <RoutineBar blocks={blocks} className="mt-5" />}
    </>
  );
};

const RestDay: React.FC<StartCardProps> = ({ data, onTrainAnyway }) => {
  const { sickDays } = data.stats;
  const timeOff = !!sickDays[dayKey()]; // marked by hand; otherwise the plan has nothing for today
  const next = nextPlanned(data.settings, sickDays);
  return (
    <>
      <div className="min-w-0">
        <h2 className="text-[28px] font-bold tracking-[-0.025em] leading-tight">
          {timeOff ? 'Time off today' : 'Rest day'}
        </h2>
        <p className="mt-1.5 text-[14px] text-text-muted max-w-[46ch]">
          {timeOff
            ? 'Today is marked as a rest day, so your streak waits for you.'
            : 'Resting is part of training, and it never breaks your streak.'}
          {next && (
            <>
              {' '}
              Next up {next.day}: <span className="text-text font-medium">{next.routine.name}</span>
              .
            </>
          )}
        </p>
      </div>
      <Button variant="secondary" size="lg" className="shrink-0" onClick={onTrainAnyway}>
        Train anyway
      </Button>
    </>
  );
};
