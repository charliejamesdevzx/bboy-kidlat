import { describe, expect, it, vi } from 'vitest';
import { Field } from '../../src/engine/field';
import { Scheduler } from '../../src/engine/scheduler';
import { createRng } from '../../src/engine/rng';
import { Fx, v3 } from '../../src/fireworks/fx';
import { flyBakunawa, flyButterfly, flyWhale, swimJellyfish } from '../../src/fireworks/menagerie';
import { DroneSwarm, skyBox, type Figure, type SwarmView } from '../../src/scene/swarm';
import { formationNames } from '../../src/world/formations';

vi.mock('../../src/fireworks/shapes', () => ({ textPoints: () => ({ pts: new Float32Array([-1, -0.4, 0, 0.4, 1, -0.4]), count: 3, width: 2, step: 0.1 }) }));

const VIEWS: readonly [string, SwarmView, number][] = [
  ['wide', { halfW: 83, topY: 58, dpr: 1, reduceMotion: false }, 700],
  ['phone', { halfW: 28, topY: 65, dpr: 2, reduceMotion: false }, 420],
  ['weak phone', { halfW: 17, topY: 58, dpr: 1, reduceMotion: false }, 300],
];
const DT = 1 / 60;
const FIGURES: Figure[] = [...formationNames, { text: 'Salamat' }];

const run = (s: DroneSwarm, v: SwarmView, secs: number, each?: () => void): void => { for (let t = 0; t < secs - 1e-9; t += DT) { s.update(DT, v); each?.(); } };
const lit = (s: DroneSwarm, i: number): number => { const c = s.colour(i); return c[0] + c[1] + c[2]; };

/** Widest jump between two frames by any light that can be seen, in world units a second. */
function topSpeed(s: DroneSwarm, v: SwarmView, secs: number): number {
  let prev = s.points().slice(); let top = 0;
  run(s, v, secs, () => {
    const p = s.points();
    for (let i = 0; i < s.count; i++) if (lit(s, i) > 0.15) top = Math.max(top, Math.hypot(p[i * 3]! - prev[i * 3]!, p[i * 3 + 1]! - prev[i * 3 + 1]!) / DT);
    prev = p.slice();
  });
  return top;
}

describe.each(VIEWS)('drone swarm on a %s sky', (_name, view, n) => {
  it('draws every figure with finite lights inside the sky, enough of them lit', () => {
    const s = new DroneSwarm(n); const box = skyBox(view);
    s.form('carpet'); run(s, view, 0.5);
    for (const f of FIGURES) {
      s.form(f, 1); run(s, view, 1.3);
      const p = s.points(); let shown = 0; let minY = Infinity; let maxY = -Infinity; let maxX = 0;
      // Watch a while: wings, tails and wheels must stay inside too.
      run(s, view, 2.4, () => { shown = 0; for (let i = 0; i < n; i++) if (lit(s, i) > 0.02) { shown++; minY = Math.min(minY, p[i * 3 + 1]!); maxY = Math.max(maxY, p[i * 3 + 1]!); maxX = Math.max(maxX, Math.abs(p[i * 3]!)); } });
      const name = typeof f === 'string' ? f : 'text';
      expect([...p].every(Number.isFinite), name).toBe(true);
      if (name !== 'text') expect(shown, name).toBeGreaterThan(90);
      expect(maxX, name).toBeLessThan(view.halfW * 0.96);
      expect(minY, name).toBeGreaterThan(box.low - 2.5);
      expect(maxY, name).toBeLessThan(box.high + 2.5);
    }
  });

  it('keeps moving once in formation', () => {
    for (const f of formationNames) {
      const s = new DroneSwarm(n); s.form(f); run(s, view, 0.5);
      const a = s.points().slice(); const ca = [...Array(n).keys()].map((i) => lit(s, i)); run(s, view, 0.4);
      const p = s.points();
      expect(a.some((x, i) => Math.abs(x - p[i]!) > 0.1) || ca.some((x, i) => Math.abs(x - lit(s, i)) > 0.2), f).toBe(true);
    }
  });

  it('changes figure without any light racing across the sky', () => {
    const s = new DroneSwarm(n); s.form('carpet'); run(s, view, 0.5);
    s.form('parol', 3.8); expect(topSpeed(s, view, 4)).toBeLessThan(90);
    for (const f of ['butterfly', 'whale', 'jeepney', 'heart', 'globe', 'phoenix', 'dragon', 'sun', 'kidlat', 'year'] as const) {
      s.form(f, 2.04); expect(topSpeed(s, view, 2.4), f).toBeLessThan(85);
    }
  });
});

describe('drone swarm', () => {
  const wide = VIEWS[0]![1];
  const play = (): Float32Array => { const s = new DroneSwarm(200); s.form('carpet'); run(s, wide, 1); s.form('whale', 1); run(s, wide, 0.5); s.form('heart', 1); run(s, wide, 1.5); return s.points().slice(); };

  it('flies the same way every time, even when a change is interrupted', () => { expect(play()).toEqual(play()); });

  it('cross-fades in place for people who asked for less motion', () => {
    const view = { ...wide, reduceMotion: true }; const s = new DroneSwarm(200);
    s.form('parol'); run(s, view, 1.5); s.form('whale', 2);
    expect(topSpeed(s, view, 2.2)).toBeLessThan(15);
  });

  it('goes dark when told to', () => {
    const s = new DroneSwarm(100); s.form('sun'); run(s, wide, 2); s.fade(1); run(s, wide, 1.1);
    for (let i = 0; i < s.count; i++) expect(lit(s, i)).toBe(0);
    s.dispose();
  });
});

describe('creatures of strokes', () => {
  it.each([['whale', flyWhale], ['bakunawa', flyBakunawa], ['butterfly', flyButterfly], ['jellyfish', swimJellyfish]] as const)('%s stays under 900 sparks a second', (_n, fly) => {
    let emits = 0; let bad = 0;
    const clock = new Scheduler();
    const host = { halfW: 83, topY: 58, density: 1, field: new Field(), emit: (...a: unknown[]) => { emits++; if (!a.slice(0, 6).every((x) => Number.isFinite(x))) bad++; }, flash() {}, smoke() {}, shake() {}, glitch() {} };
    const fx = new Fx(host, clock, { launch() {}, boom() {}, signature() {} }, createRng(1), () => {});
    fly(fx, 6, (t) => v3(t * 5, 35 + Math.sin(t) * 5), { size: 25 });
    for (let t = 0; t < 7; t += 0.05) clock.advance(0.05);
    expect(bad).toBe(0);
    expect(emits / 6).toBeGreaterThan(300);
    expect(emits / 6).toBeLessThan(900);
  });
});
