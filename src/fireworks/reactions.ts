import { KIND, type RGB, type Style, type Vec3 } from '../engine/particle';
import type { World } from '../engine/world';
import { flyDragon, flyPhoenix } from './creatures';
import { crown, drip, fan, flower, lock, star, thin, weep } from './festival';
import { v3, type Fx } from './fx';
import { C, mix, scale } from './palette';

/**
 * What happens when two particular fireworks share the sky. A short curated list, not a random mixer:
 * each pair has one written outcome, with its own seconds, and the same one every time.
 */
export interface Reaction {
  id: string;
  /** Catalog ids that set it off in free play; none when only Living Sky offers it. */
  pair: readonly [string, string] | null;
  a: string; b: string; name: string; line: string;
  colors: readonly [string, string];
  secs: number;
  run(fx: Fx, world: World): void;
}

const TAU = Math.PI * 2;
const UP = Math.PI / 2;
const WARM: RGB = [1.25, 1.12, 0.9];
const LIVE = 0.085;

/** Two parents left and right, then what they become in the middle. */
const stage = (fx: Fx): { c: Vec3; l: Vec3; r: Vec3; k: number; W: number } => {
  const k = fx.k; const W = fx.halfW; const x = Math.min(W * 0.56, 34 * k); const y = fx.topY - 15 * k;
  return { c: v3(0, fx.topY - 17 * k), l: v3(-x, y), r: v3(x, y), k, W };
};

/** Hanabi + golden willow: rings and tails braid into one flower, petal ring inside petal ring, which weeps gold. */
function goldenFlower(fx: Fx): void {
  const { c, l, r, k, W } = stage(fx); const R = Math.min(25, (W * 0.8) / k);
  fx.rise(v3(l.x * 0.8, 0.5), l, 0.75, C.rose, () => { fx.boom(l, 'ring', 0.8, C.rose, 0.3); [6, 10, 14].forEach((q, i) => fx.after(i * 0.1, () => fx.burst(l, 'ring', q, 34 + i * 16, star(C.white, C.kin, { m: i % 2 ? C.gold : C.rose, drag: 3, life: 1.9, trail: 0.3, gravity: 1, hold: 0.8 })))); });
  fx.rise(v3(r.x * 0.8, 0.5), r, 0.85, C.kin, () => { fx.boom(r, 'willow', 0.9, C.kin, 0.3); fx.burst(r, 'willow', 18, 150, weep(C.kin, { life: 3 })); }, true);
  // Both send their light to the middle.
  fx.after(2, () => { for (const [p, col] of [[l, C.rose], [r, C.kin]] as const) for (let i = 0; i < 26; i++) {
    const a = fx.r(0, TAU); const q = fx.r(2, 11) * k; const x = p.x + Math.cos(a) * q; const y = p.y + Math.sin(a) * q;
    fx.host.emit(x, y, -30, (c.x - x) * 1.9, (c.y - y) * 1.9 + fx.r(-4, 9), 0, { life: 0.95, size: 0.5, a: col, b: C.gold, trail: 0.4, drag: 1.4, twinkle: 0.4 });
  } });
  const layers = [
    { n: 5, r: 0.3, edge: WARM, base: C.rose }, { n: 8, r: 0.5, edge: C.rose, base: C.kin, turn: 0.2 }, { n: 8, r: 0.72, edge: C.gold, base: C.kin, turn: Math.PI / 8 + 0.2 },
    { n: 12, r: 1, edge: C.champagne, base: C.kin, turn: 0.1 },
  ];
  layers.forEach((q, i) => fx.after(2.75 + i * 0.16, () => { if (!i) fx.boom(c, 'heavy', 1.5, C.gold, 0.6); else fx.audio.boom('chime', 0.4 + i * 0.12, 0); flower(fx, c, R, [q], 3.7 - i * 0.16, 2.6); }));
  // Every outer petal lets one long tail go.
  fx.after(4.2, () => { fx.audio.boom('willow', 1.2, 0); const n = Math.round(130 * Math.max(0.5, fx.host.density)); for (let i = 0; i < n; i++) { const a = (i / n) * TAU; const q = R * k * (0.9 + 0.12 * Math.cos(a * 12)); fx.host.emit(c.x + Math.cos(a) * q, c.y + Math.sin(a) * q, -30, Math.cos(a) * 9 * k, Math.sin(a) * 6 * k, 0, weep(C.kin, { life: 4.4, trail: 2, gravity: 3.8, hold: 0.2 })); } });
}

