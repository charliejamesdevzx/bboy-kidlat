import type { RGB, Style } from '../../engine/particle';
import { KIND } from '../../engine/particle';
import { BURST_Z } from '../../engine/host';
import type { CosmosState } from '../../engine/world';
import { flyPhoenix, type PhoenixPose } from '../../fireworks/creatures';
import { v3 } from '../../fireworks/fx';
import { C, mix, scale } from '../../fireworks/palette';
import { HEART, planetAt, skyPoint } from '../../scene/cosmos';
import { star, weep, type Show } from '../show';

/** Little pictures for the stars, in boxes one unit tall. */
const PAROL: readonly (readonly [number, number])[] = Array.from({ length: 10 }, (_, i) => { const a = Math.PI / 2 + (i / 10) * Math.PI * 2; const r = i % 2 ? 0.21 : 0.5; return [Math.cos(a) * r, Math.sin(a) * r] as const; });
const BANGKA = [[-0.9, 0], [-0.45, -0.22], [0.45, -0.22], [0.9, 0], [0, 0], [0, 0.55], [0.46, 0.06]] as const;
const IBON = [[-0.85, 0.3], [-0.4, 0.05], [0, -0.1], [0.4, 0.05], [0.85, 0.3], [0, 0.22], [0, -0.45]] as const;
const loop = (n: number): (readonly [number, number])[] => Array.from({ length: n }, (_, i) => [i, (i + 1) % n] as const);

/**
 * SYMPHONY OF THE COSMOS. Cebu goes quiet, the stars come to one place, a door opens there and we go
 * through it; planets, orbits, a bird of fire, one held breath, and everything comes down as gold dust
 * over home.
 */
