import { describe, expect, it, vi } from 'vitest';
import type { AudioEngine } from '../../src/audio';
import { Field } from '../../src/engine/field';
import type { CosmosState, World } from '../../src/engine/world';
import { Director } from '../../src/modes/director';
import { easeCosmos, planetAt, PLANETS } from '../../src/scene/cosmos';
import { perform } from '../../src/world/run';
import { hitBar, type ShowId } from '../../src/world/score';

vi.mock('../../src/fireworks/shapes', () => {
  const set = () => ({ pts: new Float32Array([0, 0]), count: 1, width: 1, step: 0.1 });
  return { textPoints: set, shapePoints: set };
});

const rest = (): CosmosState => ({ portal: 0, galaxy: 0, planets: 0, gold: 0 });
const SKIES = [[83, 58], [28, 65]] as const;

/** Plays a show and notes, in bars, every boom and every state of the sky. */
function watch(id: ShowId) {
  const booms: { bar: number; size: number }[] = []; const skies: { bar: number; c: CosmosState | null }[] = []; const nights: number[] = [];
  let t0 = 0; let len = 1;
  const bar = (): number => (d.clock.now - t0) / len;
  const d = new Director({ startMusic: () => 0.1, launch() {}, ui() {}, signature() {}, boom: (kind: string, size: number) => { if (kind !== 'chime') booms.push({ bar: bar(), size }); } } as unknown as AudioEngine);
  const world = { halfW: 83, topY: 58, density: 1, field: new Field(), emit() {}, flash() {}, smoke() {}, shake() {}, glitch() {}, setParty() {}, shot() {}, glow() {}, setExposure() {}, setVenue() {},
    setNight: (n: number) => nights.push(n), setCosmos: (c: CosmosState | null) => skies.push({ bar: bar(), c: c && { ...c } }) } as unknown as World;
  d.bind(world);
  const p = perform(d, world, id, 0.1, () => {}); t0 = p.show.t0; len = p.show.bar;
  for (let t = 0; t < p.seconds; t += 0.02) d.clock.advance(0.02);
  return { booms, skies, nights };
}

describe('the universe sky', () => {
  it('never jumps, crosses over more slowly with reduced motion, and rests at nothing', () => {
    const goal = { portal: 1, galaxy: 1, planets: 1, gold: 1 };
    const quick = rest(); const calm = rest();
    expect(easeCosmos(quick, goal, 1 / 60, false)).toBe(true); easeCosmos(calm, goal, 1 / 60, true);
    expect(quick.galaxy).toBeLessThan(0.1); expect(calm.galaxy).toBeLessThan(quick.galaxy);
    for (let i = 0; i < 600; i++) easeCosmos(quick, goal, 1 / 60, false);
    expect(quick).toEqual(goal);
    let shown = true; for (let i = 0; i < 600; i++) shown = easeCosmos(quick, null, 1 / 60, false);
    expect([shown, quick]).toEqual([false, rest()]);
  });

  it.each(SKIES)('hangs four planets apart and inside a sky %i wide', (halfW, topY) => {
    const at = PLANETS.map((_, i) => planetAt(i, halfW, topY));
    at.forEach((p, i) => {
      expect(Math.abs(p.x) + p.r).toBeLessThan(halfW);
      for (const q of at.slice(i + 1)) expect(Math.hypot(p.x - q.x, p.y - q.y)).toBeGreaterThan(p.r + q.r);
    });
  });

  it('opens the door, goes through, turns to gold, and comes home', () => {
    const { skies, nights } = watch('universe');
    const first = (test: (c: CosmosState) => boolean): number => skies.find((s) => s.c && test(s.c))!.bar;
    const door = first((c) => c.portal > 0.5); const through = first((c) => c.galaxy > 0.9); const worlds = first((c) => c.planets > 0.9); const gold = first((c) => c.gold > 0.9);
    expect(door).toBeGreaterThan(6); expect(through).toBeGreaterThan(door); expect(through).toBeLessThan(9.5); expect(worlds).toBeGreaterThan(through); expect(gold).toBeGreaterThan(hitBar('universe'));
    for (const { c } of skies) if (c) for (const v of Object.values(c)) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1); }
    expect(skies.at(-1)!.c).toBeNull();
    // 1 is the app's word for "the show is over": saying it mid-show would take the universe down.
    expect(Math.max(...nights)).toBeLessThan(1);
  });
});

describe('the Japanese shows keep their silences', () => {
  it.each([['golden', 7, 7.9], ['golden', 12, 13.4], ['nagaoka', 6.3, 6.9], ['universe', 20, 20.9]] as const)('%s is quiet from bar %f to %f', (id, from, to) => {
    expect(watch(id).booms.filter((b) => b.bar > from && b.bar < to)).toEqual([]);
  });

  it('saves the biggest gold for bar 16', () => {
    const top = watch('golden').booms.reduce((a, b) => (b.size > a.size ? b : a));
    expect(top.bar).toBeCloseTo(hitBar('golden'), 1);
  });
});
