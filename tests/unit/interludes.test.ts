import { describe, expect, it } from 'vitest';
import { BRIDGE_LEAD, INTERLUDE_SECS, PASSAGES, TRIM, interlude, warmth } from '../../src/audio/interludes';
import type { Group, NoiseOpts, ToneOpts } from '../../src/audio/synth';
import { WORLD_TRACKS } from '../../src/audio/world-tracks';
import { SCORES, hitBar, type ShowId } from '../../src/world/score';

interface Note { t: number; end: number; midi: number; gain: number; sources: number; step: number }

function record(from: ShowId | null, to: ShowId): Note[] {
  const notes: Note[] = [];
  let step = 0;
  const push = (o: ToneOpts | NoiseOpts, midi: number, sources: number): void => {
    for (const v of [o.dur, o.gain]) expect(Number.isFinite(v) && v > 0).toBe(true);
    notes.push({ t: o.t, end: o.t + o.dur, midi, gain: o.gain, sources, step });
  };
  const g = {
    tone: (o: ToneOpts) => push(o, 69 + 12 * Math.log2((o.to ?? o.freq) / 440), o.vibrato ? 2 : 1),
    noise: (o: NoiseOpts) => push(o, -1, 1),
    bell: (t: number, freq: number, dur: number, gain: number) => {
      for (const k of [1, 2.76, 5.4]) push({ t, freq: freq * k, dur: dur / k, gain: gain / k }, -1, 1);
    },
  } as unknown as Group;
  const track = interlude(from, to);
  const sd = 15 / track.bpm;
  for (; step < track.steps!; step++) track.play(g, step, step * sd, sd);
  return notes;
}

const ids = Object.keys(SCORES) as ShowId[];
const pairs = ids.flatMap((to) => [null, ...ids].filter((from) => from !== to).map((from) => [from, to] as const));
const all = pairs.map(([from, to]) => ({ from, to, name: `${from} > ${to}`, notes: record(from, to) }));

describe('interludes', () => {
  it('is a scored passage of the stated length, short enough to overlap the ring-out', () => {
    const track = interlude('paris', 'rio');
    expect(track.steps! * (15 / track.bpm)).toBeCloseTo(INTERLUDE_SECS);
    // What a stop grows by: the passage, less its head start and the pause the tour already had.
    expect(INTERLUDE_SECS - BRIDGE_LEAD - 0.6 - 0.75 + 0.12).toBeLessThanOrEqual(2.5);
  });

  it('leaves a breath of silence before the next first beat', () => {
    for (const { name, notes } of all) expect(Math.max(...notes.map((n) => n.end)), name).toBeLessThanOrEqual(INTERLUDE_SECS - 0.4);
  });

  it('starts at once, and stays within the source limits', () => {
    for (const { name, notes } of all) {
      expect(Math.min(...notes.map((n) => n.t)), name).toBe(0);
      const sum = (list: Note[]): number => list.reduce((s, n) => s + n.sources, 0);
      for (const n of notes) {
        expect(sum(notes.filter((m) => m.step === n.step)), name).toBeLessThanOrEqual(14);
        expect(sum(notes.filter((m) => m.t <= n.t && m.end > n.t)), name).toBeLessThanOrEqual(60);
      }
    }
  });

  it('holds no semitone or minor ninth against another held note', () => {
    for (const { name, notes } of all) {
      const clashes: string[] = [];
      for (const x of notes) {
        for (const y of notes) {
          const apart = Math.round(y.midi - x.midi);
          // Releases may brush past each other; a quarter of a second is a held clash.
          if (x.midi < 0 || y.midi < 0 || (apart !== 1 && apart !== 13)) continue;
          if (Math.min(x.end, y.end) - Math.max(x.t, y.t) > 0.25) clashes.push(`${x.midi} ${y.midi} at ${x.t.toFixed(2)}`);
        }
      }
      expect(clashes, name).toEqual([]);
    }
  });

  it('grows warmer on the way home, and only Cebu and One Sky hear the motif resolve', () => {
    expect(warmth('nagaoka')).toBe(0);
    expect(warmth('cebu')).toBe(1);
    expect(warmth('taipei')).toBeGreaterThan(warmth('paris'));
    // Six notes of tune, the last on the home note, D.
    for (const to of ['cebu', 'onesky'] as const) {
      const tune = record('taipei', to).filter((n) => n.gain === 0.12 * TRIM.get(PASSAGES[to].voice)!);
      expect(tune.length).toBeGreaterThanOrEqual(6);
      expect(Math.round(tune.at(-1)!.midi) % 12).toBe(2);
    }
  });

  it.each(ids)('knows the chord %s ends on', (id) => {
    const { bpm } = SCORES[id];
    let bass = 0;
    const g = {
      tone: (o: ToneOpts) => { if (o.wave === 'horn' && o.gain === 0.24) bass = o.freq; },
      noise: () => undefined,
      bell: () => undefined,
    } as unknown as Group;
    WORLD_TRACKS[id].play(g, hitBar(id) * 16, 1, 15 / bpm);
    expect(Math.round(69 + 12 * Math.log2(bass / 440)) % 12).toBe(PASSAGES[id].ends[0]);
  });
});
