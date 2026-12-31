import type { FxHost } from '../engine/host';
import { KIND, type RGB, type Style, type Vec3 } from '../engine/particle';
import { pick } from '../engine/rng';
import { flyDragon } from './creatures';
import type { Effect } from './effects';
import { Fx, v3 } from './fx';
import { glit, petal, willow } from './looks';
import { C, hue, mix, scale } from './palette';

/*
 * Signature shells for the World Fireworks Festival, then the fusions. Each one is a picture
 * or a movement of its own; the helpers below only know how to draw, not what.
 */
const TAU = Math.PI * 2;
const UP = Math.PI / 2;
/** Puppets are redrawn 30 times a second from sparks that live this long. */
const LIVE = 0.085;
const WARM: RGB = [1.25, 1.12, 0.9];
const FLAG_BLUE: RGB = [0.1, 0.34, 1.7];
const FLAG_RED: RGB = [1.6, 0.1, 0.12];
const MINT: RGB = [0.32, 1.2, 0.85];
const BLUSH: RGB = [1.5, 0.52, 0.82];
const LILAC: RGB = [0.86, 0.5, 1.5];

type P2 = readonly [number, number];
export interface Stroke { pts: readonly P2[]; col: RGB; size?: number; close?: boolean; curve?: boolean }

/** Horizontal centre that keeps something `half` wide on screen. */
const stand = (fx: Fx, p: Vec3, half: number): number => { const m = Math.max(0, fx.halfW * 0.95 - half); return Math.max(-m, Math.min(m, p.x)); };
/** Vertical centre that keeps something `half` tall between the roofs and the top of the sky. */
const level = (fx: Fx, y: number, half: number): number => Math.max(9 + half, Math.min(fx.topY + 9 - half, y));
export const star = (a: RGB, b: RGB, o: Partial<Style> = {}): Style => ({ life: 2.7, lifeVar: 0.08, size: 0.34, a, b, trail: 0.85, drag: 2, gravity: 2.4, hold: 0.4, ...o });
export const weep = (a: RGB, o: Partial<Style> = {}): Style => ({ life: 5, lifeVar: 0.12, size: 0.3, a, b: C.ember, trail: 1.7, drag: 1.15, gravity: 4.2, hold: 0.35, twinkle: 0.85, ...o });
const flash = (life: number, size: number, a: RGB): Style => ({ life, size, a, drag: 1 });

/** Flies from `o` to o + (x, y) and stays there: the lance-work every picture is made of. */
export const lock = (fx: Fx, o: Vec3, x: number, y: number, col: RGB, size: number, life: number, wait = 0, drag = 5, s: Partial<Style> = {}): void =>
  fx.host.emit(o.x, o.y, o.z, x * drag, y * drag, 0, { life, lifeVar: 0.05, size, a: scale(col, 0.78), b: scale(col, 0.5), drag, hold: life * 0.72, gravity: 3, twinkle: 0.15, ...s }, wait);

/** Catmull-Rom through the points, so pictures need few numbers. */
const smooth = (p: readonly P2[], close = false): P2[] => {
  const n = p.length; const out: P2[] = [];
  const at = (i: number): P2 => p[close ? (i + n) % n : Math.max(0, Math.min(n - 1, i))]!;
  for (let i = 0; i < (close ? n : n - 1); i++) for (let q = 0; q < 6; q++) {
    const t = q / 6; const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const f = (k: 0 | 1): number => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3);
    out.push([f(0), f(1)]);
  }
  if (!close) out.push(at(n - 1));
  return out;
};
/** Calls fn at even spacing along a polyline. */
const walk = (pts: readonly P2[], gap: number, close: boolean, fn: (x: number, y: number, u: number) => void): void => {
  const p = close ? [...pts, pts[0]!] : pts; let total = 0;
  for (let i = 1; i < p.length; i++) total += Math.hypot(p[i]![0] - p[i - 1]![0], p[i]![1] - p[i - 1]![1]);
  const n = Math.max(1, Math.round(total / gap)); let seg = 1; let done = 0;
  for (let i = 0; i <= n - (close ? 1 : 0); i++) {
    const want = (i / n) * total;
    for (;;) {
      const a = p[seg - 1]!; const b = p[seg]!; const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (done + l >= want || seg === p.length - 1) { const t = l ? Math.min(1, (want - done) / l) : 0; fn(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, i / n); break; }
      done += l; seg++;
    }
  }
};
/** Draws strokes given in units of `h`. Every spark leaves the centre and locks into place. */
export const sketch = (fx: Fx, o: Vec3, h: number, strokes: readonly Stroke[], life: number, opt: { gap?: number; wait?: number; drag?: number; style?: Partial<Style> } = {}): void => {
  const gap = (opt.gap ?? 0.72) / h / Math.max(0.65, fx.host.density);
  for (const s of strokes) walk(s.curve ? smooth(s.pts, s.close) : s.pts, gap, s.close ?? false, (x, y) => lock(fx, o, x * h, y * h, s.col, s.size ?? 0.5, life, opt.wait ?? 0, opt.drag ?? 5, opt.style));
};
const mirror = (s: readonly Stroke[]): Stroke[] => [...s, ...s.map((q) => ({ ...q, pts: q.pts.map(([x, y]) => [-x, y] as const) }))];

/** Evenly spaced comets: a real fan, not a spray. lean > 0 tips right. */
export const fan = (fx: Fx, x: number, y: number, n: number, spread: number, lean: number, power: number, col: RGB, o: Partial<Style> = {}): void => {
  for (let i = 0; i < n; i++) {
    const u = n > 1 ? i / (n - 1) - 0.5 : 0; const a = UP - lean - u * spread; const v = power * 1.22 * fx.k * (1 - Math.abs(u) * 0.12);
    fx.host.emit(x, y, -30, Math.cos(a) * v, Math.sin(a) * v, 0, { life: 1.9, lifeVar: 0.04, size: 0.42, a: col, b: C.ember, trail: 0.75, drag: 0.9, gravity: 11, twinkle: 0.45, ...o });
  }
};

interface Ring { n: number; r: number; w?: number; edge: RGB; base: RGB; turn?: number }
/** A flower with real petals: every ring is `n` rounded lobes, bright at the edge, deep at the root. */
export const flower = (fx: Fx, p: Vec3, r: number, rings: readonly Ring[], life = 3, drag = 2.4, heart: RGB = C.gold): void => {
  const R = r * fx.k; const d = Math.max(0.62, fx.host.density);
  const put = (a: number, l: number, col: RGB, size: number, trail: number): void =>
    lock(fx, p, Math.cos(a) * l, Math.sin(a) * l, col, size, life, 0, drag, { trail, gravity: 1.6, hold: life * 0.55, lifeVar: 0.08 });
  for (const q of rings) for (let j = 0; j < q.n; j++) {
    const a0 = UP + (q.turn ?? 0) + (j * TAU) / q.n; const w = (q.w ?? 0.94) * (Math.PI / q.n);
    const m = Math.max(9, Math.round(((q.r * R * w) / 0.42) * d));
    for (let i = 0; i <= m; i++) {
      const s = -1 + (2 * i) / m; const lobe = (1 - Math.abs(s) ** 2.8) ** 0.42 * (1 - 0.13 * Math.exp(-((s / 0.16) ** 2)));
      const l = R * q.r * (0.3 + 0.7 * lobe);
      put(a0 + s * w, l, q.edge, 0.5, 0.2);
      if (i % 2) put(a0 + s * w * 0.82, l * 0.8, mix(q.edge, q.base, 0.6), 0.4, 0.12);
      if (i % 3 === 1) put(a0 + s * w * 0.6, l * 0.56, q.base, 0.38, 0.1);
    }
  }
  for (let i = 0; i < 26; i++) { const l = Math.sqrt((i + 0.5) / 26) * R * 0.15; put(i * 2.4, l, heart, 0.5, 0); }
};

interface Leaf { x: number; y: number; col: RGB; ph: number; s: number }
/** Petals that rock from side to side as they fall. `gone(i)` staggers their departure. */
const petalFall = (fx: Fx, secs: number, leaves: readonly Leaf[], speed: number, wait: (i: number) => number, spread = 0): void => {
  const k = fx.k;
  fx.animate(secs, 30, (t, u) => leaves.forEach((q, i) => {
    const s = Math.max(0, t - wait(i)); const ease = Math.min(1, s * 0.8);
    const sway = Math.sin(s * 1.9 + q.ph); const y = q.y - speed * k * s * ease * (0.8 + 0.2 * Math.cos(s * 3.8 + q.ph));
    if (y < 1) return;
    const x = q.x + (sway - Math.sin(q.ph)) * 3 * k * ease + Math.sin(q.ph * 5) * spread * k * s * ease; const a = q.ph * 3 + sway * 1.1 * ease; const l = q.s * k * (0.62 + 0.38 * Math.cos(s * 2.6 + q.ph));
    const dim = 0.75 * Math.min(1, (1 - u) * 4); const cx = Math.cos(a) * l; const cy = Math.sin(a) * l;
    // Slim, wide, slim: three strokes make a petal.
    for (const [f0, f1, w] of [[-1, -0.3, 0.8], [-0.45, 0.55, 1.7], [0.4, 1, 1]] as const) fx.line(v3(x + cx * f0, y + cy * f0), v3(x + cx * f1, y + cy * f1), { life: LIVE, size: w * q.s * k * 0.52, a: scale(q.col, dim) });
  }));
};

/** Northern lights: slow rays falling along a drifting curve; the head is the bright lower hem. */
const aurora = (fx: Fx, secs: number, bright = 1, rich = 1): void => {
  const W = fx.halfW * 1.02; const k = fx.k; const top = fx.topY;
  const bands = [
    { y: top - 13 * k, h: 9 * k, f: 1.7, ph: 0, a: C.green, b: C.turq, len: 1 },
    { y: top - 2 * k, h: 7 * k, f: 2.3, ph: 2.2, a: C.turq, b: C.violet, len: 1.15 },
    { y: top + 5 * k, h: 6 * k, f: 1.4, ph: 4.1, a: C.violet, b: C.purple, len: 1.1 },
  ];
  const per = Math.max(3, Math.round(9 * rich * fx.host.density * Math.min(1, fx.halfW / 50)));
  fx.animate(secs, 30, (t, u) => bands.forEach((q, j) => {
    const fade = bright * Math.min(1, t * 1.6, (1 - u) * 4);
    for (let i = 0; i < per; i++) {
      const s = fx.rng(); const x = (s * 2 - 1) * W;
      const fold = Math.sin(s * TAU * q.f + q.ph + t * 0.55); const y = q.y + fold * q.h + Math.sin(s * 11 - t * 0.7) * 2 * k;
      const v = 17 * k * q.len; const ray = 0.5 + 0.5 * Math.sin(s * 17 + t * 0.9 + j * 2) ** 2;
      fx.host.emit(x + Math.cos(s * TAU * q.f + q.ph + t * 0.55) * 4 * k, y, -34 - j * 2, fx.r(-0.4, 0.4), -v, 0, { life: 1.9, lifeVar: 0.25, size: 1.15, a: scale(q.a, 0.3 * fade * ray), b: scale(q.b, 0.3 * fade * ray), trail: 1.5, drag: 0.5, kind: KIND.soft });
    }
  }));
};

