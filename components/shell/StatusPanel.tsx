import React from 'react';
import type { Goal, PitchRange } from '../../types';

// Right-hand column on every page: what's next, how the week goes, where the voice is heading
export const StatusPanel: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <aside aria-label="Status" className="w-72 shrink-0 h-full overflow-y-auto border-l border-border bg-background px-4 py-4 space-y-6">
    {children}
  </aside>
);

export const PanelSection: React.FC<{ title: string; action?: React.ReactNode; children: React.ReactNode }> = ({ title, action, children }) => (
  <section>
    <div className="flex items-baseline justify-between mb-2">
      <h2 className="text-[12px] font-semibold uppercase tracking-[0.06em] text-text-muted">{title}</h2>
      {action}
    </div>
    {children}
  </section>
);

// Median pitch per session over the last 30 days, against the target band
export const PitchSparkline: React.FC<{ points: { date: number; median: number }[]; range: PitchRange }> = ({ points, range }) => {
  const W = 256, H = 64, pad = 4;
  if (points.length === 0) return <p className="text-[12.5px] text-text-muted">No sessions in the last 30 days.</p>;
  const hz = [...points.map(p => p.median), range.low, range.high];
  const lo = Math.min(...hz) - 10, hi = Math.max(...hz) + 10;
  const t0 = Date.now() - 30 * 86400000;
  const x = (d: number) => pad + ((d - t0) / (30 * 86400000)) * (W - 2 * pad);
  const y = (v: number) => H - pad - ((v - lo) / (hi - lo)) * (H - 2 * pad);
  const last = points[points.length - 1].median, first = points[0].median;
  const change = last - first;
  return (
    <div>
      <div className="flex items-baseline gap-2 mb-1.5">
        <span className="font-mono tabular-nums text-[20px] font-medium leading-none">{last}</span>
        <span className="text-[12.5px] text-text-muted">Hz median</span>
        {points.length > 1 && (
          <span className="ml-auto font-mono tabular-nums text-[12.5px] text-text-muted">{change > 0 ? '+' : ''}{change} Hz</span>
        )}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-16" role="img" aria-label={`Median pitch over 30 days, last ${last} Hz`}>
        <rect x={0} width={W} y={y(range.high)} height={Math.max(1, y(range.low) - y(range.high))} className="fill-primary/[0.12]" />
        <polyline fill="none" className="stroke-primary" strokeWidth={1.75} strokeLinejoin="round" strokeLinecap="round"
          points={points.map(p => `${x(p.date)},${y(p.median)}`).join(' ')} />
        <circle cx={x(points[points.length - 1].date)} cy={y(last)} r={3} className="fill-primary" />
      </svg>
      <p className="mt-1 text-[12px] text-text-muted">Shaded: your range, <span className="font-mono tabular-nums">{range.low}–{range.high}</span> Hz</p>
    </div>
  );
};

export const GoalBars: React.FC<{ goals: Goal[]; onOpen: () => void }> = ({ goals, onOpen }) => {
  const open = goals.filter(g => !g.isCompleted).slice(0, 4);
  if (open.length === 0) return (
    <button onClick={onOpen} className="text-[12.5px] text-text-muted hover:text-text underline decoration-border-strong underline-offset-[3px] transition-colors">Set a goal</button>
  );
  return (
    <ul className="space-y-2.5">
      {open.map(g => {
        const done = Math.max(0, Math.min(g.target, g.current - (g.startValue || 0)));
        return (
          <li key={g.id}>
            <div className="flex items-baseline justify-between gap-2 text-[12.5px]">
              <span className="truncate">{g.label}</span>
              <span className="shrink-0 font-mono tabular-nums text-text-muted">{done}/{g.target}</span>
            </div>
            <div className="mt-1 h-[3px] rounded-full bg-text/10 overflow-hidden">
              <div className="h-full rounded-full bg-primary transition-[width] duration-500 ease-out" style={{ width: `${(done / g.target) * 100}%` }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
};
