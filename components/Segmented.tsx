import React, { useId } from 'react';
import { motion } from 'motion/react';

interface SegmentedProps<T extends string> {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  label: string;
}

const EASE_IN_OUT = [0.65, 0, 0.35, 1] as const;

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: SegmentedProps<T>) {
  const id = useId();
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="inline-flex p-1 rounded-full bg-text/[0.07]"
    >
      {options.map(o => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            role="radio"
            aria-checked={active}
            onClick={() => onChange(o.value)}
            className={`relative h-8 px-4 text-[13px] rounded-full transition-colors duration-150 ${active ? 'text-text font-semibold' : 'text-text-muted hover:text-text'}`}
          >
            {active && (
              <motion.span
                layoutId={`seg-${id}`}
                className="absolute inset-0 rounded-full bg-solid shadow-[0_1px_3px_oklch(0_0_0/0.14)] dark:bg-text/[0.16]"
                transition={{ duration: 0.22, ease: EASE_IN_OUT }}
              />
            )}
            <span className="relative">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}
