import type { EnvArt, Pen } from './pen';
import type { DestId } from './score';

/**
 * Original, stylised night silhouettes of the festival cities. Everything is a map (see pen.ts):
 * `neon`/`wash` take the show's colour, `gold`/`lamp`/windows are warm and steady.
 */
type Place = Exclude<DestId, 'cebu'>;
type Fn = (x: number) => number;

// ---------------------------------------------------------------- helpers

/** Samples y = f(x) as a flat point list. */
const curve = (x0: number, x1: number, n: number, f: Fn): number[] => {
  const out: number[] = [];
  for (let i = 0; i <= n; i++) { const x = x0 + ((x1 - x0) * i) / n; out.push(x, f(x)); }
  return out;
};
/** Samples x = f(y), for tapering towers. */
const profile = (y0: number, y1: number, n: number, f: Fn): number[] => {
  const out: number[] = [];
  for (let i = 0; i <= n; i++) { const y = y0 + ((y1 - y0) * i) / n; out.push(f(y), y); }
  return out;
};
const reversed = (pts: readonly number[]): number[] => {
  const out: number[] = [];
  for (let i = pts.length - 2; i >= 0; i -= 2) out.push(pts[i]!, pts[i + 1]!);
  return out;
};
const between = (p: Pen, a: number, b: number): number => a + (b - a) * p.rng();

/** Everything below y = f(x), down to the water. */
const ground = (p: Pen, x0: number, x1: number, n: number, f: Fn, shade: number): void => p.solid([x0, 0, ...curve(x0, x1, n, f), x1, 0], shade);

const paint = (p: Pen, pts: readonly number[], color: string): void => {
  const g = p.g; g.beginPath(); g.moveTo(pts[0]!, pts[1]!);
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i]!, pts[i + 1]!);
  g.closePath(); g.fillStyle = color; g.fill();
};
/** Floodlit surface: a whole face that takes the show's colour, faintly. */
const wash = (p: Pen, pts: readonly number[], level = 0.25, shade = 0.4): void => paint(p, pts, `rgb(${Math.round(shade * 255)},0,${Math.round(level * 255)})`);
/** Warm lit surface (stalls, clock dials, doorways). */
const warm = (p: Pen, pts: readonly number[], level = 0.6): void => paint(p, pts, `rgb(60,${Math.round(level * 255)},0)`);
/** Warm lit line. */
const gold = (p: Pen, pts: readonly number[], width = 0.2, level = 0.5): void => {
  const g = p.g; g.beginPath(); g.moveTo(pts[0]!, pts[1]!);
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i]!, pts[i + 1]!);
  g.lineWidth = width; g.strokeStyle = `rgb(60,${Math.round(level * 255)},0)`; g.stroke();
};
const spot = (p: Pen, x: number, y: number, r: number, color: string): void => { const g = p.g; g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = color; g.fill(); };
const lamp = (p: Pen, x: number, y: number, r = 0.26, level = 1): void => spot(p, x, y, r, `rgb(60,${Math.round(level * 255)},0)`);
const bulb = (p: Pen, x: number, y: number, r = 0.3, level = 1): void => spot(p, x, y, r, `rgb(60,0,${Math.round(level * 255)})`);
const rect = (x0: number, y0: number, x1: number, y1: number): number[] => [x0, y0, x1, y0, x1, y1, x0, y1];

/** River wall with a row of lamps; tapers out before the canvas ends. */
const quay = (p: Pen, h = 1, step = 4, level = 0.7): void => {
  p.solid([-64, 0, -61, h, 61, h, 64, 0], 0.18);
  if (step) for (let x = -60 + step / 2; x < 60; x += step) lamp(p, x, h + 0.25, 0.2, level);
};

type Top = 'flat' | 'slope' | 'spire' | 'step' | 'crown' | 'round';
type Line = 'none' | 'cap' | 'edge' | 'ribs' | 'bands' | 'zig';
interface TowerOpts { shade?: number; lit?: number; top?: Top; line?: Line; level?: number; size?: number; sx?: number; sy?: number; y?: number }
/** General purpose building; returns its highest point. */
const tower = (p: Pen, x: number, w: number, h: number, o: TowerOpts = {}): number => {
  const { shade = 0.28, lit = 0.4, top = 'flat', line = 'none', level = 0.8, size = 0.38, sx = 0.85, sy = 1.05, y = 0 } = o;
  const l = x - w / 2, r = x + w / 2, t = y + h, lw = Math.max(0.2, size * 0.6);
  p.box(x, y, w, h, shade);
  p.windows(x, y + 0.7, w - 0.6, h - 1.1, { lit, size, sx, sy });
  let peak = t;
  if (top === 'slope') { peak = t + w * 0.45; p.solid([l, t, r, t, r, peak], shade); if (line !== 'none') p.neon([l, t, r, peak], lw, level); }
  if (top === 'spire') { peak = t + w * 1.1; p.solid([l + w * 0.3, t, r - w * 0.3, t, x, peak], shade); p.strut([x, t, x, peak], lw, 0.5); }
  if (top === 'step') { peak = t + w * 0.5; p.box(x, t, w * 0.66, w * 0.28, shade); p.box(x, t + w * 0.28, w * 0.34, w * 0.22, shade); if (line !== 'none') p.neon([x - w * 0.33, t + w * 0.28, x + w * 0.33, t + w * 0.28], lw, level); }
  if (top === 'crown') { peak = t + w * 0.3; for (let i = 0; i <= 4; i++) p.neon([l + (w * i) / 4, t, l + (w * i) / 4, peak], lw, level); }
  if (top === 'round') { peak = t + w * 0.32; p.disc(x, t, w / 2, w * 0.32, shade); if (line !== 'none') p.neon(curve(l, r, 12, (u) => t + w * 0.32 * Math.sqrt(Math.max(0, 1 - ((u - x) / (w / 2)) ** 2))), lw, level); }
  if (line === 'cap') p.neon([l, t, r, t], lw * 1.2, level);
  if (line === 'edge') { p.neon([l, y + 0.8, l, t], lw, level); p.neon([r, y + 0.8, r, t], lw, level); if (top === 'flat') p.neon([l, t, r, t], lw, level); }
  if (line === 'ribs') for (let i = 0; i <= 3; i++) p.neon([l + (w * i) / 3, y + 1, l + (w * i) / 3, t], lw * 0.8, level * 0.8);
  if (line === 'bands') for (let v = t; v > y + 1.5; v -= 2.2) p.neon([l, v, r, v], lw * 0.8, level * 0.8);
  if (line === 'zig') { const z: number[] = []; for (let v = y + 1, k = 0; v <= t; v += w * 0.8, k++) z.push(k % 2 ? r : l, v); if (z.length > 3) p.neon(z, lw, level); }
  return peak;
};

/** Uneven run of buildings under a height envelope, with gaps. */
const row = (p: Pen, x0: number, x1: number, env: Fn, o: TowerOpts & { w0?: number; w1?: number; gap?: number; tops?: readonly Top[]; lines?: readonly Line[] } = {}): void => {
  const { w0 = 2.5, w1 = 5, gap = 0.15, tops = ['flat'], lines = ['none'], ...rest } = o;
  for (let x = x0; x < x1;) {
    const w = Math.min(between(p, w0, w1), x1 - x);
    if (w < w0 * 0.6) break;
    const top = tops[Math.floor(p.rng() * tops.length)]!, line = lines[Math.floor(p.rng() * lines.length)]!, k = between(p, 0.6, 1);
    if (p.rng() > gap) tower(p, x + w / 2, w, Math.max(1.2, env(x + w / 2) * k), { ...rest, top, line });
    x += w + (p.rng() < 0.3 ? w0 * 0.4 : 0.1);
  }
};
/** Distant city: coarse windows, dim, no architectural light. */
const farCity = (p: Pen, x0: number, x1: number, env: Fn, o: Parameters<typeof row>[4] = {}): void =>
  row(p, x0, x1, env, { w0: 3.5, w1: 9, gap: 0.12, shade: 0.4, lit: 0.22, size: 0.55, sx: 1.7, sy: 1.9, tops: ['flat', 'flat', 'flat', 'step', 'spire'], ...o });
/** Layered distant relief from a few sines. */
const relief = (base: number, amp: number, f: number, seed: number): Fn => (x) =>
  Math.max(0.5, base + amp * (0.6 * Math.sin(x * f + seed) + 0.3 * Math.sin(x * f * 2.3 + seed * 1.7) + 0.13 * Math.sin(x * f * 5.1 + seed * 2.9)));
const bump = (cx: number, w: number, h: number): Fn => (x) => h * Math.exp(-(((x - cx) / w) ** 2));
const sprinkle = (p: Pen, x0: number, x1: number, f: Fn, n: number, r = 0.3): void => {
  for (let i = 0; i < n; i++) { const x = between(p, x0, x1); lamp(p, x, Math.max(0.4, f(x) * p.rng() ** 2 * 0.8), r, between(p, 0.35, 0.8)); }
};

const tree = (p: Pen, x: number, y: number, r: number): void => {
  p.box(x, y, r * 0.25, r, 0.2);
  p.disc(x, y + r * 1.3, r * 0.8, r * 0.75, 0.2); p.disc(x - r * 0.55, y + r, r * 0.55, r * 0.5, 0.2); p.disc(x + r * 0.55, y + r * 0.95, r * 0.55, r * 0.5, 0.2);
};
const palm = (p: Pen, x: number, y: number, h: number, lean: number): void => {
  const top = x + lean, g = p.g;
  g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + lean * 0.2, y + h * 0.6, top, y + h); g.lineWidth = 0.32; g.strokeStyle = 'rgb(90,0,0)'; g.stroke(); g.lineWidth = 0.15; g.strokeStyle = 'rgb(60,0,150)'; g.stroke();
  for (let i = 0; i < 8; i++) {
    const a = -0.35 + (i / 7) * (Math.PI + 0.7), r = h * 0.36, dx = Math.cos(a) * r, dy = Math.sin(a) * r * 0.55;
    g.beginPath(); g.moveTo(top, y + h); g.quadraticCurveTo(top + dx * 0.6, y + h + dy + r * 0.35, top + dx, y + h + dy - r * 0.3); g.lineWidth = 0.4; g.strokeStyle = 'rgb(90,0,0)'; g.stroke(); g.lineWidth = 0.13; g.strokeStyle = 'rgb(60,0,125)'; g.stroke();
  }
};
/** Trussed panel between two chords: posts and diagonals, faintly lit when `glow` is set. */
const truss = (p: Pen, x0: number, x1: number, n: number, lo: Fn, hi: Fn, width = 0.18, glow = 0): void => {
  const d = (x1 - x0) / n, line = (pts: number[]): void => (glow ? p.neon(pts, width, glow) : p.strut(pts, width, 0.5));
  for (let i = 0; i <= n; i++) {
    const x = x0 + i * d;
    line([x, lo(x), x, hi(x)]);
    if (i < n) line(i < n / 2 ? [x, hi(x), x + d, lo(x + d)] : [x, lo(x), x + d, hi(x + d)]);
  }
};
/** Observation wheel. */
const wheel = (p: Pen, x: number, y: number, r: number, spokes: number, caps: number, foot: number): void => {
  p.strut([x - foot, 0, x, y, x + foot, 0], r * 0.05, 0.45);
  p.neon([x - foot, 0.5, x, y, x + foot, 0.5], r * 0.018, 0.5);
  for (let i = 0; i < spokes; i++) { const a = (i / spokes) * Math.PI * 2; p.neon([x, y, x + Math.cos(a) * r, y + Math.sin(a) * r], 0.1, 0.32); }
  p.neonArc(x, y, r * 0.95, 0, 7, 0.14, 0.6);
  p.neonArc(x, y, r, 0, 7, r * 0.026, 1);
  for (let i = 0; i < caps; i++) { const a = ((i + 0.5) / caps) * Math.PI * 2, cx = x + Math.cos(a) * r * 1.045, cy = y + Math.sin(a) * r * 1.045; p.disc(cx, cy, r * 0.036, r * 0.03, 0.5); lamp(p, cx, cy, r * 0.018); }
  p.disc(x, y, r * 0.07, r * 0.07, 0.5); bulb(p, x, y, r * 0.045);
};
/** Curved, upturned East Asian roof: eaves at (x +- w/2, y), ridge half-width k. */
const eaves = (p: Pen, x: number, y: number, w: number, h: number, k: number, level = 0.9): void => {
  const g = p.g, hw = w / 2;
  g.beginPath(); g.moveTo(x - hw, y + h * 0.22); g.quadraticCurveTo(x - hw * 0.62, y + h * 0.18, x - k, y + h); g.lineTo(x + k, y + h);
  g.quadraticCurveTo(x + hw * 0.62, y + h * 0.18, x + hw, y + h * 0.22); g.quadraticCurveTo(x + hw * 0.7, y - h * 0.06, x, y - h * 0.06); g.quadraticCurveTo(x - hw * 0.7, y - h * 0.06, x - hw, y + h * 0.22);
  g.fillStyle = 'rgb(80,0,0)'; g.fill();
  g.beginPath(); g.moveTo(x - hw, y + h * 0.22); g.quadraticCurveTo(x - hw * 0.7, y - h * 0.06, x, y - h * 0.06); g.quadraticCurveTo(x + hw * 0.7, y - h * 0.06, x + hw, y + h * 0.22);
  g.lineWidth = 0.24; g.strokeStyle = `rgb(60,0,${Math.round(level * 255)})`; g.stroke();
};
/** Sagging string of round lanterns. */
const lanterns = (p: Pen, x0: number, y0: number, x1: number, y1: number, n: number, sag: number, r = 0.34): void => {
  const f: Fn = (x) => { const t = (x - x0) / (x1 - x0); return y0 + (y1 - y0) * t - sag * 4 * t * (1 - t); };
  p.strut(curve(x0, x1, 14, f), 0.08, 0.4);
  for (let i = 1; i < n; i++) { const x = x0 + ((x1 - x0) * i) / n; if (i % 2) bulb(p, x, f(x) - r, r, 0.95); else lamp(p, x, f(x) - r, r, 0.9); }
};
/** Low pleasure boat with a lit saloon. */
const boat = (p: Pen, x: number, w: number): void => {
  p.solid([x - w / 2, 1, x - w * 0.42, 0, x + w * 0.4, 0, x + w / 2, 1.15], 0.35);
  p.box(x - w * 0.04, 1, w * 0.66, 0.9, 0.35); p.box(x - w * 0.1, 1.9, w * 0.36, 0.55, 0.35);
  for (let i = 0; i < w * 0.8; i++) lamp(p, x - w * 0.34 + i * 0.78, 1.45, 0.2, 0.9);
  p.neon([x - w * 0.46, 0.75, x + w * 0.46, 0.85], 0.14, 0.7);
};
/** Heads and shoulders along the bank. */
const crowd = (p: Pen, x0: number, x1: number, y: number, step: number): void => {
  for (let x = x0; x < x1; x += step * between(p, 0.6, 1.5)) { const h = between(p, 0.7, 1.05); p.disc(x, y + h * 0.35, 0.36, h * 0.5, 0.12); p.disc(x, y + h, 0.2, 0.22, 0.12); }
};

