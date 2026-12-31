import type { RGB, Vec3 } from '../../engine/particle';
import { flyDragon } from '../../fireworks/creatures';
import { FESTIVAL_EFFECTS } from '../../fireworks/festival';
import { v3 } from '../../fireworks/fx';
import { C, hue, mix, scale } from '../../fireworks/palette';
import { HANGING } from '../../fireworks/reactions';
import { ANCHORS, SKYLINES } from '../skylines';
import { star, weep, type Show } from '../show';
import { ASUL, BERDE, GINTO, PULA, flagWings, parolShell, sun, threeStars } from './home';

const WARM: RGB = [1.25, 1.12, 0.9];

/** Perfect rings, one inside the other, with dark between them. */
function rings(s: Show, bar: number, nx: number, ny: number, r: number, cols: readonly (readonly [RGB, RGB])[], life = 3): void {
  s.bloom(bar, nx, ny, cols.map(([a, b], i) => ({ r: r * (1 - i / (cols.length + 0.35)), n: Math.round(52 * (1 - (i * 0.6) / cols.length)), a: WARM, b, pattern: 'ring' as const, delay: i * 0.07, o: { m: a, life, trail: 0.55, size: 0.42, hold: 0.9, gravity: 1.4 } })), { size: r / 20, boom: 'ring' });
}

/**
 * BEST OF BBOY KIDLAT: the whole thing in 45 seconds. Six scenes, each with one idea and a hush
 * before it; the third belongs to whoever is watching.
 */
