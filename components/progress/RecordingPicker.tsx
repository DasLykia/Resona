import React, { useRef, useState } from 'react';
import type { PitchRange, TrainingSession } from '../../types';
import { computePitchStats } from '../../services/pitchStats';
import { Popover } from '../Popover';
import { DAY_MS, formatDate } from '../../services/dates';

const QUICK_PICKS: { label: string; ago: number | 'first' | 'latest' }[] = [
  { label: 'First', ago: 'first' },
  { label: '3 months ago', ago: 91 },
  { label: '1 month ago', ago: 30 },
  { label: 'Last week', ago: 7 },
  { label: 'Latest', ago: 'latest' },
];

// Session chooser that stays usable with hundreds of recordings: quick picks, search, months as groups
export const RecordingPicker: React.FC<{
  sessions: TrainingSession[];
  value?: string;
  onPick: (id: string) => void;
  title: (s: TrainingSession) => string;
  range: PitchRange;
  label: string;
}> = ({ sessions, value, onPick, title, range, label }) => {
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const current = sessions.find(s => s.id === value);

  // Closest session to a point in time (sessions are oldest first)
  const nearest = (ago: number | 'first' | 'latest') => {
    if (ago === 'first') return sessions[0];
    if (ago === 'latest') return sessions[sessions.length - 1];
    const target = Date.now() - ago * DAY_MS;
    return sessions.reduce(
      (best, s) => (Math.abs(s.startTime - target) < Math.abs(best.startTime - target) ? s : best),
      sessions[0],
    );
  };
  const choose = (s?: TrainingSession) => {
    if (s) {
      onPick(s.id);
      setOpen(false);
      setSearch('');
    }
  };

  const query = search.trim().toLowerCase();
  const rows = [...sessions]
    .reverse()
    .filter(
      s => !query || `${formatDate(s.startTime, 'full')} ${title(s)}`.toLowerCase().includes(query),
    );

  return (
    <>
      <button
        ref={trigger}
        onClick={() => setOpen(o => !o)}
        aria-expanded={open}
        aria-label={`${label}: ${current ? new Date(current.startTime).toDateString() : 'none'}`}
        className="inline-flex items-center gap-2 max-w-[17rem] h-9 px-3.5 rounded-full bg-text/[0.06] text-[13.5px] font-medium hover:bg-text/[0.1] transition-colors"
      >
        <span className="truncate">
          {current ? formatDate(current.startTime, 'shortWithYear') : 'Choose'}
          {current && <span className="text-text-muted"> · {title(current)}</span>}
        </span>
        <svg
          width="10"
          height="10"
          viewBox="0 0 10 10"
          aria-hidden="true"
          className="shrink-0 text-text-muted"
        >
          <path
            d="M2 3.5l3 3 3-3"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
      <Popover
        open={open}
        onClose={() => setOpen(false)}
        anchor={trigger}
        align="end"
        label={label}
      >
        <div className="w-80 -m-2">
          <div className="flex flex-wrap gap-1.5 px-1 pb-2">
            {QUICK_PICKS.map(p => (
              <button
                key={p.label}
                onClick={() => choose(nearest(p.ago))}
                className="h-8 px-3 rounded-full text-[12.5px] font-medium text-text-muted bg-text/[0.06] hover:text-text hover:bg-text/[0.1] transition-colors"
              >
                {p.label}
              </button>
            ))}
          </div>
          <input
            autoFocus
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search by date or routine"
            aria-label="Search recordings"
            className="mt-2 mx-1 w-[calc(100%-0.5rem)] h-8 field px-2.5 text-[13px] outline-none focus:border-primary transition-colors placeholder:text-text-muted"
          />
          <div className="mt-1 max-h-72 overflow-y-auto">
            {rows.length === 0 && (
              <p className="px-3 py-4 text-[13px] text-text-muted">
                No recording matches “{search}”.
              </p>
            )}
            {rows.map((s, i) => {
              const d = new Date(s.startTime);
              const month = formatDate(d, 'month');
              const startsMonth = i === 0 || month !== formatDate(rows[i - 1].startTime, 'month');
              const median = computePitchStats(s.pitchData, s.targetRange ?? range).median;
              return (
                <React.Fragment key={s.id}>
                  {startsMonth && (
                    <div className="px-3 pt-2.5 pb-1 text-[12px] text-text-muted">{month}</div>
                  )}
                  <button
                    onClick={() => choose(s)}
                    aria-pressed={s.id === value}
                    className={`w-full flex items-baseline gap-3 px-3 py-1.5 rounded-lg text-left text-[13px] hover:bg-text/[0.06] transition-colors ${s.id === value ? 'text-primary' : ''}`}
                  >
                    <span className="font-mono tabular-nums text-[12.5px] w-12 shrink-0">
                      {formatDate(d, 'short')}
                    </span>
                    <span className="flex-1 truncate">{title(s)}</span>
                    <span className="font-mono tabular-nums text-[12.5px] text-text-muted whitespace-nowrap">
                      {median ? `${median} Hz` : '–'}
                    </span>
                  </button>
                </React.Fragment>
              );
            })}
          </div>
        </div>
      </Popover>
    </>
  );
};