/** A capiz parol: five-pointed star in a ring of chasing lights, with two tassels, turning. */
export const parol = (fx: Fx, secs: number, at: (t: number) => Vec3, r: number, tint: number, turn = 0.3): void => fx.animate(secs, 30, (t, u) => {
  const p = at(t); const g = Math.min(1, t * 2.6); const grow = r * g * (2 - g); const dim = Math.min(1, (1 - u) * 7);
  const a0 = UP + Math.sin(t * 1.3) * turn;
  const pt = (i: number, l: number): Vec3 => v3(p.x + Math.cos(a0 + (i * TAU) / 10) * l * grow, p.y + Math.sin(a0 + (i * TAU) / 10) * l * grow);
  for (let i = 0; i < 10; i++) {
    const c = scale(hue(tint + Math.floor(i / 2) / 5 + t * 0.12, 1.2), 0.9 * dim); const c1 = i % 2 ? 0.42 : 1; const c2 = i % 2 ? 1 : 0.42;
    fx.line(pt(i, c1), pt(i + 1, c2), { life: LIVE, size: 0.42, a: c });
    fx.line(pt(i, c1 * 0.62), pt(i + 1, c2 * 0.62), { life: LIVE, size: 0.24, a: scale(c, 0.7) });
    fx.line(p, pt(i, c1 * 0.94), { life: LIVE, size: 0.15, a: scale(C.gold, 0.45 * dim) });
  }
  const n = 24;
  for (let i = 0; i < n; i++) {
    const on = (i + Math.floor(t * 8)) % 4 === 0 ? 1.15 : 0.42; const a = (i / n) * TAU + a0;
    fx.host.emit(p.x + Math.cos(a) * grow * 1.17, p.y + Math.sin(a) * grow * 1.17, p.z, 0, 0, 0, flash(LIVE, 0.62, scale(hue(tint + 0.5 + i / n, 1.2), on * dim)));
  }
  for (const q of [6, 4]) for (let i = 0; i < 6; i++) { const b = pt(q, 1.05); fx.host.emit(b.x + Math.sin(t * 2.4 + i * 0.5) * 0.5, b.y - (i + 1) * grow * 0.12, b.z, 0, 0, 0, flash(LIVE, 0.45, scale(i % 2 ? C.gold : C.pink, 0.7 * dim))); }
});

/** The sun of the flag: a disc and eight sheaves of three rays, opening one after the other. */
export const sun = (fx: Fx, o: Vec3, r: number, life: number): void => {
  const n = fx.count(170); const m = Math.round(15 * Math.max(0.7, fx.host.density));
  for (let i = 0; i < n; i++) { const a = i * 2.39996; const l = Math.sqrt((i + 0.5) / n) * r * 0.36; lock(fx, o, Math.cos(a) * l, Math.sin(a) * l, C.gold, 0.6, life); }
  for (let q = 0; q < 8; q++) for (const [da, len, w] of [[0, 1, 5], [-0.17, 0.8, 3], [0.17, 0.8, 3]] as const) {
    const a = UP + (q * TAU) / 8 + da;
    for (let i = 0; i < m; i++) for (let j = 0; j < w; j += 2) {
      const u = i / (m - 1); const l = r * (0.44 + u * (len - 0.44)); const off = (j - (w - 1) / 2) * 0.2 * (1 - u) * (r / 14); const wait = 0.2 + q * 0.05;
      lock(fx, o, Math.cos(a) * l - Math.sin(a) * off, Math.sin(a) * l + Math.cos(a) * off, mix(C.gold, C.amber, u), 0.5, life - wait, wait);
    }
  }
};

/** Half a crown, x >= 0, one unit wide when mirrored. Band, fleur-de-lis, arches, orb and cross. */
const band = (y: number): P2[] => [[0, y - 0.07], [0.16, y - 0.06], [0.33, y - 0.03], [0.45, y + 0.02]];
const ARCH: readonly P2[] = [[0.46, -0.08], [0.51, 0.08], [0.47, 0.21], [0.35, 0.28], [0.2, 0.26], [0.08, 0.18], [0, 0.13]];
export const HALF_CROWN: readonly Stroke[] = [
  { pts: band(-0.35), col: C.gold, curve: true }, { pts: band(-0.23), col: C.gold, curve: true }, { pts: [[0.45, -0.33], [0.46, -0.21]], col: C.gold },
  { pts: [[0.19, -0.27], [0.15, -0.17], [0.2, -0.17], [0.225, -0.05], [0.255, -0.16], [0.31, -0.15], [0.27, -0.255]], col: C.gold },
  { pts: [[0.43, -0.2], [0.4, -0.1], [0.44, -0.1], [0.465, -0.01], [0.49, -0.09], [0.53, -0.08], [0.475, -0.2]], col: C.gold },
  { pts: [[0.03, -0.29], [0.045, -0.2], [0.08, -0.17], [0.08, -0.12], [0.03, -0.12], [0.035, -0.05], [0, -0.03]], col: C.gold },
  { pts: ARCH, col: C.gold, curve: true, size: 0.55 }, { pts: ARCH.map(([x, y]) => [x * 0.9, y * 0.9 - 0.012] as const), col: C.champagne, curve: true, size: 0.36 },
  { pts: [[0, 0.13], [0.045, 0.15], [0.055, 0.2], [0.03, 0.24], [0, 0.25]], col: C.gold, curve: true },
  { pts: [[0, 0.25], [0, 0.4]], col: WARM }, { pts: [[0, 0.335], [0.055, 0.335]], col: WARM },
];
/** Jewels on the band and velvet under the arches. */
const crownFill = (fx: Fx, o: Vec3, h: number, life: number, velvet: RGB, sides: readonly number[], wait = 0): void => {
  for (const s of sides) {
    [C.red, C.ice, C.green, C.red, C.ice].forEach((c, i) => { const x = i * 0.105; lock(fx, o, s * x * h, (-0.35 + x * x * 0.45) * h, c, 1.15, life, wait); });
    for (const [x, y] of [[0.225, -0.03], [0.465, 0.015], [0, -0.005]] as const) lock(fx, o, s * x * h, y * h, WARM, 0.9, life, wait);
    for (let i = 0; i < fx.count(46); i++) { const x = ((i * 0.618) % 1) * 0.41; const u = (i * 0.382 * 1.7) % 1; const lo = -0.2 + x * 0.12; const hi = 0.09 + 0.12 * Math.sin((x / 0.41) * Math.PI * 0.8); lock(fx, o, s * x * h, (lo + (hi - lo) * u) * h, velvet, 0.4, life, wait, 5, { a: scale(velvet, 0.42), b: scale(velvet, 0.3) }); }
  }
};
export const crown = (fx: Fx, o: Vec3, h: number, life: number, velvet: RGB = C.purple): void => { sketch(fx, o, h, mirror(HALF_CROWN), life, { gap: 0.66 }); crownFill(fx, o, h, life, velvet, [-1, 1]); };

/** One plume: a spine, a rounded vane on both sides, and an eye at the tip. Opens from the root. */
const plume = (fx: Fx, o: Vec3, a: number, r0: number, len: number, vane: RGB, eye: RGB, life: number, wait: number, wide = 0.12): void => {
  const n = Math.max(8, Math.round((len / 1.15) * Math.max(0.65, fx.host.density))); const c = Math.cos(a); const s = Math.sin(a);
  const put = (l: number, w: number, col: RGB, size: number): void => lock(fx, o, c * l - s * w, s * l + c * w, col, size, life, wait, 3.6, { trail: 0.14, gravity: 5 });
  for (let i = 0; i <= n; i++) {
    const u = i / n; const l = r0 + u * len; const w = len * wide * Math.sin(Math.PI * Math.min(1, 0.1 + u * 0.88)) ** 0.7 * (0.45 + u * 0.75);
    put(l, 0, mix(C.gold, vane, 0.35), 0.4);
    for (const q of [-1, 1]) { put(l + len * 0.02, q * w, vane, 0.52); if (w > 1.1) put(l, q * w * 0.52, scale(vane, 0.7), 0.4); }
  }
  for (let i = 0; i < 6; i++) { const q = (i / 6) * TAU; put(r0 + len * 0.86 + Math.cos(q) * len * 0.035, Math.sin(q) * len * 0.035, eye, 0.5); }
  put(r0 + len * 0.86, 0, WARM, 0.8);
};
/** Paper squares that tumble: the twinkle is each face catching the light. */
const confetti = (fx: Fx, x: number, y: number, a: number, spread: number, power: number, n: number): void => {
  for (let i = fx.count(n); i > 0; i--) { const q = a + fx.r(-spread, spread); const v = power * fx.k * fx.r(0.35, 1.1); fx.host.emit(x, y, -29, Math.cos(q) * v, Math.sin(q) * v, 0, { life: 3.4, lifeVar: 0.25, size: fx.r(0.55, 0.95), a: hue(fx.rng(), 1.15), drag: 1.7, gravity: 5.5, hold: 0.3, turb: 2.6, twinkle: 0.7, kind: KIND.square }); }
};
/** Sparks falling off a line: the waterfall (Niagara) of a set piece. */
export const drip = (fx: Fx, x: number, y: number, col: RGB, fall: number): void => fx.host.emit(x, y, -31, fx.r(-0.5, 0.5), fx.r(-3, 0), 0, { life: Math.min(2.6, 0.6 + fall * 0.062), lifeVar: 0.15, size: 0.38, a: col, b: C.kin, trail: 0.42, drag: 0.5, gravity: 17, twinkle: 0.35 });

/** The same sky with fewer sparks, for when two big puppets share it. */
export const thin = (fx: Fx, d: number): Fx => {
  const h = fx.host;
  const host: FxHost = { get halfW() { return h.halfW; }, get topY() { return h.topY; }, density: h.density * d, emit: (...a) => h.emit(...a), flash: (...a) => h.flash(...a), smoke: (...a) => h.smoke(...a), shake: (a) => h.shake(a), glitch: (a, s) => h.glitch(a, s) };
  return new Fx(host, fx.clock, fx.audio, fx.rng, fx.onSay);
};

// ---------------------------------------------------------------- signatures

const LION_FACE: readonly Stroke[] = mirror([
  { pts: [[0, 0.24], [0.1, 0.25], [0.15, 0.22]], col: C.gold },
  { pts: [[0.15, 0.22], [0.2, 0.34], [0.29, 0.29], [0.26, 0.13]], col: C.gold },
  { pts: [[0.26, 0.13], [0.27, -0.03], [0.19, -0.2], [0.1, -0.33], [0, -0.37]], col: C.gold },
  { pts: [[0.05, 0.09], [0.2, 0.15]], col: C.gold, size: 0.6 },
  { pts: [[0.07, 0.03], [0.14, 0.085], [0.2, 0.06], [0.14, 0.02]], col: C.turq, close: true, size: 0.55 },
  { pts: [[0.05, 0.09], [0.045, -0.03], [0.085, -0.09]], col: C.turq },
  { pts: [[0, -0.09], [0.085, -0.09], [0, -0.165]], col: C.turq, size: 0.6 },
  { pts: [[0, -0.165], [0, -0.215], [0.075, -0.25], [0.15, -0.21], [0.17, -0.12], [0.085, -0.09]], col: C.gold },
  { pts: [[0, -0.275], [0.06, -0.29]], col: C.turq },
]);
const LION_TIPS = 18;
const lionMane = (i: number, inner: number, outer: number): P2 => { const a = UP + (i * TAU) / (LION_TIPS * 2); const l = i % 2 ? inner : outer; return [Math.cos(a) * l * 0.94, Math.sin(a) * l - 0.02]; };

