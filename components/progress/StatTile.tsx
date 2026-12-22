import React from 'react';
import { CountUp } from '../Lively';

// A big number with its label and a small chart
export const StatTile: React.FC<{
  label: string;
  value: number | string;
  unit?: string;
  note?: string;
  chart?: React.ReactNode;
}> = ({ label, value, unit, note, chart }) => (
  <div className="glass rounded-3xl px-5 py-4 flex items-end justify-between gap-4">
    <div className="min-w-0">
      <p className="text-[13px] font-semibold text-text-muted">{label}</p>
      <p className="mt-1.5 flex items-baseline gap-1.5">
        <span className="font-mono tabular-nums text-[32px] font-bold tracking-[-0.03em] leading-none">
          {typeof value === 'number' ? <CountUp value={value} /> : value}
        </span>
        {unit && <span className="text-[14px] font-medium text-text-muted">{unit}</span>}
      </p>
      {note && <p className="mt-1.5 text-[12.5px] text-text-muted truncate">{note}</p>}
    </div>
    {chart && <div className="shrink-0 hidden 2xl:block pb-1">{chart}</div>}
  </div>
);
