import type { BoomKind } from '../audio';
import { BURST_Z, type FxHost } from '../engine/host';
import { KIND, type RGB, type Style, type Vec3 } from '../engine/particle';
import { range, type Rng } from '../engine/rng';
import type { Scheduler } from '../engine/scheduler';
import { C, scale } from './palette';
import { PATTERNS, type Pattern, type PatternName } from './patterns';
import { shapePoints, textPoints, type PointSet, type ShapeName } from './shapes';

export interface FxAudio {
  launch(pan: number, duration: number): void;
  boom(kind: BoomKind, size: number, pan: number): void;
  signature(id: string, pan?: number): void;
}

export const v3 = (x: number, y: number, z = BURST_Z): Vec3 => ({ x, y, z });

/** The vocabulary every firework is written in. */
export class Fx {
  constructor(
    readonly host: FxHost, readonly clock: Scheduler, readonly audio: FxAudio,
    readonly rng: Rng, readonly onSay: (text: string) => void,
  ) {}

  /** World size multiplier, so shows fit a phone held upright. */
  get k(): number { return Math.min(1.12, Math.max(0.68, this.host.halfW / 58)); }
  get halfW(): number { return this.host.halfW; }
  get topY(): number { return this.host.topY; }

  after(delay: number, fn: () => void): void { this.clock.after(delay, fn); }
  say(text: string): void { this.onSay(text); }
  r(lo: number, hi: number): number { return range(this.rng, lo, hi); }
  pan(p: Vec3): number { return Math.max(-1, Math.min(1, p.x / this.host.halfW)); }
  count(n: number): number { return Math.max(1, Math.round(n * this.host.density)); }

  /** Calls fn at a steady simulation rate: used for anything that moves along a path. */
  animate(seconds: number, hz: number, fn: (t: number, u: number) => void): void {
    const n = Math.round(seconds * hz);
    for (let i = 0; i < n; i++) this.after(i / hz, () => fn(i / hz, i / n));
  }

  boom(p: Vec3, kind: BoomKind, size: number, color: RGB, smoke = 1): void {
    this.audio.boom(kind, size, this.pan(p));
    this.host.flash(p, color, 0.55 + size * 0.55, 2.6);
    if (smoke > 0) for (let i = 0; i < 2; i++) this.host.smoke(v3(p.x + this.r(-5, 5) * size, p.y + this.r(-4, 3) * size, p.z - 3), 13 * size * this.k, 0.42 * smoke);
    if (size > 1.15) this.host.shake((size - 1) * 0.5);
  }

  /** A shell climbing from the water. Resolves at the burst point. */
  rise(from: Vec3, to: Vec3, seconds: number, color: RGB, then: () => void, quiet = false): void {
    if (!quiet) this.audio.launch(this.pan(to), seconds);
    const drag = 1.3;
    const travel = (1 - Math.exp(-drag * seconds)) / drag;
    const v = { x: (to.x - from.x) / travel, y: (to.y - from.y) / travel, z: (to.z - from.z) / travel };
    const wob = this.r(-1, 1);
    this.host.emit(from.x, from.y, from.z, v.x, v.y, v.z, { life: seconds * 1.12, size: 0.85, a: scale(color, 1.3), b: C.gold, trail: 0.34, drag });
    this.animate(seconds, 55, (t) => {
      const e = (1 - Math.exp(-drag * t)) / drag;
      this.host.emit(from.x + v.x * e + Math.sin(t * 18) * 0.15 * wob, from.y + v.y * e, from.z + v.z * e,
        this.r(-1.6, 1.6), this.r(-5, -1), 0, { life: 0.75, lifeVar: 0.5, size: 0.24, a: C.gold, b: C.ember, trail: 0.06, gravity: 6, twinkle: 0.7 });
    });
    this.host.flash(v3(from.x, 2, from.z), C.amber, 0.35, 3);
    this.after(seconds, then);
  }

  /** Throws `n` particles so they coast out to `radius`. */
  burst(p: Vec3, pattern: PatternName | Pattern, radius: number, n: number, s: Style | ((i: number, n: number) => Style), rot = 0): void {
    const f: Pattern = typeof pattern === 'string' ? PATTERNS[pattern] : pattern;
    const c = this.count(n);
    const cs = Math.cos(rot);
    const sn = Math.sin(rot);
    for (let i = 0; i < c; i++) {
      const st = typeof s === 'function' ? s(i, c) : s;
      const d = f(i, c, this.rng);
      const v = radius * this.k * (st.drag ?? 1.2);
      this.host.emit(p.x, p.y, p.z, (d[0] * cs - d[1] * sn) * v, (d[0] * sn + d[1] * cs) * v, d[2] * v, st);
    }
  }

