/**
 * The drawings of the drone symphony. Each is a set of strokes (x right, y up, z towards the watcher,
 * in any unit: the swarm measures them and fits them to the sky); every light keeps its own place along
 * a stroke, so when a stroke moves, the drawing moves. Pure functions of time: no randomness, no DOM (bar free text).
 */
import type { RGB } from '../engine/particle';
import { C, hue, mix, scale } from '../fireworks/palette';
import { textPoints } from '../fireworks/shapes';

/** x, y, z, r, g, b of one light. */
export type Light = number[];
export interface Stroke {
  /** Writes position and colour at `u` (0..1 along the stroke), `t` seconds into the formation. */
  at(u: number, t: number, p: Light): void;
  closed?: boolean;
  /** A fixed number of lights (eyes, markers) instead of a share by length. */
  n?: number;
}
/** `pad` widens the measured drawing, to leave sky beside it. */
export interface Formation { strokes: Stroke[]; pad?: number }

export const formationNames = ['sun', 'parol', 'butterfly', 'whale', 'jeepney', 'heart', 'globe', 'phoenix', 'dragon', 'kidlat', 'year', 'constellation'] as const;
export type FormationName = (typeof formationNames)[number];

const TAU = Math.PI * 2;
type XY = readonly [number, number];
type Warp = (x: number, y: number, t: number, p: Light, u: number) => void;

const paint = (p: Light, c: RGB): void => { p[3] = c[0]; p[4] = c[1]; p[5] = c[2]; };
const put = (p: Light, x: number, y: number, z = 0): void => { p[0] = x; p[1] = y; p[2] = z; };

/** A polyline walked at even speed, so lights sit evenly whatever the vertices do. */
function path(pts: readonly XY[], closed = false): (u: number) => XY {
  const q = closed ? [...pts, pts[0]!] : pts;
  const cum = [0];
  for (let i = 1; i < q.length; i++) cum.push(cum[i - 1]! + Math.hypot(q[i]![0] - q[i - 1]![0], q[i]![1] - q[i - 1]![1]));
  const total = cum[cum.length - 1]!;
  return (u) => {
    const d = u * total; let i = 1;
    while (i < q.length - 1 && cum[i]! < d) i++;
    const f = (d - cum[i - 1]!) / (cum[i]! - cum[i - 1]! || 1);
    return [q[i - 1]![0] + (q[i]![0] - q[i - 1]![0]) * f, q[i - 1]![1] + (q[i]![1] - q[i - 1]![1]) * f];
  };
}

/** A Catmull-Rom curve through the points, for bodies that should not have corners. */
function smooth(pts: readonly XY[], closed = false): XY[] {
  const n = pts.length; const out: XY[] = [];
  const g = (i: number): XY => pts[closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i))]!;
  for (let i = 0; i < (closed ? n : n - 1); i++) for (let k = 0; k < 6; k++) {
    const t = k / 6; const [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)];
    const f = (j: 0 | 1): number => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t);
    out.push([f(0), f(1)]);
  }
  if (!closed) out.push(pts[n - 1]!);
  return out;
}

/** A stroke along fixed points, then moved by `warp`. */
function line(pts: readonly XY[], col: RGB | ((u: number, t: number) => RGB), warp?: Warp, closed = false, n?: number): Stroke {
  const at = path(pts, closed);
  return { closed, ...(n === undefined ? {} : { n }), at: (u, t, p) => { const [x, y] = at(u); put(p, x, y); paint(p, typeof col === 'function' ? col(u, t) : col); warp?.(x, y, t, p, u); } };
}
const ring = (cx: number, cy: number, rx: number, ry: number, k = 48): XY[] => Array.from({ length: k }, (_, i) => [cx + Math.cos((i / k) * TAU) * rx, cy + Math.sin((i / k) * TAU) * ry]);
const star = (cx: number, cy: number, r: number, a0 = Math.PI / 2): XY[] => Array.from({ length: 10 }, (_, i) => { const a = a0 + (i * TAU) / 10; const l = r * (i % 2 ? 0.42 : 1); return [cx + Math.cos(a) * l, cy + Math.sin(a) * l]; });
const mirror = (pts: readonly XY[]): XY[] => pts.map(([x, y]) => [-x, y]);

