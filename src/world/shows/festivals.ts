import { KIND, type RGB, type Style, type Vec3 } from '../../engine/particle';
import { flyDragon } from '../../fireworks/creatures';
import { v3 } from '../../fireworks/fx';
import { C, hue, mix, scale } from '../../fireworks/palette';
import type { Pattern } from '../../fireworks/patterns';
import { star, weep, type Show } from '../show';
import { ANCHORS } from '../skylines';

/** Life of a spark that is redrawn 30 times a second: just long enough to overlap the next one. */
const LIVE = 0.085;

/** A comet that arrives at `b` after exactly `secs`. */
function comet(s: Show, a: Vec3, b: Vec3, secs: number, col: RGB, col2: RGB, o: Partial<Style> = {}): void {
  const drag = 1.2; const e = (1 - Math.exp(-drag * secs)) / drag;
  s.fx.host.emit(a.x, a.y, a.z, (b.x - a.x) / e, (b.y - a.y) / e, (b.z - a.z) / e, { life: secs * 1.15, size: 0.5, a: col, b: col2, trail: 0.6, drag, twinkle: 0.4, ...o });
}

/** Tumbling paper: squares that leave fast, then have nowhere to be. */
function confetti(s: Show, from: Vec3, power: number, n: number, col: (i: number) => RGB): void {
  const c = s.fx.count(n);
  for (let i = 0; i < c; i++) {
    const a = Math.PI / 2 + s.fx.r(-0.75, 0.75); const v = power * s.k * s.fx.r(0.5, 1.25);
    s.fx.host.emit(from.x, from.y, from.z, Math.cos(a) * v, Math.sin(a) * v, 0, { life: 4.6, lifeVar: 0.25, size: s.fx.r(0.4, 0.75), a: scale(col(i), 0.85), b: scale(col(i), 0.6), kind: KIND.square, drag: 1.7, gravity: 3.6, hold: 0.8, turb: 2.4, twinkle: 0.7 });
  }
}

/* ------------------------------------------------------------------ Rio */

/** A yellow diamond around a blue sky. */
const diamond: Pattern = (i, n) => { const q = (i / n) * 4; const e = Math.floor(q); const f = q - e; const p = [[1.35, 0], [0, 0.9], [-1.35, 0], [0, -0.9]] as const; const a = p[e % 4]!; const b = p[(e + 1) % 4]!; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, 0]; };

const MASK = [[0, 0.07], [0.1, 0.12], [0.24, 0.15], [0.38, 0.17], [0.56, 0.27], [0.5, 0.08], [0.42, -0.06], [0.3, -0.13], [0.17, -0.12], [0.07, -0.04], [0, 0.0]] as const;

/** Carnival queen: a jewelled mask under a crown of plumes that shake with the hips. */
function queen(s: Show, o: Vec3, R: number, grow: number, t: number): void {
  const { fx } = s; const full = fx.host.density > 0.6;
  const put = (x: number, y: number, c: RGB, size = 0.4): void => fx.host.emit(o.x + x * R, o.y + y * R, o.z, 0, 0, 0, { life: LIVE, size, a: scale(c, 0.6), drag: 1 });
  const plumes = 13; const steps = full ? 15 : 10;
  for (let i = 0; i < plumes; i++) {
    const m = i / (plumes - 1) - 0.5;
    const a0 = Math.PI / 2 - m * 3.0; const len = (1 - Math.abs(m) * 0.32) * grow; const col = hue((i / plumes) * 0.92 + 0.02, 1.3);
    const sway = Math.sin(t * 6.9 + m * 3) * 0.05;
    for (let j = 0; j < steps; j++) {
      const u = j / (steps - 1); const r = 0.26 + (len - 0.26) * u; if (r < 0.26) continue;
      const a = a0 + sway * u * u; const w = 0.085 * Math.sin(Math.PI * Math.min(1, 0.12 + u * 0.8));
      const cx = Math.cos(a) * r; const cy = 0.12 + Math.sin(a) * r;
      put(cx, cy, C.gold, 0.26);
      for (const q of [-1, 1]) put(cx - Math.sin(a) * w * q, cy + Math.cos(a) * w * q, mix(col, C.white, u * 0.12), 0.42);
    }
    const a = a0 + sway; const ex = Math.cos(a) * len * 0.9; const ey = 0.12 + Math.sin(a) * len * 0.9;
    for (let q = 0; q < 6; q++) put(ex + Math.cos(q * 1.047) * 0.032, ey + Math.sin(q * 1.047) * 0.032, C.gold, 0.4);
    put(ex, ey, C.blue, 0.7);
  }
  // Mask, eyes and smile.
  const seg = full ? 5 : 3;
  for (const f of [-1, 1]) {
    for (let i = 1; i < MASK.length; i++) for (let j = 0; j < seg; j++) { const u = j / seg; const a = MASK[i - 1]!; const b = MASK[i]!; put(f * (a[0] + (b[0] - a[0]) * u) * 0.62, (a[1] + (b[1] - a[1]) * u) * 0.75 - 0.03, C.gold, 0.46); }
    for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; put(f * (0.145 + Math.cos(a) * 0.062), 0.0 + Math.sin(a) * 0.026 + Math.cos(a) * 0.012, C.turq, 0.36); }
  }
  for (let i = 0; i <= 12; i++) { const u = i / 6 - 1; put(u * 0.085, -0.25 + u * u * 0.03, C.red, 0.42); put(u * 0.085, -0.25 + u * u * 0.03 - (1 - u * u) * 0.035, C.red, 0.42); }
}

