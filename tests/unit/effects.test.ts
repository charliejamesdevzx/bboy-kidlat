import { describe, expect, it, vi } from 'vitest';
import type { AudioEngine } from '../../src/audio';
import type { Style } from '../../src/engine/particle';
import { Scheduler } from '../../src/engine/scheduler';
import type { World } from '../../src/engine/world';
import { HOME } from '../../src/engine/world';
import { FIREWORKS } from '../../src/fireworks/catalog';
import { DEFAULT_LAB, LAB_SHAPES, LAB_SOUNDS, PATTERN_NAMES, customEffect } from '../../src/fireworks/custom';
import { EFFECTS } from '../../src/fireworks/effects';
import { v3 } from '../../src/fireworks/fx';
import { Director } from '../../src/modes/director';
import { FINALE_SECONDS, startFinale } from '../../src/modes/finale';
import { TOUR, TOUR_SECONDS, startTour } from '../../src/modes/tour';

// jsdom has no canvas: stand in a small point cloud for sampled text and artwork.
vi.mock('../../src/fireworks/shapes', () => {
  const set = () => ({ pts: new Float32Array([-0.5, -0.5, 0.5, -0.5, 0, 0, -0.5, 0.5, 0.5, 0.5]), count: 5, width: 1, step: 0.1 });
  return { textPoints: set, shapePoints: set };
});

interface Rig { d: Director; world: World; stats: { emits: number; bad: string[]; dropped: number; peak: number; captions: string[]; party: number[]; shots: unknown[] } }

function rig(halfW = 58, topY = 50): Rig {
  const stats: Rig['stats'] = { emits: 0, bad: [], dropped: 0, peak: 0, captions: [], party: [], shots: [] };
  const finite = (where: string, values: unknown[]): void => {
    if (values.some((v) => typeof v !== 'number' || !Number.isFinite(v)) && stats.bad.length < 5) stats.bad.push(`${where}: ${JSON.stringify(values.map(String))}`);
  };
  const world = {
    halfW, topY, density: 1,
    emit(ox: number, oy: number, oz: number, vx: number, vy: number, vz: number, s: Style, delay = 0) {
      stats.emits++;
      finite('emit', [ox, oy, oz, vx, vy, vz, delay, s.life, s.size, ...s.a, ...(s.b ?? []), s.trail ?? 0, s.drag ?? 1, s.gravity ?? 0, s.spin ?? 0, s.hold ?? 0, s.turb ?? 0, s.twinkle ?? 0, s.lifeVar ?? 0]);
    },
    flash: (p: { x: number; y: number; z: number }, c: number[], power: number, decay: number) => finite('flash', [p.x, p.y, p.z, ...c, power, decay]),
    smoke: (p: { x: number; y: number; z: number }, r: number, dens: number) => finite('smoke', [p.x, p.y, p.z, r, dens]),
    shake: (a: number) => finite('shake', [a]),
    glitch: (a: number, s: number) => finite('glitch', [a, s]),
    setParty: (a: number) => stats.party.push(a),
    shot: (p: unknown) => stats.shots.push(p),
  } as unknown as World;
  const audio = {
    launch: (pan: number, dur: number) => finite('audio.launch', [pan, dur]),
    boom: (_k: string, size: number, pan: number) => finite('audio.boom', [size, pan]),
    signature: (_id: string, pan = 0) => finite('audio.signature', [pan]),
  } as unknown as AudioEngine;
  const d = new Director(audio);
  d.bind(world);
  const at = d.clock.at.bind(d.clock);
  d.clock.at = (time, fn, group) => {
    if (d.clock.size >= Scheduler.MAX_JOBS) stats.dropped++;
    at(time, fn, group);
    stats.peak = Math.max(stats.peak, d.clock.size);
  };
  return { d, world, stats };
}

const run = (d: Director, seconds: number): void => {
  for (let i = 0; i < seconds * 60; i++) d.clock.advance(1 / 60);
};
const clean = (stats: Rig['stats']): void => {
  expect(stats.bad).toEqual([]);
  expect(stats.dropped).toBe(0);
  expect(stats.peak).toBeLessThan(Scheduler.MAX_JOBS);
};

