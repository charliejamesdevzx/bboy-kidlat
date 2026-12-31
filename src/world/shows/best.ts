import type { RGB, Vec3 } from '../../engine/particle';
import { flyPhoenix } from '../../fireworks/creatures';
import { v3 } from '../../fireworks/fx';
import { C, mix, scale } from '../../fireworks/palette';
import { DroneSwarm } from '../../scene/swarm';
import { ANCHORS, SKYLINES } from '../skylines';
import { star, weep, type Show } from '../show';
import { ASUL, BERDE, GINTO, PULA, flagWings, parolShell, sun, threeStars } from './home';

const WARM: RGB = [1.25, 1.12, 0.9];

/** Perfect rings, one inside the other, with dark between them. */
function rings(s: Show, bar: number, nx: number, ny: number, r: number, cols: readonly (readonly [RGB, RGB])[], life = 3): void {
  s.bloom(bar, nx, ny, cols.map(([a, b], i) => ({ r: r * (1 - i / (cols.length + 0.35)), n: Math.round(52 * (1 - (i * 0.6) / cols.length)), a: WARM, b, pattern: 'ring' as const, delay: i * 0.07, o: { m: a, life, trail: 0.55, size: 0.42, hold: 0.9, gravity: 1.4 } })), { size: r / 20, boom: 'ring' });
}

/**
 * BEST OF BBOY KIDLAT: 56 seconds, from the Cebu waterfront round the world, through the sky and home.
 * Every scene has one idea. It opens on its strongest picture, because the first five seconds decide.
 */