  /** Fast bright expanding circle. */
  shockwave(p: Vec3, radius: number, color: RGB, tilt = 1): void {
    const n = this.count(150);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const v = radius * this.k * 2.4;
      this.host.emit(p.x, p.y, p.z, Math.cos(a) * v, Math.sin(a) * v * tilt, Math.sin(a) * v * (1 - tilt), { life: 0.95, size: 0.42, a: color, b: scale(color, 0.4), trail: 0.05, drag: 2.4 });
    }
  }

  private place(p: Vec3, set: PointSet, h: number, s: Style | ((x: number, y: number) => Style), from: 'centre' | 'inPlace', angle: number, drift: Vec3): void {
    const c = Math.cos(angle);
    const sn = Math.sin(angle);
    for (let i = 0; i < set.count; i++) {
      const px = set.pts[i * 2]!;
      const py = set.pts[i * 2 + 1]!;
      const x = (px * c - py * sn) * h;
      const y = (px * sn + py * c) * h;
      const st = typeof s === 'function' ? s(px / set.width + 0.5, py + 0.5) : s;
      if (from === 'centre') { const d = st.drag ?? 5; this.host.emit(p.x, p.y, p.z, x * d, y * d, 0, { ...st, drag: d }); }
      else this.host.emit(p.x + x, p.y + y, p.z, drift.x, drift.y, drift.z, st);
    }
  }

  private fit(set: PointSet, h: number, x: number): number {
    const room = 2 * Math.max(this.halfW * 0.5, this.halfW * 0.93 - Math.abs(x));
    return Math.min(h * this.k, room / set.width);
  }

  /** Particles fly out from the centre and lock into the shape. Returns the height actually used. */
  shape(p: Vec3, name: ShapeName, h: number, n: number, s: Style | ((x: number, y: number) => Style), o: { angle?: number; inPlace?: boolean; drift?: Vec3 } = {}): number {
    const set = shapePoints(name, this.count(n));
    const hh = this.fit(set, h, p.x);
    this.place(p, set, hh, s, o.inPlace ? 'inPlace' : 'centre', o.angle ?? 0, o.drift ?? v3(0, 0, 0));
    return hh;
  }

  text(p: Vec3, text: string, h: number, s: Style | ((x: number, y: number) => Style), o: { n?: number; inPlace?: boolean; drift?: Vec3 } = {}): number {
    const lines = text.split('\n').length;
    // Text must stay readable even at the lowest density.
    const n = Math.max(o.n ?? 0, Math.min(1500, text.length * 74 * Math.max(0.62, this.host.density)));
    const set = textPoints(text, Math.round(n));
    const hh = this.fit(set, h * lines, p.x);
    const dot = Math.max(0.16, set.step * hh * 0.62);
    const size = (st: Style): Style => ({ ...st, size: dot * st.size });
    const st = typeof s === 'function' ? (x: number, y: number): Style => size(s(x, y)) : size(s);
    this.place(p, set, hh, st, o.inPlace ? 'inPlace' : 'centre', 0, o.drift ?? v3(0, 0, 0));
    return hh;
  }

  /** Blows an existing text or shape apart from where it stands. */
  shatter(p: Vec3, set: PointSet, h: number, power: number, s: Style): void {
    const step = Math.max(1, Math.floor(set.count / this.count(600)));
    for (let i = 0; i < set.count; i += step) {
      const x = set.pts[i * 2]! * h;
      const y = set.pts[i * 2 + 1]! * h;
      const l = Math.hypot(x, y) + 2;
      const v = power * this.r(0.5, 1.3);
      this.host.emit(p.x + x, p.y + y, p.z, (x / l) * v + this.r(-6, 6), (y / l) * v + this.r(-3, 9), this.r(-10, 10), s);
    }
  }

  line(a: Vec3, b: Vec3, s: Style): void { this.host.emit(a.x, a.y, a.z, b.x - a.x, b.y - a.y, b.z - a.z, { ...s, drag: -1, trail: 1 }); }

  /** Jagged lightning with branches. */
  bolt(a: Vec3, b: Vec3, color: RGB, size = 0.55, life = 0.5, depth = 2): void {
    const n = 13;
    let prev = a;
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      const j = i === n ? 0 : len * 0.055;
      const q = v3(a.x + (b.x - a.x) * t + this.r(-j, j), a.y + (b.y - a.y) * t + this.r(-j, j), a.z + (b.z - a.z) * t);
      this.line(prev, q, { life, lifeVar: 0.25, size, a: scale(color, 1.5), b: color });
      if (depth > 0 && this.rng() < 0.26) {
        const an = Math.atan2(b.y - a.y, b.x - a.x) + this.r(-0.9, 0.9);
        const l = len * this.r(0.12, 0.3);
        this.bolt(q, v3(q.x + Math.cos(an) * l, q.y + Math.sin(an) * l, q.z), color, size * 0.6, life * 0.8, depth - 1);
      }
      prev = q;
    }
  }

  /** Crackling sparkle cloud, the classic finisher. */
  crackle(p: Vec3, radius: number, n: number, color: RGB): void {
    const c = this.count(n);
    for (let i = 0; i < c; i++) {
      const a = this.rng() * Math.PI * 2;
      const l = Math.sqrt(this.rng()) * radius * this.k;
      this.host.emit(p.x + Math.cos(a) * l, p.y + Math.sin(a) * l, p.z + this.r(-4, 4), this.r(-3, 3), this.r(-3, 3), 0,
        { life: 0.4, lifeVar: 0.6, size: 0.8, a: color, b: C.gold, kind: KIND.spark, gravity: 3 }, this.r(0, 0.9));
    }
    this.audio.boom('crackle', 0.7, this.pan(p));
  }
}
