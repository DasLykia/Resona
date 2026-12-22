import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { PitchDataPoint, PitchRange, Routine } from '../../types';
import { Button } from '../Button';
import { LivePitch } from './LivePitch';
import { RangeEditor } from './RangeEditor';
import { BrightnessMeter } from './BrightnessMeter';
import { BreathGuide } from './BreathGuide';
import { breathPattern } from '../../services/breath';
import { ExerciseBadge, exerciseColor, guessKind } from '../Badges';
import { resonanceGoal } from '../../services/resonance';
import {
  IconChevronLeft,
  IconChevronRight,
  IconNext,
  IconPause,
  IconPlay,
  IconPrev,
} from '../icons';

const EASE_OUT = [0.23, 1, 0.32, 1] as const;
const OPEN_BLOCK_WEIGHT = 120; // open-ended blocks count as 2 min in the progress hairline

const Clock: React.FC<{ seconds: number }> = ({ seconds }) => (
  <>
    {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}
  </>
);

interface FocusSessionProps {
  kind: 'routine' | 'free';
  routine: Routine;
  beepVolume: number;
  dataRef: React.MutableRefObject<PitchDataPoint[]>;
  range: PitchRange;
  onRangeChange: (r: PitchRange) => void;
  onPauseChange: (paused: boolean) => void;
  onExercise: (index: number) => void; // the exercise on screen changed
  recordingOn: boolean;
  onEnd: () => void;
  focus: string;
  onFocusChange: (text: string) => void;
  usualBrightness: number | null; // median of recent sessions, for the meter's reference line
}

// The user's standing reminder, a chip under the exercise; click to edit it in place
const FocusNote: React.FC<{ text: string; onChange: (t: string) => void }> = ({
  text,
  onChange,
}) => {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(text);
  if (editing) {
    const save = () => {
      onChange(draft.trim());
      setEditing(false);
    };
    return (
      <div className="flex items-start gap-2 max-w-[80ch]">
        <textarea
          autoFocus
          value={draft}
          onChange={e => setDraft(e.target.value)}
          aria-label="Your focus for sessions"
          onKeyDown={e => {
            if (e.key === 'Escape') setEditing(false);
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) save();
          }}
          className="flex-1 resize-none [field-sizing:content] min-h-[2.5rem] field px-3.5 py-2 text-[13.5px] leading-relaxed outline-none transition-colors"
        />
        <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>
          Cancel
        </Button>
        <Button size="sm" onClick={save}>
          Save
        </Button>
      </div>
    );
  }
  return (
    <button
      onClick={() => {
        setDraft(text);
        setEditing(true);
      }}
      title="Edit your focus"
      className="inline-flex items-baseline gap-2 max-w-[80ch] 2xl:max-w-[150ch] text-left text-[13px] rounded-2xl px-3.5 py-2 bg-text/[0.06] hover:bg-text/[0.09] transition-colors"
    >
      <span className="shrink-0 font-semibold text-primary">Focus</span>
      <span className="text-text-muted line-clamp-1">
        {text || 'Add something to keep in mind while you train'}
      </span>
    </button>
  );
};

