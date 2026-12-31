/** Original sequenced music outside the shows. Each track is a function of the 16th-note step. */
import {
  air, bed, boom, broken, felt, flute, glass, guitar, harmony, harp, kulintangGong, line, motif, on, piano, sing, skin, tremolo, trumpets, upright, violin, warm, wood,
  type Ctx, type Harmony, type Kit,
} from './kit';
import { hz } from './synth';
import { FINALE_BARS, FINALE_BPM, type MusicTrack, type TrackDef } from './types';

const at = (g: Kit, step: number, t: number, sd: number): Ctx => ({ g, t, sd, bar: Math.floor(step / 16), i: step % 16, e: 1, chord: [] });

/** Ati-atihan style interlocking pattern over one bar. */
function drums(c: Ctx, gain: number): void {
  if (c.i === 0 || c.i === 6 || c.i === 8 || c.i === 11) boom(c.g, c.t, gain);
  if (c.i === 4 || c.i === 12 || c.i === 14 || c.i === 15) skin(c.g, c.t, gain * 0.5);
  if (c.i % 4 === 2 || c.i === 7) wood(c.g, c.t, gain * 0.25);
}

function low(c: Ctx, h: Harmony, gain: number): void {
  const bass = on(c, h).chord[0]!;
  if (c.i === 0 || c.i === 8) upright(c.g, c.t, bass, c.sd * 5, gain);
  if (c.i === 6 || c.i === 14) upright(c.g, c.t, bass + 12, c.sd * 2, gain * 0.55);
}

// ---- free play -------------------------------------------------------------

// Four eights in D: the motif, a rondalla variation, a breakdown without drums, and a counter-theme over the motif's rhythm.
const FESTIVE = line(
  `69:4 74:2 76:2 78:6 76:2 | 74:4 71:2 74:2 79:6 78:2 | 76:3 78:3 79:2 76:4 73:4 | 74:10 -:6 |
   69:4 74:2 76:2 81:6 79:2 | 83:4 81:2 79:2 82:4 79:4 | 78:4 81:2 78:2 76:4 73:4 | 74:12 -:4 |
   78:2 76:1 74:1 76:2 78:2 81:4 78:4 | 76:3 73:3 76:2 75:4 78:4 | 79:2 78:1 76:1 78:2 79:2 83:4 79:4 | 81:3 79:3 76:2 73:4 69:4 |
   71:2 73:1 74:1 78:4 76:2 74:2 71:4 | 79:4 74:4 78:3 76:3 74:2 | 76:2 78:2 79:2 83:2 81:4 76:4 | 74:8 -:8 |
   83:8 78:8 | 76:12 -:4 | 81:8 76:8 | 74:12 -:4 | 79:6 78:2 76:4 71:4 | 78:6 76:2 74:4 69:4 | 71:4 74:4 70:4 74:4 | 73:4 76:4 79:4 -:4 |
   78:6 79:2 81:8 | 76:6 78:2 73:8 | 74:6 76:2 78:8 | 73:6 74:2 69:8 | 71:6 73:2 74:4 79:4 | 78:6 76:2 74:8 | 76:4 79:4 78:2 76:2 73:4 | 74:6 -:2 69:2 71:2 73:4`,
);
const FESTIVE_HARMONY = harmony(
  `D | Bm G | Em7 A | D | D D/F# | G Gm | D/A A7 | D |
   D | F#m7 B7 | Em7 | A7 | Bm | G D/F# | Em7 A7 | D |
   Gmaj7 | A/G | F#m7 | Bm | Em7 | D/F# | G Gm | A A7 |
   D | A/C# | Bm | F#m | G | D/F# | Em7 A7 | D A7`,
);
const PICKING = [null, null, 1, null, 3, null, 2, null] as const;
const GONGS = [null, null, null, 12, null, null, 11, null, 13, null, null, 12, null, null, 11, null] as const;

/** Bars before free play repeats itself exactly: the second time round the leads trade places. */
export const FESTIVE_BARS = 32;

const festive: TrackDef = {
  bpm: 112,
  level: 1.55,
  play(g, step, t, sd) {
    const c = at(g, step % (FESTIVE_BARS * 16), t, sd);
    const h = FESTIVE_HARMONY;
    const second = Math.floor(step / (FESTIVE_BARS * 16)) % 2 === 1;
    const part = c.bar >> 3;
    if (part === 0) {
      sing(c, FESTIVE, second ? flute : guitar, second ? 0.08 : 0.15);
      if (c.bar >= 4) sing(c, FESTIVE, glass, 0.035, 12);
    } else if (part === 1) {
      sing(c, FESTIVE, second ? guitar : tremolo, second ? 0.12 : 0.075);
      broken(c, h, GONGS, kulintangGong, 0.022);
    } else if (part === 2) {
      sing(c, FESTIVE, second ? glass : piano, second ? 0.13 : 0.16);
      bed(c, h, warm, 0.02);
      broken(c, h, [0, null, null, null, 2, null, null, null, 3, null, null, null, 2, null, null, null], felt, 0.06, 5);
      if (c.bar === 23 && c.i >= 12) skin(g, t, 0.025 + (c.i - 11) * 0.012);
      return;
    } else {
      sing(c, FESTIVE, second ? violin : flute, second ? 0.05 : 0.062);
      // The motif's rhythm keeps turning underneath.
      if ([0, 4, 6, 8, 14].includes(c.i)) glass(g, t, on(c, h).chord[[1, 2, 3, 2, 1][[0, 4, 6, 8, 14].indexOf(c.i)]!]! + 12, sd * 3, 0.024);
      bed(c, h, warm, 0.014);
    }
    broken(c, h, PICKING, guitar, 0.045);
    low(c, h, 0.12);
    drums(c, part === 1 ? 0.13 : 0.1);
  },
};