/** Kidlat + phoenix: lightning strikes the ashes and the bird gets up wearing it. */
function stormPhoenix(fx: Fx): void {
  const { c, k, W } = stage(fx); const h = Math.min(50 * k, W * 1.7); const y0 = 14 * k; const top = fx.topY + 14; const T = 4.6;
  const dye = (q: RGB): RGB => { const heat = q[0] / (q[0] + q[1] + q[2]); return heat > 0.62 ? mix(C.blue, C.ice, 0.35) : heat > 0.52 ? C.gold : q[2] > q[0] ? WARM : C.ice; };
  fx.crackle(v3(0, y0), 8, 40, C.amber);
  for (const [t, x] of [[0.35, -0.5], [0.7, 0.42], [1.05, 0]] as const) fx.after(t, () => { fx.bolt(v3(x * W, top), v3(x * 6 * k, y0), C.ice, x ? 0.6 : 1, 0.55); fx.boom(v3(x * 8, y0), x ? 'crackle' : 'thunder', x ? 0.6 : 1.5, C.ice, 0.3); });
  const at = (u: number, t: number): Vec3 => v3(Math.sin(t * 0.8) * 2, y0 + (c.y + 4 * k - y0) * (1 - (1 - Math.min(1, u * 1.9)) ** 2.4) + Math.sin(t * 2.2) * k);
  fx.after(1.15, () => {
    flyPhoenix(fx, T, h, at, (u, t) => ({ grow: Math.min(1.2, u * 5), spread: Math.min(1, 0.2 + u * 3), beat: Math.sin(t * 2.5) * 0.85 + 0.1 }), 1, dye);
    // Current runs along the wings from the heart to the tips, both sides together.
    fx.animate(T - 0.4, 7, (t) => { const p = at(t / T, t); const lift = Math.sin(t * 2.5); for (const s of [-1, 1]) fx.bolt(v3(p.x + s * 2 * k, p.y + 2 * k), v3(p.x + s * h * fx.r(0.3, 0.44), p.y + h * (0.1 + 0.17 * lift) + fx.r(-3, 3) * k), C.ice, 0.3, 0.2, 1); });
  });
  fx.after(1.15 + T, () => {
    const p = at(1, T); fx.boom(p, 'thunder', 1.7, C.ice, 0.6); fx.shape(p, 'bolt', 24, 380, { life: 2.3, size: 0.48, a: scale(C.gold, 0.85), b: scale(C.amber, 0.6), drag: 6, hold: 1.5, gravity: 4 });
    // Its two wings stay behind for a moment as long feathers of light.
    for (const s of [-1, 1]) for (let i = 0; i < 15; i++) { const u = i / 14; const a = 1.05 - u * 1.45; const v = Math.min(54 * k, W * 0.95) * (1 - 0.4 * u) * 1.9; for (let j = 0; j < 3; j++) fx.host.emit(p.x + s * 3 * k, p.y, -31, s * Math.cos(a) * v * (1 - j * 0.15), Math.sin(a) * v * (1 - j * 0.15), 0, star(j ? C.blue : WARM, C.blue, { m: C.ice, life: 2.8, size: 0.48 - j * 0.07, trail: 1.3, drag: 1.9, gravity: 4.5, hold: 0.6 })); }
  });
}

