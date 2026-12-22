import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { IconChevronLeft, IconChevronRight } from '../icons';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const EASE_OUT = [0.23, 1, 0.32, 1] as const;

const key = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const hm = (min: number) =>
  min >= 60 ? `${Math.floor(min / 60)} h ${min % 60} min` : `${min} min`;

interface ActivityCalendarProps {
  minutesByDay: Record<string, number>; // YYYY-MM-DD -> seconds trained (stats.history)
  restDays: Record<string, boolean>; // YYYY-MM-DD -> rest/sick
  trainingDays: number[]; // 0=Sun..6=Sat; empty = every day
  onToggleRest: (day: string) => void;
  onOpenDay: (day: string) => void;
  single?: boolean; // one month at a time (narrow side column)
}

// Last month and this month side by side. Each day is a tile that says what happened:
// minutes trained (darker = longer), Rest, Planned (future), or nothing. Untrained past days stay plain.
// Trained days open their session; any other day toggles as a rest day.
export const ActivityCalendar: React.FC<ActivityCalendarProps> = ({
  minutesByDay,
  restDays,
  trainingDays,
  onToggleRest,
  onOpenDay,
  single,
}) => {
  const [offset, setOffset] = useState(0); // months back from the current month
  const [dir, setDir] = useState(0);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayKey = key(today);
  const go = (delta: number) => {
    setDir(delta);
    setOffset(o => Math.max(0, o + delta));
  };
  const planned = (d: Date) => trainingDays.length === 0 || trainingDays.includes(d.getDay());

  const month = (back: number) => {
    const first = new Date(today.getFullYear(), today.getMonth() - back, 1);
    const count = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    const lead = (first.getDay() + 6) % 7; // Monday first
    const dates = Array.from(
      { length: count },
      (_, i) => new Date(first.getFullYear(), first.getMonth(), i + 1),
    );
    const trainedDays = dates.filter(d => minutesByDay[key(d)] > 0);
    const minutes = Math.round(trainedDays.reduce((a, d) => a + minutesByDay[key(d)], 0) / 60);
    const rests = dates.filter(d => restDays[key(d)] && !minutesByDay[key(d)]).length;

    return (
      <div key={key(first)} className="min-w-0">
        <div className="flex items-baseline justify-between gap-3 mb-3">
          <h3 className="text-[14.5px] font-semibold">
            {first.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
          </h3>
          <p className="text-[12.5px] text-text-muted truncate">
            {trainedDays.length ? (
              <>
                <span className="font-mono tabular-nums text-text">{trainedDays.length}</span>{' '}
                {trainedDays.length === 1 ? 'day' : 'days'} · {hm(minutes)}
                {rests > 0 && (
                  <>
                    {' '}
                    · <span className="font-mono tabular-nums">{rests}</span> rest
                  </>
                )}
              </>
            ) : (
              'No training yet'
            )}
          </p>
        </div>
        <div className="grid grid-cols-7 gap-1.5">
          {WEEKDAYS.map(w => (
            <div key={w} className="pb-1 text-center text-[12px] font-semibold text-text-muted">
              {w}
            </div>
          ))}
          {Array.from({ length: lead }, (_, i) => (
            <div key={`lead${i}`} />
          ))}
          {dates.map(d => {
            const k = key(d);
            const secs = minutesByDay[k] || 0,
              mins = Math.round(secs / 60);
            const future = d > today,
              isToday = k === todayKey,
              rest = !!restDays[k] && !secs;
            // Three shades of trained; the middle one keeps the regular text colour so small labels stay readable
            const tone =
              secs >= 1200
                ? 'bg-primary text-on-primary'
                : secs >= 600
                  ? 'bg-primary/45 text-text'
                  : secs > 0
                    ? 'bg-primary/20 text-text'
                    : rest
                      ? 'bg-text/[0.05] outline outline-1 outline-dashed outline-text/35 -outline-offset-1'
                      : 'bg-text/[0.03]';
            // Untrained past days stay plain: rest is part of training, so nothing here reads as failure
            const status = secs
              ? `${mins} min`
              : rest
                ? 'Rest'
                : future && planned(d)
                  ? 'Planned'
                  : '';
            // Narrower windows: the minutes alone, and a dot for a planned day, so nothing gets cut off
            const short = secs ? String(mins) : rest ? 'Rest' : status ? '•' : '';
            const title = secs
              ? `${mins} min trained. Click to open the session`
              : rest
                ? 'Rest day. Click to unmark'
                : future
                  ? 'Click to plan a rest day'
                  : 'Click to mark as a rest day';
            return (
              <button
                key={k}
                title={title}
                onClick={() => (secs ? onOpenDay(k) : onToggleRest(k))}
                aria-label={`${d.toDateString()}${status ? `, ${status}` : ''}`}
                aria-pressed={!secs ? rest : undefined}
                className={`relative h-14 rounded-xl px-2 py-1.5 flex flex-col justify-between text-left transition-[background-color,transform] duration-150 active:scale-[0.97] hover:brightness-110
                  ${tone} ${isToday ? 'ring-2 ring-primary ring-offset-2 ring-offset-[var(--bg-surface)]' : ''}`}
              >
                <span
                  className={`text-[13px] font-semibold font-mono tabular-nums ${secs ? '' : future ? 'text-text-muted' : 'text-text'}`}
                >
                  {d.getDate()}
                </span>
                <span
                  className={`text-[11px] font-medium truncate ${secs ? 'font-mono tabular-nums' : 'text-text-muted'}`}
                >
                  <span className="min-[1500px]:hidden">{short}</span>
                  <span className="hidden min-[1500px]:inline">{status}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  const shown = single ? [offset] : [offset + 1, offset];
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
        <AnimatePresence mode="popLayout" initial={false} custom={dir}>
          <motion.div
            key={offset}
            className={single ? 'grid grid-cols-1' : 'grid grid-cols-1 lg:grid-cols-2 gap-8'}
            initial={{ opacity: 0, x: dir * -24 }}
            animate={{ opacity: 1, x: 0, transition: { duration: 0.22, ease: EASE_OUT } }}
            exit={{ opacity: 0, x: dir * 24, transition: { duration: 0.18, ease: EASE_OUT } }}
          >
            {shown.map(month)}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
};