/* ---------- the flag ---------- */
function sun(): Formation {
  const gold = scale(C.gold, 0.9);
  const strokes: Stroke[] = [
    line(ring(0, 0, 0.135, 0.135), gold, (x, y, t, p) => { const s = 1 + 0.06 * Math.sin(t * 3); put(p, x * s, y * s, 0.06); }, true),
    line(ring(0, 0, 0.075, 0.075), scale(C.champagne, 0.8), (x, y, t, p) => { const s = 1 + 0.12 * Math.sin(t * 3 - 1); put(p, x * s, y * s, 0.1); }, true),
  ];
  for (let i = 0; i < 8; i++) {
    const a = Math.PI / 2 + (i * TAU) / 8; const at = (r: number, d: number): XY => [Math.cos(a + d) * r, Math.sin(a + d) * r];
    // The rays reach out one after another, round the disc.
    const grow: Warp = (x, y, t, p) => { const r = Math.hypot(x, y); const s = (r + (r - 0.17) * 0.22 * Math.sin(t * 3.2 - (i * TAU) / 8)) / r; put(p, x * s, y * s); };
    strokes.push(line([at(0.175, -0.2), at(0.34, 0), at(0.175, 0.2)], gold, grow));
    strokes.push(line([at(0.18, 0), at(0.27, 0)], scale(C.amber, 0.9), grow));
  }
  ([[-0.56, 0.37, 0], [-0.56, -0.37, 1], [0.6, 0, 2]] as const).forEach(([cx, cy, q]) => {
    strokes.push(line(star(cx, cy, 0.125), gold, (x, y, t, p) => { const a = Math.sin(t * 1.4 + q * 2) * 0.35; const c = Math.cos(a); const s = Math.sin(a); put(p, cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c, 0.04 * q); }, true));
  });
  return { strokes };
}

/* ---------- parol ---------- */
function parol(): Formation {
  const turn = (t: number): number => Math.sin(t * 1.2) * 0.16;
  const sway: Warp = (x, y, t, p) => { const a = turn(t); const c = Math.cos(a); const s = Math.sin(a); put(p, x * c - (y - 0.11) * s, 0.11 + x * s + (y - 0.11) * c, Math.sin(t * 1.2 + x * 3) * 0.05); };
  const chase = (hi: RGB, lo: RGB, n: number, speed: number) => (u: number, t: number): RGB => (((Math.floor(u * n - t * speed) % 3) + 3) % 3 === 0 ? hi : lo);
  const strokes = [
    line(star(0, 0.11, 0.335), scale(C.red, 0.95), sway, true),
    line(star(0, 0.11, 0.19), scale(C.gold, 0.8), sway, true),
    line(ring(0, 0.11, 0.385, 0.385), chase(scale(C.white, 1.1), scale(C.gold, 0.25), 36, 7), sway, true),
    line(ring(0, 0.11, 0.05, 0.05), scale(C.champagne, 0.9), sway, true),
  ];
  // Paper tails from the two lower points, swinging a beat behind.
  for (const s of [-1, 1]) for (const k of [0, 1]) {
    const x0 = s * (0.197 + k * 0.012); const x1 = s * (0.25 + k * 0.08);
    strokes.push(line([[x0, -0.16], [x1, -0.5 + k * 0.05]], chase(scale(C.green, 0.9), k ? scale(C.red, 0.5) : scale(C.gold, 0.5), 9, -5), (x, y, t, p) => { const d = -0.16 - y; put(p, x + Math.sin(t * 3 - d * 9 + s) * d * 0.16, y); }));
  }
  return { strokes };
}

/* ---------- butterfly ---------- */
function butterfly(): Formation {
  const upper = smooth([[0.035, 0.05], [0.16, 0.28], [0.4, 0.45], [0.6, 0.46], [0.66, 0.32], [0.56, 0.12], [0.36, 0.03], [0.14, 0]], true);
  const lower = smooth([[0.035, -0.02], [0.22, -0.03], [0.4, -0.12], [0.43, -0.29], [0.32, -0.44], [0.17, -0.42], [0.07, -0.24]], true);
  // Wings open and close about the body, coming towards the watcher as they close.
  const flap: Warp = (x, y, t, p) => { const a = 0.62 + 0.55 * Math.sin(t * 3.4 - Math.abs(y)); const open = 0.52 - 0.5 * Math.cos(Math.PI * Math.min(1, a / 1.2)); const w = 1 - open * 0.55; put(p, x * w, y + Math.sin(t * 3.4) * 0.03 + Math.abs(x) * (1 - w) * 0.35, Math.abs(x) * (1 - w) * 0.8); };
  const strokes: Stroke[] = [];
  for (const s of [1, -1]) {
    const m = (pts: readonly XY[]): readonly XY[] => (s > 0 ? pts : mirror(pts));
    strokes.push(line(m(upper), scale(C.turq, 0.85), flap, true), line(m(lower), scale(C.violet, 0.9), flap, true));
    strokes.push(line(m(ring(0.44, 0.29, 0.085, 0.085, 20)), scale(C.pink, 0.9), flap, true), line(m(ring(0.27, -0.26, 0.055, 0.055, 16)), scale(C.gold, 0.9), flap, true));
    strokes.push(line(m([[0.06, 0.05], [0.34, 0.27]]), scale(C.cyan, 0.45), flap), line(m([[0.06, -0.04], [0.2, -0.2]]), scale(C.pink, 0.45), flap));
    strokes.push(line(m(smooth([[0.015, 0.16], [0.07, 0.32], [0.14, 0.4]])), scale(C.champagne, 0.7)), line(m([[0.15, 0.41], [0.16, 0.415]]), scale(C.white, 1.2), undefined, false, 1));
  }
  strokes.push(line(ring(0, -0.04, 0.025, 0.17, 28), scale(C.gold, 0.9), undefined, true), line(ring(0, 0.155, 0.032, 0.032, 14), scale(C.gold, 0.9), undefined, true));
  return { strokes };
}

