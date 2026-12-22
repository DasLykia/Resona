import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { PitchRange, TrainingSession } from '../../types';
import { computePitchStats } from '../../services/pitchStats';
import { getAudioBlob } from '../../services/storage';
import { Button } from '../Button';
import { Segmented } from '../Segmented';
import { Popover } from '../Popover';
import { PlayPauseIcon, SeekBar, fmtClock } from '../RecordingPlayer';
import { PitchTrace } from './PitchTrace';
import { ExportButton } from '../ExportButton';
import { exportName } from '../../services/wav';
import { audioToSession, recordedSeconds } from '../../services/recordingTime';
import { melodyLabel, sessionMelody } from '../../services/melody';
import { checksOf, isCheck } from '../../services/voiceCheck';

type Side = 'then' | 'now';

const label = (s: TrainingSession, title: (s: TrainingSession) => string) =>
  `${new Date(s.startTime).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })} · ${title(s)} · ${Math.round(s.duration / 60)} min`;

const useBlobUrl = (id?: string) => {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!id) return;
    let alive = true,
      made: string | null = null;
    getAudioBlob(id)
      .then(b => {
        if (alive && b) {
          made = URL.createObjectURL(b);
          setUrl(made);
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
      if (made) URL.revokeObjectURL(made);
      setUrl(null);
    };
  }, [id]);
  return url;
};

