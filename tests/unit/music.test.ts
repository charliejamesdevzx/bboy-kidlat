import { describe, expect, it } from 'vitest';
import { harmony, motif, MOTIF, type Kit } from '../../src/audio/kit';
import { FESTIVE_BARS, TRACKS } from '../../src/audio/music';
import type { Group, NoiseOpts, ToneOpts } from '../../src/audio/synth';
import type { TrackDef } from '../../src/audio/types';
import { WORLD_TRACKS } from '../../src/audio/world-tracks';
import { SCORES, hitBar } from '../../src/world/score';

interface Note { step: number; t: number; end: number; midi: number; gain: number; attack: number; release?: number }

/** Pitched notes and unpitched starts of a track, as written. Drums and sweeps have no pitch to check. */
function render(track: TrackDef, steps = track.steps ?? FESTIVE_BARS * 16, from = 0) {
  const sd = 15 / track.bpm;
  const notes: Note[] = [];
  const starts: number[] = [];
  let step = from;
  const add = (t: number, dur: number, freq: number, gain: number, attack: number, release?: number): void => {
    notes.push({ step, t, end: t + dur, midi: Math.round(69 + 12 * Math.log2(freq / 440)), gain, attack, release });
  };
  const g = {
    tone(o: ToneOpts) {
      starts.push(step);
      if (o.to === undefined || o.glide !== undefined) add(o.t, o.dur, o.to ?? o.freq, o.gain, Math.min(o.attack ?? 0.005, o.dur * 0.9), o.release);
    },
    noise(_: NoiseOpts) { starts.push(step); },
    bell(t: number, freq: number, dur: number, gain: number) { starts.push(step); add(t, dur, freq, gain, 0.003); },
  } as unknown as Group;
  for (; step < from + steps; step++) track.play(g, step, (step - from) * sd, sd);
  return { notes, starts, sd };
}

/** The envelope Group.play draws. */
function level(n: Note, t: number): number {
  if (t < n.t || t >= n.end) return 0;
  if (t < n.t + n.attack) return (n.gain * (t - n.t)) / n.attack;
  const hold = n.release === undefined ? n.t + n.attack : Math.max(n.t + n.attack, n.end - n.release);
  return t < hold ? n.gain : n.gain * Math.pow(0.0001 / n.gain, (t - hold) / (n.end - hold));
}

function hasMotif(notes: readonly Note[]): boolean {
  const heard = new Set(notes.map((n) => `${n.step}:${n.midi}`));
  return notes.some((first) => [1, 2, 4].some((speed) => [4, 3].some((third) =>
    MOTIF.every(([at, up]) => heard.has(`${first.step + at * speed}:${first.midi + 5 + (up === 4 ? third : up)}`)))));
}

const HOME = { cebu: WORLD_TRACKS.cebu, onesky: WORLD_TRACKS.onesky, best: WORLD_TRACKS.best, nagaoka: WORLD_TRACKS.nagaoka, hanabi: WORLD_TRACKS.hanabi, golden: WORLD_TRACKS.golden, drones: WORLD_TRACKS.drones, universe: WORLD_TRACKS.universe, festive: TRACKS.festive!, relax: TRACKS.relax!, finale: TRACKS.finale!, orchestra: TRACKS.orchestra!, lantern: TRACKS.lantern! };
const names = Object.keys(HOME) as (keyof typeof HOME)[];

describe('the motif', () => {
  it('is 5-1-2-3-2, long-short-short-longest-short, at any root, speed and mode', () => {
    const play = (o: Partial<Parameters<typeof motif>[5]>): string[] => {
      const out: string[] = [];
      for (let step = 0; step < 32; step++) motif({} as Kit, step, step, 74, (_, t, m, dur) => out.push(`${t}:${m}:${dur}`), { gain: 1, sd: 1, ...o });
      return out;
    };
    expect(play({})).toEqual(['0:69:4', '4:74:2', '6:76:2', '8:78:6', '14:76:2']);
    expect(play({ speed: 2, minor: true })).toEqual(['0:69:8', '8:74:4', '12:76:4', '16:77:12', '28:76:4']);
  });

  it.each(names.filter((n) => n !== 'orchestra'))('is played in %s', (name) => {
    expect(hasMotif(render(HOME[name]).notes)).toBe(true);
  });

  it.each(['nagaoka', 'hanabi', 'cebu'] as const)('rings out after the last hit of %s', (id) => {
    expect(hasMotif(render(WORLD_TRACKS[id]).notes.filter((n) => n.step > hitBar(id) * 16))).toBe(true);
  });
});

