import React, { useEffect, useRef, useState } from 'react';
import type { PitchDataPoint } from '../../types';
import { resonancePos, ResonanceGoal } from '../../services/resonance';

// In samples of 50 ms. The dot shows the middle of two seconds, so a single vowel doesn't move it much
const WINDOW = 40;
const SPEAKING_WINDOW = 16;
const NOTICEABLE = 0.03; // smaller differences from your usual are within the measure's own wobble

// Darker ↔ brighter, live. Reads the sample ref every frame and moves the dot directly (no React render per frame).
// The goal end is emphasised; the hairline marks your usual resonance from recent sessions.
export const ResonanceMeter: React.FC<{
  dataRef: React.MutableRefObject<PitchDataPoint[]>;
  goal: ResonanceGoal;
  usual: number | null;
}> = ({ dataRef, goal, usual }) => {
  const dot = useRef<HTMLDivElement>(null);
  // In words too, a few times a second, so it reads from a step back and for screen readers
  const [word, setWord] = useState('Listening');

  useEffect(() => {
    let raf = 0;
    let lastWord = 0;
    const tick = () => {
      const recent = dataRef.current.slice(-WINDOW);
      const speaking = recent.slice(-SPEAKING_WINDOW).filter(p => p.pitch > 0).length >= 4;
      const readings = recent
        .map(p => p.resonance)
        .filter((r): r is number => !!r)
        .sort((a, b) => a - b);
      const el = dot.current;
      if (el) {
        if (speaking && readings.length >= 4) {
          const hz = readings[Math.floor(readings.length / 2)];
          el.style.left = `${resonancePos(hz) * 100}%`;
          el.style.opacity = '1';
          if (performance.now() - lastWord > 400) {
            lastWord = performance.now();
            const ratio = usual ? hz / usual : 1;
            setWord(
              !usual
                ? 'Measuring'
                : ratio > 1 + NOTICEABLE
                  ? 'Brighter than usual'
                  : ratio < 1 - NOTICEABLE
                    ? 'Darker than usual'
                    : 'About your usual',
            );
          }
        } else {
          el.style.opacity = '0.3'; // not speaking: stay where it was, faded
          if (performance.now() - lastWord > 400) {
            lastWord = performance.now();
            setWord('Listening');
          }
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [dataRef, usual]);

  const end = (side: ResonanceGoal, label: string) => (
    <span
      className={`text-[13px] shrink-0 ${goal === side ? 'text-text font-medium' : 'text-text-muted'}`}
    >
      {label}
    </span>
  );

  return (
    <div className="flex items-center gap-4">
      <span className="w-52 shrink-0 text-[14px]">
        <span className="font-semibold">Resonance</span>{' '}
        <span role="status" aria-live="polite" className="ml-1.5 text-text-muted">
          {word}
        </span>
      </span>
      {end('darker', 'Darker')}
      {/* Same thick rounded track as the sliders; the tick is your usual, the dot is now */}
      <div className="relative flex-1 h-6" aria-hidden="true">
        <div className="absolute inset-x-0 top-1/2 -mt-1 h-2 rounded-full bg-text/10" />
        {usual && (
          <div
            className="absolute top-0.5 bottom-0.5 w-[3px] -ml-px rounded-full bg-text/45"
            style={{ left: `${resonancePos(usual) * 100}%` }}
          />
        )}
        <div
          ref={dot}
          className="absolute top-1/2 -mt-2.5 -ml-2.5 w-5 h-5 rounded-full bg-primary ring-4 ring-primary/25 opacity-30 transition-[left,opacity] duration-150 ease-out"
          style={{ left: '50%' }}
        />
      </div>
      {end('brighter', 'Brighter')}
    </div>
  );
};
