import { flyDragon } from '../../fireworks/creatures';
import { v3 } from '../../fireworks/fx';
import { C, mix, scale } from '../../fireworks/palette';
import type { RGB, Style, Vec3 } from '../../engine/particle';
import { ANCHORS } from '../skylines';
import { star, weep, type FanOpts, type Show } from '../show';

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
/** Named launch points prefix1..prefixN, left to right. */
const line = (s: Show, place: keyof typeof ANCHORS, prefix: string, n: number): Vec3[] => Array.from({ length: n }, (_, i) => s.spot(ANCHORS[place][`${prefix}${i + 1}`]!));

type Stroke = readonly (readonly [number, number])[];
/**
 * A drawing made of polylines (units of `h`, centred on p). Sparks sit at even distances, so outlines
 * stay crisp on a phone too. They fly out of the middle and lock, or appear in place when `still`.
 */
function sketch(s: Show, p: Vec3, h: number, strokes: readonly Stroke[], gap: number, st: Style, still = false): void {
  const d = st.drag ?? 6; const step = gap / Math.max(0.6, s.fx.host.density);
  for (const line of strokes) for (let i = 1; i < line.length; i++) {
    const [x0, y0] = line[i - 1]!; const [x1, y1] = line[i]!;
    const n = Math.max(1, Math.round((Math.hypot(x1 - x0, y1 - y0) * h) / step));
    for (let j = 0; j < n; j++) {
      const x = lerp(x0, x1, j / n) * h; const y = lerp(y0, y1, j / n) * h;
      if (still) s.fx.host.emit(p.x + x, p.y + y, p.z, 0, 0, 0, st); else s.fx.host.emit(p.x, p.y, p.z, x * d, y * d, 0, st);
    }
  }
}

/**
 * A launch point out on the water at depth z (-12 near the shore we watch from, -55 far out), placed so that it
 * still lines up with normalised x on screen: the three depths layer instead of piling up.
 */
const deep = (s: Show, nx: number, z: number): Vec3 => v3(s.x(nx) * ((72 - z) / 102), 0.6, z);
/** `n` barges across the water at one depth. */
function fleet(s: Show, bar: number, z: number, n: number, o: FanOpts, reach = 0.92): void {
  s.at(bar, () => { for (let i = 0; i < n; i++) { const u = (i / (n - 1)) * 2 - 1; s.fan(deep(s, u * reach, z), { ...o, lean: u * 0.12, quiet: i % 3 !== 0 }); } });
}
/** Where a waterfall lands: the water throws a little of it back. */
function splash(s: Show, bar: number, bars: number, x0: number, x1: number, col: RGB): void {
  const { fx } = s;
  s.motion(bar, bars, () => { for (let i = 0; i < 6; i++) fx.host.emit(x0 + (x1 - x0) * s.rng(), 0.4, fx.r(-31, -27), fx.r(-3, 3), fx.r(2, 9), 0, { life: 0.75, lifeVar: 0.4, size: 0.3, a: col, b: C.ember, gravity: 14, drag: 1, twinkle: 0.8, trail: 0.08 }); }, 30);
}

/**
 * Sydney: the bridge is the instrument. Nine stations on the arch fire along its normals, so every chord is
 * a sunburst with the arch as its horizon; the sky answers with a second, larger arch.
 */