// ---------------------------------------------------------------- named heights shared by art and anchors

/** Supertall setbacks, as [height, half-width below it], staggered left and right like a spiral. */
const SPIRE_L: readonly (readonly [number, number])[] = [[7.5, 6.6], [14, 5.3], [20.5, 4.1], [27, 3], [33, 2], [38, 1.1]];
const SPIRE_R: readonly (readonly [number, number])[] = [[5, 6.6], [11, 5.4], [17.5, 4.3], [24, 3.2], [30.5, 2.2], [36, 1.3]];
const ironHalf: Fn = (y) => 9 * Math.exp(-0.067 * y);
const archLo: Fn = (x) => 3 + 20.4 * (1 - (x / 34) ** 2);
const archHi: Fn = (x) => 12 + 14 * Math.max(0, 1 - (x / 34) ** 2) ** 1.12;
const TIER_Y = 11.4, TIER_H = 3.15;
const jcTop: Fn = (x) => { const a = Math.abs(x - 22); return a <= 14 ? 12 + 8 * (a / 14) ** 1.4 : 9.6 + 10.4 * Math.max(0, 1 - (a - 14) / 18) ** 1.3; };
const jcLow: Fn = (x) => { const a = Math.abs(Math.abs(x - 22) - 14); return 7.4 - 3.2 * Math.max(0, 1 - a / 9) ** 1.4; };
/** Bullet-shaped granite dome, a little steeper on one side. */
const dome = (x: number, cx: number, w: number, h: number, lean: number, blunt: number): number => { const t = (x - cx) / w, u = t + lean * (1 - t * t); return Math.abs(t) >= 1 ? 0 : h * (1 - Math.abs(u) ** blunt) ** 0.8; };
/** Blends overlapping domes so slopes meet in a soft shoulder. */
const merge = (...h: number[]): number => h.reduce((a, v) => a + v ** 3.5, 0) ** (1 / 3.5);
const loaf: Fn = (x) => merge(dome(x, 9, 7.4, 18.4, 0.14, 2.3), dome(x, 5, 10.5, 5.6, -0.1, 2), dome(x, 13.4, 9, 7.4, 0, 2));
const urca: Fn = (x) => merge(dome(x, 28.4, 9.4, 9.6, -0.12, 2.8), dome(x, 34, 9, 4.6, 0, 2));

// ---------------------------------------------------------------- places

const nagaoka: EnvArt = {
  near(p) {
    ground(p, -64, 64, 60, (x) => 1.5 + 0.35 * Math.sin(x * 0.11), 0.14);
    for (let i = 0; i < 170; i++) lamp(p, between(p, -62, 62), between(p, 0.35, 1.3), between(p, 0.11, 0.22), between(p, 0.5, 1));
    const top: Fn = (x) => 7 + 2.7 * Math.abs(Math.cos((x * Math.PI) / 16)) ** 1.5, low: Fn = (x) => 5.1 - 0.9 * Math.abs(Math.cos((x * Math.PI) / 16)) ** 5;
    p.solid([...curve(-64, 64, 128, () => 5.9), ...reversed(curve(-64, 64, 128, low))], 0.35);
    truss(p, -64, 64, 64, () => 5.8, top, 0.13, 0.32);
    for (let x = -64; x <= 64; x += 16) { p.solid([x - 0.9, 0, x + 0.9, 0, x + 0.65, 4.6, x - 0.65, 4.6], 0.4); p.box(x, 0, 3, 0.7, 0.4); p.neon([x, 0.9, x, 4.1], 0.18, 0.45); }
    p.neon(curve(-64, 64, 160, top), 0.24, 0.85);
    p.neon([-64, 5.5, 64, 5.5], 0.3, 1);
    for (let x = -62; x < 64; x += 4) lamp(p, x, 6.5, 0.18, 0.8);
  },
  far(p) {
    ground(p, -220, 220, 110, relief(17, 6, 0.021, 1.2), 0.5);
    ground(p, -220, 220, 110, relief(9.5, 4, 0.035, 4), 0.3);
    farCity(p, -200, 200, (x) => 3 + 2.5 * Math.abs(Math.sin(x * 0.03)), { gap: 0.4, tops: ['flat'] });
  },
};

const stall = (p: Pen, x: number, w: number, h: number): void => {
  const l = x - w / 2, r = x + w / 2;
  p.box(x, 0, w, h, 0.25); warm(p, rect(l + 0.3, 1.5, r - 0.3, h - 0.2), 0.62);
  p.box(x, 0, w + 0.2, 1.5, 0.3); p.disc(x - w * 0.18, 1.9, 0.42, 0.75, 0.15); p.disc(x - w * 0.18, 2.75, 0.27, 0.27, 0.15);
  p.solid([l - 0.6, h - 0.5, r + 0.6, h - 0.5, r - 0.1, h + 1.1, l + 0.1, h + 1.1], 0.4);
  for (let i = 0; i < 5; i += 2) { const a = l + (w * i) / 5, b = a + w / 5; wash(p, [a - 0.2, h - 0.5, b, h - 0.5, b - 0.05, h + 1.1, a + 0.15, h + 1.1], 0.4); }
  p.neon([l - 0.6, h - 0.5, r + 0.6, h - 0.5], 0.2, 0.9);
  for (let i = 0; i < 4; i++) lamp(p, l + (w * (i + 0.5)) / 4, h - 1, 0.36, 1);
};
const hanabi: EnvArt = {
  near(p) {
    quay(p, 0.5, 0);
    for (const [x, r] of [[-52, 3.6], [-47, 2.6], [38, 2.8], [44, 3.8], [57, 3]] as const) tree(p, x, 0, r);
    // The drum stage in the middle of the fair: lantern strings run out from its roof.
    for (const s of [-1, 1]) { p.strut([-9 + s * 3, 0, -9 + s * 2.1, 9.4], 0.42, 0.4); p.strut([-9 - s * 2.8, 1.5, -9 + s * 2.4, 5.4], 0.2, 0.4); }
    p.box(-9, 5.4, 6, 0.6, 0.4); warm(p, rect(-11.1, 6, -6.9, 8.6), 0.5); p.disc(-9, 7.3, 1.1, 1.1, 0.2); p.neonArc(-9, 7.3, 1.1, 0, 7, 0.18, 0.9);
    wash(p, rect(-12, 5.1, -6, 6.2), 0.45); p.neon([-12, 6.2, -6, 6.2], 0.2, 1);
    eaves(p, -9, 9, 8, 2.6, 0.4);
    for (const x of [-30, 13, 31]) p.strut([x, 0, x, 8.6], 0.26, 0.4);
    lanterns(p, -13, 9.6, -30, 8.6, 11, 1.5, 0.44); lanterns(p, -5, 9.6, 13, 8.6, 11, 1.5, 0.44); lanterns(p, 13, 8.6, 31, 8.6, 11, 1.4, 0.44); lanterns(p, -30, 8.6, -47, 6.6, 11, 1, 0.44);
    // Tall festival banners between the stalls.
    for (const [x, h] of [[-34.6, 7], [-26.9, 6.4], [-3.4, 7], [4.4, 6.4], [21.8, 7.2], [29.4, 6.4], [38, 7]] as const) { p.strut([x, 0, x, h + 0.4], 0.16, 0.5); wash(p, rect(x, h - 4, x + 0.95, h), 0.5); p.neon([x + 0.95, h - 4, x + 0.95, h, x, h], 0.12, 0.9); }
    for (const [x, w, h] of [[-38.6, 5.6, 4.5], [-31, 5.4, 4.1], [-23, 6, 4.7], [-16.4, 4.8, 4.1], [0.4, 5.6, 4.3], [8.4, 5.6, 4.7], [17.8, 6, 4.2], [25.8, 5.2, 4.6], [33.8, 5.6, 4.2]] as const) stall(p, x, w, h);
    crowd(p, -60, 60, 0, 1.5);
  },
  far(p) {
    ground(p, -220, 220, 110, relief(20, 7, 0.018, 0.4), 0.5);
    ground(p, -220, 220, 110, relief(11, 5, 0.032, 2.2), 0.32);
    ground(p, -220, 220, 110, relief(4.5, 2, 0.06, 5), 0.2);
    sprinkle(p, -200, 200, () => 5, 60);
  },
};