/** Carnaval Cosmico: barges drum off the beat, a masked queen rises from the bay, and the whole sky puts on her feathers. */
export function rio(s: Show): void {
  const { fx, k } = s;
  const A = ANCHORS.rio; const flag = [C.green, C.gold, C.blue] as const;
  s.glow(0, { a: C.green, b: C.gold, neon: 0.6, windows: 0.7, speed: 1.2 });
  s.cam(0, { y: 5, z: 74, ly: 23 }, 2);
  // Which sixteenth, which barge, and which drum: the surdo (on the feet) throws low and wide, the tamborim
  // (between them) throws one thin tall line, the agogo answers in a tight middle bunch.
  const beat = [[0, 0, 0], [3, 4, 1], [4, 2, 0], [6, 1, 1], [10, 3, 2], [12, 2, 0], [14, 4, 1]] as const;
  const groove = (from: number, to: number, power: number, n: number, col: (i: number, bar: number) => RGB): void => {
    for (let b = from; b < to; b++) beat.forEach(([q, barge, drum], i) => s.at(b + q / 16, () => {
      const x = (barge / 2 - 1) * 0.86 * (b % 2 ? -1 : 1); const c = col(i, b);
      const o = { col: c, col2: mix(c, C.ember, 0.6), glitter: 0.25 };
      if (drum === 0) { for (const f of q === 0 ? [1] : [-1, 1]) s.fan(v3(s.x(x + f * (q === 0 ? 0 : 0.55)), 0.6), { ...o, n: n + 4, spread: 2.1, power: power * 0.44, tail: 0.5, life: 1.2 }); }
      else if (drum === 1) s.fan(v3(s.x(x), 0.6), { ...o, n: 1, spread: 0, lean: x * -0.3, power: power * 1.3, size: 0.6, tail: 1.1, life: 1.9, quiet: true });
      else s.fan(v3(s.x(x), 0.6), { ...o, n, spread: 0.5, lean: x * -0.18, power: power * 0.85, tail: 0.6, life: 1.5 });
      s.world.glow({ pulse: drum === 0 ? 0.55 : 0.25 });
    }));
  };
  groove(0, 3, 36, 3, (i) => flag[i % 3]!);
  // Three small answers in flag colours keep the sky company.
  [[0.875, -0.55], [1.375, 0.5], [1.875, -0.2]].forEach(([b, x], i) => s.bloom(b!, x!, 0.5 + i * 0.12, [{ r: 13, n: 84, a: flag[i]!, b: i === 1 ? C.amber : C.gold }], { size: 0.6, smoke: 0.2 }));
  // The cable car carries the fire up to Sugarloaf.
  s.motion(1.1, 1.1, (u) => {
    const a = s.spot(u < 0.45 ? A.shore! : A.urca!); const b = s.spot(u < 0.45 ? A.urca! : A.loaf!); const f = u < 0.45 ? u / 0.45 : (u - 0.45) / 0.55;
    for (let i = 0; i < 3; i++) fx.host.emit(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f - Math.sin(f * Math.PI) * 0.7, a.z, fx.r(-3, 3), fx.r(-4, 3), 0, { life: 0.9, lifeVar: 0.4, size: 0.36, a: C.gold, b: C.ember, gravity: 6, trail: 0.12, twinkle: 0.7 });
  });
  s.at(2.25, () => { s.fan(s.spot(A.loaf!), { n: 9, spread: 2.2, power: 25, col: C.gold, life: 2 }); s.fan(s.spot(A.urca!), { n: 5, spread: 1.4, power: 17, col: C.green }); });
  s.shell(3, 0, 0.64, C.gold, (p) => {
    fx.burst(p, diamond, 23, 190, star(C.gold, C.amber, { drag: 3.6, life: 2.6, trail: 0.22, gravity: 1.2, hold: 1.1 }));
    fx.burst(p, diamond, 29, 190, star(C.green, C.lime, { drag: 3.6, life: 2.4, trail: 0.2, gravity: 1.2, hold: 1.1 }));
    fx.burst(p, 'chrysanthemum', 10.5, 120, { life: 2.6, size: 0.5, a: C.blue, drag: 3.6, gravity: 1.2, hold: 1.1 });
  }, { size: 1.1 });
  groove(4, 7, 40, 5, (i, b) => hue(i * 0.19 + b * 0.11));
  // Pairs answer above the barges, on the "and" of two and four.
  for (let b = 4; b < 7; b++) [[0.375, 0.42], [0.875, 0.74]].forEach(([q, x], j) => { for (const f of [-1, 1]) {
    const c = hue(b * 0.17 + j * 0.33 + (f > 0 ? 0.12 : 0));
    if (j) { s.shell(b + q!, x! * f, 0.62 + 0.16 * ((b + j) % 2), c, (p) => { fx.burst(p, diamond, 15, 100, star(c, C.gold, { drag: 3.4, life: 2, trail: 0.3, hold: 0.7 })); fx.burst(p, diamond, 8, 50, star(C.gold, C.white, { drag: 3.4, life: 2, trail: 0.2, hold: 0.7 }), Math.PI / 4); }, { size: 0.65, smoke: 0.25 }); continue; }
    s.bloom(b + q!, x! * f, 0.62 + 0.16 * ((b + j) % 2), [{ r: 14, n: 90, a: c, b: C.gold }, { r: 6, n: 26, a: C.white, look: 'dot' }], { size: 0.65, smoke: 0.25 });
  } });
  s.glow(4, { a: C.gold, b: C.blue, neon: 0.85, speed: 2 });
  for (const b of [5, 6]) s.at(b + 0.625, () => { for (const x of [-0.6, 0.6]) confetti(s, v3(s.x(x), 1), 62, 46, (i) => hue(i * 0.137)); });

  // Lights down: here she comes.
  s.glow(7.2, { a: C.violet, b: C.rose, neon: 0.22, windows: 0.25, speed: 0.6 });
  s.cam(7.2, { y: 8, z: 66, ly: 25 }, 1.6);
  const R = Math.min(31 * k, s.W * 0.86); const qy = (): number => s.y(0.35);
  const secs = 3.1;
  s.motion(7.75, secs, (u, t) => queen(s, v3(Math.sin(t * 3.45) * 1.1 * k, qy() + Math.abs(Math.sin(t * 3.45)) * 0.8), R, Math.min(1, 0.27 + u * 2.6), t));
  s.at(7.75, () => fx.audio.boom('chime', 0.9, 0));
  s.say(8.6, 'Uupo ka muna? Sabi ng balakang mo, hindi.');
  s.wave(9.5, 1.2, 6, 0, { n: 2, spread: 0.4, power: 17, col: C.gold, life: 1.6 });

  // Every plume flies off and flowers in its own colour.
  s.at(10.85, () => {
    const o = v3(0, qy() + 0.12 * R); fx.audio.boom('peony', 1, 0);
    for (let i = 0; i < 13; i++) {
      const m = i / 12 - 0.5; const a = Math.PI / 2 - m * 3; const c = hue((i / 13) * 0.92 + 0.02);
      const to = v3(Math.cos(a) * s.W * 0.84, Math.min(fx.topY, o.y + Math.sin(a) * R * 1.25)); const T = 0.5 + Math.abs(m) * 0.5;
      comet(s, v3(o.x + Math.cos(a) * R * 0.8, o.y + Math.sin(a) * R * 0.8), to, T, c, C.gold, { size: 0.6 });
      fx.after(T, () => { fx.burst(to, 'chrysanthemum', 10, 62, star(c, C.white, { life: 1.9, trail: 0.5 })); if (i % 4 === 0) fx.boom(to, 'peony', 0.6, c, 0.2); });
    }
  });
  s.glow(11, { a: C.green, b: C.rose, neon: 1, windows: 0.8, speed: 2.6 });
  s.cam(11, { y: 6, z: 79, ly: 24 }, 2);
  groove(11, 15, 43, 5, (i, b) => hue(i * 0.2 + b * 0.07));
  s.pulse(11, 16, 0.35, 2);
  // The rainbow runs along the beach and back, faster each time.
  for (let b = 12; b < 15; b++) s.wave(b, 0.8, 12, b % 2 ? -1 : 1, (u) => ({ n: 2, spread: 0.2, lean: b % 2 ? -0.3 : 0.3, power: 25, col: hue(u * 0.85), col2: hue(u * 0.85), glitter: 0, life: 1.2, tail: 0.5, quiet: true }));
  for (let b = 11; b < 15; b++) [[0.1875, -0.7], [0.375, 0.35], [0.625, -0.35], [0.875, 0.7]].forEach(([q, x], j) => {
    const c = hue(b * 0.21 + j * 0.23);
    if (j % 2) { s.shell(b + q!, x! * (b % 2 ? 1 : -1), 0.66 + 0.2 * ((j + b) % 2), c, (p) => { for (const [r, turn, a] of [[17, 0, c], [11, Math.PI / 2, C.gold], [6, 0, C.blue]] as const) fx.burst(p, diamond, r, 30 + r * 4, star(a, c, { drag: 3.4, life: 1.9, trail: 0.3, hold: 0.7 }), turn); }, { size: 0.7, smoke: 0.2 }); return; }
    s.bloom(b + q!, x! * (b % 2 ? 1 : -1), 0.66 + 0.2 * ((j + b) % 2), [{ r: 15, n: 84, a: c, b: hue(b * 0.21 + j * 0.23 + 0.14) }, { r: 7, n: 24, a: C.gold, look: 'dot' }], { size: 0.7, smoke: 0.2 });
  });
  for (const b of [12, 13, 14]) s.at(b + 0.75, () => { for (const x of [-0.8, 0, 0.8]) confetti(s, v3(s.x(x), 1), 66, 34, (i) => hue(i * 0.137)); });
  // One bar of drums alone, then the sky wears the headdress.
  s.row(15, 7, { n: 3, spread: 0.5, col: C.gold, power: 24 }); s.row(15.375, 6, { n: 3, spread: 0.5, col: C.green, power: 27, reach: 0.8 }); s.row(15.625, 5, { n: 5, spread: 0.8, col: C.gold, power: 30, reach: 0.64 });
  const T = 0.8; const base = v3(0, 2);
  const tip = (m: number, r: number): Vec3 => { const a = Math.PI / 2 - m * 2.9; return v3(Math.cos(a) * s.W * 0.9 * r, 3 + Math.sin(a) * (fx.topY - 1) * r); };
  s.at(16 - T / s.bar, () => { fx.audio.launch(0, T); for (let i = 0; i < 17; i++) { const m = i / 16 - 0.5; comet(s, base, tip(m, 1), T, hue((i / 17) * 0.92), C.gold, { size: 0.7, trail: 0.8 }); } });
  s.at(16, () => {
    fx.boom(v3(0, s.y(0.6)), 'heavy', 1.6, C.gold, 0.5);
    for (let i = 0; i < 17; i++) {
      const m = i / 16 - 0.5; const c = hue((i / 17) * 0.92); const p = tip(m, 1); const a = Math.PI / 2 - m * 2.9;
      // A plume: barbs peel off both sides of the quill and curl under.
      const quill = fx.count(38);
      for (let j = 0; j < quill; j++) { const u = 0.3 + (0.7 * j) / quill; const q = tip(m, u); for (const f of [-1, 1]) { const w = 5.5 * k * Math.sin(Math.PI * u * 0.85) * 2.4; const b = a + f * 1.15; fx.host.emit(q.x, q.y, q.z, Math.cos(b) * w, Math.sin(b) * w, 0, star(c, mix(c, C.gold, 0.5), { life: 3, trail: 0.4, drag: 2.4, size: 0.36, gravity: 2.2, hold: 0.7 })); } }
      fx.burst(p, 'ring', 4.6, 22, star(C.gold, C.amber, { drag: 3.4, life: 2.6, trail: 0.2, hold: 1 }));
      fx.burst(p, 'chrysanthemum', 1.8, 9, { life: 2.6, size: 0.55, a: i % 2 ? C.blue : C.turq, drag: 3.4, gravity: 1.8, hold: 1 });
    }
  });
  s.at(16.3, () => { for (const x of [-0.75, -0.25, 0.25, 0.75]) confetti(s, v3(s.x(x), 1), 80, 90, (i) => hue(i * 0.137)); });
  s.cam(16, { y: 7, z: 82, ly: 24 }, 1);
  s.glow(17, { a: C.gold, b: C.green, neon: 0.5, speed: 0.8 });
}

