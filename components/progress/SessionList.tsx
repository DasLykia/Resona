import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { PitchRange, TrainingSession } from '../../types';
import { computePitchStats, STRAIN_LABELS, strainFromEffort } from '../../services/pitchStats';
import { Button } from '../Button';
import { ConfirmButton } from '../ConfirmButton';
import { StoredRecording } from '../RecordingPlayer';
import { ExportButton } from '../ExportButton';
import { exportName } from '../../services/wav';
import { IconChevronRight } from '../icons';
import { PitchTrace } from './PitchTrace';
import { MiniTrace } from './MiniTrace';
import { useWide } from '../useWide';
import { ExerciseResults } from '../session/ExerciseResults';
import { audioToSession, recordedSeconds } from '../../services/recordingTime';
import { melodyLabel, sessionMelody } from '../../services/melody';

const PAGE = 25;
const EASE_OUT = [0.23, 1, 0.32, 1] as const;
// Fits the 880px minimum window; time of day only shows on wide windows
// The pitch line shows where the list has room: below 1536px (no detail pane) and again from 1800px
const COLS =
  'grid grid-cols-[8.25rem_minmax(6rem,1fr)_3.5rem_4.5rem_4rem_5.75rem_1rem] xl:max-2xl:grid-cols-[8.25rem_minmax(8rem,1fr)_minmax(7rem,1fr)_3.5rem_4.5rem_4rem_5.75rem_1rem] min-[1800px]:grid-cols-[8.25rem_minmax(8rem,1fr)_minmax(7rem,1.4fr)_3.5rem_4.5rem_4rem_5.75rem_1rem] gap-3 xl:gap-4 items-center';
const TRACE = 'hidden xl:max-2xl:block min-[1800px]:block';

export const sessionStrain = (s: TrainingSession) =>
  s.healthLog ? (s.healthLog.strain ?? strainFromEffort(s.healthLog.effort)) : null;

interface SessionListProps {
  sessions: TrainingSession[]; // newest first
  range: PitchRange;
  title: (s: TrainingSession) => string;
  highlight: { id: string; at: number } | null;
  syncDelete: boolean;
  onUpdateNote: (id: string, note: string) => void;
  onSetMilestone: (id: string, title: string | undefined) => void;
  onDelete: (id: string) => void;
  onBulkDelete: (ids: string[]) => void;
  onRemoveRecording: (recordingId: string) => void;
}

