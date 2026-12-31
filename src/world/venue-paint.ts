import { createRng } from '../engine/rng';
import { Pen } from './pen';

/** Paints one layer of a skyline map. */
export function paint(draw: (p: Pen) => void, w: number, h: number, halfW: number, height: number, seed: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  if (g) draw(new Pen(g, halfW, height, createRng(seed)));
  return c;
}
