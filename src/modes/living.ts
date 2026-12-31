import type { Bend } from '../engine/field';
import type { RGB, Vec3 } from '../engine/particle';
import type { World } from '../engine/world';
import { star } from '../fireworks/festival';
import { v3 } from '../fireworks/fx';
import { C, hue, mix } from '../fireworks/palette';
import { HANGING, second, type Reaction } from '../fireworks/reactions';
import type { Director } from './director';
import { read, turning, type Pt } from './gesture';

interface Bloom { x: number; y: number; r: number; col: RGB; at: number; touched: number }
interface Stroke { pts: Pt[]; slot: number; spin: boolean; at: number; x: number; y: number; wake: number[] }
export type Act = 'bend' | 'grow' | 'shrink' | 'galaxy' | 'curtain' | 'touch' | 'react';

const TAU = Math.PI * 2;
/** Sparks one gesture may add. Bending itself adds none. */
const MAX_LIVE = 6500;

/**
 * Living Sky: the player plays with fireworks that are already open. Works in screen points, thinks
 * in world units, and never touches the ordinary launch, aim or camera input: App only sends it
 * events while this mode is on.
 */
export class LivingSky {
  private blooms: Bloom[] = [];
  private strokes = new Map<number, Stroke>();
  private pinch: { d: number; slot: number } | null = null;
  private wheel = { slot: -1, grow: 0, at: -9 };
  private keys = { slot: -1, wx: 0, wy: 0, at: -9 };
  private next = 0;
  private turnOf = 0;
  private busyUntil = -1;
  private group: number;
  onAct: (a: Act) => void = () => {};

  constructor(private readonly d: Director, private readonly world: World, private readonly size: () => number) { this.group = d.newGroup(); }

  private get now(): number { return this.d.clock.now; }
  private room(): boolean { return this.world.alive < MAX_LIVE; }
  /** Runs `fn` as part of this mode, so leaving cancels whatever it scheduled. */
  private own(fn: () => void): void { const { clock } = this.d; const was = clock.current; clock.current = this.group; fn(); clock.current = was; }

  /** Keeps something in the air worth touching. Called every frame. */
  tick(): void {
    this.blooms = this.blooms.filter((b) => this.now - b.at < 6);
    if (this.now < this.next || this.now < this.busyUntil || this.strokes.size) return;
    if (this.blooms.length < 2 && this.room()) this.launch();
    this.next = this.now + 2.7;
  }

  launch(at?: Vec3): void {
    const { fx } = this.d; const i = this.turnOf++; const h = HANGING[i % HANGING.length]!;
    // Left, right, middle: never on top of the last one.
    const x = [-0.4, 0.42, 0.02, -0.55, 0.5][i % 5]! * fx.halfW; const p = this.d.clampSpot(at ?? v3(x, fx.topY - 13 - (i % 3) * 4));
    this.own(() => fx.rise(v3(p.x * 0.8, 0.5), p, at ? 0.45 : 0.9, h.col, () => { fx.boom(p, i % 2 ? 'peony' : 'willow', 0.95, h.col, 0.5); h.open(fx, p); this.note(p, h.r, h.col); }));
    this.next = this.now + 2.7;
  }

  /** Remembers an open firework, so it can be found by touch. */
  note(p: Vec3, r: number, col: RGB): void { this.blooms.push({ x: p.x, y: p.y, r: r * this.d.fx.k, col, at: this.now, touched: 0 }); }
  /** Where keyboard and buttons act: the newest open firework, else the middle of the sky. */
  get focus(): { x: number; y: number; r: number; col: RGB } { return this.blooms[this.blooms.length - 1] ?? { x: 0, y: this.d.fx.topY - 14, r: 24 * this.d.fx.k, col: C.gold }; }
  get open(): number { return this.blooms.length; }

  /* ---------- pointer ---------- */
  down(id: number, x: number, y: number): void {
    this.strokes.set(id, { pts: [{ x, y }], slot: -1, spin: false, at: this.now, x: NaN, y: NaN, wake: [] });
    if (this.strokes.size === 2) { const d = this.apart(); this.pinch = { d: Math.max(24, d.d), slot: -1 }; }
  }

  private apart(): { d: number; mid: Vec3; world: number } {
    const [a, b] = [...this.strokes.values()].map((s) => s.pts[s.pts.length - 1]!) as [Pt, Pt];
    const p = this.world.toWorld(a.x, a.y); const q = this.world.toWorld(b.x, b.y);
    return { d: Math.hypot(a.x - b.x, a.y - b.y), mid: v3((p.x + q.x) / 2, (p.y + q.y) / 2), world: Math.hypot(p.x - q.x, p.y - q.y) };
  }

