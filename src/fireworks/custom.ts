import { KIND, type Kind } from '../engine/particle';
import type { BoomKind } from '../audio';
import { C, fromHex } from './palette';
import { PATTERN_NAMES, type PatternName } from './patterns';
import type { Effect } from './effects';

/** A player-designed firework. Every field is bounded: see share/codec.ts. */
export interface LabConfig {
  name: string; c1: string; c2: string; pattern: PatternName; shape: keyof typeof KIND;
  density: number; trail: number; glow: number; secs: number; sound: BoomKind;
}
export const LAB_SOUNDS: readonly BoomKind[] = ['peony', 'heavy', 'willow', 'ring', 'digital', 'thunder', 'chime', 'pop', 'crackle', 'soft'];
export const LAB_SHAPES = Object.keys(KIND) as (keyof typeof KIND)[];
export { PATTERN_NAMES };

export const DEFAULT_LAB: LabConfig = { name: 'Ang Akin', c1: '#ffc23c', c2: '#2f7bff', pattern: 'galaxy', shape: 'spark', density: 0.6, trail: 0.4, glow: 0.55, secs: 3, sound: 'peony' };

export const customEffect = (c: LabConfig): Effect => (fx, p) => {
  const a = fromHex(c.c1, 1.1 + c.glow * 1.3);
  const b = fromHex(c.c2, 1.1 + c.glow * 1.3);
  fx.boom(p, c.sound, 1.3, a);
  fx.burst(p, c.pattern, 27, 90 + c.density * 560, (i) => ({
    life: c.secs, lifeVar: 0.18, size: 0.38 + c.glow * 0.4, a: i % 3 === 2 ? b : a, b, trail: c.trail * 1.2, drag: c.pattern === 'willow' ? 1 : 2,
    gravity: c.pattern === 'willow' ? 5 : 2.4, hold: c.secs * 0.3, twinkle: 0.35, kind: KIND[c.shape] as Kind, spin: c.pattern === 'galaxy' || c.pattern === 'spiral' ? 0.5 : 0,
  }));
  if (c.glow > 0.6) fx.shockwave(p, 32, b);
  fx.after(c.secs * 0.55, () => fx.text(p, c.name.toUpperCase(), 6, { life: 2, size: 1, a: [C.white[0] * 0.6, C.white[1] * 0.6, C.white[2] * 0.6], drag: 6, gravity: 4, hold: 1.2 }));
};
