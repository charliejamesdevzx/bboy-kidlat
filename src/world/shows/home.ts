import type { RGB, Style, Vec3 } from '../../engine/particle';
import { KIND } from '../../engine/particle';
import { flyDragon, flyPhoenix } from '../../fireworks/creatures';
import { v3 } from '../../fireworks/fx';
import { C, hue, mix, scale } from '../../fireworks/palette';
import { DroneSwarm } from '../../scene/swarm';
import { ANCHORS, SKYLINES } from '../skylines';
import { star, weep, type Show } from '../show';

const TAU = Math.PI * 2;
const WARM_WHITE: RGB = [1.25, 1.12, 0.9];
const FLAG_BLUE: RGB = [0.1, 0.34, 1.7];
const FLAG_RED: RGB = [1.6, 0.1, 0.12];

/** Capiz colours: the star, its inner rim and the lamps around it. */
type Capiz = readonly [RGB, RGB, RGB];
export const PULA: Capiz = [[1.7, 0.16, 0.1], C.gold, WARM_WHITE];
export const BERDE: Capiz = [[0.2, 1.35, 0.55], WARM_WHITE, C.gold];
export const ASUL: Capiz = [[0.2, 0.55, 1.75], WARM_WHITE, [1.6, 0.2, 0.2]];
export const GINTO: Capiz = [C.gold, [1.7, 0.16, 0.1], C.champagne];

/** A corner of the five-pointed star, 0..9: points and valleys in turn, turned by `a0`. */
const corner = (i: number, a0: number): readonly [number, number] => { const a = a0 + (i * TAU) / 10; const l = i % 2 ? 0.42 : 1; return [Math.cos(a) * l, Math.sin(a) * l]; };

/** A capiz parol: a lantern star with a second rim inside it, a ring of chasing lamps and two long paper tails. */
function parol(s: Show, bar: number, bars: number, at: (u: number, t: number) => Vec3, r: number, hues: Capiz, turn = 0.35): void {
  const { fx } = s; const [outer, inner, lamps] = hues;
  s.motion(bar, bars, (u, t) => {
    const p = at(u, t); const grow = Math.min(1, u * 5) * r; const a0 = Math.PI / 2 + Math.sin(t * 0.9) * turn;
    const pt = (i: number, l: number): Vec3 => { const [x, y] = corner(i, a0); return v3(p.x + x * l * grow, p.y + y * l * grow); };
    const live = 0.085; const dim = Math.min(1, (1 - u) * 6);
    for (let i = 0; i < 10; i++) {
      fx.line(pt(i, 1), pt(i + 1, 1), { life: live, size: 0.36, a: scale(outer, 0.85 * dim) });
      fx.line(pt(i, 0.6), pt(i + 1, 0.6), { life: live, size: 0.2, a: scale(inner, 0.65 * dim) });
      if (i % 2 === 0) fx.line(pt(i, 0.6), pt(i, 1), { life: live, size: 0.16, a: scale(inner, 0.5 * dim) });
    }
    fx.host.emit(p.x, p.y, p.z, 0, 0, 0, { life: live, size: 1.5, a: scale(C.gold, 0.7 * dim), drag: 1 });
    for (let i = 0; i < 20; i++) {
      const on = (i + Math.floor(t * 7)) % 4 === 0 ? 1 : 0.42; const a = (i / 20) * TAU;
      fx.host.emit(p.x + Math.cos(a) * grow * 1.18, p.y + Math.sin(a) * grow * 1.18, p.z, 0, 0, 0, { life: live, size: 0.6, a: scale(lamps, on * dim), drag: 1 });
    }
    // Tails of cut paper, hanging from the two lower points and swinging a beat behind the star.
    for (const q of [4, 6]) { const b = pt(q, 1); for (let i = 1; i <= 11; i++) fx.host.emit(b.x + Math.sin(t * 2.2 - i * 0.45 + q) * i * 0.11, b.y - i * grow * 0.11, b.z, 0, 0, 0, { life: live, size: 0.52 - i * 0.025, a: scale(i % 2 ? lamps : outer, 0.62 * dim * (1 - i * 0.045)), drag: 1 }); }
  });
  s.at(bar, () => fx.audio.boom('chime', 0.6, fx.pan(at(0, 0))));
}

/**
 * The parol shell, Cebu's own: it bursts into a lantern star inside its ring, then the two
 * tails let go and hang. White as it opens, its colour as it holds, gold as it dies.
 */