const dubai: EnvArt = {
  near(p) {
    quay(p, 0.8, 3);
    row(p, -58, -40, (x) => 9 + 4 * Math.sin(x), { gap: 0.3, tops: ['flat', 'slope', 'round'], lines: ['cap', 'none'], level: 0.5 });
    row(p, 38, 58, (x) => 10 + 4 * Math.sin(x * 0.8), { gap: 0.3, tops: ['flat', 'slope', 'crown'], lines: ['cap', 'none'], level: 0.5 });
    // Sail hotel by the shore.
    const sail: Fn = (y) => -34.6 + 6.4 * Math.sqrt(Math.max(0, 1 - ((y - 1) / 14.6) ** 2));
    wash(p, [-34.6, 0, -28.2, 0, ...profile(1, 15.6, 24, sail)], 0.16);
    p.neon([...profile(1, 15.6, 24, sail)], 0.3, 1); p.neon([-34.6, 0.8, -34.6, 19], 0.32, 0.9);
    for (let y = 2.4; y < 14; y += 1.6) p.neon([-34.2, y, sail(y) - 0.4, y], 0.14, 0.45);
    // Twin blades, a twisted slab, and mid-rise neighbours.
    tower(p, -22, 3.4, 11, { top: 'slope', line: 'edge', level: 0.6 });
    tower(p, -17, 3, 7.6, { top: 'slope', line: 'edge', level: 0.6 });
    tower(p, -11.2, 4, 5, { line: 'cap', level: 0.5 });
    tower(p, 11.4, 3.6, 6.4, { line: 'bands', level: 0.45 });
    const twist = (k: number): number[] => profile(0.8, 15, 16, (y) => 19.5 + 1.75 * Math.sin(k + y * 0.17));
    p.solid([17.4, 0, 21.6, 0, ...profile(0.8, 15, 16, (y) => 21.4 + 0.35 * Math.sin(y * 0.6)), ...reversed(profile(0.8, 15, 16, (y) => 17.6 + 0.35 * Math.sin(y * 0.6)))], 0.3);
    p.windows(19.5, 1, 3.4, 13, { lit: 0.25, size: 0.36 });
    for (let k = 0; k < 4; k++) p.neon(twist((k * Math.PI) / 2 - 1), 0.18, 0.5);
    tower(p, 26.5, 4.4, 8, { top: 'round', line: 'cap', level: 0.6 });
    tower(p, 32.4, 3, 11.5, { top: 'spire', line: 'cap', level: 0.6 });
    // The spire: two staggered staircases of setbacks around a core.
    const edge = (st: typeof SPIRE_L, s: number): number[] => st.flatMap(([h, w], i) => [s * w, i ? st[i - 1]![0] : 0, s * w, h]);
    const L = edge(SPIRE_L, -1), R = edge(SPIRE_R, 1);
    p.solid([...L, -0.45, 38, -0.3, 42, 0, 46.4, 0.3, 42, 0.45, 36, ...reversed(R)], 0.42);
    for (let i = 0; i < 6; i++) {
      const [hl, wl] = SPIRE_L[i]!, [hr, wr] = SPIRE_R[i]!, y0 = i ? SPIRE_L[i - 1]![0] : 0.6, x = -wl + 0.9;
      p.windows(0, y0, 2 * Math.min(wl, wr) - 1.2, hl - y0, { lit: 0.42, size: 0.28, sx: 0.62, sy: 0.72 });
      p.neon([-wl, hl, 0, hl - 0.5], 0.26, 0.95); p.neon([wr, hr, 0, hr - 0.5], 0.26, 0.95);
      for (const f of [0.34, 0.67]) p.neon([-wl * 0.96, y0 + (hl - y0) * f, wr * 0.8, y0 + (hl - y0) * f], 0.12, 0.35);
      if (i < 5) { p.neon([x, i ? y0 : 0.8, x, hl], 0.14, 0.4); p.neon([wr - 0.9, i ? SPIRE_R[i - 1]![0] : 0.8, wr - 0.9, hr], 0.14, 0.4); }
    }
    p.neon(L, 0.24, 1); p.neon(R, 0.24, 1);
    p.neon([0, 1, 0, 46], 0.3, 1);
    p.solid([-9.5, 0, -8.4, 1.8, 8.4, 1.8, 9.5, 0], 0.35); p.neon([-8.4, 1.8, 8.4, 1.8], 0.22, 0.8);
  },
  far(p) {
    ground(p, -220, 220, 90, relief(5, 2.4, 0.03, 2), 0.5);
    farCity(p, -190, -70, bump(-120, 40, 17), { tops: ['flat', 'spire', 'slope', 'round'] });
    farCity(p, 60, 200, bump(125, 45, 20), { tops: ['flat', 'spire', 'slope', 'round'] });
    farCity(p, -70, 60, () => 5.5, { gap: 0.35 });
  },
};

/** One spherical roof shell, opening towards `dir`. */
const shell = (p: Pen, x: number, y: number, w: number, h: number, dir: number): void => {
  const g = p.g, X = (t: number): number => x + dir * w * t;
  g.beginPath(); g.moveTo(X(0), y); g.quadraticCurveTo(X(0.12), y + h * 0.78, X(1), y + h); g.quadraticCurveTo(X(0.72), y + h * 0.5, X(0.78), y); g.closePath();
  g.fillStyle = 'rgb(120,0,72)'; g.fill();
  g.lineWidth = 0.1; g.strokeStyle = 'rgb(60,0,125)';
  for (const t of [0.22, 0.42, 0.6]) { g.beginPath(); g.moveTo(X(t), y); g.quadraticCurveTo(X(t + 0.1), y + h * 0.66, X(1), y + h); g.stroke(); }
  g.beginPath(); g.moveTo(X(0), y); g.quadraticCurveTo(X(0.12), y + h * 0.78, X(1), y + h); g.quadraticCurveTo(X(0.72), y + h * 0.5, X(0.78), y);
  g.lineWidth = 0.26; g.strokeStyle = 'rgb(60,0,255)'; g.stroke();
};
const sydney: EnvArt = {
  near(p) {
    ground(p, -64, -33, 20, (x) => 1.2 + 1.6 * Math.max(0, (-x - 36) / 28), 0.16); ground(p, 33, 64, 20, (x) => 1.2 + 1.6 * Math.max(0, (x - 36) / 28), 0.16);
    row(p, -63, -43, () => 5, { gap: 0.3 }); row(p, 43, 63, () => 5.6, { gap: 0.3 });
    p.box(0, 7.4, 128, 1.2, 0.4);
    for (const x of [-60, -52, -45, 45, 52, 60]) p.box(x, 0, 1.4, 7.6, 0.4);
    truss(p, -34, 34, 28, archLo, archHi, 0.16, 0.24);
    const d = 68 / 28;
    for (let i = 1; i < 28; i++) { const x = -34 + i * d; p.strut([x, 8, x, archLo(x)], 0.13, 0.5); }
    p.strut(curve(-34, 34, 60, archLo), 0.7, 0.45); p.strut(curve(-34, 34, 60, archHi), 0.6, 0.45);
    p.neon(curve(-34, 34, 80, archHi), 0.38, 1); p.neon(curve(-34, 34, 80, archLo), 0.28, 0.75);
    p.neon([-64, 8.7, 64, 8.7], 0.28, 0.9);
    for (let x = -62; x < 64; x += 3.4) lamp(p, x, 7.7, 0.17, 0.75);
    for (const s of [-1, 1]) for (const x of [35.2, 39.2]) {
      p.solid([s * (x - 1.6), 0, s * (x + 1.6), 0, s * (x + 1.25), 14.2, s * (x - 1.25), 14.2], 0.6);
      p.box(s * x, 14.2, 3, 0.6, 0.6); p.box(s * x, 14.8, 1.9, 0.6, 0.6);
      wash(p, [s * (x - 0.8), 1.5, s * (x + 0.8), 1.5, s * (x + 0.6), 13, s * (x - 0.6), 13], 0.3, 0.6); p.neon([s * x - 1.5, 14.8, s * x + 1.5, 14.8], 0.24, 0.9);
    }
    // Concert hall of sails on its podium, in front.
    p.solid([8, 0, 8.8, 1.7, 30.4, 1.7, 31.6, 0], 0.3); p.neon([8.8, 1.7, 30.4, 1.7], 0.2, 0.7);
    for (let x = 9.6; x < 30; x += 1.1) lamp(p, x, 0.9, 0.2, 0.75);
    shell(p, 28.6, 1.7, 5, 4, 1);
    shell(p, 24.4, 1.7, 6, 6, 1); shell(p, 18.6, 1.7, 7.4, 8.4, 1);
    shell(p, 19.4, 1.7, 6.2, 5.8, -1); shell(p, 14.4, 1.7, 4.6, 3.8, -1);
  },
  far(p) {
    ground(p, -220, 220, 80, relief(4, 1.6, 0.04, 1), 0.4);
    farCity(p, 50, 190, bump(110, 42, 22)); farCity(p, -200, -40, bump(-140, 50, 11), { gap: 0.3 });
    p.box(92, 0, 1.6, 27, 0.4); p.disc(92, 27, 4, 2.2, 0.4); p.strut([92, 28, 92, 35], 0.5, 0.4);
    farCity(p, -40, 50, () => 4.5, { gap: 0.45 });
  },
};

const supertree = (p: Pen, x: number, h: number, w: number): void => {
  const g = p.g;
  for (let i = -4; i <= 4; i++) {
    const t = i / 4;
    g.beginPath(); g.moveTo(x + t * 0.75, 0); g.quadraticCurveTo(x + t * 0.35, h * 0.72, x + (t * w) / 2, h - Math.abs(t) * 0.1);
    g.lineWidth = 0.3; g.strokeStyle = 'rgb(90,0,0)'; g.stroke(); g.lineWidth = 0.13; g.strokeStyle = 'rgb(60,0,150)'; g.stroke();
  }
  p.box(x, 0, 0.9, h * 0.8, 0.3);
  p.neon(curve(x - w / 2, x + w / 2, 10, (u) => h - 0.35 * (1 - ((u - x) / (w / 2)) ** 2)), 0.28, 1);
};
const singapore: EnvArt = {
  near(p) {
    quay(p, 0.8, 3);
    const g = p.g;
    for (const x of [-11, 0, 11]) {
      // Two slabs lean together: one straight, one sweeping out at the foot.
      p.solid([x - 2.1, 24, x - 3.1, 0, x - 0.7, 0, x + 0.2, 12, x + 0.6, 24], 0.42);
      p.solid([x + 2.1, 24, ...profile(24, 0, 14, (y) => x + 2 + 2.6 * (1 - y / 24) ** 2.4), ...profile(0, 24, 14, (y) => x + 2.6 * (1 - y / 24) ** 2.4 - 0.2)], 0.34);
      for (let y = 1.4; y < 23.4; y += 0.95) {
        const l = x - 3.1 + y / 24 + 0.35, m = x - 0.7 + Math.min(y / 13, 1) * 0.8, k = x + 2.6 * (1 - y / 24) ** 2.4;
        for (const [a, b] of [[l, m], [k, k + 1.7]] as const) for (let u = a; u < b - 0.2; u += 0.58) if (p.rng() < 0.5) warm(p, rect(u, y, u + 0.3, y + 0.42), between(p, 0.4, 0.85));
      }
      p.neon([x - 3.1, 0.8, x - 2.1, 24], 0.24, 0.9); p.neon(profile(0.8, 24, 14, (y) => x + 2 + 2.6 * (1 - y / 24) ** 2.4), 0.24, 0.9);
    }
    // The sky deck: a long hull with an overhanging bow.
    const keel: Fn = (x) => 24 + 0.9 * ((x - 1) / 19) ** 2 + (x > 14 ? ((x - 14) / 6) ** 2 * 0.6 : 0), rail: Fn = (x) => 25.5 + 0.5 * ((x - 1) / 19) ** 2;
    p.solid([...curve(-16, 20.4, 30, keel), ...reversed(curve(-16.4, 21, 30, rail))], 0.5);
    p.neon(curve(-16.4, 21, 30, rail), 0.34, 1); p.neon(curve(-16, 20.4, 30, keel), 0.2, 0.7);
    for (let x = -15; x < 19; x += 1.3) { p.disc(x, rail(x) + 0.5, 0.32, 0.4, 0.2); lamp(p, x + 0.6, rail(x) - 0.75, 0.16, 0.8); }
    // Lotus museum: fingers fanning out of a small bowl.
    for (const i of [-4, 4, -3, 3, -2, 2, -1, 1, 0]) {
      const a = i * 0.29, r = 7.4 - Math.abs(i) * 0.2 - (i & 1 ? 1.3 : 0), tx = -25 + Math.sin(a) * r, ty = 1 + Math.cos(a) * r, nx = Math.cos(a) * 0.42, ny = -Math.sin(a) * 0.42;
      g.beginPath(); g.moveTo(-25, 0.4); g.quadraticCurveTo(-25 + Math.sin(a) * r * 0.6 - nx * 4.6, 1 + Math.cos(a) * r * 0.42 - ny * 4.6, tx - nx, ty - ny); g.lineTo(tx + nx, ty + ny);
      g.quadraticCurveTo(-25 + Math.sin(a) * r * 0.6 + nx * 4.6, 1 + Math.cos(a) * r * 0.42 + ny * 4.6, -25, 0.4); g.closePath();
      g.fillStyle = 'rgb(120,0,50)'; g.fill(); g.lineWidth = 0.16; g.strokeStyle = 'rgb(60,0,190)'; g.stroke();
    }
    p.box(-25, 0, 5, 1.2, 0.35);
    supertree(p, -42.5, 8.4, 5.4); supertree(p, -37.5, 11.4, 6.6); supertree(p, -47.6, 10, 6);
    wheel(p, 32, 11.2, 9, 28, 28, 4);
    // Flower domes: ribbed glass shells either side of the wheel.
    for (const [x, rx, h] of [[21.6, 4.4, 5], [45.5, 6, 6.6]] as const) {
      const f: Fn = (u) => h * Math.sqrt(Math.max(0, 1 - ((u - x) / rx) ** 2));
      wash(p, [x - rx, 0, ...curve(x - rx, x + rx, 24, f), x + rx, 0], 0.1);
      for (const k of [-0.7, -0.35, 0, 0.35, 0.7]) p.neon(profile(0.6, h * 0.98, 8, (y) => x + k * rx * Math.sqrt(Math.max(0, 1 - (y / h) ** 2))), 0.12, 0.5);
      p.neon(curve(x - rx, x + rx, 30, f), 0.26, 0.95);
    }
  },
  far(p) {
    farCity(p, -200, -45, bump(-105, 45, 21)); farCity(p, 50, 200, (x) => 5 + bump(150, 30, 7)(x), { gap: 0.3 });
    farCity(p, -45, 50, () => 4.5, { gap: 0.4 });
  },
};

