import React, { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';

const EASE_OUT = [0.23, 1, 0.32, 1] as const;

// Counts up to a number when it first appears (and glides to new values), like the figures in a health app
export const CountUp: React.FC<{ value: number }> = ({ value }) => {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(reduce ? value : 0);
  const from = useRef(reduce ? value : 0);
  useEffect(() => {
    if (reduce) { setShown(value); return; }
    const start = performance.now(), a = from.current, ms = 650;
    let raf = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / ms), eased = 1 - Math.pow(1 - k, 3);
      setShown(Math.round(a + (value - a) * eased));
      if (k < 1) raf = requestAnimationFrame(tick); else from.current = value;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, reduce]);
  return <>{shown}</>;
};

// A small trend line under a figure; the last point is marked
export const Sparkline: React.FC<{ values: number[]; className?: string }> = ({ values, className = '' }) => {
  if (values.length < 2) return null;
  const W = 120, H = 32, lo = Math.min(...values), hi = Math.max(...values), span = hi - lo || 1;
  const pts = values.map((v, i) => [(i / (values.length - 1)) * W, H - 3 - ((v - lo) / span) * (H - 6)]);
  const last = pts[pts.length - 1];
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className={`w-[120px] h-8 overflow-visible ${className}`} aria-hidden="true">
      <motion.polyline fill="none" className="stroke-primary" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"
        points={pts.map(p => p.join(',')).join(' ')}
        initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.7, ease: EASE_OUT }} />
      <circle cx={last[0]} cy={last[1]} r={3} className="fill-primary" />
    </svg>
  );
};

// Small bars, e.g. minutes per week; the latest bar is the accent, earlier ones a tint
export const MiniBars: React.FC<{ values: number[] }> = ({ values }) => {
  const hi = Math.max(1, ...values);
  return (
    <div className="flex items-end gap-1 h-8" aria-hidden="true">
      {values.map((v, i) => (
        <motion.span key={i} className={`w-2 rounded-full origin-bottom ${i === values.length - 1 ? 'bg-primary' : 'bg-primary/30'}`}
          style={{ height: `${Math.max(8, (v / hi) * 100)}%` }}
          initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ duration: 0.45, ease: EASE_OUT, delay: i * 0.03 }} />
      ))}
    </div>
  );
};

// This week as a ring: planned days trained out of planned days, shown in the middle too.
// The streak only appears once it's worth celebrating (2+ days), so a quiet week never shows a big 0.
export const WeekRing: React.FC<{ trained: number; planned: number; minutes: number; streak: number }> = ({ trained, planned, minutes, streak }) => {
  const r = 42, c = 2 * Math.PI * r, part = planned ? Math.min(1, trained / planned) : 0;
  return (
    <div className="flex items-center gap-4">
      <div className="relative w-28 h-28 shrink-0">
        <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90" aria-hidden="true">
          <circle cx="50" cy="50" r={r} fill="none" strokeWidth="9" className="stroke-text/10" />
          <motion.circle cx="50" cy="50" r={r} fill="none" strokeWidth="9" strokeLinecap="round" className="stroke-primary"
            strokeDasharray={c} initial={{ strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - part) }}
            transition={{ duration: 0.9, ease: EASE_OUT, delay: 0.15 }} />
        </svg>
        <div className="absolute inset-0 grid place-items-center text-center">
          <div>
            <div className="font-mono tabular-nums text-[26px] font-bold leading-none"><CountUp value={trained} /><span className="text-[15px] text-text-muted">/{planned}</span></div>
            <div className="mt-1 text-[11.5px] font-medium text-text-muted">this week</div>
          </div>
        </div>
      </div>
      <div className="text-[13px] leading-snug">
        <p className="font-semibold"><span className="font-mono tabular-nums">{Math.round(minutes)}</span> min trained</p>
        <p className="text-text-muted">{streak >= 2 ? <><span className="font-mono tabular-nums text-text">{streak}</span> days in a row</> : planned - trained > 0 ? `${planned - trained} planned ${planned - trained === 1 ? 'day' : 'days'} to go` : 'Week done'}</p>
      </div>
    </div>
  );
};