export function sydney(s: Show): void {
  const { fx, k } = s;
  const arch = line(s, 'sydney', 'arch', 9); const a = ANCHORS.sydney;
  /** u -1..1 along the arch: where it is, and which way it points. */
  const on = (u: number): { p: Vec3; lean: number } => {
    const q = (u + 1) * 4; const i = Math.min(7, Math.floor(q)); const p0 = arch[i]!; const p1 = arch[i + 1]!; const f = q - i;
    return { p: v3(lerp(p0.x, p1.x, f), lerp(p0.y, p1.y, f)), lean: u * 0.95 };
  };
  const ray = (u: number, o: FanOpts): void => { const { p, lean } = on(u); fx.host.flash(p, o.col ?? C.gold, 0.3, 2); s.fan(p, { n: 1, spread: 0, quiet: true, tail: 1, life: 1.8, ...o, power: (o.power ?? 30) * 1.22, lean: lean + (o.lean ?? 0) }); };
  /** Every station at once. */
  const chord = (bar: number, o: FanOpts | ((i: number) => FanOpts)): void => s.at(bar, () => { for (let i = 0; i < 9; i++) ray(i / 4 - 1, typeof o === 'function' ? o(i) : o); fx.audio.boom('pop', 0.8, 0); });
  const sweep = (bar: number, bars: number, n: number, dir: 1 | -1, o: FanOpts | ((u: number) => FanOpts)): void => s.run(bar, bars, n, (u, i) => { ray((u * 2 - 1) * dir, typeof o === 'function' ? o(u) : o); if (i % 3 === 0) fx.audio.boom('pop', 0.4, (u * 2 - 1) * dir * 0.6); });
  /** Shells standing on a larger arch, parallel to the bridge. */
  const skyArch = (bar: number, n: number, r: number, col: (i: number) => readonly [RGB, RGB], o: { spread?: number; look?: 'star' | 'weep'; count?: number; y?: number } = {}): void => {
    for (let i = 0; i < n; i++) { const u = (i / (n - 1)) * 2 - 1; const [c, d] = col(i); s.bloom(bar + Math.abs(u) * (o.spread ?? 0), u * 0.86, (o.y ?? 0.8) - 0.42 * u * u, [{ r, n: o.count ?? 95, a: c, b: d, look: o.look ?? 'star' }], { from: u * 0.62, size: 0.7 }); }
  };

  s.cam(0, { y: 5, z: 72, ly: 22 }, 1);
  s.glow(0, { a: C.blue, b: C.silver, neon: 0.2, windows: 0.5, speed: 0.6 });
  // One spark climbs each side of the arch and they meet at the crown.
  s.motion(0.3, 1.2, (u) => { for (const d of [-1, 1]) { const { p } = on(d * (1 - u)); fx.host.emit(p.x, p.y + 0.5, p.z, fx.r(-1, 1), fx.r(0, 2.5), 0, { life: 1.3, lifeVar: 0.4, size: 0.4, a: C.white, b: C.blue, gravity: 3, twinkle: 0.7, trail: 0.1 }); } });
  s.at(1.5, () => { ray(0, { n: 3, spread: 0.3, col: C.white, col2: C.blue, power: 34 }); fx.audio.boom('soft', 0.7, 0); });
  s.glow(1.5, { neon: 0.6 });
  // The arch learns to speak: from the crown down to both feet, then answers itself.
  s.run(2, 0.75, 5, (u) => { for (const d of u ? [-1, 1] : [1]) ray(u * d, { n: 2, spread: 0.12, col: C.ice, col2: C.blue }); });
  s.run(3, 0.75, 5, (u) => { for (const d of u < 1 ? [-1, 1] : [1]) ray((1 - u) * d, { n: 3, spread: 0.22, col: C.red, col2: C.amber }); });
  s.wave(3, 0.9, 6, 0, { n: 3, spread: 0.5, power: 26, col: C.silver, col2: C.blue });
  s.cam(3.4, { y: 7, z: 80, ly: 24 }, 1.6);
  // Chords, sweeps, and the first arch in the sky.
  chord(4, (i) => ({ n: 3, spread: 0.26, col: i % 2 ? C.red : C.silver, col2: i % 2 ? C.amber : C.blue }));
  sweep(4.5, 0.5, 15, 1, { col: C.gold, power: 34 }); sweep(5, 0.5, 15, -1, { col: C.blue, col2: C.ice, power: 34 });
  s.row(4, 8, { n: 5, spread: 0.8, leanOut: 0.3, power: 32, col: C.gold });
  s.row(5, 9, { n: 5, spread: 0.6, leanOut: 0.3, power: 38, col: C.red, col2: C.red });
  skyArch(5.5, 7, 11, (i) => (i % 2 ? [C.silver, C.blue] : [C.red, C.red]), { spread: 0.25 });
  chord(6, { n: 3, spread: 0.3, col: C.gold, power: 32 });
  sweep(6.25, 0.5, 13, 1, { col: C.red, col2: C.gold, power: 36 }); sweep(6.25, 0.5, 13, -1, { col: C.ice, col2: C.blue, power: 36 });
  s.row(6.5, 10, { n: 5, spread: 0.5, leanOut: -0.25, col: C.blue, col2: C.silver, power: 42 });
  s.pulse(4, 7, 0.45); s.glow(4, { a: C.red, b: C.blue, neon: 0.85, speed: 1.6 });
  // Barges in three depths: low and broad close by, tall silver needles far out.
  for (const b of [4.25, 5.25, 6.5]) fleet(s, b, -12, 4, { n: 7, spread: 2, power: 12, col: C.gold, life: 1.3, tail: 0.6 }, 0.8);
  for (const b of [4.75, 6]) fleet(s, b, -55, 6, { n: 2, spread: 0.1, power: 52, col: C.ice, col2: C.blue, life: 2.4, tail: 1.3 });

  // The waterfall: everything stops, and gold pours from the deck.
  s.glow(7.2, { a: C.gold, b: C.amber, neon: 0.3, windows: 0.3, speed: 0.4 });
  s.cam(7.2, { y: 5, z: 68, ly: 21 }, 1.6);
  s.curtain(7.3, 2.9, -36 * k, 36 * k, () => 8.7 * k, C.gold, 17);
  // The lip of the fall is a solid bright edge, which is what gives it weight.
  s.motion(7.3, 2.6, (u) => { for (let i = 0; i < 4; i++) fx.host.emit(fx.r(-36, 36) * k * Math.min(1, u * 5), 8.7 * k, -29.4, 0, fx.r(-7, -3), 0, { life: 0.8, size: 0.44, a: C.champagne, m: C.gold, b: C.ember, trail: 0.9, drag: 0.3, gravity: 16 }); });
  splash(s, 7.7, 2.6, -36 * k, 36 * k, C.gold);
  s.say(8, 'Ganyan talaga: ’pag bumuhos ang biyaya, basa ang buong tulay.');
  // The sails open like white fans above it.
  s.at(9, () => { s.fan(s.spot(a.sail!), { n: 7, spread: 1, lean: 0.3, col: C.white, col2: C.silver, power: 22, sequence: 0.5 }); });
  s.at(9.5, () => { s.fan(s.spot(a.sailL!), { n: 7, spread: 1, lean: -0.3, col: C.white, col2: C.silver, power: 22, sequence: 0.5 }); });

  // The harbour comes back from the outside in.
  s.cam(9.8, { y: 8, z: 86, ly: 25 }, 2);
  s.glow(10, { a: C.red, b: C.blue, neon: 0.9, windows: 0.6, speed: 1.6 });
  s.row(10, 11, { n: 5, spread: 0.6, leanOut: 0.2, power: 38, col: C.gold });
  fleet(s, 10.5, -55, 7, { n: 3, spread: 0.24, power: 50, col: C.red, col2: C.gold, life: 2.4, tail: 1.3 });
  for (const b of [11.5, 12.25, 12.75]) fleet(s, b, -12, 5, { n: 7, spread: 1.9, power: 13, col: C.champagne, col2: C.gold, life: 1.3, tail: 0.6 });
  fleet(s, 13, -55, 8, { n: 1, spread: 0, power: 56, col: C.silver, col2: C.blue, life: 2.4, tail: 1.5 });
  s.at(10, () => { for (const [q, d] of [[a.pylonL!, -1], [a.pylonR!, 1]] as const) s.fan(s.spot(q), { n: 5, spread: 0.7, lean: d * 0.5, col: C.red, power: 32 }); });
  skyArch(10.5, 6, 13, (i) => (i % 2 ? [C.gold, C.red] : [C.blue, C.silver]), { y: 0.72 });
  chord(11, { n: 3, spread: 0.24, col: C.silver, col2: C.blue, power: 34 });
  sweep(11.25, 0.7, 19, 1, (u) => ({ n: 2, spread: 0.1, col: mix(C.red, C.gold, u), power: 37 }));
  skyArch(12, 7, 14, (i) => (i % 2 ? [C.red, C.red] : [C.ice, C.blue]), { spread: 0.2, count: 90 });
  s.wave(12, 0.9, 7, 0, { n: 5, spread: 0.5, power: 38, col: C.gold });
  s.row(13, 10, { n: 3, spread: 0.3, power: 44, col: C.silver, col2: C.blue });
  sweep(12.5, 0.5, 15, -1, { col: C.gold, power: 38 });
  // Four chords, closer and closer, and one held breath.
  [13, 13.3, 13.55, 13.75].forEach((b, i) => chord(b, { n: 1, col: [C.blue, C.silver, C.red, C.gold][i]!, col2: C.ember, power: 30 + i * 3, life: 1.5 }));
  s.pulse(10, 14, 0.45); s.pulse(14, 15, 0.7);

  // All of it: arch, deck, water and sky on one downbeat.
  s.glow(14, { a: C.gold, b: C.red, neon: 1, windows: 0.8, speed: 1 });
  chord(14, (i) => ({ n: 7, spread: 0.36, col: i % 2 ? C.gold : C.white, col2: C.gold, power: 36, life: 2.4, tail: 1.2 }));
  s.curtain(14, 1.5, -36 * k, 36 * k, () => 8.7 * k, C.gold, 15);
  splash(s, 14.3, 1.6, -36 * k, 36 * k, C.gold);
  fleet(s, 14, -12, 7, { n: 5, spread: 1.6, power: 16, col: C.gold, life: 2, tail: 1 });
  s.row(14, 12, { n: 5, spread: 0.7, leanOut: 0.35, power: 40, col: C.gold, life: 2.4 });
  skyArch(14, 9, 17, (i) => ([[C.red, C.red], [C.silver, C.blue], [C.gold, C.ember]] as const)[i % 3]!, { count: 100, y: 0.86, spread: 0.12 });
  s.at(14, () => { const p = s.p(0, 0.9); fx.boom(p, 'heavy', 1.7, C.gold, 0.3); });
  // The echo: one long golden ray from every station, each ending in a weeping palm.
  s.at(14.3, () => { for (let i = 0; i < 9; i += 2) { const { p, lean } = on(i / 4 - 1); const q = v3(p.x + Math.sin(lean) * 26 * k, Math.min(fx.topY, p.y + Math.cos(lean) * 26 * k)); fx.burst(q, 'chrysanthemum', 21, 70, weep(C.champagne, { m: C.gold, life: 5.2, trail: 2 })); } fx.audio.boom('willow', 1, 0); });
  s.glow(15, { neon: 0.45, speed: 0.4 });
}

