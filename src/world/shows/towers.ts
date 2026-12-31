import { KIND, type RGB, type Vec3 } from '../../engine/particle';
import { flyDragon } from '../../fireworks/creatures';
import { v3 } from '../../fireworks/fx';
import { C, hue, mix, scale } from '../../fireworks/palette';
import { mark, star, type FanOpts, type Show } from '../show';
import { ANCHORS } from '../skylines';

/* ---------- tools shared by the four towers ---------- */

type Pt = readonly [number, number];
/** A drawing: polylines in a box about one unit tall, y up, each with its own colour. */
interface Stroke { pts: readonly Pt[]; col: RGB; size?: number }

/** Beads a polyline at an even step, so every line of a drawing has the same weight. */
function beads(pts: readonly Pt[], step: number): Pt[] {
  const out: Pt[] = [];
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1]!; const [bx, by] = pts[i]!; const n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / step));
    for (let j = 0; j < n; j++) out.push([ax + ((bx - ax) * j) / n, ay + ((by - ay) * j) / n]);
  }
  out.push(pts[pts.length - 1]!);
  return out;
}
const oval = (x: number, y: number, rx: number, ry = rx, n = 14, a0 = 0, a1 = Math.PI * 2): Pt[] => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [x + Math.cos(a) * rx, y + Math.sin(a) * ry] as const; });
const mirror = (pts: readonly Pt[]): Pt[] => pts.map(([x, y]) => [-x, y] as const);

/** Sparks fly out from `from` and lock into the drawing. */
function draw(s: Show, at: Vec3, h: number, strokes: readonly Stroke[], step: number, secs: number, from: Vec3 = at): void {
  const st = s.fx.host.density < 0.6 ? step * 1.35 : step;
  for (const k of strokes) for (const [x, y] of beads(k.pts, st)) {
    const o = mark(k.col, { size: k.size ?? 0.5, life: secs, hold: secs - 0.9 }); const d = o.drag!;
    s.fx.host.emit(from.x, from.y, from.z, (at.x + x * h - from.x) * d, (at.y + y * h - from.y) * d, 0, o);
  }
}

/** The drawing appears line by line where it stands, over `grow` seconds. */
function trace(s: Show, at: Vec3, h: number, strokes: readonly Stroke[], step: number, secs: number, grow: number): void {
  const st = s.fx.host.density < 0.6 ? step * 1.35 : step; const all = strokes.flatMap((k) => beads(k.pts, st).map((p) => [p, k] as const));
  all.forEach(([[x, y], k], i) => { const d = (i / all.length) * grow; s.fx.after(d, () => s.fx.host.emit(at.x + x * h, at.y + y * h, at.z, 0, 0, 0, mark(k.col, { size: k.size ?? 0.42, life: secs - d, hold: secs - d - 0.8 }))); });
}

/** The same fan thrown sideways off both edges of a building. `up` tips it above the horizontal. */
function wings(s: Show, l: Pt, r: Pt, up: number, o: FanOpts): void {
  s.fan(s.spot(l), { ...o, lean: -(Math.PI / 2 - up) }); s.fan(s.spot(r), { ...o, lean: Math.PI / 2 - up, quiet: true });
}

/** One floor of a tower lit: each ledge from its corner to the middle (the two sides may sit at different heights). */
function band(s: Show, l: Pt, r: Pt, col: RGB, secs: number): void {
  for (const c of [l, r]) {
    const p = s.spot(c);
    s.fx.line(p, s.spot([0, c[1]]), { life: secs, size: 0.55, a: col, b: scale(col, 0.55) });
    s.fx.host.emit(p.x, p.y, p.z, 0, 0, 0, { life: secs, size: 1.1, a: col, b: scale(col, 0.4), kind: KIND.spark, twinkle: 0.3, drag: 1 });
  }
}

/** A water-jet of sparks, for `bars`. `aim(u)` is its lean at that moment. */
function jet(s: Show, bar: number, bars: number, at: Pt, power: number, col: RGB, aim: (u: number, t: number) => number, rate = 2): void {
  s.motion(bar, bars, (u, t) => {
    const p = s.spot(at); const a = Math.PI / 2 - aim(u, t); const swell = Math.min(1, u * 5, (1 - u) * 5);
    for (let i = 0; i < rate; i++) { const v = power * s.k * swell * s.fx.r(0.9, 1.04); const q = a + s.fx.r(-0.035, 0.035); s.fx.host.emit(p.x, p.y, p.z, Math.cos(q) * v, Math.sin(q) * v, 0, { life: 1.5, lifeVar: 0.15, size: 0.26, a: col, b: scale(col, 0.4), trail: 0.22, drag: 0.7, gravity: 22, twinkle: 0.4 }); }
  }, 24);
}

/* ---------- Dubai ---------- */

/** An eight-pointed star, two squares woven together, as on carved screens and tiles all over the Gulf. */
const KHATAM: readonly Stroke[] = (() => {
  const square = (r: number, turn: number): Pt[] => Array.from({ length: 5 }, (_, i) => [Math.cos(turn + (i * Math.PI) / 2) * r, Math.sin(turn + (i * Math.PI) / 2) * r] as const);
  const pair = (r: number, col: RGB, size: number): Stroke[] => [0, Math.PI / 4].map((t) => ({ pts: square(r, t), col, size }));
  return [...pair(0.6, C.gold, 0.55), ...pair(0.38, C.ice, 0.5), ...pair(0.18, C.gold, 0.5),
    ...Array.from({ length: 8 }, (_, i) => ({ pts: oval(Math.cos((i * Math.PI) / 4) * 0.7, Math.sin((i * Math.PI) / 4) * 0.7, 0.035, 0.035, 6), col: C.white, size: 0.6 }))];
})();

