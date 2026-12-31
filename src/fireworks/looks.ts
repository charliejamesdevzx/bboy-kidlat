import { KIND, type RGB, type Style } from '../engine/particle';
import { C, scale } from './palette';

/* Reusable particle looks, shared by every firework. */
export const petal = (a: RGB, b: RGB, o: Partial<Style> = {}): Style => ({ life: 2.5, lifeVar: 0.18, size: 0.5, a, b, trail: 0.42, drag: 1.5, gravity: 3.2, hold: 0.25, ...o });
export const willow = (a: RGB, o: Partial<Style> = {}): Style => ({ life: 4.2, lifeVar: 0.25, size: 0.42, a, b: C.ember, trail: 1.05, drag: 1.0, gravity: 4.6, hold: 0.3, twinkle: 0.55, ...o });
export const glyph = (a: RGB, o: Partial<Style> = {}): Style => ({ life: 2.7, lifeVar: 0.1, size: 1, a: scale(a, 0.62), b: scale(a, 0.42), drag: 6, gravity: 5, hold: 1.7, twinkle: 0.18, ...o });
export const glit = (a: RGB, o: Partial<Style> = {}): Style => ({ life: 2.8, lifeVar: 0.4, size: 0.55, a, b: C.gold, drag: 1.4, gravity: 2.6, twinkle: 1, kind: KIND.spark, ...o });