  move(id: number, x: number, y: number): void {
    const s = this.strokes.get(id); if (!s) return;
    const last = s.pts[s.pts.length - 1]; if (!last || Math.hypot(x - last.x, y - last.y) < 3) return;
    s.pts.push({ x, y }); if (s.pts.length > 240) s.pts.splice(1, 1);
    const { field } = this.world; const k = this.d.fx.k;
    if (this.pinch && this.strokes.size >= 2) {
      const { d, mid } = this.apart(); const ratio = d / this.pinch.d;
      this.pinch.slot = field.bend({ x: mid.x, y: mid.y, r: 30 * k, grow: ratio > 1 ? (ratio - 1) * 0.6 : (ratio - 1) * 0.95 }, 0.9, this.pinch.slot);
      return;
    }
    const p = this.world.toWorld(x, y); const back = s.pts[Math.max(0, s.pts.length - 9)]!; const b = this.world.toWorld(back.x, back.y);
    const turn = turning(s.pts, Math.max(5, this.size() * 0.014));
    if (Math.abs(turn) > 3.6) {
      // Going round: the current closes on itself and starts to turn the sky.
      if (!s.spin) { this.settle(s); s.slot = -1; } s.spin = true; const c = this.world.toWorld(...this.middle(s.pts));
      s.slot = field.bend({ x: c.x, y: c.y, r: 24 * k, spin: -turn * 0.4 }, 1.2, s.slot);
    } else {
      // Each stretch of the stroke leaves its own current behind, so a long drag bends the sky along its whole way.
      if (Number.isNaN(s.x) || Math.hypot(p.x - s.x, p.y - s.y) > 17 * k) { s.slot = -1; s.x = p.x; s.y = p.y; }
      s.slot = field.bend({ x: s.x, y: s.y, r: 18 * k, wx: (p.x - b.x) * 1.5, wy: (p.y - b.y) * 1.5 }, 1.5, s.slot); if (!s.wake.includes(s.slot)) s.wake.push(s.slot);
    }
    this.dust(p, turn);
  }
  private middle(pts: readonly Pt[]): [number, number] { return [pts.reduce((s, p) => s + p.x, 0) / pts.length, pts.reduce((s, p) => s + p.y, 0) / pts.length]; }

  /** The stroke turned out to mean something else: its wind must not blow the drawing away. */
  private settle(s: Stroke): void { for (const i of s.wake) this.world.field.release(i); s.wake = []; }

  /** A little light under the finger, so the hand can see what it is drawing. */
  private dust(p: Vec3, turn: number): void { const { fx } = this.d; for (let i = 0; i < 2; i++) fx.host.emit(p.x + fx.r(-0.6, 0.6), p.y + fx.r(-0.6, 0.6), -28, fx.r(-2, 2), fx.r(-2, 1), 0, { life: 0.9, lifeVar: 0.4, size: 0.42, a: Math.abs(turn) > 3.6 ? C.turq : C.champagne, b: C.gold, drag: 1.4, gravity: 2, twinkle: 0.7 }); }

  up(id: number, cancelled = false): void {
    const s = this.strokes.get(id); if (!s) return;
    this.strokes.delete(id);
    if (this.pinch) {
      if (!this.strokes.size) this.pinch = null;
      // The finger left over from a pinch must not count as a new stroke.
      else for (const o of this.strokes.values()) o.pts = [];
      if (s.pts.length) this.onAct('grow');
      return;
    }
    if (cancelled || !s.pts.length) return;
    const g = read(s.pts, this.size()); const at = (p: Pt): Vec3 => this.world.toWorld(p.x, p.y);
    if (g.shape === 'tap') this.touch(at(s.pts[0]!));
    else if (g.shape === 'circle') { const c = at(g.centre); const e = at({ x: g.centre.x + g.radius, y: g.centre.y }); this.galaxy(c, Math.max(14, Math.min(27, 1.25 * Math.hypot(e.x - c.x, e.y - c.y))), g.turn > 0 ? -1 : 1, s.slot); }
    else if (g.shape === 'line') { this.settle(s); this.curtain(at(s.pts[0]!), at(s.pts[s.pts.length - 1]!)); }
    else { this.d.fx.audio.boom('soft', 0.35, 0); this.onAct('bend'); }
  }

  /** Mouse wheel and trackpad pinch. */
  zoom(x: number, y: number, amount: number): void {
    if (this.now - this.wheel.at > 1) this.wheel = { slot: -1, grow: 0, at: 0 };
    this.wheel.grow = Math.max(-0.6, Math.min(1, this.wheel.grow + amount)); this.wheel.at = this.now;
    const p = this.world.toWorld(x, y); this.wheel.slot = this.world.field.bend({ x: p.x, y: p.y, r: 30 * this.d.fx.k, grow: this.wheel.grow }, 0.9, this.wheel.slot);
    this.onAct(amount > 0 ? 'grow' : 'shrink');
  }

  /* ---------- what a hand can do; buttons and keys call these directly ---------- */
  touch(at?: Vec3): void {
    const hit = at ? this.blooms.filter((b) => Math.hypot(b.x - at.x, b.y - at.y) < b.r * 1.05).pop() : this.blooms[this.blooms.length - 1];
    if (!hit || !this.room()) { if (!hit) this.launch(at); return; }
    const n = hit.touched++;
    if (n > 2) { this.launch(at); return; }
    this.own(() => second(this.d.fx, v3(hit.x, hit.y), hit.r / this.d.fx.k, hit.col, n));
    this.onAct('touch');
  }

