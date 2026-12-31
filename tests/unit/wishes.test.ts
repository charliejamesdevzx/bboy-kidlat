import { describe, expect, it, vi } from 'vitest';
import type { AudioEngine } from '../../src/audio';
import type { Style } from '../../src/engine/particle';
import type { World } from '../../src/engine/world';
import { Director } from '../../src/modes/director';
import { COMPANY, WISH, seat, startWish } from '../../src/modes/wishes';
import { defaults, parseSave } from '../../src/storage/store';

vi.mock('../../src/fireworks/shapes', () => ({ textPoints: () => ({ pts: new Float32Array(2), count: 1, width: 1, step: 0.1 }), shapePoints: () => ({ pts: new Float32Array(2), count: 1, width: 1, step: 0.1 }) }));

function rig(halfW = 58, topY = 50, density = 1) {
  const out: number[] = []; let n = 0;
  const d = new Director({ launch() {}, boom() {}, ui() {}, signature() {} } as unknown as AudioEngine);
  const world = { halfW, topY, density, emit(x: number, y: number, z: number, _a: number, _b: number, _c: number, s: Style) { n++; if (![x, y, z, s.life, s.size].every(Number.isFinite) || s.life <= 0 || s.size <= 0) out.push(n); if (Math.abs(x) > halfW * 1.2 || y > topY + 8) out.push(n); }, flash() {}, smoke() {}, shake() {}, glitch() {}, setParty() {}, setNight() {}, shot() {}, glow() {} } as unknown as World;
  d.bind(world);
  return { d, world, out, count: () => n };
}

describe('a thousand wishes', () => {
  it('seats every lantern on one star, the player at the top', () => {
    expect(seat(0)[0]).toBeCloseTo(0); expect(seat(0)[1]).toBeCloseTo(1);
    const all = Array.from({ length: COMPANY + 1 }, (_, i) => seat(i));
    for (const [x, y] of all) expect(Math.hypot(x, y)).toBeLessThanOrEqual(1.001);
    expect(new Set(all.map((p) => p.map((v) => v.toFixed(3)).join())).size).toBe(COMPANY + 1);
  });
  it.each([[58, 50, 1], [28, 65, 0.6], [17, 58, 0.34]])('plays once, inside a sky of %i by %i, and ends', (w, h, density) => {
    const r = rig(w, h, density); let ends = 0; startWish(r.d, r.world, () => ends++);
    for (let t = 0; t < WISH.end + 1; t += 0.05) r.d.clock.advance(0.05);
    expect([ends, r.d.clock.size, r.out]).toEqual([1, 0, []]); expect(r.count()).toBeGreaterThan(1000);
  });
  it('can be let go of halfway', () => {
    const r = rig(); let ends = 0; startWish(r.d, r.world, () => ends++); r.d.clock.advance(6); r.d.stop(); const n = r.count(); r.d.clock.advance(60); expect([ends, r.count()]).toEqual([0, n]);
  });
});

describe('listening settings', () => {
  it('survive a round trip, and old or forged saves get safe values', () => {
    const s = defaults(); s.settings.audio.mode = 'night'; s.settings.audio.ambience = 0.2;
    expect(parseSave(JSON.stringify(s)).settings.audio).toMatchObject({ mode: 'night', ambience: 0.2 });
    expect(parseSave(JSON.stringify({ settings: { audio: { mode: 'loudest', ambience: 'x' } } })).settings.audio).toMatchObject({ mode: 'auto', ambience: 0.7 });
  });
});
