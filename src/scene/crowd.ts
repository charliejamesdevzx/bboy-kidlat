import { BufferAttribute, BufferGeometry } from 'three';
import { createRng } from '../engine/rng';
import type { Painted } from './art';

/** Rows above the balustrade in the painted crowd strip. */
const PEOPLE = 206;

/**
 * Cuts the painted crowd into one quad per spectator so each can hop alone. The cuts fall where the
 * picture is emptiest (between people), so nobody is torn in half. Per column: aCol = (phase, height, phone uv).
 */
export function crowdColumns(art: HTMLCanvasElement, width: number, height: number): BufferGeometry {
  const { width: cw, height: ch } = art;
  const data = art.getContext('2d')!.getImageData(0, 0, cw, PEOPLE).data;
  const solid = (x: number, y: number): boolean => data[(y * cw + x) * 4 + 3]! > 60;
  const cover = Array.from({ length: cw }, (_, x) => { let n = 0; for (let y = 0; y < PEOPLE; y++) if (solid(x, y)) n++; return n; });
  const cuts = [0];
  while (cuts.at(-1)! < cw) {
    const from = cuts.at(-1)!;
    let best = from + 36;
    for (let x = best + 1; x <= from + 92; x++) if ((cover[x] ?? 0) < (cover[best] ?? 0)) best = x;
    cuts.push(Math.min(cw, best));
  }
  const rng = createRng(88);
  const pos: number[] = []; const uv: number[] = []; const col: number[] = []; const idx: number[] = [];
  let beat: number[] = [];
  for (let i = 0; i < cuts.length - 1; i++) {
    const a = cuts[i]!; const b = cuts[i + 1]!;
    // The tallest painted point near the middle is where a raised phone goes.
    let top = PEOPLE; let px = (a + b) / 2;
    for (let x = a + 8; x < b - 8; x += 2) for (let y = 0; y < top; y++) if (solid(x, y)) { top = y; px = x; break; }
    // Where an arm or a torotot crosses the cut, the neighbours hop as one so it stays attached.
    if (i === 0 || cover[a]! <= 8) beat = [rng(), rng()];
    const info = [...beat, top < PEOPLE ? px / cw : -1, 1 - (top - 7) / ch];
    const v = pos.length / 3;
    for (const [x, t] of [[a, 0], [b, 0], [b, 1], [a, 1]] as const) {
      pos.push((x / cw - 0.5) * width, (t - 0.5) * height, 0); uv.push(x / cw, t); col.push(...info);
    }
    idx.push(v, v + 1, v + 2, v, v + 2, v + 3);
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  geo.setAttribute('aCol', new BufferAttribute(new Float32Array(col), 4));
  geo.setIndex(idx);
  return geo;
}

/** A string of small lamps from the banca's mast to its bow and stern. White, so the sky can tint it. */
export function stringBanca(art: Painted): Painted {
  const a = art.albedo.getContext('2d')!; const g = art.glow.getContext('2d')!;
  const dot = (c: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string): void => { c.fillStyle = fill; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
  for (const [x, y] of [[34, 108], [486, 100]] as const) {
    for (let i = 1; i < 10; i++) {
      const t = i / 10; const px = 240 + (x - 240) * t; const py = 32 + (y - 32) * t + 30 * t * (1 - t);
      dot(a, px, py, 6, '#3a2a14'); dot(g, px, py, 6, '#ffd596');
    }
  }
  return art;
}