/* ---------------------------------------------------------------- Seoul */

/** Five broad overlapping petals, drawn as three nested outlines. */
const petals = (n: number, notch = 0): Pattern => (i, c) => {
  const t = (i / c) * Math.PI * 2; const w = Math.abs(Math.cos((n * t) / 2)); const ring = i % 3;
  const l = (0.3 + 0.7 * w ** 0.5 - notch * w ** 14) * (1 - ring * 0.2);
  return [Math.sin(t) * l, Math.cos(t) * l, 0];
};

/** A blossom that opens, then comes down whole, turning, like something let go of. */
function blossom(s: Show, p: Vec3, r: number, col: RGB, heart: RGB, turn: number, life = 5): void {
  const fall = { drag: 3, life, gravity: 1.7, hold: 0.7, spin: turn * 0.16 };
  s.fx.burst(p, petals(5, 0.1), r, 130, star(col, mix(col, C.white, 0.25), { ...fall, trail: 0.16, size: 0.36 }), turn);
  s.fx.burst(p, petals(5), r * 0.36, 36, { ...fall, size: 0.4, a: heart, b: heart, trail: 0.1 }, turn);
  s.fx.burst(p, 'chrysanthemum', r * 0.13, 9, { ...fall, size: 0.5, a: C.gold, twinkle: 0.4 });
}

/** The herder in a long coat and wide-brimmed hat; the weaver in a short jacket and full skirt. Each holds out a sleeve. */
const BOY = {
  pts: [[-0.12, 0.27], [0.12, 0.27], [0.26, -0.46], [-0.26, -0.46], [0.44, 0.17], [0.4, 0.0], [0.15, 0.08], [-0.24, -0.02], [-0.19, 0.49], [0.19, 0.49], [-0.07, 0.61], [0.07, 0.61]],
  edges: [[0, 1], [1, 2], [2, 3], [3, 0], [1, 4], [4, 5], [5, 6], [0, 7], [8, 9], [8, 10], [10, 11], [11, 9]],
} as const;
const GIRL = {
  pts: [[-0.1, 0.27], [0.1, 0.27], [0.12, 0.09], [-0.12, 0.09], [0.36, -0.16], [0.44, -0.46], [-0.44, -0.46], [-0.36, -0.16], [-0.44, 0.21], [-0.4, 0.04], [0.24, 0.0], [0.05, -0.16], [0, 0.18]],
  edges: [[0, 1], [1, 2], [2, 3], [3, 0], [2, 4], [4, 5], [5, 6], [6, 7], [7, 3], [0, 8], [8, 9], [9, 3], [1, 10], [12, 11]],
} as const;