/** A rose seen from above: a tight spiral heart and three rounds of overlapping petals. */
const ROSE: readonly (readonly [Stroke, number])[] = (() => {
  const out: [Stroke, number][] = [];
  out.push([Array.from({ length: 26 }, (_, i) => { const t = i / 25; const r = 0.03 + 0.13 * t; return [Math.cos(t * 11) * r, Math.sin(t * 11) * r] as const; }), 0]);
  // Each petal is a cusped arc from one seam to the next; rounds are turned so seams never line up.
  [[0.17, 0.27, 3, 0.4], [0.27, 0.4, 5, 0.1], [0.38, 0.54, 5, 0.75]].forEach(([r0, r1, n, turn], ring) => {
    for (let j = 0; j < n!; j++) out.push([Array.from({ length: 15 }, (_, i) => { const t = i / 14; const q = turn! + ((j + lerp(-0.1, 1.1, t)) / n!) * Math.PI * 2; const r = lerp(r0!, r1!, Math.sin(Math.PI * t) ** 0.55); return [Math.cos(q) * r, Math.sin(q) * r] as const; }), (ring + 1) / 3]);
  });
  return out;
})();
function rose(s: Show, p: Vec3, h: number, a: RGB, b: RGB, life: number): void {
  for (const [st, u] of ROSE) sketch(s, p, h, [st], 0.62, { life, lifeVar: 0.1, size: 0.42, a: mix(mix(a, b, u), C.white, 0.3), m: mix(a, b, u), b: scale(mix(a, b, u), 0.4), drag: 3, gravity: 0.7, hold: life * 0.55, twinkle: 0.15, trail: 0.12 });
}

/**
 * Paris: one breath per bar. Champagne spills down the tower level by level, roses open beside it,
 * two comets find each other and draw a heart around the iron lady, who ends the night wearing flowers.
 */
