import React, { useRef, useState } from 'react';
import { Popover } from './Popover';

// One UI style icon badges: a white glyph on a coloured circle. Colours are fixed per kind, not the accent,
// so each kind is recognisable at a glance.
type Glyph = React.ReactNode;
const S = (children: React.ReactNode) => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.6}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {children}
  </svg>
);

const G = {
  breath: S(
    <>
      <path d="M2 6h7.5a2 2 0 1 0-2-2" />
      <path d="M2 9.5h10a2 2 0 1 1-2 2" />
    </>,
  ),
  trill: S(
    <>
      <circle cx="4.5" cy="9" r="2" />
      <circle cx="9.5" cy="6" r="2.5" />
      <circle cx="12" cy="11.5" r="1.5" />
    </>,
  ),
  pitch: S(
    <>
      <path d="M6 12.5V3.5l7-1.5v9" />
      <circle cx="4.5" cy="12.5" r="1.75" />
      <circle cx="11.5" cy="11" r="1.75" />
    </>,
  ),
  scale: S(<path d="M2 13h3v-3h3V7h3V4h3" />),
  resonance: S(
    <>
      <path d="M3 8h1.5M6 5v6M8.5 3v10M11 5.5v5M13.5 7v2" />
    </>,
  ),
  calm: S(<path d="M12.5 10A5.5 5.5 0 0 1 6 3.5a5.5 5.5 0 1 0 6.5 6.5z" />),
  rest: S(
    <>
      <path d="M6 4v8M10 4v8" />
    </>,
  ),
  voice: S(
    <>
      <rect x="5.5" y="2" width="5" height="8" rx="2.5" />
      <path d="M3.5 8a4.5 4.5 0 0 0 9 0M8 12.5V14" />
    </>,
  ),
  palette: S(
    <>
      <path d="M8 2.5a5.5 5.5 0 1 0 0 11c1 0 1.3-.8.9-1.5-.5-.9 0-1.9 1.1-1.9h1.4A2.6 2.6 0 0 0 14 7.5C13.6 4.6 11 2.5 8 2.5z" />
      <circle cx="5.3" cy="7.3" r=".6" fill="currentColor" />
      <circle cx="8" cy="5.3" r=".6" fill="currentColor" />
      <circle cx="10.7" cy="7" r=".6" fill="currentColor" />
    </>,
  ),
  target: S(
    <>
      <circle cx="8" cy="8" r="5.5" />
      <circle cx="8" cy="8" r="2.5" />
    </>,
  ),
  bell: S(
    <>
      <path d="M4 11V7.5a4 4 0 0 1 8 0V11l1 1.5H3z" />
      <path d="M6.5 14h3" />
    </>,
  ),
  chart: S(
    <>
      <path d="M3 13V8M8 13V3.5M13 13V6" />
    </>,
  ),
  archive: S(
    <>
      <rect x="2.5" y="3" width="11" height="3" rx="1" />
      <path d="M3.5 6v6.5h9V6M6.5 9h3" />
    </>,
  ),
  update: S(
    <>
      <path d="M8 2.5v8M4.5 7 8 10.5 11.5 7M3 13.5h10" />
    </>,
  ),
  reset: S(
    <>
      <path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 9h5.8l.6-9" />
    </>,
  ),
};

// Lightness kept at or below ~0.57 so the white glyph clears 3:1 on every colour
const COLORS = {
  blue: 'oklch(0.55 0.17 255)',
  sky: 'oklch(0.56 0.12 230)',
  teal: 'oklch(0.54 0.1 185)',
  green: 'oklch(0.54 0.13 150)',
  orange: 'oklch(0.57 0.15 50)',
  pink: 'oklch(0.56 0.18 0)',
  purple: 'oklch(0.54 0.18 300)',
  indigo: 'oklch(0.52 0.16 275)',
  grey: 'oklch(0.52 0.02 260)',
  red: 'oklch(0.55 0.19 25)',
};

export const Badge: React.FC<{ glyph: Glyph; color: string; size?: 'sm' | 'md' }> = ({
  glyph,
  color,
  size = 'md',
}) => (
  <span
    className={`shrink-0 grid place-items-center rounded-full text-white ${size === 'sm' ? 'w-7 h-7' : 'w-9 h-9'}`}
    style={{ background: color }}
  >
    {glyph}
  </span>
);

// Exercise kinds, each with its own glyph and colour. An exercise can pick one; otherwise it's guessed from its title.
export const EXERCISE_KINDS = [
  { id: 'breath', label: 'Breathing', glyph: G.breath, color: COLORS.sky },
  { id: 'trill', label: 'Lip trills, straw', glyph: G.trill, color: COLORS.teal },
  { id: 'pitch', label: 'Pitch', glyph: G.pitch, color: COLORS.blue },
  { id: 'scale', label: 'Scales, slides', glyph: G.scale, color: COLORS.orange },
  { id: 'resonance', label: 'Resonance', glyph: G.resonance, color: COLORS.purple },
  { id: 'speech', label: 'Speaking, reading', glyph: G.voice, color: COLORS.pink },
  { id: 'calm', label: 'Cool down', glyph: G.calm, color: COLORS.indigo },
  { id: 'rest', label: 'Rest', glyph: G.rest, color: COLORS.grey },
  { id: 'other', label: 'Other', glyph: G.voice, color: COLORS.green },
] as const;
const kindById = (id: string) =>
  EXERCISE_KINDS.find(k => k.id === id) ?? EXERCISE_KINDS[EXERCISE_KINDS.length - 1];

