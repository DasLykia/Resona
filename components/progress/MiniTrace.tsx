import React from 'react';
import type { PitchDataPoint, PitchRange } from '../../types';
import { bucketPitch } from '../../services/pitchStats';

const N = 70;
const H = 28;
// Long sessions hold tens of thousands of samples; each is reduced once and kept while the session is
const cache = new WeakMap<PitchDataPoint[], (number | null)[]>();
const bucketsOf = (data: PitchDataPoint[]) => {
  let b = cache.get(data);
  if (!b)
    cache.set(data, (b = bucketPitch(data, Math.max(1, data[data.length - 1]?.time ?? 1), N)));
  return b;
};

// A session's pitch as a small line over its target range, for list rows
export const MiniTrace: React.FC<{
  data?: PitchDataPoint[];
  range: PitchRange;
  className?: string;
}> = ({ data, range, className = '' }) => {
  const points = data?.length ? bucketsOf(data) : [];
  const lo = Math.log(range.low / 1.15);
  const hi = Math.log(range.high * 1.15);
  const y = (hz: number) =>
    H - 2 - Math.min(1, Math.max(0, (Math.log(hz) - lo) / (hi - lo))) * (H - 4);
  let pen = false;
  const d = points
    .map((hz, i) => {
      if (hz === null) {
        pen = false;
        return '';
      }
      const p = `${pen ? 'L' : 'M'}${i} ${y(hz).toFixed(1)}${pen ? '' : 'h0'}`; // h0: a lone bucket still shows as a dot
      pen = true;
      return p;
    })
    .join('');
  return (
    <svg
      viewBox={`0 0 ${N - 1} ${H}`}
      preserveAspectRatio="none"
      className={`w-full overflow-visible ${className}`}
      style={{ height: H }}
      aria-hidden="true"
    >
      <rect
        x={0}
        width={N - 1}
        y={y(range.high)}
        height={y(range.low) - y(range.high)}
        className="fill-primary/[0.09]"
      />
      <path
        d={d}
        fill="none"
        className="stroke-primary"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
};