/** Singapore: a lion drawn with a ruler. Stars run round its mane; then it roars. */
const singapore: Effect = (fx, p) => {
  const h = Math.min(40 * fx.k, fx.halfW * 1.62); const o = v3(stand(fx, p, h * 0.56), level(fx, p.y, h * 0.56)); const T = 5;
  fx.audio.signature('singapore', fx.pan(o));
  fx.boom(o, 'digital', 0.9, C.turq, 0.3);
  const outer = Array.from({ length: LION_TIPS * 2 }, (_, i) => lionMane(i, 0.43, 0.56)); const inner = Array.from({ length: LION_TIPS * 2 }, (_, i) => lionMane(i + 1, 0.31, 0.41));
  const at = ([x, y]: P2): Vec3 => v3(o.x + x * h, o.y + y * h);
  // Bright nodes first, then the ruler lines between them.
  outer.forEach((q, i) => { if (i % 2 === 0) lock(fx, o, q[0] * h, q[1] * h, C.gold, 1.3, T, 0, 5, { kind: KIND.spark, trail: 0.2 }); });
  outer.forEach((q, i) => fx.after(0.45 + (i / outer.length) * 0.6, () => {
    fx.line(at(q), at(outer[(i + 1) % outer.length]!), { life: T - 1, size: 0.34, a: scale(C.gold, 0.8), b: scale(C.amber, 0.5) });
    fx.line(at(inner[i]!), at(inner[(i + 1) % inner.length]!), { life: T - 1, size: 0.26, a: scale(C.turq, 0.75), b: scale(C.turq, 0.4) });
    if (i % 2) fx.line(at(q), at(inner[i]!), { life: T - 1, size: 0.16, a: scale(C.gold, 0.4) });
  }));
  sketch(fx, o, h, LION_FACE, T, { wait: 0.3, gap: 0.6 });
  // Stars running round the mane, one way outside and the other way inside.
  fx.after(1.1, () => fx.animate(3.6, 30, (t) => {
    for (let j = 0; j < 9; j++) for (const [ring, dir, col] of [[outer, 1, WARM], [inner, -1, C.turq]] as const) {
      const s = ((((j / 9) * ring.length + dir * t * 5) % ring.length) + ring.length) % ring.length; const i = Math.floor(s); const f = s - i; const a = ring[i]!; const b = ring[(i + 1) % ring.length]!;
      const q = at([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]); fx.host.emit(q.x, q.y, -29.5, 0, 0, 0, { life: 0.2, size: 0.55, a: scale(col, 0.7), b: scale(col, 0.1), drag: 1 });
    }
  }));
  const roar = (n: number, col: RGB, power: number): void => { for (let i = 0; i < n; i++) { const [x, y] = lionMane(i * 2, 0, 0.58); const l = Math.hypot(x, y); fx.host.emit(o.x + x * h, o.y + y * h, -30, (x / l) * power * fx.k, (y / l) * power * fx.k, 0, star(col, C.gold, { life: 1.6, drag: 2.2, trail: 0.5 })); } };
  fx.after(2.5, () => { fx.boom(v3(o.x, o.y - h * 0.2), 'ring', 1, C.turq, 0.2); roar(LION_TIPS, C.turq, 26); fx.say('Rawr. (Tahimik lang po, may multa.)'); });
  fx.after(4.5, () => {
    fx.boom(o, 'heavy', 1.5, C.gold, 0.8); roar(LION_TIPS, C.gold, 46); fx.after(0.12, () => roar(LION_TIPS, WARM, 30));
    // Even the rain keeps to its lanes.
    const cols = Math.round(15 * Math.min(1, fx.halfW / 45)); for (let i = 0; i < cols; i++) for (let j = 0; j < 6; j++) fx.host.emit(o.x + ((i / (cols - 1)) * 2 - 1) * h * 0.72, o.y + h * 0.36, -30, 0, 0, 0, { life: 2.1, lifeVar: 0, size: 0.4, a: (i + j) % 2 ? C.turq : C.gold, trail: 0.22, gravity: 11, kind: KIND.square }, 0.25 + j * 0.16);
  });
};

/** Seoul: pastel flowers open slowly over the city, and then the petals let go. */
const seoul: Effect = (fx, p) => {
  const k = fx.k; const W = Math.min(fx.halfW * 0.68, 46 * k); const cy = level(fx, p.y, 20 * k); const leaves: Leaf[] = [];
  fx.audio.signature('seoul', 0);
  const small = fx.halfW < 40;
  const spots: readonly (readonly [number, number, number, RGB, RGB, number])[] = [
    [-1, -7, 11, BLUSH, C.rose, 5], [1, -5, 11, MINT, C.turq, 6], [-0.52, 9, 12, LILAC, C.violet, 6], [0.54, 11, 12, C.champagne, C.rose, 5], [0, -1, 19, BLUSH, C.violet, 6],
  ];
  spots.forEach(([x, y, r, a, b, n], i) => fx.after(i * 0.42, () => {
    const big = i === 4; const q = v3(x * W, cy + (small && !big ? y * 1.7 : y) * k); const rr = small && !big ? r * 0.85 : r;
    fx.boom(q, big ? 'peony' : 'soft', big ? 1.2 : 0.7, a, 0.25);
    flower(fx, q, rr, big ? [{ n, r: 1, edge: a, base: b }, { n, r: 0.62, edge: WARM, base: BLUSH, turn: Math.PI / n }] : [{ n, r: 1, edge: a, base: b }], big ? 3 : 2.5, 1.9);
    for (let j = 0; j < (big ? 20 : 8); j++) { const u = UP + ((j % n) * TAU) / n + fx.r(-0.2, 0.2); const l = rr * k * fx.r(0.45, 0.95); leaves.push({ x: q.x + Math.cos(u) * l, y: q.y + Math.sin(u) * l, col: pick(fx.rng, [a, a, WARM, b]), ph: fx.r(0, 6), s: fx.r(1.4, 2.1) }); }
  }));
  fx.after(3.1, () => { fx.audio.boom('chime', 0.9, 0); fx.say('To be continued…'); petalFall(fx, 4.4, leaves, 7.5, (i) => (i % 8) * 0.13); });
  fx.after(3.3, () => fx.animate(2.4, 14, () => fx.host.emit(fx.r(-1.2, 1.2) * W, cy + fx.r(0, 16) * k, -31, 0, 0, 0, glit(WARM, { life: 1.4, size: 0.5, gravity: 1.5, turb: 1.5, b: LILAC }))));
};

const MASK: readonly Stroke[] = mirror([
  { pts: [[0, 0.1], [0.16, 0.2], [0.36, 0.22], [0.56, 0.36], [0.5, 0.06], [0.36, -0.14], [0.16, -0.14], [0, -0.05]], col: C.gold, curve: true, size: 0.55 },
  { pts: [[0.11, 0.03], [0.22, 0.11], [0.36, 0.07], [0.26, -0.03]], col: C.turq, curve: true, close: true, size: 0.5 },
]);
/** Rio: a carnival headdress opens feather by feather over a golden mask, then goes to pieces of paper. */
const rio: Effect = (fx, p) => {
  const k = fx.k; const R = Math.min(35 * k, fx.halfW * 0.9); const o = v3(stand(fx, p, R), Math.max(16, level(fx, p.y, R * 0.5) - R * 0.5)); const T = 4.1; const n = 13;
  fx.audio.signature('rio', fx.pan(o));
  fx.boom(o, 'peony', 1.2, C.green, 0.4);
  for (let i = 0; i < n; i++) { const u = i / (n - 1) - 0.5; const far = Math.abs(u) * 2; plume(fx, o, UP - u * 3.5, R * 0.3, R * (0.7 - far * 0.12), hue(0.36 + i / n, 1.3), hue(0.86 + i / n, 1.4), T, 0.05 + far * 0.5); }
  // A short inner row in gold, sitting in the gaps, and a jewelled brow.
  for (let i = 0; i < 8; i++) { const u = i / 7 - 0.5; plume(fx, o, UP - u * 2.9, R * 0.22, R * 0.3, C.gold, C.pink, T - 0.3, 0.45 + Math.abs(u) * 0.4, 0.17); }
  for (let i = 0; i <= 14; i++) { const a = Math.PI * (0.06 + 0.88 * (i / 14)); lock(fx, o, Math.cos(a) * R * 0.2, Math.sin(a) * R * 0.2, i % 2 ? C.pink : WARM, 0.95, T, 0.6); }
  sketch(fx, v3(o.x, o.y - R * 0.05), R * 0.42, MASK, T, { wait: 0.35, gap: 0.6 });
  // Samba on the edge of the fan: boom, chik-a-boom.
  [1.2, 1.55, 1.72, 2.1, 2.45, 2.62].forEach((t, i) => fx.after(t, () => { const s = i % 2 ? 1 : -1; const x = o.x + s * R * 0.92; confetti(fx, x, o.y - R * 0.1, UP + s * 0.12, 0.35, 34, 34); fx.audio.boom('pop', 0.6, s * 0.5); fx.host.flash(v3(x, o.y), hue(i / 6), 0.35, 3); }));
  fx.after(3.5, () => {
    fx.boom(v3(o.x, o.y + R * 0.4), 'heavy', 1.6, C.gold, 0.7);
    for (let i = 0; i < 27; i++) { const a = UP - (i / 26 - 0.5) * 3.7; const v = R * 2.1; fx.host.emit(o.x + Math.cos(a) * R * 0.5, o.y + Math.sin(a) * R * 0.5, -30, Math.cos(a) * v, Math.sin(a) * v, 0, star(hue(0.36 + i / 27, 1.35), C.gold, { life: 2, trail: 0.7, drag: 2.6, size: 0.5 })); }
    confetti(fx, o.x, o.y + R * 0.35, UP, 3.1, 52, 230);
  });
};

/** Montréal: curtains of northern lights, and a slow gold rain falling through them. */
const montreal: Effect = (fx, p) => {
  const W = fx.halfW; const k = fx.k;
  fx.audio.signature('montreal', 0);
  fx.boom(v3(p.x, fx.topY), 'soft', 0.8, C.green, 0);
  aurora(fx, 5.6);
  // Gold rain: single stars let go from high up, in slow waves.
  fx.after(1.5, () => fx.animate(3.8, 24, (t) => { for (let i = 0; i < 2; i++) { const s = (t * 24 * 0.755 + i * 0.5) % 1; fx.host.emit((s * 2 - 1) * W * 0.96, fx.topY + fx.r(4, 10) * k, -29, fx.r(-0.6, 0.6), -6, 0, weep(C.gold, { life: 3, size: 0.36, trail: 1.1, drag: 0.4, gravity: 5, hold: 0, b: C.kin })); } }));
  for (const [t, x, y] of [[2.1, -0.5, 4], [3, 0.52, 1], [4, 0, 5]] as const) fx.after(t, () => { const q = v3(x * W, fx.topY - (10 - y) * k); fx.boom(q, t === 4 ? 'willow' : 'chime', t === 4 ? 1.3 : 0.9, C.gold, 0.2); fx.burst(q, 'chrysanthemum', t === 4 ? 26 : 17, t === 4 ? 190 : 100, weep(C.kin, { life: 3.8, gravity: 5 })); });
};

