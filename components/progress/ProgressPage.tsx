import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import type { Undoable } from '../../hooks/useUndo';
import { useDeletes } from '../../hooks/useDeletes';
import type { TrainingSession } from '../../types';
import { formatDate } from '../../services/dates';
import { sessionTitle } from '../../services/sessions';
import { plural } from '../../services/text';
import { checksOf, checkTextOf } from '../../services/voiceCheck';
import { Button } from '../Button';
import { EASE_OUT } from '../motion';
import { PageFrame, PageProps, PageTabs } from '../shell/PageFrame';
import { PROGRESS_PAGES } from '../shell/Sidebar';
import { CompareRecordings } from './CompareRecordings';
import { Achievements } from './GoalsAndAchievements';
import { Journey } from './Journey';
import { OtherRecordings } from './OtherRecordings';
import { Overview } from './Overview';
import { SessionList } from './SessionList';

interface ProgressPageProps extends PageProps {
  tab: string;
  highlight: { id: string; at: number } | null; // the session to scroll to and open
  comparePair: [string, string] | null; // sessions to open in Then and now
  onVoiceCheck: () => void;
  undoable: Undoable;
}

export const ProgressPage: React.FC<ProgressPageProps> = props => {
  const { data, voice, highlight, comparePair, undoable, onNavigate, onOpenSession, hint } = props;
  const { settings, sessions, stats } = data;
  const tab = PROGRESS_PAGES.find(page => page.id === props.tab)?.id ?? 'overview';
  const titleOf = (session: TrainingSession) => sessionTitle(session, settings.routines);
  const checks = checksOf(sessions, checkTextOf(settings));

  const content = {
    overview: () => (
      <Overview data={data} voice={voice} undoable={undoable} onOpenSession={onOpenSession} />
    ),
    compare: () => (
      <div className="glass rounded-3xl p-5">
        <CompareRecordings
          key={comparePair?.join() ?? checks.length}
          sessions={sessions}
          range={settings.targetRange}
          title={titleOf}
          initial={comparePair}
          voiceCheck={<VoiceCheckRow last={checks.at(-1)} onStart={props.onVoiceCheck} />}
        />
      </div>
    ),
    sessions: () => (
      <Sessions data={data} title={titleOf} highlight={highlight} undoable={undoable} />
    ),
    journey: () => (
      <Journey
        recaps={voice.recaps}
        sessions={sessions}
        title={titleOf}
        onOpenSession={onOpenSession}
        achievements={<Achievements unlockedIds={stats.unlockedAchievements} />}
      />
    ),
  };

  return (
    <PageFrame
      title="Progress"
      aside={
        <PageTabs
          tabs={PROGRESS_PAGES}
          value={tab}
          onChange={sub => onNavigate({ section: 'progress', sub })}
        />
      }
      hint={hint(
        'progress',
        'Overview shows your pitch over time, your calendar and goals. Then and now plays an early recording against a recent one. Sessions lists everything you saved.',
      )}
    >
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.div
          key={tab}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: { duration: 0.12, ease: EASE_OUT } }}
          exit={{ opacity: 0, transition: { duration: 0.05 } }}
        >
          {content[tab]()}
        </motion.div>
      </AnimatePresence>
    </PageFrame>
  );
};

const VoiceCheckRow: React.FC<{ last?: TrainingSession; onStart: () => void }> = ({
  last,
  onStart,
}) => (
  <div
    data-tour="voice-check"
    className="flex items-center justify-between gap-4 px-4 py-3 rounded-2xl bg-text/[0.04]"
  >
    <p className="text-[13px] leading-relaxed text-text-muted">
      <span className="block text-[13.5px] font-semibold text-text">Weekly voice check</span>
      {last ? (
        <>
          Last one {formatDate(last.startTime, 'day')}. Same text every time, so you compare like
          with like.
        </>
      ) : (
        'The same short text every week, so you compare like with like.'
      )}
    </p>
    <Button variant="secondary" size="sm" onClick={onStart}>
      Start
    </Button>
  </div>
);

const Sessions: React.FC<{
  data: PageProps['data'];
  title: (session: TrainingSession) => string;
  highlight: ProgressPageProps['highlight'];
  undoable: Undoable;
}> = ({ data, title, highlight, undoable }) => {
  const { settings, sessions, recordings, updateSession } = data;
  const { deleteSessions, deleteRecording } = useDeletes(data);
  const ofSessions = new Set(sessions.map(s => s.recordingId));
  const otherRecordings = recordings.filter(r => !ofSessions.has(r.id));

  const deleteWithUndo = (label: string, ids: string[]) =>
    undoable(
      label,
      () => deleteSessions(ids),
      sessions.filter(s => ids.includes(s.id)).map(s => s.recordingId),
    );

  return (
    <>
      <SessionList
        sessions={sessions}
        range={settings.targetRange}
        title={title}
        highlight={highlight}
        syncDelete={settings.deleteSessionWithRecording}
        onUpdateNote={(id, note) => updateSession(id, { notes: note.trim() || undefined })}
        onSetMilestone={(id, milestone) => updateSession(id, { milestone })}
        onDelete={id => deleteWithUndo('Session deleted', [id])}
        onBulkDelete={ids =>
          deleteWithUndo(`${ids.length} ${plural(ids.length, 'session')} deleted`, ids)
        }
        onRemoveRecording={id => undoable('Recording removed', () => deleteRecording(id), [id])}
      />
      {otherRecordings.length > 0 && (
        <div className="mt-5 glass rounded-3xl p-5">
          <h3 className="text-[16px] font-bold mb-1">Recordings without a session</h3>
          <p className="text-[13px] text-text-muted mb-3">Kept when their session was deleted.</p>
          <OtherRecordings
            recordings={otherRecordings}
            onDelete={id => undoable('Recording deleted', () => deleteRecording(id), [id])}
          />
        </div>
      )}
    </>
  );
};
