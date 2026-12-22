import React, { useMemo } from 'react';
import type { PitchRange, TrainingSession } from '../../types';
import { exerciseResults, practiseMore } from '../../services/exerciseResults';
import { ExerciseBadge } from '../Badges';

// Time in range and median per exercise. Nothing for sessions with fewer than two exercises, or from before this was recorded.
export const ExerciseResults: React.FC<{ session: TrainingSession; range: PitchRange }> = ({
  session,
  range,
}) => {
  const results = useMemo(
    () => exerciseResults(session, range),
    [session.pitchData, session.exercises, range],
  );
  const more = practiseMore(results);
  if (results.length < 2) return null;
  return (
    <section>
      <h3 className="text-[16px] font-bold tracking-[-0.01em]">Results per exercise</h3>
      <ul className="mt-3 space-y-1.5">
        {results.map(r => (
          <li
            key={r.id}
            className="grid grid-cols-[1.75rem_minmax(0,1fr)_auto] items-center gap-3 px-3 py-2.5 rounded-2xl bg-text/[0.04]"
          >
            <ExerciseBadge title={r.title} icon={r.kind} size="sm" />
            <span className="min-w-0">
              <span className="block truncate text-[13.5px] font-medium">{r.title}</span>
              {r.median === null ? (
                <span className="block text-[12.5px] text-text-muted">No pitch to measure</span>
              ) : (
                <span
                  className="mt-1.5 block h-1.5 rounded-full bg-text/10 overflow-hidden"
                  aria-hidden="true"
                >
                  <span
                    className="block h-full rounded-full bg-primary"
                    style={{ width: `${r.inRangePct}%` }}
                  />
                </span>
              )}
            </span>
            {r.median !== null && (
              <span className="text-right tabular-nums leading-tight">
                <span className="block text-[14px] font-semibold">
                  {r.inRangePct}%<span className="sr-only"> in range</span>
                </span>
                <span className="block text-[12.5px] text-text-muted">{r.median} Hz</span>
              </span>
            )}
          </li>
        ))}
      </ul>
      <p className="mt-3 text-[13px] leading-relaxed text-text-muted">
        {more ? (
          <>
            <span className="font-medium text-text">{more.title}</span> is the one to practise more.
            Warm-ups, scales, resonance work and cool-downs leave your range on purpose, so they
            don’t count here.
          </>
        ) : (
          'Percentages are time in your target range while your voice was heard.'
        )}
      </p>
    </section>
  );
};
