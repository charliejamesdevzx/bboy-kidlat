import type { World, Pose } from '../engine/world';
import { HOME } from '../engine/world';
import { BURST_Z } from '../engine/host';
import { KIND, type RGB, type Style, type Vec3 } from '../engine/particle';
import { createRng } from '../engine/rng';
import { Fx, v3 } from '../fireworks/fx';
import { C, hue, mix, scale } from '../fireworks/palette';
import type { Director } from '../modes/director';
import { SCORES, barSecs, type ShowId } from './score';
import type { EnvArt } from './pen';
import type { Glow } from './venue';

/** A star: long thin tail, quick to open, slow to fall. The default petal of every show. */
export const star = (a: RGB, b: RGB, o: Partial<Style> = {}): Style => ({ life: 2.7, lifeVar: 0.08, size: 0.34, a, b, trail: 0.85, drag: 2, gravity: 2.4, hold: 0.4, ...o });
/** Weeping gold: hangs until it touches the water. */
export const weep = (a: RGB, o: Partial<Style> = {}): Style => ({ life: 5.2, lifeVar: 0.12, size: 0.3, a, b: C.ember, trail: 1.7, drag: 1.15, gravity: 4.2, hold: 0.35, twinkle: 0.85, ...o });
/** Colour without a tail, for peonies and hearts of flowers. */
export const dot = (a: RGB, b: RGB, o: Partial<Style> = {}): Style => ({ life: 2.3, lifeVar: 0.05, size: 0.62, a, b, trail: 0.08, drag: 2.2, gravity: 2, hold: 0.5, ...o });
/** Letters and drawings that hold their place. */
export const mark = (a: RGB, o: Partial<Style> = {}): Style => ({ life: 3, lifeVar: 0.08, size: 1, a: scale(a, 0.62), b: scale(a, 0.42), drag: 6, gravity: 4, hold: 2, twinkle: 0.15, ...o });

export interface Layer { r: number; n: number; a: RGB; b?: RGB; look?: 'star' | 'dot' | 'weep' | 'spark'; pattern?: Parameters<Fx['burst']>[1]; delay?: number; o?: Partial<Style> }
export interface FanOpts { n?: number; spread?: number; lean?: number; power?: number; col?: RGB; col2?: RGB; life?: number; tail?: number; size?: number; glitter?: number; sequence?: number; quiet?: boolean }
export interface ShellOpts { from?: number; size?: number; boom?: Parameters<Fx['boom']>[1]; smoke?: number; rise?: number; silent?: boolean }

/**
 * A choreographed performance. Times are in bars of the show's own music and positions are
 * normalised (x -1..1 across the visible water, y 0..1 from rooftops to the top of the sky),
 * so one script fits a phone and a cinema. Everything random comes from one seed: a show is
 * the same show every time.
 */
export class Show {
  readonly fx: Fx;
  readonly bar: number;
  readonly arc: readonly number[];
  readonly bars: number;
  readonly rng: () => number;

  constructor(readonly d: Director, readonly world: World, readonly id: ShowId, readonly t0: number, readonly group: number, readonly solid = true, seed = 2027) {
    this.rng = createRng(seed + id.length * 977 + id.charCodeAt(0));
    this.fx = new Fx(world, d.clock, d.audio, this.rng, (t) => d.onSay(t));
    this.bar = barSecs(id);
    this.bars = SCORES[id].bars;
    this.arc = SCORES[id].arc;
  }

  /* ---------- space ---------- */
  get W(): number { return this.fx.halfW; }
  get k(): number { return this.fx.k; }
  x(n: number): number { return n * this.W * 0.94; }
  y(n: number): number { return 15 * this.k + n * (this.fx.topY - 15 * this.k); }
  p(nx: number, ny: number): Vec3 { return v3(this.x(nx), this.y(ny)); }
  /** A point on the destination's landmark, from ANCHORS (world units). */
  spot(a: readonly [number, number]): Vec3 { return v3(a[0] * this.k, a[1] * this.k); }

  /* ---------- time ---------- */
  at(bar: number, fn: () => void): void { this.d.clock.at(this.t0 + bar * this.bar, fn, this.group); }
  /** Calls fn n times, evenly over `bars`. u runs 0..1. */
  run(bar: number, bars: number, n: number, fn: (u: number, i: number) => void): void { for (let i = 0; i < n; i++) this.at(bar + (bars * i) / n, () => fn(n > 1 ? i / (n - 1) : 0, i)); }
  /** Continuous motion: about 30 calls a second, u 0..1, t in seconds. */
  motion(bar: number, bars: number, fn: (u: number, t: number) => void, hz = 30): void { const s = bars * this.bar; this.at(bar, () => this.fx.animate(s, hz, (t, u) => fn(u, t))); }