describe.each([['wide', 58, 50], ['phone portrait', 17, 58]])('every effect on a %s sky', (_n, halfW, topY) => {
  it.each(FIREWORKS.map((f) => f.id))('%s runs to completion with finite numbers', (id) => {
    const { d, stats } = rig(halfW, topY);
    d.onCaption = (m) => stats.captions.push(m.id);
    expect(d.fire(id, v3(0, topY - 10))).toBe(true);
    run(d, 30);
    expect(d.clock.size).toBe(0);
    expect(stats.emits).toBeGreaterThan(50);
    expect(stats.captions).toEqual([id]);
    clean(stats);
  });
});

describe('custom fireworks', () => {
  it.each(PATTERN_NAMES)('lab pattern %s', (pattern) => {
    for (const [i, shape] of LAB_SHAPES.entries()) {
      const { d, stats } = rig();
      d.run(customEffect({ ...DEFAULT_LAB, pattern, shape, sound: LAB_SOUNDS[i]!, density: i % 2, trail: 1, glow: 1, secs: i % 2 ? 6 : 1 }), null);
      run(d, 20);
      expect(d.clock.size).toBe(0);
      expect(stats.emits).toBeGreaterThan(80);
      clean(stats);
    }
  });
});

describe('Director', () => {
  it('rejects unknown ids, including prototype keys', () => {
    const { d } = rig();
    for (const id of ['nope', '__proto__', 'constructor', 'toString']) expect(d.fire(id, null)).toBe(false);
    expect(d.clock.size).toBe(0);
    expect(EFFECTS.kidlat).toBeTypeOf('function');
  });

  it('clamps aim into the sky', () => {
    const { d } = rig();
    expect(d.clampSpot(v3(1e6, -1e6))).toMatchObject({ x: 58 * 0.9, y: 17 });
    expect(d.clampSpot(v3(-1e6, 1e6))).toMatchObject({ x: -58 * 0.9, y: 54 });
  });

  it('spamming every firework keeps the queue bounded, drops nothing, and stop() empties it', () => {
    const { d, stats } = rig();
    for (let i = 0; i < 150; i++) {
      d.fire(FIREWORKS[i % FIREWORKS.length]!.id, null);
      d.clock.advance(0.05);
    }
    clean(stats);
    d.stop();
    expect(d.clock.size).toBe(0);
  });
});

describe('Grand Finale', () => {
  it('plays through, ends once, restores the scene and drains', () => {
    const { d, world, stats } = rig();
    const fired: string[] = [];
    let ends = 0;
    d.onFired = (id) => fired.push(id);
    startFinale(d, world, 0.12, () => ends++);
    run(d, FINALE_SECONDS - 1);
    expect(ends).toBe(0);
    run(d, 2);
    expect(ends).toBe(1);
    expect(fired).toEqual(['pambansang', 'kidlat', 'bisaya', 'dragon']);
    expect(stats.party.at(-1)).toBe(0);
    expect(stats.shots.at(-1)).toEqual(HOME);
    run(d, 15);
    expect(d.clock.size).toBe(0);
    expect(ends).toBe(1);
    clean(stats);
  });

  it('can be cancelled mid-way, taking every child job with it', () => {
    const { d, world, stats } = rig();
    let ends = 0;
    const group = startFinale(d, world, 0.12, () => ends++);
    run(d, 20);
    d.clock.cancel(group);
    expect(d.clock.size).toBe(0);
    const emits = stats.emits;
    run(d, 40);
    expect([stats.emits, ends]).toEqual([emits, 0]);
  });
});

describe('World Tour', () => {
  it.each([['wide', 58, 50], ['phone portrait', 17, 58]])('visits every stop in order on a %s sky, ends once and drains', (_n, halfW, topY) => {
    const { d, world, stats } = rig(halfW, topY);
    const fired: string[] = [];
    let ends = 0;
    d.onFired = (id) => fired.push(id);
    startTour(d, world, () => ends++);
    run(d, TOUR_SECONDS - 0.5);
    expect(ends).toBe(0);
    run(d, 1);
    expect(ends).toBe(1);
    expect(fired).toEqual(TOUR.map(([id]) => id));
    expect(fired.filter((id) => FIREWORKS.some((f) => f.id === id && f.group === 'world')).length).toBeGreaterThanOrEqual(8);
    expect(stats.party.at(-1)).toBe(0);
    expect(stats.shots.at(-1)).toEqual(HOME);
    run(d, 12);
    expect(d.clock.size).toBe(0);
    clean(stats);
  });

  it('Skip cancels everything still to come', () => {
    const { d, world } = rig();
    const group = startTour(d, world, () => {});
    run(d, 12);
    d.clock.cancel(group);
    expect(d.clock.size).toBe(0);
  });
});