export function parolShell(s: Show, bar: number, nx: number, ny: number, r: number, hues: Capiz, secs = 3.2): void {
  const { fx } = s; const [outer, inner, lamps] = hues;
  s.shell(bar, nx, ny, outer, (p) => {
    const d = 5; const R = r * s.k;
    const lock = (x: number, y: number, col: RGB, size: number): void => { fx.host.emit(p.x, p.y, p.z, x * R * d, y * R * d, 0, { life: secs, lifeVar: 0.08, size, a: WARM_WHITE, m: scale(col, 0.85), b: scale(mix(col, C.gold, 0.6), 0.35), drag: d, hold: secs * 0.6, gravity: 1.6, twinkle: 0.2, trail: 0.1 }); };
    const per = Math.max(5, Math.round(r * s.k * 0.9 * Math.max(0.65, fx.host.density)));
    for (let i = 0; i < 10; i++) for (let j = 0; j < per; j++) {
      const u = j / per; const [x0, y0] = corner(i, Math.PI / 2); const [x1, y1] = corner(i + 1, Math.PI / 2);
      const x = x0 + (x1 - x0) * u; const y = y0 + (y1 - y0) * u;
      lock(x, y, outer, 0.48); if (j % 2 === 0) lock(x * 0.56, y * 0.56, inner, 0.36);
    }
    const ring = fx.count(34);
    for (let i = 0; i < ring; i++) { const a = (i / ring) * TAU; lock(Math.cos(a) * 1.25, Math.sin(a) * 1.25, lamps, 0.55); }
    lock(0, 0, C.gold, 1.4);
    for (const q of [4, 6]) { const [x, y] = corner(q, Math.PI / 2); for (let i = 0; i < 4; i++) fx.host.emit(p.x + x * R, p.y + y * R, p.z, x * (1 + i * 1.1) * s.k, -(1.5 + i * 2.2) * s.k, 0, { life: secs + 0.6 - i * 0.2, size: 0.34, a: lamps, m: outer, b: C.ember, trail: 1.5, drag: 0.75, gravity: 3.4, twinkle: 0.75 }, 0.15); }
  }, { size: r / 14, boom: 'soft', smoke: 0.2 });
}

/** Fans all along one shore, running from the edge towards the bridge: the two banks take turns. */
export function shore(s: Show, bar: number, side: 1 | -1, col: RGB, power: number, n = 5): void {
  s.run(bar, 0.4, n, (_u, i) => s.fan(v3(s.x(side * (0.97 - i * 0.13)), 0.6), { n: 4, spread: 0.62, lean: -side * 0.08, power: power + i * 1.5, col, col2: C.amber, life: 1.5, tail: 0.8, glitter: 0.35, quiet: i % 2 > 0 }));
}

/** The sun of the flag: a disc and eight sheaves of three rays. It opens from the middle. */
export function sun(s: Show, bar: number, bars: number, p: () => Vec3, r: number): void {
  const { fx } = s; const hold = bars * s.bar;
  const lock = (o: Vec3, x: number, y: number, size: number, col: RGB, wait: number): void => { fx.host.emit(o.x, o.y, o.z, x * 4, y * 4, 0, { life: hold, lifeVar: 0.04, size, a: scale(mix(col, C.white, 0.5), 0.8), m: scale(col, 0.75), b: scale(mix(col, C.amber, 0.25), 0.5), drag: 4, hold: hold * 0.7, gravity: 0.25, twinkle: 0.2 }, wait); };
  s.at(bar, () => {
    const o = p();
    const n = fx.count(170);
    for (let i = 0; i < n; i++) { const a = i * 2.39996; const l = Math.sqrt((i + 0.5) / n) * r * 0.36; lock(o, Math.cos(a) * l, Math.sin(a) * l, 0.6, C.gold, 0); }
    for (let k = 0; k < 8; k++) for (const [da, len, w] of [[0, 1, 5], [-0.17, 0.8, 3], [0.17, 0.8, 3]] as const) {
      const a = Math.PI / 2 + (k * TAU) / 8 + da; const m = Math.round(15 * Math.max(0.7, fx.host.density));
      for (let i = 0; i < m; i++) for (let q = 0; q < w; q += 2) { const u = i / (m - 1); const l = r * (0.44 + u * (len - 0.44)); const off = (q - (w - 1) / 2) * 0.2 * (1 - u) * (r / 14); lock(o, Math.cos(a) * l - Math.sin(a) * off, Math.sin(a) * l + Math.cos(a) * off, 0.5, mix(C.gold, C.amber, u), 0.25 + k * 0.05); }
    }
    fx.boom(o, 'soft', 1.1, C.gold, 0.3);
  });
}

/** Luzon, Visayas, Mindanao. */
export function threeStars(s: Show, bar: number, bars: number, p: () => Vec3, d: number, size: number): void {
  // On a wide sky the lower stars step outwards, clear of the bridge towers.
  const [sx, sy] = s.W < 40 ? [1.15, -0.5] : [1.55, -0.28];
  [[-sx, sy], [0, 1.02], [sx, sy]].forEach(([x, y], i) => s.at(bar + i * 0.5, () => {
    const o = p(); const q = v3(o.x + x! * d, o.y + y! * d); const hold = bars * s.bar - i * 0.5 * s.bar;
    s.fx.shape(q, 'star', size, 150, { life: hold, lifeVar: 0.05, size: 0.42, a: scale(C.gold, 0.8), b: scale(C.amber, 0.6), drag: 5, hold: hold * 0.7, twinkle: 0.3 });
    s.fx.boom(q, 'chime', 0.8, C.gold, 0.2);
  }));
}

