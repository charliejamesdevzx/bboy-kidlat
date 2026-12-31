/**
 * A swarm of show lights: steady points that hold a drawing and glide to the next one.
 * Entirely a picture; nothing here models or controls any real aircraft.
 */
import { AdditiveBlending, BufferAttribute, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, type Object3D } from 'three';
import { custom, formation, type Formation, type FormationName, type Light, type Stroke } from '../world/formations';

export interface SwarmView { halfW: number; topY: number; dpr: number; reduceMotion: boolean }
export interface Swarm {
  object: Object3D;
  update(dt: number, v: SwarmView): void;
  points?(): Float32Array;
  dispose(): void;
}

/** A drawing, the carpet the lights rise from, or any words. */
export type Figure = FormationName | 'carpet' | { text: string };

/** World units between neighbouring lights: closer than this and they stop reading as separate. */
const SPACING = 0.72;
/** Share of a change spent waiting for the last light to leave. */
const STAGGER = 0.24;
const DEPTH = 0.4;
/** Where lights in a finished figure are: a slot for each, asked for by time. */
interface Target { at(slot: number, t: number, view: SwarmView, out: Light): void }
interface Held { target: Target; slot: Int32Array; since: number }

const ease = (v: number): number => { const x = Math.max(0, Math.min(1, v)); return x * x * x * (x * (x * 6 - 15) + 10); };
/** A fixed 0..1 for each index, so the same show is always the same. */
const rnd = (i: number, k = 1): number => { const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return v - Math.floor(v); };

/** The box of sky the drawings live in: above the rooftops, inside the screen. */
export const skyBox = (v: { halfW: number; topY: number }): { w: number; low: number; high: number } => ({ w: v.halfW * (v.halfW < 40 ? 1.84 : 1.58), low: Math.min(21, v.topY * 0.37), high: v.topY + (v.halfW < 40 ? 3 : 4) });

/** Lights resting on the water in ranks, near to far. */
function carpet(n: number): Target {
  const cols = Math.ceil(Math.sqrt(n * 2.4)); const rows = Math.ceil(n / cols);
  return { at(j, t, v, out) {
    const x = ((j % cols) + 0.5 * (Math.floor(j / cols) % 2)) / cols - 0.5; const z = Math.floor(j / cols) / Math.max(1, rows - 1);
    const swell = Math.sin(x * 14 + z * 5 - t * 2.4);
    out[0] = x * v.halfW * 1.7; out[1] = 0.7 + 0.25 * swell; out[2] = -70 + z * 90;
    const k = 0.3 + 0.3 * Math.max(0, swell);
    out[3] = 0.35 * k; out[4] = 0.8 * k; out[5] = 1.7 * k;
  } };
}

/** Lays `n` lights along a drawing, evenly, and leaves any it does not need dark on top of the others. */
function compile(f: Formation, n: number, v: SwarmView): Target {
  // Measure the drawing through its movement, so no wingbeat ever leaves the sky.
  const p: Light = [0, 0, 0, 0, 0, 0];
  let x0 = Infinity; let x1 = -Infinity; let y0 = Infinity; let y1 = -Infinity;
  for (const s of f.strokes) for (let k = 0; k < 12; k++) for (let i = 0; i <= 24; i++) {
    s.at(i / 24, k * 0.37, p);
    x0 = Math.min(x0, p[0]!); x1 = Math.max(x1, p[0]!); y0 = Math.min(y0, p[1]!); y1 = Math.max(y1, p[1]!);
  }
  const wide = (x1 - x0) * (f.pad ?? 1); const tall = y1 - y0; const mx = (x0 + x1) / 2; const my = (y0 + y1) / 2;
  const place = { h: 1, cy: 0 };
  const fit = (w: SwarmView): void => { const b = skyBox(w); place.h = Math.min((b.high - b.low) / tall, b.w / wide); place.cy = (b.low + b.high) / 2; };
  fit(v);
  const lengths = f.strokes.map((s) => {
    if (s.n !== undefined) return 0;
    let l = 0; let px = 0; let py = 0;
    for (let i = 0; i <= 96; i++) { s.at(i / 96, 0, p); if (i) l += Math.hypot(p[0]! - px, p[1]! - py); px = p[0]!; py = p[1]!; }
    return l;
  });
  const fixed = f.strokes.reduce((a, s) => a + (s.n ?? 0), 0);
  const total = lengths.reduce((a, b) => a + b, 0);
  const share = Math.max(0, Math.min(n - fixed, Math.floor((total * place.h) / SPACING)));
  const stroke: Stroke[] = []; const u: number[] = [];
  let run = 0; let given = 0;
  f.strokes.forEach((s, i) => {
    run += lengths[i]!;
    // Running totals, so rounding never loses or invents a light.
    const upto = total ? Math.round((run / total) * share) : 0;
    const c = s.n ?? upto - given;
    if (s.n === undefined) given = upto;
    for (let k = 0; k < c && u.length < n; k++) { stroke.push(s); u.push(s.closed ? k / c : c > 1 ? k / (c - 1) : 0.5); }
  });
  const used = u.length;
  return { at(j, t, w, out) {
    fit(w);
    const k = j % used;
    stroke[k]!.at(u[k]!, t, out);
    out[0] = (out[0]! - mx) * place.h; out[1] = (out[1]! - my) * place.h + place.cy; out[2] = out[2]! * place.h * DEPTH - 30;
    if (j >= used) out[3] = out[4] = out[5] = 0;
  } };
}

