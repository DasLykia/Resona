import React, { useEffect, useState } from 'react';
import type { PitchDataPoint, PitchRange, TrainingSession } from '../../types';
import { computePitchStats } from '../../services/pitchStats';
import { melodyLabel, sessionMelody } from '../../services/melody';
import { VOICE_CHECK_TEXT } from '../../services/voiceCheck';
import { Button } from '../Button';
import { RecordingPlayer, fmtClock } from '../RecordingPlayer';

const Page: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="h-full overflow-y-auto flex p-6 pt-12">
    <div className="w-full max-w-[900px] m-auto glass rounded-[32px] p-8">{children}</div>
  </div>
);
const TITLE = 'text-[30px] font-bold tracking-[-0.03em] leading-tight';

// Read once in silence (ready), then aloud (reading). No live pitch here: watching it changes how people read.
export const VoiceCheck: React.FC<{
  reading: boolean;
  text: string;
  onTextChange: (t: string | undefined) => void; // undefined = the standard text
  hasEarlier: boolean; // checks of this text exist
  recordingOn: boolean;
  dataRef: React.MutableRefObject<PitchDataPoint[]>;
  onStart: () => void;
  onDone: () => void;
  onRestart: () => void;
  onCancel: () => void;
}> = ({
  reading,
  text,
  onTextChange,
  hasEarlier,
  recordingOn,
  dataRef,
  onStart,
  onDone,
  onRestart,
  onCancel,
}) => {
  const [draft, setDraft] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [now, setNow] = useState({ seconds: 0, heard: false });
  useEffect(() => {
    if (!reading) return;
    const id = window.setInterval(() => {
      const d = dataRef.current;
      setNow({
        seconds: Math.floor((d[d.length - 1]?.time ?? 0) / 1000),
        heard: d.slice(-30).some(p => p.pitch > 0),
      });
    }, 250);
    return () => clearInterval(id);
  }, [reading]);

  return (
    <Page>
      <div className="flex items-start justify-between gap-6">
        <div>
          <h1 className={TITLE}>{reading ? 'Read this aloud' : 'Weekly voice check'}</h1>
          <p className="mt-1.5 text-[14px] leading-relaxed text-text-muted max-w-[60ch]">
            {reading ? (
              'Speak the way you’d like to sound, at a relaxed pace.'
            ) : (
              <>
                Read the same text once a week, and you can hear how your voice changes. Go through
                it once in silence, then start.
                {!recordingOn && ' Recording is off in Settings, so only the numbers are saved.'}
              </>
            )}
          </p>
        </div>
        {reading && (
          <div className="shrink-0 text-right">
            <p className="text-[30px] font-bold tabular-nums tracking-[-0.03em] leading-tight">
              {fmtClock(now.seconds)}
            </p>
            <p
              className={`text-[13px] font-medium ${now.heard ? 'text-primary' : 'text-text-muted'}`}
            >
              {now.heard ? 'Hearing you' : 'Listening'}
            </p>
          </div>
        )}
      </div>

      {draft === null ? (
        <p className="mt-6 rounded-3xl bg-text/[0.04] p-6 text-[22px] 2xl:text-[26px] leading-[1.6] font-medium whitespace-pre-line">
          {text}
        </p>
      ) : (
        <div className="mt-6">
          <textarea
            autoFocus
            value={draft}
            onChange={e => setDraft(e.target.value)}
            maxLength={1500}
            aria-label="Text to read"
            className="w-full min-h-[14rem] resize-y field px-5 py-4 text-[18px] leading-relaxed outline-none transition-colors"
          />
          <p className="mt-2 text-[13px] text-text-muted">
            Any language works. About 75 words take 30 seconds.
            {hasEarlier &&
              ' A new text starts a new comparison; your earlier checks stay in Sessions.'}
          </p>
        </div>
      )}

      <div className="mt-6 flex flex-wrap items-center justify-between gap-2">
        {reading ? (
          <>
            <Button variant="ghost" size="lg" onClick={onRestart}>
              Start again
            </Button>
            <Button size="lg" autoFocus onClick={onDone}>
              Done reading
            </Button>
          </>
        ) : draft === null ? (
          <>
            <Button variant="ghost" size="lg" onClick={() => setDraft(text)}>
              Use your own text
            </Button>
            <span className="flex gap-2">
              <Button variant="ghost" size="lg" onClick={onCancel}>
                Cancel
              </Button>
              <Button
                size="lg"
                autoFocus
                isLoading={starting}
                onClick={() => {
                  setStarting(true);
                  onStart();
                }}
              >
                Start reading
              </Button>
            </span>
          </>
        ) : (
          <>
            <Button
              variant="ghost"
              size="lg"
              onClick={() => setDraft(VOICE_CHECK_TEXT)}
              disabled={draft === VOICE_CHECK_TEXT}
            >
              Standard text
            </Button>
            <span className="flex gap-2">
              <Button variant="ghost" size="lg" onClick={() => setDraft(null)}>
                Cancel
              </Button>
              <Button
                size="lg"
                disabled={!draft.trim()}
                onClick={() => {
                  const t = draft.trim();
                  onTextChange(t === VOICE_CHECK_TEXT ? undefined : t);
                  setDraft(null);
                }}
              >
                Use this text
              </Button>
            </span>
          </>
        )}
      </div>
    </Page>
  );
};

