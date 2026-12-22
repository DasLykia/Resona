import React, { useEffect, useRef, useState } from 'react';
import { Popover } from './Popover';

// A small palette, like One UI's colour picker: curated swatches, a hue slider for anything else, and the hex code
const PRESETS = [
  '#3b6cf6',
  '#5b5bd6',
  '#8b5cf6',
  '#c04fd6',
  '#e0478a',
  '#e5484d',
  '#ef6c1a',
  '#e8a317',
  '#3fa34d',
  '#12a594',
  '#0fa3b1',
  '#5b7083',
];

const hexToHue = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  if (d === 0) return 0;
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return Math.round((h * 60 + 360) % 360);
};
// A hue at the saturation and lightness the theme reads well at
const hueToHex = (h: number) => {
  const s = 0.72;
  const l = 0.55;
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
  return (
    '#' +
    [f(0), f(8), f(4)]
      .map(x =>
        Math.round(x * 255)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  );
};
const isHex = (v: string) => /^#[0-9a-f]{6}$/i.test(v);

export const ColorPicker: React.FC<{
  label: string;
  value: string;
  onChange: (hex: string) => void;
}> = ({ label, value, onChange }) => {
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  const pick = (hex: string) => {
    setDraft(hex);
    onChange(hex.toLowerCase());
  };

  return (
    <>
      <button
        ref={trigger}
        onClick={() => setOpen(o => !o)}
        aria-expanded={open}
        aria-label={`${label}: ${value}`}
        className="flex items-center gap-2 h-9 pl-1.5 pr-3.5 rounded-full bg-text/[0.06] hover:bg-text/[0.1] text-[13px] font-medium transition-colors"
      >
        <span
          className="w-6 h-6 rounded-full ring-1 ring-inset ring-black/10"
          style={{ background: value }}
        />
        {label}
      </button>
      <Popover
        open={open}
        onClose={() => setOpen(false)}
        anchor={trigger}
        align="end"
        label={label}
      >
        <div className="w-[17rem]">
          <div className="flex items-center gap-3">
            <span
              className="w-11 h-11 rounded-2xl ring-1 ring-inset ring-black/10"
              style={{ background: value }}
            />
            <div>
              <p className="text-[15px] font-bold">{label}</p>
              <p className="font-mono tabular-nums text-[12.5px] text-text-muted uppercase">
                {value}
              </p>
            </div>
          </div>

          <div
            role="radiogroup"
            aria-label={`${label} presets`}
            className="mt-4 grid grid-cols-6 gap-2.5"
          >
            {PRESETS.map(hex => {
              const on = hex.toLowerCase() === value.toLowerCase();
              return (
                <button
                  key={hex}
                  role="radio"
                  aria-checked={on}
                  aria-label={hex}
                  onClick={() => pick(hex)}
                  className={`relative aspect-square rounded-full transition-transform duration-150 hover:scale-105 active:scale-95 ${on ? 'ring-2 ring-offset-2 ring-offset-[var(--bg-solid)] ring-text' : ''}`}
                  style={{ background: hex }}
                />
              );
            })}
          </div>

          <label className="mt-5 block">
            <span className="block mb-2 text-[12.5px] font-semibold text-text-muted">
              Any colour
            </span>
            <input
              type="range"
              min={0}
              max={359}
              value={hexToHue(value)}
              onChange={e => pick(hueToHex(Number(e.target.value)))}
              aria-label={`${label} hue`}
              className="hue w-full"
            />
          </label>

          <label className="mt-4 flex items-center gap-2">
            <span className="text-[12.5px] font-semibold text-text-muted">Hex</span>
            <input
              value={draft}
              maxLength={7}
              spellCheck={false}
              aria-label={`${label} hex code`}
              onChange={e => {
                const v = e.target.value.startsWith('#') ? e.target.value : `#${e.target.value}`;
                setDraft(v);
                if (isHex(v)) onChange(v.toLowerCase());
              }}
              onBlur={() => setDraft(value)}
              className="flex-1 h-9 rounded-full border border-border bg-text/[0.04] px-3.5 font-mono tabular-nums text-[13px] uppercase outline-none focus:border-primary transition-colors"
            />
          </label>
        </div>
      </Popover>
    </>
  );
};