export const SessionList: React.FC<SessionListProps> = ({
  sessions,
  range,
  title,
  highlight,
  syncDelete,
  onUpdateNote,
  onSetMilestone,
  onDelete,
  onBulkDelete,
  onRemoveRecording,
}) => {
  const [query, setQuery] = useState('');
  const [flashId, setFlashId] = useState<string | null>(null); // brief tint on the row you jumped to
  const wide = useWide();
  // Wide: the newest session is open from the first frame, so the card doesn't grow once the detail appears
  const [openId, setOpenId] = useState<string | null>(() =>
    wide ? (sessions[0]?.id ?? null) : null,
  );
  // A detail pane is never empty when there's something to show: start on the newest session
  useEffect(() => {
    if (wide && !openId && sessions[0]) setOpenId(sessions[0].id);
  }, [wide, openId, sessions]);
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [limit, setLimit] = useState(PAGE);

  const rows = useMemo(
    () =>
      sessions.map(s => ({
        s,
        date: new Date(s.startTime),
        stats: computePitchStats(s.pitchData, s.targetRange ?? range),
        strain: sessionStrain(s),
      })),
    [sessions, range],
  );

  const q = query.trim().toLowerCase();
  const filtered = q
    ? rows.filter(
        r =>
          r.date
            .toLocaleDateString('en-US', {
              weekday: 'long',
              month: 'long',
              day: 'numeric',
              year: 'numeric',
            })
            .toLowerCase()
            .includes(q) ||
          title(r.s).toLowerCase().includes(q) ||
          (r.s.notes || '').toLowerCase().includes(q),
      )
    : rows;

  // Arriving from the trend chart or calendar: open that session and bring it into view
  useEffect(() => {
    if (!highlight) return;
    const idx = sessions.findIndex(s => s.id === highlight.id);
    if (idx < 0) return;
    setQuery('');
    setLimit(l => Math.max(l, idx + 1));
    setOpenId(highlight.id);
    setFlashId(highlight.id);
    const scroll = window.setTimeout(
      () =>
        document
          .getElementById(`session-${highlight.id}`)
          ?.scrollIntoView({ behavior: 'smooth', block: 'center' }),
      60,
    );
    const fade = window.setTimeout(() => setFlashId(null), 1600);
    return () => {
      clearTimeout(scroll);
      clearTimeout(fade);
    };
  }, [highlight?.at]);

  const toggleSel = (id: string) =>
    setSelected(prev => {
      const n = new Set(prev);
      n.has(id) ? n.delete(id) : n.add(id);
      return n;
    });
  const stopSelecting = () => {
    setSelecting(false);
    setSelected(new Set());
  };

  if (sessions.length === 0) {
    return (
      <p className="glass rounded-3xl p-5 text-[14px] text-text-muted">
        Your sessions will be listed here, newest first, each with its recording, pitch and notes.
      </p>
    );
  }

  const openSession = wide ? sessions.find(s => s.id === openId) : undefined;

  return (
    // Wide windows: list + detail pane (like Mail). Narrow: the row expands in place.
    <div className="grid grid-cols-1 2xl:grid-cols-[minmax(0,1fr)_34rem] gap-5 items-start">
      <div className="min-w-0 glass rounded-3xl p-5">
        <div className="flex items-center justify-between gap-4 mb-3">
          <input
            type="search"
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search by date, routine or note"
            aria-label="Search sessions"
            className="h-10 w-80 max-w-full rounded-full border border-border bg-solid/60 px-4 text-[13px] outline-none focus:border-primary transition-colors placeholder:text-text-muted"
          />
          <div className="flex items-center gap-2">
            {selecting ? (
              <>
                <span className="text-[13px] text-text-muted mr-1">
                  <span className="font-mono tabular-nums">{selected.size}</span> selected
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setSelected(new Set(filtered.map(r => r.s.id)))}
                >
                  Select all
                </Button>
                {selected.size > 0 && (
                  <ConfirmButton
                    variant="danger"
                    confirmLabel={`Delete ${selected.size}`}
                    message={
                      <>
                        Delete <span className="font-mono tabular-nums">{selected.size}</span>{' '}
                        session{selected.size === 1 ? '' : 's'}?
                        {syncDelete ? ' Their recordings are deleted too.' : ''}
                      </>
                    }
                    onConfirm={() => {
                      onBulkDelete([...selected]);
                      stopSelecting();
                    }}
                  >
                    Delete
                  </ConfirmButton>
                )}
                <Button variant="ghost" size="sm" onClick={stopSelecting}>
                  Done
                </Button>
              </>
            ) : (
              <Button variant="ghost" size="sm" onClick={() => setSelecting(true)}>
                Select
              </Button>
            )}
          </div>
        </div>

        <div
          className={`${COLS} px-4 py-2 border-b border-border text-[12px] font-semibold text-text-muted ${selecting ? 'pl-12' : ''}`}
        >
          <span>Date</span>
          <span>Session</span>
          <span className={TRACE}>Pitch</span>
          <span className="text-right">Length</span>
          <span className="text-right whitespace-nowrap">Median Hz</span>
          <span className="text-right whitespace-nowrap">In range</span>
          <span>Strain</span>
          <span />
        </div>

        {filtered.length === 0 && (
          <p className="py-6 text-[13.5px] text-text-muted">No sessions match “{query}”.</p>
        )}

        <motion.ul
          initial="hidden"
          animate="shown"
          variants={{ shown: { transition: { staggerChildren: 0.03 } } }}
        >
          {filtered.slice(0, limit).map(({ s, date, stats, strain }) => {
            const open = openId === s.id;
            return (
              <motion.li
                key={s.id}
                id={`session-${s.id}`}
                layout="position"
                variants={{
                  hidden: { opacity: 0, y: 4 },
                  shown: { opacity: 1, y: 0, transition: { duration: 0.2, ease: EASE_OUT } },
                }}
                transition={{ layout: { duration: 0.22, ease: [0.65, 0, 0.35, 1] } }}
                className={`my-0.5 rounded-2xl transition-colors duration-700 ${flashId === s.id ? 'bg-primary/[0.08]' : wide && open ? 'bg-primary/[0.12]' : ''}`}
              >
                <div className="flex items-center">
                  {selecting && (
                    <input
                      type="checkbox"
                      className="ml-4 -mr-1 shrink-0"
                      checked={selected.has(s.id)}
                      onChange={() => toggleSel(s.id)}
                      aria-label={`Select session on ${date.toLocaleDateString()}`}
                    />
                  )}
                  <button
                    onClick={() =>
                      selecting ? toggleSel(s.id) : setOpenId(open && !wide ? null : s.id)
                    }
                    aria-expanded={wide ? undefined : open}
                    aria-current={wide && open ? 'true' : undefined}
                    className={`${COLS} flex-1 px-4 py-3 text-left text-[13.5px] hover:bg-text/[0.04] transition-colors rounded-2xl`}
                  >
                    <span className="font-mono tabular-nums text-[12.5px] whitespace-nowrap">
                      {date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                      <span className="hidden xl:inline text-text-muted">
                        {' '}
                        · {date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}
                      </span>
                    </span>
                    <span className="truncate">
                      {s.milestone && <span className="text-primary">{s.milestone} · </span>}
                      {title(s)}
                      {s.notes && <span className="text-text-muted"> · {s.notes}</span>}
                    </span>
                    <span className={TRACE}>
                      <MiniTrace data={s.pitchData} range={s.targetRange ?? range} />
                    </span>
                    <span className="font-mono tabular-nums text-[12.5px] text-right">
                      {Math.floor(s.duration / 60)}:{String(s.duration % 60).padStart(2, '0')}
                    </span>
                    <span className="font-mono tabular-nums text-[12.5px] text-right">
                      {stats.median ?? '–'}
                    </span>
                    <span className="font-mono tabular-nums text-[12.5px] text-right">
                      {stats.median === null ? '–' : `${stats.inRangePct}%`}
                    </span>
                    <span
                      className={`text-[13px] ${strain !== null && strain >= 4 ? 'text-danger' : 'text-text-muted'}`}
                    >
                      {strain ? STRAIN_LABELS[strain - 1] : '–'}
                    </span>
                    <IconChevronRight
                      className={`text-text-muted transition-transform duration-200 ${open && !wide ? 'rotate-90' : ''}`}
                    />
                  </button>
                </div>

                <AnimatePresence initial={false}>
                  {open && !selecting && !wide && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{
                        height: 'auto',
                        opacity: 1,
                        transition: { duration: 0.24, ease: EASE_OUT },
                      }}
                      exit={{
                        height: 0,
                        opacity: 0,
                        transition: { duration: 0.19, ease: EASE_OUT },
                      }}
                      className="overflow-hidden"
                    >
                      <SessionDetail
                        session={s}
                        range={s.targetRange ?? range}
                        syncDelete={syncDelete}
                        title={title(s)}
                        onUpdateNote={onUpdateNote}
                        onSetMilestone={onSetMilestone}
                        onDelete={onDelete}
                        onRemoveRecording={onRemoveRecording}
                      />
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.li>
            );
          })}
        </motion.ul>

        {filtered.length > limit && (
          <div className="pt-4">
            <Button variant="ghost" onClick={() => setLimit(l => l + PAGE)}>
              Show{' '}
              <span className="font-mono tabular-nums">
                {Math.min(PAGE, filtered.length - limit)}
              </span>{' '}
              more
            </Button>
          </div>
        )}
      </div>

      {wide && (
        <aside className="sticky top-6 min-w-0 glass rounded-3xl p-6" aria-label="Session details">
          <AnimatePresence mode="wait" initial={false}>
            {openSession ? (
              <motion.div
                key={openSession.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0, transition: { duration: 0.2, ease: EASE_OUT } }}
                exit={{ opacity: 0, transition: { duration: 0.12 } }}
              >
                <h2 className="text-[20px] font-bold tracking-[-0.02em]">{title(openSession)}</h2>
                <p className="mt-0.5 mb-4 text-[13px] text-text-muted">
                  {new Date(openSession.startTime).toLocaleDateString('en-US', {
                    weekday: 'long',
                    month: 'long',
                    day: 'numeric',
                    year: 'numeric',
                  })}{' '}
                  at{' '}
                  {new Date(openSession.startTime).toLocaleTimeString('en-US', {
                    hour: 'numeric',
                    minute: '2-digit',
                  })}
                </p>
                <SessionDetail
                  session={openSession}
                  range={openSession.targetRange ?? range}
                  syncDelete={syncDelete}
                  title={title(openSession)}
                  onUpdateNote={onUpdateNote}
                  onSetMilestone={onSetMilestone}
                  onDelete={onDelete}
                  onRemoveRecording={onRemoveRecording}
                />
              </motion.div>
            ) : (
              <motion.p
                key="empty"
                className="text-[13.5px] text-text-muted"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
              >
                Select a session to see its pitch, play its recording and edit its note.
              </motion.p>
            )}
          </AnimatePresence>
        </aside>
      )}
    </div>
  );
};

const SessionDetail: React.FC<{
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