/** Blue from one shore, red from the other, white between: the flag as movement rather than a picture. */
export function flagWings(s: Show, bar: number, power: number, n = 5): void {
  s.at(bar, () => {
    for (let i = 0; i < n; i++) for (const side of [-1, 1]) s.fan(v3(s.x(side * (0.3 + (i / n) * 0.66)), 0.6), { n: 5, spread: 0.6, lean: side * 0.32, power, col: side < 0 ? FLAG_BLUE : FLAG_RED, col2: side < 0 ? C.ice : C.amber, tail: 1, glitter: 0.25, quiet: i > 0 });
    s.fan(v3(0, 0.6), { n: 3, spread: 0.25, power: power * 1.1, col: WARM_WHITE, tail: 1, quiet: true });
  });
}

/**
 * Cebu. It starts the way New Year really starts here: one lit star in a window, then the
 * neighbours, then the whole barangay, and only then the whole country.
 */
export function cebu(s: Show): void {
  const { fx, k, world } = s;
  s.cam(0, { y: 5, z: 66, ly: 21 }, 3);
  s.at(0, () => world.setParty(0.15));
  s.say(0.35, 'Cebu, 11:59 PM. Ania na ang tanan.');
  s.lanterns(0.2, 3, 9);
  // The two shores call to each other, softly at first.
  shore(s, 1.2, -1, C.gold, 13, 3); shore(s, 2.1, 1, C.gold, 14, 3); shore(s, 2.7, -1, C.amber, 16, 4);
  // One parol. Then another, and another.
  parol(s, 0.7, 6.6, (_, t) => v3(0, s.y(0.5) + Math.sin(t * 0.8) * 0.6), 8.5 * k, PULA);
  parol(s, 1.8, 5.5, (_, t) => v3(s.x(-0.56), s.y(0.34) + Math.sin(t * 0.9 + 1) * 0.6), 6.2 * k, BERDE);
  parol(s, 2.4, 4.9, (_, t) => v3(s.x(0.56), s.y(0.34) + Math.sin(t * 0.85 + 2) * 0.6), 6.2 * k, ASUL);
  // Sinulog: two steps forward, one step back, all the way over the water. Forward is loud and tall,
  // the step back is low and soft, so the dance can be seen as well as heard.
  const step = [0, 1, 2, 1, 2, 3, 2, 3, 4, 3, 4, 5, 4, 5, 6, 5];
  step.forEach((q, i) => s.at(3 + i * 0.25, () => {
    const on = q > (step[i - 1] ?? -1);
    for (const side of [-1, 1]) {
      const x = side * (0.95 - q * 0.135);
      s.fan(v3(s.x(x), 0.6), { n: on ? 5 : 3, spread: on ? 0.7 : 1.3, lean: -side * (on ? 0.16 : -0.1), power: on ? 29 + q * 2.6 : 15, col: on ? (i % 2 ? PULA[0] : C.gold) : C.amber, col2: C.gold, tail: on ? 1 : 0.5, size: on ? 0.5 : 0.36, quiet: side > 0 || !on });
    }
    if (on) world.glow({ pulse: 0.5 });
  }));
  s.at(3, () => world.setParty(0.6));
  // The barangay answers: small, uneven, from everybody's own backyard.
  for (let i = 0; i < 22; i++) {
    const b = 4 + (i / 22) * 3.5 + s.rng() * 0.08; const x = -0.95 + ((i * 0.618) % 1) * 1.9;
    s.bloom(b, x, 0.02 + s.rng() * 0.26, [{ r: 6 + s.rng() * 3.5, n: 44, a: hue(s.rng(), 1.3), b: C.gold, o: { life: 1.6, trail: 0.4 } }], { size: 0.45, boom: 'pop', smoke: 0.2, rise: 0.55 });
  }
  s.say(5.2, 'Tita, atras! Bata, ang torotot!');
  // Then the lanterns go up into the sky themselves.
  const big = Math.min(11, s.W * 0.2 / k);
  parolShell(s, 6, -0.5, 0.7, big, ASUL); parolShell(s, 6.5, 0.5, 0.7, big, PULA); parolShell(s, 7, 0, 0.84, big * 1.25, GINTO, 2.8);
  s.row(7.5, 7, { n: 5, spread: 0.9, col: C.gold, power: 34, leanOut: 0.2 });
  // The words get a dark sky to themselves.
  s.cam(7.8, { y: 7, z: 70, ly: 24 }, 2);
  // Under the words the shores keep talking, low, and the bridge lights up to answer.
  shore(s, 8.4, -1, FLAG_BLUE, 12); shore(s, 8.9, 1, FLAG_RED, 12); shore(s, 9.4, -1, C.gold, 14); shore(s, 9.65, 1, C.gold, 14);
  for (const [b, v] of [[8.4, 0.9], [8.75, 0.5], [8.9, 0.9], [9.25, 0.5], [9.4, 1]] as const) s.at(b, () => world.setParty(v));
  parolShell(s, 10, -0.56, 0.74, big * 0.85, BERDE, 2.4); parolShell(s, 10.25, 0.56, 0.74, big * 0.85, PULA, 2.4);
  s.words(8.1, 'MABUHAY\nANG PILIPINAS!', 0.68, 10, (x) => (x < 0.36 ? FLAG_BLUE : x > 0.64 ? FLAG_RED : WARM_WHITE), 1.9);
  s.lanterns(8, 4, 16);
  // Fiesta: parols wheel over the harbour with flowers opening behind them.
  parol(s, 10.4, 3.7, (_, t) => v3(s.x(-0.6) + Math.cos(t) * 1.5, s.y(0.52) + Math.sin(t) * 1.5), 8.5 * k, GINTO, 1.2);
  parol(s, 10.7, 3.4, (_, t) => v3(s.x(0.6) - Math.cos(t) * 1.5, s.y(0.52) + Math.sin(t) * 1.5), 8.5 * k, ASUL, -1.2);
  s.at(10.5, () => world.setParty(1));
  s.wave(11, 1, 8, 0, (u) => ({ n: 5, spread: 0.9, power: 30, col: hue(u * 0.8, 1.3), col2: C.gold }));
  s.wave(12, 1, 8, 1, (u) => ({ n: 3, spread: 0.5, lean: 0.25, power: 36, col: hue(u, 1.3), col2: C.gold }));
  s.wave(12.5, 1, 8, -1, (u) => ({ n: 3, spread: 0.5, lean: -0.25, power: 36, col: hue(u + 0.5, 1.3), col2: C.gold }));
  s.shell(12, 0, 0.66, C.amber, (p) => s.senrin(p, 24, 13, 20, (i) => hue(i * 0.19, 1.3), 5), { size: 0.7 });
  s.bloom(13, 0, 0.8, [{ r: 25, n: 230, a: C.gold, b: C.kin, look: 'weep', o: { life: 3 } }, { r: 11, n: 70, a: FLAG_RED, look: 'dot' }], { size: 1.1 });
  // Everything stops, and the sun comes up at midnight.
  s.at(13.7, () => world.setParty(0.1)); s.glow(13.7, { neon: 0.05, windows: 0.15 });
  s.cam(13.7, { y: 6, z: 74, ly: 26 }, 1.6);
  const mid = (): Vec3 => v3(0, s.y(0.55)); const r = Math.min(15 * k, s.W * 0.42);
  sun(s, 14.15, 3.7, mid, r);
  threeStars(s, 14.9, 2.9, mid, r * 1.5, 7);
  s.say(14.7, 'Bagong taon. Bagong pag-asa.');
  s.at(15.5, () => world.setParty(0.8)); s.glow(15.5, { neon: 0.8, windows: 0.8 });
  flagWings(s, 15.5, 30, 3); flagWings(s, 16, 34, 4); flagWings(s, 16.5, 38, 5); flagWings(s, 17, 42, 6);
  s.wave(17.25, 0.6, 7, 0, { n: 3, spread: 0.4, power: 38, col: C.gold });
  // Midnight. The year is written in the middle; the gold falls around it, never through it.
  s.cam(17.6, { y: 7, z: 82, ly: 26 }, 1);
  s.at(17.7, () => world.setParty(0.1)); s.glow(17.7, { neon: 0.05, windows: 0.15 });
  s.at(18, () => world.setParty(1)); s.glow(18, { neon: 1, windows: 0.9 });
  s.words(18, '2027', 0.58, 25, (_, y) => scale(mix(C.amber, C.gold, y), 0.65), 2.2, { n: 620 });
  s.at(18, () => {
    fx.boom(v3(0, s.y(0.75)), 'heavy', 1.9, C.gold, 0.6);
    for (const [x, y, rad] of [[-0.78, 0.72, 24], [0.78, 0.72, 24], [-0.4, 0.98, 21], [0.4, 0.98, 21]] as const) fx.burst(s.p(x, s.W < 40 ? y + 0.12 : y), 'chrysanthemum', rad, 190, weep(C.kin, { life: 6.2, trail: 2, gravity: 3.6 }));
    for (const side of [-1, 1]) fx.burst(s.p(side * 0.78, 0.72), 'chrysanthemum', 13, 90, star(WARM_WHITE, C.gold, { m: side < 0 ? FLAG_BLUE : FLAG_RED }));
  });
  s.row(18.05, 9, { n: 5, spread: 0.8, leanOut: 0.2, col: C.gold, power: 27 });
  s.say(18.5, 'Maayong Bag-ong Tuig! Padayon lang.');
  s.lanterns(18.2, 1.8, 26);
  s.at(19.4, () => world.setParty(0.3));
}