describe('compositions', () => {
  it.each(names)('%s has no two sustained voices a semitone apart', (name) => {
    const { notes, sd } = render(HOME[name]);
    const rubbing = new Map<string, number>();
    const last = Math.max(...notes.map((n) => n.t));
    for (let t = 0; t < last; t += sd / 2) {
      const now = notes.filter((n) => level(n, t) > 0.02);
      const here = new Set<string>();
      for (const a of now) for (const b of now) {
        if (b.midi - a.midi === 1 || b.midi - a.midi === 13) here.add(`${a.midi}-${b.midi}`);
      }
      for (const k of rubbing.keys()) if (!here.has(k)) rubbing.delete(k);
      for (const k of here) {
        rubbing.set(k, (rubbing.get(k) ?? 0) + sd / 2);
        expect(rubbing.get(k), `${k} at bar ${(t / sd / 16).toFixed(2)}`).toBeLessThan(0.5);
      }
    }
  });

  it.each(names)('%s plays the same notes every time', (name) => {
    expect(render(HOME[name])).toEqual(render(HOME[name]));
  });

  it('does not repeat a bar of melody inside the free-play loop, and closes the loop', () => {
    const loop = FESTIVE_BARS * 16;
    const one = render(TRACKS.festive!, loop);
    const two = render(TRACKS.festive!, loop, loop);
    const three = render(TRACKS.festive!, loop, loop * 2);
    const plain = (r: typeof one, from: number): string[] => r.notes.map((n) => `${n.step - from}:${n.midi}:${n.gain}`);
    expect(plain(three, loop * 2)).toEqual(plain(one, 0));
    expect(plain(two, loop)).not.toEqual(plain(one, 0));
    // The seam: nothing hangs over it, the lead steps back to its first note, and the level matches.
    expect(Math.max(...one.notes.map((n) => n.end)) - loop * one.sd).toBeLessThan(0.6);
    const lead = one.notes.filter((n) => n.midi >= 69 && n.midi < 84);
    expect(Math.abs(lead.at(-1)!.midi - lead[0]!.midi)).toBeLessThanOrEqual(5);
    const bars = Array.from({ length: FESTIVE_BARS }, (_, bar) => one.notes.filter((n) => n.step >> 4 === bar && n.midi >= 69).map((n) => `${n.step % 16}:${n.midi}`).join(' '));
    expect(new Set(bars).size).toBe(FESTIVE_BARS);
  });

  it('counts five on the last beat of bar 28, then four to one, out of silence', () => {
    const { notes, starts, sd } = render(WORLD_TRACKS.onesky);
    const from = 28 * 16;
    expect([...new Set(starts.filter((s) => s >= from && s < hitBar('onesky') * 16))]).toEqual([from + 12, from + 16, from + 20, from + 24, from + 28]);
    for (const n of notes) if (n.step < from) expect(n.end, `a note from step ${n.step}`).toBeLessThan((from + 4) * sd);
    const bells = notes.filter((n) => n.step >= from && n.step < from + 32).map((n) => n.midi);
    expect(bells).toEqual([81, 83, 85, 86, 88]);
  });

  it('lets the longer codas finish at rest on the home note', () => {
    for (const id of ['golden', 'universe', 'onesky'] as const) {
      const tail = render(WORLD_TRACKS[id]).notes.filter((n) => n.step >= (SCORES[id].bars - 1) * 16 && n.midi >= 69);
      expect(tail.some((n) => n.midi % 12 === { golden: 5, universe: 2, onesky: 2 }[id])).toBe(true);
    }
  });
});

describe('harmony', () => {
  it('moves each upper voice by a step or two instead of jumping', () => {
    const chords = harmony('D | Bm G | Em7 A | D D/F# | G Gm | D/A A7 | D').flat();
    for (let i = 1; i < chords.length; i++) for (const v of [1, 2, 3]) expect(Math.abs(chords[i]![v]! - chords[i - 1]![v]!)).toBeLessThanOrEqual(5);
    expect(harmony('D/F#')[0]![0]![0]).toBe(42);
  });
});
