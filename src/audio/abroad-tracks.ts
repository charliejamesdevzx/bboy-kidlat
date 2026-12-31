/** The thirteen performances abroad. Japan, Cebu and the specials are in home-tracks.ts. */
import { accordion, air, boom, cello, flute, frenchHorn, glass, harp, hz, koto, line, oud, pad, piano, show, sing, skin, strings, synth, taiko, trumpets, violin, wood, type Ctx, type Theme, type Voice } from './kit';
import type { ShowId } from '../world/score';
import type { TrackDef } from './types';

// ---- notation --------------------------------------------------------------

const STEP: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const pitch = (name: string): number => STEP[name[0]!]! + (name[1] === '#' ? 1 : name[1] === 'b' ? -1 : 0);
/** `line` with note names: "D5:6 -:2 F#5:8 | ..." */
const mel = (source: string): Theme => line(source.replace(/([A-G][#b]?)(\d)/g, (_, n: string, o: string) => String((Number(o) + 1) * 12 + pitch(n))));

/** Intervals a pad may hold. Ninths and thirteenths stay in the melody, where they cannot grind against a third. */
const SHAPES: Record<string, readonly number[]> = {
  '': [0, 4, 7], '5': [7], m: [0, 3, 7], sus4: [0, 5, 7], add9: [0, 4, 7], madd9: [0, 3, 7],
  '7': [4, 7, 10], maj7: [4, 7, 11], m7: [3, 7, 10], maj9: [4, 7, 11], m9: [3, 7, 10], '9': [4, 7, 10], '13': [4, 10, 14], '7b9': [4, 7, 10],
  '7sus4': [5, 7, 10], m6: [3, 7, 9], 'maj7#11': [4, 7, 11], m7b5: [3, 6, 10],
};
const wrap = (pc: number, floor: number): number => floor + ((((pc - floor) % 12) + 12) % 12);
/** [bass, upper voices...]. The window keeps pads under the melody and the bass above the rumble. */
function chord(name: string): readonly number[] {
  const [, root, shape] = /^([A-G][#b]?)(.*)$/.exec(name)!;
  const pc = pitch(root!);
  return [wrap(pc, 43), ...SHAPES[shape!]!.map((n) => wrap(pc + n, 55))];
}

export interface Sheet {
  /** Per bar, one chord, or two that change on beat three. */
  chords: readonly (readonly (readonly number[])[])[];
  lead: Theme;
  counter: Theme;
}
/** Everything written out, so the tests can read the composition itself. */
export const SHEETS = {} as Record<string, Sheet>;

function sheet(id: string, chords: string, lead: Theme, counter: string): Sheet {
  return (SHEETS[id] = { chords: chords.trim().split(/\s+/).map((bar) => bar.split(',').map(chord)), lead, counter: mel(counter) });
}

interface Part {
  /** Rings out the last chord. */
  voice: Voice;
  home: string;
  hit(c: Ctx): void;
  play(c: Ctx, s: Sheet): void;
  /** Bars with almost nothing in them. */
  hush(c: Ctx, s: Sheet): void;
}

function compose(id: ShowId, s: Sheet, p: Part): TrackDef {
  const here = (c: Ctx): Ctx => {
    const bar = s.chords[c.bar]!;
    return { ...c, chord: bar[c.i >= 8 && bar.length > 1 ? 1 : 0]! };
  };
  return show(id, {
    chords: [chord(p.home)],
    theme: s.lead,
    voice: p.voice,
    hit: (c) => p.hit(here(c)),
    play: (c) => p.play(here(c), s),
    hush: (c) => p.hush(here(c), s),
  });
}

// ---- the band --------------------------------------------------------------

/** Bass with its weight in the harmonics, so a phone speaker still carries the line. */
function low(c: Ctx, midi: number, steps: number, gain = 0.08): void {
  c.g.tone({ t: c.t, freq: hz(midi), dur: c.sd * steps, gain, wave: 'cello', attack: 0.01, release: c.sd * steps * 0.3, filter: { type: 'lowpass', freq: 1100 } });
}
/** A kick pitched high enough to be felt without flooding the bottom. */
const kick = (c: Ctx, gain: number): void => boom(c.g, c.t, gain, 160, 0.15);
const on = (c: Ctx, ...steps: number[]): boolean => steps.includes(c.i);
/** Holds each chord from its change to the next one. */
function halves(c: Ctx, s: Sheet, gain = 0.014, type: OscillatorType = 'triangle', voices?: readonly (readonly (readonly number[])[])[]): void {
  const two = s.chords[c.bar]!.length > 1;
  // One step late: nobody hears it under a slow swell, and the downbeat is crowded.
  if (c.i === 1 || (two && c.i === 9)) pad(c.g, c.t, voices?.[c.bar]![c.i === 9 ? 1 : 0] ?? c.chord.slice(1), c.sd * (two ? 9 : 17), gain, type);
}
/** The same chords for the pads, each voice moving to the nearest octave of its next note. */
const LED = new Map<Sheet, number[][][]>();
function led(s: Sheet): number[][][] {
  let out = LED.get(s);
  if (out) return out;
  let before = [59, 62, 66];
  out = s.chords.map((bar) => bar.map((c) => (before = c.slice(1).map((n, k) => {
    const near = before[k % before.length]!;
    return [n - 12, n, n + 12].filter((m) => m >= 52 && m <= 71).reduce((a, b) => (Math.abs(b - near) < Math.abs(a - near) ? b : a), n);
  }))));
  LED.set(s, out);
  return out;
}
/** The bar before the last hit swells under the tune: bowed chord tones and a rising harp. */
function swell(c: Ctx, s: Sheet, gain = 0.016): void {
  if (c.bar !== s.chords.length - 1) return;
  const bar = led(s)[c.bar]!;
  if (c.i === 1 || c.i === 9) {
    const dur = c.sd * (c.i === 1 ? 8 : 7);
    for (const n of bar[c.i === 9 && bar.length > 1 ? 1 : 0]!) c.g.tone({ t: c.t, freq: hz(n), dur, gain: c.i === 1 ? gain * 0.7 : gain, wave: 'violin', attack: dur * 0.8, release: dur * 0.15, filter: { type: 'lowpass', freq: 2400 } });
  }
  if (c.i % 2 === 0) harp(c.g, c.t, tone(c, c.i >> 1), c.sd * 3, 0.01 + c.i * 0.0012);
}
/** One chord tone by index, wrapping into the next octave. */
const tone = (c: Ctx, k: number): number => {
  const n = c.chord.length - 1;
  return c.chord[1 + (k % n)]! + 12 * Math.floor(k / n);
};
/** A short roll of notes up into a moment. */
function flourish(c: Ctx, voice: Voice, notes: readonly number[], gain: number, apart = 0.5): void {
  notes.forEach((n, k) => voice(c.g, c.t + k * c.sd * apart, n, c.sd * 3, gain));
}

// ---- Dubai: an oud that climbs the tower -----------------------------------

// D hijaz-coloured (D Eb F# G A Bb C).
export const DUBAI = line(
  `62:6 63:2 66:4 67:4 | 69:6 70:2 69:4 66:4 | 67:3 69:3 72:2 70:4 69:4 | 66:4 63:4 62:8 |
   74:6 72:2 70:4 69:4 | 70:3 69:3 67:2 66:8 | 69:4 74:4 75:4 74:4 | 72:2 70:2 69:2 66:2 74:8`,
);

const dubaiSheet = sheet(
  'dubai',
  // Bare fifths where the oud leans a half step on the tonic: that lean is the mode's own colour.
  'D5 D Gm D5 D,Gm Eb,D Bbmaj7 Cm7,D D5 Gm Eb Cm7,Eb',
  [...DUBAI.slice(0, 6), ...mel(
    `D5:6 F5:2 A5:8 | G5:6 Eb5:2 F#5:4 D5:4 |
     D5:6 Eb5:2 F#5:4 G5:4 | G5:6 A5:2 Bb5:4 D6:4 | Bb5:4 A5:2 G5:2 Bb5:4 Eb6:4 |
     D5:1 Eb5:1 F#5:1 G5:1 A5:1 Bb5:1 C6:1 D6:1 Eb6:4 -:4`,
  )],
  `-:16 | -:8 F#4:2 G4:2 A4:4 | Bb4:8 D5:8 | -:8 A4:4 F#4:4 |
   F#4:8 G4:8 | G4:8 A4:8 | Bb4:8 D5:8 | Eb5:8 A4:8 |
   A4:8 D5:8 | D5:8 G5:8 | G5:8 Bb5:8 | G4:8 Bb4:4 -:4`,
);

const dubai = compose('dubai', dubaiSheet, {
  home: 'D',
  voice: violin,
  hit(c) {
    taiko(c.g, c.t, 0.3);
    air(c.g, c.t, 0.05, 1.4, 4500);
  },
  hush(c, s) {
    // The oud alone over an open fifth.
    sing(c, s.lead, oud, 0.34);
    if (c.i === 0) pad(c.g, c.t, [50, 57], c.sd * 17, 0.05);
  },
  play(c, s) {
    const b = c.bar;
    if (b < 4) {
      sing(c, s.lead, oud, 0.17);
      sing(c, s.counter, frenchHorn, 0.04);
    } else if (b < 6) {
      // Strings lift the theme an octave; the oud stays where it was.
      sing(c, s.lead, violin, 0.1, 12);
      sing(c, s.lead, oud, 0.07);
      sing(c, s.counter, cello, 0.045);
    } else if (b < 8) {
      sing(c, s.lead, violin, 0.11);
      sing(c, s.counter, frenchHorn, 0.04);
      if (c.i % 4 === 2) oud(c.g, c.t, tone(c, (c.i >> 2) + 1), c.sd * 3, 0.035);
    } else {
      sing(c, s.lead, violin, b === 11 ? 0.07 : 0.1);
      sing(c, s.lead, b === 11 ? oud : trumpets, 0.06, -12);
      sing(c, s.counter, frenchHorn, 0.035);
    }
    halves(c, s, b >= 8 ? 0.018 : 0.013, 'sawtooth', led(s));
    swell(c, s);
    // Frame drums, after the spire has been found. One breath of silence before the crown.
    if (b >= 2 && b !== 6 && b !== 7 && !(b === 11 && c.i >= 12)) {
      if (on(c, 0, 8)) kick(c, 0.24);
      if (b >= 4 && on(c, 3, 14)) kick(c, 0.1);
      if (on(c, 4, 12)) skin(c.g, c.t, 0.09, 1900, 0.09);
      if (b >= 4 && on(c, 2, 6, 10)) skin(c.g, c.t, 0.045, 3600, 0.04);
    }
    if (on(c, 0)) low(c, c.chord[0]!, b >= 8 ? 6 : 14);
    if (b >= 8 && on(c, 6, 10)) low(c, c.chord[0]! + (c.i === 6 ? 7 : 0), 3, 0.065);
    // Twin columns, floor by floor.
    if (b === 9 && c.i % 4 === 2) glass(c.g, c.t, tone(c, 3 + (c.i >> 2)), c.sd * 3, 0.03);
  },
});

// ---- Sydney: strings in threes and twos, gold water at the bridge ----------

export const SYDNEY = line(
  `74:6 78:2 81:8 | 79:4 78:2 76:2 74:8 | 76:6 79:2 83:8 | 81:12 -:4 |
   78:4 81:4 86:8 | 85:4 83:2 81:2 79:8 | 78:4 79:4 81:4 83:4 | 85:8 86:8`,
);

const sydneySheet = sheet(
  'sydney',
  'D G Em7 A D G Em7 Bm G Em7,A7 D Bm,G Em7,F#m7 G,A7',
  [...SYDNEY.slice(0, 7), ...mel(
    `B5:12 A5:4 | G5:8 F#5:4 B5:4 | E5:8 G5:4 A5:4 |
     F#5:6 A5:2 D6:8 | D6:6 B5:2 D6:4 G6:4 | E6:6 D6:2 C#6:4 A5:4 | B5:4 D6:4 E6:4 C#6:4`,
  )],
  `-:16 | -:8 B4:4 D5:4 | -:8 G4:4 B4:4 | -:4 C#5:4 E5:4 C#5:4 |
   F#4:8 A4:8 | B4:8 D5:8 | G4:8 B4:4 D5:4 |
   D5:8 F#5:8 | D5:4 B4:4 D5:8 | B4:8 C#5:8 |
   A4:8 D5:8 | F#5:8 D5:8 | G5:8 E5:8 | G5:8 E5:4 G5:4`,
);

const sydney = compose('sydney', sydneySheet, {
  home: 'D',
  voice: violin,
  hit(c) {
    air(c.g, c.t, 0.06, 1.1, 5000);
    if (c.e >= 0.9) kick(c, 0.2);
  },
  hush(c, s) {
    // Two sparks far apart, calling.
    sing(c, s.lead, violin, 0.26);
    if (c.i === 0) pad(c.g, c.t, c.chord.slice(1), c.sd * 17, 0.05);
  },
  play(c, s) {
    const b = c.bar;
    const falls = b >= 7 && b <= 9;
    sing(c, s.lead, b >= 10 ? trumpets : violin, b >= 10 ? 0.085 : 0.11);
    if (b >= 11) sing(c, s.lead, violin, 0.045);
    sing(c, s.counter, falls ? cello : frenchHorn, 0.042);
    if (falls) {
      // The waterfall: nothing keeps time, only long chords and drops of light falling.
      halves(c, s, 0.022, 'sawtooth', led(s));
      if (c.i % 2 === 0) harp(c.g, c.t, tone(c, 8 - (c.i >> 1)), c.sd * 4, 0.028);
      if (on(c, 0)) low(c, c.chord[0]!, 15, 0.07);
      return;
    }
    halves(c, s, 0.012, 'triangle', led(s));
    swell(c, s);
    // String engine, three plus three plus two, and held back for the last breath.
    if (on(c, 0, 3, 6, 8, 11, 14) && !(b === 13 && c.i > 8)) {
      for (const k of on(c, 0, 8) ? [0, 2] : [1]) strings(c.g, c.t, tone(c, k), c.sd * 1.5, 0.026);
    }
    if (b >= 2 && on(c, 0, 8)) kick(c, 0.22);
    if (b >= 4 && on(c, 4, 12)) skin(c.g, c.t, 0.11, 2100, 0.09);
    if (b >= 4 && c.i % 4 === 2) air(c.g, c.t, 0.024, 0.03, 8000);
    if (on(c, 0, 6, 8, 14)) low(c, c.chord[0]! + (c.i === 14 ? 7 : 0), c.i % 8 ? 2 : 5);
    // Glitter on the water.
    if (c.e >= 0.65 && c.i % 4 === 3) synth(c.g, c.t, tone(c, 6 + (c.i >> 2)), c.sd * 0.7, 0.013);
    // Sails open.
    if (b === 6 && c.i === 12) flourish(c, glass, [83, 86, 90, 93], 0.025, 1);
  },
});

// ---- Paris: a felt piano with a waltz inside each beat ---------------------

export const PARIS = line(
  `76:6 74:2 72:4 69:4 | 71:6 72:2 74:8 | 79:6 77:2 76:4 72:4 | 71:4 68:4 71:8 |
   81:6 79:2 77:4 74:4 | 76:8 72:4 76:4 | 77:4 76:4 74:4 71:4 | 72:4 71:4 69:8`,
);

const parisSheet = sheet(
  'paris',
  'Am G C E7 Dm7 Am Fmaj7 Dm7,G7 Cmaj7,F Bm7b5,E7',
  [...PARIS.slice(0, 6), ...mel(
    `A5:8 G5:4 C5:4 |
     F5:6 A5:2 D6:4 B5:4 | G5:6 E5:2 A5:4 C6:4 | D6:4 F5:2 A5:2 B5:4 G#5:4`,
  )],
  `-:16 | -:8 G4:4 B4:4 | E4:8 G4:8 | E4:8 D4:8 |
   F4:8 A4:8 | A4:8 G4:8 | E4:8 G4:4 A4:4 |
   A4:8 B4:4 D5:4 | E5:8 C5:4 F5:4 | D5:8 D5:4 E5:4`,
);

/** The second and third steps of a waltz, squeezed into one beat of four. */
function lilt(c: Ctx, gain: number): void {
  if (c.i % 4 !== 0) return;
  for (let k = 1; k < 3; k++) piano(c.g, c.t + (k * c.sd * 4) / 3, c.chord[1 + ((k + (c.i >> 2)) % 3)]!, c.sd, gain);
}

const paris = compose('paris', parisSheet, {
  home: 'Am',
  voice: violin,
  hit(c) {
    c.g.bell(c.t, hz(c.chord[1]! + 24), 1.6, 0.045);
  },
  hush(c, s) {
    // Piano alone, asleep and breathing.
    sing(c, s.lead, piano, 0.3);
    if (c.i === 0) piano(c.g, c.t, c.chord[0]! + 12, c.sd * 14, 0.14);
    if (c.i === 8) piano(c.g, c.t, c.chord[2]!, c.sd * 8, 0.1);
  },
  play(c, s) {
    const b = c.bar;
    if (b < 4) {
      sing(c, s.lead, piano, 0.17);
      sing(c, s.counter, cello, 0.04);
    } else if (b < 6) {
      // Roses: the strings take the song, the piano keeps the dance.
      sing(c, s.lead, violin, 0.11);
      sing(c, s.counter, cello, 0.045);
    } else if (b === 6) {
      sing(c, s.lead, flute, 0.16);
      sing(c, s.counter, cello, 0.06);
    } else {
      sing(c, s.lead, b === 7 ? accordion : violin, 0.11);
      if (b >= 8) sing(c, s.lead, harp, 0.05, 12);
      sing(c, s.counter, b === 7 ? cello : frenchHorn, 0.042);
      halves(c, s, 0.013, 'sawtooth', led(s));
    }
    swell(c, s);
    if (b >= 1 && b !== 6) lilt(c, b >= 7 ? 0.04 : 0.03);
    if (on(c, 0)) low(c, c.chord[0]!, s.chords[b]!.length > 1 ? 7 : 13, b === 6 ? 0.055 : 0.075);
    if (on(c, 8) && s.chords[b]!.length > 1) low(c, c.chord[0]!, 7, 0.075);
    if (b >= 8 && on(c, 0, 8)) kick(c, 0.16);
    // The two comets close their heart.
    if (b === 7 && c.i === 8) flourish(c, glass, [86, 89, 93], 0.03, 1.3);
  },
});

// ---- Hong Kong: the dragon owns the tune from bar eight --------------------

const hongkongSheet = sheet(
  'hongkong',
  'G Em C D G C,D Am7 B7 Em C,D Am,Bm C,A7 Em,C Am7,D7',
  mel(
    `D5:3 D5:3 E5:2 G5:4 A5:4 | B5:6 A5:2 G5:4 E5:4 | E5:3 E5:3 G5:2 A5:4 G5:4 | F#5:6 E5:2 D5:4 -:4 |
     D5:3 D5:3 E5:2 G5:4 B5:4 | C6:4 B5:2 A5:2 G5:2 A5:2 F#5:4 | A5:8 G5:4 E5:4 | F#5:4 G5:2 A5:2 B5:8 |
     E5:4 B5:6 A5:2 G5:4 | E5:2 G5:2 A5:4 B5:2 A5:2 D6:4 | C6:6 B5:2 D6:4 B5:4 | E6:6 D6:2 C#6:4 E6:4 |
     B5:3 B5:3 D6:2 E6:4 G6:4 | E6:4 C6:2 A5:2 D6:4 E6:2 F#6:2`,
  ),
  `-:16 | -:8 G4:2 A4:2 B4:4 | -:16 | -:8 A4:2 B4:2 D5:4 |
   B4:8 D5:8 | E5:8 D5:8 | C5:8 C5:8 | D#5:8 F#5:8 |
   G4:8 B4:8 | C5:8 D5:8 | E5:8 D5:8 | G4:8 A4:4 C#5:4 |
   G5:8 G5:8 | C5:8 F#4:4 A4:4`,
);

const hongkong = compose('hongkong', hongkongSheet, {
  home: 'G',
  voice: trumpets,
  hit(c) {
    // Gong.
    c.g.bell(c.t, hz(55), 1.6, 0.06);
    air(c.g, c.t, 0.05, 0.8, 4000);
  },
  hush(c, s) {
    // Lanterns, lights down.
    sing(c, s.lead, koto, 0.3);
    if (c.i === 0) pad(c.g, c.t, c.chord.slice(1), c.sd * 17, 0.045);
  },
  play(c, s) {
    const b = c.bar;
    if (b < 6) {
      sing(c, s.lead, koto, 0.17);
      if (b >= 4) sing(c, s.lead, violin, 0.05);
      sing(c, s.counter, frenchHorn, 0.042);
      if (c.i % 4 === 2) koto(c.g, c.t, tone(c, 1 + (c.i >> 2)), c.sd * 2, 0.028);
    } else if (b < 8) {
      sing(c, s.lead, flute, 0.15);
      sing(c, s.counter, cello, 0.045);
      halves(c, s, 0.018, 'triangle', led(s));
      // Something is coming under the water.
      if (b === 7 && c.i === 4) for (let k = 0; k < 4; k++) boom(c.g, c.t + k * c.sd * 3, 0.1 + k * 0.05, 130, 0.14);
      if (on(c, 0)) low(c, c.chord[0]!, 14, 0.065);
      return;
    } else {
      // The dragon's theme.
      sing(c, s.lead, trumpets, 0.1);
      sing(c, s.lead, violin, 0.04, b >= 12 ? -12 : 0);
      sing(c, s.counter, frenchHorn, 0.042);
      if (c.i % 2 === 0 && !on(c, 0, 8)) strings(c.g, c.t, tone(c, [0, 1, 2, 1][(c.i >> 1) % 4]!), c.sd * 1.2, 0.018);
    }
    halves(c, s, 0.011, 'triangle', led(s));
    swell(c, s);
    // Festive drum: a long-short-short figure, answered by wood.
    if (b >= 1) {
      if (on(c, 0, 8)) kick(c, b >= 8 ? 0.26 : 0.17);
      if (b >= 4 && on(c, 3, 10)) kick(c, 0.11);
      if (on(c, 4, 12) || (b >= 8 && on(c, 14, 15))) skin(c.g, c.t, b >= 8 ? 0.1 : 0.06, 1200, 0.09);
      if (b >= 2 && c.i % 4 === 2) wood(c.g, c.t, 0.035, c.i % 8 === 2 ? 900 : 1300);
    }
    if (on(c, 0, 6, 8, 14)) low(c, c.chord[0]! + (c.i === 6 ? 7 : c.i === 14 ? 12 : 0), c.i % 8 ? 2 : 5);
    // Lucky pair, then the pearl.
    if (b === 5 && c.i === 2) flourish(c, koto, [79, 83, 86, 91], 0.05);
    if (b === 12 && c.i === 2) flourish(c, koto, [76, 79, 83, 86, 88], 0.05);
  },
});

// ---- Rio: batucada, a flute in the dark, then everything up a tone ---------

export const RIO = line(
  `79:3 76:3 79:2 -:2 81:2 79:4 | 77:3 74:3 77:2 -:2 79:2 77:4 | 76:3 72:3 76:2 79:3 81:3 83:2 | 84:6 79:2 -:8 |
   84:2 84:2 83:3 81:3 79:6 | 81:2 81:2 79:3 77:3 74:6 | 76:3 79:3 84:2 83:2 81:2 79:2 83:2 | 84:8 -:8`,
);

const rioSheet = sheet(
  'rio',
  'C Dm7 C,G7 C Fmaj7 Dm7 C,G7 C,E7 Am7 Fmaj7 Dm7,G7 D Em7 D,Bm7 G A7',
  [...RIO.slice(0, 7), ...mel(
    `C6:6 -:2 B5:4 G#5:4 |
     E5:6 A5:2 C6:8 | A5:6 G5:2 E5:8 | F5:4 A5:4 B5:4 D6:4 |
     A5:3 F#5:3 A5:2 -:2 B5:2 A5:4 | G5:3 E5:3 G5:2 -:2 A5:2 G5:4 | F#5:3 D5:3 F#5:2 A5:3 B5:3 C#6:2 | D6:4 B5:2 D6:2 -:2 B5:2 G5:4 |
     -:12 A5:2 C#6:2`,
  )],
  `-:16 | -:16 | -:16 | -:8 E5:2 D5:2 C5:4 |
   A4:8 C5:8 | F4:8 A4:8 | G4:8 B4:8 | E5:8 D5:8 |
   C5:8 E5:8 | C5:8 A4:8 | A4:8 D5:8 |
   F#4:4 A4:4 D5:8 | G4:8 B4:8 | A4:8 D5:8 | B4:8 D5:8 | -:16`,
);

const rio = compose('rio', rioSheet, {
  home: 'D',
  voice: trumpets,
  hit(c) {
    air(c.g, c.t, 0.05, 0.7, 4500);
    // Whistle, only at the top.
    if (c.e >= 0.95) c.g.tone({ t: c.t, freq: 2350, dur: 0.3, gain: 0.03, release: 0.04, chop: 24 });
  },
  hush(c, s) {
    sing(c, s.lead, flute, 0.3);
    if (c.i === 0) pad(c.g, c.t, c.chord.slice(1), c.sd * 17, 0.05);
  },
  play(c, s) {
    const b = c.bar;
    const night = b >= 8 && b <= 10;
    if (night) {
      sing(c, s.lead, flute, 0.17);
      sing(c, s.counter, cello, 0.05);
      halves(c, s, 0.016, 'triangle', led(s));
      // Only the shaker and a soft heart while the queen rises.
      if (c.i % 2 === 0) skin(c.g, c.t, c.i % 4 ? 0.025 : 0.012, 5200, 0.04);
      if (on(c, 0)) low(c, c.chord[0]!, 6, 0.065);
      if (on(c, 8)) low(c, c.chord[0]! + 7, 6, 0.05);
      if (b === 10 && c.i >= 10) skin(c.g, c.t, 0.02 + (c.i - 9) * 0.01, 2600, 0.04);
      return;
    }
    sing(c, s.lead, trumpets, 0.095);
    if (b >= 4) sing(c, s.lead, flute, 0.035);
    if (b >= 11) sing(c, s.lead, violin, 0.03, -12);
    sing(c, s.counter, frenchHorn, 0.038);
    // The batucada had no harmony under it: a soft bed, so the last tone-up is felt.
    halves(c, s, b >= 11 ? 0.011 : 0.007, 'triangle', led(s));
    swell(c, s);
    // Surdo: muted on one, open on two.
    if (on(c, 0, 8)) kick(c, 0.08);
    if (on(c, 4, 12)) boom(c.g, c.t, 0.24, 140, 0.26);
    // Pandeiro and shaker: the accent sits just before each beat.
    skin(c.g, c.t, [0.024, 0.011, 0.016, 0.034][c.i % 4]!, 5000, 0.035);
    // Tamborim.
    if (b >= 2 && on(c, 0, 3, 6, 10, 13)) wood(c.g, c.t, 0.04, 1500);
    // Partido alto on the little guitar.
    if (on(c, 2, 5, 9, 11, 14)) for (const n of c.chord.slice(1, 3)) koto(c.g, c.t, n + 12, c.sd, 0.022);
    if (on(c, 0, 3, 6, 8, 11, 14)) low(c, c.chord[0]! + (on(c, 6, 14) ? 7 : 0), on(c, 3, 11) ? 1.5 : 2.5, on(c, 3, 11) ? 0.045 : 0.075);
    // Drums answer in the gap the melody leaves, and take over before the crown.
    if (b === 3 && c.i >= 12) skin(c.g, c.t, 0.08, 900, 0.08);
    if (b === 15) {
      if (on(c, 2, 6, 7, 10, 11)) boom(c.g, c.t, 0.18, 190, 0.12);
      if (c.i >= 12) skin(c.g, c.t, 0.05 + (c.i - 11) * 0.02, 1200, 0.07);
    }
  },
});

// ---- London: a clock, twelve rising strikes, then the crown ----------------

const londonSheet = sheet(
  'london',
  'Gm Gm Eb D7 Gm Eb,F Bb Gm,C Eb,F Cm7,D7',
  mel(
    `G5:2 D5:2 G5:2 D5:2 Bb5:2 D5:2 A5:2 D5:2 | G4:8 D5:8 | Eb5:12 D5:4 | F#5:4 A5:4 C6:4 D6:4 |
     G5:6 D5:2 Bb5:8 | G5:4 Bb5:4 A5:4 C6:4 | D5:4 F5:4 Bb5:6 A5:2 | Bb5:6 G5:2 E5:4 G5:4 |
     Bb5:4 C6:2 D6:2 Eb6:8 | Eb6:4 D6:4 C6:4 F#5:2 A5:2`,
  ),
  `-:16 | -:16 | G4:8 Bb4:8 | A4:8 C5:8 |
   Bb4:8 D5:8 | Bb4:8 C5:8 | F4:8 D5:8 | D5:8 C5:8 |
   G4:8 A4:8 | G4:8 A4:4 C5:4`,
);
/** One toll for each hour, climbing: a clock of our own, not anybody's chime. */
const HOURS = [67, 69, 70, 72, 74, 75, 78, 79, 81, 82, 84, 86];

const london = compose('london', londonSheet, {
  home: 'Gm',
  voice: trumpets,
  hit(c) {
    c.g.bell(c.t, hz(c.bar === 4 ? 55 : c.chord[1]!), c.bar === 4 ? 2.6 : 1.4, c.bar === 4 ? 0.14 : 0.045);
    if (c.bar === 4) air(c.g, c.t, 0.09, 1.6, 3500);
  },
  hush(c, s) {
    // The clock and a distant line.
    if (c.i % 2 === 0) wood(c.g, c.t, c.i % 8 === 0 ? 0.2 : 0.11, c.i % 4 ? 1600 : 2100);
    sing(c, s.lead, glass, 0.18);
    if (c.i === 0) pad(c.g, c.t, [55, 62], c.sd * 17, 0.038);
    if (c.bar === 1 && c.i % 4 === 0) c.g.bell(c.t, hz(HOURS[c.i >> 2]!), c.sd * 6, 0.2);
  },
  play(c, s) {
    const b = c.bar;
    if (b < 4) {
      if (c.i % 2 === 0) wood(c.g, c.t, c.i % 8 === 0 ? 0.12 : 0.05, c.i % 4 ? 1600 : 2100);
      // Hours five to twelve; one to four fall in the hush before.
      if (c.i % 4 === 0 && b >= 2) c.g.bell(c.t, hz(HOURS[(b - 1) * 4 + (c.i >> 2)]!), c.sd * 6, 0.1 + (b - 2) * 0.05);
      sing(c, s.lead, frenchHorn, 0.14);
      sing(c, s.counter, cello, 0.055);
      if (on(c, 0)) low(c, c.chord[0]!, 15, 0.06);
      return;
    }
    const river = b === 6 || b === 7;
    sing(c, s.lead, river ? violin : trumpets, river ? 0.11 : 0.1);
    if (b >= 8) sing(c, s.lead, violin, 0.04);
    sing(c, s.counter, river ? cello : frenchHorn, 0.045);
    halves(c, s, 0.015, 'sawtooth');
    if (c.i % 2 === 0) wood(c.g, c.t, 0.028, c.i % 4 ? 1600 : 2100);
    if (on(c, 0, 7, 8)) kick(c, river ? 0.12 : 0.23);
    if (on(c, 4, 12)) skin(c.g, c.t, river ? 0.06 : 0.11, 1500, 0.12);
    if (on(c, 0, 4, 8, 12)) low(c, c.chord[0]! + (c.i === 4 ? 7 : c.i === 12 ? 12 : 0), 3);
    // Two wheels turning against each other.
    if (b >= 8 && c.i % 2 === 1) glass(c.g, c.t, tone(c, c.i % 4 === 1 ? 3 + (c.i >> 2) : 6 - (c.i >> 2)), c.sd * 2, 0.022);
  },
});

// ---- New York: sevenths, a walking bass and two sides arguing ---------------

const newyorkSheet = sheet(
  'newyork',
  'Bbmaj7 G7 Cm9 F13 Bbmaj7 Eb9,Ab13 Dm7,G7b9 Ebmaj7 Dm7 Cm9,F7sus4 Bb G7 Ebmaj7 Cm7,B9',
  mel(
    `-:2 Bb4:2 D5:3 E5:1 F5:6 -:2 | -:2 B4:2 D5:3 E5:1 F5:4 G5:4 | -:2 C5:2 Eb5:3 F#5:1 G5:6 -:2 | A5:3 G5:3 Eb5:2 D5:4 -:4 |
     F5:3 A5:3 C6:2 D6:4 C6:4 | Bb5:3 G5:3 F5:2 Gb5:4 C6:4 | A5:6 F5:2 Ab5:4 B5:4 | G5:8 Bb5:6 D6:2 |
     C6:6 A5:2 F5:8 | D5:4 Eb5:4 G5:4 Bb5:4 | Bb5:2 -:1 A5:1 Bb5:2 D6:2 -:2 C6:2 Bb5:4 | B5:3 G5:3 B5:2 D6:3 F6:3 E6:2 |
     D6:6 C6:2 Bb5:4 G5:3 -:1 | C6:4 Eb6:4 D#6:4 C#6:4`,
  ),
  `-:16 | -:16 | -:8 -:4 Bb4:4 | -:8 A4:2 C5:2 Eb5:4 |
   D5:8 A4:8 | Db5:8 C5:8 | C5:8 B4:8 | Bb4:8 D5:8 |
   A4:8 C5:8 | Bb4:8 C5:8 | -:4 F5:2 -:6 D5:2 F5:2 | -:12 G4:2 B4:2 |
   Bb4:8 D5:8 | Eb5:8 A4:8`,
);

const newyork = compose('newyork', newyorkSheet, {
  home: 'Bbmaj7',
  voice: trumpets,
  hit(c) {
    air(c.g, c.t, 0.07, 0.9, 5000);
  },
  hush(c, s) {
    sing(c, s.lead, trumpets, 0.2);
    if (c.i === 0) pad(c.g, c.t, c.chord.slice(1), c.sd * 17, 0.045);
  },
  play(c, s) {
    const b = c.bar;
    const lamp = b === 7 || b === 8;
    sing(c, s.lead, lamp ? frenchHorn : trumpets, lamp ? 0.14 : 0.095);
    if (b >= 10) sing(c, s.lead, violin, 0.04);
    sing(c, s.counter, lamp ? cello : frenchHorn, 0.042);
    // Walking bass: root, third, fifth, then a half step into whatever comes next.
    if (c.i % 4 === 0) {
      const root = c.chord[0]!;
      const next = (s.chords[b + 1] ?? s.chords[0]!)[0]![0]!;
      const third = wrap(c.chord[1]!, root);
      low(c, [root, third, root + 7, next + (next > root ? -1 : 1)][c.i >> 2]!, 3.6, 0.08);
    }
    if (lamp) {
      halves(c, s, 0.018);
      if (c.i % 4 === 2) skin(c.g, c.t, 0.025, 6000, 0.05);
      return;
    }
    // Swung ride.
    if (c.i % 4 === 0) air(c.g, c.t, 0.035, 0.09, 8000);
    if (c.i % 8 === 4) air(c.g, c.t + c.sd * 2.7, 0.028, 0.06, 8000);
    if (on(c, 0, 10)) kick(c, 0.22);
    if (on(c, 4, 12)) skin(c.g, c.t, b >= 4 ? 0.12 : 0.07, 2300, 0.08);
    if (b === 11 && c.i >= 13) skin(c.g, c.t, 0.07, 1400, 0.07);
    // Band stabs, leaning three plus three plus two.
    if (b >= 2 && on(c, 6, 14) && !(b >= 12 && c.i === 14)) for (const n of c.chord.slice(1)) trumpets(c.g, c.t, n, c.sd * 1.4, 0.022);
    // Seven rays, one after another.
    if (b === 8 && c.i === 2) flourish(c, glass, [74, 77, 81, 84, 86, 89, 93], 0.028, 0.8);
  },
});

// ---- Singapore: a precise hook that ends in the major -----------------------

const singaporeSheet = sheet(
  'singapore',
  'Em7 Cmaj7 Am9 Bm7 Em C G,D Cmaj7 Am7 D G C,B7 C#m7 Amaj7,B7sus4',
  mel(
    `B5:2 E5:1 F#5:1 -:2 G5:2 F#5:4 D5:4 | B5:2 E5:1 F#5:1 -:2 G5:2 A5:4 B5:4 | C6:2 E5:1 G5:1 -:2 B5:2 A5:8 | F#5:6 D5:2 A5:4 -:4 |
     B5:4 G5:2 E5:2 D6:6 B5:2 | C6:4 B5:2 G5:2 E5:8 | D5:4 G5:4 A5:4 F#5:4 | E5:8 B5:8 |
     C6:6 B5:2 A5:4 E5:4 | D6:6 C6:2 A5:4 F#5:4 | B5:6 D6:2 G6:8 | E6:4 C6:4 D#6:4 B5:4 |
     E6:2 B5:1 C#6:1 -:2 E6:2 D#6:4 G#5:4 | C#6:4 E6:4 E6:4 F#6:4`,
  ),
  `-:16 | -:16 | -:16 | -:8 -:4 B4:2 D5:2 |
   G4:8 B4:8 | G4:8 C5:8 | B4:8 A4:8 | G4:8 E5:8 |
   E5:8 C5:8 | A4:8 D5:8 | B4:8 D5:8 | E5:8 D#5:8 |
   E5:8 B4:8 | C#5:8 A4:4 B4:4`,
);

const singapore = compose('singapore', singaporeSheet, {
  home: 'E',
  voice: violin,
  hit(c) {
    c.g.bell(c.t, hz(c.chord[1]! + 24), 1.2, 0.035);
  },
  hush(c, s) {
    sing(c, s.lead, glass, 0.3);
    if (c.i === 0) pad(c.g, c.t, c.chord.slice(1), c.sd * 17, 0.05);
  },
  play(c, s) {
    const b = c.bar;
    const calm = b === 7;
    const lion = b >= 8;
    sing(c, s.lead, lion ? violin : synth, lion ? 0.105 : 0.075);
    if (b >= 10) sing(c, s.lead, synth, 0.028);
    sing(c, s.counter, lion ? frenchHorn : cello, 0.045);
    halves(c, s, b >= 4 ? 0.016 : 0.012, 'sawtooth');
    // Sixteenths like clockwork, turning round at the half bar.
    if (!calm) synth(c.g, c.t, tone(c, [0, 2, 1, 3, 2, 4, 3, 5][c.i < 8 ? c.i : 15 - c.i]!), c.sd * 0.6, 0.011);
    if (on(c, 0, 10)) low(c, c.chord[0]!, c.i ? 4 : 8);
    if (calm) return;
    if (b >= 2 && c.i % 4 === 0) kick(c, b >= 4 ? 0.19 : 0.09);
    if (b >= 4 && on(c, 4, 12)) skin(c.g, c.t, 0.09, 1900, 0.07);
    if (c.e >= 0.55 && c.i % 4 === 2) air(c.g, c.t, 0.035, 0.035, 8500);
    // The roar.
    if (b === 11 && c.i === 2) flourish(c, trumpets, [60, 64, 67, 72], 0.04, 0.4);
  },
});

// ---- Seoul: a piano dreaming over breathing synths --------------------------

const seoulSheet = sheet(
  'seoul',
  'Fmaj7 Em7 Dm9 G13 Fmaj7 E7,Am7 Am9 Abmaj7 Am7 Fmaj7 Dm7 G7sus4,G7',
  mel(
    `-:2 E5:2 G5:3 C6:3 B5:6 | -:2 D5:2 G5:3 B5:3 G5:6 | -:2 F5:2 A5:3 C6:3 E6:6 | D6:6 B5:2 G5:4 -:4 |
     A5:3 C6:3 E6:2 D6:4 C6:4 | B5:3 G#5:3 E5:2 C6:4 B5:4 | E5:8 B5:4 A5:4 | C5:4 D5:4 G5:8 |
     E5:3 A5:3 C6:2 E6:8 | A5:3 C6:3 F6:2 E6:4 C6:4 | F6:4 E6:2 D6:2 A5:4 C6:4 | D6:4 C6:4 B5:4 D6:4`,
  ),
  `-:16 | -:16 | -:16 | -:8 -:2 D5:2 F5:4 |
   -:8 -:2 A4:2 C5:4 | -:8 -:2 C5:2 E5:4 | C5:8 E5:8 | C5:8 Eb5:8 |
   C5:8 E5:8 | C5:8 A4:8 | A4:8 F5:8 | F5:8 D5:8`,
);

const seoul = compose('seoul', seoulSheet, {
  home: 'Cadd9',
  voice: piano,
  hit(c) {
    air(c.g, c.t, 0.045, 1, 5500);
    c.g.bell(c.t, hz(c.chord[1]! + 24), 1.4, 0.03);
  },
  hush(c, s) {
    sing(c, s.lead, piano, 0.22);
    if (c.i === 0) pad(c.g, c.t, c.chord.slice(1), c.sd * 17, 0.03);
  },
  play(c, s) {
    const b = c.bar;
    const stars = b === 6 || b === 7;
    sing(c, s.lead, piano, 0.17);
    if (b >= 8) sing(c, s.lead, synth, 0.028);
    if (b >= 10) sing(c, s.lead, violin, 0.04);
    sing(c, s.counter, b >= 8 ? frenchHorn : glass, b >= 8 ? 0.04 : 0.028);
    // Pads breathe in after each beat.
    if (!stars && c.i % 4 === 1) for (const n of c.chord.slice(1)) c.g.tone({ t: c.t, freq: hz(n), dur: c.sd * 3, gain: 0.012, type: 'sawtooth', attack: c.sd * 1.5, filter: { type: 'lowpass', freq: 1500 } });
    if (stars) {
      halves(c, s, 0.02);
      if (on(c, 0)) low(c, c.chord[0]!, 15, 0.055);
      return;
    }
    if (b >= 2 && on(c, 0, 8)) kick(c, b >= 4 ? 0.2 : 0.1);
    if (b >= 4 && on(c, 4, 12)) skin(c.g, c.t, 0.085, 1700, 0.11);
    if (c.e >= 0.7 && c.i % 4 === 2) air(c.g, c.t, 0.035);
    if (on(c, 0, 6, 10)) low(c, c.chord[0]! + (c.i === 10 ? 12 : 0), c.i ? 2.5 : 5, c.i ? 0.055 : 0.08);
    // Magpies.
    if (b === 8 && c.i === 10) flourish(c, glass, [88, 84, 91, 88], 0.022, 1);
  },
});

// ---- Montreal: slow harmony that changes colour like the sky ----------------

const montrealSheet = sheet(
  'montreal',
  'Dmaj9 Bm9 Gmaj7#11 A7sus4 Bbmaj7 C,D Em9 Gm6 Dmaj7 G,A7',
  mel(
    `F#5:4 A5:4 C#6:8 | B5:4 D6:4 F#5:8 | A5:4 B5:4 C#6:8 | B5:12 A5:4 |
     D6:6 C6:2 A5:8 | E6:6 C6:2 A5:4 F#5:4 | E5:8 F#5:8 | G5:8 Bb5:4 E5:4 |
     F#5:4 A5:4 E6:8 | D6:4 B5:4 C#6:4 E6:4`,
  ),
  `-:16 | D5:16 | B4:8 D5:8 | D5:8 E5:8 |
   F4:8 A4:4 C5:4 | G4:8 A4:8 | G4:8 B4:8 | Bb4:8 D5:8 |
   A4:8 C#5:8 | B4:8 G4:4 A4:4`,
);

const montreal = compose('montreal', montrealSheet, {
  home: 'D',
  voice: frenchHorn,
  hit(c) {
    air(c.g, c.t, 0.06, 2, 3800);
    c.g.bell(c.t, hz(c.chord[2]! + 12), 2.4, 0.04);
  },
  hush(c, s) {
    sing(c, s.lead, frenchHorn, 0.2);
    sing(c, s.counter, cello, 0.055);
    if (c.i === 0) pad(c.g, c.t, c.chord.slice(1), c.sd * 19, 0.026);
  },
  play(c, s) {
    const b = c.bar;
    const bright = c.e >= 0.6;
    sing(c, s.lead, bright ? violin : frenchHorn, bright ? 0.11 : 0.15);
    if (bright) sing(c, s.lead, frenchHorn, 0.06, -12);
    sing(c, s.counter, cello, 0.055);
    halves(c, s, bright ? 0.02 : 0.016, bright ? 'sawtooth' : 'triangle');
    if (on(c, 0)) low(c, c.chord[0]!, bright ? 9 : 15, 0.07);
    // A slow shimmer in sixes, drifting against the bar.
    if ((b * 16 + c.i) % 6 === 3) glass(c.g, c.t, tone(c, 3 + ((b + c.i) % 3)), c.sd * 5, 0.022);
    if (!bright) return;
    if (on(c, 8)) low(c, c.chord[0]! + 7, 6, 0.06);
    if (on(c, 0, 10)) boom(c.g, c.t, 0.26, 130, 0.35);
    if (b >= 8 && on(c, 4, 12)) skin(c.g, c.t, 0.085, 1300, 0.2);
    // Paint thrown at the sky.
    if ((b === 4 || b === 8) && c.i === 2) flourish(c, harp, [74, 77, 81, 86, 89], 0.035, 0.6);
  },
});

// ---- Liuyang: pentatonic plucks over harmony that is not ---------------------

const liuyangSheet = sheet(
  'liuyang',
  'Amadd9 Fmaj7 Dm9 E7sus4 Am Bbmaj7 Fmaj7#11 Dm7,Em7 Am F G,Em7 Dm9,E7',
  mel(
    `A4:2 C5:2 D5:2 E5:2 A5:8 | G5:4 E5:2 D5:2 C5:8 | D5:2 E5:2 G5:2 A5:2 C6:6 A5:2 | D6:4 A5:4 E5:8 |
     A5:2 C6:2 E6:4 D6:2 C6:2 A5:4 | D6:6 C6:2 A5:4 D5:4 | E5:6 A5:2 G5:8 | D5:4 E5:4 G5:4 E5:4 |
     A5:6 G5:2 E5:2 G5:2 A5:4 | C6:6 A5:2 G5:4 A5:4 | D6:4 A5:4 G5:4 E6:4 | D6:4 C6:2 D6:2 E6:4 D6:4`,
  ),
  `-:16 | -:8 A4:4 C5:4 | F4:8 A4:8 | A4:8 B4:8 |
   C5:8 E5:8 | F4:8 A4:8 | C5:8 B4:8 | A4:8 B4:8 |
   C5:8 E4:8 | C5:8 F4:8 | B4:8 B4:8 | A4:8 G#4:8`,
);

const liuyang = compose('liuyang', liuyangSheet, {
  home: 'Am',
  voice: violin,
  hit(c) {
    c.g.bell(c.t, hz(c.chord[1]!), 1.8, 0.05);
  },
  hush(c, s) {
    sing(c, s.lead, koto, 0.34);
    if (c.i === 0) pad(c.g, c.t, c.chord.slice(1), c.sd * 17, 0.045);
  },
  play(c, s) {
    const b = c.bar;
    const water = b === 6 || b === 7;
    if (water) sing(c, s.lead, flute, 0.16);
    else {
      sing(c, s.lead, koto, 0.18);
      if (b >= 8) sing(c, s.lead, violin, 0.065);
      if (b >= 10) sing(c, s.lead, trumpets, 0.035, -12);
    }
    sing(c, s.counter, water ? cello : frenchHorn, 0.045);
    halves(c, s, b >= 4 ? 0.015 : 0.01, b >= 8 ? 'sawtooth' : 'triangle');
    // The zheng answers in the second half of every other bar.
    if (b % 2 === 1 && c.i >= 10 && c.i % 2 === 0) koto(c.g, c.t, tone(c, (c.i - 10) / 2 + 3), c.sd * 2, 0.03);
    if (on(c, 0)) low(c, c.chord[0]!, water ? 14 : 7);
    if (on(c, 8) && !water) low(c, c.chord[0]! + 7, 6, 0.065);
    if (water) return;
    // Ceremonial drum and wood.
    if (on(c, 0, 8)) boom(c.g, c.t, b >= 2 ? 0.25 : 0.12, 140, 0.3);
    if (b >= 4 && on(c, 6, 14)) kick(c, 0.11);
    if (b >= 4 && on(c, 4, 11, 12)) skin(c.g, c.t, 0.075, 800, 0.11);
    if (b >= 2 && on(c, 2, 10)) wood(c.g, c.t, 0.05, 1100);
    // A sweep across the strings where each new sight begins.
    if ((b === 4 || b === 8) && c.i === 2) flourish(c, koto, [69, 72, 74, 76, 79, 81, 84], 0.04, 0.35);
  },
});

// ---- Rhine: two castles writing to each other -------------------------------

const rhineSheet = sheet(
  'rhine',
  'F Dm7 Gm7 C7 Am,Bbmaj7 Dbmaj7 Dm,A7 Bbmaj7,C7',
  mel(
    `C5:6 F5:2 A5:8 | G5:6 F5:2 D5:8 | Bb4:4 D5:4 G5:6 F5:2 | E5:4 D5:4 G5:8 |
     A5:6 C6:2 D6:6 A5:2 | Ab5:8 F5:8 | A5:4 D6:4 C#6:6 E6:2 | D6:4 A5:4 C6:4 E5:2 G5:2`,
  ),
  `-:4 F4:4 A4:2 C5:6 | -:8 A4:2 C5:2 A4:4 | -:4 G4:4 D5:8 | -:8 C5:4 Bb4:4 |
   C5:8 D5:4 F5:4 | C5:8 C5:8 | F5:8 E5:8 | F5:8 E5:4 Bb4:4`,
);

const rhine = compose('rhine', rhineSheet, {
  home: 'F',
  voice: violin,
  hit(c) {
    c.g.bell(c.t, hz(c.chord[1]!), 2.4, 0.045);
  },
  hush(c, s) {
    sing(c, s.lead, frenchHorn, 0.32);
    sing(c, s.counter, piano, 0.14);
    if (c.i === 0) pad(c.g, c.t, c.chord.slice(1), c.sd * 17, 0.04);
  },
  play(c, s) {
    const b = c.bar;
    const grand = b >= 6;
    sing(c, s.lead, grand ? violin : frenchHorn, grand ? 0.11 : 0.14);
    if (grand) sing(c, s.lead, frenchHorn, 0.065, -12);
    sing(c, s.counter, b >= 4 ? cello : piano, b >= 4 ? 0.055 : 0.07);
    halves(c, s, grand ? 0.019 : 0.013, 'sawtooth');
    // Water: piano in sixes, rising and settling.
    if (b >= 2 && b !== 5 && c.i % 4 === 0) for (let k = 0; k < 3; k++) harp(c.g, c.t + (k * c.sd * 4) / 3, tone(c, [0, 1, 2, 3, 2, 1][((c.i >> 2) % 2) * 3 + k]!), c.sd * 3, 0.03);
    if (on(c, 0)) low(c, c.chord[0]!, s.chords[b]!.length > 1 ? 8 : 15, 0.075);
    if (on(c, 8) && s.chords[b]!.length > 1) low(c, c.chord[0]!, 7, 0.07);
    // The church counts to three; the river listens.
    if (b === 5 && on(c, 0, 4, 8)) c.g.bell(c.t, hz(68), c.sd * 8, 0.09);
    if (grand && on(c, 0, 8)) boom(c.g, c.t, b === 7 ? 0.24 : 0.16, 120, 0.4);
  },
});

// ---- Taipei: every phrase starts one floor higher ----------------------------

const taipeiSheet = sheet(
  'taipei',
  'Am F C G Dm7 Am7 Fmaj7 Dm9 Am C F,G Dm7,E7',
  mel(
    `A4:2 C5:2 E5:4 -:2 D5:2 E5:4 | A4:2 C5:2 F5:4 -:2 E5:2 F5:4 | C5:2 E5:2 G5:4 -:2 F5:2 G5:4 | D5:2 G5:2 B5:8 -:4 |
     F5:4 A5:4 D6:6 C6:2 | B5:4 C6:4 E5:8 | A5:8 E6:8 | D6:6 C6:2 E5:4 A5:4 |
     E5:2 A5:2 C6:4 -:2 B5:2 C6:4 | G5:2 C6:2 E6:4 -:2 D6:2 E6:4 | C6:2 F6:2 A5:4 D6:2 G6:2 B5:4 | F6:4 D6:4 E6:4 G#5:2 B5:2`,
  ),
  `-:16 | -:16 | -:16 | -:8 -:4 G4:2 B4:2 |
   A4:8 F4:8 | G4:8 A4:8 | C5:8 A4:8 | A4:8 C5:8 |
   C5:8 E5:8 | E5:8 G4:8 | A4:8 B4:8 | A4:8 G#4:4 B4:4`,
);
const LADDER = [57, 60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84, 86, 88, 91, 93, 96];

const taipei = compose('taipei', taipeiSheet, {
  home: 'A',
  voice: violin,
  hit(c) {
    air(c.g, c.t, 0.06, 0.8, 5000);
  },
  hush(c, s) {
    sing(c, s.lead, synth, 0.2);
    if (c.i === 0) pad(c.g, c.t, c.chord.slice(1), c.sd * 17, 0.045);
  },
  play(c, s) {
    const b = c.bar;
    const held = b === 6 || b === 7;
    const top = b >= 8;
    sing(c, s.lead, top ? violin : synth, top ? 0.105 : 0.075);
    if (top) sing(c, s.lead, trumpets, 0.05, -12);
    else if (b >= 4) sing(c, s.lead, violin, 0.05);
    sing(c, s.counter, held ? cello : frenchHorn, 0.042);
    halves(c, s, b >= 4 ? 0.016 : 0.012, top ? 'sawtooth' : 'triangle');
    // Joint by joint up the bamboo; the whole figure starts a step higher each bar.
    if (!held && c.i % 2 === 0 && !(b === 11 && c.i >= 12)) synth(c.g, c.t, LADDER[(b % 9) + [0, 1, 2, 3, 4, 5, 6, 7][c.i / 2]!]!, c.sd * 0.8, 0.015);
    if (held && c.i % 4 === 2) harp(c.g, c.t, tone(c, 2 + (c.i >> 2)), c.sd * 5, 0.03);
    if (on(c, 0, 6, 12) && !held) low(c, c.chord[0]!, 3.5);
    if (held && on(c, 0)) low(c, c.chord[0]!, 15, 0.06);
    if (!held && b >= 2 && c.i % 4 === 0 && !(b === 11 && c.i === 12)) kick(c, b >= 4 ? 0.2 : 0.1);
    if (top && on(c, 4, 12)) skin(c.g, c.t, 0.09, 1600, 0.12);
    if (b >= 4 && !held && c.i % 4 === 2) skin(c.g, c.t, 0.035, 5500, 0.03);
    if (b >= 8 && on(c, 0)) taiko(c.g, c.t, 0.16);
    // Countdown beeps into the finale.
    if ((b === 10 || b === 11) && c.i % 4 === 0) {
      c.g.tone({ t: c.t, freq: b === 11 && c.i === 12 ? 1760 : 880, dur: 0.12, gain: 0.05, type: 'square', release: 0.02 });
    }
  },
});

/** Levels are measured trims: every track lands at about the same loudness. */
export const ABROAD_TRACKS = {
  dubai: { ...dubai, level: 1.46 },
  sydney: { ...sydney, level: 1.54 },
  singapore: { ...singapore, level: 1.42 },
  london: { ...london, level: 1.46 },
  paris: { ...paris, level: 1.57 },
  hongkong: { ...hongkong, level: 1.54 },
  seoul: { ...seoul, level: 1.54 },
  rio: { ...rio, level: 1.63 },
  montreal: { ...montreal, level: 1.46 },
  liuyang: { ...liuyang, level: 1.51 },
  rhine: { ...rhine, level: 1.36 },
  newyork: { ...newyork, level: 1.7 },
  taipei: { ...taipei, level: 1.43 },
} satisfies Record<string, TrackDef>;