/** The tower is the performer: it lights, breathes, weeps gold, and is crowned. */
export function dubai(s: Show): void {
  const { fx, k } = s; const A = ANCHORS.dubai; const tip = A.top!;
  const L = (i: number): Pt => A[`l${i}L`]!; const R = (i: number): Pt => A[`l${i}R`]!;
  const level = (i: number, up: number, o: FanOpts): void => wings(s, L(i), R(i), up, { n: 7, spread: 0.5, power: 38, life: 1.8, tail: 0.9, ...o });
  const floor = (i: number, col: RGB, secs: number): void => band(s, L(i), R(i), col, secs);
  s.glow(0, { a: C.blue, b: C.blue, neon: 0.08, windows: 0.25, speed: 0.4 });
  s.cam(0, { y: 3, z: 58, ly: 27 }, 0.1); s.cam(0.3, { y: 6, z: 74, ly: 28 }, 3.2);

  // One spark climbs 828 metres of dark.
  s.motion(0.3, 1.55, (u) => { const p = s.spot([0, 1.8 + (tip[1] - 1.8) * u ** 1.25]); fx.host.emit(p.x, p.y, p.z + 1, 0, 0, 0, { life: 0.12, size: 1.5, a: C.white, drag: 1 }); for (let i = 0; i < 2; i++) fx.host.emit(p.x, p.y, p.z + 1, fx.r(-2.4, 2.4), fx.r(-4, 0), 0, { life: 1.5, lifeVar: 0.4, size: 0.3, a: C.gold, b: C.ember, trail: 0.2, gravity: 5, twinkle: 0.8 }); });
  s.glow(1, { a: C.blue, b: C.gold, neon: 0.35, speed: 1.4 });
  s.at(1.85, () => { const p = s.spot(tip); fx.boom(p, 'chime', 0.8, C.gold, 0.2); fx.burst(p, 'ring', 11, 44, star(C.white, C.gold, { life: 1.6, trail: 0.3, drag: 3 })); fx.burst(p, 'chrysanthemum', 6, 40, star(C.gold, C.ember, { life: 1.8, trail: 0.4 })); });

  // Floor by floor, on the beat.
  s.glow(2, { neon: 0.75, windows: 0.5, speed: 2.6 });
  for (let i = 1; i <= 6; i++) s.at(2 + (i - 1) / 4, () => { level(i, 0.28, { col: i % 2 ? C.gold : C.ice, col2: i % 2 ? C.ember : C.blue }); floor(i, i % 2 ? C.gold : C.ice, (7 - i) * 0.25 * s.bar + 0.5); s.world.glow({ pulse: 0.5 }); });
  s.at(3.5, () => { for (const a of [A.sail!, A.bladeL!, A.twist!]) s.fan(s.spot(a), { n: 5, spread: 0.7, power: 26, col: C.ice, col2: C.blue }); });

  // The whole staircase answers itself: blue, gold, blue, gold.
  s.glow(4, { a: C.ice, b: C.gold, neon: 1, speed: 3.2 });
  ([[4, 0.1, C.ice, C.blue], [4.5, 0.6, C.gold, C.ember], [5, 0.1, C.ice, C.blue], [5.5, 0.6, C.gold, C.ember]] as const).forEach(([b, up, a, z], j) => {
    for (let i = 1; i <= 6; i++) s.at(b + (j % 2 ? 6 - i : i) * 0.025, () => level(i, up, { n: 4, spread: 0.3, power: 44 - i * 3, col: a, col2: z, quiet: i % 3 !== 0 }));
  });
  s.pulse(4, 6, 0.4, 2);
  for (let i = 1; i <= 7; i++) jet(s, 4 + Math.abs(i - 4) * 0.1, 2, A[`fountain${i}`]!, 38 - Math.abs(i - 4) * 2, i % 2 ? C.gold : C.ice, (_, t) => Math.sin(t * 2.6) * 0.3 * Math.sign(i - 4 || 0.01));

  // The tower weeps gold. Everything else goes quiet.
  s.cam(5.9, { y: 9, z: 60, ly: 27 }, 1.8);
  s.glow(6, { a: C.kin, b: C.champagne, neon: 0.4, windows: 0.15, speed: -0.8 });
  s.motion(6, 1.9, (u) => { for (let j = 0; j < 15; j++) {
    const i = 1 + Math.floor(s.rng() * 6); const side = s.rng() < 0.5 ? -1 : 1; const [ex, ey] = side < 0 ? L(i) : R(i); const inner = i < 6 ? Math.abs((side < 0 ? L(i + 1) : R(i + 1))[0]) - 0.8 : 0.2;
    if (u < (6 - i) * 0.05) continue;
    const p = s.spot([side * (inner + (Math.abs(ex) + 0.7 - inner) * s.rng()), ey]);
    fx.host.emit(p.x, p.y, p.z + 0.5, side * fx.r(0.2, 1.4), fx.r(0, 1.5), 0, { life: Math.min(2.1, 0.5 + Math.sqrt(p.y / 6)), lifeVar: 0.1, size: 0.22, a: C.gold, b: C.kin, trail: 0.55, drag: 0.5, gravity: 13, twinkle: 0.6 });
  } }, 40);
  s.at(6, () => fx.audio.boom('willow', 0.8, 0));
  s.say(6.3, 'Tingala lang. Sakit sa leeg, pero sulit.');
  for (const i of [2, 3, 5, 6]) jet(s, 7, 2, A[`fountain${i}`]!, 22, C.champagne, (_, t) => Math.sin(t * 1.7 + i) * 0.4);

  // Two ribbons of light wind up the spire.
  s.cam(7.9, { y: 6, z: 76, ly: 29 }, 1.4);
  s.glow(8, { a: C.blue, b: C.gold, neon: 0.9, windows: 0.5, speed: 3 });
  s.motion(8, 1.25, (u, t) => { for (const h of [0, Math.PI]) { const a = t * 6.4 + h; const r = 11 * (1 - u * 0.72); const p = s.spot([Math.cos(a) * r, 2 + 46 * u]); const front = Math.sin(a) > 0; if (!front && Math.abs(Math.cos(a) * r) < 5 * (1 - u)) continue; for (let i = 0; i < 3; i++) fx.host.emit(p.x + fx.r(-0.4, 0.4), p.y + fx.r(-0.4, 0.4), p.z + Math.sin(a) * r, 0, fx.r(-1, 0), 0, { life: 1.5, lifeVar: 0.2, size: front ? 0.5 : 0.3, a: h ? C.gold : C.ice, b: h ? C.ember : C.blue, gravity: 0.6, twinkle: 0.4, trail: 0.1 }); } }, 60);
  // Twin columns of flowers grow beside it, floor by floor, and the tower answers each pair from its own floor.
  for (let j = 0; j < 4; j++) s.at(9.125 + j * 0.25, () => { level(j + 2, 0.5, { n: 5, spread: 0.3, power: 30, col: j % 2 ? C.ice : C.gold, col2: j % 2 ? C.blue : C.ember }); floor(j + 2, j % 2 ? C.ice : C.gold, 0.8); });
  for (let j = 0; j < 4; j++) for (const d of [-1, 1]) s.bloom(9 + j * 0.25, d * (0.62 - j * 0.09), 0.22 + j * 0.2, [{ r: 11, n: 84, a: j % 2 ? C.gold : C.blue, b: j % 2 ? C.amber : C.ice }, { r: 4.5, n: 20, a: j % 2 ? C.ice : C.gold, look: 'dot' }], { size: 0.7 });

  // The city joins from the outside in.
  s.wave(10, 0.9, 5, 0, { n: 5, spread: 0.6, power: 38, col: C.gold, lean: 0.12 });
  s.at(10, () => { for (const a of [A.sail!, A.bladeL!, A.twist!]) s.fan(s.spot(a), { n: 7, spread: 1.2, power: 30, col: C.ice, col2: C.blue }); });
  for (const b of [10, 10.5]) for (let i = 1; i <= 6; i++) s.at(b + i * 0.03, () => level(i, b === 10 ? 0.7 : 0.2, { n: 3, spread: 0.24, power: 44, col: b === 10 ? C.gold : C.ice, col2: b === 10 ? C.ember : C.blue, quiet: i > 1 }));
  // Last climb: twelve steps, faster than the lifts.
  s.glow(11, { a: C.gold, b: C.ice, neon: 1.2, speed: 6 });
  s.pulse(11, 12, 0.4, 4);
  for (let j = 0; j < 12; j++) s.at(11 + 0.68 * (1 - (1 - j / 12) ** 1.5), () => level(1 + (j % 6), 0.15 + (j > 5 ? 0.5 : 0), { n: 4, spread: 0.32, power: 36, life: 0.8, tail: 0.5, col: j > 5 ? C.gold : C.ice, col2: j > 5 ? C.ember : C.blue, quiet: j % 2 > 0 }));
  // The tower charges: floors stay lit one above the other, all go out, one breath of dark.
  for (let i = 1; i <= 6; i++) { const b = 11.05 + (i - 1) * 0.11; s.at(b, () => floor(i, i > 3 ? C.champagne : C.gold, (11.82 - b) * s.bar)); }
  s.glow(11.82, { neon: 0.05, windows: 0.1, speed: 0.3 });
  s.cam(11.2, { y: 8, z: 92, ly: 34 }, 0.9);

  // Crowned with a star. The staircase opens like wings and the whole shoreline bows.
  s.at(12, () => {
    const h = Math.min(21 * k, s.W * 0.7); const t = s.spot(tip); // A tall screen has room to lift the star clear of the wings.
    const c = v3(0, t.y + h * (s.W > 45 ? 0.5 : 1.05));
    fx.boom(t, 'heavy', 1.8, C.gold, 0.5); draw(s, c, h, KHATAM, 0.034, 5.4, t);
    for (let i = 1; i <= 6; i++) floor(i, C.champagne, 2.6);
    for (let i = 1; i <= 6; i++) level(i, 0.32, { n: 6, spread: 0.42, power: 60 - i * 3, life: 3, tail: 1.3, col: i % 2 ? C.gold : C.ice, col2: i % 2 ? C.kin : C.blue, quiet: true });
    for (let i = 1; i <= 7; i++) s.fan(s.spot(A[`fountain${i}`]!), { n: 5, spread: 0.6, power: 26, col: C.gold, life: 2.2, tail: 1.1, quiet: true });
  });
  for (let i = 1; i <= 6; i++) s.at(12.25 + i * 0.02, () => level(i, 0.75, { n: 5, spread: 0.36, power: 46 - i * 3, life: 2.8, tail: 1.4, col: C.gold, col2: C.kin, quiet: i > 1 }));
  s.row(12, 9, { n: 5, spread: 0.7, power: 40, col: C.gold, life: 2.6, tail: 1.2, leanOut: 0.15 });
  // Beside the crown on a wide screen, above it on a tall one.
  for (const [x, y] of s.W > 45 ? ([[0.5, 0.62], [0.84, 0.44]] as const) : ([[0.4, 1], [0.8, 0.78]] as const)) for (const d of [-1, 1]) s.bloom(12.12 + x * 0.2, d * x, y, [{ r: 17, n: 110, a: C.kin, look: 'weep' }, { r: 8, n: 36, a: C.blue, b: C.ice, look: 'dot' }], { size: 0.8, boom: 'willow', smoke: 0.3 });
  s.glow(12, { a: C.gold, b: C.gold, neon: 1.4, speed: 1 });
  s.glow(13, { a: C.blue, b: C.gold, neon: 0.5, windows: 0.5, speed: 0.4 });
}