export function paris(s: Show): void {
  const { fx, k } = s; const a = ANCHORS.paris;
  /** Champagne over the edge of one platform: slow, close to the iron, falling free at the end. */
  const spill = (bar: number, bars: number, l: Vec3, r: Vec3, col: RGB, push = 5, rate = 3): void => {
    s.motion(bar, bars, (u) => { const w = Math.sin(Math.PI * Math.min(1, u * 1.15 + 0.08)) ** 0.5; for (const [p, d] of [[l, -1], [r, 1]] as const) for (let i = 0; i < rate; i++) fx.host.emit(p.x, p.y, p.z + 0.5, d * fx.r(0.3, 1) * push * w * k, fx.r(1, 5) * w * k, 0, { life: 0.9 + p.y / (11 * k), lifeVar: 0.15, size: 0.24, a: col, b: C.kin, trail: 0.55, drag: 0.6, gravity: 8, twinkle: 0.5 }); }, 24);
    s.at(bar, () => fx.audio.boom('willow', 0.45, 0));
  };
  const lv = [[s.spot(a.firstL!), s.spot(a.firstR!)], [s.spot(a.secondL!), s.spot(a.secondR!)], [s.spot(a.third!), s.spot(a.third!)]] as const;
  const top = s.spot(a.top!);

  s.cam(0, { x: -3, y: 5, z: 64, ly: 22 }, 0.5); s.cam(0.6, { x: 3, y: 6, z: 70, ly: 23 }, 5);
  s.glow(0, { a: C.gold, b: C.champagne, neon: 0.12, windows: 0.4, speed: 0.25 });
  // In and out, like someone asleep.
  for (let b = 0; b < 6; b++) { s.glow(b + 0.05, { neon: 0.5 + b * 0.07 }); s.glow(b + 0.55, { neon: 0.2 + b * 0.05 }); }
  s.at(0.8, () => { s.fan(top, { n: 1, power: 9, col: C.champagne, life: 1.6, quiet: true }); fx.audio.boom('chime', 0.6, 0); });
  spill(1, 1.2, ...lv[0], C.champagne, 5, 2);
  spill(2, 1.4, ...lv[1], C.champagne, 6, 2);
  spill(3, 2, ...lv[2], C.champagne, 9, 2);
  // Roses, one at a time, given room.
  const roseAt = (bar: number, x: number, y: number, h: number, c: RGB, d: RGB): void => s.shell(bar, x, y, c, (p) => rose(s, p, Math.min(h * k, s.W * 0.62), c, d, 4.4), { size: 0.6, boom: 'soft', smoke: 0.2, rise: 1.3 });
  roseAt(2.5, -0.44, 0.42, 27, C.red, C.rose); roseAt(3.5, 0.46, 0.62, 27, C.violet, C.pink); roseAt(4.5, -0.36, 0.74, 23, C.pink, C.champagne);
  s.at(4, () => { for (const [p, d] of [[a.gardenL!, -1], [a.gardenR!, 1]] as const) s.fan(s.spot(p), { n: 5, spread: 0.8, lean: d * 0.35, power: 24, col: C.champagne, life: 2.4, tail: 1.1, sequence: 0.6 }); });

  s.at(4.7, () => { for (const [p, d] of [[a.legL!, -1], [a.legR!, 1]] as const) s.fan(s.spot(p), { n: 5, spread: 0.6, lean: d * 0.75, power: 32, col: C.rose, col2: C.violet, life: 2.6, tail: 1.1, sequence: 0.6 }); });

  // Two comets, a long way apart. They meet at the summit, part once more, and close the heart at its foot.
  s.glow(5.6, { a: C.rose, b: C.champagne, neon: 0.14, windows: 0.25 });
  const hh = 42 * k; const hy = 29 * k;
  const heart = (d: number, t: number): Vec3 => { const q = t * Math.PI; return v3((d * 16 * Math.sin(q) ** 3 * hh) / 30, hy + ((13 * Math.cos(q) - 5 * Math.cos(2 * q) - 2 * Math.cos(3 * q) - Math.cos(4 * q) + 2.5) * hh) / 30); };
  const far = s.x(0.92);
  const trail = (p: Vec3, d: number, dust: number): void => {
    fx.host.emit(p.x, p.y, p.z, 0, 0, 0, { life: 0.12, size: 1.5, a: C.white, drag: 1 });
    fx.host.emit(p.x, p.y, p.z, fx.r(-0.7, 0.7), fx.r(-1.4, 0.2), 0, { life: dust, lifeVar: 0.3, size: 0.34, a: d < 0 ? C.rose : C.ice, b: d < 0 ? C.red : C.violet, twinkle: 0.7, gravity: 0.5 });
  };
  const meet = heart(1, 0);
  s.motion(5.7, 0.9, (u) => { const e = u * u * (3 - 2 * u); for (const d of [-1, 1]) trail(v3(d * far * (1 - e), lerp(12 * k, meet.y, Math.sin((e * Math.PI) / 2)) + Math.sin(e * Math.PI) * 4 * k), d, 1.4); }, 48);
  s.at(6.6, () => { fx.burst(meet, 'chrysanthemum', 5, 30, star(C.white, C.rose, { life: 1.2, trail: 0.2 })); fx.audio.boom('chime', 0.9, 0); });
  const heldTo = 8.35;
  s.motion(6.6, 0.9, (u) => { for (const d of [-1, 1]) trail(heart(d, u), d, (heldTo - 6.6 - u * 0.9) * s.bar); }, 48);
  s.run(6.6, 0.9, 9, (_u, i) => { for (const d of i ? [-1, 1] : [1]) { const p = heart(d, i / 9 + 0.001); fx.host.emit(p.x, p.y, p.z, 0, 0, 0, { life: (heldTo - 6.6 - i * 0.1) * s.bar, size: 1.5, a: C.white, b: C.rose, kind: 2, twinkle: 0.35, drag: 1 }); } });
  s.at(7.5, () => { const p = heart(1, 1); fx.host.flash(p, C.rose, 0.5, 2); fx.audio.boom('soft', 0.8, 0); fx.burst(p, 'heart', 5, 34, star(C.rose, C.red, { life: 1.6, trail: 0.15, drag: 3, gravity: 1 })); });
  s.say(7.4, 'Hanap mo rin siya? Tumingala ka lang.');

  // The tower wakes slowly, champagne on every level.
  s.cam(7.8, { x: 0, y: 8, z: 82, ly: 25 }, 2.4);
  s.glow(8, { a: C.gold, b: C.rose, neon: 0.75, windows: 0.5, speed: 0.4 });
  lv.forEach(([l, r], i) => spill(8 + i * 0.25, 1.9, l, r, C.champagne, 6 + i * 2, 2));
  roseAt(8.4, -0.44, 0.62, 25, C.rose, C.violet); roseAt(8.65, 0.44, 0.62, 25, C.violet, C.rose);
  s.row(9, 6, { n: 5, spread: 0.7, leanOut: 0.2, power: 27, col: C.champagne, life: 2.4, tail: 1.1 });
  s.at(9.25, () => { for (const [l, r] of lv.slice(0, 2)) { s.fan(l, { n: 5, spread: 0.7, lean: -0.75, power: 24, col: C.rose, col2: C.violet, life: 2.2, tail: 1 }); s.fan(r, { n: 5, spread: 0.7, lean: 0.75, power: 24, col: C.rose, col2: C.violet, life: 2.2, tail: 1 }); } });

  // Crowned: blossoms take their places around the summit while gold falls to the garden.
  s.glow(10, { a: C.gold, b: C.champagne, neon: 1, windows: 0.6, speed: 0.4 }); s.pulse(10, 11, 0.5);
  s.at(10, () => {
    fx.boom(top, 'heavy', 1.4, scale(C.gold, 0.5), 0.15);
    const n = 11; const rx = Math.min(24 * k, s.W * 0.7); const ry = 6 * k; const cy = top.y + 3 * k;
    const ring = (q: number, grow = 1): Vec3 => v3(Math.cos(q) * rx * grow, cy + Math.sin(q) * ry * grow);
    // A garland of leaves first, then the flowers, one after another round the ring.
    for (let i = 0; i < 66; i++) { const q = (i / 66) * Math.PI * 2; const p = ring(q, 1 + 0.045 * Math.sin(i * 2.1)); fx.after(0.05 + i / 120, () => fx.host.emit(p.x, p.y, p.z, 0, 0, 0, { life: 5, size: 0.5, a: scale(C.green, 0.45), b: scale(C.lime, 0.3), twinkle: 0.25, drag: 1, gravity: 0.6, hold: 3.6 })); }
    for (let i = 0; i < n; i++) {
      const f = (i / n) * Math.PI * 2 - Math.PI / 2; const q = f + 0.24 * Math.sin(2 * f); const p = ring(q); const c = scale([C.rose, C.champagne, C.violet][i % 3]!, 0.62); const r = (3.7 - Math.sin(q) * 0.8) * k;
      fx.after(0.15 + (i / n) * 0.8, () => {
        for (let j = 0; j < 40; j++) { const g = (j / 40) * Math.PI * 2; const l = r * (0.42 + 0.58 * Math.abs(Math.cos(2.5 * g)) ** 0.6); fx.host.emit(p.x + Math.cos(g + i) * l, p.y + Math.sin(g + i) * l, p.z, 0, 0, 0, { life: 5.4, lifeVar: 0.1, size: 0.38, a: c, b: scale(c, 0.6), drag: 1, gravity: 0.8, hold: 3.4, twinkle: 0.15 }); }
        fx.host.emit(p.x, p.y, p.z, 0, 0, 0, { life: 5, size: 1.1, a: scale(C.gold, 0.8), drag: 1, gravity: 0.8, hold: 3.4 });
      });
    }
  });
  for (const [x, y] of s.W < 40 ? ([[-0.84, 0.62], [0.84, 0.62]] as const) : ([[-0.84, 0.62], [-0.52, 0.34], [0.52, 0.34], [0.84, 0.62]] as const)) s.bloom(10 + Math.abs(x) * 0.2, x, y, [{ r: 20, n: 85, a: C.kin, look: 'weep', o: { life: 5.6, trail: 2 } }], { size: 0.8 });
  lv.forEach(([l, r], i) => { const low = (p: Vec3): Vec3 => v3(p.x, p.y - (i === 2 ? 3 * k : 0)); spill(10, 1.3, low(l), low(r), C.gold, 9 + i * 4, i === 2 ? 3 : 5); });
  s.row(10, 7, { n: 3, spread: 0.5, leanOut: 0.25, power: 24, col: C.gold, life: 2.4, tail: 1.2 });
  s.glow(11, { neon: 0.4 });
}

