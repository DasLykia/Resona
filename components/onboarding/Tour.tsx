import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import logo from '../../assets/logo.png';
import { Button } from '../Button';
import type { Route } from '../shell/Sidebar';
import { placeCard, type Box } from '../../services/tourPlacement';

export interface TourStep {
  go: Route;
  target?: string;
  title: string;
  text: React.ReactNode;
} // target = a data-tour value; none = centred

interface TourProps {
  steps: TourStep[];
  onGo: (r: Route) => void;
  onEnd: (completed: boolean) => void;
}

const EASE_OUT = [0.23, 1, 0.32, 1] as const;
const PAD = 6;
const GLIDE = 'transition-[left,top,width,height] duration-300 ease-out';

// A walk through the real pages: each step opens a page, highlights one thing and says what it is for
export const Tour: React.FC<TourProps> = ({ steps, onGo, onEnd }) => {
  const [i, setI] = useState(0);
  const [box, setBox] = useState<(Box & { radius: number }) | null>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const card = useRef<HTMLDivElement>(null);
  const nextButton = useRef<HTMLButtonElement>(null);
  const step = steps[i],
    last = i === steps.length - 1;
  const next = () => (last ? onEnd(true) : setI(i + 1));
  const back = () => setI(Math.max(0, i - 1));

  useEffect(() => {
    onGo(step.go);
    // Follow the target every frame: pages slide in, and windows get resized
    let raf = 0,
      scrolled = false;
    const since = performance.now();
    const tick = () => {
      const el = step.target
        ? document.querySelector<HTMLElement>(`[data-tour="${step.target}"]`)
        : null;
      if (el) {
        let r = el.getBoundingClientRect();
        // Scroll it to the top unless it and the card below it already fit
        if (
          !scrolled &&
          (r.top < 48 || r.bottom + (card.current?.offsetHeight ?? 0) + 48 > window.innerHeight)
        ) {
          el.scrollIntoView({ block: 'start' });
          r = el.getBoundingClientRect();
        }
        scrolled = true;
        const b = {
          left: r.left - PAD,
          top: r.top - PAD,
          width: r.width + 2 * PAD,
          height: r.height + 2 * PAD,
          radius:
            Math.min(r.height / 2, parseFloat(getComputedStyle(el).borderTopLeftRadius) || 16) +
            PAD,
        };
        setBox(o =>
          o && (Object.keys(b) as (keyof typeof b)[]).every(k => Math.abs(o[k] - b[k]) < 0.5)
            ? o
            : b,
        );
      } else if (!step.target || performance.now() - since > 800) setBox(null); // not on this page: say it in the middle
      const c = card.current;
      if (c) {
        const p = placeCard(
          el || step.target ? lastBox.current : null,
          { width: c.offsetWidth, height: c.offsetHeight },
          { width: window.innerWidth, height: window.innerHeight },
        );
        setPos(o =>
          o && Math.abs(o.left - p.left) < 0.5 && Math.abs(o.top - p.top) < 0.5 ? o : p,
        );
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [i]);
  const lastBox = useRef(box);
  useLayoutEffect(() => {
    lastBox.current = box;
  }, [box]);
  const placed = !!pos; // the card can't take focus before it has a place
  useEffect(() => {
    if (placed) nextButton.current?.focus({ preventScroll: true });
  }, [i, placed]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onEnd(false);
      else if (e.key === 'ArrowRight' && !last) next();
      else if (e.key === 'ArrowLeft') back();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <motion.div
      className="absolute inset-0 z-40 overflow-hidden no-drag"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, transition: { duration: 0.22, ease: EASE_OUT } }}
      exit={{ opacity: 0, transition: { duration: 0.16, ease: EASE_OUT } }}
    >
      {/* The dimming is the highlight's own shadow, so the hole and the shade can't drift apart */}
      {box ? (
        <div
          className={`absolute ring-2 ring-primary shadow-[0_0_0_9999px_rgb(0_0_0/0.6)] ${GLIDE}`}
          style={{
            left: box.left,
            top: box.top,
            width: box.width,
            height: box.height,
            borderRadius: box.radius,
          }}
        />
      ) : (
        <div className="absolute inset-0 bg-black/60" />
      )}
      <div
        ref={card}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-title"
        aria-describedby="tour-text"
        className={`absolute w-[380px] max-w-[calc(100vw-32px)] rounded-[28px] bg-solid border border-[var(--glass-edge)] shadow-pop p-6 ${pos ? GLIDE : 'invisible'}`}
        style={pos ?? undefined}
      >
        {!step.target && (
          <img
            src={logo}
            alt=""
            width={52}
            height={52}
            className="mb-4 w-[52px] h-[52px] rounded-[14px]"
            draggable={false}
          />
        )}
        <h2 id="tour-title" className="text-[20px] font-bold tracking-[-0.02em] leading-tight">
          {step.title}
        </h2>
        <div
          id="tour-text"
          className="mt-2 text-[14px] leading-relaxed text-text-muted space-y-2 [&_b]:font-semibold [&_b]:text-text"
        >
          {step.text}
        </div>
        <div className="mt-6 flex items-center justify-between gap-3">
          {last ? (
            <span />
          ) : (
            <Button variant="ghost" size="sm" className="-ml-3.5" onClick={() => onEnd(false)}>
              Skip tour
            </Button>
          )}
          <div className="flex items-center gap-2">
            <span className="mr-1 text-[12.5px] text-text-muted tabular-nums">
              {i + 1} of {steps.length}
            </span>
            {i > 0 && (
              <Button variant="ghost" size="sm" onClick={back}>
                Back
              </Button>
            )}
            {/* Keyed by step: focus lands on a new button each time, so screen readers read the new text */}
            <Button
              key={i}
              ref={nextButton}
              size="sm"
              aria-describedby="tour-title tour-text"
              onClick={next}
            >
              {i === 0 ? 'Show me around' : last ? 'Done' : 'Next'}
            </Button>
          </div>
        </div>
      </div>
    </motion.div>
  );
};
