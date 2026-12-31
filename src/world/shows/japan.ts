import { flyPhoenix } from '../../fireworks/creatures';
import { v3 } from '../../fireworks/fx';
import { C, hue, mix, scale } from '../../fireworks/palette';
import { star, weep, type Layer, type Show } from '../show';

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
  for (const x of [-0.8, -0.4, 0, 0.4, 0.8]) s.bloom(4 + Math.abs(x) * 0.5, x, 0.62 + (1 - Math.abs(x)) * 0.2, [{ r: 19, n: 130, a: C.kin, look: 'weep' }], { size: 0.8 });
  s.row(4, 9, { n: 5, spread: 0.7, leanOut: 0.18, col: C.gold, power: 32 });
  s.row(4.5, 8, { n: 3, spread: 0.4, col: C.ice, col2: C.blue, power: 26, reach: 0.82 });
  s.row(5, 9, { n: 5, spread: 0.9, leanOut: -0.2, col: C.kin, power: 34 });
  // Quiet. Then the bird.
  s.cam(5.6, { y: 7, z: 68, ly: 27 }, 1.6);
  s.glow(5.8, { neon: 0.12, windows: 0.2 });
  const h = Math.min(50 * k, s.W * 1.75); const cy = (u: number): number => s.y(0.42 + 0.2 * Math.min(1, u * 1.6));
  const secs = 3.1 * s.bar;
  s.at(5.9, () => {
    fx.audio.boom('chime', 1, 0);
    flyPhoenix(fx, secs, h, (u, t) => v3(Math.sin(t * 0.7) * 1.5, cy(u) + Math.sin(t * 2.2) * 0.8 * k), (u, t) => ({ grow: Math.min(1.2, u * 4.5), spread: Math.min(1, 0.25 + u * 2.6), beat: Math.sin(t * 2.35) * 0.85 + 0.12 }));
  });
  s.curtain(6.6, 2.5, -s.W * 1.05, s.W * 1.05, () => 9 * k, C.champagne, 7);
  s.wave(7, 1.6, 7, 0, { n: 2, spread: 0.5, power: 27, col: C.kin, tail: 1.2, life: 2.2 });
  // Its feathers scatter, and every feather becomes a firework.
  s.at(9, () => {
    const c = v3(0, cy(1)); fx.boom(c, 'heavy', 1.5, C.amber, 0.8);
    for (let i = 0; i < 16; i++) {
      const side = i % 2 ? 1 : -1; const j = Math.floor(i / 2) / 7; const a = 1.25 - j * 1.75; const l = h * (0.55 + 0.35 * s.rng());
      const to = v3(c.x + side * Math.cos(a) * l * 1.15, Math.min(fx.topY + 3, c.y + Math.sin(a) * l * 0.62)); const T = 0.62 + j * 0.25; const e = (1 - Math.exp(-1.2 * T)) / 1.2;
      fx.host.emit(c.x + side * h * 0.1, c.y, c.z, (to.x - c.x - side * h * 0.1) / e, (to.y - c.y) / e, 0, { life: T * 1.1, size: 0.6, a: C.gold, b: C.red, trail: 0.7, drag: 1.2, twinkle: 0.5 });
      fx.after(T, () => { fx.burst(to, 'chrysanthemum', 9, 60, star(i % 3 ? C.gold : C.ice, i % 3 ? C.red : C.blue, { life: 2, trail: 0.5 })); if (i % 4 === 0) fx.boom(to, 'peony', 0.6, C.gold, 0.2); });
    }
  });
  s.cam(9, { y: 8, z: 84, ly: 26 }, 1.2);
  s.glow(9, { neon: 0.8, windows: 0.5, speed: 1 });
  // The Phoenix wall: thirteen willows, edge to edge, on one downbeat.
  s.row(9.4, 11, { n: 5, spread: 0.9, col: C.gold, power: 36, leanOut: 0.15 });
  s.row(9.7, 10, { n: 3, spread: 0.5, col: C.white, col2: C.gold, power: 42, reach: 0.86 });
  for (let i = 0; i < 9; i++) { const x = -0.96 + i * 0.24; s.bloom(10, x, 0.66 + 0.2 * Math.cos(x * 1.5) - (i % 2) * 0.1, [{ r: 22, n: 76, a: C.kin, look: 'weep', o: { life: 6.4, trail: 2.1 } }, ...(i % 2 ? [] : [{ r: 9, n: 36, a: C.ice, b: C.blue, look: 'dot' } as Layer])], { size: i === 4 ? 1.65 : 0.7, boom: i === 4 ? 'heavy' : 'willow', smoke: 0.4 }); }
  s.at(10.35, () => { const c = s.p(0, 0.86); fx.boom(c, 'willow', 1.1, C.kin); fx.burst(c, 'chrysanthemum', 38, 190, weep(C.kin, { life: 7, trail: 2.4, gravity: 3.4 })); });
  s.say(10.5, 'Isang libong hiling, isang langit.');
  s.glow(11, { neon: 0.25, windows: 0.4, speed: 0.4 });
}

