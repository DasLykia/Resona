import React, { useMemo, useState } from 'react';
import type { PitchRange, TrainingSession } from '../../types';
import { Button } from '../Button';
import { ConfirmButton } from '../ConfirmButton';
import { StoredRecording } from '../RecordingPlayer';
import { ExportButton } from '../ExportButton';
import { exportName } from '../../services/wav';
import { PitchTrace } from './PitchTrace';
import { useWide } from '../../hooks/useWide';
import { ExerciseResults } from '../session/ExerciseResults';
import { audioToSession, recordedSeconds } from '../../services/recordingTime';
import { melodyLabel, sessionMelody } from '../../services/melody';

// One session: pitch, recording, results per exercise and the note
export const SessionDetail: React.FC<{
  session: TrainingSession;
  range: PitchRange;
  syncDelete: boolean;
  title: string;
  onUpdateNote: (id: string, note: string) => void;
  onDelete: (id: string) => void;
  onRemoveRecording: (recordingId: string) => void;
  onSetMilestone: (id: string, title: string | undefined) => void;
}> = ({
  session,
  range,
  syncDelete,
  title,
  onUpdateNote,
  onSetMilestone,
  onDelete,
  onRemoveRecording,
}) => {
  const [note, setNote] = useState(session.notes ?? '');
  const [playhead, setPlayhead] = useState<number | null>(null);
  const dirty = note !== (session.notes ?? '');
  const wide = useWide();
  const melody = useMemo(() => sessionMelody(session), [session.pitchData]);

  return (
    <div className="space-y-5">
      <MilestoneRow value={session.milestone} onSave={t => onSetMilestone(session.id, t)} />
      <PitchTrace
        traces={[{ data: session.pitchData ?? [], tone: 'accent' }]}
        range={range}
        durationMs={session.duration * 1000}
        playheadMs={playhead}
        height={wide ? 240 : 150}
      />
      {session.recordingId && (
        <StoredRecording
          id={session.recordingId}
          fallbackLength={recordedSeconds(session)}
          onTime={t => setPlayhead(audioToSession(session, t * 1000))}
        />
      )}
      {melody && (
        <p className="flex flex-wrap items-baseline justify-between gap-x-4 px-4 py-3 rounded-2xl bg-text/[0.04] text-[13.5px]">
          <span className="font-medium">Speech melody</span>
          <span>
            <span className="font-semibold">{melodyLabel(melody.value)}</span>{' '}
            <span className="tabular-nums text-text-muted">
              {melody.value} semitones{melody.mixed && ', all exercises'}
            </span>
          </span>
        </p>
      )}
      <ExerciseResults session={session} range={range} />
      <div>
        <label htmlFor={`note-${session.id}`} className="block text-[13px] text-text-muted mb-1.5">
          Note
        </label>
        <textarea
          id={`note-${session.id}`}
          value={note}
          onChange={e => setNote(e.target.value)}
          placeholder="Anything worth remembering about this session?"
          className="w-full min-h-[4rem] resize-y field px-3 py-2 text-[13.5px] leading-relaxed outline-none transition-colors placeholder:text-text-muted"
        />
        <div className="flex items-center justify-between mt-2">
          <div className="flex gap-1">
            <ConfirmButton
              align="start"
              confirmLabel="Delete session"
              message={
                <>
                  Delete this session?
                  {syncDelete && session.recordingId ? ' Its recording is deleted too.' : ''}
                </>
              }
              onConfirm={() => onDelete(session.id)}
            >
              Delete session
            </ConfirmButton>
            {session.recordingId && !syncDelete && (
              <ConfirmButton
                align="start"
                confirmLabel="Remove recording"
                message="Remove the audio but keep this session’s log and pitch data?"
                onConfirm={() => onRemoveRecording(session.recordingId!)}
              >
                Remove recording
              </ConfirmButton>
            )}
            {session.recordingId && (
              <ExportButton
                recordingId={session.recordingId}
                name={exportName(session.startTime, title)}
              />
            )}
          </div>
          {dirty && (
            <div className="flex gap-2">
              <Button variant="ghost" size="sm" onClick={() => setNote(session.notes ?? '')}>
                Cancel
              </Button>
              <Button size="sm" onClick={() => onUpdateNote(session.id, note)}>
                Save note
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// A session worth remembering ("First time over 200 Hz"); shows on the Journey tab
const MilestoneRow: React.FC<{ value?: string; onSave: (title: string | undefined) => void }> = ({
  value,
  onSave,
}) => {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value ?? '');
  const link =
    "relative before:absolute before:-inset-1.5 before:content-[''] text-[12.5px] text-text-muted hover:text-text transition-colors";
  if (editing) {
    const save = () => {
      onSave(draft.trim() || undefined);
      setEditing(false);
    };
    return (
      <div className="flex items-center gap-2">
        <input
          autoFocus
          value={draft}
          onChange={e => setDraft(e.target.value)}
          maxLength={80}
          placeholder="e.g. First time over 200 Hz"
          aria-label="Milestone title"
          onKeyDown={e => {
            if (e.key === 'Enter') save();
            if (e.key === 'Escape') setEditing(false);
          }}
          className="flex-1 min-w-0 h-9 rounded-full border border-border focus:border-primary bg-surface px-2.5 text-[13.5px] outline-none transition-colors placeholder:text-text-muted"
        />
        <Button variant="ghost" size="sm" onClick={() => setEditing(false)}>
          Cancel
        </Button>
        <Button size="sm" onClick={save}>
          Save
        </Button>
      </div>
    );
  }
  return value ? (
    <div className="flex items-baseline gap-4">
      <p className="text-[13.5px]">
        <span className="text-text-muted">Milestone</span>{' '}
        <span className="text-primary font-medium">{value}</span>
      </p>
      <button
        onClick={() => {
          setDraft(value);
          setEditing(true);
        }}
        className={link}
      >
        Rename
      </button>
      <button onClick={() => onSave(undefined)} className={link}>
        Remove
      </button>
    </div>
  ) : (
    <Button
      variant="secondary"
      size="sm"
      onClick={() => {
        setDraft('');
        setEditing(true);
      }}
    >
      Mark as milestone
    </Button>
  );
};
