import type { RGB } from '../engine/particle';

/** Linear, slightly over-bright colours: the bloom pass turns the excess into glow. */
export const C = {
  gold: [1.5, 0.86, 0.10], amber: [1.6, 0.42, 0.06], white: [1.15, 1.1, 1.0], blue: [0.10, 0.36, 1.9], ice: [0.4, 0.85, 1.7],
  red: [1.7, 0.09, 0.07], purple: [0.72, 0.20, 1.7], green: [0.12, 1.3, 0.34], pink: [1.7, 0.24, 0.80], cyan: [0.10, 1.05, 1.5],
  ember: [0.8, 0.24, 0.02], silver: [0.75, 0.85, 1.05], lime: [0.65, 1.4, 0.12], dim: [0.10, 0.10, 0.16],
  /** Kin: the deep charcoal gold of a Japanese willow. */
  kin: [1.5, 0.72, 0.05], rose: [1.6, 0.30, 0.52], violet: [0.95, 0.28, 1.6], turq: [0.08, 1.25, 1.05], champagne: [1.35, 0.95, 0.52],
} satisfies Record<string, RGB>;

export function hue(h: number, gain = 1.45): RGB {
  const f = (o: number): number => Math.min(1, Math.max(0, Math.abs(((h * 6 + o) % 6) - 3) - 1)) ** 1.6 * gain + 0.04;
  return [f(0), f(4), f(2)];
}

export const scale = (c: RGB, k: number): RGB => [c[0] * k, c[1] * k, c[2] * k];
export const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** #rrggbb to linear HDR. */
export function fromHex(hex: string, gain = 1.6): RGB {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number): number => (v / 255) ** 2.2 * gain;
  return [f((n >> 16) & 255), f((n >> 8) & 255), f(n & 255)];
}
