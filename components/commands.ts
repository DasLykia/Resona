import type { AppSettings, TrainingSession } from '../types';
import type { AppData } from '../hooks/useAppData';
import type { TrainingSessionControls } from '../hooks/useTrainingSession';
import { dayKey, formatDate } from '../services/dates';
import { routineLength } from '../services/routines';
import { sessionTitle } from '../services/sessions';
import { toggleRestDay } from '../services/stats';
import { Command, matches } from './CommandMenu';
import { PROGRESS_PAGES, Route, SETTINGS_PAGES } from './shell/Sidebar';

const MAX_SESSIONS = 8;
const THEME_LABELS: Record<AppSettings['theme'], string> = {
  system: 'Follow Windows light or dark',
  light: 'Use light mode',
  dark: 'Use dark mode',
};

// Everything the search (Ctrl K) lists before you type
export const buildCommands = ({
  data,
  session,
  onNavigate,
  onTour,
}: {
  data: AppData;
  session: TrainingSessionControls;
  onNavigate: (route: Route) => void;
  onTour: () => void;
}): Command[] => {
  const { settings, stats, setStats, updateSettings } = data;
  const today = dayKey();
  const themes = (['system', 'light', 'dark'] as const).filter(theme => theme !== settings.theme);

  const pages: Command[] = [
    {
      id: 'go-today',
      group: 'Go to',
      label: 'Today',
      run: () => onNavigate({ section: 'today', sub: '' }),
    },
    ...PROGRESS_PAGES.map(page => ({
      id: `go-progress-${page.id}`,
      group: 'Go to',
      label: page.label,
      detail: 'Progress',
      run: () => onNavigate({ section: 'progress', sub: page.id }),
    })),
    ...settings.routines.map(routine => ({
      id: `go-routine-${routine.id}`,
      group: 'Go to',
      label: routine.name,
      detail: 'Routine',
      keywords: 'edit routine',
      run: () => onNavigate({ section: 'routines', sub: routine.id }),
    })),
    ...SETTINGS_PAGES.map(page => ({
      id: `go-settings-${page.id}`,
      group: 'Go to',
      label: page.label,
      detail: 'Settings',
      keywords: 'settings options',
      run: () => onNavigate({ section: 'settings', sub: page.id }),
    })),
  ];

  const training: Command[] = [
    ...settings.routines
      .filter(routine => routine.blocks.length > 0)
      .map(routine => ({
        id: `start-${routine.id}`,
        group: 'Start a session',
        label: routine.name,
        detail: routineLength(routine),
        keywords: 'start train routine',
        run: () => session.start('routine', routine.id),
      })),
    {
      id: 'start-free',
      group: 'Start a session',
      label: 'Free session',
      keywords: 'start train stopwatch',
      run: () => session.start('free'),
    },
    {
      id: 'start-check',
      group: 'Start a session',
      label: 'Weekly voice check',
      keywords: 'start read text compare',
      run: session.startVoiceCheck,
    },
  ];

  const restDay: Command = {
    id: 'rest-today',
    group: 'Today',
    label: stats.sickDays[today] ? 'Unmark today as a rest day' : 'Mark today as a rest day',
    keywords: 'sick rest streak',
    run: () => setStats(prev => toggleRestDay(prev, today)),
  };

  return [
    ...pages,
    ...training,
    ...(stats.history[today] ? [] : [restDay]),
    {
      id: 'tour',
      group: 'Help',
      label: 'Take the tour',
      keywords: 'help onboarding introduction how',
      run: onTour,
    },
    ...themes.map(theme => ({
      id: `theme-${theme}`,
      group: 'Appearance',
      label: THEME_LABELS[theme],
      keywords: 'theme color mode appearance',
      run: () => updateSettings({ theme }),
    })),
  ];
};

// Sessions only show once you type, e.g. "nov 12" or the name of a routine
export const searchSessions = (
  query: string,
  { sessions, settings }: AppData,
  onOpen: (id: string) => void,
): Command[] => {
  const toCommand = (session: TrainingSession): Command => ({
    id: `session-${session.id}`,
    group: 'Sessions',
    label: formatDate(session.startTime, 'full'),
    detail: sessionTitle(session, settings.routines),
    keywords: formatDate(session.startTime, 'short'),
    run: () => onOpen(session.id),
  });
  return sessions
    .map(toCommand)
    .filter(command => matches(command, query))
    .slice(0, MAX_SESSIONS);
};