/** Desert crown + midnight crown: two crowns hung on pillars of light, beat for beat, that close into one. */
function twinCrowns(fx: Fx, world: World): void {
  const { c, l, r, k, W } = stage(fx); const beat = 0.5; const h = Math.min(17 * k, W * 0.5);
  world.setParty(1);
  const pillar = (x: number, top: number, col: RGB, life: number, size = 0.7): void => { for (let i = 0; i < 6; i++) fx.after(i * 0.03, () => fx.line(v3(x, 4 + ((top - 4) * i) / 6, -31), v3(x, 4 + ((top - 4) * (i + 1)) / 6, -31), { life: life - i * 0.03, size: size * (1 - i * 0.1), a: scale(col, 0.6 * (1 - i * 0.12)), b: scale(col, 0.25) })); };
  // Pillars answer each other from the edges inwards, a pair on every beat.
  for (let i = 0; i < 8; i++) fx.after(i * beat, () => { const u = 1 - (i % 4) / 4; for (const s of [-1, 1]) { const x = s * W * (0.16 + 0.76 * u); const col = s < 0 ? C.gold : C.violet; pillar(x, c.y - 11 * k + 9 * k * u * (i > 3 ? 1 : 0.6), col, 1.6, 1.5); fan(fx, x, 5, 3, 0.5, s * -0.12, 21, col, { life: 1.3 }); } fx.audio.boom(i % 2 ? 'pop' : 'chime', 0.6, i % 2 ? 0.4 : -0.4); fx.host.flash(v3(i % 2 ? W * 0.5 : -W * 0.5, 14), i % 2 ? C.violet : C.gold, 0.55, 2.4); });
  fx.after(beat, () => { crown(fx, l, h, 3.4, C.amber); fx.boom(l, 'peony', 0.9, C.gold, 0.3); });
  fx.after(beat * 2, () => { crown(fx, r, h, 2.9, C.purple); fx.boom(r, 'peony', 0.9, C.violet, 0.3); });
  fx.after(beat * 8, () => {
    // Everything hands over to the middle: one crown, twice the size, lit from below by crossing beams.
    for (const p of [l, r]) for (let i = 0; i < 30; i++) { const a = (i / 30) * TAU; const x = p.x + Math.cos(a) * h * 0.55; const y = p.y + Math.sin(a) * h * 0.4; fx.host.emit(x, y, -30, (c.x - x) * 2.3, (c.y - y) * 2.3, 0, { life: 0.8, size: 0.5, a: p === l ? C.gold : C.violet, b: WARM, trail: 0.35, drag: 1.8 }); }
    fx.after(0.55, () => { fx.boom(c, 'heavy', 1.7, C.gold, 0.5); crown(fx, c, Math.min(30 * k, W * 0.95), 3.6, C.purple); });
    fx.animate(3.8, 30, (t, u) => { const dim = Math.min(1, t * 2, (1 - u) * 4); for (let i = 0; i < 6; i++) { const s = i % 2 ? 1 : -1; const x = s * W * (0.3 + 0.26 * (i >> 1)); const a = UP + s * (0.3 + 0.24 * Math.sin(t * 1.3 + (i >> 1) * 0.8)); const len = 46 * k; fx.line(v3(x, 4, -33), v3(x + Math.cos(a) * len, 4 + Math.sin(a) * len, -33), { life: LIVE, size: 0.9, a: scale(i < 2 ? WARM : s < 0 ? C.gold : C.violet, 0.16 * dim) }); } });
  });
  fx.after(beat * 8 + 4.2, () => world.setParty(0));
}

