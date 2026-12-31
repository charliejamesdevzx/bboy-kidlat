import { Field } from './field';
import { BURST_Z } from './host';
import { ParticlePool, STRIDE, positionAt, unpackKind, type RGB, type Style, type Vec3 } from './particle';
import { createRng } from './rng';
import { paint } from '../world/venue-paint';
import type { EnvArt } from '../world/pen';
import type { Swarm } from '../scene/swarm';
import { easeCosmos, HEART, planetAt, skyPoint } from '../scene/cosmos';
import { HOME, type CosmosState, type Tier, type VisualPrefs, type World } from './world';

const CAP = 2600;
const css = (r: number, g: number, b: number, a: number): string => {
  const f = (v: number): number => Math.round(Math.min(1, Math.max(0, v)) ** 0.4545 * 255);
  return `rgba(${f(r)},${f(g)},${f(b)},${a.toFixed(3)})`;
};

/** Lightweight Canvas 2D world for browsers without WebGL. Runs the very same fireworks. */
export class Fallback2D implements World {
  readonly kind = 'canvas2d' as const;
  readonly tier: Tier = 'low';
  readonly field = new Field();
  private exposure = 1;
  halfW = 50; topY = 48; density = 0.32;
  private g: CanvasRenderingContext2D;
  private pool = new ParticlePool(CAP);
  private bg: HTMLCanvasElement | null = null;
  private art: EnvArt | null = null;
  private w = 1; private h = 1; private f = 1;
  private swarm: Swarm | null = null;
  private cosmos: CosmosState = { portal: 0, galaxy: 0, planets: 0, gold: 0 };
  private cosmosGoal: CosmosState | null = null;
  private haze = 0; private glowCol: RGB = [0, 0, 0]; private strength = 1; private still = false;
  private readonly pitch = Math.atan2(HOME.ly - HOME.y, HOME.z - HOME.lz);

  constructor(readonly canvas: HTMLCanvasElement, private readonly now: () => number) {
    this.g = canvas.getContext('2d')!;
    this.resize();
  }

  get alive(): number { return this.pool.countAlive(this.now()); }

  emit(ox: number, oy: number, oz: number, vx: number, vy: number, vz: number, s: Style, delay = 0): void { this.pool.push(ox, oy, oz, vx, vy, vz, s, this.now() + delay); }
  flash(_p: Vec3, c: RGB, power: number): void { this.haze = Math.min(0.5, Math.max(this.haze, power * 0.22 * this.strength)); this.glowCol = c; }
  smoke(): void { /* left out on the light renderer */ }
  shake(): void { /* no camera here */ }
  glitch(): void { /* no post-processing here */ }
  shot(): void { /* fixed camera */ }
  setParty(): void { /* no bridge lights here */ }
  setCosmos(c: CosmosState | null): void { this.cosmosGoal = c ? { ...c } : null; }
  setVenue(art: EnvArt | null): void { this.cosmosGoal = null; this.setSwarm(null); this.art = art; this.bg = this.paintBackdrop(); }
  glow(): void { /* windows stay as painted */ }
  setSwarm(s: Swarm | null): void { if (s !== this.swarm) { this.swarm?.dispose(); this.swarm = s; } }
  /** The backdrop is painted once; 1 means a show is over, so its sky and lights come down. */
  setNight(sky: number): void { if (sky >= 1) { this.cosmosGoal = null; this.setSwarm(null); } }
  setExposure(): void { /* trails are fixed here */ }
  setCamera(exposure: number): void { this.exposure = exposure; }
  setQuality(): void { /* one level */ }
  setPrefs(p: VisualPrefs): void { this.density = 0.32 * p.density; this.still = p.reduceMotion; this.strength = p.reduceFlash ? 0.25 : 1; }

  private project(x: number, y: number, z: number): [number, number, number] {
    const dy = y - HOME.y; const dz = HOME.z - z;
    const c = Math.cos(this.pitch); const s = Math.sin(this.pitch);
    const depth = Math.max(1, dz * c + dy * s);
    const k = this.f / depth;
    return [this.w / 2 + x * k, this.h / 2 - (dy * c - dz * s) * k, k];
  }

  resize(): void {
    this.w = this.canvas.width = Math.max(1, this.canvas.clientWidth);
    this.h = this.canvas.height = Math.max(1, this.canvas.clientHeight);
    const fov = this.w / this.h < 0.85 ? 62 : 50;
    const t = Math.tan((fov * Math.PI) / 360);
    this.f = this.h / 2 / t;
    this.halfW = (100 * t * this.w) / this.h;
    this.topY = Math.min(58, HOME.ly + 100 * t - 13);
    this.bg = this.paintBackdrop();
  }

