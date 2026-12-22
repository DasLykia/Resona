import React, { useState } from 'react';
import { Reorder } from 'motion/react';
import type { ExerciseBlock, Routine } from '../../types';
import { Button } from '../Button';
import { ConfirmButton } from '../ConfirmButton';
import { RoutineBar } from '../Badges';
import { formatClock } from '../../services/dates';
import { ExerciseRow } from './ExerciseRow';
import { plural } from '../../services/text';

const NEW_BLOCKS = {
  timed: { title: 'New exercise', duration: 60 },
  open: { title: 'Open practice', duration: 0 },
  rest: { title: 'Rest', duration: 30 },
};

interface RoutineEditorProps {
  routine: Routine;
  isActive: boolean;
  days: string; // "Mon, Thu" from the week plan; empty when not planned
  canDelete: boolean;
  recordingOn: boolean; // sessions are recorded at all (Settings)
  onChange: (r: Routine) => void;
  onUseOnToday: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onStart: () => void;
  undoable: (label: string, run: () => void) => void;
}

export const RoutineEditor: React.FC<RoutineEditorProps> = ({
  routine,
  isActive,
  days,
  canDelete,
  recordingOn,
  onChange,
  onUseOnToday,
  onDuplicate,
  onDelete,
  onStart,
  undoable,
}) => {
  // One exercise open for editing at a time; the rest are one-line rows so a routine fits on screen
  const [openId, setOpenId] = useState<string | null>(null);
  const total = routine.blocks.reduce((a, b) => a + b.duration, 0);
  const openCount = routine.blocks.filter(b => b.duration === 0).length;
  const setBlocks = (blocks: ExerciseBlock[]) => onChange({ ...routine, blocks });
  const updateBlock = (id: string, patch: Partial<ExerciseBlock>) =>
    setBlocks(routine.blocks.map(b => (b.id === id ? { ...b, ...patch } : b)));
  // Keyboard reorder from the drag handle (Arrow Up / Down)
  const move = (from: number, direction: -1 | 1) => {
    const to = from + direction;
    if (to < 0 || to >= routine.blocks.length) return;
    const blocks = [...routine.blocks];
    [blocks[from], blocks[to]] = [blocks[to], blocks[from]];
    setBlocks(blocks);
  };
  const addBlock = (kind: keyof typeof NEW_BLOCKS) => {
    const id = crypto.randomUUID();
    setOpenId(id);
    setBlocks([
      ...routine.blocks,
      {
        id,
        description: '',
        ...NEW_BLOCKS[kind],
      },
    ]);
  };

  return (
    <div>
      <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-x-6 gap-y-2 pb-4">
        {/* The routine's name is the page title (editable there) */}
        <div className="min-w-0 flex-1">
          <div className="text-[13px] text-text-muted xl:pt-1.5">
            <span className="font-mono tabular-nums">{routine.blocks.length}</span>{' '}
            {plural(routine.blocks.length, 'exercise')} ·{' '}
            <span className="font-mono tabular-nums">{formatClock(total)}</span>
            {openCount > 0 && (
              <>
                {' '}
                plus <span className="font-mono tabular-nums">{openCount}</span> open-ended
              </>
            )}
            {' · '}
            {days ? (
              <>planned {days === 'Every day' ? 'every day' : `on ${days}`}</>
            ) : (
              'not in your week plan'
            )}
            {isActive && ' · runs today'}
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0 xl:pt-1 -ml-2 xl:ml-0">
          {!isActive && (
            <Button
              size="sm"
              onClick={onUseOnToday}
              title="Run this routine today only; your week plan stays the same"
            >
              Use today
            </Button>
          )}
          <Button variant="ghost" size="sm" onClick={onDuplicate}>
            Duplicate
          </Button>
          {routine.blocks.length > 0 && (
            <Button variant="secondary" size="sm" onClick={onStart} className="ml-1">
              Start this routine
            </Button>
          )}
          {canDelete && (
            <ConfirmButton
              confirmLabel="Delete routine"
              message={`Delete “${routine.name}”? Past sessions keep their logs.`}
              onConfirm={onDelete}
            >
              Delete
            </ConfirmButton>
          )}
        </div>
      </div>

      {routine.blocks.length > 0 && <RoutineBar blocks={routine.blocks} className="mb-4" />}
      {routine.blocks.length === 0 && (
        <p className="py-8 text-[13.5px] text-text-muted">
          No exercises yet. Add a timed exercise, an open-ended one you move on from yourself, or a
          rest.
        </p>
      )}

      <Reorder.Group axis="y" values={routine.blocks} onReorder={setBlocks} as="ol">
        {routine.blocks.map((b, i) => (
          <ExerciseRow
            key={b.id}
            block={b}
            index={i}
            recordingOn={recordingOn}
            expanded={openId === b.id}
            onToggle={() => setOpenId(o => (o === b.id ? null : b.id))}
            onChange={patch => updateBlock(b.id, patch)}
            onMove={dir => move(i, dir)}
            onRemove={() =>
              undoable(`Removed “${b.title || 'exercise'}”`, () =>
                setBlocks(routine.blocks.filter(x => x.id !== b.id)),
              )
            }
          />
        ))}
      </Reorder.Group>

      <div className="flex gap-1 pt-4">
        <Button variant="secondary" size="sm" onClick={() => addBlock('timed')}>
          Add exercise
        </Button>
        <Button variant="ghost" size="sm" onClick={() => addBlock('open')}>
          Add open-ended
        </Button>
        <Button variant="ghost" size="sm" onClick={() => addBlock('rest')}>
          Add rest
        </Button>
      </div>
    </div>
  );
};
