import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { PitchRange, TrainingSession } from '../../types';
import { computePitchStats } from '../../services/pitchStats';
import { getAudioBlob } from '../../services/storage';
import { Button } from '../Button';
import { Segmented } from '../Segmented';
import { PlayPauseIcon, SeekBar } from '../RecordingPlayer';
import { PitchTrace } from './PitchTrace';
import { ExportButton } from '../ExportButton';
import { exportName } from '../../services/wav';
import { audioToSession, recordedSeconds } from '../../services/recordingTime';
import { melodyLabel, sessionMelody } from '../../services/melody';
import { useWindowHeight } from '../../hooks/useWindowHeight';
import { checksOf, isCheck } from '../../services/voiceCheck';
import { formatClock } from '../../services/dates';
import { RecordingPicker } from './RecordingPicker';

type Side = 'then' | 'now';

const useBlobUrl = (id?: string) => {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!id) return;
    let alive = true;
    let made: string | null = null;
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
  const recorded = useMemo(
    () => sessions.filter(s => s.recordingId).sort((a, b) => a.startTime - b.startTime),
    [sessions],
  );
  const [firstPick, lastPick] = useMemo(() => {
    const latest = recorded.filter(isCheck).at(-1);
    const checks = latest ? checksOf(recorded, latest.checkText) : [];
    const training = recorded.filter(s => s.mode !== 'check');
    const from = checks.length > 1 ? checks : training.length > 1 ? training : recorded;
    return [from[0]?.id, from.at(-1)?.id];
  }, [recorded]);
  const [thenId, setThenId] = useState<string | undefined>(initial?.[0] ?? firstPick);
  const [nowId, setNowId] = useState<string | undefined>(initial?.[1] ?? lastPick);
  const [side, setSide] = useState<Side>('now');
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const audio = { then: useRef<HTMLAudioElement>(null), now: useRef<HTMLAudioElement>(null) };
  // The chart takes the window's spare height below the page header, at least 320px
  const chartHeight = Math.round(Math.max(320, useWindowHeight() - 178));

  // Keep picks valid when sessions are added or deleted
  useEffect(() => {
    if (!recorded.some(s => s.id === thenId)) setThenId(firstPick);
    if (!recorded.some(s => s.id === nowId)) setNowId(lastPick);
  }, [recorded]);

  const thenSession = recorded.find(s => s.id === thenId);
  const nowSession = recorded.find(s => s.id === nowId);
  const urls = {
    then: useBlobUrl(thenSession?.recordingId),
    now: useBlobUrl(nowSession?.recordingId),
  };

  if (recorded.length < 2) {
    return (
      <div className="min-h-[320px] grid place-content-center text-center">
        <p className="text-[18px] font-bold tracking-[-0.01em]">Hear how your voice changed</p>
        <p className="mt-1 text-[14px] text-text-muted max-w-[46ch]">
          With two recorded sessions, you can play an early one against a recent one here. You have{' '}
          <span className="tabular-nums text-text">{recorded.length}</span> so far.
        </p>
        <div className="mt-6 max-w-[46ch] text-left">{voiceCheck}</div>
      </div>
    );
  }

  const current = side === 'then' ? thenSession : nowSession;
  const length = current ? recordedSeconds(current) : 0;

  // Switching sides continues at the same moment in the other recording
  const switchTo = (next: Side) => {
    if (next === side) return;
    const from = audio[side].current;
    const to = audio[next].current;
    from?.pause();
    if (to) {
      const other = next === 'then' ? thenSession : nowSession;
      to.currentTime = other ? Math.min(position, recordedSeconds(other)) : position;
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

  const thenMelody = thenSession && sessionMelody(thenSession);
  const nowMelody = nowSession && sessionMelody(nowSession);
  const thenPitch = computePitchStats(thenSession?.pitchData, range);
  const nowPitch = computePitchStats(nowSession?.pitchData, range);

  const pick = (set: (id: string) => void) => (id: string) => {
    set(id);
    audio.then.current?.pause();
    audio.now.current?.pause();
    setPlaying(false);
    setPosition(0);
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
          sessions={recorded}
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
          {sideRow('then', thenSession, setThenId)}
          {sideRow('now', nowSession, setNowId)}
        </div>

        {(['then', 'now'] as Side[]).map(k => (
          <audio
            key={k}
            ref={audio[k]}
            src={urls[k] ?? undefined}
            preload="metadata"
            onTimeUpdate={e => {
              if (k === side) setPosition(e.currentTarget.currentTime);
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
            {formatClock(position)} / {formatClock(length)}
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
            value={position}
            max={length}
            label="Seek the playing recording"
            onSeek={v => {
              const el = audio[side].current;
              if (el) {
                el.currentTime = v;
                setPosition(v);
              }
            }}
          />
        </div>
        <p className="mt-2 text-[12.5px] text-text-muted">
          Switching between Then and Now keeps your place, so you hear the same moment in both.
        </p>

        <div className="mt-6 grid grid-cols-2 gap-1.5">
          <Change label="Median pitch" from={thenPitch.median} to={nowPitch.median} unit=" Hz" />
          <Change
            label="Time in range"
            from={thenPitch.median === null ? null : thenPitch.inRangePct}
            to={nowPitch.median === null ? null : nowPitch.inRangePct}
            unit="%"
          />
          {thenMelody && nowMelody && (
            <div className="col-span-2 rounded-2xl bg-text/[0.04] px-4 py-3">
              <p className="text-[13px] font-semibold text-text-muted">Speech melody</p>
              <p className="mt-1 text-[28px] font-bold tracking-[-0.03em] leading-tight">
                {melodyLabel(thenMelody.value) === melodyLabel(nowMelody.value)
                  ? melodyLabel(nowMelody.value)
                  : `${melodyLabel(thenMelody.value)} → ${melodyLabel(nowMelody.value)}`}
              </p>
              <p className="text-[13px] tabular-nums text-text-muted">
                {thenMelody.value} → {nowMelody.value} semitones
                {(thenMelody.mixed || nowMelody.mixed) &&
                  '. Includes scales and slides, not only talking'}
              </p>
            </div>
          )}
        </div>
        <div className="mt-1.5">{voiceCheck}</div>
      </div>

      <PitchTrace
        range={range}
        height={chartHeight}
        durationMs={Math.max(thenSession?.duration ?? 0, nowSession?.duration ?? 0) * 1000}
        playheadMs={
          current && (playing || position > 0) ? audioToSession(current, position * 1000) : null
        }
        traces={[
          { data: thenSession?.pitchData ?? [], tone: 'ink', label: 'Then' },
          { data: nowSession?.pitchData ?? [], tone: 'accent', label: 'Now' },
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
