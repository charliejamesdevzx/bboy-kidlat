import { describe, expect, it, vi } from 'vitest';
import type { AudioEngine } from '../../src/audio';
import { WORLD_TRACKS } from '../../src/audio/world-tracks';
import { Field } from '../../src/engine/field';
import type { Style } from '../../src/engine/particle';
import type { World } from '../../src/engine/world';
import { byId, FIREWORKS } from '../../src/fireworks/catalog';
import { KEYS } from '../../src/i18n';
import { Director } from '../../src/modes/director';
import { defaults, parseSave } from '../../src/storage/store';
import { DEST_COPY } from '../../src/world/copy';
import { Pen } from '../../src/world/pen';
import { FESTIVAL, goHome, perform, tripSeconds } from '../../src/world/run';
import { DEST_IDS, SCORES, SPECIAL_IDS, hitBar, showSecs, type ShowId } from '../../src/world/score';
import { ANCHORS, SKYLINES } from '../../src/world/skylines';

vi.mock('../../src/fireworks/shapes', () => {
  const set = () => ({ pts: new Float32Array([-0.5, -0.5, 0.5, -0.5, 0, 0, -0.5, 0.5, 0.5, 0.5]), count: 5, width: 1, step: 0.1 });
  return { textPoints: set, shapePoints: set };
});

const SHOW_IDS = [...DEST_IDS, ...SPECIAL_IDS, 'onesky', 'best'] as ShowId[];
const SKIES = [['wide', 83, 58, 1], ['phone', 28, 65, 0.6], ['weak phone', 17, 58, 0.34]] as const;

function rig(halfW: number, topY: number, density: number) {
  const log: string[] = []; const bad: string[] = []; const venues: unknown[] = []; const says: string[] = [];
  let hit = { at: 0, size: 0 }; let peak = 0; const heavy: number[] = [];
  const d = new Director({
    startMusic: () => 0.12, launch() {}, ui() {}, signature() {},
    boom: (_k: string, size: number) => { if (size > 1.15) heavy.push(d.clock.now); if (size > hit.size) hit = { at: d.clock.now, size }; },
  } as unknown as AudioEngine);
  const check = (...v: unknown[]): void => { if (bad.length < 4 && v.some((x) => !Number.isFinite(x))) bad.push(JSON.stringify(v.map(String))); };
  const world = {
    halfW, topY, density, field: new Field(),
    emit(ox: number, oy: number, oz: number, vx: number, vy: number, vz: number, s: Style, delay = 0) { check(ox, oy, oz, vx, vy, vz, delay, s.life, s.size, ...s.a, ...(s.b ?? []), s.trail ?? 0, s.drag ?? 1, s.gravity ?? 0); if (!(s.life > 0) || !(s.size > 0)) bad.push(`life ${s.life} size ${s.size}`); log.push(`${d.clock.now.toFixed(3)} ${ox.toFixed(2)} ${oy.toFixed(2)} ${vx.toFixed(2)} ${vy.toFixed(2)}`); },
    flash: (p: { x: number; y: number }, _c: unknown, power: number) => check(p.x, p.y, power), smoke() {}, shake() {}, glitch() {}, setParty() {}, shot() {}, glow() {}, setNight() {}, setExposure() {},
    setVenue: (a: unknown, solid = true) => venues.push([a, solid]),
  } as unknown as World;
  d.bind(world);
  d.onSay = (t) => says.push(t);
  const run = (secs: number): void => { for (let t = 0; t < secs; t += 0.05) { d.clock.advance(0.05); peak = Math.max(peak, d.clock.size); } };
  return { d, world, log, bad, venues, says, run, hit: () => hit, peak: () => peak, heavy: () => heavy };
}

describe.each(SHOW_IDS)('performance: %s', (id) => {
  it.each(SKIES)('plays from first spark to silence on a %s sky', (_n, halfW, topY, density) => {
    const r = rig(halfW, topY, density); let ends = 0;
    const p = perform(r.d, r.world, id, 0.12, () => ends++);
    r.run(p.seconds - 0.3);
    expect(ends).toBe(0);
    r.run(0.6);
    expect(ends).toBe(1);
    r.run(8);
    expect(r.d.clock.size).toBe(0);
    expect(r.bad).toEqual([]);
    expect(r.log.length).toBeGreaterThan(500);
    // The scheduler refuses jobs beyond its cap, so a script must stay well under it.
    expect(r.peak()).toBeLessThan(3600);
    expect(r.says.length).toBeGreaterThan(0);
  });

  it('lands its biggest hit with the music, near the downbeat its score names', () => {
    const r = rig(83, 58, 1); const p = perform(r.d, r.world, id, 0.12, () => {}); r.run(p.seconds);
    expect(Math.abs((r.hit().at - p.show.t0) / p.show.bar - hitBar(id))).toBeLessThan(1);
  });

  it('is the same show every time, and never fires heavy booms in a strobe', () => {
    const go = () => { const r = rig(58, 50, 1); const p = perform(r.d, r.world, id, 0.12, () => {}); r.run(p.seconds); return r; };
    const a = go();
    expect(go().log).toEqual(a.log);
    const h = a.heavy(); expect(h.filter((t, i) => i > 2 && t - h[i - 3]! < 1).length).toBe(0);
  });

  it('stops completely when skipped', () => {
    const r = rig(83, 58, 1); let ends = 0; const p = perform(r.d, r.world, id, 0.12, () => ends++);
    r.run(p.seconds * 0.6); r.d.clock.cancel(p.group); const n = r.log.length;
    r.run(p.seconds);
    expect([r.log.length, ends, r.d.clock.size]).toEqual([n, 0, 0]);
  });
});