/* ---------- whale ---------- */
function whale(): Formation {
  // Faces left. Everything aft of the middle rides one wave, most at the flukes.
  const swim: Warp = (x, y, t, p) => { const d = Math.max(0, x + 0.25) / 1.25; put(p, x, y + Math.sin(t * 2.6 - x * 2.4) * 0.16 * d * d + Math.sin(t * 1.3) * 0.015, Math.sin(t * 2.6 - x * 2.4) * 0.05 * d); };
  const blue = scale(C.ice, 0.8); const deep = scale(C.blue, 0.9);
  const strokes = [
    line(smooth([[-0.93, -0.05], [-0.9, 0.11], [-0.74, 0.23], [-0.48, 0.28], [-0.16, 0.25], [0.18, 0.16], [0.46, 0.07], [0.68, 0.045]]), blue, swim),
    line(smooth([[-0.93, -0.05], [-0.8, -0.2], [-0.52, -0.29], [-0.2, -0.28], [0.1, -0.2], [0.42, -0.08], [0.68, -0.025]]), blue, swim),
    // Flukes: two swept lobes with a notch between.
    line(smooth([[0.68, 0.045], [0.82, 0.13], [0.99, 0.27], [0.96, 0.11], [0.88, 0.015], [0.97, -0.09], [0.99, -0.24], [0.82, -0.12], [0.68, -0.025]]), blue, swim),
    line(smooth([[-0.93, -0.06], [-0.74, -0.085], [-0.55, -0.075], [-0.43, -0.03]]), scale(C.white, 0.65), swim),
    line(ring(-0.62, 0.035, 0.028, 0.028, 10), scale(C.white, 1.1), swim, true),
    line(smooth([[-0.4, -0.13], [-0.25, -0.34], [-0.06, -0.44], [-0.14, -0.26], [-0.26, -0.13]]), scale(C.cyan, 0.75), (x, y, t, p) => { const d = Math.max(0, -0.13 - y); put(p, x + Math.sin(t * 2.6) * d * 0.25, y + Math.sin(t * 2.6) * d * 0.1, d * 0.3); }),
    // Throat pleats.
    line(smooth([[-0.84, -0.14], [-0.62, -0.19], [-0.38, -0.2]]), deep, swim),
    line(smooth([[-0.72, -0.235], [-0.5, -0.245], [-0.32, -0.235]]), deep, swim),
  ];
  // The spout surges and sinks, parting as it goes. (Nothing here jumps: a light must never teleport.)
  for (const [dx, q] of [[-0.19, 0], [-0.06, 1], [0.07, 2], [0.18, 3]] as const) {
    strokes.push({ n: 6, at: (u, t, p) => { const v = u * (0.72 + 0.28 * Math.sin(t * 2.6 - q * 0.4)); put(p, -0.55 + dx * v, 0.31 + v * 0.4 - v * v * 0.2, 0); paint(p, scale(C.white, 0.9 * (1 - v * v * 0.7))); } });
  }
  return { strokes };
}

