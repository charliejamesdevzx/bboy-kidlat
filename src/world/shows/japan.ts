import { flyPhoenix, type PhoenixPose } from '../../fireworks/creatures';
import { v3 } from '../../fireworks/fx';
import type { RGB, Style } from '../../engine/particle';
import { C, hue, mix, scale } from '../../fireworks/palette';
import { star, weep, type Layer, type ShellOpts, type Show } from '../show';

/**
 * Nagaoka: hope after loss. White shells in silence, gold rising from the whole riverbank,
 * the bird, then a wall of willows two kilometres wide.
 */
export function nagaoka(s: Show): void {
  const { fx, k } = s;
  s.glow(0, { a: C.ice, b: C.gold, neon: 0.18, windows: 0.35, speed: 0.4 });
  s.cam(0, { y: 4, z: 76, ly: 24 }, 3);
  // Three plain white shells, one breath apart.
  [[-0.5, 0.72], [0.5, 0.72], [0, 0.88]].forEach(([x, y], i) => s.bloom(0.5 + i * 0.62, x!, y!, [{ r: 15, n: 120, a: C.white, b: C.silver, o: { life: 3, trail: 0.6 } }], { size: 0.8, boom: 'soft', smoke: 0.3 }));
  // The bank lights from the middle outwards.
  s.glow(2, { neon: 0.5 });
  s.wave(2.2, 1.5, 9, 0, { n: 3, spread: 0.5, power: 30, col: C.kin, life: 2.2, tail: 1.1 });
  for (const [b, x, y, a] of [[3, -0.62, 0.55, C.blue], [3, 0.62, 0.55, C.blue], [3.5, -0.28, 0.72, C.white], [3.5, 0.28, 0.72, C.white]] as const)
    s.bloom(b, x, y, [{ r: 15, n: 130, a, b: C.gold }, { r: 7, n: 40, a: C.gold, look: 'dot' }], { size: 0.8 });
  // One arch of willows, mirrored about its crown, opening outwards an eighth at a time.
  for (const [x, y, eighth] of [[0, 0.88, 0], [-0.42, 0.76, 1], [0.42, 0.76, 1], [-0.82, 0.6, 2], [0.82, 0.6, 2]] as const) s.bloom(4 + eighth / 8, x, y, [{ r: 17 + y * 4, n: 130, a: C.kin, look: 'weep' }], { size: 0.8, from: x * 0.8 });
  s.row(4, 9, { n: 5, spread: 0.7, leanOut: 0.18, col: C.gold, power: 32 });
  s.row(4.5, 8, { n: 3, spread: 0.4, col: C.ice, col2: C.blue, power: 26, reach: 0.82 });
  s.row(5, 9, { n: 5, spread: 0.9, leanOut: -0.2, col: C.kin, power: 34 });
  // Nothing more is fired. The gold finishes falling, the music holds its breath, then the bird.
  s.cam(5.8, { y: 7, z: 68, ly: 27 }, 1.2);
  s.glow(6, { neon: 0.03, windows: 0.1 });
  const h = Math.min(56 * k, s.W * 1.55); const cy = (u: number): number => s.y(0.4 + 0.18 * Math.min(1, u * 1.6));
  const secs = 2.2 * s.bar;
  // One wingbeat to the bar: the wings are high on the downbeat and sweep down after it.
  const phase = (t: number): number => (t / s.bar) * Math.PI * 2;
  const at = (u: number, t: number): ReturnType<typeof v3> => v3(Math.sin(t * 0.55) * 2.2, cy(u) - Math.cos(phase(t) - 0.7) * 1.4 * k);
  const pose = (u: number, t: number): PhoenixPose => ({ grow: Math.min(1.2, u * 4.5), spread: Math.min(1, 0.25 + u * 2.6), beat: Math.cos(phase(t)) * 0.9 + 0.08 });
  s.at(7, () => {
    fx.audio.boom('chime', 1, 0);
    flyPhoenix(fx, secs, h, at, pose);
    // Feathers come loose at the wingtips and hang in the air, so each stroke leaves its wake.
    fx.animate(secs, 20, (t, u) => {
      const o = pose(u, t); if (o.spread < 0.9) return;
      const p = at(u, t); const a1 = 0.42 + 0.42 * o.beat; const a2 = 0.16 + 0.66 * (o.beat * 0.8 + 0.2 * Math.sin(t * 1.7));
      for (const d of [-1, 1]) for (const [q, len] of [[0.3, 0.3], [-0.1, 0.29], [-0.5, 0.26], [-0.9, 0.22]] as const) {
        const x = 0.045 + 0.17 * (Math.cos(a1) + Math.cos(a2)) + len * Math.cos(a2 + q); const y = 0.055 + 0.17 * (Math.sin(a1) + Math.sin(a2)) + len * Math.sin(a2 + q);
        fx.host.emit(p.x + d * x * h, p.y + y * h, p.z - 0.5, d * fx.r(0.5, 2.5), fx.r(-2.5, 0), 0, { life: 1.7, lifeVar: 0.25, size: 0.27, a: C.gold, m: C.amber, b: C.ember, trail: 0.85, drag: 1.3, gravity: 3.6, twinkle: 0.55 });
      }
    });
  });
  // Around the bird, gold cascades walk out to both banks and hang there.
  if (s.W > 45) for (const [b, x, y] of [[7.5, 0.8, 0.66], [8, 0.96, 0.5], [8.5, 0.74, 0.86]] as const) for (const d of [-1, 1])
    s.bloom(b, d * x, y, [{ r: 13, n: 62, a: C.champagne, look: 'weep', o: { m: C.kin, life: 5.6, trail: 2.2, gravity: 4.6 } }], { size: 0.55, boom: 'willow', smoke: 0.2 });
  s.curtain(7.25, 2, -s.W * 1.05, s.W * 1.05, () => 9 * k, C.champagne, 7);
  s.wave(7.5, 1.5, 7, 0, { n: 2, spread: 0.5, power: 27, col: C.kin, tail: 1.2, life: 2.2 });
  // Its feathers scatter, and every feather becomes a firework.
  s.at(9.2, () => {
    const c = v3(0, cy(1)); fx.boom(c, 'heavy', 1.5, C.amber, 0.8);
    for (let i = 0; i < 16; i++) {
      const side = i % 2 ? 1 : -1; const j = Math.floor(i / 2) / 7; const a = 1.25 - j * 1.75; const l = h * (0.55 + 0.35 * s.rng());
      const to = v3(c.x + side * Math.cos(a) * l * 1.15, Math.min(fx.topY + 3, c.y + Math.sin(a) * l * 0.62)); const T = (s.bar / 16) * (3 + Math.floor(i / 4)); const e = (1 - Math.exp(-1.2 * T)) / 1.2;
      fx.host.emit(c.x + side * h * 0.1, c.y, c.z, (to.x - c.x - side * h * 0.1) / e, (to.y - c.y) / e, 0, { life: T * 1.1, size: 0.6, a: C.gold, b: C.red, trail: 0.7, drag: 1.2, twinkle: 0.5 });
      fx.after(T, () => { fx.burst(to, 'chrysanthemum', 9, 60, star(i % 3 ? C.gold : C.ice, i % 3 ? C.red : C.blue, { life: 2, trail: 0.5 })); if (i % 4 === 0) fx.boom(to, 'peony', 0.6, C.gold, 0.2); });
    }
  });
  s.cam(9.2, { y: 8, z: 84, ly: 26 }, 1);
  s.glow(9.2, { neon: 0.8, windows: 0.5, speed: 1 });
  // The Phoenix wall: thirteen willows, edge to edge, on one downbeat.
  s.row(9.5, 11, { n: 5, spread: 0.9, col: C.gold, power: 36, leanOut: 0.15 });
  s.row(9.75, 10, { n: 3, spread: 0.5, col: C.white, col2: C.gold, power: 42, reach: 0.86 });
  // Kamuro from bank to bank, opening from the middle: long hanging tails that fall all the way to the water.
  ([[0, 0.72, 0], [-0.24, 0.92, 1], [0.24, 0.92, 1], [-0.49, 0.6, 2], [0.49, 0.6, 2], [-0.73, 0.84, 3], [0.73, 0.84, 3], [-0.97, 0.58, 4], [0.97, 0.58, 4]] as const).forEach(([x, y, q], i) =>
    s.bloom(10 + q / 16, x, y, [{ r: i ? 19 : 25, n: i ? 70 : 100, a: C.champagne, look: 'weep', o: { m: C.kin, life: 6.4, trail: 2.4, gravity: 4.8 } }, ...(q % 2 ? [{ r: 8, n: 30, a: C.ice, b: C.blue, look: 'dot' } as Layer] : [])], { size: i ? 0.7 : 1.65, boom: i ? 'willow' : 'heavy', smoke: 0.4, from: x * 0.85 }));
  s.at(10.35, () => { const c = s.p(0, 0.86); fx.boom(c, 'willow', 1.1, C.kin); fx.burst(c, 'chrysanthemum', 38, 190, weep(C.kin, { life: 7, trail: 2.4, gravity: 3.4 })); });
  s.say(10.5, 'Isang libong hiling, isang langit.');
  s.glow(11, { neon: 0.25, windows: 0.4, speed: 0.4 });
}

