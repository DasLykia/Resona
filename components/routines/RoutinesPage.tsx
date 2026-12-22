import React from 'react';
import type { Undoable } from '../../hooks/useUndo';
import type { Routine } from '../../types';
import { activeRoutineOf, plannedTodayId } from '../../services/routines';
import { withRoutines, withRoutineToday, withWeekPlan } from '../../services/settings';
import { PageFrame, PageProps } from '../shell/PageFrame';
import { RoutineNameTitle } from './RoutineNameTitle';
import { NewRoutineMenu, RoutineList, RoutinePage, WeekPlanEditor } from './RoutinesView';

interface RoutinesPageProps extends Pick<PageProps, 'data' | 'onNavigate' | 'hint'> {
  routineId: string; // '' = none opened
  wide: boolean;
  onStart: (routineId: string) => void;
  undoable: Undoable;
}

// Wide windows show the list beside the editor. Narrow ones show the list, or one routine with a way back.
export const RoutinesPage: React.FC<RoutinesPageProps> = ({
  data,
  routineId,
  wide,
  onStart,
  undoable,
  onNavigate,
  hint,
}) => {
  const { settings, setSettings } = data;
  const { routines, weekPlan } = settings;
  const opened = routines.find(r => r.id === routineId);
  const open = (id: string) => onNavigate({ section: 'routines', sub: id });

  const nameOf = (routine: Routine) => (
    <RoutineNameTitle
      routine={routine}
      onRename={name =>
        setSettings(s => ({
          ...s,
          routines: s.routines.map(r => (r.id === routine.id ? { ...r, name } : r)),
        }))
      }
    />
  );
  const editorOf = (routine: Routine) => (
    <RoutinePage
      routine={routine}
      recordingOn={settings.enableRecording}
      routines={routines}
      activeId={plannedTodayId(settings) ?? ''}
      plan={weekPlan}
      onChange={changed => setSettings(s => withRoutines(s, changed))}
      onSetActive={id => setSettings(s => withRoutineToday(s, id))}
      onSelect={open}
      onStart={onStart}
      undoable={undoable}
    />
  );

  if (opened && !wide) {
    return (
      <PageFrame back={{ label: 'Routines', onClick: () => open('') }} title={nameOf(opened)}>
        <div className="glass rounded-3xl p-6">{editorOf(opened)}</div>
      </PageFrame>
    );
  }

  const selected = opened ?? activeRoutineOf(settings);
  const howToEdit = wide
    ? 'Choose a routine on the left to edit its exercises.'
    : 'Click a routine below to edit its exercises.';
  const list = (
    <RoutineList
      routines={routines}
      plan={weekPlan}
      todayId={plannedTodayId(settings)}
      selectedId={wide ? selected.id : undefined}
      onOpen={open}
    />
  );
  return (
    <PageFrame
      title="Routines"
      aside={
        <NewRoutineMenu
          onCreate={routine => {
            setSettings(s => ({ ...s, routines: [...s.routines, routine] }));
            open(routine.id);
          }}
        />
      }
      hint={hint(
        'routines-week',
        `Pick a routine for each day in the week plan; Start runs the one for today. ${howToEdit}`,
      )}
    >
      <WeekPlanEditor
        plan={weekPlan}
        routines={routines}
        onChange={plan => setSettings(s => withWeekPlan(s, plan))}
      />
      {wide ? (
        <div className="grid grid-cols-[20rem_minmax(0,1fr)] gap-5 items-start">
          {list}
          <div className="glass rounded-3xl p-6">
            <div className="mb-1 text-[24px] font-bold tracking-[-0.02em]">{nameOf(selected)}</div>
            {editorOf(selected)}
          </div>
        </div>
      ) : (
        list
      )}
    </PageFrame>
  );
};