export function universe(s: Show): void {
  const { fx, k, world } = s;
  const host = fx.host;
  const sky: CosmosState = { portal: 0, galaxy: 0, planets: 0, gold: 0 };
  const push = (): void => world.setCosmos?.(sky);
  /** Carries one part of the sky to a new value. The world eases it too, more slowly under reduced motion. */
  const ramp = (bar: number, bars: number, key: keyof CosmosState, to: number): void => {
    let from = 0;
    s.at(bar, () => { from = sky[key]; });
    s.motion(bar, bars, (u) => { sky[key] = from + (to - from) * u * u * (3 - 2 * u); push(); });
    s.at(bar + bars, () => { sky[key] = to; push(); });
  };
  const heart = (): ReturnType<typeof v3> => { const p = skyPoint(0, HEART, s.W, fx.topY); return v3(p.x, p.y); };
  const planet = (i: number): { x: number; y: number; r: number } => planetAt(i, s.W, fx.topY);

  // 0-2: the city lowers its voice.
  s.at(0, () => { world.setNight(0.3); world.setParty(0); push(); });
  s.glow(0, { a: C.ice, b: C.violet, neon: 0.04, windows: 0.16, speed: 0.25 });
  s.cam(0, { y: 5, z: 70, ly: 24 }, 1);
  s.say(0.6, 'Shhh… tahimik muna ang Cebu.');
  s.glow(2, { neon: 0, windows: 0.05 });
  s.at(1.2, () => { const p = s.p(0, 0.92); host.emit(p.x, p.y, p.z, 0, 0, 0, { life: 6 * s.bar, size: 1.5, a: C.white, b: C.ice, kind: KIND.spark, twinkle: 0.4 }); fx.audio.boom('chime', 0.5, 0); });

  // 3-5: stars leave their places and gather above the city.
  s.cam(3, { y: 6, z: 74, ly: 27 }, 3);
  s.say(3.2, 'Nagtitipon ang mga bituin.');
  s.motion(2.8, 3, (u) => {
    const c = heart(); const n = fx.count(2 + u * 5);
    for (let i = 0; i < n; i++) {
      const a = fx.r(0, Math.PI * 2); const far = fx.r(0.75, 1.35); const lands = fx.r(2, 15) * k;
      const from = v3(c.x + Math.cos(a) * s.W * far, c.y + Math.sin(a) * fx.topY * 0.6 * far, c.z + fx.r(-4, 4));
      const drag = 0.75; const tx = c.x + Math.cos(a + 1.3) * lands - from.x; const ty = c.y + Math.sin(a + 1.3) * lands * 0.8 - from.y;
      host.emit(from.x, from.y, from.z, tx * drag, ty * drag, 0, { life: fx.r(3, 5), size: fx.r(0.22, 0.5), a: mix(C.ice, C.white, fx.rng()), b: C.champagne, trail: 0.55, drag, twinkle: 0.6 });
    }
  }, 14);
  ramp(3.2, 2.8, 'galaxy', 0.14);

  // 6-7: the door opens.
  ramp(6, 1.7, 'portal', 1);
  s.cam(6, { y: 7, z: 62, ly: 29 }, 2);
  s.at(6, () => { fx.audio.boom('ring', 1, 0); fx.audio.signature('portal', 0); host.flash(heart(), C.violet, 0.8, 1.5); });
  s.say(6.3, 'Bumubukas ang langit.');
  s.motion(6.2, 1.8, (u) => {
    const c = heart(); const R = u * 0.33 * Math.max(s.W, fx.topY * 0.8);
    for (let i = 0; i < fx.count(5); i++) {
      // Thrown off the lip, curling the way the portal turns.
      const a = fx.r(0, Math.PI * 2); const v = fx.r(5, 16) * k;
      host.emit(c.x + Math.cos(a) * R, c.y + (Math.sin(a) * R) / 1.1, c.z, Math.cos(a + 1.25) * v, Math.sin(a + 1.25) * v, 0, { life: fx.r(0.8, 1.6), size: 0.3, a: i % 2 ? C.gold : C.cyan, b: C.violet, trail: 0.5, drag: 1.4, twinkle: 0.5 });
    }
  }, 22);

  // 8: through it.
  ramp(7.85, 1.15, 'galaxy', 1);
  s.cam(7.8, { y: 8, z: 48, ly: 33 }, 0.9);
  s.at(8, () => { const c = heart(); fx.boom(c, 'heavy', 1.2, C.violet, 0); fx.shockwave(c, 56 * k, C.ice); fx.shockwave(c, 30 * k, C.gold);
    for (let i = 0; i < fx.count(150); i++) { const a = fx.r(0, Math.PI * 2); const v = fx.r(24, 80) * k; host.emit(c.x, c.y, c.z, Math.cos(a) * v, Math.sin(a) * v, fx.r(-4, 22), { life: fx.r(0.9, 1.8), size: 0.3, a: C.white, b: C.ice, trail: 0.3, drag: 0.8 }, fx.r(0, 0.5)); }
  });
  s.at(9.2, () => { sky.portal = 0; push(); });
  s.cam(9, { y: 7, z: 70, ly: 26 }, 2.4);

  // 9-12: worlds, and the shapes people would draw between them.
  ramp(9, 2.2, 'planets', 1);
  s.say(9.4, 'Nasa loob na tayo ng uniberso.');
  s.constellation(10, () => s.p(0.04, 0.9), 15, PAROL, loop(10), C.gold, 3);
  s.constellation(10.75, () => s.p(-0.52, 0.22), 13, BANGKA, [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0], [4, 5], [5, 6], [6, 4]], C.turq, 2.5);
  s.constellation(11.5, () => s.p(0.34, 0.5), 14, IBON, [[0, 1], [1, 2], [2, 3], [3, 4], [1, 5], [5, 3], [2, 6]], C.rose, 2);
  for (const [b, x, y, a] of [[11, -0.9, 0.36, C.violet], [12, 0.92, 0.56, C.cyan], [12.5, -0.08, 0.3, C.champagne]] as const)
    s.bloom(b, x, y, [{ r: 9, n: 56, a: C.white, b: a, pattern: 'ring', o: { m: a, trail: 0.4, size: 0.42, life: 2.6, gravity: 0.3 } }], { size: 0.45, boom: 'soft', smoke: 0 });

  // 13-16: fireworks in orbit. Comets circle each world, passing in front of it and vanishing behind.
  const orbit = (i: number, bar: number, bars: number, col: RGB, turns: number, phase: number, tilt: number): void => s.motion(bar, bars, (u) => {
    const p = planet(i); const ct = Math.cos(tilt); const st = Math.sin(tilt); const swell = Math.min(1, u * 6, (1 - u) * 8 + 0.3);
    // Several points a frame, each born where the comet was, so the tail is an unbroken arc.
    for (let j = 0; j < 4; j++) {
      const a = phase + Math.sign(turns) * (u * Math.abs(turns) + (j / 4) * (Math.abs(turns) / (bars * s.bar * 30))) * Math.PI * 2;
      const x = Math.cos(a) * p.r * 2.45 * swell; const y = Math.sin(a) * p.r * 0.85 * swell; const rx = x * ct - y * st; const ry = x * st + y * ct;
      if (Math.sin(a) > 0 && rx * rx + ry * ry < p.r * p.r * 1.05) continue;
      host.emit(p.x + rx, p.y + ry, BURST_Z + 0.5, 0, 0, 0, { life: 1, lifeVar: 0.1, size: 0.52, a: scale(col, 0.95), b: scale(col, 0.3), drag: 1 }, (j / 4) / 30);
    }
  });
  ([[0, C.gold, 2.5, -0.36], [1, C.cyan, -3, 0.3], [2, C.rose, 3.5, -0.2], [3, C.violet, -3.5, 0.5]] as const).forEach(([i, col, turns, tilt]) => {
    orbit(i, 13 + i * 0.25, 4.2 - i * 0.25, col, turns, i * 1.7, tilt);
    orbit(i, 13.5 + i * 0.25, 3.7 - i * 0.25, mix(col, C.white, 0.6), turns, i * 1.7 + Math.PI, tilt);
  });
  s.glow(13, { neon: 0 });
  const nova = (bar: number, nx: number, ny: number, r: number, a: RGB, b: RGB, size = 0.75): void => s.bloom(bar, nx, ny, [
    { r, n: 34, a, b, pattern: 'ring', o: { life: 2.9, trail: 0.22, size: 0.5, gravity: 0.6, hold: 1 } },
    { r: r * 0.58, n: 18, a, b, look: 'dot', pattern: 'ring', delay: s.bar / 8, o: { gravity: 0.6, size: 0.5 } },
    { r: r * 0.24, n: 14, a: C.champagne, b: a, look: 'dot', delay: s.bar / 4, o: { gravity: 0.6 } },
  ], { size, boom: 'peony', smoke: 0 });
  nova(13, 0, 0.56, 19, C.violet, C.blue, 0.9);
  nova(14, -0.8, 0.32, 13, C.turq, C.blue); nova(14.25, 0.86, 0.6, 13, C.rose, C.violet);
  nova(15, -0.16, 0.66, 17, C.gold, C.red, 0.9);
  for (const [i, d] of [0, 1, 0, 1, 0, 1].entries()) nova(15.5 + i * 0.25, (d ? 1 : -1) * (0.86 - i * 0.1), 0.45 + (i % 3) * 0.2, 9 + i, i % 2 ? C.cyan : C.pink, C.violet, 0.45);

  // 17-19: the bird crosses between the worlds, one wingbeat to the bar.
  s.say(17.2, 'Ayun… ang phoenix!');
  s.cam(17, { y: 7, z: 76, ly: 26 }, 2);
  s.at(17, () => {
    const secs = 3.05 * s.bar; const h = Math.min(56 * k, s.W * 1.15);
    const phase = (t: number): number => (t / s.bar) * Math.PI * 2;
    const path = (u: number, t: number): ReturnType<typeof v3> => v3((u * 2 - 1) * (s.W * 0.92 + h * 0.3), s.y(0.46) + Math.sin(u * Math.PI) * 9 * k - Math.cos(phase(t) - 0.7) * 1.5 * k, BURST_Z + 3);
    const pose = (u: number, t: number): PhoenixPose => ({ grow: Math.min(1.2, 0.2 + u * 5), spread: Math.min(1, 0.4 + u * 3), beat: Math.cos(phase(t)) * 0.9 + 0.08 });
    fx.audio.boom('chime', 1, -0.6);
    flyPhoenix(fx, secs, h, path, pose, 1.05); fx.audio.signature('phoenix', 0);
    // Its wake is stardust that stays where it was shed.
    fx.animate(secs, 20, (t, u) => { const p = path(u, t); for (let i = 0; i < fx.count(5); i++) host.emit(p.x - h * fx.r(0.05, 0.3), p.y + h * fx.r(-0.3, 0.12), p.z - 1, fx.r(-3, 0), fx.r(-1.4, 1.4), 0, { life: fx.r(1, 2.4), size: 0.24, a: i % 2 ? C.gold : C.violet, b: C.blue, trail: 0.2, drag: 0.8, twinkle: 1 }); });
  });

  // 20: everything holds still; light draws back to one point.
  s.cam(20, { y: 6, z: 66, ly: 27 }, 1.2);
  s.at(20.12, () => {
    const c = heart(); const secs = 0.86 * s.bar; const n = fx.count(130); const R = Math.min(52 * k, Math.max(s.W, 40));
    for (let i = 0; i < n; i++) { const a = i * 2.39996; const r = R * (0.72 + 0.28 * ((i % 5) / 4)); host.emit(c.x + Math.cos(a) * r, c.y + Math.sin(a) * r, c.z, (-Math.cos(a) * r) / secs, (-Math.sin(a) * r) / secs, 0, { life: secs, lifeVar: 0, size: 0.3, a: C.ice, b: C.white, trail: 0.22, drag: 0, twinkle: 0.3 }); }
    host.emit(c.x, c.y, c.z, 0, 0, 0, { life: secs, lifeVar: 0, size: 1.6, a: C.white, b: C.champagne, kind: KIND.spark, twinkle: 0.5 });
  });

  // 21: the universe breaks open. Five rings from one centre, a sixteenth apart, then the crowns.
  s.at(21, () => {
    const c = heart(); const beat = s.bar / 16;
    fx.boom(c, 'heavy', 1.95, C.champagne, 0); fx.shockwave(c, 70 * k, C.ice, 0.22);
    ([[C.gold, C.red, 36], [C.rose, C.violet, 28], [C.cyan, C.blue, 20], [C.gold, C.amber, 12.5], [C.turq, C.blue, 6]] as const).forEach(([a, b, r], i) =>
      fx.after((4 - i) * beat, () => fx.burst(c, 'ring', Math.min(r, (s.W * 0.95) / k), 22 + r * 2.2, star(a, b, { life: 13 * beat, lifeVar: 0, trail: 0.16, drag: 3, gravity: 0.8, hold: 1.2, size: 0.58 }))));
    // Spokes of long light between the rings, so it reads as one great flower.
    fx.after(2 * beat, () => fx.burst(c, 'ring', Math.min(46, (s.W * 1.15) / k), 28, star(C.champagne, C.ember, { life: 3.4, lifeVar: 0, trail: 0.5, drag: 2.2, gravity: 1.6, hold: 1, size: 0.4, twinkle: 0.6 })));
  });
  nova(21.25, -0.68, 0.84, 15, C.gold, C.red, 1); nova(21.25, 0.68, 0.84, 15, C.gold, C.red, 1);
  nova(21.5, -0.82, 0.38, 13, C.cyan, C.blue, 0.8); nova(21.5, 0.82, 0.38, 13, C.rose, C.violet, 0.8);
  for (const d of [-1, 1]) s.bloom(21.75, d * 0.36, 0.94, [{ r: 21, n: 92, a: C.champagne, look: 'weep', o: { m: C.kin, life: 6, trail: 2.2 } }], { size: 0.9, boom: 'willow', smoke: 0 });
  s.at(21.75, () => { const c = heart(); fx.burst(c, 'chrysanthemum', 30, 140, weep(C.champagne, { m: C.kin, life: 6.5, trail: 2, gravity: 3 })); });

  // 22: it all turns to gold dust, and behind the dust is home.
  ramp(21.8, 0.8, 'gold', 1);
  ramp(22.15, 0.9, 'planets', 0);
  ramp(22.3, 1.25, 'galaxy', 0);
  s.motion(22, 1.8, (u) => {
    for (let i = 0; i < fx.count(9 * (1 - u * 0.7)); i++) { const p = s.p(fx.r(-1.05, 1.05), fx.r(0.1, 1.15)); host.emit(p.x, p.y, p.z + fx.r(-30, 20), fx.r(-0.8, 0.8), fx.r(-4, -1), 0, { life: fx.r(2, 4), size: fx.r(0.18, 0.34), a: C.gold, b: C.ember, trail: 0.12, drag: 0.3, gravity: 1.2, twinkle: 1 } satisfies Style); }
  }, 16);
  s.say(22.3, 'Gintong alabok…');
  s.cam(22.4, { y: 7, z: 70, ly: 24 }, 1.4);
  s.at(22.6, () => { world.setNight(0.75); world.setParty(0.6); });
  s.glow(22.8, { a: C.gold, b: C.turq, neon: 0.9, windows: 0.9, speed: 1 });
  s.words(23, '2027', 0.62, 25, (x, y) => scale(mix(C.amber, C.gold, y), 0.6 + 0.08 * x), 1.6, { n: 560 });
  s.say(23.2, 'Balik Cebu. Bagong uniberso, bagong taon!');
  s.row(23, s.W < 40 ? 4 : 8, { n: 3, spread: 0.55, col: C.gold, col2: C.ember, power: 24, leanOut: 0.14, size: 0.36 });
  ramp(23.7, 1.1, 'gold', 0);
  s.lanterns(23.5, 1, 14);
  s.at(24.9, () => { world.setCosmos?.(null); world.setParty(0.2); });
}
