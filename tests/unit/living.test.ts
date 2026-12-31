import { describe, expect, it, vi } from 'vitest';
import type { AudioEngine } from '../../src/audio';
import { Field, MAX_BENDS } from '../../src/engine/field';
import { KIND, packKind, unpackKind, type Style } from '../../src/engine/particle';
import type { World } from '../../src/engine/world';
import { byId } from '../../src/fireworks/catalog';
import { v3 } from '../../src/fireworks/fx';
import { HANGING, REACTIONS, reactionFor, second } from '../../src/fireworks/reactions';
import { Director } from '../../src/modes/director';
import { read, turning, type Pt } from '../../src/modes/gesture';
import { LivingSky, type Act } from '../../src/modes/living';

vi.mock('../../src/fireworks/shapes', () => {
  const set = () => ({ pts: new Float32Array([-0.5, -0.5, 0.5, -0.5, 0, 0, -0.5, 0.5, 0.5, 0.5]), count: 5, width: 1, step: 0.1 });
  return { textPoints: set, shapePoints: set };
});

const path = (n: number, f: (u: number) => [number, number]): Pt[] => Array.from({ length: n }, (_, i) => { const [x, y] = f(i / (n - 1)); return { x, y }; });
const circle = (r: number, turns = 1, way = 1): Pt[] => path(50, (u) => [300 + Math.cos(u * turns * way * 2 * Math.PI) * r, 300 + Math.sin(u * turns * way * 2 * Math.PI) * r]);

/** A sky with nothing drawn: 1 screen point = 0.1 world units, y up. */
function rig() {
  let alive = 0; let bad = 0; let ends: number[] = []; const log: string[] = []; const field = new Field();
  const d = new Director({ startMusic: () => 0, launch() {}, ui() {}, signature() {}, boom() {} } as unknown as AudioEngine);
  const world = {
    halfW: 60, topY: 52, density: 1, field, get alive() { return alive; },
    emit(x: number, y: number, _z: number, vx: number, vy: number, _vz: number, s: Style) { ends.push(d.clock.now + s.life); log.push([x, y, vx, vy].map((q) => q.toFixed(3)).join()); if (![x, y, vx, vy, s.life, s.size, ...s.a, ...(s.b ?? []), ...(s.m ?? [])].every(Number.isFinite)) bad++; },
    flash() {}, smoke() {}, shake() {}, glitch() {}, setParty() {}, toWorld: (x: number, y: number) => v3(x * 0.1 - 40, 60 - y * 0.1),
  } as unknown as World;
  d.bind(world);
  const run = (secs: number, each = (): void => {}): void => { for (let t = 0; t < secs; t += 0.05) { d.clock.advance(0.05); field.update(0.05); each(); } };
  const sky = new LivingSky(d, world, () => 600); const acts: Act[] = []; sky.onAct = (a) => acts.push(a);
  const draw = (pts: Pt[], id = 1): void => { sky.down(id, pts[0]!.x, pts[0]!.y); for (const p of pts.slice(1)) { sky.move(id, p.x, p.y); run(0.01); } sky.up(id); };
  return { d, world, field, sky, acts, log, run, draw, bad: () => bad, burning: () => { ends = ends.filter((e) => e > d.clock.now); return ends.length; }, fill: (n: number) => { alive = n; } };
}

describe('gestures', () => {
  it.each([['circle', circle(90)], ['circle', circle(90, 1, -1)], ['circle', circle(60, 2.5)], ['line', path(30, (u) => [100 + u * 400, 200 + u * 30])], ['line', path(30, (u) => [100 + u * 400, 200 + Math.sin(u * 40) * 3])],
    ['bend', path(40, (u) => [100 + u * 400, 300 + Math.sin(u * 7) * 90])], ['bend', path(10, (u) => [100 + u * 60, 200])], ['tap', [{ x: 5, y: 5 }]], ['tap', path(4, (u) => [100 + u * 4, 200])]] as const)('reads a %s', (shape, pts) => expect(read(pts, 600).shape).toBe(shape));
  it('knows which way round a circle goes', () => { expect(turning(circle(90), 5)).toBeGreaterThan(4.7); expect(turning(circle(90, 1, -1), 5)).toBeLessThan(-4.7); });
});

describe('bending the sky', () => {
  it('never uses more lenses than it has, and lets everything go again', () => {
    const f = new Field(); for (let i = 0; i < 20; i++) f.bend({ x: i, y: 0, r: 10, wx: 500, grow: 50, spin: 99 }, 1);
    for (let i = 0; i < 20; i++) f.update(0.05);
    expect(f.count).toBeLessThanOrEqual(MAX_BENDS); expect(Math.max(...f.b)).toBeLessThanOrEqual(34);
    for (let i = 0; i < 400; i++) f.update(0.05);
    expect(f.count).toBe(0); expect(f.warp(v3(3, 4), 2)).toMatchObject({ x: 3, y: 4 });
  });
  it('moves what is near and leaves what is far; older sparks lean further, so tails curve', () => {
    const f = new Field(); f.bend({ x: 0, y: 0, r: 10, wx: 20 }, 5); for (let i = 0; i < 20; i++) f.update(0.05);
    expect(f.warp(v3(0, 0), 2).x).toBeGreaterThan(8); expect(Math.abs(f.warp(v3(60, 0), 2).x - 60)).toBeLessThan(0.01);
    expect(f.warp(v3(0, 0), 2).x).toBeGreaterThan(f.warp(v3(0, 0), 0.3).x);
  });
});