const gothicRow = (p: Pen, x0: number, x1: number, h: number): void => {
  p.box((x0 + x1) / 2, 0, x1 - x0, h, 0.35);
  for (let x = x0; x <= x1 + 0.01; x += 1.8) { p.solid([x - 0.25, 0, x + 0.25, 0, x + 0.2, h + 0.4, x, h + 1.5, x - 0.2, h + 0.4], 0.4); if (x + 1 < x1) for (const y of [1.3, 3.2]) if (p.rng() < 0.85) warm(p, [x + 0.55, y, x + 1.25, y, x + 1.25, y + 0.8, x + 0.9, y + 1.3, x + 0.55, y + 0.8], between(p, 0.4, 0.75)); }
  p.neon([x0, h, x1, h], 0.18, 0.7);
};
const london: EnvArt = {
  near(p) {
    quay(p, 0.9, 3.2);
    row(p, -60, -46, () => 6, { gap: 0.25 });
    // Riverside hall behind the wheel.
    p.box(4, 0, 27, 4.6, 0.3); p.windows(4, 0.8, 26, 3.6, { lit: 0.55, size: 0.36, sx: 0.95, sy: 1.15 }); p.solid([-9.8, 4.6, 17.8, 4.6, 16.4, 6, -8.4, 6], 0.25);
    for (const x of [-7, 4, 15]) p.box(x, 5, 1.4, 2.2, 0.25);
    gothicRow(p, -44, -31.6, 5);
    p.box(-42.5, 0, 3.6, 10, 0.35); p.windows(-42.5, 1, 3, 8.6, { lit: 0.3, size: 0.4 }); for (const x of [-44.2, -40.8]) p.solid([x - 0.4, 10, x + 0.4, 10, x, 12.4], 0.35); p.neon([-44.3, 10, -40.7, 10], 0.18, 0.7);
    // Clock tower.
    p.box(-28.5, 0, 3.7, 17.2, 0.42); for (const x of [-29.6, -28.5, -27.4]) gold(p, [x, 1.4, x, 14.4], 0.24, 0.32);
    p.box(-28.5, 14.9, 4.5, 4.4, 0.42); lamp(p, -28.5, 17.1, 1.62, 0.95); p.neonArc(-28.5, 17.1, 1.78, 0, 7, 0.24, 1); p.strut([-28.5, 18.3, -28.5, 17.1, -27.7, 16.7], 0.22, 0.1);
    p.solid([-30.9, 19.3, -26.1, 19.3, -27.4, 21.3, -29.6, 21.3], 0.4); warm(p, rect(-29.4, 21.3, -27.6, 22.1), 0.8); p.solid([-29.8, 22.1, -27.2, 22.1, -28.5, 25.6], 0.4);
    p.neon([-30.35, 1, -30.35, 14.9], 0.2, 0.75); p.neon([-26.65, 1, -26.65, 14.9], 0.2, 0.75); p.neon([-30.9, 19.3, -29.6, 21.3, -29.6, 22.1, -28.5, 25.4, -27.4, 22.1, -27.4, 21.3, -26.1, 19.3], 0.2, 0.9);
    // Bascule bridge.
    p.box(38, 3.2, 52, 0.7, 0.4); p.neon([22, 3.9, 64, 3.9], 0.2, 0.8);
    for (const x of [29.5, 41.5]) {
      p.box(x, 0, 4.4, 1.6, 0.4); p.box(x, 0, 3.2, 11, 0.42); p.windows(x, 4.4, 2.6, 6, { lit: 0.7, size: 0.36, sx: 0.8, sy: 1.25 });
      p.solid([x - 1.5, 11, x + 1.5, 11, x, 14.6], 0.42); p.neon([x - 1.5, 11, x, 14.6, x + 1.5, 11], 0.18, 0.95);
      for (const s of [-1, 1]) { p.solid([x + s * 1.5 - 0.4, 10.4, x + s * 1.5 + 0.4, 10.4, x + s * 1.5, 13], 0.42); p.neon([x + s * 1.6, 1.8, x + s * 1.6, 10.6], 0.18, 0.7); }
    }
    p.box(35.5, 8.6, 9, 0.9, 0.42); p.neon([31, 9.5, 40, 9.5], 0.22, 0.9); p.neon([31, 8.6, 40, 8.6], 0.16, 0.6);
    for (const [a, b] of [[28, 21], [43, 56]] as const) { const f: Fn = (x) => 4 + 5.4 * ((x - b) / (a - b)) ** 2; p.neon(curve(a, b, 14, f), 0.24, 0.9); for (let i = 1; i < 7; i++) { const x = a + ((b - a) * i) / 7; p.strut([x, 3.8, x, f(x)], 0.1, 0.5); } }
    wheel(p, 0, 19, 16, 64, 32, 7);
  },
  far(p) {
    farCity(p, 70, 190, bump(120, 30, 15), { tops: ['flat', 'slope', 'step'] }); farCity(p, -200, 70, () => 5, { gap: 0.25, tops: ['flat', 'flat', 'spire'] });
    p.solid([74, 0, 87, 0, 81.2, 31, 80.4, 29], 0.45); p.windows(80.5, 1, 5, 20, { lit: 0.3, size: 0.55, sx: 1.4, sy: 1.8 });
    p.solid([113, 0, ...profile(0, 20, 14, (y) => 118.5 - 5.5 * Math.sqrt(1 - (y / 20) ** 2.6) * (0.86 + 0.14 * Math.sin(y * 0.16))), ...profile(20, 0, 14, (y) => 118.5 + 5.5 * Math.sqrt(1 - (y / 20) ** 2.6))], 0.45);
    p.box(48, 0, 17, 8, 0.45); p.box(48, 8, 9, 4, 0.45); p.disc(48, 12, 5, 6.4, 0.45); p.strut([48, 18, 48, 22.5], 0.7, 0.45);
  },
};

const mansard = (p: Pen, x: number, w: number, h: number): void => {
  const l = x - w / 2, r = x + w / 2;
  p.box(x, 0, w, h, 0.36); p.windows(x, 0.9, w - 0.5, h - 1, { lit: 0.5, size: 0.36, sx: 0.95, sy: 1.3 });
  p.solid([l - 0.15, h, r + 0.15, h, r - 0.55, h + 1.7, l + 0.55, h + 1.7], 0.22);
  for (let u = l + 1.2; u < r - 0.7; u += 1.5) if (p.rng() < 0.6) warm(p, rect(u - 0.17, h + 0.45, u + 0.17, h + 1.05), 0.7);
  for (const u of [l + w * 0.22, r - w * 0.18]) p.box(u, h + 1.4, 0.7, 1.3, 0.3);
  p.neon([l, h, r, h], 0.16, 0.45);
};
const paris: EnvArt = {
  near(p) {
    quay(p, 0.8, 3.6);
    for (const [x, w, h] of [[-54, 7, 4], [-46, 8, 5.2], [-37.6, 7.6, 4.4], [-28, 6.4, 5.8], [-21.2, 6, 4.6], [22.6, 7, 5], [30.6, 8, 4.2], [41, 7, 5.6], [48.8, 7.6, 4.6]] as const) mansard(p, x, w, h);
    for (const [x, r] of [[-33, 1.8], [-16.4, 1.9], [-13.4, 1.5], [13.2, 1.6], [16.6, 2], [35.8, 1.9]] as const) tree(p, x, 0.4, r);
    const inner: Fn = (y) => Math.max(0, ironHalf(y) - 3.3 + y * 0.065);
    const g = p.g;
    for (const s of [-1, 1]) p.solid([...profile(0, 17, 20, (y) => s * ironHalf(y)), ...profile(17, 0, 20, (y) => s * inner(y))], 0.4);
    p.solid([...profile(16.5, 40, 24, (y) => -ironHalf(y)), ...profile(40, 16.5, 24, ironHalf)], 0.4);
    for (const s of [-1, 1]) for (let y = 0.6; y < 15; y += 1.55) {
      const b = Math.min(y + 1.55, 15.2);
      gold(p, [s * ironHalf(y), y, s * inner(b), b], 0.15, 0.55); gold(p, [s * inner(y), y, s * ironHalf(b), b], 0.15, 0.55); gold(p, [s * inner(b), b, s * ironHalf(b), b], 0.12, 0.4);
    }
    for (let y = 16.2, d = 2.6; y < 36.5; y += d, d *= 0.93) { const b = Math.min(y + d, 37), a = ironHalf(y), c = ironHalf(b); gold(p, [-a, y, c, b], 0.15, 0.55); gold(p, [a, y, -c, b], 0.15, 0.55); }
    // Base arch.
    g.beginPath(); g.ellipse(0, 0.4, 5.7, 6.2, 0, 0, Math.PI); g.lineWidth = 0.7; g.strokeStyle = 'rgb(110,0,0)'; g.stroke(); g.lineWidth = 0.24; g.strokeStyle = 'rgb(60,0,235)'; g.stroke();
    for (const s of [-1, 1]) { p.neon(profile(0.6, 38, 40, (y) => s * ironHalf(y)), 0.26, 1); p.neon(profile(0.6, 15, 16, (y) => s * inner(y)), 0.16, 0.6); p.box(s * 7.4, 0, 4.4, 1, 0.5); }
    for (const [y, w, h] of [[7.2, 11.8, 1.1], [15.1, 7.2, 0.9], [37, 2.5, 0.9]] as const) {
      p.box(0, y, w, h, 0.5); p.neon([-w / 2, y + h, w / 2, y + h], 0.24, 1); p.neon([-w / 2, y, w / 2, y], 0.15, 0.6);
      for (let x = -w / 2 + 0.5; x < w / 2; x += 0.8) lamp(p, x, y + h / 2, 0.17, 0.9);
    }
    p.box(0, 37.9, 1.5, 1.4, 0.5); p.disc(0, 39.3, 0.75, 0.7, 0.5); p.neon([-0.75, 38, -0.75, 39.2, 0, 40.1, 0.75, 39.2, 0.75, 38], 0.18, 0.85); p.strut([0, 39.5, 0, 44], 0.28, 0.5); p.neon([0, 40, 0, 44], 0.2, 1); bulb(p, 0, 40.2, 0.45);
  },
  far(p) {
    const butte = bump(100, 30, 12);
    ground(p, 20, 190, 50, butte, 0.42); sprinkle(p, 60, 140, butte, 50);
    // White basilica on its hill.
    p.box(100, 11, 14, 5, 0.6); for (const [x, y, r] of [[95, 16, 1.8], [105, 16, 1.8], [100, 18, 3]] as const) { p.box(x, y - 3, r * 1.8, 3.4, 0.6); p.disc(x, y + 0.4, r, r * 1.7, 0.6); p.strut([x, y + r, x, y + r * 2.4], 0.5, 0.6); }
    farCity(p, -210, 210, (x) => 4.4 + 1.2 * Math.sin(x * 0.05), { gap: 0.08, tops: ['flat', 'round'], lit: 0.2 });
    p.box(-85, 0, 18, 8, 0.5); p.box(-85, 8, 8.4, 3.6, 0.5); p.disc(-85, 11.4, 4.4, 5.4, 0.5); p.strut([-85, 16, -85, 21.5], 0.7, 0.5);
    p.solid([-150, 0, -142, 0, -142, 21, -150, 21], 0.45); p.windows(-146, 1, 7, 19, { lit: 0.25, size: 0.55, sx: 1.6, sy: 1.8 });
  },
};