export const FocusSession: React.FC<FocusSessionProps> = ({
  kind,
  routine,
  beepVolume,
  dataRef,
  range,
  onRangeChange,
  onPauseChange,
  onExercise,
  recordingOn,
  onEnd,
  focus,
  onFocusChange,
  usualBrightness,
}) => {
  const blocks = routine.blocks;
  const isRoutine = kind === 'routine' && blocks.length > 0;
  const [index, setIndex] = useState(0);
  const [timeLeft, setTimeLeft] = useState(blocks[0]?.duration ?? 0);
  const [elapsed, setElapsed] = useState(0); // open blocks and free sessions count up
  const [paused, setPaused] = useState(false);
  const [promptIndex, setPromptIndex] = useState(0);
  const beepCtx = useRef<AudioContext | null>(null);

  const block = isRoutine ? blocks[index] : null;
  const isOpen = !isRoutine || block!.duration === 0;
  const breathing = !!block && (block.icon ?? guessKind(block.title)) === 'breath';
  const prompts = (block?.prompts || []).filter(p => p.trim());

  useEffect(() => {
    onPauseChange(paused);
  }, [paused]);
  useEffect(() => {
    if (isRoutine) onExercise(index);
  }, [index]);
  // Closed a moment after the session ends, so the final chime can ring out
  useEffect(
    () => () => {
      const c = beepCtx.current;
      if (c) window.setTimeout(() => c.close(), 2000);
    },
    [],
  );

  // A soft two-note chime when an exercise ends; a rising three-note one when the routine is done.
  // Sine tones with a quick fade-in and a long fade-out (no clicks), a touch of the octave for warmth, low-passed.
  const beep = (finished = false) => {
    if (beepVolume <= 0) return;
    const ctx = beepCtx.current ?? (beepCtx.current = new AudioContext());
    const out = ctx.createBiquadFilter();
    out.type = 'lowpass';
    out.frequency.value = 2600;
    out.connect(ctx.destination);
    const notes = finished ? [523.25, 659.25, 783.99] : [659.25, 987.77]; // C5 E5 G5, or E5 B5
    notes.forEach((hz, i) => {
      const t = ctx.currentTime + 0.02 + i * 0.13;
      const env = ctx.createGain();
      env.gain.setValueAtTime(0, t);
      env.gain.linearRampToValueAtTime(0.22 * beepVolume, t + 0.015);
      env.gain.exponentialRampToValueAtTime(
        0.0001,
        t + (finished && i === notes.length - 1 ? 1.4 : 0.9),
      );
      env.connect(out);
      [
        [1, 1],
        [2, 0.12],
      ].forEach(([mult, level]) => {
        const osc = ctx.createOscillator(),
          g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = hz * mult;
        g.gain.value = level;
        osc.connect(g).connect(env);
        osc.start(t);
        osc.stop(t + 1.5);
      });
    });
  };

  const goTo = (i: number) => {
    setIndex(i);
    setTimeLeft(blocks[i].duration);
    setElapsed(0);
    setPromptIndex(0);
  };

  const next = () => {
    if (!isRoutine) return;
    if (index < blocks.length - 1) {
      beep();
      goTo(index + 1);
    } else {
      beep(true);
      onEnd();
    }
  };
  const prev = () => {
    if (isRoutine && index > 0) goTo(index - 1);
  };

  // Keys, so a trainee standing back from the screen doesn't need the mouse: Space pauses, arrows move between exercises.
  // Skipped while typing; Space on a focused button is left to that button.
  const keys = useRef({ next, prev });
  keys.current = { next, prev };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || e.repeat) return;
      if (e.key === ' ' && el.tagName !== 'BUTTON') {
        e.preventDefault();
        setPaused(p => !p);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        keys.current.next();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        keys.current.prev();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // One-second clock
  useEffect(() => {
    if (paused) return;
    const id = window.setInterval(() => {
      if (isOpen) setElapsed(e => e + 1);
      else setTimeLeft(t => Math.max(0, t - 1));
    }, 1000);
    return () => clearInterval(id);
  }, [paused, isOpen, index]);

  // A timed block that reaches zero moves on
  useEffect(() => {
    if (isRoutine && !isOpen && timeLeft === 0) next();
  }, [timeLeft]);

  const weights = blocks.map(b => b.duration || OPEN_BLOCK_WEIGHT);
  const blockDone = (i: number) =>
    i < index
      ? 1
      : i > index
        ? 0
        : isOpen
          ? Math.min(1, elapsed / OPEN_BLOCK_WEIGHT)
          : 1 - timeLeft / (blocks[i].duration || 1);

  return (
    <div className="h-full flex flex-col">
      {isRoutine && (
        <div className="flex gap-1.5 px-8 pt-11" aria-hidden="true">
          {blocks.map((b, i) => (
            <div
              key={b.id}
              className="h-1.5 rounded-full bg-text/10 overflow-hidden"
              style={{ flexGrow: weights[i], flexBasis: 0 }}
            >
              <div
                className="h-full rounded-full transition-[width] duration-1000 ease-linear"
                style={{ width: `${blockDone(i) * 100}%`, background: exerciseColor(b) }}
              />
            </div>
          ))}
        </div>
      )}

      <div
        className={`flex-1 min-h-0 flex flex-col px-8 pb-4 gap-4 ${isRoutine ? 'pt-5' : 'pt-12'}`}
      >
        {/* The exercise and its timer: one hero card, the timer inside a ring that fills as the exercise runs */}
        <header className="glass hero-tint rounded-3xl p-6 flex items-center justify-between gap-10 shrink-0">
          <div className="min-w-0 relative">
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.div
                key={block?.id ?? 'free'}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0, transition: { duration: 0.24, ease: EASE_OUT } }}
                exit={{ opacity: 0, y: -10, transition: { duration: 0.19, ease: EASE_OUT } }}
              >
                <h1 className="flex items-center gap-3 text-[34px] 2xl:text-[44px] font-bold tracking-[-0.03em] leading-[1.1]">
                  {isRoutine && block && <ExerciseBadge title={block.title} icon={block.icon} />}
                  {block?.title ?? 'Free session'}
                </h1>
                <p className="mt-2.5 text-[17px] 2xl:text-[21px] leading-relaxed text-text/80 max-w-[70ch]">
                  {block?.description ||
                    (isRoutine
                      ? ''
                      : 'Train however you like. Pitch and recording run until you end the session.')}
                </p>
              </motion.div>
            </AnimatePresence>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              {recordingOn && block?.noRecording && (
                <span className="rounded-2xl px-3.5 py-2 bg-text/[0.06] text-[13px] font-medium text-text-muted">
                  Not recorded
                </span>
              )}
              <FocusNote text={focus} onChange={onFocusChange} />
            </div>
          </div>
          <div
            className={`relative shrink-0 w-40 h-40 2xl:w-52 2xl:h-52 grid place-items-center transition-opacity duration-200 ${paused ? 'opacity-50' : ''}`}
          >
            <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90" aria-hidden="true">
              <circle
                cx="50"
                cy="50"
                r="45"
                fill="none"
                strokeWidth="6"
                className="stroke-text/10"
              />
              {isRoutine && !isOpen && (
                <circle
                  cx="50"
                  cy="50"
                  r="45"
                  fill="none"
                  strokeWidth="6"
                  strokeLinecap="round"
                  className="stroke-primary transition-[stroke-dashoffset] duration-1000 ease-linear"
                  strokeDasharray={2 * Math.PI * 45}
                  strokeDashoffset={2 * Math.PI * 45 * (1 - blockDone(index))}
                />
              )}
            </svg>
            <div className="relative text-center">
              <div className="font-mono tabular-nums text-[40px] 2xl:text-[52px] font-bold leading-none tracking-[-0.03em]">
                <Clock seconds={isOpen ? elapsed : timeLeft} />
              </div>
              <div className="mt-1.5 text-[13px] font-medium text-text-muted h-4">
                {paused
                  ? 'Paused'
                  : isRoutine && isOpen
                    ? 'Open-ended'
                    : isRoutine
                      ? 'left'
                      : 'elapsed'}
              </div>
            </div>
          </div>
        </header>

        {prompts.length > 0 && (
          <div className="glass rounded-full self-start pl-2 pr-5 py-1.5 flex items-center gap-2 shrink-0">
            <button
              aria-label="Previous phrase"
              onClick={() => setPromptIndex(i => (i - 1 + prompts.length) % prompts.length)}
              className="w-9 h-9 grid place-items-center rounded-full text-text-muted hover:text-text hover:bg-text/[0.07] active:scale-[0.97] transition"
            >
              <IconChevronLeft />
            </button>
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.p
                key={promptIndex}
                className="text-[24px] 2xl:text-[30px] font-semibold text-text"
                initial={{ opacity: 0, filter: 'blur(4px)' }}
                animate={{ opacity: 1, filter: 'blur(0px)', transition: { duration: 0.2 } }}
                exit={{ opacity: 0, filter: 'blur(4px)', transition: { duration: 0.16 } }}
              >
                “{prompts[promptIndex]}”
              </motion.p>
            </AnimatePresence>
            <button
              aria-label="Next phrase"
              onClick={() => setPromptIndex(i => (i + 1) % prompts.length)}
              className="w-9 h-9 grid place-items-center rounded-full text-text-muted hover:text-text hover:bg-text/[0.07] active:scale-[0.97] transition"
            >
              <IconChevronRight />
            </button>
            <span className="ml-1 font-mono tabular-nums text-[12px] text-text-muted">
              {promptIndex + 1}/{prompts.length}
            </span>
          </div>
        )}

        {/* Breathing gets a guide to breathe along with. Otherwise live feedback: resonance meter and pitch graph share one card */}
        <section
          className={`glass rounded-3xl p-5 flex-1 flex flex-col gap-4 ${breathing ? 'min-h-0' : 'min-h-[280px]'}`}
        >
          {breathing ? (
            <BreathGuide key={block.id} pattern={breathPattern(block)} paused={paused} />
          ) : (
            <>
              <div className="shrink-0">
                <BrightnessMeter
                  dataRef={dataRef}
                  goal={resonanceGoal(range)}
                  usual={usualBrightness}
                />
              </div>
              <div className="flex-1 min-h-[200px]">
                <LivePitch
                  dataRef={dataRef}
                  range={range}
                  aside={<RangeEditor range={range} onChange={onRangeChange} />}
                />
              </div>
            </>
          )}
        </section>
      </div>

      {/* Controls float in a glass bar, like a media player on One UI */}
      <footer className="shrink-0 mx-8 mb-5 h-[72px] px-3 glass rounded-full grid grid-cols-[1fr_auto_1fr] items-center">
        <div>
          <Button variant="danger" onClick={onEnd}>
            End session
          </Button>
        </div>

        <div className="flex items-center gap-2">
          {isRoutine && (
            <Button
              variant="ghost"
              size="icon"
              aria-label="Previous exercise"
              aria-keyshortcuts="ArrowLeft"
              title="Previous exercise (←)"
              onClick={prev}
              disabled={index === 0}
            >
              <IconPrev />
            </Button>
          )}
          <Button
            size="lg"
            aria-label={paused ? 'Resume' : 'Pause'}
            aria-keyshortcuts="Space"
            title={paused ? 'Resume (Space)' : 'Pause (Space)'}
            onClick={() => setPaused(p => !p)}
            className="w-14 h-14 px-0"
          >
            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={paused ? 'play' : 'pause'}
                initial={{ opacity: 0, scale: 0.6, filter: 'blur(3px)' }}
                animate={{
                  opacity: 1,
                  scale: 1,
                  filter: 'blur(0px)',
                  transition: { duration: 0.18, ease: EASE_OUT },
                }}
                exit={{
                  opacity: 0,
                  scale: 0.6,
                  filter: 'blur(3px)',
                  transition: { duration: 0.14, ease: EASE_OUT },
                }}
                className="grid place-items-center"
              >
                {paused ? <IconPlay size={18} /> : <IconPause size={18} />}
              </motion.span>
            </AnimatePresence>
          </Button>
          {isRoutine && (
            <Button
              variant={isOpen ? 'secondary' : 'ghost'}
              size={isOpen ? 'md' : 'icon'}
              aria-label="Next exercise"
              aria-keyshortcuts="ArrowRight"
              title="Next exercise (→)"
              onClick={next}
            >
              {isOpen ? index === blocks.length - 1 ? 'Finish' : 'Next' : <IconNext />}
            </Button>
          )}
        </div>

        <div className="pr-4 text-right text-[13px] text-text-muted truncate">
          {isRoutine && (
            <>
              <span className="font-mono tabular-nums">
                {index + 1}/{blocks.length}
              </span>
              {blocks[index + 1] && (
                <>
                  {' '}
                  · Next: <span className="text-text">{blocks[index + 1].title}</span>
                </>
              )}
            </>
          )}
          <span className="block text-[11.5px]">
            Space pause{isRoutine && ' · ← → exercises'}
            {!breathing && ' · hold R for the tone'}
          </span>
        </div>
      </footer>
    </div>
  );
};