describe('Living Sky', () => {
  it('answers every gesture', () => {
    const r = rig(); r.sky.launch(v3(0, 30)); r.run(1.2); expect(r.sky.open).toBe(1);
    r.draw(path(30, (u) => [200 + u * 350, 260 + Math.sin(u * 7) * 80])); r.draw(circle(90)); r.draw(path(30, (u) => [100 + u * 500, 200])); r.draw([{ x: 400, y: 300 }]);
    expect(r.acts).toEqual(['bend', 'galaxy', 'curtain', 'touch']); expect(r.bad()).toBe(0);
  });
  it('grows with a pinch, and the finger left behind does nothing more', () => {
    const r = rig(); r.sky.launch(v3(0, 30)); r.run(1.2);
    r.sky.down(1, 380, 300); r.sky.down(2, 420, 300); for (let i = 0; i < 12; i++) { r.sky.move(1, 380 - i * 8, 300); r.sky.move(2, 420 + i * 8, 300); r.run(0.05); }
    expect(r.field.b[2]).toBeGreaterThan(0.2); r.sky.up(1); r.sky.move(2, 600, 120); r.sky.up(2); expect(r.acts).toEqual(['grow']);
  });
  it('a third and fourth finger cannot break it', () => {
    const r = rig(); for (let i = 1; i < 6; i++) r.sky.down(i, i * 60, 300); for (let i = 1; i < 6; i++) r.sky.move(i, i * 70, 260); for (let i = 1; i < 6; i++) r.sky.up(i, i % 2 > 0);
    r.draw([{ x: 400, y: 300 }]); expect(r.bad()).toBe(0);
  });
  it('adds no sparks once the sky is full', () => { const r = rig(); r.sky.launch(v3(0, 30)); r.run(1.2); r.fill(9000); const n = r.log.length; r.sky.galaxy(); r.sky.curtain(); r.sky.touch(); r.run(1); expect(r.log.length).toBe(n); });
  it('leaves nothing behind', () => {
    const r = rig(); r.sky.launch(); r.sky.galaxy(); r.sky.curtain(); r.run(1.5); r.sky.react(REACTIONS[1]!); r.run(1); r.sky.dispose(); const n = r.log.length; r.run(6);
    expect(r.log.length).toBe(n); expect(r.d.clock.size).toBe(0); expect(r.field.count).toBe(0);
  });
});

describe('fireworks that meet', () => {
  it('pairs real fireworks, in either order, and nothing else', () => {
    for (const q of REACTIONS) if (q.pair) { expect(byId(q.pair[0])).toBeDefined(); expect(byId(q.pair[1])).toBeDefined(); expect(reactionFor(...q.pair)).toBe(q); expect(reactionFor(q.pair[1], q.pair[0])).toBe(q); }
    expect(reactionFor('lechon', 'npm')).toBeUndefined();
  });
  it.each(REACTIONS.map((q) => [q.name, q] as const))('%s: bounded, finite and over when it says', (_n, q) => {
    const r = rig(); r.sky.react(q); let busiest = 0; let most = 0; r.run(q.secs + 1.5, () => { busiest = Math.max(busiest, r.d.clock.size); most = Math.max(most, r.burning()); });
    expect(r.bad()).toBe(0); expect(r.log.length).toBeGreaterThan(300); expect(most).toBeLessThan(5000); expect(busiest).toBeLessThan(1500);
    const n = r.log.length; r.run(3); expect(r.log.length - n).toBeLessThan(5); expect(r.sky.reacting).toBe(false);
  });
  it('hanging flowers and every answer to a touch are finite', () => { const r = rig(); for (const f of HANGING) f.open(r.d.fx, v3(0, 30)); for (let i = 0; i < 3; i++) second(r.d.fx, v3(0, 30), 24, [1, 1, 1], i); r.run(3); expect(r.bad()).toBe(0); });
});

it('packs a middle colour next to the particle kind', () => {
  for (const kind of [KIND.spark, KIND.square]) for (const m of [[1, 0.5, 0], [0, 0, 1.8], [0.3, 1.2, 0.9]] as [number, number, number][]) {
    const back = unpackKind(Math.fround(packKind(kind, m))); expect(back.kind).toBe(kind); back.m!.forEach((q, i) => expect(Math.abs(q - m[i]!)).toBeLessThan(0.07));
  }
  expect(unpackKind(packKind(KIND.spark, undefined)).kind).toBe(KIND.spark);
});