/** Harbour + dragon: the bridge pours gold from end to end and the dragon goes straight through it. */
function dragonFalls(fx: Fx): void {
  const { k, W } = stage(fx); const T = 4.4; const crest = fx.topY - 8 * k; const foot = 17 * k; const span = W * 1.03; const from = 1.5;
  const arch = (x: number): number => foot + (crest - foot) * (1 - Math.min(1, (x / span) ** 2));
  // The arch is drawn from both banks and meets in the middle.
  for (let i = 0; i < 20; i++) fx.after(i * 0.04, () => { for (const s of [-1, 1]) { const a = s * span * (1 - i / 20); const b = s * span * (1 - (i + 1) / 20); fx.line(v3(a, arch(a)), v3(b, arch(b)), { life: 6.6 - i * 0.04, size: 0.55, a: C.gold, b: scale(C.amber, 0.6) }); if (i % 2 === 0) fx.host.emit(a, arch(a), -29, 0, 0, 0, { life: 6.4 - i * 0.04, size: 0.9, a: WARM, b: C.gold, kind: KIND.spark, twinkle: 0.3, drag: 1 }); } });
  fx.after(0.8, () => { fx.boom(v3(0, crest), 'willow', 1.3, C.gold, 0.4); });
  const path = (t: number): Vec3 => { const u = t / T; return v3(-W * 1.25 + u * W * 2.6, crest - 13 * k + Math.sin(u * 7.2) * 7 * k, -27 + Math.sin(u * 6) * 5); };
  const per = Math.max(4, Math.round(15 * fx.host.density * Math.min(1, W / 55))); const mouth = 9.5 * k;
  // Water stops where the dragon is, and bounces off its back.
  fx.after(0.8, () => fx.animate(5.2, 38, (t) => { const d = path(t + 0.8 - from); const body = path(t + 0.8 - from - 0.5); for (let i = 0; i < per; i++) { const x = (fx.rng() * 2 - 1) * W * 0.97; if (Math.abs(x - d.x) < mouth || (Math.abs(x - body.x) < mouth && i % 2)) { if (i % 3 === 0) fx.host.emit(x, d.y + 4 * k, -29, fx.r(-14, 14), fx.r(6, 18), 0, { life: 0.8, lifeVar: 0.3, size: 0.4, a: WARM, b: C.gold, trail: 0.16, gravity: 20, drag: 0.8 }); } else drip(fx, x, arch(x), i % 4 ? C.gold : C.champagne, arch(x)); } }));
  fx.after(from, () => flyDragon(thin(fx, 0.75), T, path, { size: 15.5 * k, length: 1.5, scales: [C.ice, C.blue], spine: C.white, belly: C.turq, fireFrom: T * 0.55 }));
  fx.after(from + T, () => { fx.boom(v3(0, crest + 2), 'heavy', 1.5, C.ice, 0.5); for (let i = 0; i < 7; i++) { const x = -W * 0.78 + (i * W * 1.56) / 6; fan(fx, x, arch(x), 5, 0.9, x * 0.007, 23, i % 2 ? C.gold : C.ice, { b: C.kin, life: 2.1 }); } });
}

export const REACTIONS: readonly Reaction[] = [
  { id: 'bulaklak', pair: null, a: 'Hanabi', b: 'Gintong Willow', name: 'Gintong Bulaklak', line: 'Dalawang putok, isang bulaklak.', colors: ['#ff5b7a', '#ffc23c'], secs: 8.5, run: goldenFlower },
  { id: 'kidlatibon', pair: ['kidlat', 'nagaoka'], a: 'Kidlat', b: 'Phoenix', name: 'Ibong Kidlat', line: 'Tinamaan ng kidlat. Bumangon pa rin.', colors: ['#4f8fff', '#ff8c2e'], secs: 8.6, run: stormPhoenix },
  { id: 'dalawangkorona', pair: ['dubai', 'london'], a: 'Desert Crown', b: 'Midnight Crown', name: 'Isang Korona', line: 'Dalawang korona, isang ulo. Kasya ’yan.', colors: ['#ffd23c', '#8f6bff'], secs: 8.6, run: twinCrowns },
  { id: 'talondragon', pair: ['sydney', 'hongkong'], a: 'Harbour', b: 'Dragon', name: 'Dragon sa Talon', line: 'Naligo muna bago mag-New Year.', colors: ['#ffc23c', '#5bd1ff'], secs: 8, run: dragonFalls },
];

/** The reaction two launched ids would cause, in either order. */
export const reactionFor = (a: string, b: string): Reaction | undefined => REACTIONS.find(({ pair }) => pair && ((pair[0] === a && pair[1] === b) || (pair[0] === b && pair[1] === a)));