/** Seoul Dreamscape: two banks copy each other until, one quiet minute, the magpies build a bridge between them. */
export function seoul(s: Show): void {
  const { fx, k } = s; const A = ANCHORS.seoul;
  const pastel = [mix(C.pink, C.champagne, 0.35), mix(C.violet, C.champagne, 0.25), mix(C.turq, C.champagne, 0.35), C.champagne] as const;
  const both = (fn: (f: 1 | -1) => void): void => { fn(-1); fn(1); };
  s.glow(0, { a: C.violet, b: C.pink, neon: 0.35, windows: 0.5, speed: 0.4 });
  s.cam(0, { y: 5, z: 72, ly: 22 }, 3);
  // The bridge's nozzles: sprays that rise, lean out over the water and fall, all breathing together.
  const nozzles = Array.from({ length: 9 }, (_, i) => A[`nozzle${i + 1}`] ?? ([-44 + i * 11, 5.7] as const));
  const bridge = (bar: number, bars: number, power: number, phase: number): void => s.motion(bar, bars, (u, t) => nozzles.forEach((a, i) => {
    const o = s.spot(a); if (Math.abs(o.x) > s.W) return; const m = i / 8 - 0.5;
    const swell = Math.sin(Math.PI * u) ** 0.4 * (0.62 + 0.38 * Math.sin(t * (Math.PI * 2) / s.bar - Math.abs(m) * phase));
    const c = mix(pastel[Math.min(3, Math.floor(Math.abs(m) * 7.9))]!, C.white, 0.08);
    for (let j = 0; j < 2; j++) fx.host.emit(o.x, o.y, o.z + 1, fx.r(-1.2, 1.2) + m * 10, power * k * swell * fx.r(0.85, 1.05), 6, { life: 1.5, lifeVar: 0.15, size: 0.24, a: c, b: scale(c, 0.6), trail: 0.4, drag: 0.35, gravity: 15, twinkle: 0.35 });
  }));
  // One bank asks, the other answers with the same words.
  [[0.6, -0.55, 0.5, 0], [1.2, 0.55, 0.5, 0], [1.75, -0.3, 0.76, 1], [2.2, 0.3, 0.76, 1]].forEach(([b, x, y, c]) => s.shell(b!, x!, y!, pastel[c!]!, (p) => blossom(s, p, 12, pastel[c!]!, C.rose, x! > 0 ? 0.3 : -0.3), { size: 0.6, boom: 'soft', smoke: 0.2 }));
  s.glow(2, { neon: 0.6, b: C.turq });
  bridge(2, 4, 17, 6);
  for (const [b, x, y, c] of [[3, 0.72, 0.55, 2], [3.5, 0.36, 0.72, 0], [4, 0.7, 0.86, 1], [4.5, 0.34, 0.5, 3], [5, 0.62, 0.68, 0]] as const) both((f) => {
    s.bloom(b, x * f, y, [{ r: 15, n: 100, a: pastel[c]!, b: pastel[(c + 1) % 4]! }, { r: 7.5, n: 38, a: pastel[(c + 3) % 4]!, look: 'dot' }], { size: 0.7, smoke: 0.2 });
    s.at(b - 0.25, () => s.fan(v3(s.x(f * 0.93), 0.6), { n: 4, spread: 0.55, lean: -f * 0.42, power: 38, col: pastel[c]!, col2: C.champagne, tail: 1 }));
  });
  s.shell(5.5, 0, 0.74, C.pink, (p) => blossom(s, p, 21, C.pink, C.violet, 0, 2.3), { size: 0.9 });

  // Hush. Two people made of stars, and a river between them.
  s.glow(6.1, { a: C.blue, b: C.violet, neon: 0.2, windows: 0.3, speed: 0.3 });
  s.cam(6.1, { y: 7, z: 66, ly: 25 }, 1.8);
  const h = 21; const px = Math.min(0.5, 27 * k / s.W); const y0 = 0.4;
  both((f) => {
    const who = f < 0 ? BOY : GIRL; const col = f < 0 ? C.turq : C.pink;
    s.constellation(6.35, () => s.p(px * f, y0), h, who.pts, who.edges, col, 2);
    s.at(6.5, () => { const o = s.p(px * f, y0); const r = 0.075 * h * k; const cy = o.y + 0.39 * h * k; for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; const b = ((i + 1) / 12) * 6.283; fx.line(v3(o.x + Math.cos(a) * r, cy + Math.sin(a) * r), v3(o.x + Math.cos(b) * r, cy + Math.sin(b) * r), { life: s.bar * 1.75, size: 0.2, a: col, b: scale(col, 0.6) }); } });
  });
  // Magpies fly in from both banks and hold an arch.
  s.motion(6.8, 1.6, (u, t) => {
    const o = s.p(0, y0); const span = px * s.W * 0.94 * 2 - 0.62 * h * k * 0.55;
    for (let i = 0; i < 11; i++) {
      const m = i / 10 - 0.5; const e = 1 - (1 - Math.min(1, Math.max(0, u * 4 - (0.5 - Math.abs(m)) * 0.8))) ** 3; if (e <= 0) continue;
      const f = m < 0 ? -1 : 1; const tx = m * span; const ty = o.y - 0.44 * h * k + (1 - 4 * m * m) * 5.5 * k;
      const x = f * s.W * 1.1 + (tx - f * s.W * 1.1) * e; const y = o.y + 9 + (ty - o.y - 9) * e + Math.sin(t * 2 + i) * 0.25;
      const flap = Math.sin(t * 9 + i * 1.7) * 0.9 * (1.25 - e); const w = 1.75 * k;
      for (const q of [-1, 1]) { fx.line(v3(x, y), v3(x + q * w * 0.55, y + 0.55 * k + flap), { life: LIVE, size: 0.22, a: C.silver }); fx.line(v3(x + q * w * 0.55, y + 0.55 * k + flap), v3(x + q * w, y + flap * 1.2), { life: LIVE, size: 0.18, a: C.ice }); }
    }
  });
  s.say(7.1, 'Kahit may ilog sa gitna, magkikita rin tayo.');

  // They rise together, winding around each other.
  s.glow(8.2, { a: C.pink, b: C.turq, neon: 0.7, windows: 0.7, speed: 1.2 });
  s.cam(8.3, { y: 6, z: 76, ly: 24 }, 2);
  s.motion(8.3, 1.65, (u, t) => both((f) => {
    const a = t * 3.6; const w = (px * s.W * 0.94) * Math.max(0, 1 - u * 3) ** 2 + 6.5 * k; const y = s.y(0.02 + u * 0.8);
    for (let j = 0; j < 4; j++) fx.host.emit(f * Math.cos(a) * w + fx.r(-0.4, 0.4), y + fx.r(-0.7, 0.7), -30 + Math.sin(a) * f * 5, fx.r(-0.8, 0.8), fx.r(-1.6, 0), 0, { life: 2.7, lifeVar: 0.25, size: 0.38, a: f < 0 ? C.turq : C.pink, b: scale(f < 0 ? C.turq : C.pink, 0.5), trail: 0.1, gravity: 0.6, twinkle: 0.4 });
  }));
  bridge(8.5, 3.3, 24, 9);
  for (const [b, x, y, c] of [[8.75, 0.72, 0.5, 1], [9.25, 0.5, 0.74, 0], [9.75, 0.82, 0.7, 2]] as const) both((f) => s.shell(b, x * f, y, pastel[c]!, (p) => blossom(s, p, 13, pastel[c]!, C.rose, f * 0.4), { size: 0.7 }));
  s.bloom(10, 0, 0.84, [{ r: 22, n: 200, a: C.pink, b: C.champagne }, { r: 13, n: 80, a: C.turq, b: C.white, look: 'dot' }], { size: 1.1 });
  s.pulse(9, 12, 0.35, 2);
  // Then only ribbons: a few shells that open high and let long tails down to the water, each pale, then coloured, then gold.
  for (const [b, x, y, c] of [[10.4, 0.66, 0.86, 0], [11, 0.38, 0.8, 1]] as const) both((f) => s.bloom(b, x * f, y, [{ r: 17, n: 46, a: C.champagne, look: 'weep', o: { m: pastel[c]!, life: 5.4, trail: 2.4, gravity: 3.4, twinkle: 0.45 } }], { size: 0.7, smoke: 0.2 }));
  s.wave(10.5, 1, 8, 0, { n: 3, spread: 0.4, lean: -0.3, power: 34, col: C.violet, col2: C.pink });
  // One flower as wide as the river: the left half pink, the right half lavender, the same flower.
  s.at(12 - 0.9 / s.bar, () => { fx.audio.launch(0, 0.9); both((f) => comet(s, v3(f * s.W * 0.9, 0.6), s.p(0, 0.58), 0.9, f < 0 ? C.pink : C.violet, C.champagne, { size: 0.7, trail: 1 })); });
  s.at(12, () => {
    const p = s.p(0, 0.58); const R = Math.min(32, (s.W * 0.86) / k); fx.boom(p, 'heavy', 1.6, C.pink, 0.4);
    const fall = { drag: 2.8, life: 6, gravity: 1.5, hold: 1.1, trail: 0.3, size: 0.4 };
    fx.burst(p, petals(5, 0.1), R, 520, (i, n) => { const c = i / n < 0.5 ? C.violet : C.pink; return star(c, mix(c, C.champagne, 0.6), fall); });
    fx.burst(p, petals(5), R * 0.42, 120, star(C.rose, C.pink, fall));
    // Veins, so the petals read as petals.
    fx.burst(p, (i) => { const arm = i % 15; const a = Math.PI / 2 + Math.floor(arm / 3) * 1.2566 + ((arm % 3) - 1) * 0.2; const l = 0.2 + 0.055 * Math.floor(i / 15); return [Math.cos(a) * l, Math.sin(a) * l, 0]; }, R, 90, { ...fall, a: C.rose, b: C.champagne, size: 0.28 });
    fx.burst(p, 'chrysanthemum', R * 0.12, 40, { ...fall, a: C.gold, size: 0.5, twinkle: 0.5 });
  });
  both((f) => s.bloom(12.12, f * 0.84, 0.72, [{ r: 20, n: 110, a: C.champagne, look: 'weep' }], { size: 0.8 }));
  bridge(12, 1.6, 27, 0);
  s.cam(12, { y: 6, z: 82, ly: 24 }, 1.2);
  s.glow(13, { neon: 0.4, speed: 0.4 });
}

/* ------------------------------------------------------------- Montreal */

type P2 = readonly [number, number];
/** One brushstroke along a cubic curve: a bright tip and five bristles whose paint stays wet for a while. */
function stroke(s: Show, bar: number, bars: number, c: readonly [P2, P2, P2, P2], a: RGB, b: RGB, width = 1.6, life = 2.3): void {
  const at = (u: number): Vec3 => { const v = 1 - u; const w = [v * v * v, 3 * v * v * u, 3 * v * u * u, u * u * u]; let x = 0; let y = 0; for (let i = 0; i < 4; i++) { x += w[i]! * c[i]![0]; y += w[i]! * c[i]![1]; } return s.p(x, y); };
  s.motion(bar, bars, (u) => {
    // Quick in the middle, careful at both ends, like a wrist.
    const e = u * u * (3 - 2 * u); const u2 = Math.min(1, u + 1 / (60 * bars * s.bar)); const e2 = u2 * u2 * (3 - 2 * u2); const p = at(e); const q = at(e2);
    const l = Math.hypot(q.x - p.x, q.y - p.y) || 1; const nx = -(q.y - p.y) / l; const ny = (q.x - p.x) / l; const w = width * s.k * Math.sin(Math.PI * Math.min(0.96, 0.08 + e)) ** 0.7; const col = mix(a, b, e);
    s.fx.host.emit(q.x, q.y, q.z, 0, 0, 0, { life: 0.09, size: 0.95, a: C.white, b: col, drag: 1 });
    for (let j = 0; j < 5; j++) { const o = (j / 2 - 1) * w; const f = s.rng(); s.fx.host.emit(p.x + (q.x - p.x) * f + nx * o, p.y + (q.y - p.y) * f + ny * o, p.z, nx * o * 0.25, ny * o * 0.25, 0, { life: life * (1 - Math.abs(o) * 0.08), lifeVar: 0.2, size: j === 2 ? 0.42 : 0.26, a: col, b: scale(col, 0.35), gravity: 0.7, hold: 1, drag: 1.5, twinkle: 0.25 }); }
  }, 60);
}

