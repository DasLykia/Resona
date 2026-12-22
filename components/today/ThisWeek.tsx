import React, { useRef, useState } from 'react';
import { Popover } from '../Popover';
import { Button } from '../Button';
import { WeekRing } from '../Lively';
import {
  addDays,
  dayKey,
  DAY_MS,
  formatDate,
  parseDay,
  startOfDay,
  weekOf,
} from '../../services/dates';
import { isTrainingDay } from '../../services/stats';
import { plural } from '../../services/text';

interface ThisWeekProps {
  secondsByDay: Record<string, number>; // stats.history
  restDays: Record<string, boolean>;
  trainingDays: number[]; // 0=Sun..6=Sat; empty = every day
  trained: number; // planned days trained this week, of `planned`
  planned: number;
  minutes: number;
  onToggleRest: (day: string) => void;
  onTimeOff: (from: string, to: string) => void; // marks every untrained day in the range as rest
}

// Monday to Sunday as tiles: trained days carry the accent (as on the calendar), rest days a dashed outline
export const ThisWeek: React.FC<ThisWeekProps> = ({
  secondsByDay,
  restDays,
  trainingDays,
  trained,
  planned,
  minutes,
  onToggleRest,
  onTimeOff,
}) => {
  const daysToGo = planned - trained;

  return (
    <section className="flex items-center gap-6">
      {planned > 0 && (
        <div className="hidden lg:max-xl:block min-[1800px]:block">
          <WeekRing trained={trained} planned={planned} />
        </div>
      )}
      <div className="flex-1 min-w-0">
        <div className="flex items-baseline justify-between gap-4 mb-3">
          <h2 className="text-[16px] font-bold tracking-[-0.01em]">This week</h2>
          <p className="text-[13px] text-text-muted tabular-nums">
            {[
              planned > 0 &&
                (daysToGo > 0
                  ? `${daysToGo} planned ${plural(daysToGo, 'day')} to go`
                  : 'Week done'),
              minutes >= 1 && `${Math.round(minutes)} min trained`,
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
        <div className="grid grid-cols-7 gap-1.5">
          {weekOf().map(date => {
            const day = dayKey(date);
            return (
              <DayTile
                key={day}
                date={date}
                seconds={secondsByDay[day] || 0}
                rest={!!restDays[day]}
                planned={isTrainingDay(date, trainingDays)}
                onToggleRest={() => onToggleRest(day)}
              />
            );
          })}
        </div>
        <div className="mt-3 flex items-center justify-between gap-4">
          <p className="text-[12.5px] text-text-muted">
            Click a day to mark it as a rest day. Rest never breaks your streak.
          </p>
          <TimeOff onConfirm={onTimeOff} />
        </div>
      </div>
    </section>
  );
};

const DayTile: React.FC<{
  date: Date;
  seconds: number;
  rest: boolean;
  planned: boolean;
  onToggleRest: () => void;
}> = ({ date, seconds, rest, planned, onToggleRest }) => {
  const today = startOfDay();
  const isToday = +date === +today;
  const trained = seconds > 0;

  let status = planned ? '' : 'Off'; // a planned day that passed without training stays blank: no blame
  if (trained) status = `${Math.round(seconds / 60)} min`;
  else if (rest) status = 'Rest';
  else if (planned && isToday) status = 'Today';
  else if (planned && date > today) status = 'Planned';

  let look = 'bg-text/[0.05] enabled:hover:bg-text/[0.09]';
  if (trained) look = 'bg-primary text-on-primary';
  else if (rest)
    look = 'bg-text/[0.03] outline outline-1 outline-dashed outline-text/35 -outline-offset-1';
  else if (isToday) look = 'bg-primary/[0.12] enabled:hover:bg-primary/[0.18]';

  let nameColor = 'text-text-muted';
  if (trained) nameColor = 'text-on-primary/80';
  else if (isToday) nameColor = 'text-primary';

  // Upcoming days can be marked too, so time off can be planned ahead
  const action = rest ? '. Click to unmark rest day' : '. Click to mark as rest day';
  return (
    <div>
      <button
        disabled={trained}
        onClick={onToggleRest}
        aria-label={`${formatDate(date, 'weekday')}: ${status || 'no training'}${trained ? '' : action}`}
        className={`w-full h-[72px] rounded-2xl px-1.5 2xl:px-2.5 py-2 flex flex-col justify-between text-left transition-[background-color,transform] duration-150 enabled:active:scale-[0.97] disabled:cursor-default
                  ${look}`}
      >
        <span className={`text-[12px] font-semibold ${nameColor}`}>
          {formatDate(date, 'weekday').slice(0, 3)}
        </span>
        <span
          className={`text-[12px] 2xl:text-[13px] ${trained ? 'font-semibold font-mono tabular-nums' : 'text-text-muted'}`}
        >
          {status}
        </span>
      </button>
    </div>
  );
};

const MAX_DAYS_OFF = 60;
const inSixDays = () => dayKey(addDays(startOfDay(), 6));

// Ill or away for a while: mark a whole stretch as rest in one go
const TimeOff: React.FC<{ onConfirm: (from: string, to: string) => void }> = ({ onConfirm }) => {
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(dayKey());
  const [to, setTo] = useState(inSixDays());
  const span = from && to ? Math.round((+parseDay(to) - +parseDay(from)) / DAY_MS) + 1 : 0;
  const error =
    !from || !to
      ? 'Pick both dates.'
      : span < 1
        ? 'The last day is before the first.'
        : span > MAX_DAYS_OFF
          ? `At most ${MAX_DAYS_OFF} days at once.`
          : null;
  const field =
    'h-8 w-full field px-2 text-[13px] font-mono tabular-nums outline-none transition-colors [color-scheme:light_dark]';
  return (
    <>
      <button
        ref={trigger}
        onClick={() => {
          setFrom(dayKey());
          setTo(inSixDays());
          setOpen(o => !o);
        }}
        aria-expanded={open}
        className="shrink-0 relative h-8 px-3.5 rounded-full text-[13px] font-semibold text-primary bg-primary/[0.13] hover:bg-primary/[0.2] transition-colors"
      >
        Take time off
      </button>
      <Popover
        open={open}
        onClose={() => setOpen(false)}
        anchor={trigger}
        align="end"
        label="Take time off"
      >
        <div className="w-72">
          <p className="text-[13.5px] font-medium">Take time off</p>
          <p className="mt-0.5 text-[12.5px] text-text-muted">
            Every day in between becomes a rest day, so your streak waits for you.
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <label>
              <span className="block text-[12px] text-text-muted mb-1">First day</span>
              <input
                type="date"
                value={from}
                onChange={e => setFrom(e.target.value)}
                className={field}
              />
            </label>
            <label>
              <span className="block text-[12px] text-text-muted mb-1">Last day</span>
              <input
                type="date"
                value={to}
                min={from}
                onChange={e => setTo(e.target.value)}
                className={field}
              />
            </label>
          </div>
          <p className={`mt-2 text-[12.5px] ${error ? 'text-danger' : 'text-text-muted'}`}>
            {error ?? (
              <>
                <span className="font-mono tabular-nums">{span}</span> {plural(span, 'day')}. Days
                you already trained stay as they are.
              </>
            )}
          </p>
          <div className="mt-3 flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              size="sm"
              disabled={!!error}
              onClick={() => {
                onConfirm(from, to);
                setOpen(false);
              }}
            >
              Mark as rest
            </Button>
          </div>
        </div>
      </Popover>
    </>
  );
};
