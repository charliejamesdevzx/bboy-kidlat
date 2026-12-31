import { describe, expect, it } from 'vitest';
import { follow } from '../../src/engine/sync';

/** Runs a show against a song whose clock is its own, and returns the last difference. */
function play(secs: number, fps: number, song: (wall: number) => number | null, frame = (i: number, dt: number): number => dt + 0 * i) {
  let show = 0; let wall = 0; let offset = 0; let seeks = 0; let back = 0;
  for (let i = 0; wall < secs; i++) {
    const dt = frame(i, 1 / fps); wall += dt;
    const now = song(wall); const f = follow(dt, show, now === null ? null : now + offset);
    if (f.seek !== null) { offset += f.seek - (now! + offset); seeks++; }
    if (f.step < 0) back++;
    show += f.step;
  }
  const s = song(wall);
  return { off: s === null ? 0 : show - (s + offset), seeks, back, show };
}

describe('the shared clock', () => {
  it('holds a two-minute show to the music even when the two clocks run at different speeds', () => {
    for (const rate of [0.998, 1, 1.002]) for (const fps of [24, 30, 60, 120]) {
      const r = play(120, fps, (w) => w * rate);
      expect(Math.abs(r.off), `${rate} at ${fps}`).toBeLessThan(0.02); expect(r.seeks).toBe(0);
    }
  });
  it('settles behind a wireless speaker without moving the music', () => {
    const r = play(10, 60, (w) => w - 0.25); expect(Math.abs(r.off)).toBeLessThan(0.02); expect(r.seeks).toBe(0);
  });
  it('catches up after a long frame', () => {
    const r = play(5, 60, (w) => w, (i, dt) => (i === 100 ? 0.7 : dt)); expect(Math.abs(r.off)).toBeLessThan(0.02); expect(r.seeks).toBe(0);
  });
  it('moves late sound to the picture instead of making the show wait', () => {
    const r = play(8, 60, (w) => (w < 3 ? null : w - 3)); expect(r.seeks).toBe(1); expect(Math.abs(r.off)).toBeLessThan(0.02); expect(r.show).toBeGreaterThan(7.9);
  });
  it('never runs backwards, and runs alone when there is no sound', () => {
    expect(play(4, 60, (w) => w - 0.1).back).toBe(0); expect(play(4, 60, () => null).show).toBeCloseTo(4, 1);
  });
});
