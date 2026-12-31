import { describe, expect, it } from 'vitest';
import { KIND, ParticlePool, STRIDE, dragTravel, gravityDrop, positionAt, type Style } from '../../src/engine/particle';

const style = (o: Partial<Style> = {}): Style => ({ life: 2, size: 1, a: [1, 0.5, 0.25], drag: 1.5, ...o });
const out = () => ({ x: 0, y: 0, z: 0 });
const make = (s: Style, v: [number, number, number] = [10, 0, 0]) => {
  const pool = new ParticlePool(1, () => 0); // seed 0: turbulence-free, deterministic
  pool.push(1, 2, 3, ...v, s, 0);
  return pool;
};

describe('closed-form flight', () => {
  it('coasts to v/drag and no further', () => {
    const p = positionAt(make(style({ drag: 2 })).data, 0, 60, out());
    expect(p.x).toBeCloseTo(1 + 10 / 2, 4);
    expect(p.y).toBeCloseTo(2, 4);
    expect(p.z).toBeCloseTo(3, 4);
  });

  it('is linear when drag is (almost) zero', () => {
    expect(dragTravel(0, 3)).toBe(3);
    expect(dragTravel(0.0001, 3)).toBe(3);
    expect(dragTravel(1, 0)).toBe(0);
  });

  it('holds off gravity, then pulls down monotonically', () => {
    expect(gravityDrop(10, 1, 0.5)).toBe(0);
    expect(gravityDrop(10, 1, 1)).toBe(0);
    let last = 0;
    for (let t = 1.1; t < 8; t += 0.1) {
      const d = gravityDrop(10, 1, t);
      expect(d).toBeGreaterThan(last);
      last = d;
    }
    const data = make(style({ gravity: 10, hold: 1 }), [0, 0, 0]).data;
    expect(positionAt(data, 0, 0.9, out()).y).toBe(2);
    expect(positionAt(data, 0, 2, out()).y).toBeCloseTo(2 - gravityDrop(10, 1, 2), 4);
  });

  it('spins around the burst centre without changing radius', () => {
    const data = make(style({ spin: Math.PI / 2, drag: 1 })).data;
    const p = positionAt(data, 0, 1, out());
    expect(p.x).toBeCloseTo(1, 4);
    expect(p.y).toBeCloseTo(2 + 10 * dragTravel(1, 1), 4);
  });

  it('treats negative drag as a static segment', () => {
    const data = make(style({ drag: -1, gravity: 50 })).data;
    expect(positionAt(data, 0, 3, out())).toEqual({ x: 1, y: 2, z: 3 });
  });
});

describe('ParticlePool', () => {
  const push = (p: ParticlePool, n: number, birth = 0, s = style()) => {
    for (let i = 0; i < n; i++) p.push(i, 0, 0, 0, 0, 0, s, birth);
  };

  it('never exceeds its budget and overwrites the oldest first', () => {
    const pool = new ParticlePool(8);
    push(pool, 29);
    expect(pool.used).toBe(8);
    expect(pool.data.length).toBe(8 * STRIDE);
    expect(pool.countAlive(1)).toBe(8);
    const xs = Array.from({ length: 8 }, (_, i) => pool.data[i * STRIDE]!).sort((a, b) => a - b);
    expect(xs).toEqual([21, 22, 23, 24, 25, 26, 27, 28]);
  });

  it('reports dirty ranges, including the wrap, and forgets them once taken', () => {
    const pool = new ParticlePool(10);
    expect(pool.takeDirty()).toEqual([]);
    push(pool, 7);
    expect(pool.takeDirty()).toEqual([[0, 7]]);
    expect(pool.takeDirty()).toEqual([]);
    push(pool, 3);
    expect(pool.takeDirty()).toEqual([[7, 3]]);
    push(pool, 8);
    pool.takeDirty();
    push(pool, 4); // slots 8, 9, 0, 1
    expect(pool.takeDirty()).toEqual([[8, 2], [0, 2]]);
    push(pool, 35);
    expect(pool.takeDirty()).toEqual([[0, 10]]);
  });

  it('tracks expiry, delayed births and dead particles', () => {
    const pool = new ParticlePool(4);
    expect(pool.aliveUntil).toBe(-1);
    push(pool, 1, 5, style({ life: 2 }));
    push(pool, 1, 0, style({ life: 1 }));
    expect(pool.aliveUntil).toBe(7);
    expect(pool.countAlive(0.5)).toBe(1);
    expect(pool.countAlive(3)).toBe(0);
    expect(pool.countAlive(5)).toBe(1);
    expect(pool.countAlive(7)).toBe(0);
  });

  it('keeps life positive under extreme lifeVar and scales size', () => {
    const pool = new ParticlePool(1, () => 0);
    pool.push(0, 0, 0, 0, 0, 0, style({ life: 1, lifeVar: 5, kind: KIND.square }), 0, 2);
    expect(pool.data[7]).toBeCloseTo(0.05);
    expect(pool.data[11]).toBe(2);
    expect(pool.data[22]).toBe(KIND.square);
  });

  it('clear() kills everything and re-uploads the whole buffer', () => {
    const pool = new ParticlePool(6);
    push(pool, 4);
    pool.takeDirty();
    pool.clear();
    expect(pool.countAlive(0)).toBe(0);
    expect(pool.aliveUntil).toBe(-1);
    expect(pool.takeDirty()).toEqual([[0, 6]]);
  });
});
