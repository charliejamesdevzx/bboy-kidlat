/**
 * More creatures of light, in the manner of creatures.ts but drawn in strokes: one stroke is one
 * particle, so a whole animal costs under 900 emits a second and still has a clean silhouette.
 * Each follows `path(t)`, turning to face the way it is going. `size` is its length in world units.
 */
import type { RGB, Vec3 } from '../engine/particle';
import { v3, type Fx } from './fx';
import { C, mix, scale } from './palette';

export interface CreatureOpts { size: number; col?: RGB; col2?: RGB }

const HZ = 20;
const LIVE = 0.092;
const TAU = Math.PI * 2;
type XY = readonly [number, number];

/** Local drawing space (nose towards +x) placed at `c`, mirrored rather than turned upside down. */
function pen(fx: Fx, c: Vec3, n: Vec3, size: number) {
  const flip = n.x < c.x ? -1 : 1;
  const a = Math.atan2(n.y - c.y, Math.abs(n.x - c.x) + 1e-4) * 0.6;
  const cs = Math.cos(a); const sn = Math.sin(a);
  const at = ([x, y]: XY): Vec3 => v3(c.x + (x * cs - y * sn) * size * flip, c.y + (x * sn + y * cs) * size, c.z);
  return {
    at,
    stroke: (pts: readonly XY[], col: RGB, w = 0.34): void => { for (let i = 1; i < pts.length; i++) fx.line(at(pts[i - 1]!), at(pts[i]!), { life: LIVE, size: w, a: scale(col, 0.62) }); },
    spot: (p: XY, col: RGB, w: number): void => { const q = at(p); fx.host.emit(q.x, q.y, q.z, 0, 0, 0, { life: LIVE, size: w, a: col, drag: 1 }); },
  };
}

/** A cosmic whale: slow tail beats, and every few breaths a spout of stars. */
export function flyWhale(fx: Fx, seconds: number, path: (t: number) => Vec3, o: CreatureOpts): void {
  const { size, col = C.ice, col2 = C.blue } = o;
  fx.animate(seconds, HZ, (t) => {
    const d = pen(fx, path(t), path(t + 0.05), size);
    // One wave runs from the middle to the flukes.
    const w = ([x, y]: XY): XY => { const k = Math.max(0, 0.1 - x) / 0.6; return [x, y + Math.sin(t * 2.2 + x * 5) * 0.085 * k * k]; };
    d.stroke(([[0.5, -0.01], [0.49, 0.05], [0.45, 0.105], [0.37, 0.14], [0.27, 0.156], [0.16, 0.155], [0.04, 0.138], [-0.08, 0.105], [-0.19, 0.063], [-0.34, 0.025]] as const).map(w), col, 0.42);
    d.stroke(([[0.5, -0.01], [0.46, -0.063], [0.38, -0.115], [0.26, -0.152], [0.13, -0.158], [0.01, -0.132], [-0.11, -0.088], [-0.22, -0.042], [-0.34, -0.015]] as const).map(w), col, 0.42);
    d.stroke(([[-0.34, 0.025], [-0.43, 0.085], [-0.52, 0.15], [-0.47, 0.01], [-0.52, -0.13], [-0.43, -0.07], [-0.34, -0.015]] as const).map(w), col, 0.38);
    d.stroke([[0.49, -0.025], [0.36, -0.05], [0.24, -0.02]], C.white, 0.26);
    d.stroke([[0.4, -0.085], [0.22, -0.11], [0.08, -0.1]], col2, 0.26);
    const fin = Math.sin(t * 2.2) * 0.04;
    d.stroke([[0.2, -0.08], [0.08 + fin, -0.25 + fin], [0.04, -0.12]], C.cyan, 0.34);
    d.spot([0.31, 0.02], C.white, 0.85);
    const breath = (t % 3.2) / 3.2;
    if (breath < 0.3) for (const k of [-1, 0, 1]) {
      const v = breath / 0.3;
      d.spot([0.27 + k * 0.11 * v, 0.17 + v * 0.22 - Math.abs(k) * v * v * 0.09], scale(C.white, 1 - v * 0.6), 0.6);
    }
    // A few stars shed from the flukes.
    if (fx.rng() < 0.35) { const q = d.at(w([-0.5, fx.r(-0.1, 0.1)])); fx.host.emit(q.x, q.y, q.z, fx.r(-1, 1), fx.r(-2, 0), 0, { life: 1.6, size: 0.3, a: col, b: col2, twinkle: 0.9, gravity: 1.5, drag: 1 }); }
  });
}