const hongkong: EnvArt = {
  near(p) {
    const all = { lines: ['cap', 'edge', 'ribs', 'bands', 'zig', 'none'] as const, tops: ['flat', 'flat', 'step', 'round', 'crown'] as const, w0: 2.8, w1: 4.8, lit: 0.5, size: 0.34, sx: 0.72, sy: 0.86 };
    row(p, -62, 62, (x) => 11 + 4.5 * Math.sin(x * 0.19 + 1) * Math.cos(x * 0.05) - Math.abs(x) * 0.05, { ...all, shade: 0.4, lines: ['none', 'none', 'cap'], gap: 0.1, level: 0.4 });
    for (const [x, w, h, line, top] of [[-52, 4.4, 10, 'cap', 'step'], [-41.5, 4, 14, 'ribs', 'flat'], [-35.6, 3.6, 9.5, 'bands', 'round'], [-29.4, 4.4, 17, 'edge', 'step'], [-21.6, 4, 12, 'cap', 'crown'], [-3.6, 4.2, 14.4, 'bands', 'flat'], [2.2, 3.6, 9.6, 'zig', 'round'],
      [20, 4.2, 15.4, 'ribs', 'step'], [26, 3.6, 10.6, 'edge', 'flat'], [31.6, 4.4, 18, 'cap', 'spire'], [38.4, 4, 12.6, 'bands', 'round'], [48, 4.6, 14.6, 'edge', 'flat'], [55, 4, 9, 'cap', 'flat']] as const) {
      p.g.clearRect(x - w / 2 - 0.25, 0, w + 0.5, h + 0.2); tower(p, x, w, h, { ...all, line, top, shade: 0.3, level: 0.75 });
    }
    // Triangular-braced tower: four shafts ending at different heights.
    p.solid([-15.6, 0, -8.4, 0, -8.4, 13.4, -10.2, 16.2, -10.2, 18.2, -12, 22, -13.8, 19.4, -13.8, 12, -15.6, 9.4], 0.35);
    for (const [s, y] of [[-1, 1], [-1, 4.7], [1, 1], [1, 4.7], [1, 8.4]] as const) p.neon([-12, y, -12 + s * 3.6, y + 3.7, -12, y + 7.4], 0.22, 0.95);
    p.neon([-15.6, 0.8, -15.6, 9.4, -13.8, 12, -13.8, 19.4, -12, 22, -10.2, 18.2, -10.2, 16.2, -8.4, 13.4, -8.4, 0.8], 0.28, 1); p.neon([-12, 1, -12, 22], 0.2, 0.8);
    for (const x of [-12.7, -11.3]) p.neon([x, 21, x, 25.4], 0.18, 0.9);
    // Tall tower with a claw crown.
    p.solid([8.4, 0, 14.8, 0, 14.6, 18, 14, 24.6, 9.2, 24.6, 8.6, 18], 0.42); p.windows(11.6, 1, 5.2, 23, { ...all, lit: 0.5 });
    for (const s of [-1, 1]) p.neon([11.6 + s * 3.2, 1, 11.6 + s * 3, 18, 11.6 + s * 2.4, 24.6], 0.22, 0.85);
    for (let i = -4; i <= 4; i++) p.neon([11.6 + i * 0.6, 24.4, 11.6 + i * 0.5, 28 - Math.abs(i) * 0.4], 0.24, 1);
    for (const y of [9, 17.6, 24.4]) p.neon([8.8, y, 14.4, y], 0.24, 0.8);
    // Winged harbour hall and the promenade.
    quay(p, 0.8, 2.6);
    for (const [y, w] of [[4.6, 6], [3.3, 11], [2, 16]] as const) { const f: Fn = (x) => y + 0.9 * Math.cos(((x - 25) / w) * 3.1) - 2.2 * ((x - 25) / w) ** 4; p.solid([25 - w / 2, 0.6, ...curve(25 - w / 2, 25 + w / 2, 20, f), 25 + w / 2, 0.6], 0.5); p.neon(curve(25 - w / 2, 25 + w / 2, 20, f), 0.26, 0.95); }
    for (let x = 18.6; x < 32; x += 0.9) lamp(p, x, 1.5, 0.24, 0.8);
    // Junk with battened sails.
    const jx = -25;
    p.solid([jx - 7, 2.7, jx - 5.6, 0.2, jx + 5, 0.2, jx + 7, 2, jx + 4, 1.5, jx - 3.6, 1.6, jx - 4.4, 2.9], 0.3); p.neon([jx - 6.6, 1.9, jx - 3.6, 1.2, jx + 4, 1.1, jx + 6.6, 1.7], 0.18, 0.8);
    for (const [x, h, w] of [[-4, 5, 2.8], [0.2, 8.2, 4.4], [4.6, 5.6, 2.8]] as const) {
      const X = jx + x, right: Fn = (y) => X + w * 0.62 * Math.sin(Math.min(1, (h + 2 - y) / h + 0.18) * 2.1) ** 0.7, pts = [X - w * 0.4, 2, ...profile(2, h + 1.9, 10, right), X - w * 0.12, h + 2.3];
      p.solid(pts, 0.1); wash(p, pts, 0.42, 0.5); for (let y = 3; y < h + 1.8; y += 1.05) p.strut([X - w * 0.38, y, right(y), y + 0.25], 0.16, 0.05); p.neon(pts, 0.18, 0.95, true);
    }
    lamp(p, jx - 5.6, 3.3, 0.3); lamp(p, jx + 6, 2.5, 0.26);
  },
  far(p) {
    const peak: Fn = (x) => 8 + bump(-60, 60, 19)(x) + bump(60, 45, 15)(x) + 1.4 * Math.sin(x * 0.12);
    ground(p, -220, 220, 110, peak, 0.45); sprinkle(p, -150, 140, peak, 90);
    farCity(p, -200, 200, (x) => 11 + 4 * Math.sin(x * 0.07), { w0: 3, w1: 6, tops: ['flat'], lit: 0.25 });
  },
};

const seoul: EnvArt = {
  near(p) {
    // Wooded hill with the tower.
    const hill: Fn = (x) => 14 * Math.exp(-(Math.abs((x - 12) / 13.5) ** 2.1)) + 0.35 * Math.sin(x * 1.7);
    ground(p, -22, 48, 70, hill, 0.18); for (let i = 0; i < 16; i++) { const x = between(p, 1, 23); lamp(p, x, 7.4 + (hill(x) - 7.8) * p.rng() * 0.8, 0.14, 0.6); }
    p.solid([11, 13, 13, 13, 12.6, 19, 11.4, 19], 0.55); p.solid([10.7, 18.4, 13.3, 18.4, 14.2, 19.8, 14.2, 20.9, 9.8, 20.9, 9.8, 19.8], 0.55); p.box(12, 20.9, 2.6, 0.9, 0.55);
    p.strut([12, 21.6, 12, 26.5], 0.42, 0.55); p.neon([12, 21.8, 12, 26.4], 0.24, 1); for (const y of [23, 24.2]) p.neon([11.4, y, 12.6, y], 0.2, 0.9);
    p.neon([11.05, 13.6, 11.45, 18.4], 0.2, 0.9); p.neon([12.95, 13.6, 12.55, 18.4], 0.2, 0.9); p.neon([9.8, 20.9, 14.2, 20.9], 0.26, 1); p.neon([9.8, 19.8, 14.2, 19.8], 0.26, 1); for (let x = 10.2; x < 14; x += 0.62) lamp(p, x, 20.35, 0.2);
    // Apartment slabs, in families.
    for (const [x, w, h] of [[-57, 5, 9], [-50.6, 5, 9.6], [-42, 6, 12.6], [-35, 6, 13.2], [-28, 6, 12], [-19.6, 4.6, 9.4], [-14, 4.6, 10], [33, 5, 9], [39, 5, 9.6], [48.6, 4.2, 12], [54, 4.2, 12.6]] as const) {
      p.box(x, 0, w, h, 0.36); p.box(x - w * 0.2, h, w * 0.3, 0.8, 0.36); p.windows(x, 7.6, w - 0.5, h - 8, { lit: 0.62, size: 0.36, sx: 0.76, sy: 0.92 }); p.neon([x - w / 2, h, x + w / 2, h], 0.18, 0.55);
    }
    // Two-level bridge with its fountain row.
    p.box(0, 5.6, 128, 1.3, 0.4); p.box(0, 2.6, 128, 0.5, 0.4);
    for (let x = -60; x <= 60; x += 10) { p.box(x, 0, 1.5, 5.8, 0.42); p.solid([x - 2.2, 5.7, x + 2.2, 5.7, x + 0.7, 4.4, x - 0.7, 4.4], 0.42); }
    const g = p.g; g.lineWidth = 0.16;
    for (let x = -46; x <= 46; x += 2.3) { bulb(p, x, 5.7, 0.2, 0.95); g.strokeStyle = 'rgb(60,0,80)'; g.beginPath(); g.moveTo(x, 5.6); g.quadraticCurveTo(x + (x < 0 ? -1.2 : 1.2), 5, x + (x < 0 ? -1.7 : 1.7), 0.2); g.stroke(); }
    p.neon([-64, 6.9, 64, 6.9], 0.26, 1); p.neon([-64, 5.6, 64, 5.6], 0.14, 0.5); for (let x = -62; x < 64; x += 3) lamp(p, x, 7.5, 0.18, 0.8);
  },
  far(p) {
    const m = relief(16, 7, 0.028, 0.6);
    ground(p, -220, 220, 110, (x) => m(x) + 1.2 * Math.abs(Math.sin(x * 0.17)), 0.5);
    farCity(p, -200, 200, (x) => 7 + 3 * Math.sin(x * 0.06), { w0: 5, w1: 9, tops: ['flat'], lit: 0.3 });
    p.solid([-107, 0, -97, 0, ...profile(0, 40, 14, (y) => -102 + 5 * (1 - (y / 41) ** 1.8)), ...profile(40, 0, 14, (y) => -102 - 5 * (1 - (y / 41) ** 1.8))], 0.45); p.windows(-102, 2, 6.4, 27, { lit: 0.25, size: 0.55, sx: 1.4, sy: 1.8 });
  },
};

