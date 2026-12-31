import type { RGB, Vec3 } from '../engine/particle';
import { v3, type Fx } from './fx';
import { C, mix, scale } from './palette';
import { shapePoints } from './shapes';

/** Redrawn 30 times a second from particles that live a few frames: puppets made of sparks. */
const LIVE = 0.085;

export interface DragonOpts {
  size: number;
  /** Seconds of path the body stretches over. */
  length: number;
  /** Breathes fire from this second on. */
  fireFrom?: number;
  scales?: readonly [RGB, RGB];
  spine?: RGB;
  belly?: RGB;
}

/** A long dragon whose body follows exactly where its head has been. `path` must also answer for t < 0. */
export function flyDragon(fx: Fx, seconds: number, path: (t: number) => Vec3, o: DragonOpts): void {
  const { size, length, fireFrom = Infinity, scales = [C.gold, C.green], spine = C.red, belly = C.amber } = o;
  const head = shapePoints('dragonHead', fx.count(300));
  const g = size / 17;
  fx.animate(seconds, 30, (t) => {
    const c = path(t); const n = path(t + 0.05);
    // Heading left mirrors the head instead of turning it upside down.
    const flip = n.x < c.x ? -1 : 1;
    const a = Math.atan2(n.y - c.y, Math.abs(n.x - c.x) + 1e-4) * 0.8;
    const cs = Math.cos(a); const sn = Math.sin(a);
    for (let i = 0; i < head.count; i++) {
      const x = head.pts[i * 2]! * size; const y = head.pts[i * 2 + 1]! * size;
      fx.host.emit(c.x + (x * cs - y * sn) * flip, c.y + x * sn + y * cs, c.z, 0, 0, 0, { life: LIVE, size: 0.36, a: y > size * 0.12 ? spine : scales[0], drag: 1 });
    }
    const seg = Math.round(74 * Math.max(0.6, fx.host.density));
    for (let j = 1; j < seg; j++) {
      const u = j / seg; const tt = t - 0.14 - u * length;
      const b = path(tt); const b2 = path(tt + 0.04);
      const l = Math.hypot(b2.x - b.x, b2.y - b.y) || 1;
      // Each part of the back decides for itself which way is up, so a turn ripples down the body.
      const up = b2.x < b.x ? -1 : 1;
      const nx = (-(b2.y - b.y) / l) * up; const ny = ((b2.x - b.x) / l) * up;
      const r = 3.7 * g * (1 - u) ** 0.55 * Math.min(1, 0.62 + u * 3);
      const band = Math.sin(j * 1.25 - t * 5);
      for (let q = -2; q <= 2; q++) {
        const f = q / 2;
        const col = q === 2 ? spine : q === -2 ? belly : mix(scales[0], scales[1], band * 0.5 + 0.5);
        fx.host.emit(b.x + nx * r * f, b.y + ny * r * f, b.z, 0, 0, 0, { life: LIVE, size: 0.42 * (1 - u * 0.5), a: scale(col, 0.8), drag: 1 });
      }
      if (j % 4 === 0) fx.line(v3(b.x + nx * r, b.y + ny * r, b.z), v3(b.x + nx * r * 1.9 - ny * 1.4, b.y + ny * r * 1.9 + nx * 1.4, b.z), { life: LIVE, size: 0.3, a: belly });
      if (j % 9 === 0 && fx.rng() < 0.5) fx.host.emit(b.x, b.y, b.z, fx.r(-2, 2), fx.r(-4, 0), 0, { life: 1.4, size: 0.3, a: C.gold, b: C.ember, gravity: 4, twinkle: 0.9, trail: 0.15 });
    }
    if (t > fireFrom) for (let i = 0; i < fx.count(16); i++) {
      const sp = fx.r(24, 52) * g; const aa = a - 0.12 + fx.r(-0.2, 0.2);
      fx.host.emit(c.x + size * 0.46 * cs * flip, c.y + size * 0.46 * sn - 0.5, c.z, Math.cos(aa) * sp * flip, Math.sin(aa) * sp, 0, { life: 0.8, lifeVar: 0.4, size: 0.5, a: scale(C.amber, 0.5), b: C.red, trail: 0.13, drag: 2.2, gravity: -5 });
    }
    if (Math.round(t * 30) % 14 === 0) fx.host.flash(c, C.amber, 0.45, 2);
  });
}

export interface PhoenixPose {
  /** Wing beat, -1 (down) .. 1 (up). */
  beat: number;
  /** 0 folded .. 1 fully spread. */
  spread: number;
  /** 0..1 how much of the bird has appeared, from the heart outwards. */
  grow: number;
}

/**
 * The phoenix. Built like a bird: a wing is shoulder, elbow and wrist; nine long primaries fan
 * from the hand, shorter secondaries hang along the arm; an S-shaped neck, a crest, a beak,
 * and a train of long tail plumes with an eye at each tip. Calls dot() for every spark.
 */
