import React, { useEffect, useRef, useState } from 'react';
import type { PitchRange } from '../../types';
import { resonanceGoal } from '../../services/resonance';

export interface MapPoint { id: string; date: number; median: number; brightness: number }

const TRAIL = 8; // the latest sessions, joined in order, show where the voice is heading
const PAD = { l: 52, r: 16, t: 14, b: 34 };

// Each session as a dot: median pitch across, resonance (brightness) up. The target pitch range is shaded.
export const VoiceMap: React.FC<{ points: MapPoint[]; range: PitchRange; onSelect: (id: string) => void }> = ({ points, range, onSelect }) => {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(640);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const goal = resonanceGoal(range);
  const sorted = [...points].sort((a, b) => a.date - b.date);
  const height = Math.round(Math.max(220, Math.min(340, width * 0.38)));

  // Pitch: linear, covering the data and the target range. Brightness: log, padded so a small spread still reads.
  const hz = [...sorted.map(p => p.median), range.low, range.high];
  const x0 = Math.floor((Math.min(...hz) - 15) / 10) * 10, x1 = Math.ceil((Math.max(...hz) + 15) / 10) * 10;
  const br = sorted.map(p => p.brightness);
  const mid = br.length ? Math.sqrt(Math.min(...br) * Math.max(...br)) : 1400;
  const spread = br.length ? Math.max(1.6, (Math.max(...br) / Math.min(...br)) * 1.25) : 2;
  const y0 = mid / Math.sqrt(spread), y1 = mid * Math.sqrt(spread);
  const x = (v: number) => PAD.l + ((v - x0) / (x1 - x0)) * (width - PAD.l - PAD.r);
  const y = (v: number) => height - PAD.b - ((Math.log(v) - Math.log(y0)) / (Math.log(y1) - Math.log(y0))) * (height - PAD.t - PAD.b);

  const step = x1 - x0 > 160 ? 40 : x1 - x0 > 80 ? 20 : 10;
  const xTicks: number[] = [];
  for (let v = Math.ceil(x0 / step) * step; v <= x1; v += step) xTicks.push(v);
  const yTicks = [500, 600, 700, 850, 1000, 1200, 1400, 1700, 2000, 2400, 2800, 3400, 4000].filter(v => v >= y0 && v <= y1);
  const trail = sorted.slice(-TRAIL);
  const latest = trail[trail.length - 1];
  const first = sorted[0];
  const fmt = (d: number) => new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

  return (
    <section>
      <div className="flex items-baseline justify-between gap-4 mb-2">
        <h2 className="text-[15px] font-semibold">Voice map</h2>
        <span className="text-[12.5px] text-text-muted">
          {goal === 'neutral' ? 'Pitch across, resonance up' : <>Aim: inside the band, {goal === 'brighter' ? 'higher up' : 'lower down'}</>}
        </span>
      </div>
      <div ref={box}>
        {sorted.length === 0 ? (
          <p className="py-10 text-center text-[13px] text-text-muted border-y border-border">After a session with resonance measured, it shows up here.</p>
        ) : (
          <svg width={width} height={height} role="img" aria-label={`Voice map of ${sorted.length} sessions, latest ${latest.median} Hz`}>
            <rect x={x(range.low)} width={Math.max(1, x(range.high) - x(range.low))} y={PAD.t} height={height - PAD.t - PAD.b} className="fill-primary/[0.09]" />
            {xTicks.map(v => (
              <g key={`x${v}`}>
                <line x1={x(v)} x2={x(v)} y1={PAD.t} y2={height - PAD.b} className="stroke-border" />
                <text x={x(v)} y={height - PAD.b + 16} textAnchor="middle" className="fill-text-muted font-mono text-[11px]">{v}</text>
              </g>
            ))}
            {yTicks.map(v => (
              <g key={`y${v}`}>
                <line x1={PAD.l} x2={width - PAD.r} y1={y(v)} y2={y(v)} className="stroke-border" />
                <text x={PAD.l - 8} y={y(v) + 4} textAnchor="end" className="fill-text-muted font-mono text-[11px]">{v >= 1000 ? `${v / 1000}k` : v}</text>
              </g>
            ))}
            <text x={width - PAD.r} y={height - 4} textAnchor="end" className="fill-text-muted text-[11px]">median pitch, Hz</text>
            <text x={12} y={PAD.t + 4} className="fill-text-muted text-[11px]" transform={`rotate(-90 12 ${PAD.t + 4})`} textAnchor="end">brighter</text>
            <text x={12} y={height - PAD.b} className="fill-text-muted text-[11px]" transform={`rotate(-90 12 ${height - PAD.b})`} textAnchor="start">darker</text>

            {/* Older sessions fade; the trail joins the latest ones in order */}
            {sorted.map((p, i) => (
              <circle key={p.id} cx={x(p.median)} cy={y(p.brightness)} r={3.5} onClick={() => onSelect(p.id)}
                className="fill-text cursor-pointer hover:fill-primary transition-colors" style={{ opacity: 0.15 + 0.45 * (i / Math.max(1, sorted.length - 1)) }}>
                <title>{`${fmt(p.date)}: ${p.median} Hz, resonance ${Math.round(p.brightness)} Hz`}</title>
              </circle>
            ))}
            {trail.length > 1 && (
              <polyline fill="none" className="stroke-primary" strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" strokeOpacity={0.7}
                points={trail.map(p => `${x(p.median)},${y(p.brightness)}`).join(' ')} />
            )}
            {trail.slice(0, -1).map(p => <circle key={`t${p.id}`} cx={x(p.median)} cy={y(p.brightness)} r={3} className="fill-primary pointer-events-none" />)}
            <circle cx={x(latest.median)} cy={y(latest.brightness)} r={6} className="fill-primary cursor-pointer" onClick={() => onSelect(latest.id)}>
              <title>{`Latest, ${fmt(latest.date)}: ${latest.median} Hz, resonance ${Math.round(latest.brightness)} Hz`}</title>
            </circle>
            <circle cx={x(latest.median)} cy={y(latest.brightness)} r={10} className="fill-none stroke-primary pointer-events-none" strokeOpacity={0.35} />
          </svg>
        )}
      </div>
      {sorted.length > 1 && (
        <p className="mt-2 text-[12.5px] text-text-muted">
          Since {fmt(first.date)}: pitch <Change v={latest.median - first.median} unit="Hz" />, resonance <Change v={Math.round(latest.brightness - first.brightness)} unit="Hz" />.
          {' '}The line joins your last {trail.length} sessions; click a dot to open it.
        </p>
      )}
    </section>
  );
};

const Change: React.FC<{ v: number; unit: string }> = ({ v, unit }) => (
  <span className="font-mono tabular-nums text-text">{v > 0 ? '+' : ''}{v} {unit}</span>
);
