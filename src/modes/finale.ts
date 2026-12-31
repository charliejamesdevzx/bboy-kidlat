import { FINALE_BPM } from '../audio';
import { HOME, type Pose, type World } from '../engine/world';
import { KIND, type RGB, type Vec3 } from '../engine/particle';
import { EFFECTS } from '../fireworks/effects';
import { v3, type Fx } from '../fireworks/fx';
import { C, hue, mix, scale } from '../fireworks/palette';
import type { Director } from './director';

export const BAR = (60 / FINALE_BPM) * 4;
export const FINALE_SECONDS = 24 * BAR + 5;

const pose = (p: Partial<Pose>): Pose => ({ ...HOME, ...p });

/** The Cebu Grand Finale. Cut bar by bar to the 24-bar score in src/audio/music.ts. */
export function startFinale(d: Director, world: World, audioDelay: number, onEnd: () => void): number {
  const fx: Fx = d.fx;
  const group = d.newGroup();
  const W = fx.halfW;
  const top = fx.topY;
  const k = fx.k;
  const bar = (b: number, fn: () => void): void => d.clock.at(t0 + b * BAR, fn, group);
  const t0 = d.clock.now + audioDelay;

  /** A shell timed to burst exactly on bar `b`. */
  const shell = (b: number, x: number, y: number, col: RGB, fn: (p: Vec3) => void): void => {
    const p = v3(x, y);
    bar(b - 0.42, () => fx.rise(v3(x * 0.8, 0.5), p, 0.42 * BAR, col, () => fn(p), true));
  };
  const peony = (b: number, x: number, y: number, col: RGB, r = 17, n = 190): void => shell(b, x, y, col, (p) => {
    fx.boom(p, 'peony', r / 16, col, 0.7);
    fx.burst(p, 'chrysanthemum', r, n, { life: 2.4, lifeVar: 0.18, size: 0.52, a: col, b: C.gold, trail: 0.42, drag: 1.5, gravity: 3.2 });
  });
  const wil = (b: number, x: number, y: number, col: RGB = C.gold, r = 26, n = 220): void => shell(b, x, y, col, (p) => {
    fx.boom(p, 'willow', r / 20, col, 0.8);
    fx.burst(p, 'willow', r, n, { life: 4.2, lifeVar: 0.25, size: 0.42, a: col, b: C.ember, trail: 1.05, drag: 1, gravity: 4.6, twinkle: 0.55 });
  });
  const fan = (x: number, col: RGB, tilt = 0, h = 24): void => fx.burst(v3(x, 2), 'palm', h, 54, { life: 2, lifeVar: 0.2, size: 0.45, a: col, b: C.gold, trail: 0.4, drag: 1.1, gravity: 7, twinkle: 0.4 }, tilt);
  const show = (b: number, id: string, x: number, y: number): void => bar(b, () => { EFFECTS[id]!(fx, v3(x, y)); d.onFired(id); });
  const words = (b: number, t: string, y: number, h: number, col: (x: number) => RGB, hold: number, n = 0): void => bar(b, () =>
    fx.text(v3(0, y), t, h, (x) => ({ life: hold + 1, lifeVar: 0.08, size: 1, a: scale(col(x), 0.62), b: scale(col(x), 0.42), drag: 6, gravity: 5, hold, twinkle: 0.15 }), { n }));

  world.setParty(0.4);
  // Bars 0-3: night water, one light at a time.
  bar(0, () => world.shot(pose({ x: -13, y: 4, z: 56, lx: 6, ly: 20 }), 3));
  peony(1, W * 0.3, top - 14, C.gold, 13, 120);
  peony(2, -W * 0.35, top - 11, C.ice, 14, 130);
  peony(3, W * 0.05, top - 6, C.pink, 16, 170);
  peony(3.5, W * 0.5, top - 16, C.gold, 12, 110);
  // Bars 4-7: the bridge wakes up. Fans run its length, faster each bar.
  bar(4, () => { world.setParty(1); world.shot(pose({ x: 16, y: 6, z: 60, lx: -6, ly: 22 }), 3); });
  for (let b = 4; b < 8; b++) {
    const n = 4 + (b - 4) * 2;
    for (let i = 0; i < n; i++) bar(b + i / n, () => { const u = i / (n - 1); const x = W * 0.88 * (b % 2 ? 1 - 2 * u : 2 * u - 1); fan(x, [C.blue, C.gold, C.red, C.white][b % 4]!, -x * 0.004); fx.audio.boom('pop', 0.45, x / W); });
    peony(b + 0.5, W * (b % 2 ? 0.4 : -0.4), top - 8, hue(b * 0.17), 16, 170);
  }
  // Bars 8-15: first drop. The nation, the lightning, the Bisaya.
  bar(7.9, () => world.shot(pose({ y: 9, z: 76, ly: 26 }), 0.8));
  show(8, 'pambansang', 0, top - 13);
  wil(9.5, -W * 0.6, top - 8); wil(9.5, W * 0.6, top - 8);
  show(10, 'kidlat', 0, top - 11);
  peony(11, -W * 0.62, top - 13, C.blue); peony(11, W * 0.62, top - 13, C.blue);
  for (let i = 0; i < 4; i++) bar(11.5 + i * 0.125, () => { fan(-W * (0.9 - i * 0.22), C.gold, 0.2); fan(W * (0.9 - i * 0.22), C.gold, -0.2); });
  show(12, 'bisaya', 0, top - 12);
  for (let i = 0; i < 4; i++) peony(13 + i * 0.25, W * (-0.7 + i * 0.46), top - 9 - (i % 2) * 7, hue(i * 0.23), 14, 150);
  wil(14, 0, top - 4, C.silver, 32, 300);
  // Bars 15-17: everything goes quiet, and something swims out of the dark.
  bar(14.6, () => { world.setParty(0.15); world.shot(pose({ x: -8, y: 5, z: 58, lx: 6, ly: 24 }), 2.4); });
  show(18 - 6.2 / BAR, 'dragon', 0, top - 15);
  // Bars 18-22: all of it.
  bar(17.9, () => { world.setParty(1); world.shot(pose({ y: 10, z: 78, ly: 28 }), 0.7); });
  words(18, 'BBOY\nKIDLAT', top - 11, 14, (x) => mix(C.ice, C.gold, x), 2.6, 1250);
  bar(18, () => { const p = v3(0, top - 11); fx.boom(p, 'thunder', 1.9, C.ice, 1.2); fx.shockwave(p, 54, C.blue); fx.shockwave(p, 40, C.gold, 0.4); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) fx.bolt(v3(s * W * (0.35 + i * 0.25), top + 18), v3(s * W * (0.4 + i * 0.22), 14), C.ice, 0.55, 0.6, 2); });
  for (let q = 0; q < 16; q++) {
    const b = 18.75 + q * 0.25; const s = q % 2 ? 1 : -1;
    const x = s * W * (0.3 + 0.55 * d.rng()); const y = top - 3 - d.rng() * 18;
    if (q % 4 === 3) wil(b, x, y, q % 8 === 3 ? C.gold : C.silver, 24, 170);
    else peony(b, x, y, hue(q * 0.137), 15 + (q % 3) * 3, 160);
  }
  for (let b = 19; b < 23; b++) for (let i = 0; i < 7; i++) bar(b + (i % 2) * 0.5, () => fan(W * (-0.9 + i * 0.3), i % 2 ? C.gold : hue(b * 0.21), (3 - i) * -0.06, 28));
  bar(20.5, () => { const p = v3(0, top - 10); fx.boom(p, 'heavy', 1.6, C.purple); fx.burst(p, 'sun', 32, 420, { life: 2.6, size: 0.6, a: C.purple, b: C.gold, trail: 0.4, drag: 1.6, gravity: 1.5 }); });
  bar(21.5, () => { fx.burst(v3(0, top - 10), 'galaxy', 36, 520, (i) => ({ life: 2.6, size: 0.5, a: i % 2 ? C.cyan : C.pink, b: C.white, trail: 0.36, drag: 1.7, spin: 0.7 })); fx.boom(v3(0, top - 10), 'ring', 1.5, C.cyan); });
  for (let i = 0; i < 14; i++) bar(22 + i / 14, () => { const u = i / 13; const x = W * 0.94 * (1 - u); fan(-x, C.white, x * 0.004, 22 + u * 14); fan(x, C.white, -x * 0.004, 22 + u * 14); });
  // Bar 23: one chord, one word.
  bar(23, () => {
    world.shot(pose({ y: 8, z: 82, ly: 27 }), 1.4);
    const p = v3(0, top - 12);
    fx.boom(p, 'heavy', 2, C.gold, 1.4); fx.boom(p, 'thunder', 1.7, C.white, 0.6);
    fx.shockwave(p, 66, C.gold); fx.shockwave(p, 48, C.white, 0.35);
    fx.burst(p, 'willow', 60 * Math.max(k, 0.7), 720, { life: 6.2, lifeVar: 0.25, size: 0.5, a: C.gold, b: C.ember, trail: 1.4, drag: 0.95, gravity: 3.8, twinkle: 0.6 });
    for (let i = 0; i < 9; i++) fan(W * (-0.92 + i * 0.23), i % 2 ? C.red : C.blue, 0, 34);
  });
  words(23.05, '2027', top - 12, 27, (x) => mix(C.gold, C.white, x), 4.4);
  bar(23.9, () => fx.crackle(v3(0, top - 12), 52, 320, C.white));
  bar(24.2, () => { for (let i = 0; i < fx.count(240); i++) fx.host.emit(fx.r(-W, W), fx.r(top, top + 16), -30, 0, -1, 0, { life: 5, lifeVar: 0.3, size: 0.5, a: C.gold, b: C.amber, kind: KIND.spark, twinkle: 1, gravity: 1.2, drag: 0.4 }, fx.r(0, 1.2)); });
  d.clock.at(t0 + FINALE_SECONDS, () => { world.setParty(0); world.shot(HOME, 2.5); onEnd(); }, group);
  return group;
}