export function best(s: Show): void {
  const { fx, k, world } = s; const narrow = s.W < 40;

  // 1. A river in Japan. One flower, alone; then two; then the gold comes down.
  s.at(0, () => world.setParty(0.2)); s.glow(0, { neon: 0.25, windows: 0.4, speed: 0.4 });
  s.cam(0, { y: 5, z: 68, ly: 25 }, 3);
  s.say(0.25, 'Japan. Shhh… isa muna.');
  const big = Math.min(27, (s.W * 0.86) / k);
  rings(s, 0.75, 0, 0.72, big, [[C.kin, C.gold], [C.rose, C.red], [C.ice, C.blue], [C.gold, C.green]], 3.4);
  for (const x of [-1, 1]) rings(s, 2, x * 0.56, 0.62, Math.min(17, big * 0.72), [[C.violet, C.ice], [C.gold, C.rose]], 2.4);
  s.cam(2.4, { y: 7, z: 80, ly: 25 }, 1.4);
  for (const [x, y, d] of [[0, 0.86, 0], [-0.46, 0.76, 0.16], [0.46, 0.76, 0.16], [-0.88, 0.62, 0.32], [0.88, 0.62, 0.32]] as const) s.bloom(2.9 + d, x, y, [{ r: x ? 22 : 28, n: x ? 110 : 160, a: C.kin, look: 'weep', o: { life: 3.6, trail: 2.1 } }], { size: x ? 0.8 : 1.3 });

  // 2. The great harbour: the bridge burns, pours, and something swims through it.
  s.travel(4, SKYLINES.sydney); s.at(4, () => world.setParty(0.6));
  s.glow(4, { a: C.gold, b: C.turq, neon: 1, windows: 0.8, speed: 1.6 });
  s.cam(3.9, { x: -7, y: 5, z: 76, ly: 23 }, 0.6); s.cam(4.5, { x: 7, y: 7, z: 84, ly: 24 }, 2.4);
  s.say(4.15, 'Sydney. Bukas ang gripo ng tulay.');
  const arch = Object.entries(ANCHORS.sydney).filter(([n]) => /^arch\d/.test(n)).map(([, a]) => a).sort((a, b) => a[0] - b[0]);
  arch.forEach((a, i) => { for (const b of [4.15 + Math.abs(i - (arch.length - 1) / 2) * 0.07, 5.5 + i * 0.05]) s.at(b, () => s.fan(s.spot(a), { n: 5, spread: 0.85, lean: a[0] * 0.024, power: 26, col: b < 5 ? C.gold : C.turq, col2: C.ice, life: 1.7, quiet: i % 3 > 0 })); });
  s.curtain(4.6, 1.9, -30 * k, 30 * k, () => 8.7 * k, C.gold, 9);
  for (const [b, x] of [[4.75, -0.8], [5, 0.8], [5.25, -0.62], [5.5, 0.62]] as const) s.bloom(b, x, 0.7 + (b % 0.5) * 0.3, [{ r: 17, n: 120, a: WARM, b: C.blue, o: { m: x < 0 ? C.turq : C.gold } }], { size: 0.8 });
  s.at(5, () => { const secs = 1.75 * s.bar; const size = 14 * Math.max(0.62, k); flyDragon(fx, secs, (t) => { const u = t / secs; return v3(-s.W * 1.3 + u * s.W * 2.8, s.y(0.5) + Math.sin(t * 2.1) * 6 * k, -30 + Math.cos(t * 1.4) * 5); }, { size, length: 1.3, scales: [C.gold, C.red], spine: C.amber, belly: C.gold }); });
  s.row(6, narrow ? 5 : 8, { n: 5, spread: 0.7, col: C.gold, col2: C.red, power: 38, leanOut: 0.2 });

  // 3. Hush. Flowers that hang and wait; the sky is yours. Left alone, a slow wind plays with them instead.
  s.travel(7, null); s.at(7, () => { world.setParty(0.1); s.d.onInvite(true); });
  s.cam(6.9, { y: 6, z: 72, ly: 24 }, 1);
  s.say(7.05, 'Ikaw naman! Igalaw ang langit.');
  ([[7.35, -0.42, 0], [8.05, 0.42, 1], [8.95, 0, 2]] as const).forEach(([b, x, q]) => {
    const h = HANGING[q]!;
    s.shell(b, x, 0.68, h.col, (p) => { fx.boom(p, q ? 'peony' : 'willow', 0.8, h.col, 0.4); h.open(fx, p); s.d.onOpen(p, h.r, h.col); });
  });
  s.motion(8.3, 1, (u) => { if (u < 0.02 && !world.field.count) { world.field.bend({ x: s.x(-0.4), y: s.y(0.68), r: 24 * k, wx: 13, wy: 7 }, 1.6); world.field.bend({ x: s.x(0.42), y: s.y(0.68), r: 24 * k, wx: -10, wy: 9 }, 1.6); } });
  s.at(9.5, () => { if (!world.field.count) world.field.bend({ x: 0, y: s.y(0.68), r: 30 * k, spin: 1.5, grow: 0.3 }, 1.4, -1, 1.4); });
  s.at(10.45, () => s.d.onInvite(false));

  // 4. Midnight falls in.
  s.at(10.5, () => { world.setParty(0.2); FESTIVAL_EFFECTS.singularity!(fx, s.p(0, 0.62)); });
  s.glow(10.5, { neon: 0.4 });
  s.cam(10.6, { y: 5, z: 64, ly: 25 }, 2); s.cam(12.2, { y: 6, z: 78, ly: 26 }, 1);
  s.at(13.3, () => world.setParty(0.7));

  // 5. Out the other side: city after city, each with one shout of its own colour.
  const leap = (bar: number, art: Parameters<Show['travel']>[1], a: RGB, b: RGB, open: () => void): void => { s.travel(bar, art); s.glow(bar, { a, b, neon: 1, windows: 0.8, speed: 2.6 }); s.at(bar + 0.03, () => { fx.shockwave(v3(0, s.y(0.45)), 60, a, 0.35); open(); }); };
  s.cam(14, { y: 6, z: 82, ly: 26 }, 0.5); s.cam(14.6, { y: 6, z: 70, ly: 25 }, 1.6);
  leap(14.25, SKYLINES.paris, C.champagne, C.rose, () => { const p = s.spot(ANCHORS.paris.top!); fx.boom(p, 'heavy', 1, C.gold, 0.3); fx.burst(p, 'chrysanthemum', 19, 150, star(C.gold, C.rose, { life: 1.7 })); for (const x of [-0.6, 0.6]) fx.shape(s.p(x, 0.6), 'heart', 11, 120, { life: 1.6, size: 0.5, a: C.rose, b: C.red, drag: 5, hold: 1 }); });
  leap(15, SKYLINES.taipei, C.turq, C.violet, () => { const tower = Object.values(ANCHORS.taipei).filter(([x, y]) => Math.abs(x) < 9 && y > 5); for (const a of tower) for (const side of [-1, 1]) s.fan(s.spot(a), { n: 4, spread: 0.6, lean: side * 1.1, power: 29, col: C.turq, col2: C.violet, life: 1.5, quiet: true }); fx.audio.boom('heavy', 1.2, 0); });
  leap(15.7, SKYLINES.rio, C.green, C.gold, () => { fx.audio.boom('heavy', 1.2, 0); for (let i = 0; i < 8; i++) s.fan(v3(s.x((i / 7) * 1.9 - 0.95), 0.6), { n: 5, spread: 0.8, power: 38, col: hue(i / 8, 1.35), col2: C.gold, life: 1.6, quiet: true }); s.senrin(s.p(0, 0.72), 26, 9, 12, (i) => hue(i * 0.17, 1.3), 5, 0.4); });

  // 6. Home. Parols, sun and three stars, the flag as wings, then midnight.
  s.travel(16.4, null); s.at(16.4, () => world.setParty(0.8)); s.cam(16.3, { y: 6, z: 76, ly: 25 }, 1);
  s.say(16.5, 'Uwi na tayo. Cebu!');
  const lamp = Math.min(11, (s.W * 0.22) / k);
  parolShell(s, 16.6, -0.62, 0.62, lamp, PULA, 2.4); parolShell(s, 16.8, 0.62, 0.62, lamp, ASUL, 2.4);
  parolShell(s, 17.05, -0.36, 0.88, lamp * 0.8, BERDE, 2); parolShell(s, 17.05, 0.36, 0.88, lamp * 0.8, GINTO, 2);
  const mid = (): Vec3 => v3(0, s.y(0.5)); const r = Math.min(14 * k, s.W * 0.36);
  sun(s, 17, 1.75, mid, r); threeStars(s, 17.35, 1.35, mid, r * 1.5, 6);
  flagWings(s, 17.5, 32, 3); flagWings(s, 18, 37, 5); flagWings(s, 18.4, 42, 6);
  s.cam(18.4, { y: 7, z: 84, ly: 26 }, 0.8);
  s.at(18.75, () => world.setParty(0.1));
  s.at(19, () => {
    world.setParty(1); fx.boom(v3(0, s.y(0.75)), 'heavy', 1.9, C.gold, 0.6); fx.shockwave(v3(0, s.y(0.6)), 70, C.gold, 0.3);
    for (const [x, y, rad] of [[-0.78, 0.72, 24], [0.78, 0.72, 24], [-0.4, 0.98, 21], [0.4, 0.98, 21]] as const) fx.burst(s.p(x, narrow ? y + 0.12 : y), 'chrysanthemum', rad, 170, weep(C.kin, { life: 5.4, trail: 2, gravity: 3.6 }));
  });
  s.words(19, '2027', 0.58, 25, (x, y) => scale(mix(C.amber, C.gold, y), 0.62 + 0.06 * x), 1.7, { n: 560 });
  s.row(19.05, narrow ? 5 : 9, { n: 5, spread: 0.8, leanOut: 0.2, col: C.gold, power: 27 });
  s.say(19.4, 'BBOY KIDLAT 2027. Padayon!');
  s.lanterns(19.2, 1.4, 18);
}
