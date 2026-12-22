import React, { useEffect, useRef, useState } from 'react';
import type { PitchDataPoint, PitchRange } from '../../types';
import { gridLines } from '../progress/PitchTrace';
import { rangeCenter } from '../../services/pitchStats';

const WINDOW_MS = 20000;
// Outside this it's a detection error, not a voice
const HZ_MIN = 60;
const HZ_MAX = 600;

type Status = 'listening' | 'in' | 'below' | 'above';

// Resolve a CSS colour token to something canvas understands
const resolveColor = (probe: HTMLElement, token: string) => {
  probe.style.color = `var(${token})`;
  return getComputedStyle(probe).color;
};

interface LivePitchProps {
  dataRef: React.MutableRefObject<PitchDataPoint[]>;
  range: PitchRange;
  aside?: React.ReactNode;
}

export const LivePitch: React.FC<LivePitchProps> = ({ dataRef, range, aside }) => {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const probe = useRef<HTMLSpanElement>(null);
  const [readout, setReadout] = useState<{ hz: number | null; status: Status }>({
    hz: null,
    status: 'listening',
  });
  const rangeRef = useRef(range);
  rangeRef.current = range;

  useEffect(() => {
    const canvasEl = canvas.current!;
    const wrapEl = wrap.current!;
    const probeEl = probe.current!;
    const ctx = canvasEl.getContext('2d')!;
    let raf = 0;
    let lastReadout = 0;
    let scaleLow = 0;
    let scaleHigh = 0;
    let colors = { primary: '', ink: '', muted: '', line: '', band: '' };
    let lastColors = 0;

    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      canvasEl.width = Math.round(wrapEl.clientWidth * dpr);
      canvasEl.height = Math.round(wrapEl.clientHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const ro = new ResizeObserver(resize);
    ro.observe(wrapEl);
    resize();

    const draw = (now: number) => {
      const width = wrapEl.clientWidth;
      const height = wrapEl.clientHeight;
      const padLeft = 44;
      const padRight = 16;
      const padTop = 12;
      const padBottom = 12;
      const plotWidth = width - padLeft - padRight;
      const plotHeight = height - padTop - padBottom;

      if (now - lastColors > 500) {
        colors = {
          primary: resolveColor(probeEl, '--col-primary'),
          ink: resolveColor(probeEl, '--text-main'),
          muted: resolveColor(probeEl, '--text-muted'),
          line: resolveColor(probeEl, '--border-color'),
          band: resolveColor(probeEl, '--col-primary'),
        };
        lastColors = now;
      }

      const r = rangeRef.current;
      const data = dataRef.current;
      const tEnd = data.length ? data[data.length - 1].time : 0;
      const tStart = tEnd - WINDOW_MS;
      const x = (t: number) => padLeft + ((t - tStart) / WINDOW_MS) * plotWidth;

      // The scale zooms to your range with some room, and glides wider when your voice leaves it, so the line is never off the chart
      let lowest = r.low / 1.3;
      let highest = r.high * 1.3;
      for (let k = data.length - 1; k >= 0 && data[k].time >= tStart; k--) {
        const hz = data[k].pitch;
        if (hz >= HZ_MIN && hz <= HZ_MAX) {
          lowest = Math.min(lowest, hz / 1.08);
          highest = Math.max(highest, hz * 1.08);
        }
      }
      const ease = scaleHigh ? 0.08 : 1;
      scaleLow += (Math.log(lowest) - scaleLow) * ease;
      scaleHigh += (Math.log(highest) - scaleHigh) * ease;
      const y = (hz: number) =>
        padTop + plotHeight - ((Math.log(hz) - scaleLow) / (scaleHigh - scaleLow)) * plotHeight;

      ctx.clearRect(0, 0, width, height);

      // grid + labels
      ctx.font = '13px Geist, sans-serif';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'right';
      for (const t of gridLines(Math.exp(scaleLow), Math.exp(scaleHigh), y, 36)) {
        ctx.strokeStyle = colors.line;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(padLeft, Math.round(y(t)) + 0.5);
        ctx.lineTo(width - padRight, Math.round(y(t)) + 0.5);
        ctx.stroke();
        ctx.fillStyle = colors.muted;
        ctx.fillText(String(t), padLeft - 10, y(t));
      }

      // the range band, brighter while the newest sample is inside it
      const head = data[data.length - 1];
      const headIn =
        !!head && head.pitch >= r.low && head.pitch <= r.high && tEnd - head.time < 300;
      const bandTop = y(r.high);
      const bandBottom = y(r.low);
      ctx.globalAlpha = headIn ? 0.22 : 0.1;
      ctx.fillStyle = colors.band;
      ctx.fillRect(padLeft, bandTop, plotWidth, bandBottom - bandTop);
      ctx.globalAlpha = 0.5;
      ctx.strokeStyle = colors.band;
      ctx.beginPath();
      ctx.moveTo(padLeft, Math.round(bandTop) + 0.5);
      ctx.lineTo(width - padRight, Math.round(bandTop) + 0.5);
      ctx.moveTo(padLeft, Math.round(bandBottom) + 0.5);
      ctx.lineTo(width - padRight, Math.round(bandBottom) + 0.5);
      ctx.stroke();
      ctx.globalAlpha = 1;

      // trace: walk back from the newest sample; break on silence or big jumps
      let i = Math.max(0, data.length - 1); // no samples yet when the mic check is skipped
      while (i > 0 && data[i - 1].time >= tStart) i--;
      ctx.lineWidth = 2.25;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      let prev: PitchDataPoint | null = null;
      for (; i < data.length; i++) {
        const pt = data[i];
        if (pt.pitch < HZ_MIN || pt.pitch > HZ_MAX) {
          prev = null;
          continue;
        }
        if (
          prev &&
          Math.abs(12 * Math.log2(pt.pitch / prev.pitch)) < 4 &&
          pt.time - prev.time < 200
        ) {
          const inBand = pt.pitch >= r.low && pt.pitch <= r.high;
          // In range: thick accent line. Outside: thin grey, so the difference reads at a glance while speaking.
          ctx.strokeStyle = inBand ? colors.primary : colors.muted;
          ctx.lineWidth = inBand ? 3.25 : 1.75;
          ctx.globalAlpha = inBand ? 1 : 0.7;
          ctx.beginPath();
          ctx.moveTo(x(prev.time), y(prev.pitch));
          ctx.lineTo(x(pt.time), y(pt.pitch));
          ctx.stroke();
        }
        prev = pt;
      }
      ctx.globalAlpha = 1;

      // readout ~8 times a second: median of recent voiced samples
      if (now - lastReadout > 120) {
        lastReadout = now;
        const recent: number[] = [];
        for (let k = data.length - 1; k >= 0 && data[k].time > tEnd - 300; k--)
          if (data[k].pitch > 0) recent.push(data[k].pitch);
        if (recent.length < 2)
          setReadout(o => (o.status === 'listening' ? o : { hz: null, status: 'listening' }));
        else {
          recent.sort((a, b) => a - b);
          const hz = Math.round(recent[Math.floor(recent.length / 2)]);
          const status: Status = hz < r.low ? 'below' : hz > r.high ? 'above' : 'in';
          setReadout({ hz, status });
        }
      }

      // head dot on the newest voiced sample
      const last = data[data.length - 1];
      if (last && last.pitch >= HZ_MIN && last.pitch <= HZ_MAX) {
        const inBand = last.pitch >= r.low && last.pitch <= r.high;
        ctx.fillStyle = inBand ? colors.primary : colors.muted;
        ctx.beginPath();
        ctx.arc(x(last.time), y(last.pitch), inBand ? 5 : 4, 0, Math.PI * 2);
        ctx.fill();
        if (inBand) {
          ctx.globalAlpha = 0.3;
          ctx.lineWidth = 2;
          ctx.strokeStyle = colors.primary;
          ctx.beginPath();
          ctx.arc(x(last.time), y(last.pitch), 10, 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
      }

      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [dataRef]);

  const statusText = {
    listening: 'Listening',
    in: 'In range',
    below: 'Below range',
    above: 'Above range',
  }[readout.status];

  return (
    <div className="relative h-full flex flex-col">
      <span ref={probe} className="hidden" />
      <div className="flex items-end justify-between gap-6 pb-3">
        <div className="flex items-baseline gap-3">
          <span
            className={`font-mono tabular-nums inline-block min-w-[1.9em] font-bold text-[48px] 2xl:text-[72px] leading-none tracking-[-0.04em] transition-colors duration-150 ${readout.status === 'in' ? 'text-primary' : 'text-text'}`}
          >
            {readout.hz ?? '–––'}
          </span>
          <span className="text-[15px] 2xl:text-[20px] text-text-muted">Hz</span>
          <span
            className={`ml-2 text-[24px] 2xl:text-[36px] font-semibold tracking-[-0.02em] transition-colors duration-150 ${
              readout.status === 'in'
                ? 'text-primary'
                : readout.status === 'listening'
                  ? 'text-text-muted'
                  : 'text-text'
            }`}
          >
            {statusText}
          </span>
        </div>
        <div className="flex items-center gap-4">
          {aside}
          <RefTone hz={rangeCenter(range)} />
        </div>
      </div>
      <div ref={wrap} className="relative flex-1 min-h-0">
        <canvas ref={canvas} className="absolute inset-0 w-full h-full" />
      </div>
    </div>
  );
};

// Press and hold to hear the middle of the target range
const RefTone: React.FC<{ hz: number }> = ({ hz }) => {
  const ctxRef = useRef<AudioContext | null>(null);
  const node = useRef<{ osc: OscillatorNode; gain: GainNode } | null>(null);
  const [on, setOn] = useState(false);

  const start = () => {
    if (node.current) return;
    const ctx = ctxRef.current ?? (ctxRef.current = new AudioContext());
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = hz;
    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.25, ctx.currentTime + 0.04);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    node.current = { osc, gain };
    setOn(true);
  };
  const stop = () => {
    const n = node.current;
    const ctx = ctxRef.current;
    if (!n || !ctx) return;
    n.gain.gain.cancelScheduledValues(ctx.currentTime);
    n.gain.gain.setValueAtTime(n.gain.gain.value, ctx.currentTime);
    n.gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.05);
    n.osc.stop(ctx.currentTime + 0.06);
    node.current = null;
    setOn(false);
  };
  useEffect(
    () => () => {
      stop();
      ctxRef.current?.close();
    },
    [],
  );
  // Hold R anywhere in the session (not while typing) to hear the tone
  const live = useRef({ start, stop });
  live.current = { start, stop };
  useEffect(() => {
    const typing = (e: KeyboardEvent) =>
      e.target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
    const down = (e: KeyboardEvent) => {
      if ((e.key === 'r' || e.key === 'R') && !e.repeat && !typing(e)) live.current.start();
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === 'r' || e.key === 'R') live.current.stop();
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  return (
    <button
      onPointerDown={start}
      onPointerUp={stop}
      onPointerLeave={stop}
      onKeyDown={e => {
        if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
          e.preventDefault();
          start();
        }
      }}
      onKeyUp={e => {
        if (e.key === ' ' || e.key === 'Enter') stop();
      }}
      onBlur={stop}
      title="Hold, or hold R"
      className={`h-9 px-4 rounded-full text-[13px] font-semibold transition-colors ${on ? 'bg-primary text-on-primary' : 'bg-primary/[0.13] text-primary hover:bg-primary/[0.2]'}`}
    >
      {on ? (
        <>
          Playing <span className="font-mono tabular-nums">{hz}</span> Hz
        </>
      ) : (
        'Hold for reference tone'
      )}
    </button>
  );
};