type Dots = readonly (readonly [number, number])[];
const joined = (n: number, close = false): Dots => [...Array.from({ length: n - 1 }, (_, i) => [i, i + 1] as const), ...(close ? [[n - 1, 0] as const] : [])];
/** One small constellation for each place visited, all in the same sky. */
const SIGNS: readonly { x: number; y: number; h: number; col: RGB; pts: Dots; edges: Dots }[] = [
  { x: -0.58, y: 0.42, h: 13, col: C.red, pts: [[-0.62, 0.42], [0, 0.36], [0.62, 0.42], [-0.45, 0.12], [0.45, 0.12], [-0.36, 0.38], [0.36, 0.38], [-0.42, -0.5], [0.42, -0.5]], edges: [[0, 1], [1, 2], [3, 4], [5, 7], [6, 8]] },
  { x: -0.42, y: 0.82, h: 15, col: C.gold, pts: [[0, 0.55], [-0.1, 0.1], [0.1, 0.1], [-0.2, -0.18], [0.2, -0.18], [-0.38, -0.5], [0.38, -0.5]], edges: [[0, 1], [0, 2], [1, 2], [1, 3], [2, 4], [3, 4], [3, 5], [4, 6]] },
  { x: 0, y: 0.5, h: 12, col: C.ice, pts: [[-1, -0.3], [-0.62, 0.12], [-0.22, 0.36], [0.22, 0.36], [0.62, 0.12], [1, -0.3], [-0.62, -0.3], [-0.22, -0.3], [0.22, -0.3], [0.62, -0.3]], edges: [...joined(6), [0, 5], [1, 6], [2, 7], [3, 8], [4, 9]] },
  { x: 0.42, y: 0.82, h: 13, col: C.rose, pts: [[0, -0.5], [-0.36, -0.08], [-0.46, 0.22], [-0.24, 0.42], [0, 0.22], [0.24, 0.42], [0.46, 0.22], [0.36, -0.08]], edges: joined(8, true) },
  { x: 0.58, y: 0.42, h: 13, col: C.green, pts: Array.from({ length: 10 }, (_, i) => { const a = Math.PI / 2 + (i * TAU) / 10; const l = i % 2 ? 0.22 : 0.54; return [Math.cos(a) * l, Math.sin(a) * l] as const; }), edges: joined(10, true) },
];