export class DroneSwarm implements Swarm {
  readonly object: Mesh;
  private pos: Float32Array;
  private col: Float32Array;
  private posAttr: InstancedBufferAttribute;
  private colAttr: InstancedBufferAttribute;
  private now = 0;
  private held: Held | null = null;
  private next: Held | null = null;
  private pending: { figure: Figure; travel: number } | null = null;
  private t0 = 0;
  private travel = 1;
  private delay: Float32Array;
  /** The sideways bulge of each light's way, fixed when it leaves so it never flips in flight. */
  private bulge: Float32Array;
  private a: Light = [0, 0, 0, 0, 0, 0];
  private b: Light = [0, 0, 0, 0, 0, 0];
  private view: SwarmView = { halfW: 58, topY: 58, dpr: 1, reduceMotion: false };
  /** Formation time runs slower for people who asked for less motion. */
  private calm = 1;
  private fadeAt = Infinity;
  private fadeFor = 1;
  private born = 0;

  constructor(readonly count: number) {
    this.pos = new Float32Array(count * 3); this.col = new Float32Array(count * 3);
    this.delay = new Float32Array(count); this.bulge = new Float32Array(count * 2);
    const g = new InstancedBufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.posAttr = new InstancedBufferAttribute(this.pos, 3); this.colAttr = new InstancedBufferAttribute(this.col, 3);
    this.posAttr.setUsage(DynamicDrawUsage); this.colAttr.setUsage(DynamicDrawUsage);
    g.setAttribute('aPos', this.posAttr); g.setAttribute('aCol', this.colAttr);
    g.instanceCount = count;
    // A crisp disc with a hot centre and only a breath of glow, so each reads as one lamp.
    this.object = new Mesh(g, new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending,
      vertexShader: `attribute vec3 aPos; attribute vec3 aCol; varying vec3 vC; varying vec2 vUv;
        void main(){ vC = aCol; vUv = position.xy; vec4 mv = modelViewMatrix * vec4(aPos, 1.0); mv.xy += position.xy * 0.78; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec3 vC; varying vec2 vUv;
        void main(){ float r = length(vUv); if (r > 1.0) discard;
          float disc = smoothstep(0.52, 0.34, r); float core = smoothstep(0.26, 0.05, r); float halo = (1.0 - r) * (1.0 - r) * 0.09;
          gl_FragColor = vec4(vC * (disc * 0.9 + halo) + dot(vC, vec3(0.3)) * core * 0.45, 1.0); }`,
    }));
    this.object.frustumCulled = false; this.object.renderOrder = 16;
  }

  /** Starts for a new figure now; every light is in place `travel` seconds from now. */
  form(figure: Figure, travel = 2): void { this.pending = { figure, travel: Math.max(0.05, travel) }; }
  /** Lights out over `seconds`. */
  fade(seconds: number): void { this.fadeAt = this.now; this.fadeFor = seconds; }
  points(): Float32Array { return this.pos; }
  colour(i: number): [number, number, number] { return [this.col[i * 3]!, this.col[i * 3 + 1]!, this.col[i * 3 + 2]!]; }

  private target(figure: Figure): Target {
    if (figure === 'carpet') return carpet(this.count);
    const wide = this.view.halfW >= 40;
    return compile(typeof figure === 'string' ? formation(figure, wide) : custom(figure.text, this.count), this.count, this.view);
  }

  /** Gives each light a slot near where it already is: columns left to right, then bottom to top. */
  private assign(target: Target, t: number): Int32Array {
    const n = this.count; const to = new Float32Array(n * 3);
    for (let j = 0; j < n; j++) { target.at(j, t, this.view, this.a); to.set([this.a[0]!, this.a[1]!, this.a[2]!], j * 3); }
    const cols = Math.round(Math.sqrt(n));
    const order = (q: Float32Array): number[] => {
      const byX = Array.from({ length: n }, (_, i) => i).sort((i, k) => q[i * 3]! - q[k * 3]! || i - k);
      const out: number[] = [];
      for (let c = 0; c < cols; c++) out.push(...byX.slice(Math.round((c * n) / cols), Math.round(((c + 1) * n) / cols)).sort((i, k) => q[i * 3 + 1]! - q[k * 3 + 1]! || i - k));
      return out;
    };
    const from = order(this.pos); const dest = order(to); const slot = new Int32Array(n);
    for (let k = 0; k < n; k++) {
      const i = from[k]!; const j = dest[k]!; slot[i] = j;
      const dx = to[j * 3]! - this.pos[i * 3]!; const dy = to[j * 3 + 1]! - this.pos[i * 3 + 1]!; const l = Math.hypot(dx, dy) || 1; const by = Math.min(2.6, l * 0.14) / l;
      this.bulge[i * 2] = -dy * by; this.bulge[i * 2 + 1] = dx * by;
    }
    return slot;
  }

  private begin(figure: Figure, travel: number): void {
    const target = this.target(figure);
    // A change that interrupts a change leaves from wherever the lights are.
    if (this.next) {
      const frozen = this.pos.slice(); const lamp = this.col.slice();
      this.held = { slot: Int32Array.from({ length: this.count }, (_, i) => i), since: this.now, target: { at: (j, _t, _v, o) => { for (let k = 0; k < 3; k++) { o[k] = frozen[j * 3 + k]!; o[k + 3] = lamp[j * 3 + k]!; } } } };
    }
    // The first figure has nowhere to come from: it is simply there.
    if (!this.held) {
      const slot = Int32Array.from({ length: this.count }, (_, i) => i);
      this.held = { target, slot, since: this.now }; this.next = null; this.born = this.now;
      return;
    }
    const slot = this.assign(target, travel * this.calm);
    this.next = { target, slot, since: this.now };
    this.t0 = this.now; this.travel = travel;
    // Departures ripple across the sky from left to right.
    let min = Infinity; let max = -Infinity;
    for (let i = 0; i < this.count; i++) { min = Math.min(min, this.pos[i * 3]!); max = Math.max(max, this.pos[i * 3]!); }
    for (let i = 0; i < this.count; i++) this.delay[i] = STAGGER * (0.7 * ((this.pos[i * 3]! - min) / (max - min || 1)) + 0.3 * rnd(i));
  }

  update(dt: number, v: SwarmView): void {
    this.view = v; this.now += dt; this.calm = v.reduceMotion ? 0.15 : 1;
    if (this.pending) { const { figure, travel } = this.pending; this.pending = null; this.begin(figure, travel); }
    const { held, next, a, b } = this;
    if (!held) return;
    const alpha = Math.min(1, (this.now - this.born) / 1.2) * Math.max(0, Math.min(1, 1 - (this.now - this.fadeAt) / this.fadeFor));
    const p = next ? (this.now - this.t0) / this.travel : 0;
    const done = p >= 1;
    for (let i = 0; i < this.count; i++) {
      held.target.at(held.slot[i]!, (this.now - held.since) * this.calm, v, a);
      let lit = alpha;
      if (next) {
        next.target.at(next.slot[i]!, (this.now - next.since) * this.calm, v, b);
        if (v.reduceMotion) {
          // No flying: fade out where it was, fade in where it will be.
          const e = Math.min(1, p);
          lit *= Math.abs(1 - 2 * e);
          if (e >= 0.5) for (let k = 0; k < 6; k++) a[k] = b[k]!;
        } else {
          const d = this.delay[i]!; const e = done ? 1 : ease((p - d) / (1 - d));
          // All lights swing the same way round, so the crowd turns as one instead of crossing.
          const swirl = Math.sin(Math.PI * e);
          for (let k = 0; k < 6; k++) a[k] = a[k]! + (b[k]! - a[k]!) * e;
          a[0]! += this.bulge[i * 2]! * swirl; a[1]! += this.bulge[i * 2 + 1]! * swirl; a[2]! += swirl * (rnd(i, 2) - 0.5) * 3;
        }
      }
      // Each lamp differs a touch in strength, which keeps a long line from looking printed.
      const k = lit * (0.88 + 0.12 * rnd(i, 3));
      this.pos[i * 3] = a[0]!; this.pos[i * 3 + 1] = a[1]!; this.pos[i * 3 + 2] = a[2]!;
      this.col[i * 3] = a[3]! * k; this.col[i * 3 + 1] = a[4]! * k; this.col[i * 3 + 2] = a[5]! * k;
    }
    if (done) { this.held = next; this.next = null; }
    this.posAttr.needsUpdate = true; this.colAttr.needsUpdate = true;
  }

  dispose(): void { this.object.geometry.dispose(); (this.object.material as ShaderMaterial).dispose(); }
}