/* ---------- jeepney ---------- */
function jeepney(): Formation {
  // Drives to the right: the body bounces on its springs, the wheels turn and the road runs back.
  const bob: Warp = (x, y, t, p) => put(p, x + Math.sin(t * 1.1) * 0.035, y + Math.abs(Math.sin(t * 7)) * 0.016);
  const steel = scale(C.silver, 0.85); const red = scale(C.red, 0.95); const gold = scale(C.gold, 0.85); const blue = scale(C.blue, 1); const win = scale(C.ice, 0.55);
  const flags = (u: number, t: number): RGB => [red, gold, blue, scale(C.green, 0.9)][((Math.floor(u * 12 - t * 4) % 4) + 4) % 4]!;
  const strokes: Stroke[] = [
    // Long roof, short upright windscreen, then the flat hood that makes it a jeep.
    line([[-0.95, -0.22], [-0.95, 0.24], [-0.86, 0.31], [0.34, 0.31], [0.45, 0.07], [0.82, 0.055], [0.9, -0.01], [0.9, -0.22]], steel, bob),
    line([[-0.95, -0.22], [-0.85, -0.22]], steel, bob), line([[-0.37, -0.22], [0.33, -0.22]], steel, bob), line([[0.81, -0.22], [0.96, -0.22]], steel, bob),
    line([[-0.83, 0.385], [0.28, 0.385]], flags, bob),
    line([[-0.83, 0.31], [-0.83, 0.385]], steel, bob), line([[0.28, 0.31], [0.28, 0.385]], steel, bob),
    line([[-0.92, -0.035], [0.43, -0.035]], red, bob), line([[-0.92, -0.105], [0.88, -0.105]], gold, bob), line([[-0.92, -0.165], [-0.86, -0.165]], blue, bob), line([[-0.35, -0.165], [0.31, -0.165]], blue, bob),
    line([[0.24, 0.245], [0.33, 0.245], [0.405, 0.07], [0.24, 0.07]], win, bob, true),
    // Headlamp and its beam.
    line(ring(0.87, -0.045, 0.028, 0.028, 8), scale(C.white, 1.3), bob, true),
    line([[0.93, -0.03], [1.1, 0.02]], scale(C.champagne, 0.35), bob), line([[0.93, -0.06], [1.1, -0.11]], scale(C.champagne, 0.35), bob),
    // The chrome horse on the hood.
    line([[0.66, 0.055], [0.69, 0.15], [0.76, 0.19], [0.79, 0.15]], scale(C.white, 1), bob), line([[0.69, 0.15], [0.62, 0.13]], scale(C.white, 1), bob),
    line([[0.52, -0.01], [0.78, -0.01]], win, bob),
  ];
  for (let i = 0; i < 4; i++) { const x = -0.87 + i * 0.27; strokes.push(line([[x, 0.07], [x + 0.19, 0.07], [x + 0.19, 0.235], [x, 0.235]], win, bob, true)); }
  for (const cx of [-0.61, 0.57]) {
    const roll: Warp = (x, y, t, p) => { const a = -t * 4.2; const c = Math.cos(a); const s = Math.sin(a); put(p, cx + (x - cx) * c - (y + 0.26) * s + Math.sin(t * 1.1) * 0.035, -0.26 + (x - cx) * s + (y + 0.26) * c, 0.07); };
    strokes.push(line(ring(cx, -0.26, 0.17, 0.17), scale(C.white, 0.75), roll, true));
    for (let k = 0; k < 3; k++) { const a = (k * Math.PI) / 3; strokes.push(line([[cx + Math.cos(a) * 0.125, -0.26 + Math.sin(a) * 0.125], [cx - Math.cos(a) * 0.125, -0.26 - Math.sin(a) * 0.125]], k ? gold : red, roll)); }
  }
  strokes.push({ n: 30, at: (u, t, p) => { const dash = Math.floor(u * 30 + t * 13) % 5 < 3 ? 1 : 0; put(p, -1.08 + u * 2.16, -0.48); paint(p, scale(C.amber, 0.6 * dash * Math.min(1, 0.2 + u * 6, 0.2 + (1 - u) * 6))); } });
  return { strokes };
}

/* ---------- heart ---------- */
function heart(): Formation {
  const shape = (k: number): XY[] => Array.from({ length: 80 }, (_, i) => { const a = (i / 80) * TAU; return [(k * 16 * Math.sin(a) ** 3) / 31, (k * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a) + 2.6)) / 31]; });
  // Lub-dub once every two beats of the show's 100 bpm.
  const beat = (t: number): number => { const v = (t % 1.2) / 1.2; return Math.exp(-(((v - 0.1) / 0.07) ** 2)) + 0.6 * Math.exp(-(((v - 0.34) / 0.07) ** 2)); };
  const pump = (k: number, z: number): Warp => (x, y, t, p) => { const s = 1 + k * beat(t - z); put(p, x * s, y * s, z + beat(t) * k); };
  return { strokes: [
    line(shape(1), scale(C.red, 1), pump(0.09, 0), true),
    line(shape(0.78), scale(C.rose, 0.85), pump(0.12, 0.08), true),
    line(shape(0.5), scale(C.pink, 0.7), pump(0.18, 0.16), true),
  ] };
}

