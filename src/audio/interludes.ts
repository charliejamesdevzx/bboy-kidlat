/**
 * The travelling music between two stops of the World Tour: it leaves from the last chord of one
 * show, sings part of the BBOY KIDLAT motif in the next show's colour, and stops on the dominant
 * with a breath of silence. Into Cebu and One Sky the motif is sung whole and lands at home.
 */
import { DEST_IDS, SCORES, type ShowId } from '../world/score';
import { MOTIF, RESOLVED, accordion, cello, flute, frenchHorn, glass, guitar, koto, oud, piano, synth, tremolo, trumpets, violin, warm, type Cell, type Kit, type Voice } from './instruments';
import type { TrackDef } from './types';

/** From the passage's first beat to the next show's `startMusic`. */
export const INTERLUDE_SECS = 4.4;
/** How long before a show's last second the passage may start, over the end of its ring-out. */
export const BRIDGE_LEAD = 0.8;
/** Everything is cut off here, so the next first beat comes out of silence. */
const HUSH = 3.95;
/** The grid notes are scheduled on; their own times ease from one tempo to the other. */
const STEP = 0.1;

type Key = readonly [pc: number, minor: boolean];
const C: Key = [0, false], D: Key = [2, false], E: Key = [4, false], F: Key = [5, false], G: Key = [7, false], A: Key = [9, false], Bb: Key = [10, false];
const Em: Key = [4, true], Gm: Key = [7, true], Am: Key = [9, true];

/**
 * Read from the tracks. `opens` is the first chord of bar 0 (chord sheet or harmony string);
 * `ends` is the chord of the last hit, which is the show's `home` / `chords[0]`. `voice` is the
 * instrument that carries the tune there.
 */
export const PASSAGES: Record<ShowId, { opens: Key; ends: Key; voice: Voice }> = {
  nagaoka: { opens: Em, ends: G, voice: piano },
  hanabi: { opens: Am, ends: Am, voice: koto },
  dubai: { opens: D, ends: D, voice: oud },
  sydney: { opens: D, ends: D, voice: violin },
  singapore: { opens: Em, ends: E, voice: synth },
  london: { opens: Gm, ends: Gm, voice: frenchHorn },
  paris: { opens: Am, ends: Am, voice: accordion },
  hongkong: { opens: G, ends: G, voice: koto },
  seoul: { opens: F, ends: C, voice: piano },
  rio: { opens: C, ends: D, voice: flute },
  montreal: { opens: D, ends: D, voice: frenchHorn },
  liuyang: { opens: Am, ends: Am, voice: koto },
  rhine: { opens: F, ends: F, voice: frenchHorn },
  newyork: { opens: Bb, ends: Bb, voice: trumpets },
  taipei: { opens: Am, ends: A, voice: synth },
  cebu: { opens: D, ends: D, voice: tremolo },
  golden: { opens: F, ends: F, voice: piano },
  drones: { opens: E, ends: E, voice: glass },
  universe: { opens: D, ends: D, voice: glass },
  onesky: { opens: D, ends: D, voice: piano },
  best: { opens: E, ends: D, voice: tremolo },
};

/** Melody trims for how differently the colours carry, measured so the passages sit together. */
export const TRIM = new Map<Voice, number>([[piano, 1.1], [koto, 1.6], [oud, 1.6], [violin, 0.9], [synth, 0.4], [frenchHorn, 0.7], [accordion, 0.9], [flute, 0.65], [trumpets, 0.7], [tremolo, 0.8], [glass, 1]]);

/** 0 far from Cebu, 1 home. */
export function warmth(to: ShowId): number {
  const at = (DEST_IDS as readonly string[]).indexOf(to);
  if (at >= 0) return at / (DEST_IDS.length - 1);
  return { golden: 0.4, best: 0.5, drones: 0.6, universe: 0.8, onesky: 1 }[to as 'golden'];
}

/** Semitones above the destination's home note. None rubs against what the motif holds over it. */
const PIVOTS = {
  major: [[5, 9, 0], [2, 5, 9], [9, 0, 4]],
  minor: [[10, 2, 5], [5, 7, 0], [0, 3, 7]],
} as const;

const wrap = (pc: number, floor: number): number => floor + ((((pc - floor) % 12) + 12) % 12);
/** Each voice moves to the nearest octave of its next note, inside one window. */
const lead = (pcs: readonly number[], before: readonly number[]): number[] =>
  pcs.map((pc, i) => {
    const near = before[i % before.length]!;
    return [wrap(pc, 55), wrap(pc, 55) + 12].reduce((a, b) => (Math.abs(b - near) < Math.abs(a - near) && b <= 72 ? b : a));
  });

interface Note { at: number; play(g: Kit, t: number): void }

