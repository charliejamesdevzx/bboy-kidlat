import type { Field } from './field';
import type { ParticleSink, RGB, Vec3 } from './particle';

/** What a firework can do to the world. Implemented by the WebGL stage and the Canvas 2D fallback. */
export interface FxHost extends ParticleSink {
  /** Bends everything in the sky, for the few effects that need it. Absent in tests and thumbnails. */
  readonly field?: Field;
  /** Half the visible width at the plane where fireworks burst. */
  readonly halfW: number;
  /** Highest comfortable burst height. */
  readonly topY: number;
  readonly density: number;
  flash(p: Vec3, color: RGB, power: number, decay: number): void;
  smoke(p: Vec3, radius: number, density: number): void;
  shake(amount: number): void;
  glitch(amount: number, seconds: number): void;
}

export const BURST_Z = -30;