/* ---------- globe ---------- */
const LANDS: readonly (readonly XY[])[] = [
  // Eurasia
  [[-9, 37], [-9, 43], [-2, 44], [-4, 48], [8, 54], [20, 57], [25, 65], [14, 68], [26, 71], [44, 68], [70, 73], [105, 77], [140, 72], [178, 66], [162, 60], [156, 51], [142, 54], [131, 43], [127, 35], [122, 39], [118, 38], [122, 30], [115, 22], [108, 21], [109, 12], [105, 9], [100, 13], [104, 1], [98, 8], [94, 18], [88, 22], [80, 15], [77, 8], [72, 20], [66, 25], [57, 25], [59, 22], [52, 17], [43, 13], [34, 28], [36, 36], [27, 37], [22, 37], [13, 45], [3, 43], [-5, 36]],
  // Africa
  [[-17, 15], [-9, 32], [-5, 36], [10, 37], [32, 31], [39, 16], [43, 12], [51, 12], [40, -3], [40, -15], [33, -28], [18, -34], [12, -17], [9, 4], [-8, 5]],
  // Australia
  [[114, -22], [122, -17], [130, -12], [136, -12], [136, -16], [142, -11], [146, -19], [153, -28], [150, -37], [140, -38], [132, -32], [115, -34]],
  // North America
  [[-167, 66], [-155, 71], [-95, 70], [-80, 63], [-64, 60], [-56, 50], [-70, 43], [-76, 35], [-81, 26], [-90, 30], [-97, 26], [-95, 18], [-84, 10], [-105, 21], [-124, 40], [-125, 49], [-150, 60]],
  // South America
  [[-80, 9], [-60, 10], [-50, 0], [-35, -7], [-40, -22], [-57, -37], [-68, -54], [-74, -48], [-71, -20], [-81, -5]],
  // Japan, Borneo, New Guinea
  [[130, 32], [136, 35], [141, 37], [142, 45]], [[109, 1], [115, 6], [119, 1], [116, -4], [110, -3], [109, 1]], [[132, -1], [141, -3], [150, -10], [141, -9], [132, -1]],
];
function globe(): Formation {
  const R = 0.485; const D = Math.PI / 180;
  // The world turns eastwards under us, with Asia facing as it arrives.
  const onSphere = (lon: number, lat: number, t: number, p: Light, col: RGB, back: number): void => {
    const l = (lon - 150 + t * 16) * D; const f = lat * D; const x = Math.cos(f) * Math.sin(l); const y = Math.sin(f); const z = Math.cos(f) * Math.cos(l);
    // Tipped a little, to look down on the north.
    const y2 = y * 0.956 - z * 0.292; const z2 = y * 0.292 + z * 0.956;
    put(p, x * R, y2 * R, z2 * R * 0.6);
    paint(p, scale(col, z2 > 0.05 ? 0.55 + 0.45 * z2 : back));
  };
  const geo = (pts: readonly XY[], col: RGB, back: number, n?: number, closed = true): Stroke => {
    const at = path(pts, closed);
    return { closed, ...(n === undefined ? {} : { n }), at: (u, t, p) => { const [lo, la] = at(u); onSphere(lo, la, t, p, col, back); } };
  };
  const strokes: Stroke[] = [line(ring(0, 0, R, R, 72), scale(C.blue, 1), undefined, true)];
  LANDS.forEach((l, i) => strokes.push(geo(l, scale(C.green, 0.95), 0, undefined, i < 5)));
  for (const lat of [-35, 0, 35]) strokes.push(geo(Array.from({ length: 37 }, (_, i) => [i * 10 - 180, lat] as XY), scale(C.blue, 0.3), 0.03, 26, false));
  // Home: the Philippines, the one gold mark on the world.
  strokes.push(geo(ring(122, 12, 3.5, 6, 10), scale(C.gold, 1.5), 0, 12));
  strokes.push(geo(ring(122, 12, 12, 14, 16), scale(C.champagne, 0.55), 0, 16));
  return { strokes };
}

