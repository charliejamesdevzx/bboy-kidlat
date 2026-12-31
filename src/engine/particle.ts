/**
 * Particles are stateless: everything about a particle's flight is written once
 * at birth and the vertex shader evaluates its closed-form path every frame.
 * `positionAt` is the CPU mirror of that shader maths. It is used to spawn child
 * bursts mid-flight, by the Canvas 2D fallback, and by the tests.
 */
export type RGB = readonly [number, number, number];

export const KIND = { round: 0, square: 1, spark: 2, soft: 3 } as const;
export type Kind = (typeof KIND)[keyof typeof KIND];

export interface Style {
  life: number;
  /** Random +- fraction applied to life. */
  lifeVar?: number;
  size: number;
  a: RGB;
  /** Colour at the end of life. Defaults to `a`. */
  b?: RGB;
  /** Colour in the middle of life, for stars that change twice. Straight from a to b when left out. */
  m?: RGB;
  /** Trail length in seconds of flight. 0 draws just a head. */
  trail?: number;
  drag?: number;
  gravity?: number;
  /** Radians per second around the burst centre. */
  spin?: number;
  /** 0..1 amount of glitter. */
  twinkle?: number;
  /** Seconds before gravity starts to pull. */
  hold?: number;
  kind?: Kind;
  turb?: number;
}

/** Floats per particle: origin+birth, velocity+life, a+size, b+trail, drag/grav/spin/twinkle, hold/seed/kind/turb. */
export const STRIDE = 24;

export interface ParticleSink {
  emit(
    ox: number, oy: number, oz: number,
    vx: number, vy: number, vz: number,
    s: Style, delay?: number,
  ): void;
}

export interface Vec3 { x: number; y: number; z: number }

/** Displacement after `t` seconds for unit velocity under linear drag. */
export function dragTravel(drag: number, t: number): number {
  return drag < 0.001 ? t : (1 - Math.exp(-drag * t)) / drag;
}

export function gravityDrop(gravity: number, hold: number, t: number): number {
  const g = Math.max(0, t - hold);
  return (0.5 * gravity * g * g) / (1 + 0.35 * g);
}

/** Position of the particle stored at `i * STRIDE` when it is `t` seconds old. */
export function positionAt(d: Float32Array, i: number, t: number, out: Vec3): Vec3 {
  const o = i * STRIDE;
  const drag = d[o + 16]!;
  if (drag < 0) {
    // Segment mode: velocity is the vector to the far end of a static line.
    out.x = d[o]!; out.y = d[o + 1]!; out.z = d[o + 2]!;
    return out;
  }
  const e = dragTravel(drag, t);
  let x = d[o + 4]! * e;
  let y = d[o + 5]! * e;
  const spin = d[o + 18]!;
  if (spin !== 0) {
    const c = Math.cos(spin * t);
    const s = Math.sin(spin * t);
    const rx = x * c - y * s;
    y = x * s + y * c;
    x = rx;
  }
  const seed = d[o + 21]!;
  const turb = d[o + 23]! * Math.min(t, 1.5);
  out.x = d[o]! + x + turb * Math.sin(seed * 40 + t * 3);
  out.y = d[o + 1]! + y + turb * Math.cos(seed * 70 + t * 2.6) - gravityDrop(d[o + 17]!, d[o + 20]!, t);
  out.z = d[o + 2]! + d[o + 6]! * e;
  return out;
}

/**
 * The middle colour travels in the same float as the spark's kind: 2 bits of kind, 1 flag, 18 bits of colour.
 * It costs no extra memory per particle and stays exact in a 32-bit float.
 */
