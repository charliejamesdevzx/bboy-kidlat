import type { Rng } from '../engine/rng';

/** Unit-ish direction for particle `i` of `n`. Pure functions, shared by the engine, the Lab and the thumbnails. */
export type Pattern = (i: number, n: number, r: Rng) => [number, number, number];

const GA = Math.PI * (3 - Math.sqrt(5));
const TAU = Math.PI * 2;

const sphere: Pattern = (i, n) => {
  const y = 1 - (2 * (i + 0.5)) / n;
  const s = Math.sqrt(1 - y * y);
  return [Math.cos(i * GA) * s, y, Math.sin(i * GA) * s];
};
const polar = (a: number, r: number, z = 0): [number, number, number] => [Math.cos(a) * r, Math.sin(a) * r, z];

export const PATTERNS = {
  chrysanthemum: (i, n, r) => { const k = 0.94 + r() * 0.1; const [x, y, z] = sphere(i, n, r); return [x * k, y * k, z * k]; },
  /** Leaves the middle empty, so words can be read inside it. */
  corona: (_i, _n, r) => polar(r() * TAU, 0.72 + r() * 0.34, (r() - 0.5) * 0.5),
  willow: (i, n, r) => { const k = 0.45 + r() * 0.55; const [x, y, z] = sphere(i, n, r); return [x * k, y * k * 0.8 + 0.18, z * k]; },
  palm: (i, n, r) => { const arm = i % 9; const k = 0.35 + 0.65 * (Math.floor(i / 9) / Math.ceil(n / 9)); const [x, y, z] = polar(Math.PI * (0.04 + (arm / 8) * 0.92), k, (r() - 0.5) * 0.12); return [x + (r() - 0.5) * 0.05, y + (r() - 0.5) * 0.05, z]; },
  ring: (i, n) => polar((i / n) * TAU, 1),
  saturn: (i, n, r) => { if (i % 3) return sphere(i, n, r).map((v) => v * 0.55) as [number, number, number]; const a = (i / n) * TAU; return [Math.cos(a) * 1.15, Math.sin(a) * 0.3 + Math.cos(a) * 0.25, Math.sin(a)]; },
  heart: (i, n) => { const t = (i / n) * TAU; return [(16 * Math.sin(t) ** 3) / 17, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 17 + 0.1, 0]; },
  star: (i, n) => { const s = (i / n) * 10; const e = Math.floor(s); const f = s - e; const p = (q: number): [number, number, number] => polar((q * Math.PI) / 5 + Math.PI / 2, q % 2 ? 0.42 : 1); const a = p(e); const b = p(e + 1); return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, 0]; },
  spiral: (i, n) => { const arm = i % 4; const t = i / n; return polar(arm * (TAU / 4) + t * 5.2, 0.12 + 0.88 * t); },
  galaxy: (i, n, r) => { const arm = i % 2; const t = Math.sqrt(i / n); const a = arm * Math.PI + t * 7 + (r() - 0.5) * 0.5; return [Math.cos(a) * t * 1.15, Math.sin(a) * t * 0.62 + (r() - 0.5) * 0.06, Math.sin(a) * t * 0.6]; },
  butterfly: (i, n) => { const t = (i / n) * TAU * 2; const k = (Math.exp(Math.sin(t)) - 2 * Math.cos(4 * t) + Math.sin((2 * t - Math.PI) / 24) ** 5) / 3.6; return [Math.cos(t) * k, Math.sin(t) * k - 0.1, 0]; },
  sun: (i, n, r) => { if (i < n * 0.3) return polar((i / (n * 0.3)) * TAU, 0.36); const ray = i % 8; const off = ((i % 24) / 8 - 1) * 0.10; const k = 0.48 + 0.52 * r(); const a = (ray / 8) * TAU + Math.PI / 8 * 0; return polar(a + (Math.round(off * 10) / 10) * (1.25 - k), k); },
  rose: (i, n) => { const t = (i / n) * TAU; return polar(t, Math.abs(Math.cos(2.5 * t)) * 0.95 + 0.05); },
  crossette: (i, n, r) => { const arm = i % 12; const k = 0.6 + 0.4 * (i / n); return sphere(arm, 12, r).map((v) => v * k) as [number, number, number]; },
  pixel: (i, n) => { const s = Math.ceil(Math.sqrt(n)); return [((i % s) / (s - 1)) * 2 - 1, (Math.floor(i / s) / (s - 1)) * 2 - 1, 0]; },
} satisfies Record<string, Pattern>;

export type PatternName = keyof typeof PATTERNS;
export const PATTERN_NAMES = Object.keys(PATTERNS) as PatternName[];