/** Slow flowers that hang in the air long enough to be played with. */
export const HANGING: readonly { r: number; col: RGB; open(fx: Fx, p: Vec3): void }[] = [
  { r: 25, col: C.kin, open: (fx, p) => fx.burst(p, 'chrysanthemum', 25, 330, weep(C.kin, { life: 6.4, trail: 2.2, gravity: 3.4, hold: 0.9 })) },
  { r: 23, col: C.ice, open: (fx, p) => { const s = (a: RGB, m: RGB, b: RGB, o: Partial<Style> = {}): Style => star(a, b, { m, life: 5.8, trail: 1.3, gravity: 1.7, hold: 1.4, drag: 1.7, ...o }); fx.burst(p, 'chrysanthemum', 23, 240, s(C.gold, C.ice, C.violet)); fx.burst(p, 'chrysanthemum', 11, 90, s(C.white, C.rose, C.gold, { trail: 0.4 })); } },
  { r: 24, col: C.rose, open: (fx, p) => [C.white, C.rose, C.gold, C.turq].forEach((c, i) => fx.after(i * 0.08, () => fx.burst(p, 'ring', 6 + i * 6, 46 + i * 34, star(c, C.kin, { m: i % 2 ? C.champagne : C.rose, life: 5.6, trail: 1, gravity: 1.1, hold: 1.6, drag: 2 })))) },
  { r: 24, col: C.turq, open: (fx, p) => { fx.burst(p, 'galaxy', 25, 300, star(C.turq, C.violet, { m: C.ice, life: 6, trail: 0.8, gravity: 0.4, hold: 2, drag: 1.7 })); fx.burst(p, 'chrysanthemum', 5, 40, star(WARM, C.gold, { life: 5, trail: 0.2, gravity: 0.4, hold: 2 })); } },
];

/** What a touched firework does next. `u` is where it is in its life, so the answer comes from where its sparks are. */
export function second(fx: Fx, p: Vec3, r: number, col: RGB, which: number): void {
  const R = r * fx.k; const n = Math.round(12 + r * 0.25);
  if (which % 3 === 0) {
    // Its outermost sparks each become a small flower.
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU + 0.2; const l = R * (i % 2 ? 0.95 : 0.6); const q = v3(p.x + Math.cos(a) * l, p.y + Math.sin(a) * l); fx.after(i * 0.045, () => fx.burst(q, 'chrysanthemum', 6, 30, star(i % 2 ? col : C.gold, C.white, { m: i % 2 ? WARM : col, life: 2.2, trail: 0.35, drag: 3, gravity: 1.6 }))); }
    fx.boom(p, 'crackle', 0.9, col, 0.2);
  } else if (which % 3 === 1) {
    // A capiz star, drawn from its heart.
    fx.boom(p, 'chime', 1, C.gold, 0.2);
    for (const [q, c, s] of [[1, col, 0.55], [0.72, C.gold, 0.45], [0.42, WARM, 0.4]] as const) for (let i = 0; i < 80; i++) { const e = Math.floor(i / 8); const f = (i % 8) / 8; const at = (j: number): readonly [number, number] => { const a = UP + (j * Math.PI) / 5; const l = (j % 2 ? 0.42 : 1) * R * q; return [Math.cos(a) * l, Math.sin(a) * l]; }; const [x0, y0] = at(e); const [x1, y1] = at(e + 1); lock(fx, p, x0 + (x1 - x0) * f, y0 + (y1 - y0) * f, c, s, 2.8); }
  } else {
    // A ring that runs through it and leaves gold behind.
    fx.boom(p, 'peony', 1.1, col, 0.3); fx.shockwave(p, r * 1.25, col);
    fx.after(0.3, () => fx.burst(p, 'chrysanthemum', r * 1.05, 150, weep(C.champagne, { life: 3.6, trail: 1.3 })));
  }
}
