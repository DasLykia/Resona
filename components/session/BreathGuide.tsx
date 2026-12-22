import React, { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import type { BreathPattern } from '../../types';
import { breathAt } from '../../services/breath';

const WORD = { in: 'Breathe in', hold: 'Hold', out: 'Breathe out' } as const;
const SHORT = { in: 'In', hold: 'Hold', out: 'Out' } as const;

// Replaces the pitch chart in breathing exercises: a circle that grows and shrinks at the pace to breathe
export const BreathGuide: React.FC<{ pattern: BreathPattern; paused: boolean }> = ({
  pattern,
  paused,
}) => {
  const circle = useRef<HTMLDivElement>(null);
  const seconds = useRef(0); // survives a pause, so the breath goes on where it stopped
  const still = useReducedMotion();
  const [now, setNow] = useState(() => breathAt(pattern, 0));

  useEffect(() => {
    if (paused) return;
    let raf = 0;
    let last = performance.now();
    const tick = (t: number) => {
      seconds.current += Math.max(0, t - last) / 1000;
      last = t;
      const m = breathAt(pattern, seconds.current);
      // The size changes every frame, so it goes straight to the element; React only hears about new numbers
      if (circle.current && !still) circle.current.style.transform = `scale(${0.5 + 0.5 * m.size})`;
      setNow(o => (o.phase === m.phase && o.left === m.left && o.breath === m.breath ? o : m));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [paused, pattern.in, pattern.hold, pattern.out, still]);

  return (
    // Short windows put the phases beside the circle, so it keeps the full height
    <div className="h-full min-h-0 flex flex-col items-center justify-center gap-5 [@media(max-height:720px)]:flex-row [@media(max-height:720px)]:gap-8">
      <div
        className={`relative flex-1 min-h-0 max-h-[640px] aspect-square [@media(max-height:720px)]:flex-none [@media(max-height:720px)]:h-full grid place-items-center transition-opacity duration-200 ${paused ? 'opacity-50' : ''}`}
      >
        <div className="absolute inset-0 rounded-full bg-text/[0.05]" />
        <div
          ref={circle}
          className="absolute inset-0 rounded-full bg-primary/25"
          style={{ transform: 'scale(0.5)' }}
        />
        <div className="relative text-center">
          <p className="text-[24px] 2xl:text-[40px] font-bold tracking-[-0.02em] leading-tight">
            {WORD[now.phase]}
          </p>
          <p className="mt-1 tabular-nums text-[34px] 2xl:text-[64px] font-bold leading-none text-primary">
            {now.left}
          </p>
        </div>
      </div>
      <div className="shrink-0 flex items-center gap-1.5 text-[13px] 2xl:text-[15px] tabular-nums">
        {(['in', 'hold', 'out'] as const)
          .filter(k => pattern[k] > 0)
          .map(k => (
            <span
              key={k}
              className={`px-3.5 py-1.5 rounded-full font-medium transition-colors duration-200 ${now.phase === k ? 'bg-primary/[0.14] text-primary' : 'bg-text/[0.05] text-text-muted'}`}
            >
              {SHORT[k]} {pattern[k]} s
            </span>
          ))}
        <span className="ml-2 text-text-muted">Breath {now.breath}</span>
      </div>
    </div>
  );
};