/** Liuyang: a dragon hunts the pearl; the pearl turns out to be a peony. */
const liuyang: Effect = (fx, p) => {
  const k = Math.max(0.62, fx.k); const W = fx.halfW; const A = 11 * k; const cy = Math.min(fx.topY - A, Math.max(p.y, 14 + A)); const T = 4.5;
  fx.audio.signature('liuyang', -0.7);
  const spin = 1.55; const wide = Math.min(W * 0.58, 30 * k);
  // Comes in from the left and winds closer and closer.
  const path = (t: number): Vec3 => { const a = Math.PI - t * spin; const r = wide + W * 0.95 * Math.exp(-t * 0.8); return v3(Math.cos(a) * r, cy + Math.sin(a) * A + Math.sin(t * 3.1) * 1.2 * k, -30 + Math.sin(a * 0.5) * 4); };
  const pearl = (t: number): Vec3 => { const q = path(t + 0.55); const u = Math.max(0, Math.min(1, (t - T + 1) / 0.95)); const e = u * u * (3 - 2 * u); return v3(q.x * (1 - e), q.y + (cy - q.y) * e, -29); };
  flyDragon(fx, T, path, { size: 16 * k, length: 1.35, scales: [C.gold, C.red], spine: C.amber, belly: C.gold });
  fx.animate(T, 30, (t) => {
    const q = pearl(t); const r = (1.7 + 0.2 * Math.sin(t * 9)) * k;
    for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU + t * 3; fx.host.emit(q.x + Math.cos(a) * r, q.y + Math.sin(a) * r, q.z, 0, 0, 0, flash(LIVE, 0.55, C.ice)); }
    fx.host.emit(q.x, q.y, q.z, 0, 0, 0, flash(LIVE, 2.1 * k, scale(C.white, 0.8)));
    for (let i = 0; i < 2; i++) fx.host.emit(q.x, q.y, q.z, fx.r(-3, 3), fx.r(-3, 3), 0, { life: 0.9, lifeVar: 0.4, size: 0.34, a: C.ice, b: C.gold, trail: 0.2, twinkle: 0.7, gravity: 3 });
  });
  fx.after(T, () => {
    const c = v3(0, cy); fx.boom(c, 'heavy', 1.8, C.gold, 0.7); fx.say('Nahuli rin.');
    flower(fx, c, Math.min(26, (W * 0.9) / fx.k), [
      { n: 8, r: 1, edge: C.gold, base: C.red, w: 1.06 }, { n: 7, r: 0.74, edge: C.gold, base: C.amber, turn: 0.3, w: 1.06 }, { n: 5, r: 0.48, edge: C.champagne, base: C.red, turn: 0.1, w: 1.08 }, { n: 4, r: 0.27, edge: WARM, base: C.rose, turn: 0.5 },
    ], 3.4, 2.6);
    fx.after(1.5, () => { fx.burst(c, 'chrysanthemum', 31, 150, weep(C.kin, { life: 3, trail: 1.2 })); fx.audio.boom('willow', 1, 0); });
  });
};

/** The Rhine in flames: two garlands of gold pour towards each other and meet over the river. */
const rhine: Effect = (fx) => {
  const W = fx.halfW * 0.92; const k = fx.k; const hi = fx.topY + 2; const lo = Math.max(18, hi - 21 * k); const T = 2.2;
  const at = (s: number, u: number): Vec3 => v3(s * W * (1 - u), lo + (hi - lo) * (1 - u) ** 2.1);
  fx.audio.signature('rhine', 0);
  // Bengal light along both banks.
  const red = (): void => { for (const s of [-1, 1]) { fx.host.flash(v3(s * W * 0.6, 4), C.red, 1, 0.9); for (let i = 0; i < 4; i++) fx.host.smoke(v3(s * W * (0.3 + i * 0.2), 5, -33), 10 * k, 0.35); } };
  for (const t of [0, 1.6, 3.2]) fx.after(t, red);
  fx.animate(5, 24, () => { for (let i = 0; i < 6; i++) { const x = W * (-0.95 + i * 0.38); fx.host.emit(x + fx.r(-0.6, 0.6), 2, -31, fx.r(-1.6, 1.6), fx.r(5, 12), 0, { life: 0.8, lifeVar: 0.4, size: 0.5, a: C.red, b: C.pink, trail: 0.14, drag: 1.2, gravity: 4 }); } });
  for (const s of [-1, 1]) { const q = at(s, 0); fx.boom(q, 'willow', 0.9, C.gold, 0.4); fx.burst(q, 'chrysanthemum', 9, 60, star(C.gold, C.kin, { life: 1.6 })); }
  // The front runs down the garland; behind it everything keeps pouring.
  const per = Math.max(3, Math.round(18 * fx.host.density * Math.min(1, fx.halfW / 60)));
  fx.animate(4.9, 40, (t, all) => {
    const front = Math.min(1, t / T);
    for (const s of [-1, 1]) {
      if (front < 1) { const q = at(s, front); fx.host.emit(q.x, q.y, -29.5, -s * 5, -4, 0, { life: 0.9, size: 1.3, a: WARM, b: C.gold, trail: 0.35, kind: KIND.spark }); }
      if (all < 0.92) for (let i = 0; i < per / 2; i++) { const u = fx.rng() * front; const q = at(s, u); drip(fx, q.x, q.y, i ? C.gold : C.champagne, q.y); }
      const g = at(s, fx.rng() * front); fx.host.emit(g.x, g.y, -30, 0, 0, 0, flash(0.5, 0.6, C.gold));
    }
  });
  fx.after(T, () => {
    const c = v3(0, lo + 4 * k); fx.boom(c, 'heavy', 1.5, C.gold, 0.6); fx.say('Zwölf. Eksakto.');
    fan(fx, 0, lo, 11, 1.9, 0, 27, C.gold, { trail: 1, gravity: 9, life: 2.4 }); fan(fx, 0, lo, 6, 1.2, 0, 19, C.red, { trail: 0.7, gravity: 8, life: 2 });
  });
  // Starry drizzle.
  fx.after(T + 0.5, () => fx.animate(2.6, 40, () => { for (let i = 0; i < 2; i++) fx.host.emit(fx.r(-1, 1) * W, hi + fx.r(-6, 7) * k, -30, fx.r(-0.5, 0.5), -2, 0, { life: 2.4, lifeVar: 0.3, size: 0.85, a: i ? WARM : C.champagne, b: C.red, kind: KIND.spark, twinkle: 1, drag: 0.6, gravity: 2.4 }); }));
};

/** Taipei: eight flared storeys light up one by one, and a dragon climbs what is not there. */
const taipei: Effect = (fx, p) => {
  const k = fx.k; const w = 5 * k; const x0 = stand(fx, p, Math.min(24 * k, fx.halfW * 0.9)); const base = 8; const top = fx.topY - 3; const N = 8; const h = (top - base) / N; const T = 6.6;
  fx.audio.signature('taipei', fx.pan(v3(x0, 0)));
  for (let i = 0; i < N; i++) fx.after(i * 0.2, () => {
    const y = base + i * h; const a = w * 0.68; const b = w * 1.05; const life = T - i * 0.2; const col = mix(C.turq, C.ice, i / N);
    // Each storey is wider at the top, like a stack of rice bowls.
    for (const s of [-1, 1]) { fx.line(v3(x0 + s * a, y), v3(x0 + s * b, y + h * 0.9), { life, size: 0.6, a: col, b: scale(col, 0.5) }); fx.line(v3(x0 + s * a * 0.35, y), v3(x0 + s * b * 0.35, y + h * 0.9), { life, size: 0.24, a: scale(col, 0.6) }); }
    fx.line(v3(x0 - b, y + h * 0.9), v3(x0 + b, y + h * 0.9), { life, size: 0.8, a: C.gold, b: scale(C.amber, 0.7) });
    for (const s of [-1, 1]) for (let j = 0; j < 7; j++) { const q = (s > 0 ? 0 : Math.PI) + s * (0.05 + j * 0.13); const v = (26 - i * 0.8) * k; fx.host.emit(x0 + s * b, y + h * 0.8, -30, Math.cos(q) * v, Math.sin(q) * v, 0, star(hue(0.03 + i * 0.105, 1.4), C.gold, { life: 1.6, trail: 0.5, drag: 1.6, gravity: 7, hold: 0.2 })); }
    fx.audio.boom('pop', 0.5 + i * 0.05, fx.pan(v3(x0, 0)));
    fx.host.flash(v3(x0, y), col, 0.4, 3);
  });
  fx.after(1.6, () => fx.line(v3(x0, top - h * 0.1), v3(x0, top + 7 * k), { life: T - 1.6, size: 0.4, a: WARM, b: C.gold }));
  // The dragon winds round the tower twice, passing behind it.
  const D = 3.4; const rad = Math.min(15 * k, fx.halfW * 0.6);
  const path = (t: number): Vec3 => { const u = t / D; const a = -2.4 + t * 3.5; return v3(x0 + Math.cos(a) * rad * (1.05 - u * 0.35), base + 3 + u * (top - base - 2) + Math.sin(a) * 1.8 * k, -30 + Math.sin(a) * -7); };
  fx.after(1.5, () => flyDragon(thin(fx, 0.9), D, path, { size: 10.5 * k, length: 1.5, scales: [C.gold, C.amber], spine: C.red, belly: C.gold }));
  fx.after(1.5 + D, () => {
    const c = v3(x0, top + 4 * k); fx.boom(c, 'heavy', 1.8, C.gold, 0.8); fx.say('Kumpleto ang walo. Milk tea na.');
    // A crown on the spire: nine tall rays, each with a jewel.
    for (let i = 0; i < 9; i++) { const a = UP - (i - 4) * 0.3; const v = (i % 2 ? 48 : 68) * k; for (let j = 0; j < 5; j++) fx.host.emit(c.x, c.y - 3 * k, -30, Math.cos(a) * v * (1 - j * 0.1), Math.sin(a) * v * (0.8 - j * 0.08), 0, star(j ? C.gold : C.ice, C.kin, { life: 2.5, trail: 0.9, size: j ? 0.34 : 0.9, drag: 2.3 })); }
    // The whole tower answers: level wings from every storey, longest at the bottom.
    for (let i = 0; i < N; i++) fx.after((N - i) * 0.05, () => { for (const s of [-1, 1]) fan(fx, x0 + s * w, base + (i + 0.8) * h, 4, 0.42, s * 1.02, Math.min(36 - i * 1.6, fx.halfW / fx.k), i % 2 ? C.red : C.gold, { life: 2.1, trail: 0.9, gravity: 8, b: C.kin }); });
  });
};

