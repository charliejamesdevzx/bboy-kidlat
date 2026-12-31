/**
 * What every festival composition is made with: note parsing, instruments and the runner that
 * follows SCORES, so the music and the choreography agree bar by bar. Bar numbers are 0-based.
 */
import { SCORES, hitBar, type ShowId } from '../world/score';
import type { TrackDef } from './types';
import { RESOLVED, air, boom, glass, motif, skin, type Kit, type Voice } from './instruments';
import { type Group, hz } from './synth';


/** A theme: per bar, a map from 16th step to [MIDI note, length in 16ths]. */
export type Theme = ReadonlyMap<number, readonly [number, number]>[];

/** Parses "note:length" tokens ("-" rests), with bars separated by "|". */
export function line(source: string): Theme {
  return source.split('|').map((bar) => {
    const notes = new Map<number, readonly [number, number]>();
    let at = 0;
    for (const token of bar.trim().split(/\s+/)) {
      const [midi, len] = token.split(':');
      if (midi !== '-') notes.set(at, [Number(midi), Number(len)]);
      at += Number(len);
    }
    if (at !== 16) throw new Error(`bar of ${at} steps: ${bar}`);
    return notes;
  });
}

/** The same tune starting on another note. */
export const shifted = (theme: Theme, by: number): Theme => theme.map((bar) => new Map([...bar].map(([at, [n, len]]) => [at, [n + by, len] as const])));

// ---- harmony ---------------------------------------------------------------

const LETTERS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** Three upper voices per chord. Sevenths leave the root to the bass, so nothing sits a semitone apart. */
const QUALITIES: Record<string, readonly number[]> = {
  '': [0, 4, 7], m: [0, 3, 7], '7': [4, 7, 10], m7: [3, 7, 10], maj7: [4, 7, 11], sus4: [0, 5, 7], sus2: [0, 2, 7], add9: [2, 4, 7], '6': [4, 7, 9], '7sus4': [5, 7, 10], '5': [0, 7, 12], m6: [3, 7, 9],
};
const pitch = (name: string): number => LETTERS[name[0]!]! + (name[1] === '#' ? 1 : name[1] === 'b' ? -1 : 0);

/** Per bar, one or two chords of [bass, three upper voices]. */
export type Harmony = readonly (readonly (readonly number[])[])[];

/**
 * Reads "D D/F# | G Em7 | A" and voices it as a choir would: each upper voice moves to the nearest
 * note of the next chord, around `centre`. The bass stays between `floor` and the octave above it.
 */
