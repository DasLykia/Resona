import React, { useLayoutEffect, useRef, useState } from 'react';
import type { PitchDataPoint, PitchRange } from '../../types';
import { MiniTrace } from '../progress/MiniTrace';

const ROW = 44;

// The last sessions as a compact list that shows as many rows as its card has room for (at least 5)
export const RecentSessions: React.FC<{
  rows: {
    id: string;
    date: string;
    title: string;
    length: string;
    median: number | null;
    inRangePct: number;
    pitchData?: PitchDataPoint[];
    range: PitchRange;
  }[];
  onOpen: (id: string) => void;
}> = ({ rows, onOpen }) => {
  const box = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(5);
  useLayoutEffect(() => {
    const el = box.current!;
    const measure = () => setFit(Math.max(5, Math.floor(el.clientHeight / ROW)));
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    measure();
    return () => ro.disconnect();
  }, []);
  return (
    // min-height, not content, sets the box: the rows never push it taller, so measuring can't loop
    <div
      ref={box}
      className="relative flex-1"
      style={{ minHeight: Math.min(5, rows.length) * ROW }}
    >
      <ul className="absolute inset-0 -mx-2">
        {rows.slice(0, fit).map(r => (
          <li key={r.id}>
            <button
              onClick={() => onOpen(r.id)}
              style={{ height: ROW }}
              className="w-full grid grid-cols-[4rem_minmax(0,1fr)_3.5rem_4.25rem_3rem] min-[1800px]:grid-cols-[4rem_minmax(0,1fr)_minmax(0,1.6fr)_3.5rem_4.25rem_3rem] items-center gap-3 px-3 rounded-2xl text-left text-[13.5px] hover:bg-text/[0.05] transition-colors"
            >
              <span className="text-text-muted tabular-nums">{r.date}</span>
              <span className="truncate font-medium">{r.title}</span>
              <span className="hidden min-[1800px]:block">
                <MiniTrace data={r.pitchData} range={r.range} />
              </span>
              <span className="text-right tabular-nums text-text-muted">{r.length}</span>
              <span className="text-right tabular-nums">
                {r.median ?? '–'}
                {r.median !== null && <span className="text-text-muted"> Hz</span>}
              </span>
              <span className="text-right tabular-nums text-text-muted" title="Time in range">
                {r.median !== null ? `${r.inRangePct}%` : ''}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
};