/** The crown: a jewelled band, five points with orbs, and the cross on the tallest. */
const CROWN: { gold: Stroke[]; red: Stroke[]; blue: Stroke[]; white: Stroke[] } = (() => {
  const sag = (y: number, w = 0.52): Stroke => Array.from({ length: 13 }, (_, i) => { const u = i / 6 - 1; return [u * w, y - 0.055 * (1 - u * u)] as const; });
  const loop = (x: number, y: number, rx: number, ry = rx, n = 12): Stroke => Array.from({ length: n + 1 }, (_, i) => [x + Math.cos((i / n) * 6.2832) * rx, y + Math.sin((i / n) * 6.2832) * ry] as const);
  const half: Stroke = [[-0.53, -0.24], [-0.7, 0.12], [-0.42, -0.1], [-0.36, 0.17], [-0.16, -0.1], [0, 0.2]];
  const inner: Stroke = [[-0.5, -0.24], [-0.64, 0.04], [-0.41, -0.15], [-0.34, 0.09], [-0.16, -0.16], [0, 0.11]];
  const both = (h: Stroke): Stroke => [...h, ...[...h].reverse().slice(1).map(([x, y]) => [-x, y] as const)];
  const tips = [[-0.7, 0.165], [-0.36, 0.215], [0.36, 0.215], [0.7, 0.165]] as const;
  const jewel = (u: number): readonly [number, number] => [u * 0.52, -0.35 - 0.055 * (1 - u * u)];
  const gem = (u: number, r: number): Stroke[] => { const [x, y] = jewel(u); return [loop(x, y, r, r * 0.9, 4), loop(x, y, r * 0.45, r * 0.45, 4)]; };
  return {
    gold: [sag(-0.24), sag(-0.265), sag(-0.44), sag(-0.465), [[-0.52, -0.24], [-0.52, -0.465]], [[0.52, -0.24], [0.52, -0.465]], both(half), both(inner)],
    white: [...tips.map(([x, y]) => loop(x, y, 0.04)), loop(0, 0.255, 0.05), [[0, 0.31], [0, 0.5]], [[-0.075, 0.42], [0.075, 0.42]], [[-0.075, 0.395], [-0.075, 0.445]], [[0.075, 0.395], [0.075, 0.445]], [[-0.025, 0.5], [0.025, 0.5]]],
    red: [...gem(-0.8, 0.045), ...gem(0, 0.055), ...gem(0.8, 0.045)],
    blue: [...gem(-0.4, 0.045), ...gem(0.4, 0.045)],
  };
})();

/**
 * London: the wheel is a clock. Twelve strikes light twelve points and nothing else moves; at midnight the clock
 * comes loose and spins fire; at the end the wheel goes dark and the crown hangs where it was.
 */