export interface SerpentOpts extends CreatureOpts {
  /** Body length, in head sizes. */
  length?: number;
}

/** `n + 1` points back along the way the head came, evenly spaced over `long`, however fast it swims. */
function wake(path: (t: number) => Vec3, t: number, long: number, n: number): Vec3[] {
  const head = path(t); const out = [head];
  let a = head; let run = 0;
  for (let k = 1; k <= 160 && out.length <= n; k++) {
    const b = path(t - k * 0.06); const l = Math.hypot(b.x - a.x, b.y - a.y);
    while (out.length <= n && run + l >= (long * out.length) / n) { const f = ((long * out.length) / n - run) / (l || 1); out.push(v3(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f, b.z)); }
    run += l; a = b;
  }
  // A head that has hardly moved trails its body straight behind.
  const back = Math.sign(head.x - path(t + 0.05).x) || -1;
  while (out.length <= n) { const q = out[out.length - 1]!; out.push(v3(q.x + (back * long) / n, q.y, q.z)); }
  return out;
}

/**
 * The Bakunawa of Visayan myth, the great sea serpent that longs for the moon: long winding body,
 * open mouth, whiskers and small wings. `path` must also answer for t < 0.
 */
export function flyBakunawa(fx: Fx, seconds: number, path: (t: number) => Vec3, o: SerpentOpts): void {
  const { size, col = C.violet, col2 = C.turq, length = 1.9 } = o;
  const SEG = 11;
  fx.animate(seconds, HZ, (t) => {
    const top: Vec3[] = []; const low: Vec3[] = [];
    const q = wake(path, t, size * length, SEG);
    for (let i = 0; i <= SEG; i++) {
      const u = i / SEG; const a = q[i]!; const ahead = q[Math.max(0, i - 1)]!; const behind = q[Math.min(SEG, i + 1)]!;
      const l = Math.hypot(ahead.x - behind.x, ahead.y - behind.y) || 1; const up = ahead.x < behind.x ? -1 : 1;
      const nx = (-(ahead.y - behind.y) / l) * up; const ny = ((ahead.x - behind.x) / l) * up;
      // Its own swimming, on top of the way it travels.
      const wig = Math.sin(u * 9 - t * 3.6) * size * 0.14 * Math.min(1, u * 3);
      const r = size * 0.1 * (1 - u) ** 0.6 + 0.15;
      top.push(v3(a.x + nx * (wig + r), a.y + ny * (wig + r), a.z));
      low.push(v3(a.x + nx * (wig - r), a.y + ny * (wig - r), a.z));
    }
    for (let i = 1; i <= SEG; i++) {
      const u = i / SEG; const shine = 0.5 + 0.5 * Math.sin(u * 14 - t * 5);
      fx.line(top[i - 1]!, top[i]!, { life: LIVE, size: 0.46 * (1 - u * 0.5), a: scale(mix(col, col2, shine), 0.65) });
      fx.line(low[i - 1]!, low[i]!, { life: LIVE, size: 0.34 * (1 - u * 0.5), a: scale(col2, 0.5) });
    }
    const head = path(t);
    const d = pen(fx, head, path(t + 0.05), size * 1.55);
    const gape = 0.05 + 0.03 * Math.sin(t * 2);
    // Upper jaw and crown, lower jaw, the open mouth between them.
    d.stroke([[-0.03, 0.065], [0.05, 0.13], [0.14, 0.095], [0.26, 0.09 + gape], [0.23, 0.035 + gape], [0.05, 0.005]], col, 0.55);
    d.stroke([[0.05, 0.005], [0.21, -0.06 - gape], [0.11, -0.095 - gape], [-0.03, -0.065]], col, 0.5);
    d.spot([0.1, 0.07], scale(C.gold, 1.2), 1.2);
    // Swept horns and long whiskers.
    d.stroke([[0.04, 0.125], [-0.05, 0.22], [-0.17, 0.23]], C.champagne, 0.3);
    const sway = Math.sin(t * 3) * 0.03;
    d.stroke([[0.25, 0.1 + gape], [0.31, 0.2 + sway], [0.2, 0.27 + sway]], C.champagne, 0.22);
    d.stroke([[0.21, -0.065 - gape], [0.2, -0.18 - sway], [0.07, -0.22 - sway]], C.champagne, 0.22);
    // Small wings behind the head, beating.
    const beat = Math.sin(t * 5) * 0.07;
    d.stroke([[-0.14, 0.07], [-0.33, 0.27 + beat], [-0.31, 0.12 + beat * 0.6], [-0.26, 0.05]], col2, 0.36);
    const tail = top[SEG]!;
    for (const k of [-1, 1]) fx.line(tail, v3(tail.x + (tail.x - top[SEG - 1]!.x) * 0.9, tail.y + (tail.y - top[SEG - 1]!.y) * 0.9 + k * size * 0.07, tail.z), { life: LIVE, size: 0.3, a: scale(col, 0.6) });
  });
}

