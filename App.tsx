import React, { useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { Button } from './components/Button';
import { CommandMenu } from './components/CommandMenu';
import { buildCommands, searchSessions } from './components/commands';
import { LevelProgressModal } from './components/LevelProgressModal';
import { Modal } from './components/Modal';
import { EASE_OUT } from './components/motion';
import { Setup, SetupResult } from './components/onboarding/Setup';
import { Tour } from './components/onboarding/Tour';
import { tourSteps } from './components/onboarding/tourSteps';
import { ProgressPage } from './components/progress/ProgressPage';
import { RoutinesPage } from './components/routines/RoutinesPage';
import { SessionLayer } from './components/session/SessionLayer';
import { SettingsView } from './components/settings/SettingsView';
import { PageFrame, PageProps } from './components/shell/PageFrame';
import { Route, Sidebar } from './components/shell/Sidebar';
import { TitleBar } from './components/shell/TitleBar';
import { UndoBar } from './components/shell/UndoBar';
import { TodayPage } from './components/today/TodayPage';
import { useAppData } from './hooks/useAppData';
import { useAppearance } from './hooks/useAppearance';
import { useAutoBackup } from './hooks/useAutoBackup';
import { useBackgroundSync } from './hooks/useBackgroundSync';
import { useCloseWhileTraining } from './hooks/useCloseWhileTraining';
import { useInterfaceSize } from './hooks/useInterfaceSize';
import { useStatus } from './hooks/useStatus';
import { useTrainingSession } from './hooks/useTrainingSession';
import { useUndo } from './hooks/useUndo';
import { useUpdates } from './hooks/useUpdates';
import { useVoiceStats } from './hooks/useVoiceStats';
import { useWide } from './hooks/useWide';
import { audioService } from './services/audio';
import { dayKey } from './services/dates';
import { exportAll, exportItems } from './services/exportRecordings';
import { levelPercent } from './services/leveling';
import { activeRoutineOf } from './services/routines';
import { withSetup } from './services/settings';
import { monthSummary } from './services/stats';
import { resetApp } from './services/storage';
import { plural } from './services/text';
import type { TrainingSession } from './types';

const TODAY: Route = { section: 'today', sub: '' };
// Someone who took the whole tour already knows what these say
const HINTS_COVERED_BY_TOUR = ['today', 'progress', 'routines-week', 'settings'];

// A full-window layer that fades over the app, for sessions and the setup
const LAYER_IN = { duration: 0.22, ease: EASE_OUT };
const LAYER_OUT = { opacity: 0, scale: 0.985, transition: { duration: 0.18, ease: EASE_OUT } };

interface AppProps {
  initialSessions: TrainingSession[];
  loadFailed: boolean; // the sessions are still on disk, but couldn't be read
}

const App: React.FC<AppProps> = ({ initialSessions, loadFailed }) => {
  const [status, setStatus] = useStatus();
  const data = useAppData(initialSessions, () =>
    setStatus('Your last change couldn’t be saved. Check free disk space'),
  );
  const { settings, setSettings, updateSettings, stats, sessions } = data;
  const voice = useVoiceStats(data);
  const session = useTrainingSession(data, setStatus);
  const updates = useUpdates(settings.checkUpdatesOnStartup, setStatus);
  const { undo, undoable } = useUndo(data, setStatus);
  const wide = useWide();
  useAppearance(settings);
  useInterfaceSize(settings.uiScale, uiScale => updateSettings({ uiScale }));
  useBackgroundSync(settings, stats);
  const closing = useCloseWhileTraining(session);

  // --- Navigation ---
  const [route, setRoute] = useState(TODAY);
  const [highlight, setHighlight] = useState<{ id: string; at: number } | null>(null);
  const [comparePair, setComparePair] = useState<[string, string] | null>(null);
  const navigate = (to: Route) => {
    setRoute(to);
    setHighlight(null);
    setComparePair(null);
  };
  const openSession = (id: string) => {
    if (!sessions.some(s => s.id === id)) return; // its strain mark can outlive a deleted session
    navigate({ section: 'progress', sub: 'sessions' });
    setHighlight({ id, at: Date.now() }); // the time makes a second jump to the same session count
  };
  const compare = (id: string, earlierId: string) => {
    navigate({ section: 'progress', sub: 'compare' });
    setComparePair([earlierId, id]);
  };

  // Settings is one long page; the search opens it at one of its headings
  useEffect(() => {
    if (route.section !== 'settings' || !route.sub) return;
    document
      .getElementById(`settings-${route.sub}`)
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [route]);

  // The tray and the reminder bring the window up on Today
  useEffect(() => window.resonaWindow?.onGo?.(() => navigate(TODAY)), []);

  // --- Setup and tour ---
  const [tourRequested, setTourRequested] = useState(false);
  const showSetup = !settings.setupDone && !session.active;
  const showTour = (!!settings.tourPending || tourRequested) && !showSetup && !session.active;
  const covered = showSetup || showTour;
  const isUpdate = sessions.length > 0 || stats.totalSessions > 0;

  // The app behind them can't be used, not with Tab either
  useEffect(() => {
    document.querySelectorAll<HTMLElement>('nav[aria-label="Main"], main').forEach(el => {
      el.inert = covered;
    });
  }, [covered]);

  const finishSetup = (result: SetupResult) => {
    audioService.close();
    setSettings(s => withSetup(s, result, isUpdate));
    navigate(TODAY);
  };
  const skipSetup = () => {
    audioService.close();
    updateSettings({ setupDone: true, tourPending: true });
  };
  const endTour = (completed: boolean) => {
    const dismissed = settings.dismissedHints || [];
    updateSettings({
      tourPending: undefined,
      dismissedHints: completed
        ? [...new Set([...dismissed, ...HINTS_COVERED_BY_TOUR])]
        : settings.dismissedHints,
    });
    setTourRequested(false);
    navigate(TODAY);
  };

  // --- Search ---
  const [showCommands, setShowCommands] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'k') return;
      e.preventDefault();
      if (!session.active && !covered) setShowCommands(open => !open);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [session.active, covered]);

  // --- Backup and export ---
  // Never during a session, and never when the sessions couldn't be read: the backup would lack them
  const backup = useAutoBackup(
    settings.autoBackup,
    !loadFailed && !session.active && !covered,
    setStatus,
  );
  const recordingsToExport = exportItems(sessions, data.recordings, settings.routines);
  const exportRecordings = async () => {
    const result = await exportAll(recordingsToExport, (done, total) =>
      setStatus(`Exporting ${done + 1} of ${total}…`),
    );
    if (!result) return null;
    setStatus('Export finished');
    const { written, failed } = result;
    const failures = failed ? ` ${failed} couldn’t be read.` : '';
    return `Exported ${written} ${plural(written, 'recording')}.${failures}`;
  };

  // --- Pages ---
  const [trainAnyway, setTrainAnyway] = useState(false);
  const dayOff = settings.weekPlan[new Date().getDay()] == null || !!stats.sickDays[dayKey()];
  const resting = dayOff && !trainAnyway;

  const hint: PageProps['hint'] = (id, text) => {
    const dismissed = settings.dismissedHints || [];
    return {
      show: !dismissed.includes(id) && !showTour,
      onDismiss: () => updateSettings({ dismissedHints: [...dismissed, id] }),
      text,
    };
  };
  const pageProps: PageProps = {
    data,
    voice,
    onNavigate: navigate,
    onOpenSession: openSession,
    hint,
  };

  const pages = {
    today: () => (
      <TodayPage
        {...pageProps}
        resting={resting}
        onTrainAnyway={() => setTrainAnyway(true)}
        onStart={session.start}
        onVoiceCheck={session.startVoiceCheck}
        onStatus={setStatus}
      />
    ),
    progress: () => (
      <ProgressPage
        {...pageProps}
        tab={route.sub}
        highlight={highlight}
        comparePair={comparePair}
        onVoiceCheck={session.startVoiceCheck}
        undoable={undoable}
      />
    ),
    routines: () => (
      <RoutinesPage
        data={data}
        routineId={route.sub}
        wide={wide}
        onStart={id => session.start('routine', id)}
        undoable={undoable}
        onNavigate={navigate}
        hint={hint}
      />
    ),
    settings: () => (
      <PageFrame
        title="Settings"
        hint={hint('settings', 'Changes apply right away. There is nothing to save.')}
      >
        <SettingsView
          settings={settings}
          update={updateSettings}
          stats={stats}
          appVersion={updates.appVersion}
          onReset={resetApp}
          onInstallUpdate={updates.install}
          onShowHintsAgain={() => {
            updateSettings({ dismissedHints: [] });
            setStatus('Page hints will show again');
          }}
          backupRun={backup.lastRun}
          onBackupFolder={backup.onFolderChosen}
          onTour={() => setTourRequested(true)}
          onOpenWeekPlan={() => navigate({ section: 'routines', sub: '' })}
          recordingCount={recordingsToExport.length}
          onExportAll={exportRecordings}
        />
      </PageFrame>
    ),
  };
  // In narrow windows the list of routines and a single routine are two pages
  const pageKey = route.section === 'routines' && !wide ? `routines/${route.sub}` : route.section;

  const [showLevel, setShowLevel] = useState(false);
  const [showLoadFailed, setShowLoadFailed] = useState(loadFailed);

  return (
    <MotionConfig reducedMotion="user">
      <div className="h-full relative flex flex-col text-text bg-background">
        {/* A thin strip over everything, to drag the window by. A session shows its own title instead. */}
        <TitleBar status={session.active ? undefined : status} onDark={showTour} />

        <div className="flex-1 flex min-h-0 relative">
          <Sidebar
            route={route}
            onNavigate={navigate}
            disabled={session.active}
            streak={stats.currentStreak}
            monthDays={monthSummary(stats.history).days}
            level={stats.level}
            levelProgress={levelPercent(stats)}
            showLevel={!settings.disableLeveling}
            xpMultiplier={session.xpMultiplier}
            onOpenLevel={() => setShowLevel(true)}
            updateVersion={updates.available?.TargetFullRelease.Version}
            onUpdate={() => updates.install()}
            onOpenCommands={() => setShowCommands(true)}
          />

          <main className="flex-1 min-w-0 relative overflow-clip">
            <AnimatePresence initial={false}>
              <motion.div
                key={pageKey}
                // Starts below the title bar, so nothing scrolls under the window buttons
                className="absolute inset-x-0 bottom-0 top-[var(--titlebar-h)] overflow-y-auto [scrollbar-gutter:stable]"
                // The old page leaves almost at once, so the two never show through each other
                initial={{ opacity: 0 }}
                animate={{ opacity: 1, transition: { duration: 0.12, ease: EASE_OUT } }}
                exit={{ opacity: 0, transition: { duration: 0.05 } }}
              >
                {pages[route.section]()}
              </motion.div>
            </AnimatePresence>
          </main>

          <UndoBar undo={undo} />

          <AnimatePresence>
            {session.active && (
              <motion.div
                className="absolute inset-0 z-30 bg-background"
                initial={{ opacity: 0, scale: 0.985 }}
                animate={{ opacity: 1, scale: 1, transition: LAYER_IN }}
                exit={LAYER_OUT}
              >
                <SessionLayer
                  session={session}
                  data={data}
                  usualBrightness={voice.usualBrightness}
                  onCompare={compare}
                />
              </motion.div>
            )}
          </AnimatePresence>

          <AnimatePresence>
            {showSetup && (
              <motion.div
                className="absolute inset-0 z-40 bg-background"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1, transition: LAYER_IN }}
                exit={LAYER_OUT}
              >
                <Setup
                  isUpdate={isUpdate}
                  currentRange={settings.targetRange}
                  trainingDays={settings.trainingDays}
                  deviceId={settings.inputDeviceId}
                  gain={settings.micGain}
                  setGain={micGain => updateSettings({ micGain })}
                  onFinish={finishSetup}
                  onSkip={skipSetup}
                />
              </motion.div>
            )}
          </AnimatePresence>
          <AnimatePresence>
            {showTour && (
              <Tour
                steps={tourSteps({
                  resting,
                  routineId: activeRoutineOf(settings).id,
                  recordingOn: settings.enableRecording,
                })}
                onGo={navigate}
                onEnd={endTour}
              />
            )}
          </AnimatePresence>
        </div>

        <Modal isOpen={closing.asking} onClose={closing.keepTraining} title="End the session?">
          <p className="text-[13.5px] text-text-muted">
            Resona is closing.{' '}
            {session.kind === 'check'
              ? 'This voice check isn’t finished, so it won’t be saved.'
              : 'What you’ve recorded so far is saved as a session.'}
          </p>
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="ghost" onClick={closing.keepTraining}>
              Keep training
            </Button>
            <Button onClick={closing.endAndClose}>End and close</Button>
          </div>
        </Modal>
        <Modal
          isOpen={showLoadFailed}
          onClose={() => setShowLoadFailed(false)}
          title="Your sessions couldn’t be loaded"
        >
          <p className="text-[13.5px] text-text-muted">
            They haven’t been deleted. Close Resona and open it again. Anything you record until
            then is kept too.
          </p>
          <div className="mt-5 flex justify-end">
            <Button onClick={() => setShowLoadFailed(false)}>OK</Button>
          </div>
        </Modal>
        <LevelProgressModal isOpen={showLevel} onClose={() => setShowLevel(false)} stats={stats} />
        <CommandMenu
          open={showCommands}
          onClose={() => setShowCommands(false)}
          commands={buildCommands({
            data,
            session,
            onNavigate: navigate,
            onTour: () => setTourRequested(true),
          })}
          search={query => searchSessions(query, data, openSession)}
        />
      </div>
    </MotionConfig>
  );
};

export default App;