export function london(s: Show): void {
  const { fx, k } = s; const a = ANCHORS.london;
  const hub = s.spot(a.hub!); const R = a.rim![0] * k * 1.05;
  const at = (q: number, l = 1): Vec3 => v3(hub.x + Math.cos(q) * R * l, hub.y + Math.sin(q) * R * l);
  const hour = (i: number): number => Math.PI / 2 - (i / 12) * Math.PI * 2;
  const RWB = [C.red, C.white, C.blue] as const;

  s.cam(0, { y: 5, z: 62, ly: 21 }, 0.6);
  s.glow(0, { a: C.ice, b: C.blue, neon: 0.1, windows: 0.4, speed: 0.2 });
  s.at(0.5, () => { s.fan(s.spot(a.clock!), { n: 1, power: 16, col: C.silver, life: 1.8, quiet: true }); });
  s.cam(0.8, { y: 6, z: 70, ly: 22 }, 3.2);
  // One o'clock ... twelve o'clock, a beat apart. Each stays lit until midnight.
  for (let i = 1; i <= 12; i++) {
    const b = 1 + (i - 1) / 4; const q = hour(i); const last = i === 12; const c = last ? C.gold : i % 3 ? C.ice : C.white; const life = (4 - b) * s.bar * 1.7 + 0.5; // sparks dim with age: outlive midnight, so all twelve are bright for it
    s.at(b, () => {
      fx.audio.boom('chime', last ? 1 : 0.6 + i * 0.025, Math.cos(q) * 0.4);
      const p = at(q, 1.14); fx.host.flash(p, c, 0.45, 2);
      fx.host.emit(p.x, p.y, p.z, 0, 0, 0, { life, size: last ? 3.4 : i % 3 ? 2 : 2.7, a: c, kind: 2, twinkle: 0.15, drag: 1 });
      fx.line(at(q, 1.05), at(q, 1.3), { life, size: i % 3 ? 0.4 : 0.6, a: scale(c, 0.8) });
      // The hand points at it until the next strike.
      fx.line(at(q, 0.1), at(q, 0.88), { life: last ? 0.62 : 0.7, size: 0.42, a: scale(C.white, 0.75) });
      fx.burst(p, 'ring', last ? 7 : 4, last ? 26 : 14, { life: 0.9, size: 0.3, a: c, b: scale(c, 0.3), drag: 3.5, trail: 0.12 });
    });
    s.glow(b, { neon: 0.1 + i * 0.012 });
  }
  s.say(1.2, 'Isa… dalawa… huwag kang kukurap.');

  // Midnight. The numerals fly outwards; those below the axle skim the river.
  s.glow(4, { a: C.red, b: C.blue, neon: 1, windows: 0.8, speed: 3 }); s.pulse(4, 6, 0.6);
  s.cam(4, { y: 7, z: 82, ly: 25 }, 1);
  s.at(4, () => {
    fx.boom(at(Math.PI / 2, 1), 'heavy', 1.6, C.white, 0.3);
    fx.burst(hub, 'ring', 42, 130, star(C.white, C.blue, { life: 2.4, trail: 0.4, gravity: 1.5 }));
    for (let i = 1; i <= 12; i++) { if (i === 6) continue; const from = hour(i); const lean = Math.max(-1.3, Math.min(1.3, ((i > 6 ? i - 12 : i) * Math.PI) / 6)); s.fan(at(from, 1.05), { n: 5, spread: 0.36, lean, power: 42, col: RWB[i % 3]!, col2: RWB[i % 3]!, life: 2.2, tail: 1.1, quiet: true }); }
  });
  s.row(4, 8, { n: 3, spread: 0.4, leanOut: 0.3, power: 40, col: C.gold });
  /** Comets thrown from the turning rim. The slight sideways push makes the spokes curl. */
  const spin = (bar: number, bars: number, arms: number, turns: number, col: (j: number) => RGB, power: number, phase = 0): void => s.motion(bar, bars, (u) => {
    const base = phase - turns * u * Math.PI * 2;
    for (let j = 0; j < arms; j++) {
      const q = base + (j / arms) * Math.PI * 2; if (Math.sin(q) < -0.3) continue;
      const p = at(q, 1.05); const v = power * k * 1.22; const w = -Math.sign(turns) * v * 0.22; const c = col(j);
      fx.host.emit(p.x, p.y, p.z, Math.cos(q) * v - Math.sin(q) * w, Math.sin(q) * v + Math.cos(q) * w, 0, { life: 1.7, lifeVar: 0.05, size: 0.42, a: c, b: scale(c, 0.6), trail: 0.7, drag: 1.1, gravity: 7, twinkle: 0.3 });
    }
  }, 14);
  spin(4.35, 1.45, 6, 0.9, (j) => RWB[j % 3]!, 40);
  for (const [b, x, c] of [[4.5, -0.78, C.blue], [4.5, 0.78, C.red], [5, -0.62, C.red], [5, 0.62, C.blue]] as const) s.bloom(b, x, b === 5 ? 0.82 : 0.5, [{ r: 15, n: 120, a: c, b: c }, { r: 7, n: 36, a: C.white, look: 'dot' }], { size: 0.8 });

  // The river answers: barges in red, white and blue, the bridge towers keeping time.
  s.glow(6, { neon: 0.45, speed: 1 });
  s.run(6, 1, 4, (_u, i) => { for (const d of [-1, 1]) s.fan(v3(s.x(d * (0.95 - i * 0.22)), 0.6), { n: 5, spread: 0.55, lean: d * 0.15, power: 42, col: RWB[i % 3]!, col2: RWB[i % 3]!, life: 2 }); });
  s.run(6.25, 0.75, 3, (_u, i) => { for (const q of [a.bridgeL!, a.bridgeR!, a.clock!]) s.fan(s.spot(q), { n: 3, spread: 0.3, power: 24, col: RWB[i]!, col2: C.silver, quiet: true }); });
  // Above each volley a pair of flowers opens, white first, so the answer reaches the sky.
  for (const [b, x, y, c] of [[6.5, 0.82, 0.58, C.red], [6.75, 0.55, 0.82, C.blue], [7.5, 0.8, 0.74, C.red], [7.75, 0.5, 0.6, C.blue]] as const) for (const d of [-1, 1]) s.bloom(b, x * d, y, [{ r: 13, n: 84, a: C.white, b: c, o: { m: c, trail: 0.5 } }], { size: 0.6, smoke: 0.2 });
  // Diagonals over the water, corner to corner.
  s.cross(7, 0.9, 7, C.red, C.blue, 60);
  s.run(7.25, 0.7, 5, (u) => { for (const d of [-1, 1]) s.fan(v3(s.x(d * (0.35 + 0.6 * u)), 0.6), { n: 3, spread: 0.2, lean: d * 0.35, power: 46, col: C.white, col2: C.silver, quiet: true }); });
  s.at(7.5, () => { for (const d of [-1, 1]) s.fan(v3(s.x(d * 0.3), 0.6), { n: 5, spread: 0.3, power: 44, col: C.white, col2: C.silver }); });
  // Two wheels at once, turning against each other.
  s.glow(8, { neon: 1, speed: 3 }); s.pulse(8, 9.7, 0.5);
  spin(8, 0.95, 5, 0.6, () => C.red, 42); spin(8.5, 1.2, 5, -0.8, (j) => (j % 2 ? C.white : C.blue), 42, 0.3);
  for (const [b, x, y, c] of [[8.25, -0.8, 0.62, C.blue], [8.25, 0.8, 0.62, C.blue], [8.75, -0.55, 0.9, C.white], [8.75, 0.55, 0.9, C.white], [9.25, -0.8, 0.6, C.red], [9.25, 0.8, 0.6, C.red]] as const) s.bloom(b, x, y, [{ r: 16, n: 120, a: c, b: c === C.white ? C.silver : c }, { r: 8, n: 40, a: C.gold, look: 'dot' }], { size: 0.8 });
  s.row(9, 9, { n: 3, spread: 0.45, leanOut: 0.25, power: 32, col: C.white, col2: C.blue });

  // Lights out for a heartbeat. Then the crown.
  s.glow(9.65, { a: C.gold, b: C.amber, neon: 0, windows: 0.15, speed: 0.3 });
  s.cam(9.7, { y: 7, z: 86, ly: 26 }, 1.2);
  s.at(10, () => {
    const h = Math.min(43 * k, s.W * 1.22); const p = v3(0, 34 * k); const hold = 3.6;
    fx.boom(p, 'heavy', 1.8, scale(C.gold, 0.6), 0.1);
    const st = (c: RGB, size: number): Style => ({ life: hold + 1.7, lifeVar: 0.12, size, a: scale(c, 0.75), b: scale(c, 0.55), drag: 6, gravity: 5, hold, twinkle: 0.3, trail: 0.1 });
    sketch(s, p, h, CROWN.gold, 0.66, st(C.gold, 0.52)); sketch(s, p, h, CROWN.white, 0.6, st(C.champagne, 0.55)); sketch(s, p, h, CROWN.red, 0.5, st(C.red, 0.62)); sketch(s, p, h, CROWN.blue, 0.5, st(C.blue, 0.62));
  });
  for (const [x, y, c] of [[-0.86, 0.62, C.red], [0.86, 0.62, C.blue]] as const) s.bloom(10, x, y, [{ r: 17, n: 120, a: c, b: c }, { r: 9, n: 40, a: C.white, look: 'dot' }], { size: 0.8 });
  s.row(10, 10, { n: 3, spread: 0.5, leanOut: 0.4, power: 18, col: C.gold, life: 2, tail: 1 });
  s.say(10.6, 'Ikaw ang bida ngayong gabi. Isuot mo na ’yan!');
}

