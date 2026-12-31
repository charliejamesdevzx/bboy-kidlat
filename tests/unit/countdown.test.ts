import { afterAll, describe, expect, it, vi } from 'vitest';
import { NEW_YEAR_PH, clockText, newYearLocal, timeLeft } from '../../src/modes/countdown';

const TZ = process.env.TZ;
afterAll(() => {
  if (TZ === undefined) delete process.env.TZ;
  else process.env.TZ = TZ;
});

describe('countdown', () => {
  it.each(['UTC', 'Asia/Manila', 'America/Los_Angeles', 'Pacific/Kiritimati', 'Asia/Kolkata'])('Manila midnight is fixed in %s', async (tz) => {
    process.env.TZ = tz;
    vi.resetModules();
    const m = await import('../../src/modes/countdown');
    expect(m.NEW_YEAR_PH).toBe(Date.parse('2026-12-31T16:00:00Z'));
    const local = new Date(m.newYearLocal());
    expect([local.getFullYear(), local.getMonth(), local.getDate(), local.getHours(), local.getMinutes()]).toEqual([2027, 0, 1, 0, 0]);
  });

  it('local midnight differs from Manila by the offset', () => {
    process.env.TZ = 'UTC';
    expect(newYearLocal() - NEW_YEAR_PH).toBe(8 * 3600_000);
  });

  it('breaks time down and rounds partial seconds up', () => {
    const l = timeLeft(NEW_YEAR_PH, NEW_YEAR_PH - (2 * 86400 + 3 * 3600 + 4 * 60 + 5) * 1000);
    expect(l).toMatchObject({ done: false, days: 2, h: 3, m: 4, s: 5 });
    expect(clockText(l)).toBe('2d 03:04:05');
    expect(timeLeft(NEW_YEAR_PH, NEW_YEAR_PH - 1).total).toBe(1);
    expect(clockText(timeLeft(NEW_YEAR_PH, NEW_YEAR_PH - 9_001))).toBe('00:00:10');
  });

  it('is done exactly at midnight and stays done', () => {
    for (const now of [NEW_YEAR_PH, NEW_YEAR_PH + 1, NEW_YEAR_PH + 86400_000 * 400]) {
      expect(timeLeft(NEW_YEAR_PH, now)).toEqual({ done: true, days: 0, h: 0, m: 0, s: 0, total: 0 });
    }
  });
});
