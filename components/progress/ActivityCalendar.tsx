import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { IconChevronLeft, IconChevronRight } from '../icons';
import { EASE_OUT } from '../motion';
import {
  addDays,
  dayKey,
  formatDate,
  formatMinutes,
  startOfDay,
  MONDAY_FIRST,
  shortWeekday,
} from '../../services/dates';
import { isTrainingDay } from '../../services/stats';
import { plural } from '../../services/text';

interface ActivityCalendarProps {
  secondsByDay: Record<string, number>; // stats.history
  restDays: Record<string, boolean>;
  trainingDays: number[]; // 0=Sun..6=Sat; empty = every day
  onToggleRest: (day: string) => void;
  onOpenDay: (day: string) => void;
}

// Last month and this month side by side. Each day is a tile that says what happened:
// minutes trained (darker = longer), Rest, Planned (future), or nothing. Untrained past days stay plain.
// Trained days open their session; any other day toggles as a rest day.
export const ActivityCalendar: React.FC<ActivityCalendarProps> = ({
  secondsByDay,
  restDays,
  trainingDays,
  onToggleRest,
  onOpenDay,
}) => {
  const [offset, setOffset] = useState(0); // months back from the current month
  const [direction, setDirection] = useState(0); // which way the months slide
  const today = startOfDay();
  const go = (delta: number) => {
    setDirection(delta);
    setOffset(o => Math.max(0, o + delta));
  };

  const renderMonth = (back: number) => {
    const first = new Date(today.getFullYear(), today.getMonth() - back, 1);
    const emptyCells = (first.getDay() + 6) % 7; // the grid starts on Monday
    const length = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    const dates = Array.from({ length }, (_, i) => addDays(first, i));
    const trainedDays = dates.map(dayKey).filter(day => secondsByDay[day] > 0);
    const minutes = Math.round(trainedDays.reduce((sum, day) => sum + secondsByDay[day], 0) / 60);
    const restCount = dates.map(dayKey).filter(day => restDays[day] && !secondsByDay[day]).length;

    return (
      <div key={dayKey(first)} className="min-w-0">
        <div className="flex items-baseline justify-between gap-3 mb-3">
          <h3 className="text-[14.5px] font-semibold">{formatDate(first, 'month')}</h3>
          <p className="text-[12.5px] text-text-muted truncate">
            {trainedDays.length ? (
              <>
                <span className="font-mono tabular-nums text-text">{trainedDays.length}</span>{' '}
                {plural(trainedDays.length, 'day')} · {formatMinutes(minutes)}
                {restCount > 0 && (
                  <>
                    {' '}
                    · <span className="font-mono tabular-nums">{restCount}</span> rest
                  </>
                )}
              </>
            ) : (
              'No training yet'
            )}
          </p>
        </div>
        <div className="grid grid-cols-7 gap-1.5">
          {MONDAY_FIRST.map(day => (
            <div key={day} className="pb-1 text-center text-[12px] font-semibold text-text-muted">
              {shortWeekday(day)}
            </div>
          ))}
          {Array.from({ length: emptyCells }, (_, i) => (
            <div key={`empty${i}`} />
          ))}
          {dates.map(date => {
            const day = dayKey(date);
            return (
              <DayCell
                key={day}
                date={date}
                seconds={secondsByDay[day] || 0}
                rest={!!restDays[day]}
                planned={isTrainingDay(date, trainingDays)}
                onOpen={() => onOpenDay(day)}
                onToggleRest={() => onToggleRest(day)}
              />
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-1">
          <h2 className="mr-3 text-[16px] font-bold tracking-[-0.01em]">Calendar</h2>
          <button
            aria-label="Earlier months"
            onClick={() => go(1)}
            className="w-9 h-9 grid place-items-center rounded-full bg-text/[0.06] hover:bg-text/[0.1] active:scale-[0.97] transition"
          >
            <IconChevronLeft />
          </button>
          <button
            aria-label="Later months"
            onClick={() => go(-1)}
            disabled={offset === 0}
            className="w-9 h-9 grid place-items-center rounded-full bg-text/[0.06] hover:bg-text/[0.1] active:scale-[0.97] transition disabled:opacity-30"
          >
            <IconChevronRight />
          </button>
          {offset > 0 && (
            <button
              onClick={() => go(-offset)}
              className="ml-1 h-9 px-3.5 rounded-full text-[13px] font-semibold text-primary bg-primary/[0.13] hover:bg-primary/[0.2] transition-colors"
            >
              This month
            </button>
          )}
        </div>
        <ul
          className="flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] text-text-muted"
          aria-label="Legend"
        >
          <li className="flex items-center gap-1.5">
            <span className="w-3.5 h-3.5 rounded-[5px] bg-primary" />
            Trained, darker = longer
          </li>
          <li className="flex items-center gap-1.5">
            <span className="w-3.5 h-3.5 rounded-[5px] outline outline-1 outline-dashed outline-text/40 -outline-offset-1" />
            Rest day: click any untrained day
          </li>
          <li className="flex items-center gap-1.5">
            <span className="w-3.5 h-3.5 rounded-[5px] ring-2 ring-primary" />
            Today
          </li>
        </ul>
      </div>
      <div className="relative overflow-hidden -m-1 p-1">
        <AnimatePresence mode="popLayout" initial={false} custom={direction}>
          <motion.div
            key={offset}
            className="grid grid-cols-1 lg:grid-cols-2 gap-8"
            initial={{ opacity: 0, x: direction * -24 }}
            animate={{ opacity: 1, x: 0, transition: { duration: 0.22, ease: EASE_OUT } }}
            exit={{ opacity: 0, x: direction * 24, transition: { duration: 0.18, ease: EASE_OUT } }}
          >
            {[offset + 1, offset].map(renderMonth)}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
};

const DayCell: React.FC<{
  date: Date;
  seconds: number;
  rest: boolean;
  planned: boolean;
  onOpen: () => void;
  onToggleRest: () => void;
}> = ({ date, seconds, rest, planned, onOpen, onToggleRest }) => {
  const today = startOfDay();
  const isToday = +date === +today;
  const isFuture = date > today;
  const trained = seconds > 0;
  const minutes = Math.round(seconds / 60);

  // Past days without training stay plain: resting is part of training, so nothing here reads as failure
  let status = '';
  let shortStatus = ''; // narrow windows: just the minutes, and a dot for a planned day
  let title = isFuture ? 'Click to plan a rest day' : 'Click to mark as a rest day';
  if (trained) {
    status = `${minutes} min`;
    shortStatus = String(minutes);
    title = `${minutes} min trained. Click to open the session`;
  } else if (rest) {
    status = shortStatus = 'Rest';
    title = 'Rest day. Click to unmark';
  } else if (isFuture && planned) {
    status = 'Planned';
    shortStatus = '•';
  }

  // Three shades by length. The middle one keeps the regular text colour so small labels stay readable.
  let look = 'bg-text/[0.03]';
  if (seconds >= 20 * 60) look = 'bg-primary text-on-primary';
  else if (seconds >= 10 * 60) look = 'bg-primary/45 text-text';
  else if (trained) look = 'bg-primary/20 text-text';
  else if (rest)
    look = 'bg-text/[0.05] outline outline-1 outline-dashed outline-text/35 -outline-offset-1';

  let numberColor = isFuture ? 'text-text-muted' : 'text-text';
  if (trained) numberColor = '';

  return (
    <button
      title={title}
      onClick={trained ? onOpen : onToggleRest}
      aria-label={`${date.toDateString()}${status ? `, ${status}` : ''}`}
      aria-pressed={trained ? undefined : rest}
      className={`relative h-14 rounded-xl px-2 py-1.5 flex flex-col justify-between text-left transition-[background-color,transform] duration-150 active:scale-[0.97] hover:brightness-110
                  ${look} ${isToday ? 'ring-2 ring-primary ring-offset-2 ring-offset-[var(--bg-surface)]' : ''}`}
    >
      <span className={`text-[13px] font-semibold font-mono tabular-nums ${numberColor}`}>
        {date.getDate()}
      </span>
      <span
        className={`text-[11px] font-medium truncate ${trained ? 'font-mono tabular-nums' : 'text-text-muted'}`}
      >
        <span className="min-[1500px]:hidden">{shortStatus}</span>
        <span className="hidden min-[1500px]:inline">{status}</span>
      </span>
    </button>
  );
};