  /* ---------- light, camera, words ---------- */
  glow(bar: number, g: Glow): void { this.at(bar, () => this.world.glow(g)); }
  /** Buildings swell with the beat: one gentle pulse per beat from `from` to `to`. */
  pulse(from: number, to: number, amount = 0.5, per = 4): void { for (let b = from; b < to; b += 1 / per) this.glow(b, { pulse: amount }); }
  /** Changes the scenery on a downbeat: the dip to black comes just before it, so the new place is there on the beat. */
  travel(bar: number, art: EnvArt | null): void { this.at(bar - 0.75 / this.bar, () => { this.world.setVenue(art, this.solid); }); }
  cam(bar: number, p: Partial<Pose>, bars = 2): void { this.at(bar, () => this.world.shot({ ...HOME, ...p }, bars * this.bar)); }
  say(bar: number, text: string): void { this.at(bar, () => this.fx.say(text)); }
  /** Words written in the sky. Leave the middle of the sky dark behind them. */
  words(bar: number, text: string, ny: number, h: number, col: (x: number, y: number) => RGB, bars = 1.6, o: { nx?: number; n?: number } = {}): void {
    const hold = bars * this.bar;
    this.at(bar, () => this.fx.text(this.p(o.nx ?? 0, ny), text, h, (x, y) => mark(col(x, y), { life: hold + 0.9, hold }), { n: o.n }));
  }

  /* ---------- fireworks ---------- */
  /** One shell that opens exactly on `bar`. */
  shell(bar: number, nx: number, ny: number, col: RGB, open: (p: Vec3) => void, o: ShellOpts = {}): void {
    const to = this.p(nx, ny); const rise = o.rise ?? Math.min(1.1, 0.62 + ny * 0.35);
    const go = (): void => {
      if (o.boom !== undefined || o.size) this.fx.boom(to, o.boom ?? 'peony', o.size ?? 0.8, col, o.smoke ?? 0.5);
      open(to);
    };
    if (bar * this.bar < rise + 0.05) { this.at(bar, go); return; }
    this.at(bar - rise / this.bar, () => this.fx.rise(v3(this.x(o.from ?? nx * 0.92), 0.5), to, rise, scale(col, 0.8), go, o.silent ?? true));
  }

  /** A flower built from concentric layers, each with its own colour change. Radii in world units. */
  flower(p: Vec3, layers: readonly Layer[]): void {
    for (const l of layers) {
      const look = l.look ?? 'star'; const b = l.b ?? l.a;
      const st = look === 'star' ? star(l.a, b, l.o) : look === 'dot' ? dot(l.a, b, l.o) : look === 'weep' ? weep(l.a, l.o) : { life: 1.6, lifeVar: 0.4, size: 0.6, a: l.a, b, kind: KIND.spark, twinkle: 1, drag: 2, gravity: 2, ...l.o };
      const go = (): void => this.fx.burst(p, l.pattern ?? 'chrysanthemum', l.r, l.n * (look === 'dot' ? 1.25 : 1.65), st);
      if (l.delay) this.fx.after(l.delay, go); else go();
    }
  }
  /** Shell + flower in one line. */
  bloom(bar: number, nx: number, ny: number, layers: readonly Layer[], o: ShellOpts = {}): void { const big = Math.max(...layers.map((l) => l.r)); this.shell(bar, nx, ny, layers[0]!.a, (p) => this.flower(p, layers), { size: big / 20, boom: layers[0]!.look === 'weep' ? 'willow' : 'peony', ...o }); }