/* ---------- Singapore ---------- */

/** Straight-edged m-sided figure for burst(). */
const polygon = (m: number, turn = Math.PI / 2) => (i: number, n: number): [number, number, number] => {
  const q = (i / n) * m; const e = Math.floor(q); const f = q - e; const a = turn + (e * 2 * Math.PI) / m; const b = a + (2 * Math.PI) / m;
  return [Math.cos(a) + (Math.cos(b) - Math.cos(a)) * f, Math.sin(a) + (Math.sin(b) - Math.sin(a)) * f, 0];
};

/** Lion, seen from the front: swept mane, round ears, heavy brow, broad nose, muzzle. */
const MANE: readonly Pt[] = Array.from({ length: 33 }, (_, i) => { const a = Math.PI / 2 + (i / 32) * Math.PI * 2; const low = Math.max(0, -Math.sin(a)); const r = (i % 2 ? 0.39 : 0.52) + low * 0.06; return [Math.cos(a) * r * 1.02, Math.sin(a) * r] as const; });
const LION: readonly Stroke[] = (() => {
  const both = (pts: readonly Pt[], col: RGB, size = 0.42): Stroke[] => [{ pts, col, size }, { pts: mirror(pts), col, size }];
  return [
    { pts: MANE, col: C.gold, size: 0.46 },
    ...both(oval(0.225, 0.235, 0.075, 0.075, 10, -0.5, 2.9), C.gold),
    ...both([[0, 0.25], [0.15, 0.235], [0.235, 0.1], [0.215, -0.07], [0.15, -0.2], [0.08, -0.31], [0, -0.335]], C.gold),
    ...both([[0.205, 0.125], [0.075, 0.075], [0.055, -0.06], [0.085, -0.095]], C.champagne),
    ...both([[0.08, 0.035], [0.125, 0.07], [0.175, 0.065], [0.13, 0.025], [0.08, 0.035]], C.turq, 0.5),
    { pts: [[-0.085, -0.095], [0.085, -0.095], [0.045, -0.15], [0, -0.18], [-0.045, -0.15], [-0.085, -0.095]], col: C.turq, size: 0.5 },
    ...both([[0, -0.18], [0, -0.225], [0.05, -0.255], [0.105, -0.235], [0.14, -0.18]], C.champagne),
    ...both([[0.13, -0.15], [0.29, -0.115]], C.ice, 0.3), ...both([[0.13, -0.175], [0.29, -0.185]], C.ice, 0.3),
  ];
})();

