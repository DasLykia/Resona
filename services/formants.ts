// Formants are the frequencies the mouth and throat amplify. Linear prediction (LPC) models the voice as a buzz
// sent through a tube, and the tube's resonances are the formants.

const ANALYSIS_RATE = 12000; // Hz; the first five formants of a grown-up lie below half of this
const ORDER = 12; // two for each formant, and two for the overall slope
const MAX_BANDWIDTH = 500; // Hz; wider "resonances" only describe the slope of the spectrum

// Low-pass and thin out to about ANALYSIS_RATE. A windowed sinc, evaluated only where a sample is needed.
const downsample = (input: ArrayLike<number>, rate: number) => {
  const step = rate / ANALYSIS_RATE;
  const cutoff = 0.46 / step;
  const half = Math.ceil(8 * step);
  const output = new Float64Array(Math.max(0, Math.floor((input.length - 2 * half) / step)));
  for (let i = 0; i < output.length; i++) {
    const centre = half + i * step;
    let sum = 0;
    for (let k = Math.ceil(centre - half); k <= centre + half; k++) {
      const x = k - centre;
      const sinc = x === 0 ? 2 * cutoff : Math.sin(2 * Math.PI * cutoff * x) / (Math.PI * x);
      sum += (input[k] ?? 0) * sinc * (0.5 + 0.5 * Math.cos((Math.PI * x) / half));
    }
    output[i] = sum;
  }
  return output;
};

// Coefficients a[1..order] of the predictor, by Levinson-Durbin; null for silence
const predictor = (x: Float64Array, order = ORDER): number[] | null => {
  const n = x.length;
  const frame = new Float64Array(n);
  for (let i = 1; i < n; i++) {
    const window = 0.54 - 0.46 * Math.cos((2 * Math.PI * i) / (n - 1));
    frame[i] = (x[i] - 0.97 * x[i - 1]) * window; // lifts the treble, which a voice has little of
  }
  const r = Array.from({ length: order + 1 }, (_, lag) => {
    let sum = 0;
    for (let i = lag; i < n; i++) sum += frame[i] * frame[i - lag];
    return sum;
  });
  if (r[0] <= 0) return null;
  const a = new Array<number>(order + 1).fill(0);
  a[0] = 1;
  let error = r[0] * (1 + 1e-9);
  for (let i = 1; i <= order; i++) {
    let sum = r[i];
    for (let j = 1; j < i; j++) sum += a[j] * r[i - j];
    const k = -sum / error;
    const previous = a.slice();
    for (let j = 1; j < i; j++) a[j] = previous[j] + k * previous[i - j];
    a[i] = k;
    error *= 1 - k * k;
    if (error <= 0) return null;
  }
  return a;
};

// All complex roots of a polynomial with leading coefficient 1 (Durand-Kerner)
const polynomialRoots = (a: number[]): [number, number][] => {
  const n = a.length - 1;
  const roots = Array.from({ length: n }, (_, i): [number, number] => {
    const angle = (2 * Math.PI * i) / n + 0.4;
    return [0.9 * Math.cos(angle), 0.9 * Math.sin(angle)];
  });
  for (let round = 0; round < 60; round++) {
    let change = 0;
    for (let i = 0; i < n; i++) {
      const [x, y] = roots[i];
      let [re, im] = [1, 0];
      for (let j = 1; j <= n; j++) [re, im] = [re * x - im * y + a[j], re * y + im * x];
      let [dr, di] = [1, 0];
      for (let j = 0; j < n; j++) {
        if (j === i) continue;
        const u = x - roots[j][0];
        const v = y - roots[j][1];
        [dr, di] = [dr * u - di * v, dr * v + di * u];
      }
      const size = dr * dr + di * di || 1e-30;
      const sx = (re * dr + im * di) / size;
      const sy = (im * dr - re * di) / size;
      roots[i] = [x - sx, y - sy];
      change = Math.max(change, Math.abs(sx) + Math.abs(sy));
    }
    if (change < 1e-7) break;
  }
  return roots;
};

// Formant frequencies in Hz, lowest first
export const formants = (samples: ArrayLike<number>, rate: number): number[] => {
  const a = predictor(downsample(samples, rate));
  if (!a) return [];
  return polynomialRoots(a)
    .filter(([, im]) => im > 0)
    .map(([re, im]) => ({
      frequency: (Math.atan2(im, re) * ANALYSIS_RATE) / (2 * Math.PI),
      bandwidth: (-Math.log(Math.hypot(re, im)) * ANALYSIS_RATE) / Math.PI,
    }))
    .filter(
      f =>
        f.frequency > 150 && f.frequency < ANALYSIS_RATE / 2 - 100 && f.bandwidth < MAX_BANDWIDTH,
    )
    .map(f => f.frequency)
    .sort((x, y) => x - y);
};