/** Cebu: three parols, the sun of the flag with its three stars, wings of blue and red, and one kidlat. */
const cebu: Effect = (fx, p) => {
  const k = fx.k; const W = fx.halfW; const r = Math.min(15 * k, W * 0.42); const cy = level(fx, p.y, r * 1.75); const c = v3(0, cy); const side = Math.min(W * 0.62, 34 * k);
  fx.audio.signature('cebu', 0);
  fx.boom(c, 'chime', 0.9, C.gold, 0.2);
  const bob = (x: number, y: number, ph: number) => (t: number): Vec3 => v3(x, y + Math.sin(t * 1.4 + ph) * 0.8 * k);
  parol(fx, 2.7, bob(0, cy, 0), Math.min(11 * k, W * 0.36), 0);
  const low = W < 40 ? 17 * k : 6 * k;
  for (const [s, t, tint] of [[-1, 0.35, 0.33], [1, 0.7, 0.66]] as const) fx.after(t, () => { parol(fx, 2.9 - t, bob(s * side, cy - low, s), Math.min(8 * k, W * 0.28), tint, -s * 0.4); fx.audio.boom('chime', 0.7, s * 0.6); });
  // The lanterns answer each other and become the flag.
  fx.after(2.6, () => {
    fx.boom(c, 'peony', 1.4, C.gold, 0.5); sun(fx, c, r, 3.7);
    for (const s of [-1, 1]) fx.burst(v3(s * side, cy - low), 'star', 13, 80, star(s < 0 ? C.ice : C.amber, C.gold, { life: 1.4, trail: 0.4 }));
    fx.say('Bagong taon. Bagong pag-asa.');
  });
  [[-1.32, -0.86], [0, 1.6], [1.32, -0.86]].forEach(([x, y], i) => fx.after(3.15 + i * 0.22, () => {
    const q = v3(c.x + x! * r, c.y + y! * r); const life = 3.4 - i * 0.22;
    fx.shape(q, 'star', 7.5, 170, { life, lifeVar: 0.05, size: 0.44, a: scale(C.gold, 0.85), b: scale(C.amber, 0.6), drag: 5, hold: life * 0.7, twinkle: 0.25 });
    fx.host.emit(q.x, q.y, -29, 0, 0, 0, { life: 0.8, size: 2, a: WARM, kind: KIND.spark, drag: 1 }); fx.audio.boom('chime', 0.8, fx.pan(q));
  }));
  // Wings: long feathers, blue to the left and red to the right, beating twice.
  const wing = (power: number, n: number): void => { for (const s of [-1, 1]) for (let i = 0; i < n; i++) {
    const u = i / (n - 1); const a = 1.02 - u * 1.5; const v = Math.min(power * k, W * 0.8) * (1 - 0.42 * u) * 2.1; const col = s < 0 ? FLAG_BLUE : FLAG_RED;
    for (let j = 0; j < 3; j++) fx.host.emit(c.x + s * r * 0.7, c.y - 1, -31, s * Math.cos(a) * v * (1 - j * 0.16), Math.sin(a) * v * (1 - j * 0.16), 0, star(j === 2 ? (s < 0 ? C.ice : C.amber) : col, col, { life: 2.5, size: 0.5 - j * 0.07, trail: 1.1, drag: 1.9, gravity: 5, hold: 0.7 }));
  } };
  fx.after(4, () => { wing(42, 12); fx.audio.boom('willow', 1, 0); fx.host.flash(v3(-side, cy), FLAG_BLUE, 0.8, 2); fx.host.flash(v3(side, cy), FLAG_RED, 0.8, 2); });
  fx.after(4.8, () => { wing(54, 14); fx.audio.boom('peony', 1, 0); });
  // Kidlat.
  fx.after(5.9, () => {
    const sky = fx.topY + 15; fx.bolt(v3(-9 * k, sky), c, C.ice, 1, 0.75); fx.bolt(v3(16 * k, sky), c, C.ice, 0.6, 0.6, 1); fx.bolt(c, v3(4 * k, 3), C.ice, 0.8, 0.7);
    fx.boom(c, 'thunder', 2, C.ice, 0.8); fx.shockwave(c, 40, C.ice);
    fx.shape(c, 'bolt', 27, 400, { life: 2.6, lifeVar: 0.08, size: 0.5, a: scale(C.gold, 0.8), b: scale(C.amber, 0.6), drag: 6, hold: 1.7, gravity: 4 });
  });
  fx.after(6.5, () => {
    fx.audio.boom('willow', 1.6, 0);
    // Gold above, blue to the left, red to the right: the flag, exploding.
    const n = fx.count(300); for (let i = 0; i < n; i++) { const a = (i / n) * TAU + fx.r(0, 0.05); const side3 = Math.cos(a); const col = i % 3 === 0 ? C.kin : Math.abs(side3) < 0.3 ? WARM : side3 < 0 ? FLAG_BLUE : FLAG_RED; const v = Math.min(44 * k, W * 1.05) * fx.r(0.55, 1.02) * 1.2; fx.host.emit(c.x, c.y, -30, Math.cos(a) * v, Math.sin(a) * v, fx.r(-8, 8), weep(col, { life: 3.6, trail: 1.4, size: 0.4, twinkle: 0.4, b: i % 3 ? scale(col, 0.7) : C.ember })); }
    fx.say('Padayon lang!');
    for (let i = 0; i < 6; i++) { const x = W * (-0.85 + i * 0.34); fan(fx, x, 1, 5, 0.8, x * 0.006, 25, i < 3 ? FLAG_BLUE : FLAG_RED, { b: C.gold }); }
  });
};

// ---------------------------------------------------------------- fusions

/**
 * Japan x Cebu. Omagari's perfect circles learn to be parols: five concentric rings open in silence, ring by ring,
 * and then every spark walks from its place on a circle to its place on a star. One shell, two countries, no seam.
 */
const hanabisugbo: Effect = (fx, p) => {
  const k = fx.k; const W = fx.halfW; const R = Math.min(23 * k, W * 0.8); const c = v3(stand(fx, p, R), level(fx, p.y, R)); const d = Math.max(0.6, fx.host.density);
  fx.audio.signature('hanabisugbo', fx.pan(c));
  /** Where spark u (0..1 round the shape) sits on a circle, and on a parol's star. */
  const ring = (u: number, l: number): P2 => [Math.cos(UP + u * TAU) * l, Math.sin(UP + u * TAU) * l];
  const starAt = (u: number, l: number): P2 => { const q = u * 10; const e = Math.floor(q); const f = q - e; const v = (j: number): P2 => { const a = UP + (j * Math.PI) / 5; const m = j % 2 ? 0.44 : 1.12; return [Math.cos(a) * l * m, Math.sin(a) * l * m]; }; const [x0, y0] = v(e); const [x1, y1] = v(e + 1); return [x0 + (x1 - x0) * f, y0 + (y1 - y0) * f]; };
  const rows = [[0.2, C.white, C.gold], [0.4, C.rose, C.red], [0.6, C.gold, C.amber], [0.8, C.turq, C.green], [1, C.violet, C.blue]] as const;
  // I. The hanabi: precise, each ring a breath after the last.
  const born = (i: number): number => i * 0.2; const turnAt = 2.5; const hold = 3.6; const drag = 3;
  fx.boom(c, 'ring', 1.1, C.white, 0.3);
  rows.forEach(([l, a, b], i) => fx.after(born(i), () => {
    const n = Math.round((22 + i * 22) * d); if (i) fx.audio.boom('chime', 0.35 + i * 0.1, fx.pan(c));
    for (let j = 0; j < n; j++) {
      const u = j / n; const [x, y] = ring(u, R * l); const life = turnAt - born(i) + 0.05;
      fx.host.emit(c.x, c.y, -30, x * drag, y * drag, 0, { life: life * 2.1, lifeVar: 0, size: 0.52, a: C.kin, m: a, b: a, trail: 0.5, drag, gravity: 0 });
      // The old spark is hidden under the new one at the moment of the turn.
      const [sx, sy] = starAt(u, R * l);
      fx.host.emit(c.x + x, c.y + y, -29.9, (sx - x) * 2.2, (sy - y) * 2.2, 0, { life: hold, lifeVar: 0.05, size: 0.66, a: mix(a, C.white, 0.4), m: i % 2 ? b : C.gold, b, trail: 0.35, drag: 2.2, gravity: 2.4, hold: hold * 0.62, twinkle: 0.12 }, life - 0.02);
    }
  }));
  fx.after(1.1, () => fx.say('Tamaya~!'));
  // II. The turn: a wave of small bells, then the lantern has its rim, spokes and tails.
  fx.after(turnAt, () => {
    fx.audio.boom('chime', 1, fx.pan(c)); fx.host.flash(c, C.gold, 0.9, 1.6); fx.say('Ay, parol!');
    for (let j = 0; j < 40; j++) { const [x, y] = ring(j / 40, R * 1.22); fx.host.emit(c.x + x, c.y + y, -30, 0, 0, 0, { life: 3.2, lifeVar: 0.05, size: 0.95, a: hue(j / 40, 1.2), b: hue(j / 40 + 0.3, 1.2), drag: 1, gravity: 2, hold: 2, twinkle: 0.2 }, 0.45 + (j % 20) * 0.03); }
    fx.after(0.7, () => { for (const i of [4, 6]) { const a = UP + (i * Math.PI) / 5; const x = c.x + Math.cos(a) * R * 1.12; const y = c.y + Math.sin(a) * R * 1.12; for (let j = 0; j < 26; j++) fx.host.emit(x + fx.r(-0.8, 0.8) * k, y, -30, fx.r(-1.4, 1.4), fx.r(-11, -2) * k, 0, { life: 2.7, lifeVar: 0.2, size: 0.42, a: j % 3 ? C.gold : C.pink, b: C.kin, trail: 0.8, drag: 0.9, gravity: 1.5, twinkle: 0.6 }); } });
  });
  // III. Fiesta: the lantern bursts into eight sun rays of kamuro gold with three stars standing on them.
  fx.after(5.4, () => {
    fx.boom(c, 'heavy', 1.6, C.gold, 0.6); fx.host.flash(c, C.gold, 1, 2);
    const m = Math.round(34 * d); for (let q = 0; q < 8; q++) for (let j = 0; j < m; j++) { const a = UP + (q * TAU) / 8 + fx.r(-0.1, 0.1); const v = R * 2.05 * (0.35 + (0.72 * j) / m); fx.host.emit(c.x, c.y, -30, Math.cos(a) * v, Math.sin(a) * v, fx.r(-5, 5), weep(j % 4 ? C.kin : C.champagne, { life: 3.4, trail: 1.7, gravity: 3.4 })); }
    [-0.5, UP, Math.PI + 0.5].forEach((a, i) => fx.after(0.25 + i * 0.2, () => { const q = v3(c.x + Math.cos(a) * Math.min(R * 1.25, W * 0.9), c.y + Math.sin(a) * R * (i === 1 ? 1.02 : 0.9)); fx.burst(q, 'star', 5.5, 70, { life: 2.6, size: 0.5, a: C.white, m: C.gold, b: C.amber, drag: 5, hold: 1.7, gravity: 3 }); fx.audio.boom('chime', 0.8, fx.pan(q)); }));
  });
};

/**
 * Dubai x London. Midnight has a weight: a needle of gold climbs, a wheel of twelve lights turns round its tip, and on
 * the last stroke the whole thing falls inwards. A black centre, a tilted ring of hot light, then two crowns thrown out.
 */
