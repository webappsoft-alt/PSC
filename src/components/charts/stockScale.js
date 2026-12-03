/**
 * Price series → change-in-% on a round 5-label axis (Figma Y value: 0% ·
 * 10% · 20% · 30% · 40%), resampled to N points normalised 0..1 inside that
 * axis (0 = bottom label, 1 = top label) so two ranges can morph point by
 * point. Same scale as the company profile stock section.
 */
export const N = 64;

// round steps (× 10ⁿ), smallest first
const NICE = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8];
const nextNice = (step) => {
  const mag = 10 ** Math.floor(Math.log10(step) + 1e-9);
  const m = step / mag;
  const i = NICE.findIndex((n) => n > m + 1e-9);
  return i === -1 ? 10 * mag : NICE[i] * mag;
};
const firstNice = (span) => {
  const raw = Math.max(span, 0.0001) / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  return [...NICE, 10].map((m) => m * mag).find((m) => m >= raw - 1e-9);
};

export const resampleStock = (points) => {
  if (!points?.length) return { ys: new Array(N).fill(0.5), lo: 0, hi: 1, step: 0.25, pcts: [] };
  const base = points[0].v || 1;
  const pcts = points.map((p) => ((p.v - base) / base) * 100);
  const min = Math.min(...pcts);
  const max = Math.max(...pcts);
  let step = firstNice(max - min);
  let lo = Math.floor(min / step + 1e-9) * step;
  while (lo + 4 * step < max - 1e-9) {
    step = nextNice(step);
    lo = Math.floor(min / step + 1e-9) * step;
  }
  const hi = lo + 4 * step;
  const ys = [];
  for (let i = 0; i < N; i++) {
    const pos = (i / (N - 1)) * (pcts.length - 1);
    const a = Math.floor(pos);
    const b = Math.min(pcts.length - 1, a + 1);
    const v = pcts[a] + (pcts[b] - pcts[a]) * (pos - a);
    ys.push((v - lo) / (hi - lo));
  }
  return { ys, lo, hi, step, pcts };
};

/** the 5 axis labels, top → bottom ("40%" … "0%") */
export const stockAxisLabels = (shape) => {
  const digits =
    [0, 1, 2, 3].find((d) => Math.abs(Math.round(shape.step * 10 ** d) - shape.step * 10 ** d) < 1e-6) ?? 2;
  return [4, 3, 2, 1, 0].map((k) => {
    const n = Number((shape.lo + shape.step * k).toFixed(digits));
    return `${n === 0 ? 0 : n}%`;
  });
};