/** Everything lands on the beat, at right angles, in a queue. Then the stars line up too. */
export function singapore(s: Show): void {
  const { fx, k } = s; const A = ANCHORS.singapore; const roofs = [A.tower1!, A.tower2!, A.tower3!];
  const post = (p: Vec3, power: number, col: RGB, col2: RGB, quiet = false): void => s.fan(p, { n: 1, power, col, col2, tail: 1.2, life: 2, size: 0.62, glitter: 0.15, quiet });
  const figure = (p: Vec3, m: number, r: number, col: RGB, col2 = C.white, turn = Math.PI / 2): void => fx.burst(p, m ? polygon(m, turn) : 'ring', r, 26 + r * 5, star(col, col2, { drag: 3.6, life: 2.2, trail: 0.22, gravity: 1, hold: 1.1 }));
  s.glow(0, { a: C.turq, b: C.turq, neon: 0.2, windows: 0.35, speed: 1 });
  s.cam(0, { y: 5, z: 66, ly: 22 }, 0.1); s.cam(0.5, { y: 7, z: 72, ly: 25 }, 4);

  // Metronome: tower, tower, tower, rest.
  for (let b = 0; b < 2; b++) roofs.forEach((r, i) => s.at(0.5 + b + i * 0.25 - (b ? 0.25 : 0), () => { const p = s.spot(r); post(p, 26, b ? C.gold : C.turq, b ? C.amber : C.blue); fx.audio.boom('chime', 0.5, fx.pan(p)); s.world.glow({ pulse: 0.4, neon: 0.3 + b * 0.2 }); }));
  // A ruler laid across the bay, there and back.
  s.glow(2, { b: C.gold, neon: 0.6, speed: 2 });
  s.pulse(2, 7, 0.3);
  for (const [b, d, a, z, m] of [[2, 1, C.turq, C.blue, 4], [3, -1, C.gold, C.amber, 3]] as const) for (let i = 0; i < 12; i++) s.at(b + i / 12, () => {
    const x = s.x(d * (-0.94 + (1.88 * i) / 11)); post(v3(x, 0.5), 32, a, z, i % 3 > 0);
    fx.after(0.95, () => figure(v3(x, 34 * k), m, 3.4, a, C.white, m === 4 ? 0 : Math.PI / 2));
  });
  // The roofs sweep like drafting compasses.
  s.glow(4, { a: C.gold, b: C.turq, neon: 0.85, speed: 2.5 });
  [-0.55, 0, 0.55, 0].forEach((lean, j) => s.at(4 + j * 0.25, () => roofs.forEach((r, i) => s.fan(s.spot(r), { n: 5, spread: 0.7, lean: lean * (i - 1), power: 31, col: j % 2 ? C.gold : C.turq, col2: j % 2 ? C.amber : C.blue, glitter: 0.1, tail: 0.9, quiet: i > 0 }))));
  // Honeycomb: seven cells, each on its own half-beat, edges touching.
  const cell = Math.min(8.4, s.W * 0.27 / k); const hc = v3(0, s.y(0.66));
  s.at(5, () => { figure(hc, 6, cell, C.gold); fx.boom(hc, 'digital', 0.7, C.gold, 0.2); });
  for (let i = 0; i < 6; i++) s.at(5.125 + i * 0.125, () => { const a = (i * Math.PI) / 3; const d = cell * k * Math.sqrt(3); const p = v3(hc.x + Math.cos(a) * d, hc.y + Math.sin(a) * d); figure(p, 6, cell * 0.96, i % 2 ? C.gold : C.turq); fx.boom(p, 'digital', 0.5, C.turq, 0); });
  // The great wheel turns, throwing sparks off its rim.
  s.motion(5.5, 1.6, (u, t) => { const [hx, hy] = A.hub!; const w = Math.sin(Math.PI * Math.min(1, u * 1.15)); for (let i = 0; i < 6; i++) { const a = t * 2.6 + (i * Math.PI) / 3; const p = s.spot([hx + Math.cos(a) * A.rim![0], hy + Math.sin(a) * A.rim![0]]); const v = 15 * k * w; fx.host.emit(p.x, p.y, p.z, -Math.sin(a) * v, Math.cos(a) * v, 0, { life: 1.1, lifeVar: 0.2, size: 0.3, a: i % 2 ? C.gold : C.turq, b: i % 2 ? C.amber : C.blue, trail: 0.25, drag: 1.4, gravity: 3 }); } }, 40);

  // Loose stars drift in from all over the sky and take their places.
  s.glow(6.8, { a: C.turq, b: C.blue, neon: 0.18, windows: 0.2, speed: 0.6 });
  s.cam(6.8, { y: 8, z: 74, ly: 30 }, 2);
  const h = Math.min(37, s.W * 1.5); const den = v3(0, 27 * k + h * 0.56);
  s.at(7, () => {
    fx.audio.boom('chime', 0.8, 0); const secs = 4.4 * s.bar;
    MANE.slice(0, 32).forEach(([x, y], i) => { const to = v3(den.x + x * h, den.y + y * h); const from = v3(s.x(fx.r(-1, 1)), fx.r(24, 66) * Math.max(0.85, k)); fx.after(fx.r(0, 0.5), () => fx.host.emit(from.x, from.y, from.z, (to.x - from.x) * 1.7, (to.y - from.y) * 1.7, 0, { life: secs, size: i % 2 ? 0.75 : 1.15, a: C.white, b: C.gold, kind: KIND.spark, twinkle: 0.3, drag: 1.7, trail: 0.12 })); });
  });
  s.at(8, () => { fx.audio.boom('chime', 1, 0); trace(s, den, h, LION, 0.021, 3.5 * s.bar, 1.7); });
  s.say(9.1, 'Pati leon, marunong pumila.');
  // Below him the garden keeps time.
  s.glow(9, { a: C.gold, b: C.turq, neon: 0.55, speed: 2 });
  for (let j = 0; j < 8; j++) s.at(9 + j * 0.25, () => { for (const d of [-1, 1]) post(v3(s.x(d * (0.95 - (j % 4) * 0.12)), 0.5), 20 + (j % 4) * 3, j < 4 ? C.turq : C.gold, j < 4 ? C.blue : C.amber, d > 0); });
  s.at(10, () => { for (const a of [A.tree1!, A.tree2!, A.tree3!, A.lotus!, A.domeL!, A.domeR!]) post(s.spot(a), 16, C.gold, C.amber, true); });
  // The roar: his mane flies off as light.
  s.at(10.97, () => { fx.boom(den, 'heavy', 1.4, C.gold, 0.3); for (let i = 0; i < 32; i++) { const [x, y] = MANE[i]!; for (const q of [1, 0.8, 0.6]) fx.host.emit(den.x + x * h, den.y + y * h, den.z, x * 95 * k * q, y * 80 * k * q, 0, star(i % 2 ? C.gold : C.turq, i % 2 ? C.amber : C.blue, { life: 1.9, trail: 0.55 })); } });

  // Lattice, then both queues at once.
  s.glow(11, { neon: 1, speed: 4, windows: 0.4 }); s.cam(11, { y: 7, z: 82, ly: 26 }, 1);
  s.pulse(11, 14, 0.35);
  for (let j = 0; j < 4; j++) s.row(11.25 + j * 0.25, 7, { n: 2, spread: j % 2 ? 0.9 : 0.5, power: 36, col: j % 2 ? C.gold : C.turq, col2: j % 2 ? C.amber : C.blue, glitter: 0.1, tail: 1, life: 2.1 });
  for (let i = 0; i < 12; i++) s.at(12.2 + i / 15, () => { for (const d of [-1, 1]) post(v3(s.x(d * (0.94 - (1.88 * i) / 11)), 0.5), 40, d > 0 ? C.gold : C.turq, d > 0 ? C.amber : C.blue, i % 2 > 0 || d > 0); });
  // Figures stand on the beams in mirrored pairs, stepping towards the middle.
  [[0.84, 0.5, 4], [0.56, 0.72, 3], [0.84, 0.86, 6], [0.5, 0.42, 4], [0.7, 0.66, 6], [0.4, 0.84, 3]].forEach(([x, y, m], j) => s.at(11.5 + j * 0.25, () => { for (const d of [-1, 1]) { const p = s.p(d * x!, y!); const c = j % 2 ? C.turq : C.gold; figure(p, m!, 7.5, c); figure(p, m!, 4, j % 2 ? C.gold : C.turq); fx.boom(p, 'digital', 0.5, c, 0); } }));
  for (let j = 0; j < 5; j++) s.at(11.5 + j * 0.25, () => roofs.forEach((q, i) => s.fan(s.spot(q), { n: 3, spread: 0.36, lean: (i - 1) * 0.4 * (j % 2 ? 1 : -1), power: 30, col: j % 2 ? C.turq : C.gold, col2: j % 2 ? C.blue : C.amber, glitter: 0.1, tail: 0.9, quiet: i > 0 })));
  // Triangle, square, hexagon, circle: one per beat, each around the last.
  const mid = v3(0, s.y(0.76));
  ([[3, 8, C.gold], [4, 13, C.turq], [6, 19, C.gold], [0, 25, C.turq]] as const).forEach(([m, r, c], j) => s.at(13 + j * 0.25, () => { figure(mid, m, Math.min(r, (s.W * 0.9) / k * (r / 25)), c); fx.boom(mid, 'digital', 0.6 + j * 0.1, c, 0.1); }));

  // The lights go down for the last drawing.
  s.glow(13.72, { neon: 0.08, windows: 0.1, speed: 0.3 });
  // One perfect drawing: compass, petals, and every launcher in line.
  s.glow(14, { a: C.gold, b: C.turq, neon: 1.3, speed: 1.2 });
  s.at(14, () => {
    const R = Math.min(25, (s.W * 0.92) / k); fx.boom(mid, 'heavy', 1.8, C.gold, 0.5);
    [0.3, 0.55, 0.8].forEach((q, i) => fx.after(i * 0.07, () => { for (const t of [0, Math.PI / 6]) fx.burst(mid, polygon(6, t), R * q, 60 + i * 50, star(scale(t ? C.turq : C.gold, 0.7), t ? C.turq : C.gold, { m: t ? scale(C.gold, 0.8) : scale(C.turq, 0.8), drag: 3.4, life: 3.4, trail: 0.12, gravity: 0.8, hold: 1.8 })); }));
    for (let i = 0; i < 24; i++) { const a = (i * Math.PI) / 12; for (let q = 0.5; q <= 1.01; q += 0.25) { const v = R * k * 1.12 * q * 2.2; fx.host.emit(mid.x, mid.y, mid.z, Math.cos(a) * v, Math.sin(a) * v, 0, star(i % 2 ? C.gold : C.turq, i % 2 ? C.kin : C.blue, { drag: 2.2, life: 4, trail: 0.7, size: 0.38, hold: 1.4 })); } }
    for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6; const p = v3(mid.x + Math.cos(a) * R * k, mid.y + Math.sin(a) * R * k); fx.after(0.62, () => figure(p, 6, 4.4, i % 2 ? C.turq : C.gold)); }
    roofs.forEach((r) => post(s.spot(r), 24, C.gold, C.amber, true));
  });
  for (let i = 0; i < 15; i++) s.at(14, () => post(v3(s.x(-0.98 + (1.96 * i) / 14), 0.5), 36, i % 2 ? C.turq : C.gold, i % 2 ? C.blue : C.kin, true));
  s.glow(15, { neon: 0.35, speed: 0.5 });
}