const singularity: Effect = (fx, p) => {
  const k = fx.k; const W = fx.halfW; const R = Math.min(20 * k, W * 0.72); const c = v3(stand(fx, p, R), level(fx, p.y, R * 0.95)); const base = 5; const T = 2.9; const fall = 0.85; const ringFor = 2.5;
  fx.audio.signature('singularity', fx.pan(c));
  // I. The tower: tiers that narrow, drawn upwards.
  const tiers = 11; const half = (u: number): number => 4.6 * k * (1 - u) ** 1.25 + 0.25;
  for (let i = 0; i < tiers; i++) fx.after(0.09 * i, () => { const u0 = i / tiers; const u1 = (i + 1) / tiers; const y0 = base + (c.y - base) * u0; const y1 = base + (c.y - base) * u1; const life = T + 0.5 - 0.09 * i;
    for (const s of [-1, 1]) fx.line(v3(c.x + s * half(u0), y0), v3(c.x + s * half(u1), y1), { life, size: 0.46, a: C.gold, b: C.champagne });
    fx.line(v3(c.x - half(u0), y0), v3(c.x + half(u0), y0), { life, size: 0.26, a: scale(C.gold, 0.6) }); fx.host.emit(c.x, y1, -29, 0, 0, 0, { life: 0.3, size: 1.5, a: WARM, kind: KIND.spark, drag: 1 }); });
  // II. The wheel: twelve hours light one by one while it turns, faster and faster.
  const turn = (t: number): number => -0.35 * t * t;
  fx.after(0.7, () => fx.animate(T - 0.7, 30, (t) => {
    const on = Math.min(12, Math.floor((t / (T - 0.95)) * 13)); const g = Math.min(1, t * 2.2); const a0 = turn(t); const r = R * (0.6 + 0.4 * g);
    const seg = 48; for (let i = 0; i < seg * g; i++) { const a = UP + a0 - (i / seg) * TAU; const b = UP + a0 - ((i + 1) / seg) * TAU; fx.line(v3(c.x + Math.cos(a) * r, c.y + Math.sin(a) * r), v3(c.x + Math.cos(b) * r, c.y + Math.sin(b) * r), { life: LIVE, size: 0.34, a: scale(i % 4 ? C.violet : C.ice, 0.8) }); }
    for (let i = 0; i < 12; i++) { const a = UP + a0 - (i / 12) * TAU; const lit = i < on; fx.host.emit(c.x + Math.cos(a) * r, c.y + Math.sin(a) * r, -29.5, 0, 0, 0, flash(LIVE, lit ? 1.7 : 0.8, lit ? C.gold : scale(C.violet, 0.6))); if (i % 3 === 0) fx.line(v3(c.x, c.y), v3(c.x + Math.cos(a) * r, c.y + Math.sin(a) * r), { life: LIVE, size: 0.13, a: scale(C.violet, 0.55) }); }
  }));
  for (let i = 0; i < 4; i++) fx.after(1 + i * 0.5, () => fx.audio.boom('chime', 0.6 + i * 0.12, fx.pan(c)));
  // III. The fall: light from all round is drawn in along spirals and does not come out again.
  const n = fx.count(330);
  fx.after(T, () => {
    fx.audio.boom('soft', 1, fx.pan(c)); fx.host.flash(c, C.violet, 0.5, 3);
    for (let i = 0; i < n; i++) { const a = i * 2.39996; const l = R * (0.75 + 0.75 * fx.rng()); const x = Math.cos(a) * l; const y = Math.sin(a) * l; const e = 0.5; fx.host.emit(c.x + x, c.y + y, -30, (-x * 0.86 - y * 0.75) / e, (-y * 0.86 + x * 0.75) / e, 0, { life: fall, lifeVar: 0.12, size: 0.36, a: i % 3 ? C.gold : C.violet, b: WARM, trail: 0.3, drag: 1.6 }); }
  });
  // The ring round the dark: brighter where it turns towards us, bent over the top of the hole as light would be.
  const hole = R * 0.4;
  fx.after(T + fall * 0.75, () => { fx.say('12:00. Pati oras, hinigop.'); fx.animate(ringFor, 30, (t, u) => {
    const g = Math.min(1, t * 3) * (1 + 0.25 * u ** 3); const dim = Math.min(1, t * 4); const seg = fx.host.density < 0.6 ? 26 : 38;
    const on = (r: number, a: number): Vec3 => { const x = Math.cos(a) * r; const y = Math.sin(a) * r * 0.2; return v3(c.x + x * 0.985 - y * 0.17, c.y + y + x * 0.17); };
    // Six orbits, packed into one band, the inner ones faster, each with bright knots running round it.
    for (let o = 0; o < 6; o++) { const f = o / 5; const r = hole * (1.32 + 1.55 * f) * g; const run = t * (5 - 3 * f) + o * 2.1; const col = mix(mix(WARM, C.gold, Math.min(1, f * 2)), C.red, Math.max(0, f - 0.4));
      for (let i = 0; i < seg; i++) { const a = (i / seg) * TAU; const m = a + TAU / seg / 2; if (Math.sin(m) > 0 && Math.abs(Math.cos(m) * r) < hole * 1.02 * g) continue; const knot = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(m * 3 - run * 3)) ** 2; const near = 0.45 + 0.55 * (0.5 - 0.5 * Math.cos(m)); fx.line(on(r, a), on(r, a + TAU / seg), { life: LIVE, size: 1.05 - 0.4 * f, a: scale(col, knot * near * dim * 0.8) }); } }
    const q = 54; for (let i = 0; i < q; i++) { const a = (i / q) * TAU; const b = ((i + 1) / q) * TAU; const over = 0.45 + 0.55 * Math.max(0, Math.sin(a)); for (const [l, w, h] of [[1.04, 0.6, 1], [1.17 + 0.1 * Math.max(0, Math.sin(a)), 0.9, 0.45], [1.3 + 0.2 * Math.max(0, Math.sin(a)), 0.7, 0.22]] as const) fx.line(v3(c.x + Math.cos(a) * hole * l * g, c.y + Math.sin(a) * hole * l * g), v3(c.x + Math.cos(b) * hole * l * g, c.y + Math.sin(b) * hole * l * g), { life: LIVE, size: w, a: scale(h === 1 ? WARM : C.amber, over * h * dim) }); }
    // Jets of violet from the poles.
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) fx.host.emit(c.x - s * 0.17 * hole, c.y + s * hole * g, -30, fx.r(-1.5, 1.5) - s * 3, s * fx.r(20, 40) * k, 0, { life: 0.8, lifeVar: 0.3, size: 0.4, a: C.ice, b: C.violet, trail: 0.2, drag: 1.4 });
  }); });
  // IV. Let go: a gold crown and a violet one, one inside the other.
  fx.after(T + fall * 0.75 + ringFor, () => {
    fx.boom(c, 'heavy', 1.7, C.gold, 0.6); fx.shockwave(c, 42, C.violet, 0.3); fx.say('Tapos na ang 2026.');
    for (let q = 0; q < 2; q++) for (let i = 0; i < 26; i++) { const a = ((i + q * 0.5) / 26) * TAU; const tall = i % 2 ? 1 : 0.72; for (let j = 0; j < 4; j++) fx.host.emit(c.x + Math.cos(a) * hole * 0.7, c.y + Math.sin(a) * hole * 0.7, -30, Math.cos(a) * R * (q ? 2 : 3.1) * tall * (1 - j * 0.1), Math.sin(a) * R * (q ? 2 : 3.1) * tall * (1 - j * 0.1), 0, star(j ? (q ? C.violet : C.kin) : WARM, q ? C.blue : C.ember, { m: q ? C.ice : C.gold, life: 3.3, trail: 1.3, size: j ? 0.36 : 0.8, drag: 2, gravity: 3.2, twinkle: 0.4 })); }
  });
};

/** Dubai x Singapore: two towers race upwards, lock into one turquoise grid, and the grid overflows with gold. */
const skyline: Effect = (fx, p) => {
  const k = fx.k; const W = Math.min(fx.halfW * 0.86, 46 * k); const X = W * 0.5; const w = 4.4 * k; const base = 6; const top = Math.min(fx.topY - 2, p.y + 14 * k); const H = top - base; const N = 22; const T = 6;
  fx.audio.signature('skyline', 0);
  for (let i = 0; i < N; i++) { const u = i / N; const at = 1.9 * u ** 0.8; fx.after(at, () => {
    const y = base + u * H; const d = w * (1 - Math.floor(u * 5) * 0.13); const next = y + H / N; const life = T - at;
    for (const s of [-1, 1]) {
      const x = s * X; const col = mix(C.gold, WARM, u);
      fx.line(v3(x - d, y), v3(x + d, y), { life, size: 0.34, a: scale(col, 0.7), b: scale(C.gold, 0.4) });
      fx.line(v3(x - d, y), v3(x + d, next), { life, size: 0.16, a: scale(C.gold, 0.5) });
      for (const e of [-1, 1]) fx.line(v3(x + e * d, y), v3(x + e * d, next), { life, size: 0.6, a: C.gold, b: scale(C.amber, 0.5) });
      if (i % 2) fan(fx, x + s * d, y, 3, 0.5, s * 1.1, 17, i % 4 === 1 ? C.gold : C.turq, { life: 1.2, trail: 0.5 });
      // The lead star of each tower.
      fx.host.emit(x, next, -29, 0, H * 0.4, 0, { life: 0.4, size: 1.4, a: WARM, b: C.gold, trail: 0.25, kind: KIND.spark, drag: 3 });
    }
    if (i % 3 === 0) fx.audio.boom('pop', 0.4 + u * 0.4, i % 2 ? 0.4 : -0.4);
  }); }
  // Lock.
  const cols = 9; const rows = 6; const gy = base + H * 0.3; const gh = H * 0.7; const G = 4;
  fx.after(2.05, () => {
    fx.boom(v3(0, gy + gh / 2), 'digital', 1.5, C.turq, 0.3); fx.host.flash(v3(0, top), C.turq, 0.9, 2);
    for (let i = 0; i < cols; i++) { const x = W * (-1 + (2 * i) / (cols - 1)); const wait = Math.abs(i - (cols - 1) / 2) * 0.06;
      fx.after(wait, () => fx.line(v3(x, gy), v3(x, top), { life: G - wait, size: 0.24, a: scale(C.turq, 0.7), b: scale(C.turq, 0.35) }));
      for (let j = 0; j < rows; j++) fx.host.emit(x, gy + (gh * j) / (rows - 1), -29.5, 0, 0, 0, { life: G - 0.4, lifeVar: 0.03, size: 1, a: C.turq, b: C.ice, kind: KIND.square, twinkle: 0.3, drag: 1 }, wait + j * 0.05); }
    for (let j = 0; j < rows; j++) fx.after(j * 0.06, () => { const y = gy + (gh * j) / (rows - 1); fx.line(v3(-W, y), v3(W, y), { life: G - j * 0.06, size: j === rows - 1 ? 0.5 : 0.24, a: scale(C.turq, 0.7), b: scale(C.turq, 0.35) }); });
    fx.say('Lahat pataas.');
  });
  // Overflow: gold runs down every wire of the grid.
  fx.after(3, () => {
    fx.audio.boom('willow', 1.2, 0);
    fx.animate(2.7, 40, (t) => { const n = Math.max(3, Math.round(15 * fx.host.density)); for (let i = 0; i < n; i++) { const c = Math.floor(fx.rng() * (cols * 2 - 1)) / 2; const x = W * (-1 + (2 * c) / (cols - 1)); if (Math.abs(x) < W * t * 2.4) drip(fx, x, top, i % 3 ? C.gold : C.champagne, top); } });
  });
  fx.after(4.1, () => { for (const s of [-1, 1]) { const q = v3(s * X, top + 3 * k); fx.boom(q, s < 0 ? 'heavy' : 'peony', s < 0 ? 1.4 : 0.8, C.gold, 0.5); fan(fx, q.x, top, 9, 2.3, 0, 25, C.gold, { life: 2.3, trail: 1, gravity: 9 }); fan(fx, q.x, top, 5, 1.4, 0, 17, C.turq, { life: 1.9, gravity: 8 }); } });
};

/**
 * Sydney x Hong Kong. One dragon from each harbour: a gold one and a jade one. They meet over the arch, wind round each
 * other in a double helix as they climb, and dive back through the curtain of light their crossing opened.
 */
