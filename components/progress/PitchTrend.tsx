import React, { useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useWindowHeight } from '../../hooks/useWindowHeight';
import type { PitchRange } from '../../types';
import { STRAIN_LABELS, trendEnds } from '../../services/pitchStats';
import { gridLines } from './PitchTrace';
import { EASE_OUT } from '../motion';
import { formatDate } from '../../services/dates';

export interface TrendPoint {
  id: string;
  date: number;
  median: number | null;
  inRangePct: number;
  strain: number | null; // 1..5
  brightness?: number | null; // median resonance estimate, Hz; null before it was measured
  kept?: boolean; // session deleted; only its strain survives (Persist Analytics)
}

const RANGE_HEIGHT = 44;
const BRIGHTNESS_HEIGHT = 36;
const STRAIN_HEIGHT = 18;
const GAP = 14;

// One column per session (oldest left): median pitch over the band, time in range, strain
// compact: only the pitch panel, as tall as the card it sits in (Today)
export const PitchTrend: React.FC<{
  points: TrendPoint[];
  range: PitchRange;
  onSelect: (id: string) => void;
  compact?: boolean;
}> = ({ points, range, onSelect, compact }) => {
  const wrap = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(800);
  const [boxHeight, setBoxHeight] = useState(200);
  const [hover, setHover] = useState<number | null>(null);
  const windowHeight = useWindowHeight();
  const hasPitch = points.some(p => p.median !== null);
  useLayoutEffect(() => {
    const el = wrap.current;
    if (!el) return; // empty state renders no chart
    const measure = () => {
      setWidth(el.clientWidth);
      setBoxHeight(el.clientHeight);
    };
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    measure();
    return () => ro.disconnect();
  }, [hasPitch]);

  const withPitch = points.filter(p => p.median !== null);
  if (!hasPitch) {
    return (
      <p className="text-[13.5px] text-text-muted">
        Train a session with your voice picked up and your pitch over time shows here.
      </p>
    );
  }

  const medians = withPitch.map(p => p.median!);
  const ends = trendEnds(medians);
  const rangeEnds = trendEnds(withPitch.map(p => p.inRangePct));

  const padLeft = compact ? 36 : 72;
  const plotWidth = Math.max(40, width - padLeft - 8);
  // Grows with the width, but the whole chart stays within ~55% of the window height so the page fits without scrolling
  const pitchHeight = compact
    ? Math.max(120, boxHeight - 26)
    : Math.round(Math.max(170, Math.min(420, width * 0.2, windowHeight * 0.55 - 190)));
  const n = points.length;
  const step = plotWidth / n;
  const columnX = (i: number) => padLeft + step * (i + 0.5);
  const lowest = Math.min(range.low, ...medians) / 1.06;
  const highest = Math.max(range.high, ...medians) * 1.06;
  const pitchY = (hz: number) =>
    8 +
    (pitchHeight - 16) *
      (1 - (Math.log(hz) - Math.log(lowest)) / (Math.log(highest) - Math.log(lowest)));
  // Brightness row only once some session measured it; its own scale (min..max of your sessions)
  const brightnesses = points.map(p => p.brightness).filter((b): b is number => !!b);
  const hasBrightness = brightnesses.length > 0;
  const darkest = Math.min(...brightnesses) * 0.97;
  const brightest = Math.max(...brightnesses) * 1.03;
  const rangeTop = pitchHeight + GAP;
  const brightnessTop = rangeTop + RANGE_HEIGHT + GAP;
  const strainTop = hasBrightness ? brightnessTop + BRIGHTNESS_HEIGHT + GAP : brightnessTop;
  const bottom = compact ? pitchHeight : strainTop + STRAIN_HEIGHT;
  const total = bottom + 22;
  const brightnessY = (hz: number) =>
    brightnessTop + 4 + (BRIGHTNESS_HEIGHT - 8) * (1 - (hz - darkest) / (brightest - darkest || 1));
  const barWidth = Math.max(2, Math.min(14, step * 0.6));

  // Line through sessions that had pitch, in order
  const line = points
    .map((p, i) => (p.median !== null ? [columnX(i), pitchY(p.median)] : null))
    .filter(Boolean) as number[][];
  const linePath = line
    .map((pt, i) => `${i ? 'L' : 'M'}${pt[0].toFixed(1)} ${pt[1].toFixed(1)}`)
    .join('');

  // A few date labels: first, last, and evenly in between
  const labelColumns =
    n <= 2
      ? points.map((_, i) => i)
      : [0, Math.round((n - 1) / 3), Math.round(((n - 1) * 2) / 3), n - 1];

  const hovered = hover !== null ? points[hover] : null;

  return (
    <div className={compact ? 'flex-1 min-h-0 flex flex-col' : undefined}>
      {ends && !compact && (
        <p className="text-[15px] leading-relaxed text-text-muted mb-4">
          Your median pitch moved from{' '}
          <span className="font-mono tabular-nums text-text">{ends.from}</span>
          {' '}Hz to <span className="font-mono tabular-nums text-text">{ends.to}</span>
          {' '}Hz
          {rangeEnds && (
            <>
              , and time in range from{' '}
              <span className="font-mono tabular-nums text-text">{rangeEnds.from}%</span> to{' '}
              <span className="font-mono tabular-nums text-text">{rangeEnds.to}%</span>
            </>
          )}{' '}
          across <span className="font-mono tabular-nums text-text">{withPitch.length}</span>{' '}
          sessions. Earliest three compared with latest three.
        </p>
      )}

      <div
        ref={wrap}
        className={compact ? 'relative flex-1 min-h-[180px]' : 'relative'}
        onMouseLeave={() => setHover(null)}
      >
        <svg
          width={width}
          height={total}
          className={`block overflow-visible ${compact ? 'absolute inset-0' : ''}`}
          role="img"
          aria-label={`Median pitch per session against your range of ${range.low} to ${range.high} Hz`}
        >
          {/* pitch panel */}
          {gridLines(lowest, highest, pitchY).map(g => (
            <g key={g}>
              <line
                x1={padLeft}
                x2={width}
                y1={Math.round(pitchY(g)) + 0.5}
                y2={Math.round(pitchY(g)) + 0.5}
                className="stroke-border"
              />
              <text
                x={padLeft - 10}
                y={pitchY(g)}
                textAnchor="end"
                dominantBaseline="middle"
                className="fill-text-muted font-mono text-[12px]"
              >
                {g}
              </text>
            </g>
          ))}
          <rect
            x={padLeft}
            width={plotWidth}
            y={pitchY(range.high)}
            height={pitchY(range.low) - pitchY(range.high)}
            className="fill-primary/[0.13]"
          />
          <line
            x1={padLeft}
            x2={padLeft + plotWidth}
            y1={pitchY(range.high)}
            y2={pitchY(range.high)}
            className="stroke-primary/50"
          />
          <line
            x1={padLeft}
            x2={padLeft + plotWidth}
            y1={pitchY(range.low)}
            y2={pitchY(range.low)}
            className="stroke-primary/50"
          />
          <motion.path
            d={linePath}
            fill="none"
            strokeWidth={2}
            strokeLinejoin="round"
            className="stroke-primary/60"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 0.5, ease: EASE_OUT }}
          />
          {points.map(
            (p, i) =>
              p.median !== null && (
                <circle
                  key={p.id}
                  cx={columnX(i)}
                  cy={pitchY(p.median)}
                  r={hover === i ? 5 : 3.5}
                  className={`transition-[r] duration-150 ${p.median >= range.low && p.median <= range.high ? 'fill-primary' : 'fill-text'}`}
                />
              ),
          )}

          {!compact && (
            <>
              {/* time in range */}
              <text
                x={padLeft - 10}
                y={rangeTop + RANGE_HEIGHT / 2}
                textAnchor="end"
                dominantBaseline="middle"
                className="fill-text-muted text-[12px]"
              >
                In range
              </text>
              <line
                x1={padLeft}
                x2={padLeft + plotWidth}
                y1={rangeTop + RANGE_HEIGHT + 0.5}
                y2={rangeTop + RANGE_HEIGHT + 0.5}
                className="stroke-border-strong"
              />
              {points.map(
                (p, i) =>
                  p.median !== null && (
                    <rect
                      key={p.id}
                      x={columnX(i) - barWidth / 2}
                      width={barWidth}
                      y={rangeTop + RANGE_HEIGHT * (1 - p.inRangePct / 100)}
                      height={Math.max(1, (RANGE_HEIGHT * p.inRangePct) / 100)}
                      rx={1}
                      className={hover === i ? 'fill-primary' : 'fill-primary/55'}
                    />
                  ),
              )}

              {/* brightness: higher dot = brighter resonance */}
              {hasBrightness && (
                <>
                  <text
                    x={padLeft - 10}
                    y={brightnessTop + BRIGHTNESS_HEIGHT / 2}
                    textAnchor="end"
                    dominantBaseline="middle"
                    className="fill-text-muted text-[12px]"
                  >
                    Brightness
                  </text>
                  <line
                    x1={padLeft}
                    x2={padLeft + plotWidth}
                    y1={brightnessTop + BRIGHTNESS_HEIGHT + 0.5}
                    y2={brightnessTop + BRIGHTNESS_HEIGHT + 0.5}
                    className="stroke-border"
                  />
                  {points.map((p, i) =>
                    p.brightness ? (
                      <circle
                        key={p.id}
                        cx={columnX(i)}
                        cy={brightnessY(p.brightness)}
                        r={hover === i ? 4 : 3}
                        className={hover === i ? 'fill-text' : 'fill-text/55'}
                      />
                    ) : null,
                  )}
                </>
              )}

              {/* strain */}
              <text
                x={padLeft - 10}
                y={strainTop + STRAIN_HEIGHT / 2}
                textAnchor="end"
                dominantBaseline="middle"
                className="fill-text-muted text-[12px]"
              >
                Strain
              </text>
              {points.map(
                (p, i) =>
                  p.strain !== null && (
                    <rect
                      key={p.id}
                      x={columnX(i) - barWidth / 2}
                      width={barWidth}
                      y={strainTop + 2}
                      height={STRAIN_HEIGHT - 4}
                      rx={2}
                      className={
                        p.strain >= 4
                          ? 'fill-danger'
                          : p.strain === 3
                            ? 'fill-text/45'
                            : 'fill-text/20'
                      }
                    />
                  ),
              )}
            </>
          )}

          {/* dates */}
          {Array.from(new Set<number>(labelColumns)).map(i => (
            <text
              key={i}
              x={columnX(i)}
              y={total - 4}
              textAnchor={i === 0 && n > 1 ? 'start' : i === n - 1 && n > 1 ? 'end' : 'middle'}
              className="fill-text-muted font-mono text-[12px]"
            >
              {formatDate(points[i].date, 'short')}
            </text>
          ))}

          {/* hover columns: pointer shortcut only; the sessions table is the keyboard path */}
          <g aria-hidden="true">
            {points.map((p, i) => (
              <rect
                key={p.id}
                x={padLeft + step * i}
                width={step}
                y={0}
                height={bottom}
                fill="transparent"
                className={p.kept ? '' : 'cursor-pointer'}
                onMouseEnter={() => setHover(i)}
                onClick={() => !p.kept && onSelect(p.id)}
              />
            ))}
          </g>
          {hover !== null && (
            <line
              x1={columnX(hover)}
              x2={columnX(hover)}
              y1={0}
              y2={bottom}
              className="stroke-text/25 pointer-events-none"
            />
          )}
        </svg>

        <AnimatePresence>
          {hovered && (
            <motion.div
              key="tip"
              className="absolute top-0 pointer-events-none bg-solid border border-border rounded-2xl shadow-pop px-3.5 py-2.5 text-[12.5px] whitespace-nowrap"
              style={{ left: Math.min(columnX(hover!) + 12, width - 190) }}
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1, transition: { duration: 0.15, ease: EASE_OUT } }}
              exit={{ opacity: 0, transition: { duration: 0.12 } }}
            >
              <div className="font-medium text-text">
                {formatDate(hovered.date, 'shortWeekday')}
              </div>
              <div className="text-text-muted mt-0.5">
                {hovered.median !== null ? (
                  <>
                    Median{' '}
                    <span className="font-mono tabular-nums text-text">{hovered.median}</span>
                    {' '}Hz ·{' '}
                    <span className="font-mono tabular-nums text-text">{hovered.inRangePct}%</span>{' '}
                    in range
                  </>
                ) : hovered.kept ? (
                  'Session deleted, strain kept'
                ) : (
                  'No pitch picked up'
                )}
              </div>
              {hovered.brightness ? (
                <div className="text-text-muted">
                  Brightness{' '}
                  <span className="font-mono tabular-nums text-text">{hovered.brightness}</span> Hz
                </div>
              ) : null}
              {hovered.strain !== null && (
                <div className="text-text-muted">
                  Strain: <span className="text-text">{STRAIN_LABELS[hovered.strain - 1]}</span>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};