const rio: EnvArt = {
  near(p) {
    // Beachfront hotels following the bay, tallest at the far left.
    row(p, -62, -12, (x) => 4 + 7.5 * Math.min(1, Math.max(0, (-x - 8) / 40)), { gap: 0.12, w0: 3, w1: 5, lit: 0.5, lines: ['none', 'none', 'cap'], level: 0.35, tops: ['flat'] });
    row(p, 45, 60, () => 5, { gap: 0.25, lit: 0.4 });
    ground(p, 18.6, 43.4, 60, urca, 0.34); ground(p, -6, 22.8, 70, loaf, 0.42);
    // Floodlight climbing the rock, and lit rims.
    const g = p.g;
    for (const [f, x0, x1, h] of [[urca, 18.6, 43.4, 9], [loaf, -6, 22.8, 17]] as const) {
      const fade = g.createLinearGradient(0, 0, 0, h); fade.addColorStop(0, 'rgb(90,0,84)'); fade.addColorStop(0.55, 'rgb(90,0,26)'); fade.addColorStop(1, 'rgb(90,0,0)');
      g.beginPath(); g.moveTo(x0, 0); for (let x = x0; x <= x1; x += 0.3) g.lineTo(x, f(x)); g.lineTo(x1, 0); g.fillStyle = fade; g.fill();
      p.neon(curve(x0, x1, 110, f), 0.24, 0.85);
    }
    for (const [x, a, b] of [[6.4, 4, 12], [8.8, 7, 15.4], [11.2, 5, 11.4], [13, 8, 12]] as const) p.strut([x, a, x - 0.3, (a + b) / 2, x + 0.35, b], 0.2, 0.15);
    // Cable car: shore, low hill, high hill.
    const line = (x0: number, y0: number, x1: number, y1: number, sag: number): Fn => (x) => { const t = (x - x0) / (x1 - x0); return y0 + (y1 - y0) * t - sag * 4 * t * (1 - t); };
    const up = line(9.4, 19.2, 28, 10.6, 0.7), down = line(30.6, 10.4, 47, 2.6, 0.4);
    p.box(8.4, 18, 2.4, 1.3, 0.4); lamp(p, 7.9, 18.7, 0.24); lamp(p, 8.9, 18.7, 0.24); p.box(29.3, 9.4, 3.4, 1.2, 0.4); for (const x of [28.3, 29.3, 30.3]) lamp(p, x, 10, 0.24); p.box(47, 0, 3, 2.8, 0.4); lamp(p, 47, 1.6, 0.3);
    p.neon(curve(9.4, 28, 16, up), 0.15, 0.9); p.neon(curve(30.6, 47, 14, down), 0.15, 0.9);
    for (const [x, f] of [[19, up], [39.6, down]] as const) { const y = f(x); p.strut([x, y, x, y - 0.7], 0.14, 0.5); p.box(x, y - 1.9, 1.9, 1.2, 0.6); warm(p, rect(x - 0.7, y - 1.55, x + 0.7, y - 0.95), 1); }
    // Promenade with its wave mosaic.
    p.solid([-64, 0, -62, 2.1, -4, 2.1, 4, 0.7, 62, 0.7, 64, 0], 0.22);
    for (const o of [0, 1]) p.neon(curve(-61, -3, 180, (x) => 0.75 + o * 0.7 + 0.3 * Math.sin(x * 1.5)), 0.22, o ? 0.9 : 0.6);
    for (let x = -60; x < -4; x += 4.2) { p.strut([x, 2, x, 4.3], 0.13, 0.4); lamp(p, x, 4.4, 0.27); }
    for (const [x, h, l] of [[-56, 6, 0.6], [-46, 7.4, -0.8], [-43.4, 5.6, 0.9], [-34, 7, 0.7], [-26, 8, -0.9], [-23.6, 6.2, 0.9], [-14, 7.4, 1], [-8, 5.8, -0.7]] as const) palm(p, x, 1.9, h, l);
  },
  far(p) {
    const range: Fn = (x) => 8 + bump(-52, 20, 25)(x) + bump(-88, 34, 13)(x) + bump(95, 40, 12)(x) + bump(160, 26, 17)(x) + bump(-165, 30, 15)(x) + 0.9 * Math.sin(x * 0.19);
    ground(p, -220, 220, 140, range, 0.45);
    const y = range(-52); p.box(-52, y - 0.4, 0.9, 3.3, 0.8); p.neon([-52, y + 0.4, -52, y + 2.9], 0.5, 0.9); p.neon([-53.5, y + 2.1, -50.5, y + 2.1], 0.45, 0.9);
    sprinkle(p, -200, 200, (x) => range(x) * 0.7, 240, 0.28);
    farCity(p, -200, 200, () => 4, { gap: 0.4, tops: ['flat'] });
  },
};

const montreal: EnvArt = {
  near(p) {
    quay(p, 1, 3.4);
    // Geodesic dome.
    const cx = -36, cy = 5.4, r = 7.4, g = p.g, a0 = -0.62;
    g.save(); g.beginPath(); g.arc(cx, cy, r, a0, Math.PI - a0); g.closePath(); g.fillStyle = 'rgb(70,0,26)'; g.fill(); g.clip();
    g.lineWidth = 0.13; g.strokeStyle = 'rgb(60,0,135)';
    for (let i = -7; i <= 7; i++) for (const t of [0, Math.PI / 3, -Math.PI / 3]) {
      const d = r * Math.sin((i / 7.6) * (Math.PI / 2)), c = Math.cos(t), s = Math.sin(t), q = Math.sqrt(r * r - d * d), bow = d * 0.16;
      g.beginPath(); g.moveTo(cx - q * c - d * s, cy - q * s + d * c); g.quadraticCurveTo(cx - (d + bow) * s, cy + (d + bow) * c, cx + q * c - d * s, cy + q * s + d * c); g.stroke();
    }
    g.restore(); p.neonArc(cx, cy, r, a0, Math.PI - a0, 0.32, 1); p.box(cx, 0, 13, 1.3, 0.3);
    // Port sheds and grain silo.
    p.box(-52, 0, 12, 7, 0.32); for (let x = -57; x < -46; x += 2) p.strut([x, 0.8, x, 6.6], 0.16, 0.5); p.box(-50, 7, 5, 2, 0.32); p.neon([-58, 7, -46, 7], 0.18, 0.5); for (let x = -57; x < -46; x += 2) lamp(p, x + 1, 6.2, 0.2, 0.7);
    p.box(-10.5, 0, 9, 3, 0.32); p.solid([-15.2, 3, -5.8, 3, -7, 4.3, -14, 4.3], 0.25); p.windows(-10.5, 0.8, 8.4, 2, { lit: 0.7, size: 0.4, sx: 1, sy: 1.2 }); p.neon([-15, 3, -6, 3], 0.16, 0.5);
    // Clock tower on the pier.
    p.box(-21, 0, 6.4, 2.6, 0.4); p.solid([-23, 2, -19, 2, -19.3, 11, -22.7, 11], 0.6); wash(p, [-22.4, 2.8, -19.6, 2.8, -19.8, 10.6, -22.2, 10.6], 0.22, 0.6);
    for (const y of [4, 6, 8]) warm(p, rect(-21.3, y, -20.7, y + 1), 0.7);
    p.box(-21, 10.8, 4.4, 3.4, 0.6); lamp(p, -21, 12.5, 1.25, 0.95); p.neonArc(-21, 12.5, 1.42, 0, 7, 0.2, 1); p.strut([-21, 13.3, -21, 12.5, -20.4, 12.1], 0.18, 0.1);
    p.box(-21, 14.2, 3, 1.1, 0.6); p.disc(-21, 15.3, 1.3, 1.2, 0.6); p.strut([-21, 16, -21, 18], 0.2, 0.6); p.neon([-23.2, 14.2, -18.8, 14.2], 0.22, 0.95); p.neon([-22.9, 2.6, -22.6, 10.8], 0.18, 0.7); p.neon([-19.1, 2.6, -19.4, 10.8], 0.18, 0.7);
    // Cantilever bridge: towers at x = 8 and 36, light suspended span between.
    p.box(29, 7.2, 70, 0.9, 0.4);
    truss(p, -10, 54, 28, jcLow, jcTop, 0.17, 0.42);
    p.strut(curve(-10, 54, 64, jcTop), 0.42, 0.45); p.strut(curve(-10, 54, 64, jcLow), 0.42, 0.45);
    p.neon(curve(-10, 54, 96, jcTop), 0.3, 1); p.neon(curve(-10, 54, 96, jcLow), 0.18, 0.6); p.neon([-10, 8.1, 64, 8.1], 0.22, 0.8);
    for (const x of [-10, 8, 36, 54]) {
      p.solid([x - 1.5, 0, x + 1.5, 0, x + 1, 4.4, x - 1, 4.4], 0.5);
      if (x > 0 && x < 50) { p.box(x, 4, 0.9, 16, 0.5); p.neon([x, 4.4, x, 20], 0.26, 1); for (const s of [-0.7, 0.7]) p.solid([x + s - 0.25, 19.6, x + s + 0.25, 19.6, x + s, 22.2], 0.5); bulb(p, x, 20.8, 0.36); }
    }
    for (let x = -8; x < 64; x += 3) lamp(p, x, 7.6, 0.17, 0.8);
  },
  far(p) {
    const m: Fn = (x) => 4 + bump(-31, 52, 20)(x) + bump(12, 26, 5)(x) + 0.7 * Math.sin(x * 0.2);
    ground(p, -220, 220, 110, m, 0.42); sprinkle(p, -130, 70, m, 50);
    const y = m(-31) - 1.6; p.neon([-31, y, -31, y + 5.4], 0.7, 1); p.neon([-32.8, y + 3.6, -29.2, y + 3.6], 0.7, 1);
    farCity(p, -110, 60, bump(-20, 60, 15)); farCity(p, 60, 200, () => 5, { gap: 0.35 }); farCity(p, -200, -110, () => 5, { gap: 0.35 });
  },
};

