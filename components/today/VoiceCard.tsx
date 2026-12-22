import React from 'react';
import type { TrendPoint } from '../progress/PitchTrend';
import type { PitchRange } from '../../types';
import { formatDate } from '../../services/dates';
import { Button } from '../Button';
import { Card } from '../Card';
import { CountUp } from '../Lively';
import { PitchTrend } from '../progress/PitchTrend';
import { RangeBand } from '../session/RangeBand';

// Where your pitch started and where it is now: the average of the first and the last three sessions
const pitchChange = (trend: TrendPoint[]) => {
  const measured = trend.flatMap(({ date, median }) => (median === null ? [] : [{ date, median }]));
  if (measured.length < 4) return null;
  const average = (points: typeof measured) =>
    Math.round(points.reduce((sum, point) => sum + point.median, 0) / points.length);
  return {
    from: average(measured.slice(0, 3)),
    to: average(measured.slice(-3)),
    since: measured[0].date,
  };
};

export const VoiceCard: React.FC<{
  trend: TrendPoint[];
  recent: { median: number; inRangePct: number }[]; // newest first
  range: PitchRange;
  onOpenProgress: () => void;
  onOpenSession: (id: string) => void;
}> = ({ trend, recent, range, onOpenProgress, onOpenSession }) => {
  const change = pitchChange(trend);
  const hasTrend = trend.filter(point => point.median !== null).length > 1;
  const [latest] = recent;
  return (
    <Card
      title="Your voice"
      className={hasTrend ? 'flex-1 flex flex-col' : ''}
      action={
        <Button variant="ghost" size="sm" onClick={onOpenProgress}>
          Progress
        </Button>
      }
    >
      {change && (
        <p className="mb-3 flex flex-wrap items-center gap-x-2.5">
          <span className="tabular-nums text-[28px] font-bold tracking-[-0.03em] leading-tight">
            {change.from} → <CountUp value={change.to} /> Hz
          </span>
          {change.to !== change.from && (
            <span className="px-2.5 py-0.5 rounded-full bg-primary/[0.14] text-primary text-[13px] font-semibold tabular-nums">
              {change.to > change.from ? '+' : '−'}
              {Math.abs(change.to - change.from)} Hz
            </span>
          )}
          <span className="text-[13.5px] text-text-muted">
            median since {formatDate(change.since, 'monthName')}
          </span>
        </p>
      )}
      {hasTrend ? (
        <PitchTrend compact points={trend} range={range} onSelect={onOpenSession} />
      ) : (
        <RangeBand
          range={range}
          markers={recent.map(({ median }) => ({
            hz: median,
            current: true,
            label: String(median),
          }))}
        />
      )}
      <p className="mt-3 text-[13px] text-text-muted">
        {latest ? (
          <>
            Last session <span className="tabular-nums text-text">{latest.median}</span> Hz,{' '}
            <span className="tabular-nums text-text">{latest.inRangePct}%</span> in your range of{' '}
            <span className="tabular-nums">
              {range.low}–{range.high}
            </span>{' '}
            Hz.
          </>
        ) : (
          'After your first session, your median pitch shows on this scale.'
        )}
      </p>
    </Card>
  );
};
