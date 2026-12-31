import { describe, expect, it } from 'vitest';
import { ABROAD_TRACKS, DUBAI, PARIS, RIO, SHEETS, SYDNEY } from '../../src/audio/abroad-tracks';
import type { Theme } from '../../src/audio/kit';
import { hitBar, type ShowId } from '../../src/world/score';

const ids = Object.keys(ABROAD_TRACKS) as ShowId[];
const spell = (bar: Theme[number]): string => [...bar].map(([at, [n, len]]) => `${at}:${n}:${len}`).join(' ');
/** Which note sounds at a 16th step. */
const sounding = (bar: Theme[number], step: number): readonly [number, number] | undefined =>
  [...bar].find(([at, [, len]]) => step >= at && step < at + len)?.[1];
const rub = (high: number, low: number): boolean => Math.abs(high - low) === 1 || (high > low && (high - low) % 12 === 1);

describe.each(ids)('%s composition', (id) => {
  const { chords, lead, counter } = SHEETS[id]!;
  const bars = hitBar(id);

  it('is written out to the last hit', () => {
    expect([chords.length, lead.length, counter.length]).toEqual([bars, bars, bars]);
  });

  it('never repeats a bar of melody more than twice', () => {
    const seen = new Map<string, number>();
    for (const bar of lead) seen.set(spell(bar), (seen.get(spell(bar)) ?? 0) + 1);
    expect(Math.max(...seen.values())).toBeLessThanOrEqual(2);
  });

  it('moves through more than one loop of chords', () => {
    const names = chords.map((bar) => bar.map((c) => c.join(',')).join('|'));
    expect(new Set(names).size).toBeGreaterThanOrEqual(6);
    // The ear is set up before the hit: the last chord is not the one it lands on.
    expect(new Set(chords.map((bar) => bar[0]![0])).size).toBeGreaterThanOrEqual(4);
  });

  it('keeps the melody where a small speaker can play it, over a range worth singing', () => {
    const notes = lead.flatMap((bar) => [...bar.values()].map(([n]) => n));
    expect(Math.min(...notes)).toBeGreaterThanOrEqual(62);
    expect(Math.max(...notes)).toBeLessThanOrEqual(99);
    expect(Math.max(...notes) - Math.min(...notes)).toBeGreaterThanOrEqual(12);
    // The climax goes higher than the opening.
    const top = (part: Theme): number => Math.max(...part.flatMap((bar) => [...bar.values()].map(([n]) => n)));
    expect(top(lead.slice(bars - 4))).toBeGreaterThan(top(lead.slice(0, 2)));
  });

  it('has an answering voice', () => {
    expect(counter.filter((bar) => bar.size > 0).length).toBeGreaterThanOrEqual(bars / 2);
  });

  it('holds no minor seconds or minor ninths', () => {
    const clashes: string[] = [];
    chords.forEach((bar, b) => {
      for (let step = 0; step < 16; step++) {
        const chord = bar[step >= 8 && bar.length > 1 ? 1 : 0]!.slice(1);
        const m = sounding(lead[b]!, step);
        const c = sounding(counter[b]!, step);
        // Only notes held a beat or longer: passing notes are meant to brush past.
        if (m && m[1] >= 4) for (const n of chord) if (rub(m[0], n)) clashes.push(`bar ${b} step ${step}: lead ${m[0]} on chord ${n}`);
        if (m && c && m[1] >= 4 && c[1] >= 4 && rub(m[0], c[0])) clashes.push(`bar ${b} step ${step}: lead ${m[0]} on counter ${c[0]}`);
        if (c && c[1] >= 4) for (const n of chord) if (Math.abs(c[0] - n) === 1) clashes.push(`bar ${b} step ${step}: counter ${c[0]} on chord ${n}`);
      }
    });
    expect([...new Set(clashes)]).toEqual([]);
  });
});

describe('themes the medleys borrow', () => {
  it.each([['dubai', DUBAI], ['sydney', SYDNEY], ['paris', PARIS], ['rio', RIO]] as const)('%s still opens its own piece', (id, theme) => {
    expect(theme.length).toBe(8);
    expect(SHEETS[id]!.lead.slice(0, 4).map(spell)).toEqual(theme.slice(0, 4).map(spell));
  });
});