const signed = (d: number, digits = 0) =>
  `${d > 0 ? '+' : d < 0 ? '−' : '±'}${Math.abs(d).toFixed(digits)}`;

// After a check: this reading against the first one of the same text
export const VoiceCheckResult: React.FC<{
  session: TrainingSession;
  range: PitchRange;
  recording: Blob | null;
  first?: TrainingSession; // the first check of this text, when it isn't this one
  onDone: () => void;
  onCompare?: () => void;
}> = ({ session, range, recording, first, onDone, onCompare }) => {
  const now = computePitchStats(session.pitchData, range),
    then = first && computePitchStats(first.pitchData, range);
  const melody = sessionMelody(session),
    firstMelody = first && sessionMelody(first);
  const tile = (label: string, value: React.ReactNode, note: React.ReactNode) => (
    <div className="rounded-3xl bg-text/[0.05] p-5">
      <p className="text-[13px] font-semibold text-text-muted">{label}</p>
      <p className="mt-1 text-[30px] font-bold tabular-nums tracking-[-0.03em] leading-tight">
        {value}
      </p>
      <p className="text-[13px] tabular-nums text-text-muted">{note}</p>
    </div>
  );
  const since = (d: string) => (
    <>
      <span className="font-medium text-text">{d}</span> since your first
    </>
  );
  return (
    <Page>
      <h1 className={TITLE}>
        {now.median === null ? 'Resona didn’t hear you' : 'Voice check saved'}
      </h1>
      <p className="mt-1.5 text-[14px] leading-relaxed text-text-muted max-w-[60ch]">
        {now.median === null ? (
          'No voice was picked up, so this doesn’t count as your weekly check. Look at the microphone in Settings, then try again.'
        ) : first ? (
          <>
            Compared with your first check on{' '}
            {new Date(first.startTime).toLocaleDateString('en-US', {
              month: 'long',
              day: 'numeric',
              year: 'numeric',
            })}
            . Voices vary from day to day, so look at the direction over several weeks.
          </>
        ) : (
          'This is your starting point. Read the same text again in a week, and you can hear the difference.'
        )}
      </p>
      {now.median !== null && (
        <div className="mt-6 grid grid-cols-3 gap-3">
          {tile(
            'Median pitch',
            `${now.median} Hz`,
            then?.median != null
              ? since(`${signed(now.median - then.median)} Hz`)
              : `Range ${range.low}–${range.high} Hz`,
          )}
          {tile(
            'Time in range',
            `${now.inRangePct}%`,
            then?.median != null
              ? since(`${signed(now.inRangePct - then.inRangePct)} points`)
              : 'While you were speaking',
          )}
          {tile(
            'Speech melody',
            melody ? melodyLabel(melody.value) : '–',
            !melody
              ? 'Too short to measure'
              : firstMelody
                ? since(`${signed(melody.value - firstMelody.value, 1)} semitones`)
                : `${melody.value} semitones`,
          )}
        </div>
      )}
      {recording && recording.size > 0 && (
        <div className="mt-6">
          <RecordingPlayer blob={recording} fallbackLength={session.duration} />
        </div>
      )}
      <div className="mt-8 flex justify-end gap-2">
        {onCompare && (
          <Button
            variant="secondary"
            size="lg"
            onClick={() => {
              onDone();
              onCompare();
            }}
          >
            Hear it against your first
          </Button>
        )}
        <Button size="lg" autoFocus onClick={onDone}>
          Done
        </Button>
      </div>
    </Page>
  );
};