export function phoenix(h: number, t: number, o: PhoenixPose, dot: (x: number, y: number, col: RGB, size: number) => void): void {
  const put = (x: number, y: number, c: RGB, s = 0.4): void => { if (Math.hypot(x, y * 0.8) < o.grow * 0.95) dot(x * h, y * h, c, s); };
  const plume = (x: number, y: number, a: number, len: number, curl: number, n: number, c0: RGB, c1: RGB, s: number): readonly [number, number] => {
    let px = x; let py = y; let q = a;
    for (let i = 0; i < n; i++) { const u = i / n; put(px, py, mix(c0, c1, u), s * (1 - u * 0.45)); q += curl / n; px += (Math.cos(q) * len) / n; py += (Math.sin(q) * len) / n; }
    return [px, py];
  };
  const lift = o.beat;
  for (const s of [-1, 1]) {
    const dir = (a: number): number => (s > 0 ? a : Math.PI - a);
    // The hand trails the arm a little: that lag is what makes it read as a wing beat.
    const a1 = (0.42 + 0.42 * lift) * o.spread - (1 - o.spread) * 0.9;
    const a2 = (0.16 + 0.66 * (lift * 0.8 + 0.2 * Math.sin(t * 1.7))) * o.spread - (1 - o.spread) * 1.3;
    const sx = s * 0.045; const sy = 0.055;
    const ex = sx + Math.cos(dir(a1)) * 0.17; const ey = sy + Math.sin(a1) * 0.17;
    const wx = ex + Math.cos(dir(a2)) * 0.17; const wy = ey + Math.sin(a2) * 0.17;
    for (let i = 0; i <= 10; i++) { const u = i / 10; const j = u * 2; const [x, y] = j < 1 ? [sx + (ex - sx) * j, sy + (ey - sy) * j] : [ex + (wx - ex) * (j - 1), ey + (wy - ey) * (j - 1)]; put(x, y, C.white, 0.52); put(x, y - 0.014, C.gold, 0.46); }
    for (let i = 0; i < 9; i++) { const u = i / 8; const a = a2 + 0.34 - u * (1.25 * o.spread + 0.2); plume(wx, wy, dir(a), 0.31 - 0.10 * u * u, s * -0.34, 13, C.gold, u < 0.35 ? C.amber : C.red, 0.44); }
    for (let i = 0; i < 8; i++) { const u = i / 7; const j = u * 2; const [x, y] = j < 1 ? [sx + (ex - sx) * j, sy + (ey - sy) * j] : [ex + (wx - ex) * (j - 1), ey + (wy - ey) * (j - 1)]; plume(x, y - 0.02, dir((a1 + a2) / 2 - 1.42 + u * 0.36), 0.12 + 0.07 * u, s * -0.18, 6, C.gold, C.amber, 0.38); }
  }
  // Body
  for (let i = 0; i < 46; i++) { const u = i / 45; const w = 0.036 * Math.sin(Math.PI * Math.min(1, u * 1.08 + 0.06)) ** 0.8; const y = 0.09 - u * 0.26; for (const q of [-1, 0, 1]) if (i % 2 === 0 || q) put(q * w, y, q ? C.amber : C.gold, 0.42); }
  // Neck and head look towards where it is going.
  const sway = Math.sin(t * 1.1) * 0.012;
  let hx = 0; let hy = 0.09;
  for (let i = 0; i <= 14; i++) { const u = i / 14; hx = -0.026 * Math.sin(u * 3.4) + u * u * 0.05 + sway * u; hy = 0.09 + u * 0.125; const w = 0.019 * (1 - u * 0.5); put(hx - w, hy, C.gold, 0.4); put(hx + w, hy, C.amber, 0.4); }
  for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; put(hx + 0.012 + Math.cos(a) * 0.021, hy + 0.012 + Math.sin(a) * 0.018, C.gold, 0.42); }
  for (let i = 0; i < 6; i++) { const u = i / 5; put(hx + 0.033 + u * 0.034, hy + 0.014 - u * u * 0.015, C.white, 0.4 - u * 0.12); put(hx + 0.033 + u * 0.022, hy + 0.004, C.amber, 0.3); }
  put(hx + 0.017, hy + 0.017, C.ice, 0.55);
  for (let i = 0; i < 3; i++) { const [x, y] = plume(hx - 0.002, hy + 0.028, 1.75 + i * 0.36, 0.075 - i * 0.008, 0.7, 7, C.gold, C.red, 0.32); put(x, y, C.gold, 0.6); }
  // Tail: seven streamers, longest in the middle, each ending in an eye.
  for (let i = -3; i <= 3; i++) {
    const wave = Math.sin(t * 1.6 + i * 0.8) * 0.16;
    const [x, y] = plume(i * 0.007, -0.16, -Math.PI / 2 + i * 0.17 + wave * 0.35, 0.40 - Math.abs(i) * 0.045, i * 0.16 + wave, 24, C.amber, i % 2 ? C.red : C.gold, 0.42);
    for (let q = 0; q < 6; q++) { const a = (q / 6) * 6.283; put(x + Math.cos(a) * 0.015, y + Math.sin(a) * 0.02, C.gold, 0.36); }
    put(x, y, C.ice, 0.6);
  }
}

/** Draws the phoenix for `seconds`. `at` gives its position, `pose` its posture (u 0..1). */
export function flyPhoenix(fx: Fx, seconds: number, h: number, at: (u: number, t: number) => Vec3, pose: (u: number, t: number) => PhoenixPose, bright = 1, dye: (c: RGB) => RGB = (c) => c): void {
  fx.animate(seconds, 30, (t, u) => {
    const p = at(u, t); let i = 0; const thin = fx.host.density < 0.55 ? 2 : 1;
    phoenix(h, t, pose(u, t), (x, y, c, s) => { if (i++ % thin === 0) fx.host.emit(p.x + x, p.y + y, p.z, 0, 0, 0, { life: LIVE, size: s, a: scale(dye(c), 0.62 * bright), drag: 1 }); });
    // Embers fall from the feathers.
    if (fx.rng() < 0.8) fx.host.emit(p.x + fx.r(-0.42, 0.42) * h, p.y + fx.r(0, 0.22) * h, p.z, fx.r(-1.5, 1.5), fx.r(-3, 0), 0, { life: 2, lifeVar: 0.4, size: 0.26, a: dye(C.gold), b: dye(C.ember), trail: 0.3, gravity: 3, twinkle: 0.9 });
    if (Math.round(t * 30) % 16 === 0) fx.host.flash(p, dye(C.amber), 0.5, 2);
  });
}
