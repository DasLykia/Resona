import React, { useMemo } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { AppData } from '../../hooks/useAppData';
import type { TrainingSessionControls } from '../../hooks/useTrainingSession';
import { AppState } from '../../types';
import { audioService } from '../../services/audio';
import { pitchLastTime, summaryBadge } from '../../services/sessions';
import { withTargetRange } from '../../services/settings';
import { checksOf, checkTextOf } from '../../services/voiceCheck';
import { Button } from '../Button';
import { EASE_OUT } from '../motion';
import { FocusSession } from './FocusSession';
import { MicCheck } from './MicCheck';
import { SessionSummary } from './SessionSummary';
import { VoiceCheck, VoiceCheckResult } from './VoiceCheck';

interface SessionLayerProps {
  session: TrainingSessionControls;
  data: AppData;
  usualBrightness: number | null;
  onCompare: (id: string, earlierId: string) => void; // opens Then and now with these two
}

// A session fills the whole window: microphone check, then training, then the summary
export const SessionLayer: React.FC<SessionLayerProps> = props => {
  const { session } = props;
  // Rated once per session. The summary keeps showing it while the strain and the note change.
  const { lastSession } = session;
  const { training, settings } = props.data;
  const comparison = useMemo(
    () =>
      lastSession && {
        badge: summaryBadge(lastSession, training, settings.targetRange),
        previous: pitchLastTime(lastSession, training, settings.targetRange),
      },
    [lastSession?.id],
  );

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={session.state}
        className="absolute inset-0"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1, transition: { duration: 0.2, ease: EASE_OUT } }}
        exit={{ opacity: 0, transition: { duration: 0.16, ease: EASE_OUT } }}
      >
        {session.state === AppState.POST_SESSION ? (
          <AfterSession {...props} {...comparison} />
        ) : session.kind === 'check' ? (
          <VoiceCheckScreen {...props} />
        ) : (
          <TrainingScreen {...props} />
        )}
      </motion.div>
    </AnimatePresence>
  );
};

const VoiceCheckScreen: React.FC<SessionLayerProps> = ({ session, data }) => {
  const { settings, sessions, updateSettings } = data;
  const text = checkTextOf(settings);
  return (
    <VoiceCheck
      reading={session.state === AppState.TRAINING}
      text={text}
      onTextChange={voiceCheckText => updateSettings({ voiceCheckText })}
      hasEarlier={checksOf(sessions, text).length > 0}
      recordingOn={settings.enableRecording}
      dataRef={session.pitchData}
      onStart={session.begin}
      onDone={session.finish}
      onRestart={() => session.discard(AppState.PRE_FLIGHT)}
      onCancel={session.cancel}
    />
  );
};

const TrainingScreen: React.FC<SessionLayerProps> = ({ session, data, usualBrightness }) => {
  const { settings, setSettings, updateSettings } = data;
  if (session.state === AppState.PRE_FLIGHT) {
    return (
      <MicCheck
        deviceId={settings.inputDeviceId}
        gain={settings.micGain}
        setGain={micGain => updateSettings({ micGain })}
        skipNextTime={settings.skipPreflight}
        setSkipNextTime={skipPreflight => updateSettings({ skipPreflight })}
        onReady={session.begin}
        onCancel={() => {
          audioService.close();
          session.cancel();
        }}
      />
    );
  }
  if (session.state !== AppState.TRAINING || session.kind === 'check') return null;
  return (
    <FocusSession
      kind={session.kind}
      routine={session.routine}
      beepVolume={settings.beepVolume}
      dataRef={session.pitchData}
      range={settings.targetRange}
      onRangeChange={range => setSettings(s => withTargetRange(s, range))}
      onPauseChange={session.setPaused}
      onExercise={session.markExercise}
      recordingOn={settings.enableRecording}
      onEnd={session.finish}
      focus={settings.sessionFocus}
      onFocusChange={sessionFocus => updateSettings({ sessionFocus })}
      usualBrightness={usualBrightness}
    />
  );
};

type AfterSessionProps = SessionLayerProps & {
  badge?: string;
  previous?: ReturnType<typeof pitchLastTime>;
};

const AfterSession: React.FC<AfterSessionProps> = ({
  session,
  data,
  badge,
  previous,
  onCompare,
}) => {
  const { lastSession, result } = session;
  if (!result) return <NotSaved session={session} />;
  if (!lastSession) return null;

  const { id, recordingId } = lastSession;
  const range = lastSession.targetRange ?? data.settings.targetRange;
  const compareWith = (earlier: { id: string; recordingId?: string } | undefined) =>
    earlier?.recordingId && recordingId ? () => onCompare(id, earlier.id) : undefined;

  if (lastSession.mode === 'check') {
    const first = checksOf(data.sessions, lastSession.checkText).find(s => s.id !== id);
    return (
      <VoiceCheckResult
        session={lastSession}
        range={range}
        recording={session.recording}
        first={first}
        onDone={session.close}
        onCompare={compareWith(first)}
      />
    );
  }

  const firstRecorded = data.training.filter(s => s.recordingId && s.id !== id).at(-1);
  return (
    <SessionSummary
      session={lastSession}
      range={range}
      recording={session.recording}
      xpGained={result.xpGained}
      levelUpTo={result.levelUpTo}
      onStrain={session.rateStrain}
      onNote={note => data.updateSession(id, { notes: note.trim() || undefined })}
      onDone={session.close}
      badge={badge}
      previous={previous}
      onCompare={compareWith(firstRecorded)}
    />
  );
};

// Too short, or saving failed
const NotSaved: React.FC<{ session: TrainingSessionControls }> = ({ session }) => {
  const { saveError, kind } = session;
  return (
    <div className="h-full flex p-6">
      <div className="glass rounded-[32px] p-8 w-full max-w-[560px] m-auto">
        <h1 className="text-[30px] font-bold tracking-[-0.03em] leading-tight">
          {kind === 'check' ? 'Voice check' : 'Session'} not saved
        </h1>
        <p
          className={`mt-2 text-[14px] leading-relaxed max-w-[52ch] ${saveError ? 'text-danger' : 'text-text-muted'}`}
        >
          {saveError ?? (
            <>
              It lasted{' '}
              <span className="font-mono tabular-nums text-text">{session.activeSeconds()}</span> s,
              under {session.minSeconds} seconds, so{' '}
              {kind === 'check'
                ? 'there’s little to compare. Save it anyway, or discard it and read the text again.'
                : 'Resona treated it as an accidental start. It doesn’t count toward your streak or XP.'}
            </>
          )}
        </p>
        <div className="mt-8 flex gap-2">
          <Button variant="ghost" onClick={session.close}>
            Discard
          </Button>
          <Button onClick={session.retrySave}>{saveError ? 'Try again' : 'Save anyway'}</Button>
        </div>
      </div>
    </div>
  );
};