export function harmony(source: string, centre = 65, floor = 38): Harmony {
  let before: readonly number[] | null = null;
  return source.split('|').map((bar) => bar.trim().split(/\s+/).map((name) => {
    const [, root, quality, , slash] = /^([A-G][#b]?)([^/]*)(\/([A-G][#b]?))?$/.exec(name)!;
    const pcs = QUALITIES[quality!]!.map((n) => (pitch(root!) + n) % 12);
    let best: number[] = []; let cost = Infinity;
    for (let low = centre - 9; low < centre + 6; low++) {
      for (const [a, b, c] of [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]] as const) {
        if ((low + 120) % 12 !== (pcs[a]! + 120) % 12) continue;
        const mid = low + (((pcs[b]! - low) % 12) + 12) % 12; const top = mid + (((pcs[c]! - mid) % 12) + 12) % 12;
        const notes = [low, mid === low ? mid + 12 : mid, top === mid ? top + 12 : top];
        if (notes[2]! - low > 14) continue;
        const move = notes.reduce((sum, n, i) => sum + Math.abs(n - (before?.[i] ?? centre - 4 + i * 4)) + Math.abs(n - (centre - 4 + i * 4)) * 0.3, 0);
        if (move < cost) { cost = move; best = notes; }
      }
    }
    before = best;
    return [floor + ((((pitch(slash ?? root!) - floor) % 12) + 12) % 12), ...best];
  }));
}

/** The same bar with the chord that sounds on this step. */
export function on(c: Ctx, h: Harmony): Ctx {
  const bar = h[c.bar % h.length]!;
  return { ...c, chord: bar[bar.length > 1 && c.i >= 8 ? 1 : 0]! };
}
/** Steps the chord starting now will last, 0 when none starts. */
export const fresh = (c: Ctx, h: Harmony): number => {
  const two = h[c.bar % h.length]!.length > 1;
  return c.i === 0 ? (two ? 8 : 16) : two && c.i === 8 ? 8 : 0;
};
/** Holds each chord under the music. */
export function bed(c: Ctx, h: Harmony, voice: Voice, gain: number, voices = 3): void {
  const len = fresh(c, h);
  if (len) for (const n of on(c, h).chord.slice(1, 1 + voices)) voice(c.g, c.t, n, len * c.sd, gain);
}
/** Broken chord: one index per 16th (0 bass, 1-3 the voices, +10 an octave up), null rests. */
export function broken(c: Ctx, h: Harmony, pattern: readonly (number | null)[], voice: Voice, gain: number, len = 3): void {
  const k = pattern[c.i % pattern.length];
  if (k !== null && k !== undefined) voice(c.g, c.t, on(c, h).chord[k % 10]! + (k >= 10 ? 12 : 0), len * c.sd, gain);
}
/** A gain that ignores the bar's energy, for solo lines that must be heard in a quiet bar. */
export const solo = (c: Ctx, gain: number): number => gain / Math.min(1, 0.08 + c.e * 0.92);

// ---- show runner -----------------------------------------------------------

export interface Ctx {
  g: Kit;
  t: number;
  sd: number;
  bar: number;
  /** 16th within the bar. */
  i: number;
  e: number;
  /** [bass note, upper voices...] */
  chord: readonly number[];
}

export interface Show {
  chords: readonly (readonly number[])[];
  /** The voice for quiet bars and the last chord. */
  voice: Voice;
  /** What quiet bars (arc <= 0.25) pick their notes from. */
  theme: Theme;
  /** Downbeat accent for bars with arc >= 0.6. */
  hit(c: Ctx): void;
  play(c: Ctx): void;
  hush?(c: Ctx): void;
  /** The BBOY KIDLAT motif rings out over the last chord when it has a third to agree with. False: two plain bells. */
  motif?: boolean;
  /** Bars whose lead-in is silence: no riser, no roll. */
  still?(bar: number): boolean;
  /** Bars after the last hit, for shows whose coda is longer than the two-bar ring. `bar` counts from the hit. */
  coda?(c: Ctx): void;
}

export function sing(c: Ctx, theme: Theme, voice: Voice, gain: number, shift = 0): void {
  const note = theme[c.bar % theme.length]!.get(c.i);
  if (note) voice(c.g, c.t, note[0] + shift, note[1] * c.sd, gain);
}

/** Near silence: two soft notes in the show's own colour. */
function hush(c: Ctx, s: Show): void {
  if (c.i !== 0 && c.i !== 8) return;
  const notes = [...s.theme[c.bar % s.theme.length]!.values()];
  const note = notes[c.i === 0 ? 0 : notes.length >> 1];
  if (note) s.voice(c.g, c.t, note[0], c.sd * 8, 0.05);
}

export function scaled(g: Group, k: number): Kit {
  return {
    tone: (o) => g.tone({ ...o, gain: o.gain * k }),
    noise: (o) => g.noise({ ...o, gain: o.gain * k }),
    bell: (t, freq, dur, gain) => g.bell(t, freq, dur, gain * k),
  };
}

export function show(id: ShowId, s: Show): TrackDef {
  const { bpm, bars, arc } = SCORES[id];
  const end = hitBar(id) * 16;
  const peak = Math.max(...arc);
  const last = s.chords[0]!;
  const third = (up: number): boolean => last.slice(1).some((n) => (n - last[0]! + 120) % 12 === up);
  const signed = s.motif !== false && !s.coda && (third(4) || third(3));
  // The home note between C5 and B5, where a phone still carries it.
  const tonic = 72 + (last[0]! % 12);
  return {
    bpm,
    steps: bars * 16,
    play(g, step, t, sd) {
      const bar = Math.floor(step / 16);
      const i = step % 16;
      if (step >= bars * 16) return;
      const chord = s.chords[bar % s.chords.length]!;
      if (step >= end) {
        const home = s.chords[0]!;
        if (step === end) {
          // The last big hit, rung out over two bars.
          const ring = sd * 30;
          boom(g, t, 0.6, 105, 0.6);
          g.tone({ t, freq: hz(home[0]!), dur: ring, gain: 0.24, wave: 'horn' });
          air(g, t, 0.2, Math.min(2.8, ring), 3500);
          for (const n of home.slice(1, 4)) s.voice(g, t, n, ring, 0.07);
          g.bell(t, hz(home[1]! + 12), ring, 0.11);
        } else if (signed && step >= end + 8) {
          motif(g, t, step - end - 8, tonic, glass, { gain: 0.03, sd, minor: !third(4), cell: RESOLVED });
        } else if (!signed && !s.coda && (step === end + 16 || step === end + 24)) {
          g.bell(t, hz(home[step === end + 16 ? 2 : 1]! + 12), sd * 7, 0.025);
        }
        if (s.coda && step >= end + 16) s.coda({ g, t, sd, bar: bar - hitBar(id), i, e: arc[bar]!, chord });
        return;
      }
      const e = arc[bar]!;
      const c: Ctx = { g: scaled(g, Math.min(1, 0.08 + e * 0.92)), t, sd, bar, i, e, chord };

      // Riser through the bar before a jump, the peak or the final hit.
      const next = arc[bar + 1] ?? 0;
      const jump = !s.still?.(bar) && (next - e >= 0.2 || (next === peak && e < peak) || (bar + 1) * 16 === end);
      // Starts one step late to stay off the crowded downbeat.
      if (jump && i === 1) {
        g.noise({ t, dur: sd * 15, gain: 0.03 + next * 0.06, attack: sd * 14, filter: { type: 'bandpass', freq: 400, to: 6500, q: 2 } });
      }
      if (jump && i >= 12) skin(g, t, 0.03 + (i - 11) * 0.025);

      if (e >= 0.6 && i === 0) s.hit(c);
      if (e <= 0.25) (s.hush ?? ((x: Ctx) => hush(x, s)))(c);
      else s.play(c);
    },
  };
}

export const upper = (c: Ctx): readonly number[] => c.chord.slice(1);

export * from './instruments';
export { hz };
