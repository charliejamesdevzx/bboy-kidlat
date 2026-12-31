import { describe, expect, it } from 'vitest';
import { createRng, pick, range } from '../../src/engine/rng';
import { Scheduler } from '../../src/engine/scheduler';
import { FrameMonitor, TIERS, pickTier } from '../../src/engine/world';

describe('rng', () => {
  it('is deterministic per seed and stays in [0, 1)', () => {
    const a = createRng(2027);
    const b = createRng(2027);
    const seq = Array.from({ length: 2000 }, a);
    expect(Array.from({ length: 2000 }, b)).toEqual(seq);
    expect(Math.min(...seq)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...seq)).toBeLessThan(1);
    expect(createRng(2028)()).not.toBe(seq[0]);
  });

  it('pick and range respect their bounds', () => {
    expect(pick(() => 0, ['a', 'b'])).toBe('a');
    expect(pick(() => 0.999999, ['a', 'b'])).toBe('b');
    expect(range(() => 0.5, 10, 20)).toBe(15);
  });
});

describe('Scheduler', () => {
  it('runs jobs in time order, FIFO on ties, with now at the job time', () => {
    const s = new Scheduler();
    const log: [string, number][] = [];
    const note = (n: string) => () => log.push([n, s.now]);
    s.at(2, note('c'));
    s.at(1, note('a'));
    s.at(1, note('b'));
    s.at(9, note('later'));
    s.advance(3);
    expect(log).toEqual([['a', 1], ['b', 1], ['c', 2]]);
    expect(s.now).toBe(3);
    expect(s.size).toBe(1);
  });

  it('runs jobs scheduled by jobs within the same step, and never goes back in time', () => {
    const s = new Scheduler();
    const seen: number[] = [];
    s.at(1, () => s.after(0.5, () => seen.push(s.now)));
    s.advance(2);
    expect(seen).toEqual([1.5]);
    s.at(0.1, () => seen.push(s.now));
    s.advance(0.1);
    expect(seen).toEqual([1.5, 2]);
  });

  it('slow motion is just smaller steps', () => {
    const s = new Scheduler();
    let fired = false;
    s.after(1, () => { fired = true; });
    for (let i = 0; i < 3; i++) s.advance(0.28);
    expect(fired).toBe(false);
    s.advance(0.28);
    expect(fired).toBe(true);
  });

  it('children inherit the group so cancel takes the whole show', () => {
    const s = new Scheduler();
    const log: string[] = [];
    s.current = 5;
    s.after(1, () => {
      log.push('parent');
      s.after(1, () => log.push('child'));
    });
    s.current = 0;
    s.after(2.5, () => log.push('other'), 6);
    s.advance(1.2);
    expect(s.current).toBe(0);
    s.cancel(5);
    s.advance(5);
    expect(log).toEqual(['parent', 'other']);
  });

  it('refuses to grow past MAX_JOBS and clear() empties it', () => {
    const s = new Scheduler();
    for (let i = 0; i < Scheduler.MAX_JOBS + 500; i++) s.after(1, () => {});
    expect(s.size).toBe(Scheduler.MAX_JOBS);
    s.clear();
    expect(s.size).toBe(0);
  });
});

describe('quality', () => {
  const env = { cores: 8, memory: 8, mobile: false, maxTexture: 16384 };
  it('picks a tier from the device', () => {
    expect(pickTier(env)).toBe('high');
    expect(pickTier({ ...env, cores: 4 })).toBe('medium');
    expect(pickTier({ ...env, mobile: true })).toBe('medium');
    expect(pickTier({ ...env, mobile: true, cores: 4 })).toBe('low');
    expect(pickTier({ ...env, cores: 2 })).toBe('low');
    expect(pickTier({ ...env, memory: 2 })).toBe('low');
    expect(pickTier({ ...env, maxTexture: 2048 })).toBe('low');
  });

  it('budgets grow with the tier', () => {
    expect(TIERS.low.trails).toBeLessThan(TIERS.medium.trails);
    expect(TIERS.medium.heads).toBeLessThan(TIERS.high.heads);
  });

  const feed = (m: FrameMonitor, ms: number, n: number): number => {
    let downs = 0;
    for (let i = 0; i < n; i++) if (m.push(ms)) downs++;
    return downs;
  };

  it('FrameMonitor stays quiet on fast frames and never asks to step up', () => {
    const m = new FrameMonitor(21, 10);
    expect(feed(m, 16, 1000)).toBe(0);
  });

  it('FrameMonitor warms up, then steps down once per slow window', () => {
    const m = new FrameMonitor(21, 10);
    expect(feed(m, 40, 49)).toBe(0);
    expect(m.push(40)).toBe(true);
    expect(m.avg).toBe(40);
    expect(feed(m, 40, 49)).toBe(0);
    expect(m.push(40)).toBe(true);
  });

  it('FrameMonitor ignores hidden-tab gaps entirely', () => {
    const m = new FrameMonitor(21, 10);
    expect(feed(m, 5000, 500)).toBe(0);
    feed(m, 16, 45);
    expect(feed(m, 60_000, 50)).toBe(0);
    expect(feed(m, 16, 5)).toBe(0);
    expect(m.avg).toBe(16);
  });
});