// ---- relax -----------------------------------------------------------------

const RELAX = line(
  `69:8 74:4 76:4 | 78:12 76:4 | 74:16 | -:16 | 69:4 71:4 74:8 | 73:12 -:4 | 71:8 76:8 | 74:8 73:8 |
   69:8 74:4 76:4 | 81:12 78:4 | 79:8 74:8 | 70:16 | 69:8 78:8 | 76:12 -:4 | 74:16 | -:16`,
);
const RELAX_HARMONY = harmony('Dadd9 | D | Gmaj7 | G | Bm7 | F#m7 | Em7 | A7sus4 A | D/F# | D | G | Gm6 | D/A | A7sus4 | Dadd9 | D');

const relax: TrackDef = {
  bpm: 72,
  level: 2.1,
  play(g, step, t, sd) {
    const c = at(g, step % 256, t, sd);
    const h = RELAX_HARMONY;
    sing(c, RELAX, piano, 0.09);
    bed(c, h, warm, 0.026);
    if (c.i === 0) warm(g, t, h[c.bar]![0]![0]!, sd * 15, 0.04);
    broken(c, h, [0, null, null, null, 1, null, null, null, 3, null, null, null, 2, null, null, null], felt, 0.05, 6);
    // Small lights answer where the piano rests; every other time round, a flute shadows it.
    if (c.bar % 4 === 3 && c.i % 6 === 2) glass(g, t, on(c, h).chord[[2, 1, 3][(c.i - 2) / 6]!]! + 12, sd * 8, 0.03);
    if (Math.floor(step / 256) % 2 === 1 && c.bar >= 8) sing(c, RELAX, flute, 0.025);
  },
};

// ---- the Grand Finale ------------------------------------------------------

// The motif in the anthem's 3-3-2, its answer, and the bar that climbs into the last chord.
const ANTHEM = line(
  `69:3 74:3 76:2 78:6 76:2 | 79:4 78:2 74:4 71:3 74:3 | 83:6 81:2 78:3 76:3 78:2 | 81:3 76:3 73:2 76:4 81:4 |
   81:3 78:3 79:2 81:6 83:2 | 83:4 81:2 79:4 78:3 76:3 | 78:6 76:2 73:3 74:3 76:2 | 76:3 78:3 79:2 81:4 85:4 |
   83:3 85:3 86:2 88:4 85:4`,
);
const ANTHEM_LOW = line(
  `54:8 57:4 61:4 | 59:6 55:2 59:4 62:4 | 59:4 62:4 66:4 62:4 | 61:4 57:4 61:4 64:4 |
   57:8 62:4 57:4 | 59:6 62:2 59:4 55:4 | 54:4 59:4 57:4 54:4 | 55:4 59:4 57:4 61:4 | 59:4 62:4 61:4 64:4`,
);
const ANTHEM_HARMONY = harmony('D D/C# | G | Bm | A A/C# | D/F# | G Em7 | Bm F#m | Em7 A | G A');

