import React from 'react';
import { GroupBadge } from '../Badges';

// One scrolling page; each group has a heading the command menu can jump to
export const Group: React.FC<{ id?: string; title: string; children: React.ReactNode }> = ({
  id,
  title,
  children,
}) => (
  <section
    id={id ? `settings-${id}` : undefined}
    className="glass rounded-3xl px-5 pt-4 pb-1 mb-5 break-inside-avoid scroll-mt-6"
  >
    <h2 className="flex items-center gap-2.5 text-[16px] font-bold tracking-[-0.01em] mb-1">
      <GroupBadge id={id ?? title.toLowerCase()} />
      {title}
    </h2>
    <div className="[&>*:last-child]:border-b-0">{children}</div>
  </section>
);

// One setting: what it is on the left, its control on the right
export const Row: React.FC<{
  label: string;
  hint?: React.ReactNode;
  children: React.ReactNode;
  htmlFor?: string;
}> = ({ label, hint, children, htmlFor }) => (
  <div className="flex items-center justify-between gap-8 py-3.5 border-b border-border">
    <div className="min-w-0">
      <label htmlFor={htmlFor} className="block text-[14.5px] font-medium text-text">
        {label}
      </label>
      {hint && (
        <p className="mt-0.5 text-[12.5px] leading-snug text-text-muted max-w-[52ch]">{hint}</p>
      )}
    </div>
    <div className="shrink-0 flex items-center gap-3">{children}</div>
  </div>
);

export const Slider: React.FC<{
  id: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  display: string;
}> = ({ id, value, min, max, step, onChange, display }) => (
  <>
    <input
      id={id}
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={e => onChange(parseFloat(e.target.value))}
      className="w-44"
    />
    <span className="font-mono tabular-nums text-[12.5px] text-text-muted w-10 text-right">
      {display}
    </span>
  </>
);