/** Aurora Symphony: the northern lights hold the tune and the fireworks only paint what they hear. */
export function montreal(s: Show): void {
  const { fx, k } = s; const A = ANCHORS.montreal;
  s.glow(0, { a: C.green, b: C.turq, neon: 0.12, windows: 0.35, speed: 0.3, aurora: 0.3 });
  s.cam(0, { y: 5, z: 76, ly: 26 }, 4);
  stroke(s, 0.5, 0.75, [[-0.95, 0.1], [-0.5, 0.95], [0.1, 0.85], [0.35, 0.45]], C.green, C.turq);
  stroke(s, 1.5, 0.75, [[0.95, 0.15], [0.7, 1], [-0.1, 1], [-0.5, 0.55]], C.turq, C.blue);
  s.glow(2, { neon: 0.35, aurora: 0.45, b: C.blue });
  stroke(s, 2.25, 0.5, [[-0.8, 0.3], [-0.3, 0.1], [0.2, 0.35], [0.75, 0.9]], C.blue, C.violet);
  stroke(s, 2.75, 0.5, [[0.8, 0.3], [0.3, 0.1], [-0.2, 0.35], [-0.75, 0.9]], C.violet, C.green);
  s.at(3.25, () => s.fan(s.spot(A.dome!), { n: 7, spread: 2.4, power: 19, col: C.green, col2: C.turq, tail: 0.9 }));
  s.at(3.5, () => { for (const a of [A.towerL!, A.towerR!]) s.fan(s.spot(a), { n: 3, spread: 0.5, power: 25, col: C.gold, tail: 1 }); });

  // The brush is dropped, the bucket is thrown.
  s.glow(3.9, { a: C.blue, b: C.violet, neon: 0.95, windows: 0.6, speed: 2.2, aurora: 0.7 });
  const splash = (bar: number, x: number, y: number, r: number, a: RGB, b: RGB): void => s.shell(bar, x, y, a, (p) => {
    // Paint thrown at a wall: uneven arms, each ending in drops.
    const arms = Array.from({ length: 17 }, () => [s.rng() * 0.3, 0.5 + s.rng() * 0.6] as const);
    fx.burst(p, (i) => { const j = i % 17; const [o, l] = arms[j]!; const q = Math.floor(i / 17) / 9; const an = (j / 17) * 6.283 + o; return [Math.cos(an) * l * (0.25 + q * 0.75), Math.sin(an) * l * (0.25 + q * 0.75), 0]; }, r, 100, star(C.white, b, { m: a, drag: 3.6, life: 2.4, trail: 0.9, size: 0.46 }));
    arms.forEach(([o, l], j) => { const an = (j / 17) * 6.283 + o; const v = r * k * l * 3.6 * 1.08; fx.host.emit(p.x, p.y, p.z, Math.cos(an) * v, Math.sin(an) * v, 0, { life: 2.4, size: 0.6, a: b, trail: 0.2, drag: 3.6, gravity: 2.4, hold: 0.4 }); });
  }, { size: r / 20 });
  splash(4, -0.35, 0.7, 23, C.green, C.gold); splash(4.5, 0.45, 0.62, 21, C.violet, C.turq); splash(5, 0, 0.82, 25, C.blue, C.violet); splash(5.375, -0.7, 0.55, 17, C.gold, C.green); splash(5.625, 0.72, 0.8, 17, C.turq, C.blue);
  for (const b of [4, 5]) s.run(b, 0.5, 7, (_, i) => { const p = s.spot(A[`truss${b === 4 ? i + 1 : 7 - i}`]!); if (Math.abs(p.x) < s.W) s.fan(p, { n: 2, spread: 0.36, power: 28, col: i % 2 ? C.violet : C.gold, tail: 0.8, glitter: 0.1, quiet: i % 2 === 0 }); });
  stroke(s, 4.6, 0.35, [[-1, 0.9], [-0.5, 0.1], [0.4, 0.05], [1, 0.75]], C.gold, C.green, 2.2, 1.6);

  // Almost nothing. The lights breathe; one gold line signs its name.
  s.glow(5.9, { a: C.green, b: C.violet, neon: 0.06, windows: 0.2, speed: 0.2, aurora: 0.22 });
  s.cam(6, { y: 6, z: 70, ly: 27 }, 1.8);
  stroke(s, 6.6, 0.95, [[-0.45, 0.35], [0.75, 0.2], [-0.75, 0.95], [0.5, 0.8]], C.gold, C.champagne, 0.7, 2);
  s.say(7.1, 'Shhh. Nagsasalita ang langit.');

  s.glow(7.9, { a: C.green, b: C.blue, neon: 0.8, windows: 0.6, speed: 1.6, aurora: 0.7 });
  s.cam(8, { y: 6, z: 79, ly: 25 }, 1.4);
  stroke(s, 8, 0.4, [[-1, 0.05], [-0.8, 0.7], [-0.5, 1], [-0.1, 0.9]], C.green, C.gold, 2.2); stroke(s, 8, 0.4, [[1, 0.05], [0.8, 0.7], [0.5, 1], [0.1, 0.9]], C.violet, C.gold, 2.2);
  splash(8.4, 0, 0.86, 22, C.gold, C.green);
  for (const [b, x, y, a, c] of [[8.75, -0.6, 0.6, C.violet, C.gold], [9, 0.6, 0.62, C.green, C.gold], [9.25, -0.25, 0.78, C.blue, C.turq], [9.5, 0.3, 0.84, C.gold, C.violet]] as const) splash(b, x, y, 19, a, c);
  s.run(8.5, 1.2, 14, (_, i) => { const p = s.spot(A[`truss${(i % 7) + 1}`]!); if (Math.abs(p.x) < s.W) s.fan(p, { n: 3, spread: 0.5, power: 30, col: i % 2 ? C.gold : C.turq, tail: 0.7, glitter: 0.1, quiet: i % 2 === 0 }); });
  s.wave(9, 0.8, 8, 0, { n: 2, spread: 0.24, power: 38, col: C.green, col2: C.violet, glitter: 0 });

  // A second aurora, made of sparks: rays standing on a rippling hem from edge to edge.
  s.glow(9.75, { a: C.green, b: C.violet, neon: 1, aurora: 1, speed: 1 });
  s.at(10, () => {
    fx.boom(s.p(0, 0.5), 'heavy', 1.6, C.green, 0.3);
    const rays = fx.count(92);
    for (const layer of [0, 1]) for (let i = 0; i < rays; i++) {
      const u = i / (rays - 1); const x = s.x((u * 2 - 1) * 1.03) + fx.r(-0.9, 0.9) * k; const hem = s.y(layer ? 0.36 : 0.08) + (4.2 * Math.sin(u * 8.5 + layer * 2.2) + 1.5 * Math.sin(u * 21)) * k;
      // Folds: rays bunch into bright pleats with dim gaps between them, and no two reach the same height.
      const fold = Math.max(0, Math.sin(u * 19 + layer * 1.7 + Math.sin(u * 7) * 1.5)) ** 0.7; const glow = 0.3 + 0.85 * fold;
      const tall = (7 + 17 * fold + fx.r(-2, 7)) * k; const wait = Math.abs(u - 0.5) * 0.5 + layer * 0.35;
      const top = layer ? C.violet : C.blue; const low = layer ? C.turq : C.green;
      // Each ray is three lengths of light, thinner and bluer as it climbs, with a few sparks loose inside it.
      for (let j = 0; j < 3; j++) { const c = scale(mix(low, top, j / 2), (0.72 - j * 0.24) * glow); fx.host.emit(x, hem + (tall * j) / 3, -30 - layer * 4, 0, tall / 3, 0, { life: 4.2 - j * 0.7, lifeVar: 0.15, size: 0.42 - j * 0.1, a: c, b: scale(c, 0.3), drag: -1, trail: 1, twinkle: 0.2 }, wait + j * 0.07); }
      fx.host.emit(x, hem, -30 - layer * 4, 0, 0, 0, { life: 3.8, lifeVar: 0.2, size: 0.7, a: scale(low, glow * 0.8), b: scale(low, 0.2), drag: 1, twinkle: 0.3 }, wait);
      if (fold > 0.4) for (let j = 0; j < 3; j++) fx.host.emit(x, hem, -30 - layer * 4, 0, fx.r(0.3, 1.1) * tall * 2.2, 0, { life: 3, lifeVar: 0.3, size: 0.36, a: low, b: top, trail: 0.3, drag: 2.2, gravity: 0.5, hold: 1.5, twinkle: 0.5 }, wait);
      // Gold drips from the hem.
      if (i % 2 === layer) fx.host.emit(x, hem, -29, 0, -1, 0, { life: 3.6, lifeVar: 0.2, size: 0.32, a: C.gold, b: C.ember, trail: 1.1, drag: 0.8, gravity: 4, twinkle: 0.7 }, wait + 0.2);
    }
  });
  s.shell(10.3, 0, 0.76, C.gold, (p) => fx.burst(p, 'chrysanthemum', 28, 210, weep(C.gold, { life: 6, trail: 2, gravity: 3.6 })), { size: 1.2, boom: 'willow', smoke: 0.2 });
  s.glow(11, { neon: 0.3, speed: 0.3, aurora: 0.6 });
}