/* ---------- phoenix ---------- */
function phoenix(): Formation {
  const beat = (t: number): number => Math.sin(t * 3);
  // Each wing turns about its shoulder; the outer part lags, which is what reads as a wingbeat.
  const wing = (s: number): Warp => (x, y, t, p) => {
    const d = Math.max(0, Math.abs(x) - 0.06); const a = 0.34 * beat(t - d * 0.55) * Math.min(1, d * 2.6);
    put(p, s * (0.06 + d * Math.cos(a) - (y - 0.06) * Math.sin(a) * 0.4), y + d * Math.sin(a) * 1.05, d * 0.35 * (1 - Math.cos(a) * 0.6) + 0.1 * Math.sin(a));
  };
  const strokes: Stroke[] = [];
  const lead = smooth([[0.06, 0.1], [0.22, 0.26], [0.42, 0.31], [0.66, 0.34], [0.92, 0.45]]);
  const tips: readonly (readonly XY[])[] = [
    [[0.92, 0.45], [0.82, 0.24]], [[0.82, 0.24], [0.84, 0.12]], [[0.84, 0.12], [0.67, 0.13]], [[0.67, 0.13], [0.65, -0.02]], [[0.65, -0.02], [0.49, 0.04]], [[0.49, 0.04], [0.45, -0.11]], [[0.45, -0.11], [0.3, -0.01]], [[0.3, -0.01], [0.21, -0.1]], [[0.21, -0.1], [0.06, -0.02]],
  ];
  const fire = (u: number, t: number): RGB => mix(C.gold, C.amber, 0.5 + 0.5 * Math.sin(u * 9 - t * 6));
  for (const s of [-1, 1]) {
    strokes.push(line(lead, scale(C.gold, 0.95), wing(s)));
    strokes.push(line(tips.flatMap((q, i) => (i ? [q[1]!] : [q[0]!, q[1]!])), (u) => scale(mix(C.red, C.amber, u * 0.8), 0.95), wing(s)));
    for (const [a, b] of [[[0.6, 0.32], [0.67, 0.13]], [[0.45, 0.3], [0.49, 0.04]], [[0.3, 0.27], [0.3, -0.01]]] as const) strokes.push(line([a, [b[0], b[1] + 0.05]], (u, t) => scale(fire(u, t), 0.75), wing(s)));
  }
  const body = smooth([[0, 0.13], [0.07, 0.06], [0.065, -0.08], [0, -0.17], [-0.065, -0.08], [-0.07, 0.06]], true);
  strokes.push(line(body, scale(C.gold, 0.95), undefined, true));
  // Neck, head in profile with a hooked beak, and a crest.
  strokes.push(line(smooth([[-0.025, 0.14], [-0.035, 0.22], [-0.02, 0.3], [0.025, 0.34], [0.07, 0.33], [0.14, 0.29], [0.07, 0.27], [0.03, 0.22], [0.03, 0.13]]), scale(C.gold, 1)));
  strokes.push(line([[0.035, 0.3], [0.04, 0.302]], scale(C.white, 1.4), undefined, false, 1));
  for (const [x, y] of [[-0.1, 0.43], [-0.04, 0.48], [0.04, 0.47]] as const) strokes.push(line(smooth([[0, 0.34], [x * 0.5, y - 0.04], [x, y]]), scale(C.red, 1), (px, py, t, p) => put(p, px + Math.sin(t * 4 + x * 20) * Math.max(0, py - 0.34) * 0.25, py)));
  for (let i = -2; i <= 2; i++) {
    const len = 0.5 - Math.abs(i) * 0.06;
    strokes.push(line(smooth([[i * 0.022, -0.17], [i * 0.07, -0.17 - len * 0.45], [i * 0.13, -0.17 - len * 0.82], [i * 0.21, -0.14 - len]]), (u) => scale(mix(C.gold, C.red, u), 0.95 - u * 0.25), (x, y, t, p) => { const d = -0.17 - y; put(p, x + Math.sin(t * 3 - d * 8 + i) * d * 0.14, y, i * 0.04 * d); }));
  }
  return { strokes };
}

/* ---------- dragon ---------- */
function dragon(): Formation {
  // Head at the left, the body one travelling wave behind it.
  const spine = (x: number, t: number): number => Math.sin(x * 4.6 - t * 3.2) * 0.17 * Math.min(1, 0.25 + (x + 0.62) * 0.9);
  const thick = (v: number): number => 0.105 * (1 - v) ** 0.55 + 0.012;
  const bend = (v: number, off: number, t: number, p: Light): void => {
    const x = -0.62 + v * 1.62; const y = spine(x, t); const dx = 0.02; const dy = spine(x + dx, t) - y; const l = Math.hypot(dx, dy);
    put(p, x - (dy / l) * off, y + (dx / l) * off, Math.cos(x * 4.6 - t * 3.2) * 0.1);
  };
  const green = scale(C.green, 0.9); const gold = scale(C.gold, 0.9);
  const along = (f: (v: number) => number, col: (u: number, t: number) => RGB): Stroke => ({ at: (u, t, p) => { bend(u, f(u), t, p); paint(p, col(u, t)); } });
  const strokes: Stroke[] = [
    along((v) => thick(v), () => green), along((v) => -thick(v), () => scale(C.lime, 0.7)),
    // Scales shine in a band that runs down the back.
    along((v) => Math.sin(v * 80) * thick(v) * 0.4, (u, t) => scale(C.turq, 0.2 + 0.5 * Math.max(0, Math.sin(u * 12 - t * 7)))),
  ];
  for (let i = 1; i < 11; i++) {
    const v = i / 12;
    strokes.push({ n: 5, at: (u, t, p) => { const k = u < 0.5 ? u * 2 : (1 - u) * 2; bend(v + u * 0.04, thick(v) + k * 0.085, t, p); paint(p, scale(C.red, 0.95)); } });
  }
  for (const [v, q] of [[0.2, 0], [0.6, 1]] as const) {
    strokes.push({ n: 14, at: (u, t, p) => {
      bend(v, -thick(v), t, p); const s = Math.sin(t * 3.2 + q * 2) * 0.05; const [x, y] = path([[0, 0], [-0.03 + s, -0.12], [-0.11 + s, -0.16], [-0.04 + s, -0.155], [-0.08 + s, -0.22], [-0.02 + s, -0.17], [0.01 + s, -0.23]])(u);
      p[0]! += x; p[1]! += y; paint(p, gold);
    } });
  }
  // Tail tuft.
  for (const k of [-1, 0, 1]) strokes.push({ n: 9, at: (u, t, p) => { bend(1, 0, t, p); p[0]! += u * 0.14; p[1]! += k * u * 0.11 + Math.sin(t * 5 - u * 4) * u * 0.03; paint(p, scale(mix(C.amber, C.red, u), 0.95)); } });
  const head: Warp = (x, y, t, p) => put(p, x, y + spine(-0.62, t), 0.1);
  const jaw: Warp = (x, y, t, p) => { const d = Math.max(0, -0.62 - x); put(p, x, y + spine(-0.62, t) - d * 0.3 * (0.5 + 0.5 * Math.sin(t * 2.4)), 0.1); };
  strokes.push(
    // Brow, snout and upper lip, then the lower jaw that opens.
    line(smooth([[-0.6, 0.11], [-0.68, 0.17], [-0.76, 0.12], [-0.86, 0.1], [-0.93, 0.13], [-0.99, 0.08], [-0.95, 0.02], [-0.82, 0.015], [-0.68, -0.005]]), gold, head),
    line(smooth([[-0.68, -0.01], [-0.8, -0.055], [-0.91, -0.09], [-0.8, -0.12], [-0.66, -0.105], [-0.58, -0.09]]), gold, jaw),
    line(ring(-0.745, 0.075, 0.022, 0.022, 8), scale(C.white, 1.3), head, true),
    // Antlers, whiskers and mane.
    line(smooth([[-0.66, 0.17], [-0.57, 0.3], [-0.45, 0.35], [-0.37, 0.43]]), scale(C.champagne, 0.95), head), line([[-0.54, 0.315], [-0.52, 0.44]], scale(C.champagne, 0.95), head),
    line(smooth([[-0.93, 0.07], [-1.03, 0.19], [-0.98, 0.3], [-0.86, 0.33]]), scale(C.gold, 0.7), (x, y, t, p) => put(p, x + Math.sin(t * 3 + y * 9) * (y - 0.07) * 0.14, y + spine(-0.62, t), 0.12)),
    line(smooth([[-0.93, 0.03], [-1.04, -0.08], [-1.0, -0.2], [-0.89, -0.25]]), scale(C.gold, 0.7), (x, y, t, p) => put(p, x + Math.sin(t * 3 + y * 9 + 2) * (0.03 - y) * 0.14, y + spine(-0.62, t), 0.12)),
  );
  for (const [x, y] of [[-0.45, 0.24], [-0.43, 0.14], [-0.47, -0.2]] as const) strokes.push(line(smooth([[-0.62, y * 0.45], [-0.53, y * 0.9], [x, y]]), scale(C.amber, 0.95), (px, py, t, p) => put(p, px, py + spine(-0.62, t) + Math.sin(t * 6 + y * 20) * (px + 0.62) * 0.2, 0.06)));
  return { strokes };
}