export function best(s: Show): void {
  const { fx, k, world } = s; const narrow = s.W < 40;
  const lamp = Math.min(11, (s.W * 0.22) / k);

  // 0-1. Cebu, already alight: gold over the bridge, a parol on either side.
  s.at(0, () => { world.setParty(0.6); world.setNight(0.6); }); s.glow(0, { a: C.gold, b: C.blue, neon: 1, windows: 0.9, speed: 1 });
  s.cam(0, { y: 4, z: 60, ly: 20 }, 0.1); s.cam(0.15, { y: 6, z: 74, ly: 25 }, 2);
  s.at(0.02, () => { const p = v3(0, s.y(0.74)); fx.boom(p, 'heavy', 1.4, C.gold, 0.3); fx.burst(p, 'chrysanthemum', Math.min(30, (s.W * 0.8) / k), 260, weep(C.kin, { life: 4.6, trail: 1.9, gravity: 3 })); fx.burst(p, 'ring', 13, 60, star(C.ice, C.blue, { life: 2.2 })); });
  s.lanterns(0, 1.8, 14);
  parolShell(s, 0.75, -0.6, 0.5, lamp, PULA, 2.2); parolShell(s, 1, 0.6, 0.5, lamp, ASUL, 2.2);
  s.say(0.2, 'BBOY KIDLAT 2027');

  // 2-3. Omagari: perfect rings, a colour to each.
  s.travel(2, SKYLINES.hanabi); s.at(2, () => { world.setParty(0.2); world.setNight(0.5); }); s.glow(2, { a: C.ice, b: C.rose, neon: 0.3, windows: 0.4, speed: 0.4 });
  s.cam(1.95, { y: 6, z: 74, ly: 27 }, 0.6);
  const big = Math.min(27, (s.W * 0.86) / k);
  rings(s, 2.5, 0, 0.74, big, [[C.kin, C.gold], [C.rose, C.red], [C.ice, C.blue], [C.gold, C.green]], 2.8);
  for (const x of [-1, 1]) rings(s, 3.25, x * 0.58, 0.6, Math.min(16, big * 0.7), [[C.violet, C.ice], [C.gold, C.rose]], 2);

  // 4-5. Golden Heaven: the whole width falls at once.
  s.at(4, () => world.setNight(0.4));
  s.cam(3.9, { y: 7, z: 82, ly: 26 }, 1.6);
  for (const [x, y, d] of [[0, 0.88, 0], [-0.46, 0.78, 0.12], [0.46, 0.78, 0.12], [-0.88, 0.62, 0.24], [0.88, 0.62, 0.24]] as const) s.bloom(4.1 + d, x, y, [{ r: x ? 23 : 30, n: x ? 110 : 170, a: C.kin, look: 'weep', o: { life: 4.2, trail: 2, gravity: 3.8 } }], { size: x ? 0.8 : 1.3 });

  // 6-7. Sydney: the arch burns and pours.
  s.travel(6, SKYLINES.sydney); s.at(6, () => { world.setParty(0.7); world.setNight(0.6); });
  s.glow(6, { a: C.gold, b: C.turq, neon: 1, windows: 0.8, speed: 1.6 });
  s.cam(5.95, { x: -6, y: 5, z: 76, ly: 23 }, 0.3); s.cam(6.3, { x: 5, y: 7, z: 82, ly: 24 }, 1.6);
  const arch = Object.entries(ANCHORS.sydney).filter(([n]) => /^arch\d/.test(n)).map(([, a]) => a).sort((a, b) => a[0] - b[0]);
  arch.forEach((a, i) => { for (const b of [6.1 + Math.abs(i - (arch.length - 1) / 2) * 0.06, 7.1 + i * 0.04]) s.at(b, () => s.fan(s.spot(a), { n: 5, spread: 0.85, lean: a[0] * 0.024, power: 26, col: b < 7 ? C.gold : C.turq, col2: C.white, life: 1.5, quiet: i % 3 > 0 })); });
  s.curtain(6.5, 1.4, -30 * k, 30 * k, () => 8.7 * k, C.gold, 9);
  s.row(7.5, narrow ? 5 : 8, { n: 5, spread: 0.7, col: C.blue, col2: C.ice, power: 38, leanOut: 0.2 });

  // 8. Dubai climbs. 9. Paris answers.
  s.travel(8, SKYLINES.dubai); s.glow(8, { a: C.gold, b: C.ice, neon: 1, windows: 0.8, speed: 2.4 }); s.cam(7.95, { y: 9, z: 72, ly: 28 }, 0.8);
  const spire = Object.values(ANCHORS.dubai).filter(([x, y]) => Math.abs(x) < 9 && y > 5).sort((a, b) => a[1] - b[1]);
  spire.forEach((a, i) => s.at(8.05 + (i / spire.length) * 0.45, () => { const p = s.spot(a); for (const side of a[0] === 0 ? [-1, 1] : [Math.sign(a[0])]) s.fan(p, { n: 4, spread: 0.7, lean: side * 1.05, power: 25, col: i % 2 ? C.ice : C.gold, life: 1.4, quiet: i % 3 > 0 }); }));
  s.at(8.5, () => { const p = s.spot(ANCHORS.dubai.top!); fx.boom(p, 'peony', 1.1, C.gold, 0.3); fx.burst(p, 'chrysanthemum', 22, 190, star(C.gold, C.ice, { life: 1.6 })); });
  s.travel(9, SKYLINES.paris); s.glow(9, { a: C.champagne, b: C.gold, neon: 1, windows: 0.5, speed: 0.6 }); s.cam(8.95, { y: 6, z: 66, ly: 25 }, 1);
  s.at(9.1, () => { const p = v3(0, s.y(0.74)); fx.boom(p, 'soft', 1.1, C.rose, 0.3); fx.shape(p, 'heart', 19, 300, { life: 2.6, size: 0.5, a: C.rose, b: C.champagne, drag: 5, hold: 1.4, gravity: 0.5, twinkle: 0.2 }); });
  for (const x of [-1, 1]) s.bloom(9.4, x * 0.64, 0.5, [{ r: 13, n: 110, a: C.champagne, b: C.rose }], { size: 0.6, boom: 'soft' });

  // 10-12. Hundreds of lights draw a whale, then the jeepney home.
  s.travel(10, null); s.at(10, () => { world.setNight(0.3); world.setParty(0.4); }); s.glow(10, { neon: 0.4, windows: 0.5 });
  s.cam(9.95, { y: 7, z: 73, ly: 24 }, 1);
  s.say(10.15, 'Drone Symphony. Tingala!');
  if (world.setSwarm) {
    const lights = new DroneSwarm(world.density < 0.45 ? 300 : narrow ? 420 : 600);
    s.at(9.98, () => { world.setSwarm?.(lights); lights.form('carpet'); });
    s.at(10.05, () => lights.form('whale', 0.8 * s.bar)); s.at(11.45, () => lights.form('jeepney', 0.6 * s.bar));
    s.at(12.72, () => lights.fade(0.3 * s.bar)); s.at(13.05, () => world.setSwarm?.(null));
  } else for (const x of [-0.6, 0, 0.6]) s.bloom(10.5 + x, x, 0.6, [{ r: 14, n: 90, a: C.ice, b: C.blue }], { size: 0.7 });
  for (const [b, x] of [[11, -1], [11.25, 1], [12.1, -1], [12.3, 1]] as const) s.at(b, () => s.fan(v3(s.x(x * 0.92), 0.6), { n: 5, spread: 0.8, power: 15, col: C.turq, col2: C.gold }));

  // 13-16. The sky opens; a phoenix comes out of it.
  s.at(12.9, () => fx.audio.signature('portal', 0));
  s.motion(12.9, 5, (u) => { const b = u * 5; world.setCosmos?.({ portal: b < 1.4 ? Math.min(1, b / 1.05) : 0, galaxy: Math.min(1, Math.max(0, b - 0.7) / 0.6) * Math.min(1, Math.max(0, 5 - b) / 0.45), planets: Math.min(1, Math.max(0, b - 1.2) / 0.5) * Math.min(1, Math.max(0, 5 - b) / 0.45), gold: Math.max(0, b - 4.3) / 0.7 }); }, 20);
  s.at(17.92, () => world.setCosmos?.(null));
  s.cam(12.9, { y: 7, z: 60, ly: 29 }, 1.1); s.cam(14, { y: 7, z: 72, ly: 26 }, 1.4);
  s.say(13.2, 'Bumubukas ang langit.');
  s.at(14, () => { const c = v3(0, s.y(0.6), -30); fx.boom(c, 'heavy', 1.2, C.violet, 0.2); fx.shockwave(c, 56 * k, C.ice); });
  s.at(14.6, () => {
    const secs = 2.2 * s.bar; fx.audio.signature('phoenix', 0);
    flyPhoenix(fx, secs, 32 * Math.max(0.62, k), (u) => v3(Math.sin(u * 4.4) * s.W * 0.34, s.y(0.16 + u * 0.44), -30 + u * 8), (u, t) => ({ grow: Math.min(1.2, u * 5), spread: Math.min(1, 0.25 + u * 2.6), beat: Math.sin(t * 3.4) * 0.85 + 0.1 }), 1.05);
  });
  for (const [b, x, y] of [[15.25, -0.72, 0.55], [15.5, 0.72, 0.55], [16, -0.6, 0.92], [16.25, 0.6, 0.92]] as const) s.bloom(b, x, y, [{ r: 15, n: 100, a: C.violet, b: C.ice }, { r: 6, n: 32, a: C.white, look: 'dot' }], { size: 0.8 });

  // 17. Held breath. 18-20. Home: parols, the sun, three stars.
  s.at(18, () => { world.setNight(0.6); world.setParty(0.7); }); s.glow(18, { a: C.gold, b: C.blue, neon: 0.9, windows: 0.9, speed: 1 });
  s.cam(17.6, { y: 6, z: 74, ly: 25 }, 1);
  s.say(18.05, 'Uwi na tayo. Pilipinas!');
  parolShell(s, 18.1, -0.64, 0.5, lamp, PULA, 2.6); parolShell(s, 18.3, 0.64, 0.5, lamp, ASUL, 2.6);
  parolShell(s, 19.4, -0.62, 0.86, lamp * 0.85, BERDE, 2.4); parolShell(s, 19.6, 0.62, 0.86, lamp * 0.85, GINTO, 2.4);
  const mid = (): Vec3 => v3(0, s.y(0.55)); const r = Math.min(14 * k, s.W * 0.36);
  sun(s, 18.5, 3.9, mid, r); threeStars(s, 19, 3.4, mid, r * 1.5, 6);

  // 21-22. The flag's colours climb from either bank; the last beat is dark.
  flagWings(s, 20.75, 30, 3); flagWings(s, 21.25, 35, 4); flagWings(s, 21.75, 40, 5); flagWings(s, 22.15, 43, 6);
  s.wave(21.5, 0.8, 7, 0, { n: 3, spread: 0.4, power: 38, col: C.gold });
  s.cam(22, { y: 7, z: 84, ly: 26 }, 0.9);
  s.at(22.72, () => { world.setParty(0.1); world.glow({ neon: 0.1, windows: 0.2 }); });

  // 23. Midnight. 24-25. Padayon.
  s.at(23, () => {
    world.setParty(1); world.glow({ a: C.gold, b: C.champagne, neon: 1, windows: 1, speed: 1 });
    fx.boom(v3(0, s.y(0.75)), 'heavy', 2, C.gold, 0.5); fx.shockwave(v3(0, s.y(0.6)), 70, C.gold, 0.3);
    for (const [x, y, rad] of [[-0.78, 0.72, 24], [0.78, 0.72, 24], [-0.4, 0.98, 21], [0.4, 0.98, 21]] as const) fx.burst(s.p(x, narrow ? y + 0.12 : y), 'chrysanthemum', rad, 170, weep(C.kin, { life: 5.4, trail: 2, gravity: 3.6 }));
  });
  s.words(23, '2027', 0.56, 25, (x, y) => scale(mix(C.amber, C.gold, y), 0.62 + 0.06 * x), 1.6, { n: 560 });
  s.row(23.05, narrow ? 5 : 9, { n: 5, spread: 0.8, leanOut: 0.2, col: C.gold, power: 27 });
  s.lanterns(23.6, 2.2, 34); s.cam(24, { y: 5, z: 68, ly: 22 }, 1.8);
  s.at(24, () => world.setNight(0.9));
  s.say(23.4, 'Bagong taon. Bagong pag-asa.'); s.say(24.6, 'Padayon lang.');
}