/* -------------------------------------------------------------- Liuyang */

/** Scalloped rings inside each other: the full, crowded heart of a peony. */
const frill = (n: number, turn: number): Pattern => (i, c) => { const t = (i / c) * Math.PI * 2; const l = 0.74 + 0.26 * Math.abs(Math.cos((n * t) / 2)) ** 0.7; return [Math.sin(t + turn) * l, Math.cos(t + turn) * l, 0]; };
function peony(s: Show, p: Vec3, r: number, out: RGB, mid: RGB, heart: RGB, life = 3): void {
  const o = { drag: 3.3, life, trail: 0.24, gravity: 1.3, hold: 1.1, size: 0.38 };
  s.fx.burst(p, frill(7, 0), r, 120, star(out, mid, o)); s.fx.burst(p, frill(7, 0.45), r * 0.77, 96, star(out, mid, o));
  s.fx.burst(p, frill(6, 0), r * 0.55, 66, star(mid, heart, o)); s.fx.burst(p, frill(5, 0.6), r * 0.35, 40, star(heart, out, o));
  s.fx.burst(p, 'chrysanthemum', r * 0.14, 12, { ...o, size: 0.5, a: C.gold, twinkle: 0.5 });
}

/** Celestial Dragon Dynasty: the workshop town wakes its dragon, the dragon wants the pearl, and heaven opens floor by floor. */
export function liuyang(s: Show): void {
  const { fx, k } = s; const A = ANCHORS.liuyang; const imperial: RGB = [1.6, 0.66, 0.05];
  s.glow(0, { a: C.red, b: C.gold, neon: 0.4, windows: 0.6, speed: 0.4 });
  s.cam(0, { y: 5, z: 74, ly: 22 }, 3);
  s.lanterns(0, 5.5, Math.round(fx.count(46)), C.amber);
  // Bamboo crackers run along the lantern strings.
  const strings = [[-60, 6.6, -32.5, 8.4, 1.6], [-32.5, 8.4, -12.4, 8.4, 2], [-12.4, 3.6, 20.4, 3.6, 1], [20.4, 8.4, 48, 8.4, -0.9]] as const;
  const crackers = (bar: number, bars: number): void => s.motion(bar, bars, (u, t) => {
    const q = Math.min(3.999, u * 4); const [x0, y0, x1, y1, sag] = strings[Math.floor(q)]!; const f = q % 1; const p = s.spot([x0 + (x1 - x0) * f, y0 + (y1 - y0) * f - sag * 4 * f * (1 - f)]);
    if (Math.abs(p.x) > s.W) return;
    for (let i = 0; i < 5; i++) fx.host.emit(p.x + fx.r(-1, 1), p.y, p.z + 1, fx.r(-9, 9), fx.r(-5, 9), 0, { life: 0.5, lifeVar: 0.6, size: 0.55, a: i % 2 ? C.gold : C.white, b: C.red, kind: KIND.spark, gravity: 9, drag: 1.5 });
    if (Math.round(t * 30) % 12 === 0) fx.audio.boom('crackle', 0.4, fx.pan(p));
  });
  crackers(0.6, 1.3); crackers(4.6, 1);
  s.at(1.9, () => s.fan(s.spot(A.pagoda!), { n: 7, spread: 1.7, power: 22, col: C.gold }));
  for (const [b, x, y, r] of [[2, -0.5, 0.6, 16], [2.5, 0.5, 0.6, 16], [3, 0, 0.78, 21]] as const) s.shell(b, x, y, imperial, (p) => peony(s, p, r, imperial, b === 3 ? C.red : C.amber, C.red), { size: r / 20 });
  s.row(3.5, 7, { n: 3, spread: 0.36, col: C.red, power: 30, leanOut: 0.1 });
  s.glow(4, { neon: 0.8, speed: 1.4 });
  // Drill squad: seven columns, four floors, every flower on its mark.
  const cols = s.W > 45 ? 9 : 5;
  const matrix = (bar: number, order: (c: number, r: number) => number, col: (c: number, r: number) => RGB): void => {
    for (let c = 0; c < cols; c++) {
      const nx = (c / (cols - 1)) * 1.7 - 0.85; const T = 0.8;
      s.at(bar - T / s.bar, () => comet(s, v3(s.x(nx), 0.5), s.p(nx, 0.92), T, C.gold, C.ember, { trail: 0.35, size: 0.4 }));
      for (let r = 0; r < 4; r++) s.at(bar + order(c, r), () => { const p = s.p(nx, 0.26 + r * 0.22); const R = Math.min(4.9, (s.W * 0.8) / ((cols - 1) * k), ((s.y(0.22) - s.y(0)) * 0.47) / k); fx.burst(p, 'ring', R, 30, star(C.champagne, C.gold, { m: col(c, r), drag: 4, life: 1.8, size: 0.52, trail: 0.4, gravity: 0.8, hold: 0.8 })); fx.burst(p, 'ring', R * 0.4, 9, { life: 1.6, size: 0.65, a: C.gold, b: col(c, r), drag: 4 }); });
    }
    s.at(bar, () => fx.audio.boom('crackle', 0.8, 0));
  };
  matrix(4.1, (_, r) => (3 - r) * 0.125, () => C.red);
  matrix(4.95, (c) => (c / (cols - 1)) * 0.45, (c, r) => ((c + r) % 2 ? C.turq : C.rose));
  s.shell(5.75, 0, 0.62, imperial, (p) => peony(s, p, 26, imperial, C.red, C.rose, 3.2), { size: 1.2 });

  // The dragon and the pearl, in a figure of eight.
  s.glow(6.3, { a: C.amber, b: C.red, neon: 0.22, windows: 0.3, speed: 0.4 });
  s.cam(6.4, { y: 7, z: 72, ly: 25 }, 1.6);
  const secs = 3.4 * s.bar; const size = 20 * k; const X = Math.min(s.W * 0.66, 56);
  const path = (t: number): Vec3 => { const w = (Math.PI * 2 * 1.5) / secs; const a = w * t - Math.PI * 0.62; return v3(Math.sin(a) * X, s.y(0.44) + Math.sin(a * 2) * Math.min(14 * k, fx.topY * 0.23), -30 + Math.cos(a) * 5); };
  const ahead = 0.62;
  s.at(6.5, () => {
    fx.audio.boom('chime', 1, 0);
    flyDragon(fx, secs, path, { size, length: 2.1, scales: [C.red, imperial], spine: C.gold, belly: C.amber, fireFrom: secs - 0.5 });
    fx.animate(secs, 30, (t) => {
      const p = path(t + ahead); const r = (1.5 + 0.2 * Math.sin(t * 8)) * k;
      fx.host.emit(p.x, p.y, p.z, 0, 0, 0, { life: LIVE, size: 2.1, a: scale(C.ice, 0.75), drag: 1 });
      for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283 + t * 3; fx.host.emit(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, p.z, 0, 0, 0, { life: LIVE, size: 0.42, a: C.white, drag: 1 }); }
      fx.host.emit(p.x, p.y, p.z, fx.r(-2, 2), fx.r(-2, 2), 0, { life: 0.9, size: 0.34, a: C.ice, b: C.violet, twinkle: 0.7, gravity: 1 });
      if (Math.round(t * 30) % 14 === 0) fx.host.flash(p, C.ice, 0.4, 2);
    });
  });
  s.say(7.3, 'Habol lang, idol. Malapit na.');
  s.at(9.9, () => { const p = path(secs + ahead); fx.boom(p, 'peony', 1.2, C.ice, 0.3); peony(s, p, 17, C.ice, C.violet, C.gold); });

  // Floor by floor: river, roofs, sky.
  s.glow(9.9, { a: C.gold, b: C.red, neon: 1, windows: 0.8, speed: 2 });
  s.cam(9.9, { y: 6, z: 80, ly: 24 }, 1.6);
  s.pulse(10, 12, 0.35, 2);
  for (const b of [10, 10.5, 11]) s.row(b, 9, { n: 3, spread: 0.6, col: b === 10.5 ? C.red : C.gold, power: 24, leanOut: b === 10.5 ? -0.2 : 0.2 });
  for (const [b, a] of [[10.25, A.pagoda!], [10.25, A.pavilion!], [10.75, A.wingL!], [10.75, A.wingR!], [11, A.pagoda!], [11, A.bridge!]] as const) s.at(b, () => { const p = s.spot(a); if (Math.abs(p.x) < s.W) s.fan(p, { n: 5, spread: 1.3, power: 22, col: C.amber }); });
  for (const [b, x, y, c] of [[10.2, -0.6, 0.62, 0], [10.45, 0.5, 0.9, 1], [10.65, -0.25, 0.84, 1], [10.7, 0.8, 0.6, 0]] as const) s.shell(b, x, y, imperial, (p) => peony(s, p, 16, c ? C.red : imperial, c ? imperial : C.rose, c ? C.rose : C.red, 2.2), { size: 0.85 });
  // The palace in the air: four sweeping roofs on lit columns, raised from the river up.
  const floors = 4; const rise = 0.205;
  for (let i = 0; i < floors; i++) s.at(11.35 + i * 0.15, () => {
    const w = 0.86 - i * 0.17; const y = 0.1 + i * rise; const last = 4.8 - i * 0.3; fx.audio.boom('pop', 0.6, 0);
    const lamp = (nx: number, ny: number, c: RGB, size: number, wait = 0): void => { const p = s.p(nx, ny); fx.host.emit(p.x, p.y, p.z, 0, 0, 0, { life: last, lifeVar: 0.1, size, a: c, b: scale(c, 0.6), gravity: 1.2, hold: 2.6, drag: 1, twinkle: 0.25 }, wait); };
    // Eaves turn up at the corners; the slope above them is hollow, never straight.
    const tipLift = (m: number): number => 0.075 * m ** 5; const slope = (m: number): number => (m < 0.5 ? 0.1 : 0.1 * ((1 - m) / 0.5) ** 1.7);
    const n = Math.max(24, fx.count(104 - i * 16));
    for (let j = 0; j < n; j++) {
      const q = (j / (n - 1)) * 2 - 1; const m = Math.abs(q); const wait = m * 0.2;
      lamp(q * w, y + tipLift(m), C.gold, 0.46, wait); lamp(q * w, y + slope(m) + tipLift(m), i % 2 ? imperial : C.red, 0.42, wait + 0.08);
      if (j % 3 === 0) { const p = s.p(q * w, y); fx.host.emit(p.x, p.y, p.z, 0, -2, 0, { life: 1.3, lifeVar: 0.3, size: 0.22, a: imperial, b: C.ember, trail: 0.5, gravity: 6, twinkle: 0.7 }, wait + 0.5 + fx.r(0, 1.6)); }
    }
    for (let c = 0; c < 6; c++) for (let j = 1; j < 5; j++) lamp((c / 2.5 - 1) * w * 0.52, y - (rise - 0.1) * (j / 5), C.red, 0.4, 0.1);
  });
  s.at(12, () => {
    const p = s.p(0, 1); fx.boom(p, 'heavy', 1.6, C.gold, 0.4);
    peony(s, p, 14, imperial, C.red, C.rose, 4);
    for (const f of [-1, 1]) for (const [x, y, r] of [[0.56, 0.95, 15], [0.86, 0.66, 15]] as const) { const q = s.p(f * x, y); fx.after(x * 0.3, () => { fx.burst(q, 'chrysanthemum', r, 90, weep(C.gold, { life: 5, trail: 1.4 })); fx.burst(q, 'chrysanthemum', r * 0.4, 24, { life: 2.4, size: 0.6, a: C.red, drag: 2.4, gravity: 1.6 }); }); }
  });
  s.row(12, 9, { n: 5, spread: 1, col: C.gold, power: 22, life: 2.2 });
  s.lanterns(12.2, 1.2, Math.round(fx.count(16)), C.amber);
  s.glow(13, { neon: 0.5, speed: 0.5 });
}