const finale: TrackDef = {
  bpm: FINALE_BPM,
  steps: FINALE_BARS * 16,
  level: 1.16,
  play(g, step, t, sd) {
    const c = at(g, step, t, sd);
    const { bar, i } = c;
    const h = ANTHEM_HARMONY;

    if (bar < 4) {
      // Intro: a heartbeat, and the motif stretched over all four bars.
      if (i === 0) boom(g, t, 0.36);
      if (i === 3) boom(g, t, 0.22);
      motif(g, t, step, 74, piano, { gain: 0.11, sd, speed: 4 });
      motif(g, t, step, 86, glass, { gain: 0.04, sd, speed: 4 });
      if (i === 0 && bar % 2 === 0) for (const n of [50, 57]) warm(g, t, n, sd * 31, 0.05);
    } else if (bar < 8) {
      // Build: melody enters, drums thicken.
      const heat = (bar - 3) / 4;
      const x = { ...c, bar: bar - 4 };
      drums(c, 0.12 + heat * 0.12);
      if (bar >= 6 && i % 2 === 0) skin(g, t, 0.03 + heat * 0.05);
      if (bar === 7 && i >= 8) skin(g, t, 0.05 + i * 0.008, 1800);
      sing(x, ANTHEM, tremolo, 0.055 + heat * 0.03);
      bed(x, h, warm, 0.018 + heat * 0.014);
      low(x, h, 0.13);
    } else if (bar < 16 || (bar >= 18 && bar < 23)) {
      // Drops: the anthem and its answer, then the anthem an octave higher and a last climb.
      const big = bar >= 18;
      const x = { ...c, bar: big ? (bar === 22 ? 8 : bar - 18) : bar - 8 };
      drums(c, 0.24);
      if (i === 4 || i === 12) boom(g, t, 0.22);
      if (i % 4 === 2) air(g, t, big ? 0.05 : 0.03);
      if (i === 0 && (bar === 8 || bar === 12 || bar === 18)) air(g, t, 0.11, 1.4, 5000);
      sing(x, ANTHEM, trumpets, big ? 0.11 : 0.092);
      sing(x, ANTHEM, big ? violin : tremolo, big ? 0.075 : 0.08, big && bar !== 22 ? 12 : 0);
      if (bar >= 12) sing(x, ANTHEM_LOW, warm, 0.055);
      bed(x, h, warm, big ? 0.03 : 0.024);
      if (i % 2 === 0) upright(g, t, on(x, h).chord[0]! + (i % 4 === 2 ? 12 : 0), sd * 1.7, 0.09);
      if (big) broken(x, h, [null, 13, null, 12, null, 11, null, 12], harp, 0.035, 2);
    } else if (bar < 18) {
      // Breakdown: the motif alone, then a riser.
      if (bar === 16) motif(g, t, i, 74, piano, { gain: 0.09, sd });
      if (step === 16 * 16 + 8) {
        g.noise({ t, dur: sd * 23, gain: 0.12, attack: sd * 22, filter: { type: 'bandpass', freq: 300, to: 7000, q: 2 } });
        g.tone({ t, freq: hz(57), to: hz(81), dur: sd * 23, gain: 0.04, type: 'sawtooth', attack: sd * 21, release: sd, filter: { type: 'lowpass', freq: 2400 } });
      }
      if (bar === 17 && i >= 8 && i < 15) skin(g, t, (i - 7) * 0.02);
    } else if (step === 23 * 16) {
      // One final chord that rings out to the end.
      boom(g, t, 0.55);
      air(g, t, 0.2, 2.8, 3000);
      g.tone({ t, freq: hz(38), dur: 3.3, gain: 0.2, wave: 'horn' });
      for (const n of [57, 62, 66, 69, 74, 78]) g.tone({ t, freq: hz(n), dur: 3.4, gain: 0.05, type: 'sawtooth', filter: { type: 'lowpass', freq: 5000, to: 600 } });
      g.bell(t, hz(86), 3.2, 0.1);
    }
  },
};

// ---- beds for playing along ------------------------------------------------

// I-V-vi-IV in D. Every upper voice is in the D pentatonic, so whatever a player adds agrees with it.
const ORCHESTRA = [[50, 57, 64, 66], [45, 57, 64, 69], [47, 57, 62, 66], [43, 59, 62, 69]] as const;
const orchestra: TrackDef = {
  bpm: 96,
  level: 1.3,
  play(g, step, t, sd) {
    if (step % 32) return;
    const [bass, ...voices] = ORCHESTRA[(step / 32) % 4]!;
    for (const n of voices) warm(g, t, n, sd * 32, 0.04);
    warm(g, t, bass, sd * 31, 0.05);
  },
};

// The motif as a lullaby in G, for one lantern going up.
const LANTERN = line(
  `74:8 79:4 81:4 | 83:12 81:4 | 79:8 76:8 | 78:8 74:8 | 71:4 74:4 79:8 | 78:12 74:4 |
   76:6 79:2 84:8 | 81:8 78:8 | 74:8 79:4 81:4 | 83:12 79:4 | 76:4 84:4 81:4 78:4 | 79:12 -:4`,
);
const LANTERN_HARMONY = harmony('G | G/B | Cadd9 | D | Em7 | Bm | C | D7sus4 D | G/B | Cmaj7 | Am7 D7 | G', 65, 40);
const lantern: TrackDef = {
  bpm: 60,
  level: 2,
  play(g, step, t, sd) {
    const c = at(g, step % 192, t, sd);
    sing(c, LANTERN, piano, 0.1);
    bed(c, LANTERN_HARMONY, warm, 0.018);
    if (c.i === 0) warm(g, t, LANTERN_HARMONY[c.bar]![0]![0]!, sd * 15, 0.03);
    broken(c, LANTERN_HARMONY, [0, null, 1, null, 2, null, 3, null, 2, null, 3, null, 2, null, 1, null], felt, 0.035, 4);
    // Bells an octave up, one bar in two, like the light on the water.
    if (c.bar % 2 === 1) sing(c, LANTERN, glass, 0.03, 12);
  },
};

/** Festival tracks join when their chunk loads. */
export const TRACKS: Partial<Record<MusicTrack, TrackDef>> = { festive, relax, finale, orchestra, lantern };