export function packKind(kind: number, m?: RGB): number {
  if (!m) return kind;
  const q = (v: number): number => Math.round(Math.min(1, Math.max(0, v / 2)) ** 0.5 * 63);
  return kind + 4 * (1 + 2 * (q(m[0]) + 64 * q(m[1]) + 4096 * q(m[2])));
}
export function unpackKind(v: number): { kind: number; m: RGB | null } {
  const kind = v % 4; const rest = Math.floor(v / 4);
  if (rest % 2 === 0) return { kind, m: null };
  const c = Math.floor(rest / 2); const f = (n: number): number => (n / 63) ** 2 * 2;
  return { kind, m: [f(c % 64), f(Math.floor(c / 64) % 64), f(Math.floor(c / 4096))] };
}

/** Fixed-size ring: when it is full the oldest particle is replaced, so the budget can never be exceeded. */
export class ParticlePool {
  readonly data: Float32Array;
  readonly capacity: number;
  private head = 0;
  private written = 0;
  /** Latest expiry time, so idle pools can be skipped entirely. */
  aliveUntil = -1;
  /** Slots written since the last upload. */
  private dirtyStart = 0;
  private dirtyCount = 0;

  constructor(capacity: number, private readonly random: () => number = Math.random) {
    this.capacity = capacity;
    this.data = new Float32Array(capacity * STRIDE);
    for (let i = 0; i < capacity; i++) this.data[i * STRIDE + 3] = -1e4;
  }

  /** Highest slot ever used, i.e. how many instances need drawing. */
  get used(): number { return Math.min(this.written, this.capacity); }

  push(
    ox: number, oy: number, oz: number, vx: number, vy: number, vz: number,
    s: Style, birth: number, sizeScale = 1,
  ): void {
    const i = this.head;
    const d = this.data;
    const o = i * STRIDE;
    const life = Math.max(0.05, s.life * (1 + (this.random() * 2 - 1) * (s.lifeVar ?? 0)));
    const b = s.b ?? s.a;
    d[o] = ox; d[o + 1] = oy; d[o + 2] = oz; d[o + 3] = birth;
    d[o + 4] = vx; d[o + 5] = vy; d[o + 6] = vz; d[o + 7] = life;
    d[o + 8] = s.a[0]; d[o + 9] = s.a[1]; d[o + 10] = s.a[2]; d[o + 11] = s.size * sizeScale;
    d[o + 12] = b[0]; d[o + 13] = b[1]; d[o + 14] = b[2]; d[o + 15] = s.trail ?? 0;
    d[o + 16] = s.drag ?? 1.2; d[o + 17] = s.gravity ?? 0; d[o + 18] = s.spin ?? 0; d[o + 19] = s.twinkle ?? 0;
    d[o + 20] = s.hold ?? 0; d[o + 21] = this.random(); d[o + 22] = packKind(s.kind ?? 0, s.m); d[o + 23] = s.turb ?? 0;
    this.aliveUntil = Math.max(this.aliveUntil, birth + life);
    if (this.dirtyCount === 0) this.dirtyStart = i;
    this.dirtyCount = Math.min(this.dirtyCount + 1, this.capacity);
    this.head = (i + 1) % this.capacity;
    this.written++;
  }

  /** Contiguous [slot, count] ranges to upload (two when the ring wrapped). Clears the dirty state. */
  takeDirty(): [number, number][] {
    if (!this.dirtyCount) return [];
    const { dirtyStart: s, dirtyCount: n, capacity: c } = this;
    this.dirtyCount = 0;
    if (n >= c) return [[0, c]];
    return s + n <= c ? [[s, n]] : [[s, c - s], [0, s + n - c]];
  }

  countAlive(now: number): number {
    let n = 0;
    for (let i = 0, u = this.used; i < u; i++) {
      const birth = this.data[i * STRIDE + 3]!;
      if (birth <= now && now < birth + this.data[i * STRIDE + 7]!) n++;
    }
    return n;
  }

  clear(): void {
    for (let i = 0; i < this.capacity; i++) this.data[i * STRIDE + 3] = -1e4;
    this.aliveUntil = -1;
    this.dirtyStart = 0;
    this.dirtyCount = this.capacity;
  }
}