const harbour: Effect = (fx, p) => {
  const k = Math.max(0.6, fx.k); const W = fx.halfW; const crest = Math.min(fx.topY - 14 * k, Math.max(p.y - 4 * k, 30 * k)); const foot = 12 * k; const span = W * 1.02;
  fx.audio.signature('harbour', 0);
  const arch = (x: number): number => foot + (crest - foot) * (1 - Math.min(1, (x / span) ** 2));
  const A = 1.9; const B = 2.5; const D = 1.9; const T = A + B + D; const top = Math.min(fx.topY + 2, crest + 17 * k); const wide = Math.min(12 * k, W * 0.34);
  const ease = (u: number): number => u * u * (3 - 2 * u);
  /** Three movements joined without a corner: in along the arch, up in a helix, out over the water. */
  const path = (s: number) => (t: number): Vec3 => {
    if (t < A) { const u = t / A; const x = s * (span * 1.1 + (wide - span * 1.1) * u); return v3(x, arch(x) + 4 * k * Math.sin(u * Math.PI), -30 + s * 2); }
    if (t < A + B) { const u = (t - A) / B; const a = u * TAU * 1.5; const r = wide * (1 - 0.35 * u); return v3(s * Math.cos(a) * r, crest + (top - crest) * ease(u), -30 + s * Math.sin(a) * 7); }
    const u = (t - A - B) / D; const x0 = -s * wide * 0.65; return v3(x0 - s * (span * 1.25 - wide * 0.65) * u ** 1.25, top - (top - foot * 0.75) * Math.min(1.1, u * 1.35) ** 1.5 + 5 * k * Math.sin(Math.min(1, u) * Math.PI), -28 + s * 3);
  };
  const two = thin(fx, 0.5); const size = 13 * k; const length = 1.25;
  flyDragon(two, T, path(-1), { size, length, scales: [C.gold, C.red], spine: C.amber, belly: C.gold });
  flyDragon(two, T, path(1), { size, length, scales: [C.turq, C.blue], spine: C.ice, belly: C.silver });
  // The arch lights under them as they come in; where both have passed, it pours.
  for (let i = 0; i < 16; i++) for (const s of [-1, 1]) { const x0 = s * span * (1 - i / 16); const x1 = s * span * (1 - (i + 1) / 16); fx.after((A * i) / 16, () => fx.line(v3(x0, arch(x0), -31), v3(x1, arch(x1), -31), { life: T + 0.8 - (A * i) / 16, size: 0.42, a: s < 0 ? C.gold : C.turq, b: scale(C.gold, 0.6) })); }
  const per = Math.max(3, Math.round(11 * fx.host.density * Math.min(1, W / 55)));
  fx.after(A, () => {
    fx.boom(v3(0, crest), 'peony', 1.2, C.gold, 0.3); fx.say('Tabi po, tabi po!');
    fx.animate(B + D, 36, (t) => { const reach = Math.min(1, t / 1.4); for (let i = 0; i < per; i++) { const x = (fx.rng() * 2 - 1) * W * 0.95 * reach; drip(fx, x, arch(x), Math.abs(x) < 3 ? WARM : x < 0 ? C.gold : i % 3 ? C.turq : C.silver, arch(x)); } });
  });
  // The knot opens: both colours thrown out as one two-tone flower.
  fx.after(A + B, () => { const c = v3(0, top); fx.boom(c, 'heavy', 1.6, C.gold, 0.4); fx.burst(c, (i, n, r) => { const a = (i / n) * TAU; const l = 0.8 + 0.2 * Math.cos(a * 8) + r() * 0.05; return [Math.cos(a) * l, Math.sin(a) * l, (r() - 0.5) * 0.4]; }, 25, 260, (i, n) => (Math.cos((i / n) * TAU) < 0 ? star(C.gold, C.red, { m: C.amber, trail: 1 }) : star(C.turq, C.blue, { m: C.ice, trail: 1 }))); });
  // Each lands in the other's harbour.
  fx.after(T - 0.25, () => { for (const s of [-1, 1]) { fx.boom(v3(s * W * 0.7, 9 * k), 'willow', 0.9, s < 0 ? C.turq : C.gold, 0.3); fan(fx, s * W * 0.74, 2, 11, 2, 0, 27, s < 0 ? C.turq : C.gold, { m: WARM, life: 2.2, trail: 1 }); } });
};

const heartAt = (t: number): P2 => [(16 * Math.sin(t) ** 3) / 17, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 17 + 0.1];
/** Paris x Seoul: two comets circle each other, draw one heart together, and the heart falls as petals. */
const eternal: Effect = (fx, p) => {
  const k = fx.k; const R = Math.min(19 * k, fx.halfW * 0.78); const c = v3(stand(fx, p, R), level(fx, p.y, R)); const T1 = 1.9; const T2 = 1.3; const cols = [C.rose, C.violet] as const;
  fx.audio.signature('eternal', fx.pan(c));
  fx.audio.boom('chime', 0.8, fx.pan(c));
  const start = heartAt(0);
  // The orbit tightens until both reach the dip of the heart.
  const orbit = (s: number, t: number): Vec3 => { const u = Math.min(1, t / T1); const a = t * 5.2 + (s > 0 ? 0 : Math.PI); const r = R * 1.05 * (1 - u) ** 0.8; return v3(c.x + Math.cos(a) * r, c.y + start[1] * R * u + Math.sin(a) * r * 0.62, -30 + Math.sin(a) * 4); };
  const comet = (q: Vec3, v: Vec3, col: RGB): void => {
    fx.host.emit(q.x, q.y, q.z, 0, 0, 0, flash(LIVE, 1.7 * k, scale(WARM, 0.8)));
    fx.host.emit(q.x, q.y, q.z, 0, 0, 0, { life: 1, size: 0.75, a: col, b: scale(col, 0.3), drag: 1 });
    fx.host.emit(q.x, q.y, q.z, v.x * -0.1 + fx.r(-2, 2), v.y * -0.1 + fx.r(-2, 2), 0, { life: 1.1, lifeVar: 0.4, size: 0.4, a: C.champagne, b: col, twinkle: 1, gravity: 2.5, kind: KIND.spark });
  };
  fx.animate(T1, 60, (t) => { for (const s of [-1, 1]) { const q = orbit(s, t); const n = orbit(s, t + 0.02); comet(q, v3((n.x - q.x) * 50, (n.y - q.y) * 50), cols[s > 0 ? 0 : 1]!); } });
  const hold = 1.5;
  fx.after(T1, () => {
    fx.boom(v3(c.x, c.y + start[1] * R), 'soft', 0.9, C.rose, 0.2);
    fx.animate(T2, 60, (_t, u) => { const e = u * u * (3 - 2 * u); for (const s of [-1, 1]) {
      const [x, y] = heartAt(e * Math.PI); const q = v3(c.x + s * x * R, c.y + y * R); comet(q, v3(0, 0), cols[s > 0 ? 0 : 1]!);
      const life = (1 - u) * T2 + hold; for (const f of [1, 0.9]) fx.host.emit(c.x + s * x * R * f, c.y + y * R * f, -30, 0, 0, 0, { life, lifeVar: 0.03, size: f === 1 ? 0.75 : 0.45, a: scale(cols[s > 0 ? 0 : 1]!, 0.8), b: scale(C.rose, 0.8), drag: 1, twinkle: 0.15 });
    } });
  });
  // They meet at the tip; the heart fills and beats once.
  const leaves: Leaf[] = [];
  for (let i = 0; i < Math.round(76 * Math.max(0.6, fx.host.density)); i++) { const a = i * 2.39996; const f = 0.2 + 0.78 * Math.sqrt(fx.rng()); const [x, y] = heartAt(a); leaves.push({ x: c.x + x * R * f, y: c.y + y * R * f, col: pick(fx.rng, [C.rose, C.rose, C.red, C.pink, BLUSH]), ph: fx.r(0, 6), s: fx.r(1.1, 1.65) }); }
  fx.after(T1 + T2, () => {
    fx.boom(c, 'heavy', 1.4, C.rose, 0.4); fx.say('Tayo na lang ulit?');
    for (let i = 0; i < 3; i++) fx.burst(c, 'heart', (R / k) * (0.8 - i * 0.22), 90 - i * 22, { life: 1.6, size: 0.5, a: i === 1 ? BLUSH : C.rose, b: C.red, drag: 4, gravity: 1, hold: 1, trail: 0.12 });
    fx.after(0.25, () => fx.burst(c, 'heart', (R / k) * 1.45, 120, star(C.champagne, C.rose, { life: 1.5, trail: 0.3, drag: 3 })));
  });
  fx.after(T1 + T2 + hold - 0.35, () => { fx.audio.boom('willow', 0.7, fx.pan(c)); petalFall(fx, 4.2, leaves, 10.5, (i) => ((i * 0.37) % 1) * 1.1, 4.5); });
};

/** Brazil x Philippines: banderitas from end to end of the sky, two samba fans under them, paper everywhere. */
const fiesta: Effect = (fx, p) => {
  const k = fx.k; const W = fx.halfW; const T = 6.4; const top = Math.min(fx.topY + 7, p.y + 21 * k);
  fx.audio.signature('fiesta', 0);
  const lines = [{ y: top, sag: 6 * k, dir: 1 }, { y: top - 8 * k, sag: 8 * k, dir: -1 }] as const; const step = 5.4 * k;
  const n = Math.ceil((2 * W * 1.02) / step); const cols = [C.red, C.gold, C.blue, C.green, C.pink, C.amber] as const;
  fx.animate(T, 30, (t, u) => {
    const dim = Math.min(1, (1 - u) * 6);
    for (const [j, q] of lines.entries()) {
      const rope = (i: number): Vec3 => { const x = -W * 1.02 + i * step; const v = (((x / W) * 1.5 + 4 + j * 0.5) % 1) * 2 - 1; return v3(x, q.y - q.sag * (1 - v * v) * 0.8 + Math.sin(t * 2 + i * 0.5) * 0.4 * k, -31 - j); };
      // Strung by a running spark, one line from each side.
      const shown = Math.min(n, (t - j * 0.35) * n * 0.95);
      for (let m = 0; m < shown; m++) {
        const i = q.dir > 0 ? m : n - 1 - m; const a = rope(i); const b = rope(i + 1); const col = scale(cols[(i + j * 2) % cols.length]!, 0.72 * dim);
        fx.line(a, b, { life: LIVE, size: 0.2, a: scale(WARM, 0.5 * dim) });
        // The flag hangs from its string and flutters at the tip.
        const flut = Math.sin(t * 5 + i * 1.3 + j) * 0.8 * k; const h = 4.6 * k; const at = (e: number, d: number): Vec3 => v3(a.x + (b.x - a.x) * (0.12 + 0.76 * (0.5 + (e - 0.5) * (1 - d))) + flut * d * d, a.y + (b.y - a.y) * e * (1 - d) - h * d, a.z);
        for (let r = 0; r < 4; r++) fx.line(at(0, r / 4), at(1, r / 4), { life: LIVE, size: 1.2 * k, a: scale(col, 0.62) });
        for (const e of [0, 1]) fx.line(at(e, 0), at(0.5, 1), { life: LIVE, size: 0.3, a: col });
      }
      if (shown < n) { const s = rope(q.dir > 0 ? shown : n - shown); fx.host.emit(s.x, s.y, -29, 0, 0, 0, { life: 0.5, size: 1.3, a: WARM, b: C.gold, kind: KIND.spark, drag: 1 }); }
    }
  });
  const R = Math.min(20 * k, W * 0.46); const X = Math.min(W * 0.5, 34 * k); const y = Math.max(9, top - 21 * k - R * 1.05);
  for (const s of [-1, 1]) fx.after(1.3 + (s + 1) * 0.2, () => {
    const o = v3(s * X, y); fx.boom(o, 'peony', 0.9, s < 0 ? C.green : C.pink, 0.3);
    for (let i = 0; i < 9; i++) { const u = i / 8 - 0.5; plume(fx, o, UP - u * 2.9, R * 0.2, R * 0.8, hue((s < 0 ? 0.3 : 0.82) + i * 0.045, 1.35), C.gold, 3.5, Math.abs(u) * 0.5, 0.15); }
    for (let i = 0; i < 9; i++) { const a = (i / 8) * Math.PI; lock(fx, o, Math.cos(a) * R * 0.15, Math.sin(a) * R * 0.15, WARM, 0.9, 3.4, 0.4); }
  });
  [2.4, 2.75, 2.92, 3.4, 3.75, 3.92].forEach((t, i) => fx.after(t, () => { const s = i % 2 ? 1 : -1; confetti(fx, s * W * 0.9, 6, UP + s * 0.42, 0.25, 48, 26); fx.audio.boom('pop', 0.6, s * 0.7); }));
  fx.after(3, () => fx.say('Pit Señor! E aí, tudo bem?'));
  fx.after(4.7, () => { const c = v3(0, y + R); fx.boom(c, 'heavy', 1.5, C.gold, 0.5); confetti(fx, 0, y + R * 0.6, UP, 3.1, 48, 190); for (const s of [-1, 1]) fan(fx, s * X, y, 9, 2.6, 0, 26, s < 0 ? C.gold : C.amber, { life: 2 }); });
};

