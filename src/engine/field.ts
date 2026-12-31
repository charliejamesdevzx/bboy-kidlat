import type { Vec3 } from './particle';

/** How many places in the sky can be bent at once. */
export const MAX_BENDS = 4;

export interface Bend {
  x: number; y: number;
  /** How far the influence reaches, world units. */
  r: number;
  /** Wind: how far sparks at the centre are carried. Tails lag behind heads, so trails curve. */
  wx: number; wy: number;
  /** Added size: -0.6 squeezes to under half, 1 doubles. */
  grow: number;
  /** Radians at the centre, less further out: a disc twists into spiral arms. */
  spin: number;
}
interface Slot { now: Bend; goal: Bend; until: number; spinRate: number; fade: number }

const zero = (): Bend => ({ x: 0, y: 0, r: 0, wx: 0, wy: 0, grow: 0, spin: 0 });
const LIMIT = { wind: 34, grow: [-0.62, 1.1], spin: 9 } as const;
const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));

/**
 * Bends the sky without touching a single particle. Sparks follow a closed-form path; the vertex
 * shader passes the result through these few lenses, so one gesture moves thousands of sparks for
 * the price of a dozen uniforms. `warp` is the CPU mirror of WARP in shaders.ts.
 */
export class Field {
  /** Uniform data: [x, y, r, 0] and [wx, wy, grow, spin] per slot. */
  readonly a = new Float32Array(MAX_BENDS * 4);
  readonly b = new Float32Array(MAX_BENDS * 4);
  count = 0;
  private slots: Slot[] = Array.from({ length: MAX_BENDS }, () => ({ now: zero(), goal: zero(), until: -1, spinRate: 0, fade: 1.2 }));
  private time = 0;

  /**
   * Eases a slot towards `goal` and keeps it for `hold` seconds before letting go.
   * Returns the slot, to be passed back in while the same gesture continues.
   */
  bend(goal: Partial<Bend> & { x: number; y: number; r: number }, hold = 0.6, slot = -1, spinRate = 0): number {
    let i = slot;
    if (i < 0) { i = 0; for (let j = 1; j < MAX_BENDS; j++) if (this.slots[j]!.until < this.slots[i]!.until) i = j; }
    const s = this.slots[i]!;
    if (slot < 0 || s.now.r === 0) s.now = { ...zero(), x: goal.x, y: goal.y, r: goal.r };
    s.goal = { x: goal.x, y: goal.y, r: Math.max(1, goal.r), wx: clamp(goal.wx ?? 0, -LIMIT.wind, LIMIT.wind), wy: clamp(goal.wy ?? 0, -LIMIT.wind, LIMIT.wind), grow: clamp(goal.grow ?? 0, LIMIT.grow[0], LIMIT.grow[1]), spin: clamp(goal.spin ?? 0, -LIMIT.spin, LIMIT.spin) };
    s.until = this.time + hold; s.spinRate = spinRate; s.fade = 1.2;
    return i;
  }
  /** Lets go of a bend early and quickly. */
  release(slot: number): void { const s = this.slots[slot]; if (s) { s.until = Math.min(s.until, this.time); s.fade = 0.22; } }

  update(dt: number): void {
    this.time += dt;
    this.count = 0;
    this.slots.forEach((s, i) => {
      const { now, goal } = s;
      if (this.time > s.until) { goal.wx = goal.wy = goal.grow = goal.spin = 0; s.spinRate = 0; }
      else if (s.spinRate) goal.spin = clamp(goal.spin + s.spinRate * dt, -LIMIT.spin, LIMIT.spin);
      const k = 1 - Math.exp(-dt * (this.time > s.until ? 1 / s.fade : 7));
      for (const q of ['x', 'y', 'r', 'wx', 'wy', 'grow', 'spin'] as const) now[q] += (goal[q] - now[q]) * k;
      const idle = this.time > s.until && Math.abs(now.wx) + Math.abs(now.wy) < 0.05 && Math.abs(now.grow) < 0.004 && Math.abs(now.spin) < 0.01;
      if (idle) { now.r = 0; now.wx = now.wy = now.grow = now.spin = 0; }
      const o = i * 4;
      this.a[o] = now.x; this.a[o + 1] = now.y; this.a[o + 2] = now.r;
      this.b[o] = now.wx; this.b[o + 1] = now.wy; this.b[o + 2] = now.grow; this.b[o + 3] = now.spin;
      if (now.r > 0) this.count = i + 1;
    });
  }

  /** Moves `p` (a spark `t` seconds old) the way the shader would. */
  warp(p: Vec3, t: number): Vec3 {
    for (let i = 0; i < this.count; i++) {
      const o = i * 4; const r = this.a[o + 2]!; if (r <= 0) continue;
      const dx = p.x - this.a[o]!; const dy = p.y - this.a[o + 1]!;
      const f = Math.exp(-(dx * dx + dy * dy) / (r * r));
      const g = 1 + this.b[o + 2]! * f; const an = this.b[o + 3]! * f; const c = Math.cos(an); const s = Math.sin(an);
      const lag = t / (t + 0.9);
      p.x = this.a[o]! + (dx * c - dy * s) * g + this.b[o]! * f * lag;
      p.y = this.a[o + 1]! + (dx * s + dy * c) * g + this.b[o + 1]! * f * lag;
    }
    return p;
  }

  clear(): void { for (const s of this.slots) { s.now = zero(); s.goal = zero(); s.until = -1; s.spinRate = 0; } this.a.fill(0); this.b.fill(0); this.count = 0; }
}
