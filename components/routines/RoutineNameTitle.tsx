import React from 'react';
import type { Routine } from '../../types';

// No width here: each field sets its own (a shared w-full would override the duration's w-16)
export const inlineField =
  'bg-transparent outline-none rounded-md px-2 -mx-2 py-1 transition-colors hover:bg-text/[0.04] focus:bg-surface focus:ring-1 focus:ring-border-strong';

// The routine name as the page title, renamed in place; an empty name falls back on blur
export const RoutineNameTitle: React.FC<{ routine: Routine; onRename: (name: string) => void }> = ({
  routine,
  onRename,
}) => (
  <input
    value={routine.name}
    onChange={e => onRename(e.target.value)}
    onBlur={e => {
      if (!e.target.value.trim()) onRename('Untitled routine');
    }}
    aria-label="Routine name"
    className={`${inlineField} w-full min-w-0 font-[inherit] text-[length:inherit] tracking-[inherit] leading-[inherit]`}
  />
);
