import type { RGB, Style } from '../../engine/particle';
import { dragTravel, gravityDrop, KIND } from '../../engine/particle';
import { BURST_Z } from '../../engine/host';
import { v3 } from '../../fireworks/fx';
import type { Pattern } from '../../fireworks/patterns';
import { C, mix, scale } from '../../fireworks/palette';
import type { Show } from '../show';

/**
 * A sphere of stars seen from the river: a rim of long strands and a looser heart, never two drawn
 * circles. Left and right mirror each other exactly.
 */
const KIKU: Pattern = (i, n) => {
  const rim = Math.round(n * 0.64);
  const [j, m, turn] = i < rim ? [i, rim, 0] : [i - rim, Math.max(1, n - rim), 0.5];
  const a = Math.PI / 2 + ((j + turn) / m) * Math.PI * 2;
  const mirrored = (Math.min(j, m - j - 2 * turn) * 0.618034) % 1;
  const r = i < rim ? 1 - 0.13 * mirrored : 0.22 + 0.62 * mirrored;
  return [Math.cos(a) * r, Math.sin(a) * r, 0];
};

/** Depth: far flowers are smaller and quieter, near ones pass in front of them. */
const FAR = BURST_Z - 48; const NEAR = BURST_Z + 14;

interface Crown { z?: number; size?: number; n?: number; life?: number; heart?: RGB; embers?: number; quiet?: boolean; rise?: number }

/**
 * A THOUSAND FALLING STARS. Gold that is given time: it opens, hangs, and falls the whole way to
 * the river, and nothing else is fired while it does. Silence is part of the drawing.
 */
