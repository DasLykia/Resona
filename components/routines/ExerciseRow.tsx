import React, { useEffect, useState } from 'react';
import { Reorder, useDragControls } from 'motion/react';
import type { BreathPattern, ExerciseBlock } from '../../types';
import { breathPattern, MAX_BREATH } from '../../services/breath';
import { parseDuration } from '../../services/routines';
import { Button } from '../Button';
import { ConfirmButton } from '../ConfirmButton';
import { Switch } from '../Switch';
import { IconGrip, IconMic, IconMicOff } from '../icons';
import { ExerciseBadge, guessKind, IconPicker } from '../Badges';
import { EASE_IN_OUT } from '../motion';
import { formatClock } from '../../services/dates';
import { inlineField } from './RoutineNameTitle';
import { plural } from '../../services/text';

const MAX_SECONDS = 60 * 60;

// One exercise of a routine: a single line, or its editor when open
export const ExerciseRow: React.FC<{
  block: ExerciseBlock;
  index: number;
  recordingOn: boolean;
  expanded: boolean;
  onToggle: () => void;
  onChange: (p: Partial<ExerciseBlock>) => void;
  onMove: (dir: -1 | 1) => void;
  onRemove: () => void;
}> = ({ block, index, recordingOn, expanded, onToggle, onChange, onMove, onRemove }) => {
  const drag = useDragControls();
  const open = block.duration === 0;
  const [durationText, setDurationText] = useState(formatClock(block.duration));
  const [showPhrases, setShowPhrases] = useState((block.prompts || []).some(p => p.trim()));
  useEffect(() => {
    if (!open) setDurationText(formatClock(block.duration));
  }, [block.duration, open]);

  const commitDuration = () => {
    const seconds = parseDuration(durationText);
    if (seconds && seconds > 0 && seconds <= MAX_SECONDS) onChange({ duration: seconds });
    else setDurationText(formatClock(block.duration)); // unreadable: put the old value back
  };
  const breath = (block.icon ?? guessKind(block.title)) === 'breath' ? breathPattern(block) : null;
  const name = block.title || 'this exercise';
  const phrases = (block.prompts || []).filter(p => p.trim()).length;

  return (
    <Reorder.Item
      data-tour={index === 0 ? 'exercise' : undefined}
      value={block}
      dragListener={false}
      dragControls={drag}
      // Follows the pointer 1:1 while held; only the neighbours tween out of the way
      transition={{ duration: 0.2, ease: EASE_IN_OUT }}
      whileDrag={{ scale: 1.01, boxShadow: 'var(--shadow-pop)' }}
      className={`relative grid grid-cols-[1.5rem_1fr] gap-x-2 mb-1.5 px-2 rounded-2xl ${expanded ? 'py-3 bg-primary/[0.08] ring-1 ring-primary/30' : 'py-1 2xl:py-2.5 bg-text/[0.04]'}`}
    >
      <button
        onPointerDown={e => drag.start(e)}
        onKeyDown={e => {
          if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
            e.preventDefault();
            onMove(e.key === 'ArrowUp' ? -1 : 1);
          }
        }}
        aria-label={`Move ${block.title}: drag, or use the arrow keys`}
        className="mt-1 h-7 grid place-items-center rounded-md text-text-muted hover:text-text hover:bg-text/[0.06] cursor-grab active:cursor-grabbing touch-none"
      >
        <IconGrip />
      </button>

      {!expanded ? (
        <div className="min-w-0 flex items-center gap-2">
          <button
            onClick={onToggle}
            aria-expanded={false}
            aria-label={`Edit ${index + 1}, ${block.title || 'exercise'}`}
            className="flex-1 min-w-0 flex items-center gap-3 rounded-xl -ml-2 px-2 py-1 text-left hover:bg-text/[0.04] transition-colors"
          >
            <ExerciseBadge title={block.title} icon={block.icon} size="sm" />
            <span className="shrink-0 max-w-[45%] truncate text-[14px] font-medium">
              {block.title || 'Untitled exercise'}
            </span>
            <span className="flex-1 min-w-0 truncate text-[13px] text-text-muted">
              {block.description.split('\n')[0]}
            </span>
            {phrases > 0 && (
              <span className="shrink-0 text-[12.5px] text-text-muted">
                {phrases} {plural(phrases, 'phrase')}
              </span>
            )}
            {recordingOn && block.noRecording && (
              <span className="shrink-0 text-[12.5px] text-text-muted">Not recorded</span>
            )}
            <span className="shrink-0 w-16 text-right font-mono tabular-nums text-[13px] text-text-muted">
              {open ? 'open' : formatClock(block.duration)}
            </span>
          </button>
          {recordingOn && (
            <button
              onClick={() => onChange({ noRecording: block.noRecording ? undefined : true })}
              aria-pressed={!block.noRecording}
              aria-label={`Record audio during ${name}`}
              title={
                block.noRecording
                  ? 'Not recorded. Click to record this exercise'
                  : 'Recorded. Click to leave this exercise out'
              }
              className={`shrink-0 w-9 h-9 grid place-items-center rounded-full transition-colors hover:bg-text/[0.08] ${block.noRecording ? 'text-text-muted' : 'text-primary'}`}
            >
              {block.noRecording ? <IconMicOff /> : <IconMic />}
            </button>
          )}
        </div>
      ) : (
        <div className="min-w-0">
          <div className="flex items-center gap-3">
            <IconPicker
              title={block.title}
              icon={block.icon}
              onChange={icon => onChange({ icon })}
            />
            <input
              autoFocus
              spellCheck={false}
              value={block.title}
              onChange={e => onChange({ title: e.target.value })}
              aria-label={`Exercise ${index + 1} title`}
              className={`${inlineField} text-[14px] font-medium flex-1 min-w-0`}
            />
            {open ? (
              <span className="text-[13px] text-text-muted whitespace-nowrap">Open-ended</span>
            ) : (
              <input
                value={durationText}
                onChange={e => setDurationText(e.target.value)}
                onBlur={commitDuration}
                onKeyDown={e => {
                  if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                }}
                aria-label={`Duration of ${block.title}, minutes and seconds`}
                className={`${inlineField} w-16 text-right font-mono tabular-nums text-[13px]`}
              />
            )}
            <Button variant="ghost" size="sm" onClick={() => onChange({ duration: open ? 60 : 0 })}>
              {open ? 'Add timer' : 'Remove timer'}
            </Button>
          </div>
          <textarea
            value={block.description}
            onChange={e => onChange({ description: e.target.value })}
            placeholder="What to do and what to pay attention to"
            rows={2}
            aria-label={`Instructions for ${block.title}`}
            className={`${inlineField} w-full mt-1 resize-none [field-sizing:content] min-h-[2.5rem] text-[13.5px] leading-relaxed text-text-muted focus:text-text placeholder:text-text-muted/80`}
          />
          {breath && (
            <div className="mt-2 mb-3 flex flex-wrap items-center gap-2 text-[13px] text-text-muted">
              <span className="mr-1">Breathing guide</span>
              {(['in', 'hold', 'out'] as const).map(k => (
                <BreathField
                  key={k}
                  phase={k}
                  value={breath[k]}
                  name={name}
                  onCommit={n => onChange({ breath: { ...breath, [k]: n } })}
                />
              ))}
            </div>
          )}
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setShowPhrases(s => !s)}
              aria-expanded={showPhrases}
            >
              {showPhrases
                ? 'Hide phrases'
                : phrases
                  ? `Phrases (${phrases})`
                  : 'Add phrases to read'}
            </Button>
            <ConfirmButton
              align="start"
              confirmLabel="Remove"
              message={`Remove “${block.title}” from this routine?`}
              onConfirm={onRemove}
            >
              Remove
            </ConfirmButton>
            {recordingOn && (
              <span
                className="flex items-center gap-2.5 text-[12.5px] text-text-muted"
                title="Off: no audio is saved during this exercise. Pitch is still measured."
              >
                Record audio
                <Switch
                  label={`Record audio during ${name}`}
                  checked={!block.noRecording}
                  onChange={on => onChange({ noRecording: on ? undefined : true })}
                />
              </span>
            )}
            <Button size="sm" onClick={onToggle} aria-expanded className="ml-auto">
              Done
            </Button>
          </div>
          {showPhrases && (
            <textarea
              value={(block.prompts || []).join('\n')}
              onChange={e => onChange({ prompts: e.target.value.split('\n') })}
              placeholder={'One phrase per line, e.g.\nGood morning, how are you?'}
              rows={3}
              aria-label={`Phrases for ${block.title}`}
              className="mt-2 w-full resize-none [field-sizing:content] min-h-[4rem] field px-3 py-2 text-[13.5px] leading-relaxed outline-none transition-colors placeholder:text-text-muted"
            />
          )}
        </div>
      )}
    </Reorder.Item>
  );
};

const PHASE_LABELS = { in: 'In', hold: 'Hold', out: 'Out' } as const;
// Seconds for one phase of the breath; saved on Enter or when leaving the field
const BreathField: React.FC<{
  phase: keyof BreathPattern;
  value: number;
  name: string;
  onCommit: (n: number) => void;
}> = ({ phase, value, name, onCommit }) => {
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(value)), [value]);
  const commit = () => {
    const n = Number(text.trim() || NaN);
    const min = phase === 'hold' ? 0 : 1;
    if (Number.isInteger(n) && n >= min && n <= MAX_BREATH) {
      if (n !== value) onCommit(n);
    } else setText(String(value)); // unreadable: put the old value back
  };
  return (
    <label className="field h-8 pl-3 pr-3 inline-flex items-center gap-1.5">
      {PHASE_LABELS[phase]}
      <input
        value={text}
        inputMode="numeric"
        onChange={e => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={e => {
          if (e.key === 'Enter') e.currentTarget.blur();
        }}
        aria-label={`${PHASE_LABELS[phase]}, seconds, for ${name}`}
        className="w-6 bg-transparent outline-none text-center tabular-nums font-medium text-text"
      />
      s
    </label>
  );
};