  private paintBackdrop(): HTMLCanvasElement {
    const c = document.createElement('canvas'); c.width = this.w; c.height = this.h;
    const g = c.getContext('2d')!; const r = createRng(4);
    const hy = this.project(0, 0, -400)[1];
    const sky = g.createLinearGradient(0, 0, 0, hy);
    sky.addColorStop(0, '#070b1e'); sky.addColorStop(0.7, '#151a3c'); sky.addColorStop(1, '#4a2c42');
    g.fillStyle = sky; g.fillRect(0, 0, this.w, hy);
    for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(220,230,255,${0.2 + r() * 0.6})`; g.fillRect(r() * this.w, r() * hy * 0.8, 1.4, 1.4); }
    g.fillStyle = '#f3e6bf'; g.beginPath(); g.arc(this.w * 0.22, this.h * 0.2, Math.min(this.w, this.h) * 0.03, 0, 7); g.fill();
    g.fillStyle = '#0e1330'; g.beginPath(); g.moveTo(0, hy);
    for (let x = 0; x <= this.w; x += 8) g.lineTo(x, hy - this.h * (0.09 + 0.035 * Math.sin(x * 0.008) + 0.02 * Math.sin(x * 0.021)));
    g.lineTo(this.w, hy); g.fill();
    if (this.art) this.paintVenue(g, this.art);
    else for (let x = 0; x < this.w;) {
      const bw = 14 + r() * 26; const bh = this.h * (0.03 + r() ** 2 * 0.17);
      g.fillStyle = '#080c20'; g.fillRect(x, hy - bh, bw, bh);
      for (let y = hy - bh + 4; y < hy - 4; y += 6) for (let q = x + 3; q < x + bw - 3; q += 5) if (r() > 0.6) { g.fillStyle = r() > 0.2 ? 'rgba(255,190,100,.75)' : 'rgba(160,200,255,.75)'; g.fillRect(q, y, 2, 3); }
      x += bw + r() * 6;
    }
    const sea = g.createLinearGradient(0, hy, 0, this.h); sea.addColorStop(0, '#2a2038'); sea.addColorStop(0.3, '#0a1024'); sea.addColorStop(1, '#04060f');
    g.fillStyle = sea; g.fillRect(0, hy, this.w, this.h - hy);
    return c;
  }

  /** Turns the skyline map into plain colour once; the light renderer has no shaders to do it live. */
  private paintVenue(g: CanvasRenderingContext2D, art: EnvArt): void {
    const k = Math.min(1.12, Math.max(0.68, this.halfW / 58));
    for (const [draw, half, high, z, s] of [[(p: Parameters<EnvArt['far']>[0]) => art.far(p), 220, 55, -165, 1], [(p: Parameters<EnvArt['near']>[0]) => art.near(p), 64, 64, BURST_Z, k]] as const) {
      const c = paint(draw, 1024, (1024 * high) / (2 * half), half, high, z === BURST_Z ? 11 : 12);
      const q = c.getContext('2d'); if (!q) return;
      const im = q.getImageData(0, 0, c.width, c.height); const d = im.data;
      for (let i = 0; i < d.length; i += 4) { const r = d[i]!; const w = d[i + 1]!; const n = d[i + 2]!; d[i] = Math.min(255, 12 + r * 0.12 + w * 0.9 + n * 0.5); d[i + 1] = Math.min(255, 14 + r * 0.13 + w * 0.65 + n * 0.62); d[i + 2] = Math.min(255, 30 + r * 0.2 + w * 0.35 + n * 0.9); }
      q.putImageData(im, 0, 0);
      const [x0, y0] = this.project(-half * s, high * s, z); const [x1, y1] = this.project(half * s, 0, z);
      g.drawImage(c, x0, y0, x1 - x0, y1 - y0);
    }
  }

  frame(_real: number, dt: number): void {
    const g = this.g; const now = this.now(); const d = this.pool.data;
    g.globalCompositeOperation = 'source-over';
    if (this.bg) g.drawImage(this.bg, 0, 0);
    if (easeCosmos(this.cosmos, this.cosmosGoal, dt, this.still)) this.drawCosmos();
    g.globalCompositeOperation = 'lighter';
    this.haze *= Math.exp(-dt * 2.4); this.field.update(dt);
    if (this.haze > 0.01) { g.fillStyle = css(this.glowCol[0] * 0.3, this.glowCol[1] * 0.3, this.glowCol[2] * 0.3, this.haze); g.fillRect(0, 0, this.w, this.h); }
    const a: Vec3 = { x: 0, y: 0, z: 0 }; const b: Vec3 = { x: 0, y: 0, z: 0 };
    const hy = this.project(0, 0, BURST_Z)[1];
    for (let i = 0; i < this.pool.used; i++) {
      const o = i * STRIDE; const t = now - d[o + 3]!; const life = d[o + 7]!;
      if (t < 0 || t > life) continue;
      const age = t / life; const fade = Math.min(1, (1 - age) * 1.7);
      const seg = d[o + 16]! < 0;
      positionAt(d, i, t, a);
      if (seg) { b.x = a.x + d[o + 4]!; b.y = a.y + d[o + 5]!; b.z = a.z + d[o + 6]!; } else positionAt(d, i, Math.max(0, t - Math.max(0.03, d[o + 15]! * 0.7)), b);
      if (this.field.count) { this.field.warp(a, t); this.field.warp(b, Math.max(0, t - 0.1)); }
      const [x, y, k] = this.project(a.x, a.y, a.z); const [x2, y2] = this.project(b.x, b.y, b.z);
      const mid = age > 0.2 && age < 0.62 ? unpackKind(d[o + 22]!).m : null;
      const m = (q: number): number => (mid ? mid[q]! : d[o + 8 + q]! + (d[o + 12 + q]! - d[o + 8 + q]!) * age) * this.exposure;
      g.strokeStyle = css(m(0), m(1), m(2), fade);
      g.lineWidth = Math.max(1.3, d[o + 11]! * k * 0.9); g.lineCap = 'round';
      g.beginPath(); g.moveTo(x, y); g.lineTo(x2 + 0.01, y2); g.stroke();
      if (i % 3 === 0 && y < hy) { g.strokeStyle = css(m(0), m(1), m(2), fade * 0.18); const ry = hy + (hy - y) * 0.4; g.beginPath(); g.moveTo(x, ry); g.lineTo(x, ry + 9); g.stroke(); }
    }
    this.drawSwarm(dt);
  }

  /** The universe without shaders: a deep gradient, fixed stars, a ring for the portal and four round planets. */
  private drawCosmos(): void {
    const g = this.g; const { portal, galaxy, planets } = this.cosmos;
    const c = skyPoint(0, HEART, this.halfW, this.topY); const [cx, cy] = this.project(c.x, c.y, BURST_Z);
    const sea = this.project(0, 0, -165)[1]; const R = Math.max(this.w, this.h);
    if (galaxy > 0) {
      const fill = g.createRadialGradient(cx, cy, 0, cx, cy, R * 0.75);
      fill.addColorStop(0, '#6a4a5e'); fill.addColorStop(0.18, '#251f56'); fill.addColorStop(0.55, '#0a0d2a'); fill.addColorStop(1, '#02030b');
      g.globalAlpha = galaxy; g.fillStyle = fill; g.fillRect(0, 0, this.w, sea);
      const r = createRng(7); g.fillStyle = '#dfe6ff';
      for (let i = 0; i < 220; i++) g.fillRect(r() * this.w, r() * sea, 1 + r(), 1 + r());
    }
    if (portal > 0 && galaxy < 0.9) {
      g.globalAlpha = portal * (1 - galaxy); g.lineWidth = 6; g.strokeStyle = '#e6b35a';
      g.beginPath(); g.arc(cx, cy, portal * R * 0.16, 0, 7); g.stroke();
    }
    ['#b89260', '#3f86a8', '#8a8a98', '#a2525c'].forEach((col, i) => {
      const p = planetAt(i, this.halfW, this.topY); const [x, y, k] = this.project(p.x, p.y, BURST_Z);
      g.globalAlpha = planets; g.fillStyle = col; g.beginPath(); g.arc(x, y, p.r * k, 0, 7); g.fill();
      if (i === 0) { g.lineWidth = 3; g.strokeStyle = '#d8c28e'; g.beginPath(); g.ellipse(x, y, p.r * k * 1.9, p.r * k * 0.55, -0.36, 0, 7); g.stroke(); }
    });
    g.globalAlpha = 1;
  }

  private drawSwarm(dt: number): void {
    if (!this.swarm) return;
    this.swarm.update(dt, { halfW: this.halfW, topY: this.topY, dpr: 1, reduceMotion: this.still });
    const p = this.swarm.points?.(); if (!p) return;
    for (let i = 0; i + 5 < p.length; i += 6) {
      const [x, y, k] = this.project(p[i]!, p[i + 1]!, p[i + 2]!); const d = Math.max(1.5, k * 0.5);
      this.g.fillStyle = css(p[i + 3]!, p[i + 4]!, p[i + 5]!, 1); this.g.fillRect(x - d / 2, y - d / 2, d, d);
    }
  }

  toWorld(cx: number, cy: number): Vec3 {
    const r = this.canvas.getBoundingClientRect();
    const u = (cx - r.left - this.w / 2) / this.f; const v = -(cy - r.top - this.h / 2) / this.f;
    const a = this.pitch + Math.atan(v); const dz = HOME.z - BURST_Z;
    const dy = Math.tan(a) * dz; const depth = dz * Math.cos(this.pitch) + dy * Math.sin(this.pitch);
    return { x: u * depth, y: HOME.y + dy, z: BURST_Z };
  }
  hitsMoon(cx: number, cy: number): boolean { return Math.hypot(cx - this.w * 0.22, cy - this.h * 0.2) < 34; }
  capture(): HTMLCanvasElement { const c = document.createElement('canvas'); c.width = this.w; c.height = this.h; c.getContext('2d')!.drawImage(this.canvas, 0, 0); return c; }
  clear(): void { this.setSwarm(null); this.cosmosGoal = null; this.cosmos = { portal: 0, galaxy: 0, planets: 0, gold: 0 }; this.pool.clear(); this.haze = 0; this.field.clear(); }
  dispose(): void { this.clear(); }
}