describe('the festival', () => {
  it('gives every destination a firework, a performance, a score, music and words in three languages', () => {
    for (const id of DEST_IDS) {
      expect(byId(id)?.group).toBe('world');
      const c = DEST_COPY[id];
      expect(c.cc).toMatch(/^[A-Z]{2}$/); expect(c.source).toMatch(/^https:\/\//);
      for (const l of [0, 1, 2]) { expect(c.country[l]).toBeTruthy(); expect(c.blurb[l]).toBeTruthy(); for (const f of c.facts) expect(f[l]).toBeTruthy(); }
    }
    expect(FIREWORKS.filter((f) => f.group === 'world').map((f) => f.id)).toEqual([...DEST_IDS]);
    expect(FIREWORKS.filter((f) => f.group === 'fusion')).toHaveLength(9);
    for (const id of SHOW_IDS) { expect(SCORES[id].arc).toHaveLength(SCORES[id].bars); expect(WORLD_TRACKS[id].steps).toBe(SCORES[id].bars * 16); expect(WORLD_TRACKS[id].bpm).toBe(SCORES[id].bpm); }
    expect(KEYS).toContain('passport');
  });

  it('keeps its promised lengths', () => {
    expect(showSecs('onesky')).toBeGreaterThanOrEqual(60); expect(showSecs('onesky')).toBeLessThanOrEqual(120);
    expect(tripSeconds(FESTIVAL)).toBeGreaterThan(160); expect(tripSeconds(FESTIVAL)).toBeLessThan(210);
    const all = tripSeconds([...DEST_IDS, 'onesky']); expect(all).toBeGreaterThan(480); expect(all).toBeLessThan(720);
  });

  it('travels abroad, or stays over Cebu, and always comes home', () => {
    for (const solid of [true, false]) {
      const r = rig(58, 50, 1); const p = perform(r.d, r.world, 'onesky', 0.12, () => {}, solid); r.run(p.seconds);
      expect(r.venues).toHaveLength(8); expect(r.venues.slice(0, 7).every((v) => (v as unknown[])[1] === solid)).toBe(true); expect((r.venues[7] as unknown[])[0]).toBeNull();
      goHome(r.world); expect((r.venues.at(-1) as unknown[])[0]).toBeNull();
    }
  });

  it('paints every skyline without leaving a launch point outside the canvas', () => {
    const calls: number[] = [];
    const g = new Proxy({ canvas: { width: 512, height: 256 } } as Record<string, unknown>, { get: (o, k) => (k in o ? o[k as string] : (...a: number[]) => { calls.push(...a.filter((x) => typeof x === 'number')); return { addColorStop() {} }; }), set: (o, k, v) => { o[k as string] = v; return true; } }) as unknown as CanvasRenderingContext2D;
    for (const [id, art] of Object.entries(SKYLINES)) {
      let i = 0; const pen = (hw: number, h: number): Pen => new Pen(g, hw, h, () => (i = (i * 16807 + 11) % 2147483647) / 2147483647);
      const before = calls.length; art.near(pen(64, 64)); art.far(pen(220, 55));
      expect(calls.length - before, id).toBeGreaterThan(100);
      for (const [name, [x, y]] of Object.entries(ANCHORS[id as keyof typeof ANCHORS])) if (name !== 'rim') { expect(Math.abs(x), `${id}.${name}`).toBeLessThanOrEqual(64); expect(y).toBeGreaterThanOrEqual(0); expect(y).toBeLessThan(64); }
    }
    expect(calls.every(Number.isFinite)).toBe(true);
  });
});

describe('passport storage', () => {
  it('survives a round trip and ignores forged stamps', () => {
    const save = { ...defaults(), stamps: ['paris', 'cebu'], faves: ['rio'], abroad: false };
    expect(parseSave(JSON.stringify(save))).toMatchObject({ stamps: ['paris', 'cebu'], faves: ['rio'], abroad: false });
    const forged = parseSave(JSON.stringify({ stamps: ['paris', 'paris', 'atlantis', '__proto__', 7, null, 'onesky'], faves: 'rio', abroad: 'yes' }));
    expect([forged.stamps, forged.faves, forged.abroad]).toEqual([['paris'], [], true]);
    expect(parseSave('{}')).toMatchObject({ stamps: [], faves: [], abroad: true });
  });
});