/* ---------- words ---------- */
const GLYPHS: Record<string, { w: number; s: readonly (readonly XY[])[] }> = {
  A: { w: 0.7, s: [[[0, 0], [0.35, 1], [0.7, 0]], [[0.13, 0.36], [0.57, 0.36]]] },
  B: { w: 0.62, s: [[[0, 0], [0, 1], [0.42, 1], [0.57, 0.87], [0.57, 0.66], [0.42, 0.53], [0, 0.53]], [[0.42, 0.53], [0.62, 0.39], [0.62, 0.15], [0.45, 0], [0, 0]]] },
  D: { w: 0.64, s: [[[0, 0], [0, 1], [0.34, 1], [0.64, 0.73], [0.64, 0.27], [0.34, 0], [0, 0]]] },
  I: { w: 0.1, s: [[[0.05, 0], [0.05, 1]]] },
  K: { w: 0.62, s: [[[0, 0], [0, 1]], [[0.6, 1], [0, 0.4]], [[0.2, 0.6], [0.62, 0]]] },
  L: { w: 0.52, s: [[[0, 1], [0, 0], [0.52, 0]]] },
  O: { w: 0.7, s: [[[0.23, 0], [0, 0.23], [0, 0.77], [0.23, 1], [0.47, 1], [0.7, 0.77], [0.7, 0.23], [0.47, 0], [0.23, 0]]] },
  T: { w: 0.66, s: [[[0, 1], [0.66, 1]], [[0.33, 1], [0.33, 0]]] },
  Y: { w: 0.66, s: [[[0, 1], [0.33, 0.52], [0.66, 1]], [[0.33, 0.52], [0.33, 0]]] },
  '0': { w: 0.66, s: [[[0.22, 0], [0, 0.22], [0, 0.78], [0.22, 1], [0.44, 1], [0.66, 0.78], [0.66, 0.22], [0.44, 0], [0.22, 0]]] },
  '2': { w: 0.66, s: [[[0.01, 0.77], [0.18, 1], [0.48, 1], [0.66, 0.81], [0.66, 0.64], [0, 0], [0.66, 0]]] },
  '7': { w: 0.66, s: [[[0, 1], [0.66, 1], [0.24, 0]]] },
};
const GAP = 0.27;