/* ---------- New York ---------- */

const FLAG = [C.red, C.white, C.blue] as const;
const TORCH: readonly Stroke[] = [
  { pts: [[-0.045, -0.5], [-0.085, -0.06]], col: C.gold }, { pts: [[0.045, -0.5], [0.085, -0.06]], col: C.gold }, { pts: [[0, -0.48], [0, -0.08]], col: C.amber, size: 0.3 },
  { pts: [[-0.05, -0.5], [0.05, -0.5]], col: C.gold }, { pts: [[-0.065, -0.3], [0.065, -0.3]], col: C.gold }, { pts: [[-0.1, -0.06], [0.1, -0.06]], col: C.gold },
  { pts: [[-0.1, -0.06], [-0.15, 0], [-0.2, 0.04]], col: C.gold }, { pts: [[0.1, -0.06], [0.15, 0], [0.2, 0.04]], col: C.gold },
  { pts: [[-0.21, 0.04], [0.21, 0.04]], col: C.gold, size: 0.52 }, { pts: [[-0.21, 0.1], [0.21, 0.1]], col: C.gold },
  ...[-0.21, -0.105, 0, 0.105, 0.21].map((x) => ({ pts: [[x, 0.04], [x, 0.1]] as Pt[], col: C.gold })),
];

/** Five barges that argue, agree, hold up a lamp together, and end as one star. */
export function newyork(s: Show): void {
  const { fx, k } = s; const A = ANCHORS.newyork;
  const barge = (i: number): Vec3 => v3(s.x(-0.88 + i * 0.44), 0.6);
  const starShell = (b: number, x: number, y: number, r: number, a: RGB, z: RGB, rot = 0): void => s.shell(b, x, y, a, (p) => {
    fx.burst(p, 'star', r, 110, star(a, z, { drag: 3.4, life: 2.5, trail: 0.28, gravity: 1.2, hold: 1, size: 0.42 }), rot); fx.burst(p, 'star', r * 0.5, 40, star(z, a, { drag: 3.4, life: 2.2, trail: 0.15, gravity: 1.2, hold: 1 }), rot);
  }, { size: r / 18 });
  s.glow(0, { a: C.blue, b: C.white, neon: 0.35, windows: 0.7, speed: 1.2 });
  s.cam(0, { x: -3, y: 5, z: 68, lx: -2, ly: 22 }, 0.1); s.cam(0.4, { y: 7, z: 72, ly: 25 }, 3.4);

  // The ticker: rooftops read left to right in eighths, leaning on a 3 + 3 + 2 beat.
  const roofs = [A.roofL!, A.crown!, A.setbackL!, A.spire!, A.setbackR!, A.roofR!, A.bridgeL!, A.span!, A.bridgeR!];
  const ticker = (from: number, bars: number, col: RGB, col2: RGB): void => {
    for (let j = 0; j < bars * 8; j++) { const hit = j % 8 === 0 || j % 8 === 3 || j % 8 === 6; s.at(from + j / 8, () => {
      const i = (j * 2) % roofs.length; s.fan(s.spot(roofs[i]!), { n: hit ? 7 : 1, spread: hit ? 1.1 : 0, power: hit ? 23 : 17, life: 0.9, tail: 0.6, size: hit ? 0.58 : 0.48, col: hit ? col : C.white, col2, quiet: true });
      if (hit) { s.world.glow({ pulse: 0.45 }); fx.audio.boom('pop', 0.3, fx.pan(s.spot(roofs[i]!))); }
    }); }
  };
  ticker(2, 2, C.gold, C.amber); ticker(5.5, 1.5, C.white, C.blue); ticker(9.5, 3, C.gold, C.red);
  // West calls, east answers. Politely at first.
  ([[0.25, 0, 0], [0.5, 4, 2], [0.75, 1, 0], [1, 3, 2], [1.25, 0, 0], [1.375, 1, 0], [1.625, 4, 2], [1.75, 3, 2]] as const).forEach(([b, i, c]) => s.at(b, () => s.fan(barge(i), { n: 5 + (b > 1 ? 2 : 0), spread: 0.6, lean: (2 - i) * 0.14, power: 36, size: 0.5, col: FLAG[c], col2: C.white, tail: 0.8 })));
  // They agree: five barges, one voice, three altitudes.
  s.glow(2, { a: C.red, b: C.blue, neon: 0.7, speed: 2.4 });
  s.pulse(2, 7, 0.3);
  for (let j = 0; j < 6; j++) s.row(2 + j * 0.25, 5, { n: j < 3 ? 5 : 7, spread: 1.3 - (j % 3) * 0.35, power: 20 + (j % 3) * 11, col: FLAG[j % 3], col2: j % 3 === 1 ? C.silver : C.gold, reach: 0.88, tail: 0.8 });
  s.at(3.5, () => { for (const a of [A.roofL!, A.crown!, A.spire!, A.roofR!, A.bridgeL!, A.bridgeR!]) s.fan(s.spot(a), { n: 5, spread: 1, power: 20, col: C.gold, quiet: a !== A.spire }); });
  // Stars, stripes excused.
  starShell(4, -0.58, 0.42, 13, C.red, C.white); starShell(4.25, 0.58, 0.42, 13, C.blue, C.white); starShell(4.5, 0, 0.8, 16, C.white, C.gold);
  starShell(5, -0.72, 0.74, 11, C.blue, C.white, 0.2); starShell(5.125, 0.72, 0.74, 11, C.red, C.white, -0.2); starShell(5.25, -0.36, 0.5, 11, C.white, C.red); starShell(5.375, 0.36, 0.5, 11, C.white, C.blue); starShell(5.5, 0, 0.84, 19, C.gold, C.red);
  for (let j = 0; j < 4; j++) s.at(4.75 + j * 0.25, () => { for (const i of j % 2 ? [1, 3] : [0, 2, 4]) s.fan(barge(i), { n: 5, spread: 0.8, power: 26, col: FLAG[j % 3], tail: 0.7, quiet: i > 1 }); });
  // Layers: gold low, red middle, blue high.
  for (const x of [-0.8, -0.4, 0, 0.4, 0.8]) { s.bloom(6.25, x, 0.3, [{ r: 7, n: 50, a: C.red, b: C.gold }], { size: 0.5 }); if (Math.abs(x) < 0.7) s.bloom(6.5, x * 1.5, 0.76, [{ r: 10, n: 70, a: C.blue, b: C.ice }, { r: 4, n: 18, a: C.white, look: 'dot' }], { size: 0.6 }); }
  s.row(6, 5, { n: 9, spread: 1.5, power: 20, col: C.gold, reach: 0.88 });

  // The lamp.
  s.glow(7, { a: C.gold, b: C.blue, neon: 0.22, windows: 0.3, speed: 0.6 }); s.cam(6.9, { x: 3, y: 7, z: 68, lx: 2, ly: 29 }, 1.6);
  const h = Math.min(40 * Math.max(0.9, k), s.W * 1.35); const at = v3(s.W > 45 ? 6 : 2, s.y(0.42) + 5); const wick = v3(at.x, at.y + h * 0.1);
  s.at(7.1, () => { fx.audio.boom('chime', 0.8, 0); trace(s, at, h, TORCH, 0.017, 2.7 * s.bar, 1.2); });
  s.motion(7.7, 2.1, (u, t) => {
    const g = Math.min(1, u * 5) * Math.min(1, (1 - u) * 8);
    // An outline that leans and licks, with sparks inside it.
    for (let q = 0; q < 2; q++) { const w = 1 - q * 0.45; const tall = (0.44 + 0.03 * Math.sin(t * 7)) * (q ? 0.5 : 1) * g; for (let i = 0; i <= 38; i++) { const v = i / 38; const side = v < 0.5 ? -1 : 1; const y = v < 0.5 ? v * 2 : 2 - v * 2; const wid = 0.4 * w * g * (y + 0.12) ** 0.55 * (1 - y) ** 1.25 * (1 + 0.16 * Math.sin(y * 8 - t * 9 + q)); const sway = (0.05 * Math.sin(t * 4.2 + q) + 0.03) * y * y + 0.035 * Math.sin(y * 5 - t * 5) * y; fx.host.emit(wick.x + (side * wid + sway) * h, wick.y + y * tall * h, wick.z, 0, 0, 0, { life: 0.085, size: 0.46, a: q ? scale(C.white, 0.6) : mix(C.gold, C.red, y), drag: 1 }); } }
    for (let i = 0; i < 2; i++) fx.host.emit(wick.x + fx.r(-0.09, 0.09) * h, wick.y + fx.r(0, 0.12) * h, wick.z, fx.r(-1.5, 1.5), fx.r(8, 15) * k, 0, { life: 1.1, lifeVar: 0.4, size: 0.3, a: C.gold, b: C.red, drag: 0.8, gravity: -1, twinkle: 0.6, trail: 0.15 });
  });
  // Seven rays, one after another.
  for (let i = 0; i < 7; i++) s.at(8.1 + i * 0.07, () => { const a = Math.PI * (0.95 - i * 0.15); const c = v3(wick.x, wick.y + h * 0.14); const ray: Pt[] = [[Math.cos(a) * 0.36, Math.sin(a) * 0.36], [Math.cos(a) * (i % 2 ? 0.48 : 0.56), Math.sin(a) * (i % 2 ? 0.48 : 0.56)]]; trace(s, c, h, [{ pts: ray, col: C.ice, size: 0.5 }], 0.018, 1.5 * s.bar, 0.25); });
  s.say(8.3, 'Itaas ang ilaw, itaas ang pangarap.');

  // The bridge pours yellow; the argument resumes, faster.
  s.glow(9.4, { a: C.gold, b: C.red, neon: 0.8, windows: 0.5, speed: 3 }); s.cam(9.6, { y: 7, z: 78, ly: 26 }, 1.2);
  s.curtain(9.4, 2.4, 5 * k, 62 * k, () => 5.6 * k, C.gold, 12);
  for (let j = 0; j < 8; j++) s.at(10 + j * 0.125, () => { const w = j % 2; s.fan(barge(w ? 4 - (j >> 2) : j >> 2), { n: 5, spread: 0.55, lean: (w ? -1 : 1) * 0.3, power: 40, col: w ? C.blue : C.red, col2: C.white, tail: 0.9 }); });
  for (const [b, x, y, c] of [[10.25, -0.66, 0.6, 0], [10.5, 0.66, 0.6, 2], [10.75, -0.3, 0.82, 1], [11, 0.3, 0.82, 1]] as const) s.bloom(b, x, y, [{ r: 15, n: 120, a: FLAG[c], b: C.gold }, { r: 7, n: 34, a: c === 1 ? C.red : C.white, look: 'dot' }], { size: 0.8 });
  s.pulse(10, 13, 0.3);
  s.wave(11.25, 0.5, 9, 1, { n: 3, spread: 0.3, lean: 0.25, power: 36, col: C.red, col2: C.gold }); s.wave(11.75, 0.5, 9, -1, { n: 3, spread: 0.3, lean: -0.25, power: 36, col: C.blue, col2: C.ice });
  [-0.8, -0.4, 0, 0.4, 0.8].forEach((x, i) => starShell(12.25 + Math.abs(x) * 0.15, x, 0.48 + (i % 2) * 0.26, 11, FLAG[i % 3]!, C.gold, x * -0.25));
  s.row(12.25, 5, { n: 7, spread: 1, power: 30, col: C.gold, reach: 0.88 }); s.row(12.6, 5, { n: 5, spread: 0.5, power: 42, col: C.white, col2: C.silver, reach: 0.88 });

  // Everything falls inwards. One beat of nothing.
  const core = v3(0, s.y(0.6)); const reach = Math.min(44, s.W * 1.2);
  s.cam(12.9, { y: 7, z: 86, ly: 28 }, 1);
  s.glow(13, { neon: 0.03, windows: 0.08, speed: 0.3 });
  s.motion(12.95, 0.5, (u) => { for (let i = 0; i < 12; i++) { const a = s.rng() * 6.283; const r = reach * (1 - u * 0.55) * fx.r(0.75, 1); const d = 3.2; fx.host.emit(core.x + Math.cos(a) * r, core.y + Math.sin(a) * r * 0.75, core.z, -Math.cos(a) * r * d - Math.sin(a) * r, -Math.sin(a) * r * d * 0.75 + Math.cos(a) * r * 0.75, 0, { life: 1.05 - u * 0.5, size: 0.42, a: FLAG[i % 3]!, b: C.white, trail: 0.3, drag: d }); } }, 40);
  s.motion(13.1, 0.6, (u) => fx.host.emit(core.x, core.y, core.z, 0, 0, 0, { life: 0.1, size: 2.4 * (1 - u), a: scale(C.white, 0.8), drag: 1 }));

  // Supernova: a five-pointed star, and rings that keep going.
  s.glow(14, { a: C.gold, b: C.blue, neon: 1.3, windows: 0.7, speed: 2 });
  s.at(14, () => {
    fx.boom(core, 'heavy', 1.9, C.gold, 0.4); const m = Math.min(1, (s.W * 0.96) / (38 * k));
    // Rings on different axes, like a gyroscope: they cross instead of nesting, so the star stays clear.
    ([[30, C.red, C.gold, 0, 0.34, 0.5], [35, C.ice, C.blue, 0.1, 0.34, -0.5], [38, C.gold, C.white, 0.24, 0.8, 0.12], [22, C.white, C.silver, 0.34, 0.86, 0]] as const).forEach(([r, a, b, d, flat, rot]) => fx.after(d, () => fx.burst(core, (i, n) => { const q = (i / n) * Math.PI * 2; return [Math.cos(q), Math.sin(q) * flat, 0]; }, r * m, 50 + r * 3, star(scale(a, 0.85), b, { drag: 1.9, life: 3.6, trail: 0.22, gravity: 0.8, hold: 1.6, size: 0.42 }), rot)));
    fx.burst(core, 'star', 12 * m, 130, star(C.gold, C.white, { drag: 3.6, life: 4, trail: 0.15, gravity: 0.8, hold: 2, size: 0.5 }));
    fx.after(0.4, () => fx.burst(core, 'willow', 44 * m, 110, (i) => star([C.white, C.gold, C.red, C.blue][i % 4]!, [C.ice, C.kin, C.amber, C.ice][i % 4]!, { drag: 1.3, life: 4, trail: 1, size: 0.27, gravity: 1.6, twinkle: 0.3 })));
    fx.after(1.5, () => fx.crackle(core, 34 * m, 120, C.white));
  });
  s.row(14, 5, { n: 9, spread: 1.4, power: 30, col: C.gold, reach: 0.88, tail: 1.1, life: 2.4 });
  s.at(14.1, () => { for (const a of [A.roofL!, A.crown!, A.spire!, A.roofR!, A.bridgeL!, A.bridgeR!]) s.fan(s.spot(a), { n: 3, spread: 0.7, power: 18, col: C.white, col2: C.gold, quiet: true }); });
  s.glow(15, { neon: 0.4, windows: 0.7, speed: 0.6 });
}