  /** Arrow keys: a steady wind over the focused firework. */
  wind(dx: number, dy: number): void {
    const f = this.focus; if (this.now - this.keys.at > 0.9) this.keys = { slot: -1, wx: 0, wy: 0, at: 0 };
    const q = this.keys; q.at = this.now; q.wx = Math.max(-20, Math.min(20, q.wx + dx * 6)); q.wy = Math.max(-20, Math.min(20, q.wy + dy * 6));
    q.slot = this.world.field.bend({ x: f.x, y: f.y, r: 24 * this.d.fx.k, wx: q.wx, wy: q.wy }, 0.8, q.slot); this.onAct('bend');
  }
  scale(amount: number): void {
    const f = this.focus; if (this.now - this.wheel.at > 1) this.wheel = { slot: -1, grow: 0, at: 0 };
    const w = this.wheel; w.at = this.now; w.grow = Math.max(-0.6, Math.min(1, w.grow + amount));
    w.slot = this.world.field.bend({ x: f.x, y: f.y, r: 30 * this.d.fx.k, grow: w.grow }, 1.1, w.slot); this.onAct(amount > 0 ? 'grow' : 'shrink');
  }

  /** Spins what is there into arms, and adds a galaxy of its own. */
  galaxy(c: Vec3 | null = null, r = 19, way = 1, slot = -1): void {
    const f = this.focus; const p = c ?? v3(f.x, f.y); const { fx } = this.d; const k = fx.k;
    const goal: Partial<Bend> & { x: number; y: number; r: number } = { x: p.x, y: p.y, r: (r + 6) * k, spin: way * 1.6 };
    this.world.field.bend(goal, 3.6, slot, way * 1.5);
    this.onAct('galaxy');
    if (!this.room()) return;
    this.own(() => {
      fx.audio.boom('chime', 1, fx.pan(p)); fx.host.flash(p, C.violet, 0.6, 1.4);
      const n = fx.count(360); const R = r * (c ? 1 : k);
      for (let i = 0; i < n; i++) {
        const arm = i % 3; const u = Math.sqrt((i + 1) / n); const a = (arm * TAU) / 3 + way * -u * 4.4 + fx.r(-0.16, 0.16); const l = R * (0.1 + 0.95 * u) * fx.r(0.93, 1.07);
        fx.host.emit(p.x, p.y, -30 + fx.r(-2, 2), Math.cos(a) * l * 1.9, Math.sin(a) * l * 1.9 * 0.72, 0, { life: 4.8, lifeVar: 0.12, size: 0.5 - u * 0.2, a: mix(C.white, C.turq, u), m: mix(C.gold, C.violet, u), b: C.purple, trail: 0.28, drag: 1.9, spin: way * (0.75 - u * 0.35), twinkle: 0.35 });
      }
      fx.burst(p, 'chrysanthemum', 3.2, 34, star(C.white, C.gold, { life: 4.6, trail: 0.1, gravity: 0.2, hold: 3 }));
    });
  }

  /** A line of light that pours. */
  curtain(a?: Vec3, b?: Vec3): void {
    const { fx } = this.d; const y = fx.topY - 5 * fx.k; const p = a ?? v3(-fx.halfW * 0.62, y - 4); const q = b ?? v3(fx.halfW * 0.62, y);
    this.onAct('curtain');
    if (!this.room()) return;
    this.own(() => {
      const len = Math.hypot(q.x - p.x, q.y - p.y); const per = Math.max(3, Math.round(Math.min(12, len / 7) * fx.host.density)); const tone = this.turnOf++ * 0.21;
      fx.line(p, q, { life: 3.2, size: 0.5, a: C.champagne, b: C.gold }); fx.audio.boom('willow', 0.8, fx.pan(p));
      fx.animate(3, 40, (_t, t01) => { for (let i = 0; i < per; i++) { const u = fx.rng(); if (u > t01 * 6) continue; const fall = p.y + (q.y - p.y) * u; const c = hue(tone + u * 0.35, 1.25); fx.host.emit(p.x + (q.x - p.x) * u, fall, -30.5, fx.r(-0.4, 0.4), fx.r(-9, -4), 0, { life: Math.max(0.7, Math.min(3.4, 0.5 + fall * 0.052)), lifeVar: 0.15, size: 0.34, a: C.white, m: c, b: mix(c, C.gold, 0.6), trail: 0.8, drag: 0.35, gravity: 17, twinkle: 0.5 }); } });
    });
  }

  /** Two chosen fireworks meet. */
  react(r: Reaction): void {
    if (this.now < this.busyUntil) return;
    this.busyUntil = this.now + r.secs; this.next = this.busyUntil; this.blooms = [];
    this.own(() => { r.run(this.d.fx, this.world); this.d.fx.after(3, () => this.note(v3(0, this.d.fx.topY - 17 * this.d.fx.k), 24, C.gold)); });
    this.onAct('react');
  }
  get reacting(): boolean { return this.now < this.busyUntil; }

  dispose(): void { this.d.clock.cancel(this.group); this.strokes.clear(); this.world.field.clear(); this.world.setParty(0); }
}