  /** Evenly spaced comets from one point: a real fan, not a spray. Angles in radians, lean > 0 tips right. */
  fan(p: Vec3, o: FanOpts = {}): void {
    const { n = 7, spread = 1.1, lean = 0, power = 40, col = C.gold, col2 = C.ember, life = 1.9, tail = 0.75, size = 0.42, glitter = 0.5, sequence = 0 } = o;
    for (let i = 0; i < n; i++) {
      const u = n > 1 ? i / (n - 1) - 0.5 : 0; const a = Math.PI / 2 - lean - u * spread; const v = power * 1.22 * this.k * (1 - Math.abs(u) * 0.12);
      const st: Style = { life, lifeVar: 0.03, size, a: col, b: col2, trail: tail, drag: 0.9, gravity: 11, twinkle: glitter };
      const go = (): void => { this.fx.host.emit(p.x, p.y, p.z, Math.cos(a) * v, Math.sin(a) * v, 0, st);
        if (this.fx.host.density > 0.6) this.fx.host.emit(p.x, p.y, p.z, Math.cos(a) * v * 0.93, Math.sin(a) * v * 0.93, 0, { ...st, size: size * 0.6, life: life * 0.85 });
      };
      if (sequence) this.fx.after((sequence * i) / n, go); else go();
    }
    if (!o.quiet) this.fx.audio.boom('pop', 0.55, this.fx.pan(p));
  }
  /** The same fan from `n` barges at once, leaning in (or out) symmetrically. */
  row(bar: number, n: number, o: FanOpts & { leanOut?: number; reach?: number } = {}): void {
    const reach = o.reach ?? 0.94;
    this.at(bar, () => { for (let i = 0; i < n; i++) { const u = n > 1 ? (i / (n - 1)) * 2 - 1 : 0; this.fan(v3(this.x(u * reach), 0.6), { ...o, lean: (o.lean ?? 0) + (o.leanOut ?? 0) * u, quiet: i % 3 !== 0 }); } });
  }
  /** Fans that travel across the water. dir 1 = left to right, -1 = right to left, 0 = from the middle outwards. */
  wave(bar: number, bars: number, n: number, dir: 1 | -1 | 0, o: FanOpts | ((u: number) => FanOpts)): void {
    const get = (u: number): FanOpts => (typeof o === 'function' ? o(u) : o);
    if (dir === 0) this.run(bar, bars, n, (u) => { for (const s of u ? [-1, 1] : [1]) this.fan(v3(this.x(s * u * 0.95), 0.6), { ...get(u), lean: (get(u).lean ?? 0) * s }); });
    else this.run(bar, bars, n, (u) => this.fan(v3(this.x((u * 2 - 1) * 0.95 * dir), 0.6), get(u)));
  }
  /** Crossing comets from both banks. */
  cross(bar: number, bars: number, n: number, a: RGB, b: RGB, power = 44): void {
    this.run(bar, bars, n, (u) => { for (const s of [-1, 1]) this.fan(v3(this.x(s * (0.95 - u * 0.5)), 0.6), { n: 3, spread: 0.22, lean: -s * 0.62, power, col: s < 0 ? a : b, tail: 1, life: 2.3 }); });
  }
  /** Niagara: a curtain of sparks. `edge(u)` gives the height it falls from, in world units. */
  curtain(bar: number, bars: number, x0: number, x1: number, edge: (u: number) => number, col: RGB = C.champagne, rate = 8): void {
    this.motion(bar, bars, () => { for (let i = 0; i < rate; i++) { const u = this.rng(); const y = edge(u); this.fx.host.emit(x0 + (x1 - x0) * u, y, BURST_Z + 0.5, this.fx.r(-0.5, 0.5), this.fx.r(-2, 0), 0, { life: Math.min(2, 0.35 + Math.sqrt(y / 7)), lifeVar: 0.12, size: 0.19, a: col, b: C.kin, trail: 0.6, drag: 0.5, gravity: 14, twinkle: 0.6 }); } }, 40);
    this.at(bar, () => this.fx.audio.boom('willow', 0.7, 0));
  }
  /** Many small flowers opening as one, filling an ellipse. */
  senrin(p: Vec3, rx: number, ry: number, n: number, col: (i: number) => RGB, r = 5, spread = 0.25): void {
    for (let i = 0; i < n; i++) {
      const a = i * 2.39996; const l = Math.sqrt((i + 0.5) / n);
      const q = v3(p.x + Math.cos(a) * l * rx * this.k, p.y + Math.sin(a) * l * ry * this.k);
      this.fx.after(this.rng() * spread, () => this.fx.burst(q, 'chrysanthemum', r, 26, star(col(i), C.white, { life: 1.4, trail: 0.22, drag: 3.2, size: 0.36 })));
    }
    this.fx.after(0.05, () => this.fx.audio.boom('crackle', 0.7, this.fx.pan(p)));
  }
  /** Paper lanterns drifting up. */
  lanterns(bar: number, bars: number, n: number, col: RGB = C.amber): void {
    this.run(bar, bars, n, () => { const z = this.fx.r(-55, -12); this.fx.host.emit(this.x(this.fx.r(-1, 1)), this.fx.r(1, 9), z, this.fx.r(-0.8, 0.8), this.fx.r(3.4, 5.6), 0, { life: 9, lifeVar: 0.2, size: this.fx.r(0.8, 1.25), a: scale(col, 0.85), b: scale(mix(col, C.gold, 0.5), 0.7), kind: KIND.square, drag: 0.05, gravity: -0.05, turb: 1.2, twinkle: 0.12 }); });
  }
  /** Stars joined by lines. Points are [x, y] in a box one unit tall, centred. */
  constellation(bar: number, p: () => Vec3, h: number, pts: readonly (readonly [number, number])[], edges: readonly (readonly [number, number])[], col: RGB, bars: number): void {
    const secs = bars * this.bar;
    this.at(bar, () => {
      const o = p(); const q = pts.map(([x, y]) => v3(o.x + x * h * this.k, o.y + y * h * this.k));
      q.forEach((s, i) => this.fx.after((i / q.length) * 0.8, () => this.fx.host.emit(s.x, s.y, s.z, 0, 0, 0, { life: secs - (i / q.length) * 0.8, size: 1.25, a: C.white, b: col, kind: KIND.spark, twinkle: 0.35, drag: 1 })));
      edges.forEach(([a, b], i) => this.fx.after(0.5 + (i / edges.length) * 0.9, () => this.fx.line(q[a]!, q[b]!, { life: secs - 1.2, size: 0.16, a: scale(col, 0.7), b: scale(col, 0.4) })));
      this.fx.audio.boom('chime', 0.8, this.fx.pan(o));
    });
  }
  rainbow(u: number): RGB { return hue(u, 1.35); }
}
