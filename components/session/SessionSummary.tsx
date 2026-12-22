import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { PitchRange, TrainingSession } from '../../types';
import { computePitchStats, STRAIN_LABELS } from '../../services/pitchStats';
import { RangeBand } from './RangeBand';
import { Button } from '../Button';
import { RecordingPlayer } from '../RecordingPlayer';
import { CountUp } from '../Lively';
import { ExerciseResults } from './ExerciseResults';
import { exerciseResults } from '../../services/exerciseResults';
import { recordedSeconds } from '../../services/recordingTime';
import { melodyLabel, sessionMelody } from '../../services/melody';

const EASE_OUT = [0.23, 1, 0.32, 1] as const;

// "+4 Hz vs last time": the change since the session before
const Delta: React.FC<{ v: number; unit: string }> = ({ v, unit }) => (
  <>
    {v === 0 ? (
      'Same as'
    ) : (
      <span className="font-mono tabular-nums text-text">
        {v > 0 ? '+' : '−'}
        {Math.abs(v)} {unit}
      </span>
    )}{' '}
    {v === 0 ? 'last time' : 'vs last time'}
  </>
);

// Time in range as a ring that fills after the card appears
const SummaryRing: React.FC<{ pct: number }> = ({ pct }) => {
  const r = 22,
    c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 56 56" className="w-14 h-14 -rotate-90 shrink-0" aria-hidden="true">
      <circle cx="28" cy="28" r={r} fill="none" strokeWidth="6" className="stroke-text/10" />
      <motion.circle
        cx="28"
        cy="28"
        r={r}
        fill="none"
        strokeWidth="6"
        strokeLinecap="round"
        className="stroke-primary"
        strokeDasharray={c}
        initial={{ strokeDashoffset: c }}
        animate={{ strokeDashoffset: c * (1 - pct / 100) }}
        transition={{ duration: 0.9, ease: EASE_OUT, delay: 0.2 }}
      />
    </svg>
  );
};

interface SessionSummaryProps {
  session: TrainingSession;
  range: PitchRange;
  recording: Blob | null;
  xpGained: number;
  levelUpTo: number | null;
  onStrain: (strain: number) => void;
  onNote: (note: string) => void;
  onDone: () => void;
  badge?: string; // "New personal best" / "Best this week", when this session earned it
  previous?: { median: number | null; inRangePct: number }; // the session before, for "vs last time"
  onCompare?: () => void; // opens Then and now
}