/** Canada x Japan: under the northern lights, gold flowers open without a sound. */
const aurorahanabi: Effect = (fx, p) => {
  const k = fx.k; const W = fx.halfW; const X = Math.min(W * 0.62, 44 * k); const cy = level(fx, p.y - 5, 16 * k); const tall = W < 40;
  fx.audio.signature('aurorahanabi', 0);
  aurora(fx, 4.4, 0.95, 0.72);
  const rings = (n: number, tip: RGB): Ring[] => [{ n, r: 1, edge: C.gold, base: C.kin }, { n, r: 0.6, edge: tip, base: C.gold, turn: Math.PI / n }];
  ([[-1, -9, 11, 6, BLUSH], [0.98, -7, 11, 8, MINT], [-0.42, 5, 12, 8, LILAC], [0.5, 9, 12, 6, BLUSH]] as const).forEach(([x, y, r, n, tip], i) => fx.after(1 + i * 0.6, () => {
    const q = v3(x * X, cy + y * k * (tall ? 1.7 : 1)); fx.host.flash(q, C.gold, 0.7, 1.2); fx.audio.boom('soft', 0.35, fx.pan(q)); flower(fx, q, tall ? r * 0.85 : r, rings(n, tip), 3.2, 1.5);
  }));
  // Tahimik na tahimik. Tapos, wow.
  fx.after(4.1, () => {
    const c = v3(0, cy + 2 * k); fx.boom(c, 'heavy', 1.6, C.gold, 0.4); fx.say('…wow.');
    flower(fx, c, Math.min(22, (W * 0.86) / k), [{ n: 12, r: 1, edge: C.gold, base: C.amber, w: 0.98 }, { n: 12, r: 0.72, edge: BLUSH, base: C.rose, turn: Math.PI / 12 }, { n: 8, r: 0.42, edge: WARM, base: C.gold }], 3.4, 2.2);
    fx.burst(c, 'chrysanthemum', 33, 110, weep(C.kin, { life: 3.8 }));
  });
};

/** New York x London: one clock, two hands, and at twelve a star and a crown share the sky. */
const alliance: Effect = (fx, p) => {
  const k = fx.k; const R = Math.min(20 * k, fx.halfW * 0.82); const o = v3(stand(fx, p, R * 1.12), level(fx, p.y, R)); const T = 3.2;
  fx.audio.signature('alliance', fx.pan(o));
  fx.boom(o, 'ring', 0.9, C.ice, 0.3);
  const rim = (r: number, n: number, col: RGB, size: number): void => { for (let i = 0; i < n; i++) { const a = (i / n) * TAU; lock(fx, o, Math.cos(a) * r, Math.sin(a) * r, col, size, T, (i / n) * 0.25); } };
  rim(R, fx.count(150), C.gold, 0.55); rim(R * 1.07, fx.count(110), C.ice, 0.36);
  for (let i = 0; i < 12; i++) { const a = UP - (i * TAU) / 12; const big = i % 3 === 0; for (let j = 0; j < (big ? 6 : 3); j++) lock(fx, o, Math.cos(a) * R * (0.93 - j * 0.03), Math.sin(a) * R * (0.93 - j * 0.03), big ? WARM : C.gold, big ? 0.85 : 0.6, T, 0.3 + i * 0.03); }
  // From five to twelve the easy way: the minute hand runs a whole hour to catch up.
  fx.animate(T, 30, (t, u) => {
    const tick = Math.min(1, Math.floor(u * 1.12 * 24 + 0.5) / 24 + 0.012 * Math.sin(t * 40)); const g = Math.min(1, t * 2.5); const left = 1 - tick;
    for (const [turns, len, size, col] of [[left / 12, 0.52, 1.25, FLAG_RED], [left, 0.84, 0.8, C.ice]] as const) {
      const a = UP + turns * TAU; const tip = v3(o.x + Math.cos(a) * R * len * g, o.y + Math.sin(a) * R * len * g, -29.5);
      fx.line(v3(o.x - Math.cos(a) * R * 0.1, o.y - Math.sin(a) * R * 0.1, -29.5), tip, { life: LIVE, size, a: scale(col, 0.85) }); fx.host.emit(tip.x, tip.y, -29.4, 0, 0, 0, flash(LIVE, 1, WARM));
    }
    fx.host.emit(o.x, o.y, -29.3, 0, 0, 0, flash(LIVE, 1.6, C.gold));
  });
  for (const t of [0.5, 1.3, 2.1, 2.9]) fx.after(t, () => { fx.audio.boom('chime', 1, fx.pan(o)); fx.host.flash(o, C.gold, 0.35, 3); });
  fx.after(T, () => {
    fx.boom(o, 'heavy', 1.8, WARM, 0.6); fx.say('Ala-una na ro’n? Party pa rin.');
    // The rim flies off: New York's colours on the left, London's gold on the right.
    for (let i = 0; i < 72; i++) { const a = (i / 72) * TAU; const l = Math.cos(a) < 0; const v = R * 1.5; fx.host.emit(o.x + Math.cos(a) * R, o.y + Math.sin(a) * R, -31, Math.cos(a) * v, Math.sin(a) * v, 0, star(l ? [C.red, WARM, C.blue][i % 3]! : C.gold, l ? C.ice : C.kin, { life: 2.2, trail: 0.7, drag: 2.4 })); }
    const life = 3.6; const h = R * 1.75; const gap = 1.3 * k;
    const half = (r: number): P2[] => [0, 1, 2, 3, 4, 5].map((i) => { const a = UP + (i * TAU) / 10; const l = i % 2 ? 0.42 : 1; return [Math.min(0, Math.cos(a) * l * r), Math.sin(a) * l * r] as const; });
    const l = v3(o.x - gap, o.y - h * 0.02);
    sketch(fx, l, h, [{ pts: half(0.58), col: C.red, close: true, size: 0.62 }, { pts: half(0.49), col: C.red }, { pts: half(0.39), col: WARM, size: 0.55 }, { pts: half(0.3), col: WARM, size: 0.45 }, { pts: half(0.21), col: C.blue, size: 0.7 }, { pts: half(0.12), col: C.blue, size: 0.7 }], life, { gap: 0.62 });
    const r = v3(o.x + gap, o.y); sketch(fx, r, h, HALF_CROWN, life, { gap: 0.6 }); crownFill(fx, r, h, life, C.purple, [1]);
  });
  fx.after(T + 2.6, () => { fx.audio.boom('crackle', 0.9, fx.pan(o)); for (let i = 0; i < 64; i++) { const a = (i / 64) * TAU; const v = R * 0.9; fx.host.emit(o.x + Math.cos(a) * R * 1.15, o.y + Math.sin(a) * R * 1.15, -31, Math.cos(a) * v, Math.sin(a) * v, 0, weep(i % 2 ? C.kin : C.silver, { life: 2.6, trail: 1.1 })); } });
};

/** Liuyang x Cebu: a dragon that swallows lightning. */
const dragonkidlat: Effect = (fx, p) => {
  const k = Math.max(0.62, fx.k); const W = fx.halfW; const T1 = 2.9; const T2 = 2.9; const y0 = Math.min(p.y, fx.topY - 10 * k); const size = 15.5 * k;
  fx.audio.signature('dragonkidlat', -0.8);
  const path = (t: number): Vec3 => { const u = t / (T1 + T2); return v3(-W * 0.82 + u * W * 1.5, y0 + Math.sin(t * 1.9) * 8 * k, -30 + Math.cos(t * 1.3) * 5); };
  const length = Math.min(2.3, 0.62 * (T1 + T2));
  /** A small arc jumping between two places on the body. */
  const arc = (t: number, wide: number, size2: number): void => { const a = path(t - fx.r(0.2, length * 0.8)); const q = fx.r(0, TAU); const l = fx.r(0.5, 1) * wide * k; fx.bolt(a, v3(a.x + Math.cos(q) * l, a.y + Math.sin(q) * l, a.z), C.ice, size2, 0.22, 0); };
  flyDragon(fx, T1, path, { size, length, scales: [scale(C.blue, 0.6), scale(C.ice, 0.5)], spine: scale(C.gold, 0.6), belly: scale(C.blue, 0.6) });
  fx.after(0.8, () => fx.animate(T1 - 0.8, 6, (t) => arc(t + 0.8, 8, 0.26)));
  fx.after(T1, () => {
    const c = path(T1); const sky = fx.topY + 15;
    for (const [x, s] of [[-7, 1], [12, 0.6]] as const) fx.bolt(v3(c.x + x * k, sky), c, C.ice, s, 0.7); fx.bolt(c, v3(c.x + 3 * k, 3), C.ice, 0.6, 0.5, 1);
    fx.boom(c, 'thunder', 1.8, C.ice, 0.6); fx.shockwave(c, 26, C.ice); fx.say('Okay lang siya. Busog.');
    // Struck: every scale lights up, gold on blue, and the light spills off the body.
    flyDragon(fx, T2, (t) => path(t + T1), { size: size * 1.12, length, scales: [C.gold, C.blue], spine: WARM, belly: C.ice });
    fx.animate(T2, 30, (t) => {
      for (let i = 0; i < 5; i++) { const q = path(t + T1 - 0.15 - fx.rng() * length); const a = fx.r(0, TAU); const v = fx.r(7, 18) * k; fx.host.emit(q.x, q.y, q.z, Math.cos(a) * v, Math.sin(a) * v, 0, { life: 0.8, lifeVar: 0.4, size: 0.42, a: i % 2 ? C.gold : C.ice, b: i % 2 ? C.amber : C.blue, trail: 0.22, drag: 2 }); }
      if (Math.round(t * 30) % 3 === 0) arc(t + T1, 15, 0.36);
    });
  });
  fx.after(T1 + T2, () => {
    const c = path(T1 + T2); const o = v3(Math.min(c.x, Math.max(0, W - 26 * k)), c.y); fx.boom(o, 'heavy', 1.7, C.gold, 0.6);
    fx.burst(o, 'chrysanthemum', 25, 260, petal(C.ice, C.blue, { trail: 0.55, life: 2.4 })); fx.shape(o, 'bolt', 21, 420, { life: 2.4, size: 0.46, a: scale(C.gold, 0.85), b: scale(C.amber, 0.6), drag: 5, hold: 1.5, gravity: 4 });
    fx.burst(o, 'willow', 27, 110, willow(C.gold, { life: 3 }));
  });
};

export const FESTIVAL_EFFECTS: Record<string, Effect> = { singapore, seoul, rio, montreal, liuyang, rhine, taipei, cebu, hanabisugbo, singularity, skyline, harbour, eternal, fiesta, aurorahanabi, alliance, dragonkidlat };