/** Lights spelling words in single strokes, one line each. `depth` adds a second, dimmer layer behind. */
function letters(lines: readonly string[], col: (nx: number, ny: number, t: number) => RGB, depth = false): Formation {
  const widths = lines.map((l) => [...l].reduce((a, c) => a + (GLYPHS[c]?.w ?? 0.3) + GAP, -GAP));
  const H = lines.length + (lines.length - 1) * 0.35; const W = Math.max(...widths) + (depth ? 0.1 : 0); const strokes: Stroke[] = [];
  lines.forEach((l, row) => {
    let x = -widths[row]! / 2;
    const y0 = H / 2 - 1 - row * 1.35;
    for (const ch of l) {
      const g = GLYPHS[ch];
      for (const s of g?.s ?? []) for (const back of depth ? [1, 0] : [0]) {
        strokes.push(line(s.map(([px, py]) => [(x + px + back * 0.1) / H, (y0 + py - back * 0.07) / H] as XY), [0, 0, 0],
          // A slow ripple runs through the word.
          (px, py, t, p) => { const w = Math.sin(px * H * 2.2 - t * 3); put(p, px, py + (w * 0.022) / H, (w * 0.06) / H - back * 0.08); paint(p, scale(col((px * H) / W + 0.5, (py * H) / H + 0.5, t), back ? 0.34 : 1)); }));
      }
      x += (g?.w ?? 0.3) + GAP;
    }
  });
  return { strokes };
}
const kidlat = (wide: boolean): Formation => letters(wide ? ['BBOY KIDLAT'] : ['BBOY', 'KIDLAT'], (x, _y, t) => { const flash = Math.exp(-(((x - ((t * 0.55) % 1.6) + 0.3) / 0.06) ** 2)); return scale(mix(mix(C.gold, C.amber, x * 0.5), C.white, flash), 0.95); });
// Two rows on a tall screen, so the year is as big as the screen allows; a margin leaves the hit some sky.
function year(wide: boolean): Formation {
  const f = letters(wide ? ['2027'] : ['20', '27'], (x, y, t) => scale(mix(mix(C.amber, C.gold, Math.min(1, y)), C.white, Math.max(0, Math.sin(x * 9 - t * 5)) ** 8), 1.05), true);
  return { ...f, pad: wide ? 1.25 : 1.08 };
}

/* ---------- constellation: Balatik, the hunter's trap (Orion) ---------- */
function constellation(): Formation {
  const stars: readonly (readonly [number, number, number])[] = [[-0.3, 0.36, 1.5], [0.26, 0.3, 1], [-0.085, -0.03, 0.9], [0.005, 0.005, 1], [0.095, 0.045, 0.9], [-0.24, -0.42, 1], [0.34, -0.36, 1.4], [0.0, 0.48, 0.7]];
  const turn: Warp = (x, y, t, p) => { const a = Math.sin(t * 0.55) * 0.5; put(p, x * Math.cos(a), y, x * Math.sin(a)); };
  const strokes: Stroke[] = [];
  stars.forEach(([x, y, r], i) => {
    const tw = (t: number): number => 0.75 + 0.25 * Math.sin(t * 2.2 + i * 1.7);
    strokes.push(line(star(x, y, 0.04 * r), (_u, t) => scale(i === 0 ? C.amber : C.ice, tw(t)), turn, true, 10));
    strokes.push(line([[x, y], [x + 1e-4, y]], (_u, t) => scale(C.white, 1.5 * tw(t)), turn, false, 1));
  });
  for (const [a, b] of [[0, 7], [7, 1], [0, 2], [1, 4], [2, 3], [3, 4], [2, 5], [4, 6], [5, 6]] as const) {
    const p = stars[a]!; const q = stars[b]!; const at = (v: number): XY => [p[0] + (q[0] - p[0]) * v, p[1] + (q[1] - p[1]) * v];
    strokes.push(line([at(0.14), at(0.86)], scale(C.blue, 0.55), turn));
  }
  return { strokes };
}

const BUILD: Record<FormationName, (wide: boolean) => Formation> = { sun, parol, butterfly, whale, jeepney, heart, globe, phoenix, dragon, kidlat, year, constellation };
export const formation = (name: FormationName, wide: boolean): Formation => BUILD[name](wide);

/** Any words the player likes, sampled from the font. Needs a DOM. */
export function custom(text: string, count: number): Formation {
  const set = textPoints(text, count); const lines = text.split('\n').length;
  return { strokes: Array.from({ length: set.count }, (_, i): Stroke => ({ n: 1, at: (_u, t, p) => { const x = set.pts[i * 2]!; const w = Math.sin(x * 4 * lines - t * 3); put(p, x, set.pts[i * 2 + 1]! + (w * 0.012) / lines, w * 0.03); paint(p, hue((x / set.width) * 0.3 + 0.08, 1.2)); } })) };
}