/**
 * Hong Kong: the whole harbour, end to end. The skyline runs, the barges fire in ranks, and a dragon
 * crosses above the towers; the gold it leaves behind is what the finale is lit from.
 */
export function hongkong(s: Show): void {
  const { fx, k } = s; const a = ANCHORS.hongkong;
  const roofs = [a.roof1!, a.roof2!, a.braced!, a.roof3!, a.crown!, a.roof4!, a.roof5!, a.roof6!].map((q) => s.spot(q));
  const race = (bar: number, bars: number, dir: 1 | -1, col: RGB, o: FanOpts = {}): void => s.run(bar, bars, 8, (_u, i) => { const p = roofs[dir > 0 ? i : 7 - i]!; fx.host.flash(p, col, 0.3, 2); s.fan(p, { n: 1, spread: 0, power: 26, col, life: 1.7, tail: 0.9, ...o, quiet: i % 2 > 0 }); });
  /** Three ranks of barge fans: low and wide close by, the skyline's own row, tall and narrow far out. */
  const ranks = (bar: number, step: number): void => {
    fleet(s, bar, -12, 6, { n: 7, spread: 1.9, power: 13, col: C.red, col2: C.gold, life: 1.4, tail: 0.6 });
    s.row(bar + step, 8, { n: 5, spread: 0.9, power: 27, col: C.gold, reach: 0.84 });
    fleet(s, bar + step * 2, -55, 7, { n: 3, spread: 0.2, power: 54, col: C.red, col2: C.gold, life: 2.4, tail: 1.3 }, 0.8);
  };

  s.cam(0, { y: 6, z: 74, ly: 22 }, 1);
  s.glow(0, { a: C.red, b: C.gold, neon: 0.35, windows: 0.8, speed: 1.5 });
  race(0.5, 0.75, 1, C.gold); race(1.25, 0.75, -1, C.red);
  s.glow(2, { neon: 0.75, speed: 2.4 }); s.pulse(2, 6, 0.4);
  s.cam(1.8, { y: 8, z: 84, ly: 24 }, 2);
  s.wave(2, 0.9, 9, 1, { n: 5, spread: 0.6, power: 38, col: C.gold }); s.wave(3, 0.9, 9, -1, { n: 5, spread: 0.6, power: 42, col: C.red, col2: C.red });
  // Red lantern flowers follow each wave across, one per district.
  s.run(2.5, 0.8, 5, (_u, i) => { const p = s.p(-0.8 + i * 0.4, 0.6 + 0.12 * (i % 2)); fx.boom(p, 'peony', 0.6, C.red, 0.2); s.flower(p, [{ r: 11, n: 70, a: C.champagne, b: C.red, o: { m: C.red } }, { r: 5, n: 24, a: C.gold, look: 'dot' }]); });
  s.run(3.5, 0.8, 5, (_u, i) => { const p = s.p(0.8 - i * 0.4, 0.72 - 0.12 * (i % 2)); fx.boom(p, 'peony', 0.6, C.gold, 0.2); s.flower(p, [{ r: 11, n: 70, a: C.gold, b: C.kin }, { r: 5, n: 24, a: C.red, look: 'dot' }]); });
  race(3, 0.5, 1, C.champagne, { n: 3, spread: 0.4 });
  fleet(s, 2.5, -55, 6, { n: 2, spread: 0.1, power: 52, col: C.champagne, col2: C.gold, life: 2.4, tail: 1.3 });
  fleet(s, 3.5, -12, 5, { n: 5, spread: 1.7, power: 12, col: C.red, life: 1.3, tail: 0.5 });
  ranks(4, 0.25);
  // Lucky eights: gold over red, one pair.
  for (const [b, x] of [[4.9, -0.45], [5.1, 0.45]] as const) s.shell(b, x, 0.62, C.gold, (p) => {
    const r = Math.min(8.6 * k, s.W * 0.2);
    // One unbroken stroke, gold outside and red inside, crossing itself at the waist.
    for (const [w, c, m] of [[1, C.gold, 92], [0.86, C.gold, 80], [0.7, C.red, 62]] as const) for (let i = 0; i < m; i++) { const g = (i / m) * Math.PI * 2; const up = Math.cos(g) > 0; const x = Math.sin(2 * g) * r * (up ? 0.92 : 1.08) * w; const y = (up ? 1 : -1) * r * (1 + Math.cos(2 * g) * w); fx.host.emit(p.x, p.y, p.z, x * 5, y * 5, 0, { life: 3.4, lifeVar: 0.08, size: 0.45, a: scale(c, 0.8), b: scale(c, 0.6), drag: 5, gravity: 2, hold: 2, trail: 0.1, twinkle: 0.2 }); }
  }, { size: 0.9, boom: 'ring' });
  s.wave(5.5, 0.75, 6, 0, { n: 3, spread: 0.4, power: 28, col: C.red });
  race(6, 0.6, 1, C.gold, { power: 20 });

  // Lanterns on the water, lights down. Something is coming.
  s.glow(6.6, { a: C.amber, b: C.red, neon: 0.22, windows: 0.35, speed: 0.4 });
  s.lanterns(6, 1.8, 16, C.amber);
  s.say(6.9, 'Tabi po muna… may dadaang dragon.');
  s.cam(6.8, { y: 7, z: 86, ly: 25 }, 2);
  const start = 7.3; const T = 4.9 * s.bar; const y0 = 45 * k; const speed = (s.W * 2.3) / T; const run = 6.65;
  // On a phone the same dragon would be a knot: make it slimmer and longer, with lazier waves.
  const narrow = s.W < 45; const body = narrow ? 5.6 : 4.5; const wave = narrow ? 1.25 : 1.9;
  const path = (t: number): Vec3 => v3(-s.W * 1.12 + speed * t, Math.min(fx.topY + 2, y0) + Math.sin(t * wave + 0.6) * 5.5 * k + Math.sin(t * 0.8) * 1.5 * k);
  const size = Math.min(21 * k, s.W * 0.4); const lead = (size * 0.5 + 6 * k) / speed;
  // It chases the flaming pearl, always just out of reach.
  s.at(start, () => fx.animate(T, 30, (t) => {
    const p = path(t + lead); fx.host.emit(p.x, p.y, p.z, 0, 0, 0, { life: 0.085, size: 2.6 * k, a: C.champagne, drag: 1 });
    for (let i = 0; i < 9; i++) { const g = i * 0.698 + t * 4; fx.host.emit(p.x + Math.cos(g) * 2.5 * k, p.y + Math.sin(g) * 2.5 * k, p.z, 0, 0, 0, { life: 0.085, size: 0.42, a: i % 3 ? C.gold : C.red, drag: 1 }); }
    fx.host.emit(p.x, p.y + 1.6 * k, p.z, fx.r(-2.5, 1), fx.r(3, 7), 0, { life: 0.7, lifeVar: 0.4, size: 0.4, a: C.amber, b: C.red, trail: 0.12, drag: 1.5 });
  }));
  s.at(start, () => { fx.audio.boom('thunder', 0.7, -0.8); flyDragon(fx, run * s.bar, path, { size, length: body, scales: [C.gold, C.red], spine: C.red, belly: C.gold }); });
  // Its wake: gold that will not go out before the last downbeat. The tails matter: tailless sparks share a
  // buffer with the dragon, which redraws itself so fast that it would overwrite them within a second.
  s.at(start, () => fx.animate(T, 15, (t) => { const p = path(t - 0.6); if (Math.abs(p.x) < s.W) fx.host.emit(p.x, p.y, p.z, fx.r(-0.3, 0.3), fx.r(-0.5, 0.1), 0, { life: ((14 - start) * s.bar - t) * 1.6, size: 0.42, a: C.gold, b: C.kin, twinkle: 0.8, drag: 0.6, turb: 0.5, trail: 0.3 }); }));
  // Every launch zone fires as the head passes over it.
  for (let i = 0; i < 6; i++) {
    const nx = -0.85 + i * 0.34; const b = start + (s.x(nx) + s.W * 1.12) / speed / s.bar; const x = s.x(nx);
    s.at(b, () => { s.fan(v3(x, 0.6), { n: 9, spread: 1.5, power: 29, col: i % 2 ? C.gold : C.red, col2: i % 2 ? C.ember : C.red, life: 2 });
      // Flowers open between the roofs and its belly.
      const y = Math.max(17 * k, path((x + s.W * 1.12) / speed).y - 20 * k); fx.boom(v3(x, y), 'peony', 0.8, C.red, 0.2);
      for (const d of [-1, 0, 1]) fx.after(Math.abs(d) * 0.12, () => fx.burst(v3(x + d * 11 * k, y - Math.abs(d) * 3 * k), 'chrysanthemum', d ? 7 : 9, d ? 44 : 60, star(d ? C.red : C.gold, d ? C.red : C.gold, { life: 2, trail: 0.5 }))); });
    s.glow(b, { pulse: 0.6, neon: 0.3 + i * 0.08 });
    // Behind its shoulder, low enough to leave the body clear.
    s.at(b + 0.3, () => { for (const d of [-1, 1]) s.fan(v3(x + d * 9 * k, 0.6), { n: 3, spread: 0.3, lean: d * 0.1, power: 27, col: C.gold, quiet: true }); });
  }

  // It has gone, but its gold is still hanging there. The harbour gathers itself.
  s.glow(12, { a: C.red, b: C.gold, neon: 0.95, windows: 0.8, speed: 3 }); s.pulse(12, 14, 0.4);
  race(12, 0.5, -1, C.red, { n: 3, spread: 0.35, power: 22 }); race(12.5, 0.5, 1, C.gold, { n: 3, spread: 0.35, power: 22 });
  ranks(12.75, 0.25);
  s.wave(13.4, 0.4, 5, 0, { n: 3, spread: 0.3, power: 24, col: C.gold });
  s.cam(12.8, { y: 8, z: 90, ly: 26 }, 2);
  s.glow(14, { a: C.gold, b: C.red, neon: 1, speed: 1 });
  s.at(14, () => {
    fx.boom(v3(0, y0), 'heavy', 1.8, C.gold, 0.3);
    for (let i = 0; i < 9; i += narrow ? 2 : 1) {
      const x = s.x(-0.96 + i * 0.24); const p = v3(x, path((x + s.W * 1.12) / speed).y); const red = narrow ? i % 4 === 2 : i % 2 === 1;
      fx.after(Math.abs(i - 4) * 0.05, () => { fx.burst(p, 'chrysanthemum', red ? 15 : 24, red ? 110 : 115, red ? star(C.red, C.red, { life: 3 }) : weep(C.kin, { life: 5.6, trail: 2.1 })); });
    }
  });
  s.row(14, 11, { n: 7, spread: 1.1, power: 34, col: C.gold, life: 2.4, tail: 1.1 });
  s.at(14.5, () => { for (const p of roofs) s.fan(p, { n: 3, spread: 0.5, power: 20, col: C.red, col2: C.gold, quiet: true }); fx.audio.boom('willow', 1, 0); });
  s.glow(15, { neon: 0.4, speed: 0.4 });
}