/* ---------------------------------------------------------------- Rhine */

/** Rhine of Stars: two castles exchange letters by fire while the boats pretend not to look. */
export function rhine(s: Show): void {
  const { fx, k } = s; const A = ANCHORS.rhine;
  // On a phone the outer walls are off the edge, so everything uses the visible part.
  const L = s.spot(A.castleL!); const R = s.spot(A.castleR!); const Lw = Math.max(-42 * k, -s.W * 0.98); const Rw = Math.min(42 * k, s.W * 0.98);
  s.glow(0, { a: C.red, b: C.amber, neon: 0.3, windows: 0.55, speed: 0.25 });
  s.cam(0, { y: 5, z: 72, ly: 20 }, 3);
  // Red Bengal light smouldering behind the walls.
  const bengal = (bar: number, bars: number, left: boolean, col: RGB): void => s.motion(bar, bars, (u) => {
    const e = Math.sin(Math.PI * Math.min(1, u * 1.02)) ** 0.5; const x = left ? fx.r(Lw, -22 * k) : fx.r(Math.min(28 * k, s.W * 0.7), Rw); const y = (left ? 11.5 : 8) * k;
    fx.host.emit(x, y, -36, fx.r(-0.6, 0.6), fx.r(1.5, 4), 0, { life: 2.8, lifeVar: 0.3, size: fx.r(3.5, 7) * k ** 1.6 * 0.85, a: scale(col, 0.022 * e), b: scale(col, 0.004), kind: KIND.soft, drag: 0.5, turb: 1 });
    fx.host.emit(x, y, -31, fx.r(-1, 1), fx.r(3, 8), 0, { life: 1, lifeVar: 0.4, size: 0.24, a: C.amber, b: C.red, gravity: 5, twinkle: 0.8, trail: 0.12 });
    if (s.rng() < 0.05) fx.host.flash(v3(x, y + 3), col, 0.5, 1.2);
  });
  bengal(0.2, 4.4, true, C.red); bengal(0.9, 3.7, false, C.red); bengal(5, 4, true, C.red); bengal(5.2, 3.8, false, C.amber);
  // Three lantern boats drift downstream, each with a small fountain at the bow.
  s.motion(0.4, 9, (u, t) => {
    for (let i = 0; i < 3; i++) {
      const x = s.W * (-1.15 - i * 0.42 + u * 2.6); if (Math.abs(x) > s.W * 1.15) continue;
      const y = 1.3 + Math.sin(t * 1.1 + i * 2) * 0.16; const w = 5.4 * k; const c = [C.gold, C.red, C.amber][i]!; const z = -24;
      const seg = (a: P2, b: P2, col: RGB, size: number): void => fx.line(v3(x + a[0] * w, y + a[1] * w, z), v3(x + b[0] * w, y + b[1] * w, z), { life: LIVE, size, a: col });
      seg([-0.95, 0.08], [-0.75, -0.12], c, 0.2); seg([-0.75, -0.12], [0.75, -0.12], c, 0.2); seg([0.75, -0.12], [1.05, 0.12], c, 0.2); seg([-0.95, 0.08], [1.05, 0.12], c, 0.2);
      seg([-0.5, 0.1], [-0.5, 0.36], C.champagne, 0.14); seg([-0.5, 0.36], [0.4, 0.36], C.champagne, 0.14); seg([0.4, 0.36], [0.4, 0.1], C.champagne, 0.14);
      for (let j = 0; j < 9; j++) { const f = j / 8; const m = Math.abs(f * 2 - 1); fx.host.emit(x + (f * 2 - 1) * 0.95 * w, y + (0.12 + 0.68 * (1 - m) ** 1.25) * w, z, 0, 0, 0, { life: LIVE, size: 0.42, a: j % 2 ? C.gold : c, drag: 1 }); }
      if (s.rng() < 0.9) fx.host.emit(x + 1.05 * w, y + 0.14 * w, z, fx.r(1, 5), fx.r(8, 13) * k, 0, { life: 1.25, lifeVar: 0.3, size: 0.26, a: C.gold, b: C.ember, gravity: 14, trail: 0.16, twinkle: 0.6, drag: 0.5 });
    }
  });
  // Question, answer.
  const letter = (bar: number, left: boolean, n: number, col: RGB, power: number): void => s.at(bar, () => s.fan(left ? L : R, { n, spread: 0.2 + n * 0.11, lean: left ? 0.34 : -0.34, power: power * (left ? 0.85 : 1), col, tail: 1.3, life: 2.5 }));
  letter(0.25, false, 1, C.amber, 28);
  letter(0.6, true, 1, C.gold, 34); letter(1.2, false, 1, C.gold, 36); letter(1.8, true, 3, C.amber, 34); letter(2.3, false, 3, C.amber, 37);
  // The boats answer each letter with a small one of their own.
  for (const [b, x] of [[0.9, -0.3], [1.5, 0.42], [2.05, -0.62], [2.55, 0.15]] as const) s.at(b, () => s.fan(v3(s.x(x), 0.6), { n: 5, spread: 1.3, power: 15, col: C.champagne, col2: C.amber, life: 1.6, tail: 0.7 }));
  // Few, high, and never in a hurry.
  const cascade = (bar: number, x: number, y: number, r: number, heart?: RGB): void => s.bloom(bar, x, y, [{ r, n: 120, a: C.kin, look: 'weep', o: { life: 6, trail: 2, gravity: 3.8 } }, ...(heart ? [{ r: r * 0.34, n: 30, a: heart, look: 'dot' as const }] : [])], { size: r / 24, smoke: 0.3, rise: 1.25 });
  cascade(2.75, -0.42, 0.66, 21, C.red); cascade(3.35, 0.42, 0.72, 21, C.red);
  s.glow(3, { neon: 0.6, speed: 0.6 });
  letter(3.75, true, 5, C.red, 34); letter(4, false, 5, C.red, 36);
  cascade(4.3, 0, 0.7, 27, C.rose);
  // The church counts to three; the river listens.
  s.glow(4.9, { neon: 0.2, windows: 0.35, speed: 0.2 });
  s.cam(5, { y: 6, z: 67, ly: 21 }, 1.4);
  [5, 5.3, 5.6].forEach((b, i) => s.at(b, () => { const p = s.spot(A.church!); fx.audio.boom('chime', 0.8, 0); fx.burst(p, 'ring', 12 + i * 5, 64 + i * 26, star(C.champagne, C.amber, { drag: 2.2, life: 2, trail: 0.2, gravity: 0, size: 0.26 })); }));
  s.say(5.2, 'Tatlong kampana. Isa para sa iyo.');
  // Courage on both sides: letters cross in the middle and both walls overflow.
  s.glow(6, { neon: 0.8, windows: 0.6, speed: 0.8 });
  s.cam(6, { y: 5, z: 77, ly: 22 }, 1.6);
  s.curtain(6, 1.9, Lw, -22 * k, () => 11.5 * k, C.gold, 4); s.curtain(6.2, 1.7, Math.min(30 * k, s.W * 0.7), Rw, () => 8.5 * k, C.gold, 3);
  s.run(6.1, 1.3, 5, (u, i) => {
    for (const left of [true, false]) { const a = left ? L : R; const to = v3((left ? 1 : -1) * s.W * (0.15 + u * 0.6), s.y(0.6 + 0.34 * u)); const T = 1.15; comet(s, a, to, T, left ? C.red : C.gold, C.amber, { trail: 1.1, size: 0.55 }); fx.after(T, () => { fx.burst(to, 'chrysanthemum', 17, 104, star(left ? C.red : C.gold, left ? C.gold : C.rose, { life: 2.6, trail: 0.7 })); if (left) fx.boom(to, 'peony', 0.6, C.amber, 0.2); }); }
    if (i % 2 === 0) fx.audio.launch(0, 0.9);
  });
  s.wave(7, 0.7, 6, 0, { n: 3, spread: 0.5, power: 30, col: C.kin, tail: 1.2, life: 2.2 });
  // A garland is strung from castle to castle, meets in the middle, and catches fire.
  const edge = (x: number): number => {
    const top = R.y + 4 * k; if (x < L.x) return L.y - (L.x - x) * 0.22; if (x > R.x) return top - (x - R.x) * 0.12;
    const m = (x - L.x) / (R.x - L.x); return L.y + (top - L.y) * m - 18 * k * m * (1 - m);
  };
  s.motion(7.45, 0.55, (u) => { for (const f of [-1, 1]) for (let j = 0; j < 3; j++) { const x = f * s.W * 1.02 * (1 - u) + fx.r(-1, 1); fx.host.emit(x, edge(x), -30, 0, 0, 0, { life: 5.5, lifeVar: 0.1, size: 0.42, a: C.gold, b: C.amber, twinkle: 0.4, drag: 1 }); } }, 40);
  s.at(8, () => fx.boom(v3(0, edge(0)), 'heavy', 1.6, C.gold, 0.4));
  s.motion(8, 1.05, (u) => {
    const n = Math.round(17 * (1 - Math.max(0, u - 0.6) * 2) * Math.max(0.6, fx.host.density) * Math.min(1, s.W / 60));
    for (let i = 0; i < n; i++) { const x = s.W * 1.03 * (s.rng() * 2 - 1); const y = edge(x); fx.host.emit(x, y, -29.5, fx.r(-0.6, 0.6), fx.r(-3, 1), 0, { life: 0.5 + Math.sqrt(y / 6), lifeVar: 0.35, size: 0.24, a: i % 7 ? C.gold : C.champagne, m: C.kin, b: scale(C.red, 0.5), trail: 0.85, drag: 0.55, gravity: 13, twinkle: 0.5 }); }
  }, 40);
  s.at(8.05, () => { s.fan(L, { n: 7, spread: 1.6, power: 27, col: C.red, col2: C.gold, tail: 1.2, life: 2.6 }); s.fan(R, { n: 7, spread: 1.6, power: 30, col: C.red, col2: C.gold, tail: 1.2, life: 2.6 }); });
  cascade(8.02, 0, 0.84, 26, C.red);
  s.glow(8, { a: C.gold, b: C.amber, neon: 1 });
  s.cam(8, { y: 6, z: 82, ly: 22 }, 0.9);
  s.glow(9, { a: C.red, neon: 0.4, speed: 0.3 });
}
