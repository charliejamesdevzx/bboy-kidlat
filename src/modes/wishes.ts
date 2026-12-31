import type { World } from '../engine/world';
import { HOME } from '../engine/world';
import { KIND, type RGB, type Vec3 } from '../engine/particle';
import { v3, type Fx } from '../fireworks/fx';
import { C, mix, scale } from '../fireworks/palette';
import type { Director } from './director';

const TAU = Math.PI * 2;
/** Seconds: the wish rises, becomes a star, the others follow, the star is joined up, quiet. */
export const WISH = { rise: 1, star: 10, others: 9.5, joined: 19, end: 28 } as const;
/** Lanterns that keep the player's company. They are drawn here, not sent by anyone, and the page says so. */
export const COMPANY = 29;

/** Where star i of the finished constellation stands, in units of its radius: a five-pointed parol, its points first. */
export function seat(i: number): readonly [number, number] {
  const n = COMPANY + 1; const u = (i / n) * 10; const k = Math.floor(u); const f = u - k;
  const corner = (j: number): readonly [number, number] => { const a = Math.PI / 2 - (j * TAU) / 10; const l = j % 2 ? 0.44 : 1; return [Math.cos(a) * l, Math.sin(a) * l]; };
  const [ax, ay] = corner(k); const [bx, by] = corner(k + 1);
  return [ax + (bx - ax) * f, ay + (by - ay) * f];
}

/** One paper lantern, drawn fresh each frame: a lit body with darker ribs and a flame that breathes. */
function lantern(fx: Fx, p: Vec3, size: number, t: number, col: RGB): void {
  const life = 0.085; const sway = Math.sin(t * 1.3) * 0.12; const breath = 0.85 + Math.sin(t * 7) * 0.06 + Math.sin(t * 11.3) * 0.04;
  for (let row = 0; row < 7; row++) for (let i = 0; i < 5; i++) {
    const y = row / 6 - 0.5; const x = (i / 4 - 0.5) * (0.62 + row * 0.055);
    const heat = Math.max(0.25, 1 - Math.hypot(x * 1.2, y + 0.25)) * breath;
    fx.host.emit(p.x + (x + y * sway) * size, p.y + y * size * 1.25, p.z, 0, 0, 0, { life, size: size * 0.2, a: scale(mix(col, C.gold, heat * 0.6), 0.28 + heat * 0.42), kind: KIND.square, drag: 1 });
  }
  fx.host.emit(p.x - sway * size * 0.5, p.y - size * 0.55, p.z + 0.2, 0, 0, 0, { life, size: size * 0.42, a: scale(C.champagne, breath), drag: 1 });
}

/**
 * SYMPHONY OF A THOUSAND WISHES. The player's lantern goes up alone, turns into a star, and the
 * lanterns that follow it settle into one parol of light around it.
 */
export function startWish(d: Director, world: World, onEnd: () => void): number {
  const { fx, clock } = d; const group = d.newGroup(); const before = clock.current; clock.current = group;
  const at = (s: number, fn: () => void): void => clock.after(s, fn);
  const { halfW, topY, k } = fx; const r = Math.min(17 * k, halfW * 0.6); const mid = v3(0, topY - r - 1, -30);
  const place = (i: number): Vec3 => { const [x, y] = seat(i); return v3(mid.x + x * r, mid.y + y * r, mid.z); };
  world.setNight(0.6); world.setParty(0.1); world.glow({ neon: 0.35, windows: 0.55 });
  world.shot({ ...HOME, y: 4, z: 58, ly: 15 }, 2.5);
  // Your own.
  const goal = place(0); const secs = WISH.star - WISH.rise;
  at(WISH.rise, () => { fx.audio.signature('lantern', 0); fx.animate(secs, 30, (t, u) => {
    const e = u * u * (3 - 2 * u); const p = v3(Math.sin(t * 0.7) * 1.6 * (1 - e), 5 + (goal.y - 5) * e, -8 + (goal.z + 8) * e);
    lantern(fx, p, 6.4 * k * (1 - e) + 0.9, t, C.amber);
    if (fx.rng() < 0.25) fx.host.emit(p.x + fx.r(-1, 1), p.y - 2, p.z, fx.r(-0.6, 0.6), fx.r(-1.6, -0.4), 0, { life: 1.6, lifeVar: 0.4, size: 0.2, a: C.gold, b: C.ember, twinkle: 0.8, gravity: 1 });
  }); });
  at(5, () => world.shot({ ...HOME, y: 6, z: 72, ly: 25 }, 7));
  at(WISH.star, () => { fx.audio.boom('chime', 1, 0); fx.host.flash(goal, C.gold, 0.5, 1.5); fx.host.emit(goal.x, goal.y, goal.z, 0, 0, 0, { life: WISH.end - WISH.star, size: 2.3, a: C.white, b: C.gold, kind: KIND.spark, twinkle: 0.25, drag: 1 }); fx.burst(goal, 'ring', 7, 40, { life: 1.6, size: 0.28, a: C.champagne, b: C.gold, drag: 2.4, gravity: 0.4 }); });
  // The company.
  for (let i = 1; i <= COMPANY; i++) {
    const start = WISH.others + ((i * 7) % COMPANY) * 0.13; const rise = 5.2; const to = place(i); const from = v3(((((i * 13) % 30) / 15) - 1) * halfW * 0.9, 1.5, -18);
    const col = mix(C.amber, i % 3 ? C.gold : C.rose, 0.35);
    at(start, () => fx.animate(rise, 30, (t, u) => { const e = u * u * (3 - 2 * u); fx.host.emit(from.x + (to.x - from.x) * e + Math.sin(t + i) * 1.2 * (1 - e), from.y + (to.y - from.y) * e, from.z + (to.z - from.z) * e, 0, 0, 0, { life: 0.085, size: 1.7 - e * 0.8, a: scale(col, 0.85), kind: KIND.square, drag: 1 }); }));
    at(start + rise, () => { if (i % 6 === 0) fx.audio.boom('chime', 0.35, fx.pan(to)); fx.host.emit(to.x, to.y, to.z, 0, 0, 0, { life: WISH.end - start - rise, size: 1.05, a: C.white, b: C.gold, kind: KIND.spark, twinkle: 0.35, drag: 1 }); });
  }
  // Joined into one star.
  for (let i = 0; i <= COMPANY; i++) at(WISH.joined + i * 0.07, () => fx.line(place(i), place((i + 1) % (COMPANY + 1)), { life: WISH.end - WISH.joined - i * 0.07, size: 0.17, a: scale(C.gold, 0.7), b: scale(C.amber, 0.35) }));
  at(WISH.joined + 2.2, () => { fx.audio.boom('chime', 0.8, 0); world.setParty(0.35); });
  at(WISH.end - 1.5, () => world.setNight(1));
  at(WISH.end, onEnd);
  clock.current = before;
  return group;
}