/** ONE SKY, ONE WORLD, Symphony Edition: twelve acts, one journey, and home at the end of it. */
export function onesky(s: Show): void {
  const { fx, k, world } = s;
  const narrow = s.W < 40;
  const at = (x: number, y: number): Vec3 => s.p(x, narrow ? y + 0.12 : y);
  // I. Silence before midnight.
  s.at(0, () => { world.setParty(0.05); world.setNight(0.7); }); s.glow(0, { neon: 0.25, windows: 0.35 });
  s.cam(0, { y: 4, z: 62, ly: 18 }, 3);
  s.run(0.3, 2, 9, () => { const p = s.p(fx.r(-0.9, 0.9), fx.r(0.5, 1)); fx.host.emit(p.x, p.y, p.z, 0, 0, 0, { life: 3.4, size: 0.9, a: C.white, b: C.ice, kind: KIND.spark, twinkle: 0.4, drag: 1 }); });
  s.lanterns(0.4, 2, 5);
  s.say(0.4, 'Isang sindi…');
  s.shell(2.25, 0, 0.6, C.gold, (p) => { fx.burst(p, 'chrysanthemum', 11, 80, star(C.gold, WARM_WHITE, { life: 3 })); fx.audio.signature('chrysanthemum', 0); }, { rise: 1.6, silent: false });
  // II. Flowers of Japan: one flower at a time, on the beat, then the whole river in gold.
  s.travel(3, SKYLINES.nagaoka); s.at(3, () => world.setNight(0.5));
  s.glow(3, { a: C.ice, b: C.gold, neon: 0.4, windows: 0.4, speed: 0.4 });
  s.cam(2.9, { y: 6, z: 76, ly: 26 }, 1.5);
  s.bloom(3.5, 0, 0.74, [{ r: 25, n: 200, a: C.kin, b: C.red }, { r: 14, n: 90, a: C.ice, look: 'dot' }, { r: 6, n: 34, a: C.white, look: 'dot' }], { size: 1 });
  for (const [b, x] of [[4.25, -0.5], [4.5, 0.5]] as const) s.bloom(b, x, 0.6, [{ r: 15, n: 110, a: C.rose, b: C.white }, { r: 7, n: 40, a: C.violet, look: 'dot' }], { size: 0.7 });
  for (const x of [-0.84, -0.42, 0.42, 0.84]) s.bloom(5 + (1 - Math.abs(x)) * 0.3, x, 0.78 - Math.abs(x) * 0.2, [{ r: 22, n: 130, a: C.kin, look: 'weep' }], { size: 0.9 });
  s.bloom(5.75, 0, 0.84, [{ r: 32, n: 190, a: C.kin, look: 'weep' }], { size: 1.2 });
  // III. Cities of light: a tower that pours, then a tower that climbs.
  s.travel(7, SKYLINES.dubai);
  s.cam(6.9, { y: 9, z: 70, ly: 28 }, 1.4);
  s.glow(7, { a: C.gold, b: C.ice, neon: 1, windows: 0.8, speed: 2 });
  const tower = Object.values(ANCHORS.dubai).filter(([x, y]) => Math.abs(x) < 9 && y > 5).sort((a, b) => a[1] - b[1]);
  tower.forEach((a, i) => s.at(7.1 + (i / tower.length) * 0.8, () => { const p = s.spot(a); for (const side of a[0] === 0 ? [-1, 1] : [Math.sign(a[0])]) s.fan(p, { n: 4, spread: 0.7, lean: side * 1.05, power: 25, col: i % 2 ? C.ice : C.gold, life: 1.5, quiet: i % 3 > 0 }); }));
  s.at(8, () => { const p = s.spot(ANCHORS.dubai.top!); fx.boom(p, 'peony', 1, C.gold, 0.3); fx.burst(p, 'chrysanthemum', 22, 200, star(C.gold, C.ice, { life: 1.8 })); });
  s.travel(8.5, SKYLINES.taipei);
  s.glow(8.5, { a: C.ice, b: C.violet, neon: 1, windows: 0.8, speed: 3 });
  const climb = Object.values(ANCHORS.taipei).filter(([, y]) => y > 6).sort((a, b) => a[1] - b[1]);
  climb.forEach((a, i) => s.at(8.6 + (i / climb.length) * 0.9, () => s.fan(s.spot(a), { n: 4, spread: 0.6, lean: a[0] === 0 ? 0 : Math.sign(a[0]) * 0.95, power: 24, col: hue(0.45 + (i / climb.length) * 0.4, 1.2), col2: C.white, life: 1.4, quiet: i % 3 > 0 })));
  s.row(9.5, 7, { n: 5, spread: 0.7, col: C.ice, col2: C.violet, power: 34, leanOut: 0.2 });
  // IV. Harbours of celebration: everything is wide, and a dragon crosses the water.
  s.travel(10, SKYLINES.sydney);
  s.cam(9.9, { y: 7, z: 84, ly: 24 }, 1.4);
  s.glow(10, { a: C.blue, b: C.red, neon: 1, windows: 0.8, speed: 1.6 });
  const arch = Object.entries(ANCHORS.sydney).filter(([n]) => /^arch\d/.test(n)).map(([, a]) => a).sort((a, b) => a[0] - b[0]);
  arch.forEach((a, i) => s.at(10.1 + i * 0.07, () => s.fan(s.spot(a), { n: 5, spread: 0.8, lean: a[0] * 0.022, power: 25, col: C.red, col2: C.gold, life: 1.6, quiet: i % 3 > 0 })));
  s.curtain(10.5, 0.95, -30 * k, 30 * k, () => 8.7 * k, C.gold, 9);
  s.row(10.75, 6, { n: 5, spread: 0.7, col: C.blue, col2: C.ice, power: 36, reach: 0.95 });
  s.travel(11.5, SKYLINES.hongkong);
  s.glow(11.5, { a: C.red, b: C.gold, neon: 1, windows: 0.9, speed: 2 });
  s.at(11.55, () => {
    const secs = 1.45 * s.bar; const y = s.y(0.66); const size = 13 * Math.max(0.62, k);
    flyDragon(fx, secs, (t) => { const u = t / secs; return v3(-s.W * 1.25 + u * s.W * 2.7, y + Math.sin(t * 2) * 5 * k, -30 + Math.cos(t * 1.3) * 5); }, { size, length: 1.25, scales: [scale(C.gold, 0.55), scale(C.red, 0.7)], spine: scale(C.amber, 0.7), belly: scale(C.amber, 0.6) });
  });
  s.run(12, 0.95, 6, (u) => s.fan(v3(s.x(u * 1.8 - 0.9), 0.6), { n: 5, spread: 0.7, power: 34, col: C.red, col2: C.gold }));
  // V. Romance beneath the stars: slower, closer.
  s.travel(13, SKYLINES.paris);
  s.cam(12.9, { y: 6, z: 64, ly: 24 }, 2.6);
  s.glow(13, { a: C.champagne, b: C.gold, neon: 1, windows: 0.5, speed: 0.5 });
  for (const [b, x, c] of [[13.5, -0.55, C.rose], [13.75, 0.55, C.violet], [15, -0.72, C.violet], [15.25, 0.72, C.rose]] as const) s.bloom(b, x, 0.55, [{ r: 14, n: 130, a: c, b: C.champagne }, { r: 6, n: 40, a: C.gold, look: 'dot' }], { size: 0.7, boom: 'soft' });
  s.at(14, () => { const p = v3(0, s.y(0.72)); fx.boom(p, 'soft', 1, C.rose, 0.3); fx.shape(p, 'heart', 19, 300, { life: 4, size: 0.5, a: C.rose, b: C.champagne, drag: 4, hold: 2.4, gravity: 0.5, twinkle: 0.2 }); });
  for (const side of [-1, 1]) s.curtain(14, 1.7, side * 3 * k, side * 8 * k, (u) => (18 - u * 11) * k, C.champagne, 3);
  // VI. Festival of nations: the drums come back.
  s.travel(16, SKYLINES.rio);
  s.cam(15.9, { y: 7, z: 76, ly: 24 }, 1.2);
  s.glow(16, { a: C.green, b: C.gold, neon: 1, windows: 0.9, speed: 3 });
  [0, 0.1875, 0.5, 0.6875, 1, 1.1875, 1.5, 1.6875, 2, 2.1875, 2.375].forEach((b, i) => s.row(16.125 + b, 5, { n: 5, spread: 1, power: 26 + (i % 3) * 6, col: [C.green, C.gold, C.blue, C.pink][i % 4]!, col2: C.gold, reach: i % 2 ? 0.62 : 0.94 }));
  s.motion(16.8, 1.7, () => { for (let i = 0; i < 3; i++) fx.host.emit(s.x(fx.r(-1, 1)), s.y(fx.r(0.6, 1.05)), -30, fx.r(-3, 3), fx.r(-4, 0), 0, { life: 2.8, lifeVar: 0.3, size: fx.r(0.5, 0.9), a: hue(s.rng(), 1.1), kind: KIND.square, drag: 1.2, gravity: 4, turb: 3, spin: 0.2 }); });
  for (const [b, x] of [[17, -0.5], [17.5, 0.5], [18, 0]] as const) s.bloom(b, x, 0.78, [{ r: 20, n: 190, a: C.green, b: C.gold }, { r: 11, n: 80, a: C.blue, look: 'dot' }], { size: 1 });
  // VII. The living universe: every place visited is a constellation now; then the sky opens and something flies out of it.
  s.travel(19, null);
  s.at(19, () => { world.setNight(0.4); world.setParty(0.1); }); s.glow(19, { neon: 0.3, windows: 0.4 });
  s.cam(18.9, { y: 5, z: 70, ly: 25 }, 1);
  SIGNS.forEach((c, i) => s.constellation(19.12 + i * 0.12, () => (narrow ? v3(s.x(c.x * 0.85), s.y([0.3, 0.72, 0.5, 0.98, 0.3][i]!)) : s.p(c.x, c.y)), narrow ? c.h * 0.75 : c.h, c.pts, c.edges, c.col, 1.5));
  s.say(19.4, 'Iba-ibang bansa. Iisang langit.');
  s.at(20, () => fx.audio.signature('portal', 0));
  s.motion(20, 3, (u) => world.setCosmos?.({ portal: Math.min(1, u * 3) * (1 - Math.max(0, u - 0.8) * 5), galaxy: Math.min(1, Math.max(0, u - 0.2) * 3) * (1 - Math.max(0, u - 0.8) * 5), planets: 0, gold: Math.max(0, u - 0.6) }), 20);
  s.at(23, () => world.setCosmos?.(null));
  s.at(21, () => {
    const secs = 1.9 * s.bar;
flyPhoenix(fx, secs, 30 * Math.max(0.62, k), (u) => v3(Math.sin(u * 5) * s.W * 0.3, s.y(0.2 + u * 0.4), -30), (u, t) => ({ beat: Math.sin(t * 5.2), spread: 1, grow: Math.min(1.2, u * 5) }));
    fx.boom(v3(0, s.y(0.5)), 'willow', 1, C.gold, 0.3); fx.audio.signature('phoenix', 0);
  });
  for (const [b, x, y] of [[21.5, -0.7, 0.5], [21.75, 0.7, 0.5], [22, -0.8, 0.85], [22.25, 0.8, 0.85], [22.5, -0.45, 1], [22.75, 0.45, 1]] as const) s.bloom(b, x, y, [{ r: 15, n: 110, a: b < 22 ? C.violet : C.gold, b: C.ice }, { r: 6, n: 36, a: C.white, look: 'dot' }], { size: 0.8 });
  // The drones lift off under the phoenix and draw the world, with the Philippines in gold.
  if (world.setSwarm) {
    const lights = new DroneSwarm(world.density < 0.45 ? 300 : narrow ? 420 : 560);
    s.at(22, () => { world.setSwarm?.(lights); lights.form('carpet'); });
    s.at(22.3, () => lights.form('globe', 0.8 * s.bar));
    s.at(24, () => lights.fade(0.4 * s.bar));
    s.at(24.45, () => world.setSwarm?.(null));
  }
  // VIII. Homecoming: the bridge lights up again, and the melody is ours.
  s.at(23, () => { world.setNight(0.6); world.setParty(0.5); }); s.glow(23, { a: C.gold, b: C.blue, neon: 0.8, windows: 0.9, speed: 1 });
  s.cam(22.9, { y: 5, z: 66, ly: 21 }, 1.6);
  s.say(23.2, 'Uwi na tayo.');
  shore(s, 23.25, -1, C.gold, 12); shore(s, 23.75, 1, C.gold, 12);
  s.lanterns(23, 2, 10);
  parolShell(s, 24.35, -0.5, 0.6, 16, BERDE, 2); parolShell(s, 24.55, 0.5, 0.6, 16, PULA, 2);
  // IX. Pilipinas: the sun, three stars, and the flag's two colours from either bank.
  const mid = (): Vec3 => v3(0, s.y(0.55)); const r = Math.min(15 * k, s.W * 0.42);
  s.cam(24.9, { y: 6, z: 74, ly: 26 }, 1);
  s.at(25, () => world.setParty(0.8));
  sun(s, 25, 2.8, mid, r); threeStars(s, 25.5, 2.3, mid, r * 1.5, 7);
  flagWings(s, 25.75, 30, 3); flagWings(s, 26.5, 36, 4); flagWings(s, 27, 40, 5);
  s.wave(27.25, 0.6, 7, 0, { n: 3, spread: 0.4, power: 38, col: C.gold });
  s.say(25.4, 'Pilipinas.');
  // X. Midnight: everything stops, then the count.
  s.at(27.95, () => { world.setParty(0.05); world.setNight(0.3); }); s.glow(27.95, { neon: 0.05, windows: 0.12 });
  s.cam(28, { y: 7, z: 86, ly: 26 }, 1.8);
  [[28.75, '5'], [29, '4'], [29.25, '3'], [29.5, '2'], [29.75, '1']].forEach(([b, n], i) => s.at(b as number, () => fx.text(v3(0, s.y(0.56)), n as string, 34, { life: s.bar * 0.25, lifeVar: 0.02, size: 1, a: scale(i > 1 ? C.gold : C.ice, 0.7), b: scale(C.white, 0.4), drag: 9, gravity: 4, hold: s.bar * 0.17 }, { n: 520 })));
  s.words(30, '2027', 0.52, 28, (_, y) => mix(C.gold, WARM_WHITE, y), 1.3, { n: 700 });
  s.at(30, () => {
    world.setParty(1); world.setNight(0.5);
    fx.boom(v3(0, s.y(0.8)), 'heavy', 2.1, C.gold, 0.5);
    // Every city visited sends one signature, all opening together around the year.
    const hung = (a: RGB, b: RGB): Style => star(a, b, { drag: 3.4, life: 4.2, trail: 0.16, gravity: 1, hold: 2.2, size: 0.48 });
    const loop = (f: (a: number) => number) => (i: number, n: number): [number, number, number] => { const a = (i / n) * TAU; const l = f(a); return [Math.cos(a) * l, Math.sin(a) * l, 0]; };
    const rhombus = loop((a) => 1 / (Math.abs(Math.cos(a)) + Math.abs(Math.sin(a)) * 1.35));
    const flower = loop((a) => 0.45 + 0.55 * Math.abs(Math.cos(a * 2.5)));
    const japan = at(-0.84, 0.62); fx.burst(japan, 'chrysanthemum', 21, 150, weep(C.kin, { life: 6, trail: 1.9, gravity: 3.4 }));
    const sydney = at(-0.5, 0.98); fx.burst(sydney, 'chrysanthemum', 17, 110, star(C.red, C.silver)); fx.burst(sydney, 'ring', 9, 46, hung(C.ice, C.blue));
    const paris = at(0.5, 0.98); fx.shape(paris, 'heart', 16, 190, { life: 4.2, size: 0.48, a: C.rose, b: C.champagne, drag: 4, hold: 2.6, gravity: 0.8, twinkle: 0.2 });
    const rio = at(0.84, 0.62); fx.burst(rio, rhombus, 19, 130, hung(C.green, C.gold)); fx.burst(rio, rhombus, 12, 80, hung(C.gold, C.amber)); fx.burst(rio, 'ring', 5, 36, hung(C.blue, C.ice));
    if (!narrow) for (const [x, c] of [[-0.17, C.pink], [0.17, C.violet]] as const) fx.burst(at(x, 1.04), flower, 9, 80, hung(c, C.white));
    [C.red, C.ice, C.rose, C.green, C.gold, C.blue].forEach((c, i) => fx.burst(s.p(-0.9 + i * 0.36, 0.2), 'chrysanthemum', 7, 44, star(c, WARM_WHITE, { life: 2 })));
  });
  s.row(30.05, 9, { n: 5, spread: 0.8, leanOut: 0.2, col: C.gold, power: 27 });
  for (const [b, x] of [[31, -0.6], [31.25, 0.6]] as const) s.bloom(b, x, 0.84, [{ r: 24, n: 150, a: C.kin, look: 'weep' }], { size: 0.8 });
  // XI. Pag-asa. The last gold is still falling when the lanterns go up.
  s.cam(31, { y: 5, z: 66, ly: 21 }, 2.4);
  s.at(31, () => { world.setNight(0.8); world.setParty(0.3); }); s.glow(31, { a: C.amber, b: C.gold, neon: 0.5, windows: 0.8, speed: 0.4 });
  s.lanterns(31, 3.6, 76); s.at(31.25, () => fx.audio.signature('lantern', 0));
  s.say(31.2, 'Different countries. Different cultures.');
  s.say(32.4, 'One sky. One celebration.');
  // XII. Padayon. Three stars stay, and Cebu as it was, a little brighter.
  s.say(33.7, 'Bagong taon. Bagong pag-asa.');
  threeStars(s, 34, 3.2, () => v3(0, s.y(0.6)), r * 1.1, 5);
  s.at(34, () => world.setNight(1));
  s.say(34.9, 'Padayon lang. Happy New Year 2027!');
}