/** A great butterfly, wings folding towards you and opening again. */
export function flyButterfly(fx: Fx, seconds: number, path: (t: number) => Vec3, o: CreatureOpts): void {
  const { size, col = C.turq, col2 = C.pink } = o;
  fx.animate(seconds, HZ, (t) => {
    const c = path(t);
    // It faces the watcher, so it banks but never mirrors.
    const d = pen(fx, c, v3(c.x + 1, c.y), size);
    const beat = 0.62 + 0.38 * Math.cos(t * 6.5);
    for (const s of [-1, 1]) {
      const w = (pts: readonly XY[]): XY[] => pts.map(([x, y]) => [x * s * beat, y + x * (1 - beat) * 0.35]);
      d.stroke(w([[0.02, 0.04], [0.09, 0.17], [0.2, 0.29], [0.34, 0.365], [0.45, 0.35], [0.49, 0.26], [0.44, 0.15], [0.34, 0.06], [0.19, 0.02], [0.02, 0.01]]), col, 0.4);
      d.stroke(w([[0.02, -0.01], [0.14, -0.025], [0.26, -0.09], [0.325, -0.19], [0.3, -0.29], [0.22, -0.335], [0.13, -0.3], [0.07, -0.2], [0.02, -0.05]]), col2, 0.4);
      d.stroke([[0, 0.13], [s * 0.11, 0.3]], C.champagne, 0.2);
      for (const p of w([[0.34, 0.23], [0.2, -0.19]])) d.spot(p, C.gold, 0.9);
    }
    d.stroke([[0, 0.13], [0, -0.17]], C.gold, 0.55);
    if (fx.rng() < 0.6) { const q = d.at([fx.r(-0.3, 0.3), fx.r(-0.25, 0.1)]); fx.host.emit(q.x, q.y, q.z, fx.r(-1, 1), fx.r(-2, 0), 0, { life: 1.3, size: 0.22, a: C.gold, b: col2, twinkle: 0.9, gravity: 2, drag: 1 }); }
  });
}

/** A lantern jellyfish: the bell squeezes, it lifts, the arms follow late. */
export function swimJellyfish(fx: Fx, seconds: number, path: (t: number) => Vec3, o: CreatureOpts): void {
  const { size, col = C.rose, col2 = C.amber } = o;
  fx.animate(seconds, HZ, (t) => {
    const c = path(t);
    const squeeze = Math.max(0, Math.sin(t * 2.6)) ** 2;
    const d = pen(fx, v3(c.x, c.y + squeeze * size * 0.08, c.z), v3(c.x + 1, c.y + squeeze * size * 0.08), size);
    const rx = 0.34 - squeeze * 0.09; const ry = 0.27 + squeeze * 0.07;
    d.stroke(Array.from({ length: 11 }, (_, i) => { const a = (i / 10) * Math.PI; return [Math.cos(a) * rx, Math.sin(a) * ry] as XY; }), col, 0.46);
    d.stroke(Array.from({ length: 7 }, (_, i) => [rx - (i / 6) * rx * 2, i % 2 ? -0.055 : 0] as XY), col2, 0.32);
    for (let k = 0; k < 5; k++) {
      const x0 = (k / 4 - 0.5) * rx * 1.6;
      d.stroke(Array.from({ length: 5 }, (_, i) => { const v = i / 4; return [x0 * (1 + v * 0.25) + Math.sin(t * 2.6 - v * TAU * 0.8 + k) * 0.07 * v, -0.05 - v * (0.48 - (k % 2) * 0.1)] as XY; }), k % 2 ? col2 : col, 0.24);
    }
    // The lamp inside.
    d.spot([0, 0.1], scale(C.champagne, 0.55 + 0.45 * squeeze), size * 0.12);
  });
}