// Two sessions with recordings: A/B playback at the same position, both traces over the band.
// Starts on `initial` (ids), else the first and latest voice check of the same text, else the first and latest session
export const CompareRecordings: React.FC<{
  sessions: TrainingSession[];
  range: PitchRange;
  title: (s: TrainingSession) => string;
  initial?: [string, string] | null;
  voiceCheck: React.ReactNode;
}> = ({ sessions, range, title, initial, voiceCheck }) => {
  const withRec = useMemo(
    () => sessions.filter(s => s.recordingId).sort((a, b) => a.startTime - b.startTime),
    [sessions],
  );
  const [firstPick, lastPick] = useMemo(() => {
    const latest = withRec.filter(isCheck).at(-1);
    const checks = latest ? checksOf(withRec, latest.checkText) : [];
    const training = withRec.filter(s => s.mode !== 'check');
    const from = checks.length > 1 ? checks : training.length > 1 ? training : withRec;
    return [from[0]?.id, from.at(-1)?.id];
  }, [withRec]);
  const [thenId, setThenId] = useState<string | undefined>(initial?.[0] ?? firstPick);
  const [nowId, setNowId] = useState<string | undefined>(initial?.[1] ?? lastPick);
  const [side, setSide] = useState<Side>('now');
  const [playing, setPlaying] = useState(false);
  const [t, setT] = useState(0);
  const audio = { then: useRef<HTMLAudioElement>(null), now: useRef<HTMLAudioElement>(null) };
  // The chart takes the window's spare height below the page header, at least 320px
  const [winH, setWinH] = useState(window.innerHeight);
  useEffect(() => {
    const on = () => setWinH(window.innerHeight);
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  const chartH = Math.round(Math.max(320, winH - 178));

  // Keep picks valid when sessions are added or deleted
  useEffect(() => {
    if (!withRec.some(s => s.id === thenId)) setThenId(firstPick);
    if (!withRec.some(s => s.id === nowId)) setNowId(lastPick);
  }, [withRec]);

  const a = withRec.find(s => s.id === thenId),
    b = withRec.find(s => s.id === nowId);
  const urls = { then: useBlobUrl(a?.recordingId), now: useBlobUrl(b?.recordingId) };

  if (withRec.length < 2) {
    return (
      <div className="min-h-[320px] grid place-content-center text-center">
        <p className="text-[18px] font-bold tracking-[-0.01em]">Hear how your voice changed</p>
        <p className="mt-1 text-[14px] text-text-muted max-w-[46ch]">
          With two recorded sessions, you can play an early one against a recent one here. You have{' '}
          <span className="tabular-nums text-text">{withRec.length}</span> so far.
        </p>
        <div className="mt-6 max-w-[46ch] text-left">{voiceCheck}</div>
      </div>
    );
  }

  const current = side === 'then' ? a : b;
  const len = current ? recordedSeconds(current) : 0;

  // Switching sides continues at the same moment in the other recording
  const switchTo = (next: Side) => {
    if (next === side) return;
    const from = audio[side].current,
      to = audio[next].current;
    from?.pause();
    if (to) {
      const other = next === 'then' ? a : b;
      to.currentTime = other ? Math.min(t, recordedSeconds(other)) : t;
      if (playing) to.play().catch(() => setPlaying(false));
    }
    setSide(next);
  };
  const toggle = () => {
    const el = audio[side].current;
    if (!el) return;
    if (el.paused)
      el.play()
        .then(() => setPlaying(true))
        .catch(() => setPlaying(false));
    else {
      el.pause();
      setPlaying(false);
    }
  };

  const ma = a && sessionMelody(a),
    mb = b && sessionMelody(b);
  const sa = computePitchStats(a?.pitchData, range),
    sb = computePitchStats(b?.pitchData, range);

  const pick = (set: (id: string) => void) => (id: string) => {
    set(id);
    audio.then.current?.pause();
    audio.now.current?.pause();
    setPlaying(false);
    setT(0);
  };

  const sideRow = (which: Side, s: TrainingSession | undefined, set: (id: string) => void) => (
    <div className="px-4 py-3 rounded-2xl bg-text/[0.04]">
      <div className="flex items-center justify-between gap-3">
        <span
          className={`text-[14px] font-semibold ${which === 'now' ? 'text-primary' : 'text-text-muted'}`}
        >
          {which === 'then' ? 'Then' : 'Now'}
        </span>
        <RecordingPicker
          sessions={withRec}
          value={s?.id}
          onPick={pick(set)}
          title={title}
          range={range}
          label={which === 'then' ? 'Earlier session' : 'Recent session'}
        />
      </div>
    </div>
  );

  return (
    <div className="grid grid-cols-1 2xl:grid-cols-[24rem_minmax(0,1fr)] gap-x-8 gap-y-6 items-start">
      <div>
        <div className="space-y-1.5">
          {sideRow('then', a, setThenId)}
          {sideRow('now', b, setNowId)}
        </div>

        {(['then', 'now'] as Side[]).map(k => (
          <audio
            key={k}
            ref={audio[k]}
            src={urls[k] ?? undefined}
            preload="metadata"
            onTimeUpdate={e => {
              if (k === side) setT(e.currentTarget.currentTime);
            }}
            onEnded={() => {
              if (k === side) setPlaying(false);
            }}
          />
        ))}

        <div className="mt-5 flex items-center gap-3">
          <Button
            variant="secondary"
            size="icon"
            aria-label={playing ? 'Pause' : 'Play'}
            onClick={toggle}
            disabled={!urls[side]}
          >
            <PlayPauseIcon playing={playing} />
          </Button>
          <Segmented
            label="Which recording plays"
            value={side}
            onChange={switchTo}
            options={[
              { value: 'then', label: 'Then' },
              { value: 'now', label: 'Now' },
            ]}
          />
          <span className="ml-auto font-mono tabular-nums text-[12.5px] text-text-muted">
            {fmtClock(t)} / {fmtClock(len)}
          </span>
          {current?.recordingId && (
            <ExportButton
              recordingId={current.recordingId}
              name={exportName(current.startTime, title(current))}
            />
          )}
        </div>
        <div className="mt-3 flex">
          <SeekBar
            value={t}
            max={len}
            label="Seek the playing recording"
            onSeek={v => {
              const el = audio[side].current;
              if (el) {
                el.currentTime = v;
                setT(v);
              }
            }}
          />
        </div>
        <p className="mt-2 text-[12.5px] text-text-muted">
          Switching between Then and Now keeps your place, so you hear the same moment in both.
        </p>

        <div className="mt-6 grid grid-cols-2 gap-1.5">
          <Change label="Median pitch" from={sa.median} to={sb.median} unit=" Hz" />
          <Change
            label="Time in range"
            from={sa.median === null ? null : sa.inRangePct}
            to={sb.median === null ? null : sb.inRangePct}
            unit="%"
          />
          {ma && mb && (
            <div className="col-span-2 rounded-2xl bg-text/[0.04] px-4 py-3">
              <p className="text-[13px] font-semibold text-text-muted">Speech melody</p>
              <p className="mt-1 text-[28px] font-bold tracking-[-0.03em] leading-tight">
                {melodyLabel(ma.value) === melodyLabel(mb.value)
                  ? melodyLabel(mb.value)
                  : `${melodyLabel(ma.value)} → ${melodyLabel(mb.value)}`}
              </p>
              <p className="text-[13px] tabular-nums text-text-muted">
                {ma.value} → {mb.value} semitones
                {(ma.mixed || mb.mixed) && '. Includes scales and slides, not only talking'}
              </p>
            </div>
          )}
        </div>
        <div className="mt-1.5">{voiceCheck}</div>
      </div>

      <PitchTrace
        range={range}
        height={chartH}
        durationMs={Math.max(a?.duration ?? 0, b?.duration ?? 0) * 1000}
        playheadMs={current && (playing || t > 0) ? audioToSession(current, t * 1000) : null}
        traces={[
          { data: a?.pitchData ?? [], tone: 'ink', label: 'Then' },
          { data: b?.pitchData ?? [], tone: 'accent', label: 'Now' },
        ]}
      />
    </div>
  );
};

// What changed between the two: the difference first, both values under it
const Change: React.FC<{ label: string; from: number | null; to: number | null; unit: string }> = ({
  label,
  from,
  to,
  unit,
}) => (
  <div className="rounded-2xl bg-text/[0.04] px-4 py-3">
    <p className="text-[13px] font-semibold text-text-muted">{label}</p>
    <p className="mt-1 text-[28px] font-bold tabular-nums tracking-[-0.03em] leading-tight">
      {from === null || to === null
        ? '–'
        : `${to > from ? '+' : to < from ? '−' : ''}${Math.abs(to - from)}${unit}`}
    </p>
    <p className="text-[13px] tabular-nums text-text-muted">
      {from ?? '–'} → {to ?? '–'}
      {unit}
    </p>
  </div>
);

const DAY = 86400000;
const QUICK: { label: string; ago: number | 'first' | 'latest' }[] = [
  { label: 'First', ago: 'first' },
  { label: '3 months ago', ago: 91 },
  { label: '1 month ago', ago: 30 },
  { label: 'Last week', ago: 7 },
  { label: 'Latest', ago: 'latest' },
];

// Session chooser that stays usable with hundreds of recordings: quick picks, search, months as groups
const RecordingPicker: React.FC<{
  sessions: TrainingSession[];
  value?: string;
  onPick: (id: string) => void;
  title: (s: TrainingSession) => string;
  range: PitchRange;
  label: string;
}> = ({ sessions, value, onPick, title, range, label }) => {
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const current = sessions.find(s => s.id === value);

  // Closest session to a point in time (sessions are oldest first)
  const nearest = (ago: number | 'first' | 'latest') => {
    if (ago === 'first') return sessions[0];
    if (ago === 'latest') return sessions[sessions.length - 1];
    const target = Date.now() - ago * DAY;
    return sessions.reduce(
      (best, s) => (Math.abs(s.startTime - target) < Math.abs(best.startTime - target) ? s : best),
      sessions[0],
    );
  };
  const choose = (s?: TrainingSession) => {
    if (s) {
      onPick(s.id);
      setOpen(false);
      setQ('');
    }
  };

  const query = q.trim().toLowerCase();
  const rows = [...sessions]
    .reverse()
    .filter(
      s =>
        !query ||
        `${new Date(s.startTime).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })} ${title(s)}`
          .toLowerCase()
          .includes(query),
    );
  let month = '';

  return (
    <>
      <button
        ref={trigger}
        onClick={() => setOpen(o => !o)}
        aria-expanded={open}
        aria-label={`${label}: ${current ? new Date(current.startTime).toDateString() : 'none'}`}
        className="inline-flex items-center gap-2 max-w-[17rem] h-9 px-3.5 rounded-full bg-text/[0.06] text-[13.5px] font-medium hover:bg-text/[0.1] transition-colors"
      >
        <span className="truncate">
          {current
            ? new Date(current.startTime).toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
                year: 'numeric',
              })
            : 'Choose'}
          {current && <span className="text-text-muted"> · {title(current)}</span>}
        </span>
        <svg
          width="10"
          height="10"
          viewBox="0 0 10 10"
          aria-hidden="true"
          className="shrink-0 text-text-muted"
        >
          <path
            d="M2 3.5l3 3 3-3"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
      <Popover
        open={open}
        onClose={() => setOpen(false)}
        anchor={trigger}
        align="end"
        label={label}
      >
        <div className="w-80 -m-2">
          <div className="flex flex-wrap gap-1.5 px-1 pb-2">
            {QUICK.map(p => (
              <button
                key={p.label}
                onClick={() => choose(nearest(p.ago))}
                className="h-8 px-3 rounded-full text-[12.5px] font-medium text-text-muted bg-text/[0.06] hover:text-text hover:bg-text/[0.1] transition-colors"
              >
                {p.label}
              </button>
            ))}
          </div>
          <input
            autoFocus
            value={q}
            onChange={e => setQ(e.target.value)}
            placeholder="Search by date or routine"
            aria-label="Search recordings"
            className="mt-2 mx-1 w-[calc(100%-0.5rem)] h-8 field px-2.5 text-[13px] outline-none focus:border-primary transition-colors placeholder:text-text-muted"
          />
          <div className="mt-1 max-h-72 overflow-y-auto">
            {rows.length === 0 && (
              <p className="px-3 py-4 text-[13px] text-text-muted">No recording matches “{q}”.</p>
            )}
            {rows.map(s => {
              const d = new Date(s.startTime);
              const m = d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
              const header = m !== month ? (month = m) : null;
              const median = computePitchStats(s.pitchData, s.targetRange ?? range).median;
              return (
                <React.Fragment key={s.id}>
                  {header && (
                    <div className="px-3 pt-2.5 pb-1 text-[12px] text-text-muted">{header}</div>
                  )}
                  <button
                    onClick={() => choose(s)}
                    aria-pressed={s.id === value}
                    className={`w-full flex items-baseline gap-3 px-3 py-1.5 rounded-lg text-left text-[13px] hover:bg-text/[0.06] transition-colors ${s.id === value ? 'text-primary' : ''}`}
                  >
                    <span className="font-mono tabular-nums text-[12.5px] w-12 shrink-0">
                      {d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                    </span>
                    <span className="flex-1 truncate">{title(s)}</span>
                    <span className="font-mono tabular-nums text-[12.5px] text-text-muted whitespace-nowrap">
                      {median ? `${median} Hz` : '–'}
                    </span>
                  </button>
                </React.Fragment>
              );
            })}
          </div>
        </div>
      </Popover>
    </>
  );
};