/* ---------- Taipei ---------- */

/** Five-petalled plum blossom with a gold heart. */
const plum = (s: Show, p: Vec3, r: number, a: RGB): void => {
  s.fx.burst(p, (i, n) => { const t = (i / n) * Math.PI * 2; const l = (0.42 + 0.58 * Math.abs(Math.cos(2.5 * (t - Math.PI / 2))) ** 0.55) * (i % 3 ? 1 : 0.8); return [Math.cos(t) * l, Math.sin(t) * l, 0]; }, r, 130, star(a, C.white, { drag: 3.4, life: 2.6, trail: 0.22, gravity: 1.2, hold: 1.1 }));
  s.fx.burst(p, 'ring', r * 0.24, 14, star(C.gold, C.gold, { drag: 3.4, life: 2.4, trail: 0.1, gravity: 1.2, hold: 1.1, size: 0.5 }));
};

/** Eight floors, three numbers, one dragon who takes the stairs on the outside. */
export function taipei(s: Show): void {
  const { fx, k } = s; const A = ANCHORS.taipei; const tip = A.top!;
  const tier = (i: number, up: number, o: FanOpts): void => wings(s, A[`t${i}L`]!, A[`t${i}R`]!, up, { n: 5, spread: 0.36, power: 34, life: 1.4, tail: 0.6, ...o });
  const tint = (i: number, shift = 0): RGB => hue((i / 8 + shift) % 1, 1.35);
  const floor = (i: number, col: RGB, secs: number): void => band(s, A[`t${i}L`]!, A[`t${i}R`]!, col, secs);
  s.glow(0, { a: C.green, b: C.turq, neon: 0.3, windows: 0.5, speed: 1.2 });
  s.cam(0, { y: 4, z: 60, ly: 25 }, 0.1); s.cam(0.3, { y: 6, z: 72, ly: 27 }, 3);

  // Up the bamboo, one joint per beat.
  for (let i = 1; i <= 8; i++) s.at((i - 1) / 4 + 0.06, () => { tier(i, 0.05, { col: tint(i), col2: C.gold }); floor(i, tint(i), 1.1); s.world.glow({ pulse: 0.4 }); });
  // Down it, then up again twice as fast.
  s.glow(2, { a: C.rose, b: C.violet, neon: 0.7, speed: -2.4 });
  for (let i = 1; i <= 8; i++) { s.at(2.1 + (8 - i) / 8, () => tier(i, 0.55, { col: C.gold, col2: C.red, n: 4, quiet: i % 2 > 0 })); s.at(3.1 + (i - 1) / 10, () => tier(i, -0.12, { col: tint(i, 0.5), col2: C.white, n: 6, spread: 0.5, power: 40, quiet: i % 2 > 0 })); }
  s.glow(3, { a: C.cyan, b: C.lime, speed: 3 });
  // Golden fountains hold the building up; the city throws flowers.
  s.glow(4, { a: C.gold, b: C.red, neon: 1, speed: 3 }); s.pulse(4, 6, 0.35);
  for (const x of [-22, -15, -9, 9, 15, 22]) jet(s, 4 + Math.abs(x) * 0.008, 1.9, [x, 0.4], 33 - Math.abs(x) * 0.5, C.gold, (_, t) => Math.sign(x) * (0.12 + 0.12 * Math.sin(t * 3)), 3);
  for (const [b, up] of [[4, 0.85], [4.5, 0.1], [5, 0.85], [5.5, 0.1]] as const) for (let i = 1; i <= 8; i++) s.at(b + i * 0.015, () => tier(i, up, { n: 3, spread: 0.22, power: 42, col: up > 0.5 ? C.gold : tint(i, b / 4), col2: up > 0.5 ? C.amber : C.gold, quiet: i > 1 }));
  for (const [b, x, y, c] of [[4.25, 0.62, 0.45, C.rose], [4.75, 0.42, 0.72, C.violet], [5.25, 0.76, 0.66, C.rose]] as const) for (const d of [-1, 1]) s.shell(b, d * x, y, c, (p) => plum(s, p, 11, c), { size: 0.7 });

  // The dragon climbs round the outside; the tower hides him as he passes behind.
  s.glow(6, { a: C.green, b: C.gold, neon: 0.3, windows: 0.25, speed: 2 }); s.cam(5.9, { y: 8, z: 66, ly: 27 }, 1.4);
  const secs = 2.8 * s.bar; const R = Math.min(19 * k, s.W * 0.62);
  const path = (t: number): Vec3 => { const u = t / secs; const a = -2.4 + u * 15.2; const r = R * (1 - Math.max(0, u) * 0.3); const x = Math.cos(a) * r; const y = (5 + 46 * u) * k; const deep = Math.sin(a); return v3(x, deep < 0 && Math.abs(x) < 4.4 * k ? -400 : y, -30 + deep * 9); };
  s.at(6, () => { fx.audio.boom('thunder', 0.6, 0); flyDragon(fx, secs, path, { size: 14 * k, length: 2.7, scales: [scale(C.gold, 0.5), scale(C.green, 0.75)], spine: scale(C.red, 0.7), belly: scale(C.amber, 0.7), fireFrom: secs * 0.72 }); });
  s.bloom(8.75, 0, 0.86, [{ r: 19, n: 130, a: C.gold, b: C.red, look: 'weep', o: { life: 2.2 } }, { r: 9, n: 50, a: C.green, look: 'dot' }], { size: 0.9 });
  s.say(7.2, 'May elevator naman, pero dragon siya.');
  for (let i = 1; i <= 8; i++) s.at(6.35 + i * 0.32, () => tier(i, 0, { n: 3, spread: 0.3, power: 14, col: C.green, col2: C.gold, quiet: true }));

  // Three. Two. One.
  const wide = s.W > 45; s.cam(8.9, { y: 7, z: 76, ly: 28 }, 1);
  ['3', '2', '1'].forEach((n, j) => {
    const b = 9.1 + j * 0.95; const c = [C.turq, C.gold, C.red][j]!;
    s.glow(b, { a: c, b: c, neon: 0.9 + j * 0.1, windows: 0.3, speed: 3 + j });
    s.words(b, n, wide && j < 2 ? 0.62 : 0.8, wide && j < 2 ? 30 : 24, () => c, 0.42, { nx: wide ? [-0.4, 0.4, 0][j] : 0, n: 170 });
    s.at(b, () => fx.audio.boom('digital', 0.9, 0));
    for (let i = 1; i <= 8; i++) s.at(b + 0.1 + (i * 0.7) / 8 / (1 + j * 0.3), () => tier(i, 0, { n: 3 + j, spread: 0.3, power: (i < 4 ? 26 : 16) + j * 6, life: 1.2, col: c, col2: C.white, quiet: i % 2 > 0 }));
  });

  // The shore counts along, louder each time.
  for (let j = 0; j < 6; j++) s.row(10 + j * 0.25 + (j > 3 ? 0.25 : 0), 6 + (j > 3 ? 3 : 0), { n: 3 + (j >> 1), spread: 0.5, power: 14 + j * 1.6, life: 1.2, col: j > 3 ? C.red : C.gold, col2: C.gold, tail: 0.7 });
  // While the shore counts, the tower fills like a gauge, floor on floor, then goes dark for one breath.
  for (let i = 1; i <= 8; i++) { const b = 10 + (i - 1) * 0.21; s.at(b, () => { floor(i, i > 5 ? C.red : C.gold, (11.82 - b) * s.bar); tier(i, 0.25, { n: 3, spread: 0.2, power: 16 + i, life: 0.9, col: i > 5 ? C.red : C.gold, col2: C.amber, quiet: true }); }); }
  s.glow(11.82, { neon: 0.05, windows: 0.1, speed: 0.3 });
  // Tower and skyline together.
  s.glow(12, { a: C.gold, b: C.rose, neon: 1.4, windows: 0.7, speed: 5 }); s.cam(11.6, { y: 8, z: 86, ly: 30 }, 0.6);
  s.at(12, () => {
    const p = s.spot(tip); fx.boom(p, 'heavy', 1.8, C.gold, 0.5);
    for (let i = 1; i <= 8; i++) floor(i, tint(i), 2.6);
    for (let i = 1; i <= 8; i++) tier(i, -0.05 + i * 0.1, { n: 6, spread: 0.3, power: 62 - i * 2, life: 2.8, tail: 1.2, col: tint(i), col2: C.gold, quiet: true });
    s.fan(p, { n: 15, spread: 2.7, power: 30, col: C.gold, life: 3, tail: 1.3, quiet: true });
    for (const a of [A.cityL!, A.cityR!]) s.fan(s.spot(a), { n: 9, spread: 1.6, power: 28, col: C.rose, col2: C.gold, quiet: true });
  });
  s.row(12, 10, { n: 5, spread: 0.6, power: 32, col: C.gold, life: 2.4, tail: 1.1 });
  for (const [x, y, c] of [[0.46, 0.8, C.rose], [0.86, 0.62, C.violet]] as const) for (const d of [-1, 1]) s.shell(12.1 + x * 0.2, d * x, y, c, (p) => plum(s, p, 15, c), { size: 0.8 });
  s.at(12.45, () => { const p = s.spot(tip); fx.burst(p, 'chrysanthemum', Math.min(26, s.W * 0.8 / k), 200, star(C.kin, C.ember, { life: 4.6, trail: 1.5, gravity: 3.4, twinkle: 0.8, drag: 1.4 })); fx.boom(p, 'willow', 1.1, C.kin, 0.2); });
  s.glow(13, { a: C.green, b: C.gold, neon: 0.5, speed: 0.6 });
}