/** Omagari: one centre, one perfect shell at a time, silence as part of the drawing. */
export function hanabi(s: Show): void {
  const { fx, k } = s;
  s.glow(0, { a: C.amber, b: C.red, neon: 0.45, windows: 0.5, speed: 0.3 });
  s.cam(0, { y: 6, z: 70, ly: 27 }, 2);
  // Everything here is drawn twice, left and right of one axis, on the same beat.
  const pair = (b: number, x: number, y: number, layers: readonly Layer[], o: ShellOpts = {}): void => { for (const d of [-1, 1]) s.bloom(b, d * x, y, layers, o); };
  // A ring of stars: hollow, so dark sky separates it from the next one. Spaced widely enough that each
  // star and its spoke stay visible. `m` and `b` are its two colour changes.
  const beat = s.bar / 16;
  // The shader turns a star's colour 3/13 and 8/13 of the way through its life: on the third and eighth sixteenths.
  const turn = 13 * beat;
  const ring = (r: number, a: RGB, m: RGB, b: RGB, delay = 0, o: Partial<Style> = {}): Layer => ({ r, n: Math.round(12 + r * 2.7), a, b, pattern: 'ring', delay, o: { m, life: turn, drag: 2.8, gravity: 1.3, hold: 1, trail: 0.3, lifeVar: 0, size: 0.46, ...o } });
  /** Small answers around a flower, in mirrored pairs on the following eighths. `at` are angles from the top, in radians. */
  const echo = (bar: number, cy: number, reach: number, angles: readonly number[], a: RGB, b: RGB, r = 5): void => angles.forEach((an, i) => s.at(bar + (i + 2) / 8, () => {
    const c = s.p(0, cy); const R = reach * k;
    for (const d of [-1, 1]) fx.burst(v3(c.x + d * Math.sin(an) * R, c.y + Math.cos(an) * R), 'ring', r, 22, star(C.white, b, { m: a, life: 1.5, lifeVar: 0, trail: 0.14, drag: 3.4, size: 0.42, gravity: 1.2 }));
    fx.audio.boom('pop', 0.6, 0);
  }));
  // Far behind the axis, small and quiet: the other bank firing too.
  for (const [b, x, y, col] of [[1.25, 0.34, 0.9, C.blue], [3.5, 0.66, 0.5, C.violet], [6.5, 0.3, 0.95, C.amber]] as const) s.at(b, () => {
    for (const d of [-1, 1]) { const p = s.p(d * x, y); fx.burst(v3(p.x * 1.55, 7 + (p.y - 7) * 1.55, -85), 'ring', 11, 34, star(col, scale(col, 0.4), { life: turn, lifeVar: 0, size: 0.34, trail: 0.4, drag: 2.4, gravity: 1.2 })); }
  });
  // Ware-mono: a chrysanthemum that turns gold, pale blue, crimson.
  s.bloom(0.7, 0, 0.72, [ring(25, C.kin, C.ice, C.red, 0, { trail: 0.9 }), ring(16, C.violet, C.rose, C.amber, beat, { size: 0.52 }), ring(7, C.ice, C.gold, C.violet, beat * 2, { size: 0.46 })], { size: 1 });
  echo(0.7, 0.72, 34, [1.05, 1.75, 2.4], C.ice, C.blue);
  pair(1.75, 0.5, 0.62, [ring(18, C.rose, C.champagne, C.violet, 0, { trail: 0.7 }), ring(10, C.gold, C.turq, C.blue, beat)], { size: 0.85 });
  pair(2.3, 0.78, 0.84, [ring(12, C.turq, C.white, C.blue, 0, { trail: 0.35 }), ring(5.5, C.white, C.rose, C.red, beat)], { size: 0.6 });
  // Five concentric rings, ring by ring, and each turns colour in the same order it arrived.
  s.shell(3, 0, 0.74, C.white, (p) => { [C.white, C.rose, C.gold, C.turq, C.violet].forEach((c, i) => fx.after(i * beat, () => fx.burst(p, 'ring', 6 + i * 5.2, 40 + i * 26, star(c, i % 2 ? C.white : C.gold, { m: [C.gold, C.violet, C.turq, C.rose, C.ice][i]!, drag: 3.2, life: 2.9, lifeVar: 0.02, trail: 0.25, gravity: 1.2, hold: 1 })))); }, { size: 1.1, boom: 'ring' });
  echo(3, 0.74, 38, [0.55, 1.25, 1.95, 2.55], C.rose, C.violet, 4.2);
  // A field of flowers with proper petals and stamens.
  const petals = (p: ReturnType<typeof v3>, r: number, n: number, a = C.rose, b = C.white): void => {
    fx.burst(p, (i, c) => { const t = (i / c) * Math.PI * 2; const w = Math.abs(Math.cos((n * t) / 2)) ** 0.6; const ring = i % 3; const l = (0.34 + 0.66 * w) * (1 - ring * 0.13); return [Math.cos(t) * l, Math.sin(t) * l, 0]; }, r, 210, star(a, b, { drag: 3.4, life: 2.7, trail: 0.3, gravity: 1.4, hold: 1 }));
    fx.burst(p, 'chrysanthemum', r * 0.3, 40, { life: 2.3, size: 0.5, a: C.gold, drag: 3.4, gravity: 1.4, hold: 1, twinkle: 0.4 });
  };
  for (const d of [-1, 1]) s.shell(4, d * 0.46, 0.64, C.violet, (p) => petals(p, 17, 8, C.violet, C.ice), { size: 0.9 });
  s.shell(4.5, 0, 0.82, C.gold, (p) => petals(p, 21, 5, C.gold, C.rose), { size: 1 });
  s.say(5.1, 'Tamaya~! Kagiya~!');
  // Senrin: a held breath, then a thousand small flowers.
  s.shell(5.95, 0, 0.66, C.silver, (p) => {
    fx.burst(p, 'ring', 20, 60, { life: 0.7, size: 0.2, a: C.dim, drag: 3 });
    // The small flowers open in mirrored pairs along a golden spiral, inner ones first.
    fx.after(0.55, () => { for (let i = 0; i < 17; i++) { const a = i * 2.39996; const l = Math.sqrt((i + 0.6) / 17); const x = Math.abs(Math.cos(a)) * l * 34 * k + 2.6 * k; const y = Math.sin(a) * l * 17 * k;
      fx.after(i * 0.028, () => { for (const d of [-1, 1]) fx.burst(v3(p.x + d * x, p.y + y), (j, n) => { const q = (j / n) * Math.PI * 2; const r = j % 3 ? 1 : 0.45; return [Math.cos(q) * r, Math.sin(q) * r, 0]; }, 4.3, 24, star(hue(i * 0.137, 1.3), C.white, { m: hue(i * 0.137 + 0.4, 1.2), life: 1.5, trail: 0.45, drag: 3.2, size: 0.38 })); }); } fx.audio.boom('crackle', 0.7, 0); });
  }, { size: 0.6, boom: 'soft' });
  s.cam(6.4, { y: 7, z: 78, ly: 27 }, 1.4);
  // Creative set: fans in fives with flowers standing on them.
  s.row(6.9, 5, { n: 9, spread: 1.5, col: C.gold, power: 27, reach: 0.8 });
  s.glow(7, { neon: 0.9, pulse: 0.5 });
  for (const [b, y] of [[7, 0.44], [7.5, 0.8]] as const) [-0.7, -0.35, 0, 0.35, 0.7].forEach((x) => s.bloom(b + Math.abs(x) * 0.18, x, y + (1 - Math.abs(x)) * 0.12, [ring(9.5, hue(0.86 + Math.abs(x) * 0.5 + b, 1.3), C.champagne, C.gold, 0, { life: 2.2, trail: b === 7 ? 0.12 : 0.7, size: b === 7 ? 0.62 : 0.42 }), ring(4, C.white, C.rose, C.violet, beat, { life: 2 })], { size: 0.7 }));
  s.row(7.6, 5, { n: 5, spread: 0.8, col: C.silver, col2: C.violet, power: 34, reach: 0.8 });
  // Yae-shin, the one nobody else fires: five hollow spheres a sixteenth apart, outermost first,
  // every one changing colour twice, so the change runs inwards like a ripple.
  s.bloom(8, 0, 0.66, [
    ring(31, C.kin, C.ice, C.red, 0, { life: 3.6, trail: 1 }), ring(27.5, C.kin, C.ice, C.red, 0, { life: 3.6, size: 0.28, trail: 0.1 }),
    ring(22, C.violet, C.rose, C.gold, beat, { life: 3.4, size: 0.46 }), ring(16, C.turq, C.white, C.blue, beat * 2, { life: 3.2, size: 0.46 }),
    ring(10, C.rose, C.gold, C.violet, beat * 3, { life: 3, size: 0.46 }), ring(4, C.white, C.turq, C.amber, beat * 4, { life: 2.8, size: 0.4 }),
  ], { size: 1.7, boom: 'heavy' });
  echo(8, 0.66, 40, [0.8, 1.55, 2.3], C.gold, C.red, 4.6);
  // Then the kamuro crown, with a small one on each side.
  s.shell(8.8, 0, 0.7, C.kin, (p) => { fx.burst(p, 'chrysanthemum', 33, 400, weep(C.champagne, { m: C.kin, life: 6.4, trail: 2.2, gravity: 3.6 })); fx.after(1.6, () => fx.crackle(p, 34, 130, scale(mix(C.gold, C.white, 0.4), 0.8))); }, { size: 1.6, boom: 'willow' });
  pair(9.05, 0.72, 0.56, [{ r: 15, n: 80, a: C.champagne, look: 'weep', o: { m: C.kin, life: 5, trail: 2 } }], { size: 0.7, boom: 'willow', smoke: 0.2 });
  s.glow(9, { neon: 0.3 });
}