export const SessionSummary: React.FC<SessionSummaryProps> = ({
  session,
  range,
  recording,
  xpGained,
  levelUpTo,
  onStrain,
  onNote,
  onDone,
  badge,
  previous,
  onCompare,
}) => {
  const stats = useMemo(() => computePitchStats(session.pitchData, range), [session, range]);
  const melody = useMemo(() => sessionMelody(session), [session.pitchData]);
  const perExercise = useMemo(
    () => exerciseResults(session, range).length > 1,
    [session.pitchData, range],
  );
  const samples = useMemo(
    () => (session.pitchData || []).map(p => p.pitch).filter(p => p > 0),
    [session],
  );
  const [strain, setStrain] = useState<number | null>(session.healthLog?.strain ?? null);
  const [savedPulse, setSavedPulse] = useState(0);
  const [note, setNote] = useState(session.notes ?? '');

  const pick = (s: number) => {
    setStrain(s);
    onStrain(s);
    setSavedPulse(p => p + 1);
  };

  const finish = () => {
    if (note !== (session.notes ?? '')) onNote(note);
    onDone();
  };

  return (
    <div className="h-full overflow-y-auto flex p-6 pt-12">
      <div
        className={`w-full max-w-[760px] ${perExercise ? 'xl:max-w-[1180px]' : ''} m-auto glass rounded-[32px] p-8`}
      >
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-[30px] font-bold tracking-[-0.03em] leading-tight">
            Session complete
          </h1>
          {badge && (
            <motion.span
              className="px-3 py-1 rounded-full bg-primary text-on-primary text-[12.5px] font-semibold"
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{
                opacity: 1,
                scale: 1,
                transition: { duration: 0.35, ease: EASE_OUT, delay: 0.9 },
              }}
            >
              {badge}
            </motion.span>
          )}
        </div>

        {/* With results per exercise, those sit beside everything else on wide windows */}
        <div
          className={
            perExercise ? 'grid xl:grid-cols-[minmax(0,1fr)_23rem] gap-x-8 gap-y-8 items-start' : ''
          }
        >
          <div className="min-w-0">
            {/* The numbers that matter, counting up, with time in range as a filling ring */}
            <div className="mt-6 grid grid-cols-2 gap-3">
              <div className="rounded-3xl bg-text/[0.05] p-4 flex items-center gap-4">
                <SummaryRing pct={stats.median === null ? 0 : stats.inRangePct} />
                <div>
                  <p className="text-[12.5px] font-semibold text-text-muted">In range</p>
                  <p className="font-mono tabular-nums text-[26px] font-bold leading-tight">
                    {stats.median === null ? (
                      '–'
                    ) : (
                      <>
                        <CountUp value={stats.inRangePct} />
                        <span className="text-[14px] font-medium text-text-muted">%</span>
                      </>
                    )}
                  </p>
                  {previous && previous.median !== null && stats.median !== null && (
                    <p className="text-[12px] text-text-muted">
                      <Delta v={stats.inRangePct - previous.inRangePct} unit="points" />
                    </p>
                  )}
                </div>
              </div>
              <div className="rounded-3xl bg-text/[0.05] p-4">
                <p className="text-[12.5px] font-semibold text-text-muted">Median</p>
                <p className="mt-1 font-mono tabular-nums text-[26px] font-bold leading-tight">
                  {stats.median === null ? (
                    '–'
                  ) : (
                    <>
                      <CountUp value={stats.median} />
                      <span className="text-[14px] font-medium text-text-muted"> Hz</span>
                    </>
                  )}
                </p>
                <p className="text-[12px] text-text-muted">
                  {previous?.median != null && stats.median !== null ? (
                    <Delta v={stats.median - previous.median} unit="Hz" />
                  ) : (
                    <>
                      Range {range.low}–{range.high} Hz
                    </>
                  )}
                </p>
              </div>
              <div className="rounded-3xl bg-text/[0.05] p-4">
                <p className="text-[12.5px] font-semibold text-text-muted">Time</p>
                <p className="mt-1 font-mono tabular-nums text-[26px] font-bold leading-tight">
                  {session.duration >= 60 && (
                    <>
                      <CountUp value={Math.floor(session.duration / 60)} />
                      <span className="text-[14px] font-medium text-text-muted"> min </span>
                    </>
                  )}
                  <CountUp value={session.duration % 60} />
                  <span className="text-[14px] font-medium text-text-muted"> s</span>
                </p>
              </div>
              <div className="rounded-3xl bg-text/[0.05] p-4">
                <p className="text-[12.5px] font-semibold text-text-muted">Speech melody</p>
                <p className="mt-1 text-[26px] font-bold tracking-[-0.02em] leading-tight">
                  {melody ? melodyLabel(melody.value) : '–'}
                </p>
                <p className="text-[12px] text-text-muted">
                  {!melody ? (
                    'Not enough speech'
                  ) : (
                    <>
                      <span className="tabular-nums">{melody.value}</span> semitones
                      {melody.mixed && ', all exercises'}
                    </>
                  )}
                </p>
              </div>
            </div>
            {stats.median === null && (
              <p className="mt-4 text-[14px] text-text-muted">
                Resona didn’t pick up any pitch this time. Check the microphone if that seems wrong.
              </p>
            )}

            {stats.median !== null && (
              <div className="mt-10">
                <RangeBand
                  range={range}
                  samples={samples}
                  height={56}
                  markers={[{ hz: stats.median, label: `${stats.median}`, current: true }]}
                />
              </div>
            )}

            {session.recordingId && recording && recording.size > 0 && (
              <div className="mt-8">
                <RecordingPlayer blob={recording} fallbackLength={recordedSeconds(session)} />
              </div>
            )}

            <section className="mt-8 rounded-3xl bg-text/[0.04] p-5">
              <div className="flex items-baseline justify-between">
                <h2 className="text-[16px] font-bold tracking-[-0.01em]">
                  How does your voice feel?
                </h2>
                <AnimatePresence mode="popLayout">
                  {savedPulse > 0 && (
                    <motion.span
                      key={savedPulse}
                      className="text-[12.5px] text-primary"
                      initial={{ opacity: 0, scale: 0.97 }}
                      animate={{
                        opacity: 1,
                        scale: [0.97, 1.03, 1],
                        transition: { duration: 0.24, ease: EASE_OUT },
                      }}
                      exit={{ opacity: 0, transition: { duration: 0.1 } }}
                    >
                      Saved
                    </motion.span>
                  )}
                </AnimatePresence>
              </div>
              <div
                role="radiogroup"
                aria-label="Voice strain"
                className="mt-3 grid grid-cols-5 gap-1.5"
              >
                {STRAIN_LABELS.map((label, i) => {
                  const value = i + 1,
                    active = strain === value;
                  return (
                    <button
                      key={label}
                      role="radio"
                      aria-checked={active}
                      onClick={() => pick(value)}
                      className={`h-11 rounded-full text-[13px] font-medium transition-[background-color,color,transform] duration-150 active:scale-[0.97] ${
                        active
                          ? value >= 4
                            ? 'bg-danger text-on-primary font-semibold'
                            : 'bg-primary text-on-primary font-semibold'
                          : 'bg-text/[0.07] text-text-muted hover:text-text hover:bg-text/[0.11]'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
              <AnimatePresence initial={false}>
                {strain !== null && strain >= 4 && (
                  <motion.p
                    key={strain}
                    className="mt-3 text-[13px] leading-relaxed text-text-muted max-w-[60ch] overflow-hidden"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{
                      opacity: 1,
                      height: 'auto',
                      transition: { duration: 0.22, ease: EASE_OUT },
                    }}
                    exit={{ opacity: 0, height: 0, transition: { duration: 0.18, ease: EASE_OUT } }}
                  >
                    {strain === 5
                      ? 'Stop training for today and let your voice rest. If pain or hoarseness lasts more than a few days, see a doctor or a voice therapist.'
                      : 'Give your voice a rest. If it still feels this way tomorrow, mark a rest day under Progress; it won’t break your streak.'}
                  </motion.p>
                )}
              </AnimatePresence>

              <label className="block mt-6">
                <span className="block text-[13px] text-text-muted mb-1.5">Note (optional)</span>
                <textarea
                  value={note}
                  onChange={e => setNote(e.target.value)}
                  onBlur={() => {
                    if (note !== (session.notes ?? '')) onNote(note);
                  }}
                  placeholder="Anything worth remembering about this session?"
                  className="w-full min-h-[5rem] resize-y field px-3 py-2 text-[13.5px] leading-relaxed outline-none transition-colors placeholder:text-text-muted"
                />
              </label>
            </section>
          </div>
          {perExercise && (
            <div className="xl:mt-6">
              <ExerciseResults session={session} range={range} />
            </div>
          )}
        </div>

        <div className="mt-8 flex items-center justify-between">
          <span className="text-[13px] text-text-muted">
            {xpGained > 0 && (
              <>
                +<span className="font-mono tabular-nums">{xpGained}</span> XP
              </>
            )}
            {levelUpTo && (
              <>
                {' '}
                · <span className="text-primary">Level {levelUpTo} reached</span>
              </>
            )}
          </span>
          <span className="flex gap-2">
            {onCompare && (
              <Button
                variant="secondary"
                size="lg"
                onClick={() => {
                  finish();
                  onCompare();
                }}
              >
                Hear it against your first
              </Button>
            )}
            <Button size="lg" onClick={finish}>
              Done
            </Button>
          </span>
        </div>
      </div>
    </div>
  );
};