const pavilion = (p: Pen, x: number, w: number, tiers: number, th: number, shrink: number): number => {
  let y = 1;
  p.solid([x - w * 0.56, 0, x + w * 0.56, 0, x + w * 0.52, 1.2, x - w * 0.52, 1.2], 0.45); p.neon([x - w * 0.52, 1.2, x + w * 0.52, 1.2], 0.16, 0.6);
  for (let i = 0; i < tiers; i++) {
    const tw = w * shrink ** i, bw = tw * 0.7, n = Math.max(2, Math.round(bw / 1.5));
    p.box(x, y, bw, th, 0.35); warm(p, rect(x - bw / 2 + 0.2, y + 0.35, x + bw / 2 - 0.2, y + th * 0.72), 0.5);
    for (let k = 0; k <= n; k++) p.box(x - bw / 2 + (bw * k) / n, y, 0.26, th, 0.2);
    y += th * 0.74; eaves(p, x, y, tw * 1.12, i === tiers - 1 ? th * 0.95 : th * 0.5, i === tiers - 1 ? tw * 0.12 : tw * 0.36); y += th * (i === tiers - 1 ? 0.9 : 0.36);
  }
  return y;
};
const liuyang: EnvArt = {
  near(p) {
    quay(p, 0.9, 0);
    // Riverside houses with horse-head gables.
    for (const [x, w, h] of [[-58, 6, 3.4], [-51, 6.6, 4], [-43, 5.6, 3.4], [-36.4, 6, 4.2], [-29, 5, 3.4], [51, 6, 3.8], [58, 6, 3.2]] as const) { p.box(x, 0, w, h, 0.4); p.windows(x, 0.8, w - 0.6, h - 0.8, { lit: 0.6, size: 0.5, sx: 1.3, sy: 1.4 }); eaves(p, x, h, w + 1.4, 1.7, w * 0.34, 0.5); }
    // Seven-tier pagoda.
    const top = pavilion(p, -20, 7.6, 7, 2.7, 0.9); p.strut([-20, top - 0.4, -20, top + 2.6], 0.24, 0.5); p.neon([-20, top, -20, top + 2.4], 0.2, 1); bulb(p, -20, top + 0.7, 0.4);
    // Riverside pavilion with wings.
    for (const x of [-7, 15]) pavilion(p, x, 7, 1, 3.4, 1);
    pavilion(p, 4, 15, 3, 3.6, 0.74); p.neon([2.9, 14.9, 5.1, 14.9], 0.24, 1);
    // Three-arched stone bridge.
    const deck: Fn = (x) => 1.2 + 5.2 * Math.max(0, Math.cos(((x - 34) / 14) * (Math.PI / 2))) ** 1.1;
    ground(p, 20, 48, 50, deck, 0.5);
    const g = p.g;
    for (const [x, a] of [[34, 3.6], [26.6, 2.5], [41.4, 2.5]] as const) { g.save(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(x, 0, a, 0, Math.PI); g.closePath(); g.fill(); g.restore(); p.neonArc(x, 0, a, 0.08, Math.PI - 0.08, 0.24, 0.95); }
    for (let x = 21; x < 48; x += 1.5) p.strut([x, deck(x), x, deck(x) + 0.75], 0.2, 0.5); p.neon(curve(20.4, 47.6, 50, (x) => deck(x) + 0.7), 0.22, 0.85); p.neon(curve(20.4, 47.6, 50, deck), 0.12, 0.45);
    // Lantern strings.
    for (const x of [-32.5, -12.4, 20.4, 48]) p.strut([x, 0, x, 8.4], 0.2, 0.4);
    lanterns(p, -60, 6.6, -32.5, 8.4, 19, 1.6, 0.4); lanterns(p, -32.5, 8.4, -12.4, 8.4, 13, 2, 0.4); lanterns(p, 20.4, 8.4, 48, 8.4, 18, -0.9, 0.4); lanterns(p, -12.4, 3.6, 20.4, 3.6, 21, 1, 0.34); lanterns(p, 48, 8.4, 62, 6.4, 9, 1.2, 0.4);
    // Fishing raft.
    p.solid([27, 0.6, 28.2, 0, 34, 0, 35.2, 0.7], 0.2); p.disc(29.4, 1.4, 0.4, 0.8, 0.15); p.disc(29.4, 2.3, 0.6, 0.22, 0.15); lamp(p, 33.8, 1.3, 0.34);
  },
  far(p) {
    ground(p, -220, 220, 120, (x) => relief(15, 8, 0.03, 3)(x) + 4 * Math.sin(x * 0.09) ** 4, 0.5);
    ground(p, -220, 220, 120, relief(8, 4, 0.05, 1), 0.32);
    farCity(p, -200, 200, () => 5, { gap: 0.45, tops: ['flat'] });
  },
};

const turret = (p: Pen, x: number, y: number, w: number, h: number, roof: number, level = 0.9): void => {
  p.box(x, y, w, h, 0.45); p.solid([x - w * 0.62, y + h, x + w * 0.62, y + h, x, y + h + roof], 0.3);
  p.neon([x - w * 0.62, y + h, x, y + h + roof, x + w * 0.62, y + h], 0.18, level); p.neon([x - w * 0.55, y + h, x + w * 0.55, y + h], 0.14, level * 0.6);
  for (let v = y + 1; v < y + h - 0.7; v += 1.7) if (p.rng() < 0.7) warm(p, rect(x - 0.17, v, x + 0.17, v + 0.62), 0.8);
};
const wall = (p: Pen, x0: number, x1: number, y: number, h: number): void => {
  p.box((x0 + x1) / 2, y, x1 - x0, h, 0.42); for (let x = x0 + 0.35; x < x1; x += 1.05) p.box(x, y + h, 0.55, 0.5, 0.42);
  p.neon([x0, y + h, x1, y + h], 0.16, 0.65); p.windows((x0 + x1) / 2, y + 0.5, x1 - x0 - 0.6, h - 0.5, { lit: 0.4, size: 0.34, sx: 1.2, sy: 1.4 });
};
const rhine: EnvArt = {
  near(p) {
    const left: Fn = (x) => { const t = Math.min(1, Math.max(0, (-10.5 - x) / 12)); return 0.9 + 10 * (t * t * (3 - 2 * t)) ** 0.8 - Math.max(0, -44 - x) * 0.42 + 0.35 * Math.sin(x * 1.3) * t; };
    const right: Fn = (x) => { const t = Math.min(1, Math.max(0, (x - 21) / 9)); return 0.9 + 7 * (t * t * (3 - 2 * t)) ** 0.8 - Math.max(0, x - 44) * 0.3 + 0.3 * Math.sin(x * 1.1) * t; };
    ground(p, -64, -8, 70, left, 0.26); ground(p, 20, 64, 60, right, 0.26);
    // Vine terraces: contour lines with little path lights.
    for (let k = 1; k <= 5; k++) {
      for (const [f, a, b] of [[left, -60, -12], [right, 23, 60]] as const) { const h: Fn = (x) => Math.min(f(x) - 0.5, f(x) * (k / 6) + 0.2); p.strut(curve(a, b, 40, h), 0.16, 0.7); for (let x = a + k; x < b; x += 3.7) if (p.rng() < 0.45) lamp(p, x, h(x) + 0.12, 0.13, 0.6); }
    }
    // The great castle.
    wall(p, -42, -22.5, 10.2, 2.2); wall(p, -37, -27, 11, 4.4);
    p.solid([-37.4, 15.4, -26.6, 15.4, -28, 17.8, -36, 17.8], 0.3); p.neon([-36, 17.8, -28, 17.8], 0.16, 0.7);
    turret(p, -42, 9.6, 2.6, 4.4, 3); turret(p, -37.2, 10.6, 2.2, 7, 3.4); turret(p, -31.6, 11, 3.2, 8.6, 5); turret(p, -26.6, 10.6, 2, 6, 3); turret(p, -22.4, 9.4, 2.4, 3.6, 2.6);
    p.strut([-31.6, 24.4, -31.6, 26], 0.14, 0.5); p.solid([-31.6, 26, -30, 25.6, -31.6, 25.1], 0.5);
    // Its smaller neighbour: a square keep.
    wall(p, 30.4, 42, 7, 2); p.box(34.4, 7, 3.6, 7.2, 0.45); for (const x of [32.9, 34.4, 35.9]) p.box(x, 14.2, 0.8, 0.7, 0.45); p.neon([32.6, 14.2, 36.2, 14.2], 0.2, 0.9); p.windows(34.4, 8.6, 3, 5, { lit: 0.6, size: 0.4, sx: 1.2, sy: 1.6 });
    p.neon([32.6, 8, 32.6, 14.2], 0.14, 0.55); p.neon([36.2, 8, 36.2, 14.2], 0.14, 0.55); turret(p, 41, 7, 2.2, 3.8, 2.8); turret(p, 30.6, 6.6, 1.8, 3, 2.2);
    // Village: gabled half-timbered fronts and a church.
    quay(p, 0.9, 0);
    p.box(9, 0, 6.6, 4, 0.4); p.solid([5.4, 4, 12.6, 4, 11.6, 6.4, 6.4, 6.4], 0.28); for (const x of [7.8, 9.6, 11.2]) warm(p, [x - 0.3, 1.6, x + 0.3, 1.6, x + 0.3, 3, x, 3.5, x - 0.3, 3], 0.75);
    turret(p, 4.6, 0, 2.6, 8, 6.4); lamp(p, 4.6, 6.6, 0.55, 0.9);
    for (const [x, w, h] of [[-7.4, 4.2, 3], [-3, 3.8, 3.8], [0.8, 3.4, 2.9], [15, 4, 3.4], [19, 3.6, 2.8]] as const) {
      const l = x - w / 2, r = x + w / 2; p.solid([l, 0, r, 0, r, h, x, h + w * 0.75, l, h], 0.4);
      for (const y of [1, h]) p.strut([l, y, r, y], 0.14, 1); p.strut([l, 1, x, h, r, 1], 0.12, 1); p.windows(x, 1, w - 0.6, h, { lit: 0.75, size: 0.46, sx: 1.05, sy: 1.35 }); p.neon([l - 0.3, h - 0.25, x, h + w * 0.75, r + 0.3, h - 0.25], 0.2, 0.75);
    }
    boat(p, -17, 11); boat(p, 25.5, 9);
  },
  far(p) {
    ground(p, -220, 220, 110, (x) => 9 + 0.0009 * x * x * 0.6 + 2.4 * Math.sin(x * 0.05) + Math.sin(x * 0.13), 0.5);
    ground(p, -220, 220, 110, (x) => 3.4 + 0.00035 * x * x + 1.5 * Math.sin(x * 0.045 + 2), 0.3); sprinkle(p, -200, 200, (x) => 5 + 0.0003 * x * x, 80);
    p.box(130, 18, 6, 6, 0.5); p.solid([126.6, 24, 133.4, 24, 130, 29], 0.5); p.box(138, 17, 11, 4, 0.5);
  },
};

/** Stone suspension tower with two pointed openings. */
const gothicTower = (p: Pen, x: number, h: number): void => {
  const g = p.g; p.solid([x - 2.9, 0, x + 2.9, 0, x + 2.4, h, x - 2.4, h], 0.5); p.box(x, h, 5.6, 0.7, 0.5);
  for (const s of [-1, 1]) {
    const c = x + s * 1.1, path = (): void => { g.beginPath(); g.moveTo(c - 0.62, 6); g.lineTo(c - 0.62, h - 4.2); g.quadraticCurveTo(c - 0.6, h - 2.7, c, h - 1.9); g.quadraticCurveTo(c + 0.6, h - 2.7, c + 0.62, h - 4.2); g.lineTo(c + 0.62, 6); };
    g.save(); g.globalCompositeOperation = 'destination-out'; path(); g.fill(); g.restore(); path(); g.lineWidth = 0.2; g.strokeStyle = 'rgb(60,0,235)'; g.stroke();
  }
  p.neon([x - 2.8, h + 0.7, x + 2.8, h + 0.7], 0.24, 1); for (const s of [-1, 1]) p.neon([x + s * 2.8, 1, x + s * 2.4, h], 0.2, 0.8);
};
/** Art-deco stepped tower: stacked [width, height] blocks. */
const deco = (p: Pen, x: number, blocks: readonly (readonly [number, number])[], level = 0.6, lit = 0.42): number => {
  let y = 0;
  blocks.forEach(([w, h], i) => { p.box(x, y, w, h + 0.1, 0.34); p.windows(x, y + (i ? 0.2 : 0.8), w - 0.5, h - (i ? 0.4 : 1), { lit, size: 0.32, sx: 0.66, sy: 0.82 }); y += h; p.neon([x - w / 2, y, x + w / 2, y], 0.18, level); });
  return y;
};
const newyork: EnvArt = {
  near(p) {
    row(p, -62, 14, (x) => 9 + 3 * Math.sin(x * 0.4), { shade: 0.4, gap: 0.2, w0: 3, w1: 5, lit: 0.35, size: 0.34, sx: 0.8, sy: 0.95, tops: ['flat', 'step', 'flat'] });
    for (const [x, b] of [[-56, [[5, 7], [3.4, 3], [1.8, 2]]], [-49.5, [[4.4, 10], [3, 3]]], [-42, [[5, 9], [3.8, 4], [2.4, 3]]], [-35.8, [[4, 7], [2.8, 3]]], [-20, [[4.6, 8], [3.4, 4.4], [2, 1.6]]], [2.4, [[5, 9], [3.8, 4.6], [2.4, 2.6]]], [8.4, [[4, 6.4], [2.6, 2.6]]]] as const) deco(p, x, b, 0.5);
    // Sunburst crown.
    let y = deco(p, -28, [[5.6, 7], [4.4, 5], [3.4, 5.4]], 0.7);
    const fan = (i: number): number[] => { const r = 1.7 - i * 0.36, b = y + i * 1.05; return curve(-28 - r, -28 + r, 14, (x) => b + r * 1.7 * Math.sqrt(Math.max(0, 1 - ((x + 28) / r) ** 2))); };
    for (let i = 0; i < 4; i++) p.solid(fan(i), 0.45);
    for (let i = 0; i < 4; i++) p.neon(fan(i), 0.15, 1);
    y += 4;
    p.solid([-28.35, y, -27.65, y, -28, y + 4.6], 0.5); p.neon([-28, y, -28, y + 4.4], 0.18, 1);
    // Great setback spire.
    y = deco(p, -9, [[9.6, 5], [7.4, 4.4], [5.6, 12.6], [4.4, 2.6], [3.2, 1.6]], 0.95, 0.5);
    for (const s of [-1, 1]) { p.neon([-9 + s * 2.8, 9.4, -9 + s * 2.8, 22], 0.22, 0.95); p.neon([-9 + s * 3.7, 5, -9 + s * 3.7, 9.4], 0.2, 0.8); p.neon([-9 + s * 0.9, 9.6, -9 + s * 0.9, 24.4], 0.16, 0.6); }
    p.solid([-10.2, y, -7.8, y, -8.4, y + 2.8, -9.6, y + 2.8], 0.45); wash(p, [-9.9, y + 0.2, -8.1, y + 0.2, -8.5, y + 2.6, -9.5, y + 2.6], 0.7); p.solid([-9.6, y + 2.8, -8.4, y + 2.8, -9, y + 4.4], 0.45);
    p.strut([-9, y + 3, -9, 34.4], 0.26, 0.5); p.neon([-9, y + 3, -9, 34.4], 0.2, 1); bulb(p, -9, 34.4, 0.3);
    quay(p, 0.8, 3.2);
    // Suspension bridge across the right half.
    const T0 = 19, T1 = 47, H = 15.6, main: Fn = (x) => 6.6 + (H - 6.6) * ((x - 33) / 14) ** 2, side: Fn = (x) => 5.6 + (H - 5.6) * Math.max(0, x < 33 ? (x - 3) / 16 : (65 - x) / 18) ** 1.35;
    const cable: Fn = (x) => (x > T0 && x < T1 ? main(x) : side(x));
    p.box(33.5, 4.6, 61, 0.9, 0.45); p.box(3, 0, 2.4, 5, 0.45);
    for (let x = 4.5; x < 64; x += 1.4) p.strut([x, 5.4, x, cable(x)], 0.1, 0.6);
    for (const t of [T0, T1]) for (let k = 1; k <= 5; k++) for (const s of [-1, 1]) p.strut([t, H, t + s * k * 2, 5.4], 0.1, 0.6);
    p.neon(curve(3, T0, 24, side), 0.3, 1); p.neon(curve(T0, T1, 40, main), 0.3, 1); p.neon(curve(T1, 64, 24, side), 0.3, 1); p.neon([3, 5.6, 64, 5.6], 0.24, 0.8);
    for (let x = 5; x < 64; x += 2.8) lamp(p, x, 5, 0.18, 0.8);
    gothicTower(p, T0, H); gothicTower(p, T1, H);
  },
  far(p) {
    farCity(p, -200, 40, (x) => 9 + bump(-90, 30, 12)(x) + bump(-15, 25, 6)(x), { w0: 3, w1: 7, tops: ['flat', 'step', 'spire', 'step'], lit: 0.28 });
    farCity(p, 40, 200, (x) => 5 + bump(130, 25, 13)(x), { tops: ['flat', 'step'] });
    p.solid([-96, 0, -88, 0, -90, 30, -94, 30], 0.45); p.strut([-92, 30, -92, 38], 0.6, 0.45); p.windows(-92, 1, 4, 27, { lit: 0.3, size: 0.55, sx: 1.3, sy: 1.7 });
  },
};

const taipei: EnvArt = {
  near(p) {
    quay(p, 0.8, 3.4);
    row(p, -60, -9, (x) => 6.2 + 2.4 * Math.sin(x * 0.33), { gap: 0.2, w0: 3, w1: 5.4, lines: ['none', 'none', 'cap'], level: 0.45, tops: ['flat', 'flat', 'step', 'round'], lit: 0.45 });
    row(p, 9, 60, (x) => 6 + 2.6 * Math.sin(x * 0.27 + 2), { gap: 0.2, w0: 3, w1: 5.4, lines: ['none', 'none', 'cap'], level: 0.45, tops: ['flat', 'flat', 'step', 'slope'], lit: 0.45 });
    // Podium, then a leaning-in base.
    p.box(0, 0, 14, 3, 0.4); p.windows(0, 0.8, 13, 2, { lit: 0.8, size: 0.4, sx: 0.9, sy: 1 }); p.neon([-7, 3, 7, 3], 0.22, 0.8);
    p.solid([-4.9, 0, 4.9, 0, 3.4, TIER_Y, -3.4, TIER_Y], 0.45); p.windows(0, 3.4, 6.2, TIER_Y - 4, { lit: 0.5, size: 0.3, sx: 0.62, sy: 0.8 });
    for (const s of [-1, 1]) p.neon([s * 4.5, 3, s * 3.4, TIER_Y - 0.2], 0.24, 0.9);
    lamp(p, 0, TIER_Y - 1.4, 0.75, 0.9); p.neonArc(0, TIER_Y - 1.4, 0.85, 0, 7, 0.16, 1);
    // Eight flaring segments.
    for (let i = 0; i < 8; i++) {
      const y = TIER_Y + i * TIER_H, t = y + TIER_H;
      p.solid([-2.75, y, 2.75, y, 3.75, t - 0.35, 3.9, t, -3.9, t, -3.75, t - 0.35], 0.45); p.windows(0, y + 0.1, 5.2, TIER_H - 0.5, { lit: 0.5, size: 0.28, sx: 0.58, sy: 0.7 });
      for (const s of [-1, 1]) { p.neon([s * 2.75, y + 0.1, s * 3.75, t - 0.35], 0.2, 0.75); p.neon([s * 0.55, y + 0.3, s * 0.75, t - 0.4], 0.12, 0.35); }
      p.neon([-3.9, t - 0.12, 3.9, t - 0.12], 0.32, 1);
    }
    const y = TIER_Y + 8 * TIER_H;
    for (const [w, a, b] of [[4.4, 0, 1.3], [3.2, 1.3, 2.5], [2, 2.5, 3.7]] as const) { p.solid([-w / 2, y + a, w / 2, y + a, w / 2 + 0.2, y + b, -w / 2 - 0.2, y + b], 0.45); p.neon([-w / 2 - 0.2, y + b, w / 2 + 0.2, y + b], 0.22, 0.9); }
    p.solid([-0.55, y + 3.7, 0.55, y + 3.7, 0.16, 45, -0.16, 45], 0.5); p.neon([0, y + 3.8, 0, 46.2], 0.26, 1); bulb(p, 0, y + 5.2, 0.42);
  },
  far(p) {
    ground(p, -220, 220, 120, (x) => relief(17, 7, 0.024, 2.6)(x) + 1.2 * Math.sin(x * 0.16), 0.5);
    ground(p, -220, 220, 120, relief(8, 4, 0.04, 0.5), 0.34);
    farCity(p, -200, 200, (x) => 6 + 2 * Math.sin(x * 0.05), { gap: 0.2, tops: ['flat', 'flat', 'step'] });
  },
};

export const SKYLINES: Record<Place, EnvArt> = { nagaoka, hanabi, dubai, sydney, singapore, london, paris, hongkong, seoul, rio, montreal, liuyang, rhine, newyork, taipei };

// ---------------------------------------------------------------- launch points

type Points = Record<string, readonly [number, number]>;
/** Points at regular x along a line or curve: prefix1, prefix2, ... from left to right. */
const along = (prefix: string, n: number, x0: number, x1: number, f: Fn): Points =>
  Object.fromEntries(Array.from({ length: n }, (_, i) => { const x = x0 + ((x1 - x0) * i) / (n - 1); return [`${prefix}${i + 1}`, [x, f(x)] as const]; }));
const setbacks: Points = Object.fromEntries(SPIRE_L.flatMap(([h, w], i) => [[`l${i + 1}L`, [-w, h] as const], [`l${i + 1}R`, [SPIRE_R[i]![1], SPIRE_R[i]![0]] as const]]));
const tiers: Points = Object.fromEntries(Array.from({ length: 8 }, (_, i) => TIER_Y + (i + 1) * TIER_H).flatMap((y, i) => [[`t${i + 1}L`, [-3.9, y] as const], [`t${i + 1}R`, [3.9, y] as const]]));

/** Named launch points in world units. `rim` entries are [radius, 0], measured from `hub`. */
export const ANCHORS: Record<Place, Points> = {
  nagaoka: { ...along('bank', 9, -56, 56, () => 1.5), ...along('pier', 7, -48, 48, () => 9.7), bridgeL: [-60, 5.5], bridgeR: [60, 5.5] },
  hanabi: { ...along('bank', 5, -40, 40, () => 0.5), stage: [-9, 11.6], poleL: [-30, 8.6], poleC: [13, 8.6], poleR: [31, 8.6] },
  dubai: { base: [0, 1.8], ...setbacks, top: [0, 46.4], sail: [-34.6, 19], bladeL: [-20.3, 12.5], twist: [19.5, 15], ...along('fountain', 7, -24, 24, () => 0.3) },
  sydney: { deckL: [-30, 8.7], deckR: [30, 8.7], archTop: [0, 26], pylonL: [-37.2, 15.4], pylonR: [37.2, 15.4], ...along('arch', 9, -30, 30, archHi), ...along('deck', 9, -32, 32, () => 8.7), sail: [26, 10.1], sailL: [13.2, 7.5] },
  singapore: { tower1: [-11, 25.6], tower2: [0, 25.5], tower3: [11, 25.6], deckL: [-16.4, 25.9], deckR: [21, 26], lotus: [-25, 8.4], domeL: [21.6, 5], domeR: [45.5, 6.6], tree1: [-47.6, 10], tree2: [-42.5, 8.4], tree3: [-37.5, 11.4], hub: [32, 11.2], rim: [9, 0], ...along('bay', 5, -32, 32, () => 0.3) },
  london: { hub: [0, 19], rim: [16, 0], clock: [-28.5, 25.6], bridgeL: [29.5, 14.6], bridgeR: [41.5, 14.6], bridgeMid: [35.5, 9.5], frameL: [-7, 0.5], frameR: [7, 0.5], ...along('river', 5, -32, 32, () => 0.3) },
  paris: { base: [0, 0.5], archTop: [0, 6.6], legL: [-7.4, 1], legR: [7.4, 1], first: [0, 8.3], firstL: [-5.9, 8.3], firstR: [5.9, 8.3], second: [0, 16], secondL: [-3.6, 16], secondR: [3.6, 16], third: [0, 37.9], top: [0, 44], gardenL: [-14.9, 0.8], gardenR: [14.9, 0.8] },
  hongkong: { braced: [-12, 25.4], crown: [11.6, 28], roof1: [-41.5, 14], roof2: [-29.4, 19.2], roof3: [-3.6, 14.4], roof4: [20, 17.5], roof5: [31.6, 22.8], roof6: [48, 14.6], hall: [25, 5.5], junk: [-25, 10.5], ...along('barge', 5, -36, 36, () => 0.3) },
  seoul: { tower: [12, 26.5], hill: [12, 14], ...along('nozzle', 9, -44, 44, () => 5.7), deckL: [-40, 6.9], deckR: [40, 6.9], roofL: [-35, 13.2], roofR: [39, 9.6] },
  rio: { loaf: [8.2, 19.3], urca: [29.3, 10.6], cable: [19, 13.8], ...along('beach', 5, -52, -8, () => 2.1), ...along('bay', 5, -36, 36, () => 0.3), shore: [47, 2.8] },
  montreal: { towerL: [8, 22.2], towerR: [36, 22.2], span: [22, 12], deckL: [-8, 8.1], deckR: [52, 8.1], ...along('truss', 7, -6, 50, jcTop), clock: [-21, 18], dome: [-36, 12.8], ...along('pier', 5, -36, 36, () => 1) },
  liuyang: { pagoda: [-20, 25.7], pavilion: [4, 14.9], wingL: [-7, 6.5], wingR: [15, 6.5], bridge: [34, 7.1], bridgeL: [22, 2.6], bridgeR: [46, 2.6], ...along('river', 7, -42, 42, () => 0.3) },
  rhine: { castleL: [-31.6, 26], castleR: [34.4, 14.9], turretL: [-42, 17], turretR: [41, 13.6], bluffL: [-22, 11], bluffR: [30, 8.6], church: [4.6, 14.4], boatL: [-17, 2.4], boatR: [25.5, 2.4], ...along('river', 5, -32, 32, () => 0.3) },
  newyork: { spire: [-9, 34.4], setbackL: [-12.7, 9.4], setbackR: [-5.3, 9.4], crown: [-28, 25.8], roofL: [-42, 16], roofR: [2.4, 16.2], bridgeL: [19, 16.3], bridgeR: [47, 16.3], span: [33, 6.6], ...along('barge', 5, -36, 36, () => 0.3) },
  taipei: { base: [0, 3], shoulder: [0, TIER_Y], ...tiers, top: [0, 46.2], cityL: [-28, 8], cityR: [28, 8] },
};