/** Omagari: one centre, one perfect shell at a time, silence as part of the drawing. */
export function hanabi(s: Show): void {
  const { fx } = s;
  s.glow(0, { a: C.amber, b: C.red, neon: 0.45, windows: 0.5, speed: 0.3 });
  s.cam(0, { y: 6, z: 70, ly: 27 }, 2);
  // Ware-mono: chrysanthemums that change colour from the heart outwards.
  s.bloom(0.7, 0, 0.72, [{ r: 25, n: 300, a: C.kin, b: C.red }, { r: 14, n: 110, a: C.ice, b: C.violet, look: 'dot' }, { r: 6, n: 40, a: C.white, look: 'dot' }], { size: 1 });
  s.bloom(1.75, -0.46, 0.62, [{ r: 19, n: 220, a: C.rose, b: C.violet, look: 'dot' }, { r: 11, n: 90, a: C.gold, look: 'dot' }], { size: 0.9 });
  s.bloom(2.05, 0.46, 0.62, [{ r: 19, n: 220, a: C.turq, b: C.blue, look: 'dot' }, { r: 11, n: 90, a: C.white, b: C.rose, look: 'dot' }], { size: 0.9 });
  // Five concentric rings, ring by ring.
  s.shell(3, 0, 0.74, C.white, (p) => { [C.white, C.rose, C.gold, C.turq, C.violet].forEach((c, i) => fx.after(i * 0.09, () => fx.burst(p, 'ring', 6 + i * 5.2, 40 + i * 26, star(c, i % 2 ? C.white : C.gold, { drag: 3.2, life: 2.6, trail: 0.25, gravity: 1.2, hold: 1 })))); }, { size: 1.1, boom: 'ring' });
  // A field of flowers with proper petals and stamens.
  const petals = (p: ReturnType<typeof v3>, r: number, n: number, a = C.rose, b = C.white): void => {
    fx.burst(p, (i, c) => { const t = (i / c) * Math.PI * 2; const w = Math.abs(Math.cos((n * t) / 2)) ** 0.6; const ring = i % 3; const l = (0.34 + 0.66 * w) * (1 - ring * 0.13); return [Math.cos(t) * l, Math.sin(t) * l, 0]; }, r, 210, star(a, b, { drag: 3.4, life: 2.7, trail: 0.3, gravity: 1.4, hold: 1 }));
    fx.burst(p, 'chrysanthemum', r * 0.3, 40, { life: 2.3, size: 0.5, a: C.gold, drag: 3.4, gravity: 1.4, hold: 1, twinkle: 0.4 });
  };
  s.shell(4, -0.42, 0.64, C.rose, (p) => petals(p, 17, 6), { size: 0.9 }); s.shell(4.25, 0.42, 0.7, C.violet, (p) => petals(p, 17, 8, C.violet, C.ice), { size: 0.9 }); s.shell(4.5, 0, 0.84, C.gold, (p) => petals(p, 20, 5, C.gold, C.rose), { size: 1 });
  s.say(5.1, 'Tamaya~! Kagiya~!');
  // Senrin: a held breath, then a thousand small flowers.
  s.shell(5.95, 0, 0.66, C.silver, (p) => { fx.burst(p, 'chrysanthemum', 22, 60, { life: 0.7, size: 0.2, a: C.dim, drag: 3 }); fx.after(0.55, () => s.senrin(p, 34, 17, 34, (i) => hue(i * 0.137, 1.3), 5.4)); }, { size: 0.6, boom: 'soft' });
  s.cam(6.4, { y: 7, z: 78, ly: 27 }, 1.4);
  // Creative set: fans in fives with flowers standing on them.
  s.row(6.9, 5, { n: 9, spread: 1.5, col: C.gold, power: 27, reach: 0.8 });
  s.glow(7, { neon: 0.9, pulse: 0.5 });
  for (const [b, y] of [[7, 0.5], [7.5, 0.72]] as const) [-0.7, -0.35, 0, 0.35, 0.7].forEach((x, i) => s.bloom(b + Math.abs(x) * 0.18, x, y + (1 - Math.abs(x)) * 0.12, [{ r: 12, n: 110, a: hue(0.86 + i * 0.09 + b, 1.3), b: C.gold, look: b === 7 ? 'dot' : 'star' }, { r: 5, n: 26, a: C.white, look: 'dot' }], { size: 0.7 }));
  s.row(7.6, 5, { n: 5, spread: 0.8, col: C.silver, col2: C.violet, power: 34, reach: 0.8 });
  // Yae-shin: five nested spheres, then the kamuro crown.
  s.bloom(8, 0, 0.66, [{ r: 30, n: 380, a: C.kin, b: C.red, o: { life: 3.4, trail: 1.1 } }, { r: 24, n: 190, a: C.violet, b: C.ice, look: 'dot' }, { r: 17, n: 120, a: C.turq, b: C.white, look: 'dot' }, { r: 11, n: 70, a: C.rose, look: 'dot' }, { r: 5, n: 34, a: C.white, look: 'dot' }], { size: 1.7, boom: 'heavy' });
  s.shell(8.45, 0, 0.68, C.kin, (p) => { fx.burst(p, 'chrysanthemum', 33, 440, weep(C.kin, { life: 6.4, trail: 2.2, gravity: 3.6 })); fx.after(1.6, () => fx.crackle(p, 34, 130, scale(mix(C.gold, C.white, 0.4), 0.8))); }, { size: 1.6, boom: 'willow' });
  s.glow(9, { neon: 0.3 });
}