export function golden(s: Show): void {
  const { fx, k, world } = s;
  const host = fx.host;
  /** A phone held upright has room for fewer, smaller flowers: the dark between them matters more than the count. */
  const slim = s.W < 40;
  /** A point that lands on the same spot of the screen at any depth. */
  const at = (nx: number, ny: number, z = BURST_Z): ReturnType<typeof v3> => { const f = (70 - z) / 100; return v3(s.x(nx) * f, 7 + (s.y(ny) - 7) * f, z); };

  /** Kamuro: long hanging trails that fall to the water, shedding fine embers as they go. */
  const crown = (bar: number, nx: number, ny: number, r: number, o: Crown = {}): void => {
    const { z = BURST_Z, size = 0.8, life = 8.4, embers = 60 } = o;
    const n = (o.n ?? 96) * (slim ? 0.72 : 1); if (slim) r *= 0.78;
    const to = at(nx, ny, z); const far = z < BURST_Z ? 0.72 : 1;
    const rise = o.rise ?? Math.min(1.5, 0.8 + ny * 0.5);
    const st: Style = { life, lifeVar: 0.16, size: z > BURST_Z ? 0.52 : 0.44, a: scale(C.champagne, far), m: scale(C.kin, far * 0.92), b: scale(C.ember, far), trail: 3.1, drag: 1.25, gravity: 5.2, hold: 0.9, twinkle: 0.42 };
    const open = (): void => {
      if (!o.quiet) fx.boom(to, size > 1.15 ? 'heavy' : 'willow', size, C.kin, 0.14);
      fx.burst(to, KIKU, r, n * 1.3, st);
      if (o.heart) fx.burst(to, KIKU, r * 0.3, 30, { life: 3.4, size: 0.5, a: o.heart, b: scale(o.heart, 0.4), trail: 0.3, drag: 1.9, gravity: 2.6, hold: 0.9 });
      // Embers break off along the outer stars' own paths, a little after the star has passed.
      const v = r * fx.k * st.drag!; const m = fx.count(embers);
      for (let i = 0; i < m; i++) {
        const a = Math.PI / 2 + ((i + 0.5) / m) * Math.PI * 2; const t = fx.r(1, life * 0.72); const e = dragTravel(st.drag!, t);
        const x = to.x + Math.cos(a) * v * e; const y = to.y + Math.sin(a) * v * e - gravityDrop(st.gravity!, st.hold!, t);
        if (y > 1) host.emit(x, y, to.z, fx.r(-0.8, 0.8), fx.r(-1.5, 0.2), 0, { life: fx.r(1.4, 3), size: 0.24, a: scale(C.gold, far), b: C.ember, trail: 0.3, drag: 0.6, gravity: 2.6, twinkle: 1 }, t);
      }
    };
    if (bar * s.bar < rise) { s.at(bar, open); return; }
    s.at(bar - rise / s.bar, () => fx.rise(v3(at(nx * 0.94, 0, z).x, 0.5, z), to, rise, scale(C.amber, far * 0.7), open, Math.abs(nx) > 0.01));
  };
  const pair = (bar: number, nx: number, ny: number, r: number, o: Crown = {}): void => { for (const d of [-1, 1]) crown(bar, d * nx, ny, r, { ...o, quiet: o.quiet || d > 0 }); };

  /** One ember coming down in the dark, and the small light it makes when it reaches the river. */
  const ember = (bar: number, nx: number, ny: number, bars: number): void => {
    s.at(bar, () => {
      const p = at(nx, ny); const secs = bars * s.bar;
      host.emit(p.x, p.y, p.z, 0.25, -p.y / secs, 0, { life: secs, lifeVar: 0, size: 0.95, a: C.champagne, b: C.amber, trail: 1.9, drag: 0, twinkle: 0.55 });
      fx.animate(secs, 12, (t) => host.emit(p.x + 0.25 * t, p.y * (1 - t / secs), p.z, fx.r(-0.7, 0.7), fx.r(-0.6, 0.8), 0, { life: fx.r(0.8, 1.8), size: 0.15, a: C.gold, b: C.ember, trail: 0.12, drag: 1, gravity: 2.4, twinkle: 1 }));
      fx.after(secs, () => { for (let i = 0; i < 26; i++) host.emit(p.x + 0.25 * secs, 0.4, p.z, fx.r(-7, 7), fx.r(0.5, 4), fx.r(-4, 4), { life: fx.r(0.5, 1.4), size: 0.2, a: C.gold, b: C.ember, trail: 0.1, drag: 1.6, gravity: 9, twinkle: 0.8 }); fx.audio.boom('chime', 0.5, fx.pan(p)); });
    });
  };
  /** Sparks dying on the water under the fall. */
  const embersOnWater = (bar: number, bars: number, rate: number): void => s.motion(bar, bars, (u) => {
    const n = Math.round(rate * Math.sin(Math.PI * u) + 0.4);
    for (let i = 0; i < n; i++) host.emit(s.x(fx.r(-1.05, 1.05)), 0.35, fx.r(-70, 8), fx.r(-0.4, 0.4), fx.r(0, 0.9), 0, { life: fx.r(0.25, 0.9), size: fx.r(0.2, 0.42), a: C.gold, b: C.ember, kind: KIND.spark, twinkle: 1, drag: 2 });
  }, 20);
  /** Barges answer with slim gold comets. */
  const reeds = (bar: number, n: number, power: number, col: RGB, spread = 0.5, lean = 0.16): void => s.row(bar, n, { n: 3, spread, leanOut: lean, col, col2: C.ember, power, tail: 1.3, life: 2.1, size: 0.34, quiet: true });

  s.at(0, () => { world.setNight(0.3); world.setParty(0.04); });
  s.glow(0, { a: C.amber, b: C.blue, neon: 0.08, windows: 0.22, speed: 0.25 });
  s.cam(0, { y: 4, z: 72, ly: 22 }, 1);

  // 0-3: dark water, and one falling ember.
  ember(0.35, 0.02, 0.98, 3.1);
  s.say(1.2, 'Isang baga. Hintayin mo.');
  s.cam(1.5, { y: 5, z: 78, ly: 24 }, 3);

  // 4-6: the first willows, far off, then nearer.
  crown(4, 0, 0.7, 19, { heart: C.blue });
  pair(5, 0.62, 0.56, 13, { z: FAR, size: 0.6, n: 72, embers: 34 });
  crown(6, 0, 0.86, 24, { size: 1.05, n: 128, heart: C.champagne, life: 9 });

  // 7-8: stillness. The gold finishes falling; only the river answers.
  s.cam(6.8, { y: 3.5, z: 68, ly: 20 }, 2.2);
  embersOnWater(6.6, 2.4, 2);
  s.at(8, () => fx.audio.boom('chime', 0.6, 0));
  for (const d of [-1, 1]) s.shell(8.25, d * 0.34, 0.5, C.blue, (p) => fx.burst(p, KIKU, 7, 44, { life: 2.8, size: 0.36, a: C.ice, b: C.blue, trail: 0.5, drag: 2.4, gravity: 1.6, hold: 1 }), { size: 0.35, boom: 'soft', smoke: 0 });

  // 9-11: layers, left and right, each one nearer and higher than the last.
  s.cam(9, { y: 6, z: 82, ly: 26 }, 2.4);
  s.say(9.2, 'Ginto sa kaliwa, ginto sa kanan.');
  pair(9, 0.78, 0.6, 14, { z: FAR, size: 0.7, n: 72, embers: 36 });
  pair(9.75, 0.5, 0.76, 17, { size: 0.9, n: 90, heart: C.blue });
  pair(10.5, 0.82, 0.52, 14, { z: NEAR, size: 0.7, n: 72 });
  reeds(10.5, 5, 25, C.gold);
  pair(11, 0.26, 0.92, 16, { z: FAR, size: 0.8, n: 80, embers: 40 });
  crown(11.5, 0, 0.66, 22, { size: 1.1, n: 120, heart: C.gold });

  // 12-13: near silence.
  s.cam(12, { y: 4, z: 70, ly: 22 }, 2);
  s.glow(12, { neon: 0.02, windows: 0.12 });
  ember(12.6, -0.12, 0.8, 1.35);

  // 14-15: the barges gather, two to a bar, then four, then one held breath.
  s.cam(14, { y: 6, z: 80, ly: 24 }, 2);
  s.say(14.1, 'Sandali… paparating na.');
  [[14, 5, 20], [14.5, 4, 25], [15, 7, 29], [15.25, 6, 33], [15.5, 9, 37]].forEach(([b, n, p], i) => reeds(b!, n!, p!, mix(C.ember, C.champagne, i / 4), 0.35, i % 2 ? -0.14 : 0.14));

  // 16: the sky falls in gold. Centre first, then outwards and deeper, and it keeps falling to the end.
  s.cam(15.7, { y: 8, z: 92, ly: 26 }, 0.9);
  s.glow(16, { a: C.gold, b: C.amber, neon: 0.35, windows: 0.4 });
  crown(16, 0, 0.78, 31, { size: 1.9, n: 170, life: 12.5, embers: 140, heart: C.white, rise: 1.6 });
  pair(16.12, slim ? 0.66 : 0.5, slim ? 0.56 : 0.7, 23, { size: 1, n: 112, life: 11.5, rise: 1.4 });
  if (!slim) pair(16.25, 0.92, 0.6, 20, { size: 0.9, n: 90, life: 11, rise: 1.3 });
  pair(16.5, slim ? 0.6 : 0.27, slim ? 0.96 : 1.0, 19, { z: FAR, size: 0.75, n: 90, life: 11, embers: 40, quiet: true });
  if (!slim) pair(16.75, 0.72, 0.94, 19, { z: FAR, size: 0.75, n: 82, life: 10.5, embers: 40, quiet: true });
  pair(17.25, 0.66, slim ? 0.3 : 0.46, 14, { z: NEAR, size: 0.6, n: 68, life: 8.5, embers: 40 });
  crown(17.5, 0, slim ? 0.99 : 0.9, 27, { size: 1.05, n: 130, life: 9.6, embers: 100 });
  s.say(16.6, 'Isang libong bituing nahuhulog.');
  embersOnWater(17, 3, 7);
  s.cam(17.6, { y: 5, z: 78, ly: 23 }, 2.4);
  // The last drops, thin and slow, from across the whole sky.
  s.motion(17.8, 1.4, (u) => { if (fx.rng() > 1 - u * 0.5) return; const p = at(fx.r(-1, 1), fx.r(0.6, 1.05), fx.r(FAR, NEAR)); host.emit(p.x, p.y, p.z, fx.r(-0.3, 0.3), fx.r(-3, -1), 0, { life: fx.r(2.5, 4.5), size: 0.3, a: scale(C.champagne, 0.8), b: C.ember, trail: 1.5, drag: 0.15, gravity: 1.6 * k, twinkle: 0.9 }); }, 14);
  ember(18.7, 0.0, 0.5, 1.25);
}