export function interlude(from: ShowId | null, to: ShowId): TrackDef {
  const next = PASSAGES[to];
  const [tonic, minor] = next.opens;
  const [was, wasMinor] = from ? PASSAGES[from].ends : next.opens;
  const near = warmth(to);
  const homecoming = to === 'cebu' || to === 'onesky';

  // The motif: three notes far away, all five nearer home, and home itself for Cebu and One Sky.
  const cell: Cell = homecoming ? RESOLVED : near >= 0.55 ? MOTIF : !minor && near >= 0.3 ? MOTIF.slice(0, 4) : MOTIF.slice(0, 3);
  const sixteenth = (bpm: number): number => Math.min(0.17, Math.max(0.11, 15 / bpm));
  const a = sixteenth(from ? SCORES[from].bpm : SCORES[to].bpm);
  const b = sixteenth(SCORES[to].bpm);
  const last = cell[cell.length - 1]!;
  // Where each note begins, in 16ths that ease from the old tempo to the new.
  const times: number[] = [0];
  for (let s = 0; s < last[0]; s++) times.push(times[s]! + a + ((b - a) * s) / last[0]);
  const hold = homecoming ? 0.8 : 0.7;
  const squeeze = Math.min(1, (HUSH - 0.7 - hold) / times[last[0]]!);
  const start = HUSH - hold - times[last[0]]! * squeeze;
  const begins = cell.map(([s]) => start + times[s]! * squeeze);

  // Chords: where we were, a pivot, the dominant (held back, then with its leading note), and home.
  const degree = (n: number): number => (tonic + n) % 12;
  const first = lead([was, (was + (wasMinor ? 3 : 4)) % 12, (was + 7) % 12], [59, 62, 66]);
  const shared = (chord: readonly number[]): number => chord.filter((n) => first.some((m) => m % 12 === degree(n))).length;
  const pivot = [...PIVOTS[minor ? 'minor' : 'major']].sort((x, y) => shared(y) - shared(x))[0]!;
  const sus = minor ? [7, 0, 5] : [7, 0, 2];
  const lastAt = begins[cell.length - 1]!;
  // The dominant arrives with the motif's long third, or with the last note of a three-note call.
  const domAt = begins[Math.min(3, cell.length - 1)]!;
  const changes: [at: number, root: number, pcs: number[]][] = [
    [0, was, first.map((n) => n % 12)],
    [Math.max(0.7, start), degree(pivot[0]), pivot.map(degree)],
  ];
  if (homecoming) {
    changes.push([domAt, degree(7), sus.map(degree)], [begins[4]!, degree(7), [7, 11, 2].map(degree)], [lastAt, tonic, [0, 4, 7].map(degree)]);
  } else if (cell.length === 3) {
    changes.push([lastAt, degree(7), [7, 11, 2].map(degree)]);
  } else if (cell.length === 4) {
    changes.push([domAt, degree(7), [7, 11, 2].map(degree)]);
  } else {
    changes.push([domAt, degree(7), sus.map(degree)], [lastAt, degree(7), [7, 11, 2].map(degree)]);
  }

  const cut = (g: Kit, end: number): Kit => ({
    tone: (o) => { if (end - o.t > 0.02) g.tone({ ...o, dur: Math.min(o.dur, end - o.t) }); },
    noise: (o) => { if (end - o.t > 0.02) g.noise({ ...o, dur: Math.min(o.dur, end - o.t) }); },
    bell: (t, freq, dur, gain) => { if (end - t > 0.02) g.bell(t, freq, Math.min(dur, end - t), gain); },
  });
  const notes: Note[] = [];
  const add = (at: number, voice: Voice, midi: number, dur: number, gain: number): void => {
    notes.push({ at, play: (g, t) => voice(g, t, midi, dur, gain) });
  };
  let voices = first;
  changes.forEach(([at, root, pcs], k) => {
    const until = changes[k + 1]?.[0] ?? HUSH;
    const dur = until - at;
    if (k > 0) voices = lead(pcs, voices);
    // Fuller the nearer we are to home.
    for (const n of near >= 0.3 || k > 0 ? voices : voices.slice(0, 2)) add(at, warm, n, dur, 0.024 + near * 0.012);
    add(at, cello, wrap(root, 43), dur, 0.05 + near * 0.02);
    if (near >= 0.75 && k > 0) voices.forEach((n, v) => notes.push({ at: at + v * 0.06, play: (g, t) => guitar(cut(g, t - v * 0.06 + dur), t, n + 12, Math.min(dur, 0.6), 0.03) }));
  });

  const home = 72 + tonic;
  const melody = home > 79 ? home - 12 : home;
  cell.forEach(([, up], k) => {
    const midi = melody + (minor && up === 4 ? 3 : up);
    const dur = (begins[k + 1] ?? HUSH) - begins[k]!;
    // Long-ringing colours are damped as the tune moves on, or their tails rub against the next chord.
    notes.push({ at: begins[k]!, play: (g, t) => next.voice(cut(g, t + dur + 0.15), t, midi, dur, 0.12 * (TRIM.get(next.voice) ?? 1)) });
    // Homecoming is sung by more than one: the rondalla or strings under the tune.
    if (homecoming) add(begins[k]!, to === 'cebu' ? violin : tremolo, midi - 12, dur, 0.055);
  });
  // A single bell marks the arrival home.
  if (homecoming) add(lastAt, glass, melody + 12, hold, 0.04);

  return {
    bpm: 15 / STEP,
    steps: Math.round(INTERLUDE_SECS / STEP),
    level: 1.2,
    play(g, step, t, sd) {
      const kit = cut(g, t - step * sd + HUSH);
      for (const n of notes) if (Math.floor(n.at / sd + 1e-6) === step) n.play(kit, t + Math.max(0, n.at - step * sd));
    },
  };
}