// Routines are free text, so the guess reads the title and falls back to Other
export const guessKind = (title: string): string => {
  const t = title.toLowerCase();
  if (/rest|pause|break/.test(t)) return 'rest';
  if (/breath|atem|diaphragm/.test(t)) return 'breath';
  if (/scale|slide|siren|glide|tonleiter/.test(t)) return 'scale';
  if (/trill|sovte|straw|lip|hum/.test(t) && !/cool/.test(t)) return 'trill';
  if (/pitch|note|tone|match/.test(t)) return 'pitch';
  if (/reson|dog|bright|dark|larynx|twang/.test(t)) return 'resonance';
  if (/cool|warm.?down|relax/.test(t)) return 'calm';
  if (/read|phrase|speak|talk|sentence/.test(t)) return 'speech';
  return 'other';
};

export const ExerciseBadge: React.FC<{ title: string; icon?: string; size?: 'sm' | 'md' }> = ({
  title,
  icon,
  size,
}) => {
  const k = kindById(icon ?? guessKind(title));
  return <Badge glyph={k.glyph} color={k.color} size={size} />;
};

export const exerciseColor = (b: { title: string; icon?: string }) =>
  kindById(b.icon ?? guessKind(b.title)).color;

// A routine at a glance: each exercise's share of the time, in its colour. The session's progress bar uses the same colours.
export const RoutineBar: React.FC<{
  blocks: { id: string; title: string; icon?: string; duration: number }[];
  className?: string;
}> = ({ blocks, className = '' }) => (
  <div className={`flex gap-1 h-2 ${className}`} aria-hidden="true">
    {blocks.map(b => (
      <span
        key={b.id}
        title={b.title}
        className="rounded-full min-w-2"
        style={{ flexGrow: b.duration || 120, flexBasis: 0, background: exerciseColor(b) }}
      />
    ))}
  </div>
);

// The badge as a button: opens a grid of kinds, plus Automatic (go back to guessing from the title)
export const IconPicker: React.FC<{
  title: string;
  icon?: string;
  onChange: (icon: string | undefined) => void;
}> = ({ title, icon, onChange }) => {
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const pick = (v: string | undefined) => {
    onChange(v);
    setOpen(false);
  };
  const current = icon ?? guessKind(title);
  return (
    <>
      <button
        ref={trigger}
        onClick={() => setOpen(o => !o)}
        aria-expanded={open}
        aria-label={`Icon: ${kindById(current).label}. Change`}
        title="Change icon"
        className="rounded-full transition-transform duration-150 hover:scale-105 active:scale-95"
      >
        <ExerciseBadge title={title} icon={icon} />
      </button>
      <Popover
        open={open}
        onClose={() => setOpen(false)}
        anchor={trigger}
        align="start"
        label="Exercise icon"
      >
        <div className="w-[19rem]">
          <p className="text-[15px] font-bold mb-3">Icon</p>
          <div role="radiogroup" aria-label="Exercise icon" className="grid grid-cols-3 gap-1.5">
            {EXERCISE_KINDS.map(k => {
              const on = icon === k.id;
              return (
                <button
                  key={k.id}
                  role="radio"
                  aria-checked={on}
                  onClick={() => pick(k.id)}
                  className={`flex flex-col items-center gap-1.5 px-1 py-2.5 rounded-2xl text-[12px] font-medium transition-colors ${on ? 'bg-primary/[0.14] text-primary' : 'hover:bg-text/[0.06]'}`}
                >
                  <Badge glyph={k.glyph} color={k.color} />
                  <span className="text-center leading-tight">{k.label}</span>
                </button>
              );
            })}
          </div>
          <button
            role="radio"
            aria-checked={!icon}
            onClick={() => pick(undefined)}
            className={`mt-2 w-full h-9 rounded-full text-[13px] font-semibold transition-colors ${!icon ? 'bg-primary/[0.14] text-primary' : 'bg-text/[0.06] hover:bg-text/[0.1]'}`}
          >
            Automatic, from the name
          </button>
        </div>
      </Popover>
    </>
  );
};

// Settings groups, by their id
const GROUP: Record<string, [Glyph, string]> = {
  appearance: [G.palette, COLORS.pink],
  training: [G.target, COLORS.green],
  background: [G.bell, COLORS.orange],
  microphone: [G.voice, COLORS.blue],
  data: [G.chart, COLORS.purple],
  backup: [G.archive, COLORS.teal],
  updates: [G.update, COLORS.indigo],
  reset: [G.reset, COLORS.red],
};
export const GroupBadge: React.FC<{ id?: string }> = ({ id }) => {
  const g = id ? GROUP[id] : undefined;
  return g ? <Badge glyph={g[0]} color={g[1]} size="sm" /> : null;
};
