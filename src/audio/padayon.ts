/** Padayon in six other settings. The tune, its bass and its cello line come from Cebu; each piece adds its own middle and its own way home. */
import { VARIATIONS, type VariationId } from '../world/score';
import { KULINTANG, PADAYON, PADAYON_CELLO, PADAYON_HARMONY, fiesta, root, walk } from './home-tracks';
import {
  air, bass, bed, boom, broken, cello, felt, flute, frenchHorn, fresh, glass, guitar, harmony, harp, hz, koto, kulintangGong, line, on, piano, scaled, shakuhachi, shifted, sing, skin,
  strings, synth, taiko, tremolo, trumpets, upright, violin, warm, wood, type Ctx, type Harmony, type Theme, type Voice,
} from './kit';
import type { TrackDef } from './types';

const pick = <T>(from: readonly T[], ...bars: number[]): T[] => bars.map((bar) => from[bar]!);
/** Cebu's chords, with F# minor over the C# so that held notes never rub against the bass. */
const CHORDS: Harmony = PADAYON_HARMONY.map((bar, k) => (k === 4 ? harmony('D F#m/C#')[0]! : bar));
const raised = (h: Harmony, by: number): Harmony => h.map((bar) => bar.map((chord) => chord.map((n) => n + by)));

/** `arc` is the level of each bar; `rest` is how many seconds the last two bars lean back before the final chord. */
function piece(id: VariationId, level: number, arc: readonly number[], play: (c: Ctx) => void, rest = 0): TrackDef {
  const { bpm, bars } = VARIATIONS[id];
  if (arc.length !== bars) throw new Error(`${id}: ${arc.length} levels for ${bars} bars`);
  return {
    bpm, steps: bars * 16, level,
    play(g, step, t, sd) {
      const bar = step >> 4;
      if (bar >= bars) return;
      const lean = Math.min(1, Math.max(0, (step - (bars - 2) * 16) / 16)) ** 2 * rest;
      play({ g: scaled(g, arc[bar]!), t: t + lean, sd, bar, i: step % 16, e: arc[bar]!, chord: [] });
    },
  };
}

/** The second banduria: the nearest chord note at least a third under the tune. */
function under(c: Ctx, theme: Theme, h: Harmony, voice: Voice, gain: number): void {
  const note = theme[c.bar]!.get(c.i);
  if (!note) return;
  const classes = on(c, h).chord.map((n) => n % 12);
  let n = note[0] - 3;
  while (!classes.includes(n % 12)) n--;
  voice(c.g, c.t, n, note[1] * c.sd, gain);
}

/** The last chord, rolled from the bottom. */
function roll(c: Ctx, notes: readonly number[], voice: Voice, gain: number, apart = 0.07): void {
  if (c.i === 0) notes.forEach((n, k) => voice(c.g, c.t + k * apart, n, c.sd * 14, gain * (1 - k * 0.06)));
}

// ---- piano -----------------------------------------------------------------

// Alone, then with a tenor line in the left hand; B minor for the middle; a borrowed G minor on the way back.
const PIANO = [...pick(PADAYON, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10), ...line('70:4 74:4 76:8'), ...pick(PADAYON, 0, 5), ...line('79:4 78:4 76:4 73:4 | 74:16')];
const PIANO_HARMONY = [...pick(CHORDS, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10), ...harmony('Gm6 A7sus4 | D | Bm G | Em7 A7 | D')];
const solo = piece('padayon-piano', 1.82, [0.6, 0.55, 0.65, 0.7, 0.8, 0.85, 0.95, 0.9, 0.7, 0.75, 0.85, 1, 0.6, 0.65, 0.6, 0.5], (c) => {
  const h = PIANO_HARMONY;
  sing(c, PIANO, piano, 0.17);
  if (c.bar === 15) {
    roll(c, [38, 45, 54, 57, 62, 66], felt, 0.08, 0.09);
    if (c.i === 8) piano(c.g, c.t, 81, c.sd * 4, 0.05);
    if (c.i === 10) piano(c.g, c.t, 86, c.sd * 6, 0.045);
    return;
  }
  if (c.bar >= 8 && c.bar < 11) {
    // The middle: the hands come to rest on slow chords.
    const len = fresh(c, h);
    if (len) on(c, h).chord.forEach((n, k) => felt(c.g, c.t + k * 0.03, n, c.sd * len, k ? 0.05 : 0.09));
    sing(c, PADAYON_CELLO, felt, 0.08);
    return;
  }
  if (c.bar >= 4 && c.bar < 8) sing(c, PADAYON_CELLO, felt, 0.075);
  broken(c, h, c.bar === 11 ? [0, 1, 2, 3, 11, 3, 2, 1] : c.bar >= 4 && c.bar < 8 ? [0, null, 2, 3, 1, 3, 2, 3] : [0, null, 2, null, 3, null, 2, null], felt, 0.06, 4);
}, 0.45);

// ---- fiesta ----------------------------------------------------------------

const FIESTA = [
  ...line('-:16 | -:8 69:2 71:2 73:4'), ...pick(PADAYON, 4, 5, 6, 7, 2, 3), ...line('78:4 81:2 78:2 76:4 73:4 | 74:12 -:4'),
  // The dance in the middle: G major, leaning on 3-3-2.
  ...line('79:3 83:3 81:2 79:6 78:2 | 78:3 81:3 79:2 78:6 74:2 | 76:3 79:3 78:2 76:4 71:4 | 73:3 76:3 79:2 78:4 76:4 | 79:3 83:3 86:2 83:4 79:4 | 76:3 78:3 79:2 81:4 73:4'),
  ...pick(PADAYON, 4, 5, 15, 16), ...line('86:3 83:3 81:2 79:4 76:4 | 78:3 76:3 74:2 73:8 | 69:2 74:1 76:1 78:3 76:1 74:4 81:2 85:2 | 86:16'),
];
const FIESTA_HARMONY = [
  ...harmony('D | D A7'), ...pick(CHORDS, 4, 5, 6, 7, 2, 3), ...harmony('D/A A7 | D'),
  ...harmony('G | D/F# | Em7 | A7 | G | Em7 A7'), ...pick(CHORDS, 4, 5, 15), ...harmony('G A/G | Em7 A7 | D/A A7 | D A7sus4 | D'),
];
const pista = piece('padayon-fiesta', 1.17, [0.55, 0.7, 0.8, 0.8, 0.85, 0.9, 0.85, 0.9, 0.9, 0.8, 0.55, 0.55, 0.55, 0.6, 0.65, 0.75, 0.9, 0.95, 1.05, 1.1, 1.1, 1.05, 1.1, 1.05], (c) => {
  const h = FIESTA_HARMONY; const { bar, i } = c;
  if (bar === 23) {
    sing(c, FIESTA, tremolo, 0.09, -12);
    roll(c, [50, 57, 62, 66, 69, 78], guitar, 0.11, 0.025);
    if (i === 0) {
      upright(c.g, c.t, 38, c.sd * 12, 0.2);
      boom(c.g, c.t, 0.4);
      kulintangGong(c.g, c.t, 74, 1, 0.09);
    }
    // One wink after the last chord.
    if (i === 8 || i === 10) wood(c.g, c.t, 0.08, i === 8 ? 1200 : 900);
    return;
  }
  const dance = bar >= 10 && bar < 16;
  broken(c, h, bar < 2 ? [11, null, 12, 13, null, 12, 11, null] : KULINTANG, kulintangGong, bar < 2 ? 0.07 : 0.04);
  if (dance) {
    sing(c, FIESTA, flute, 0.15);
    under(c, FIESTA, h, guitar, 0.09);
    if ([0, 3, 6, 8, 11, 14].includes(i)) for (const n of on(c, h).chord.slice(1)) guitar(c.g, c.t, n, c.sd * 2, i % 8 ? 0.045 : 0.03);
    if ([0, 6, 8, 14].includes(i)) upright(c.g, c.t, on(c, h).chord[0]! + (i % 8 ? 7 : 0), c.sd * 4, 0.17);
    if (i === 3 || i === 6 || i === 11 || i === 14) wood(c.g, c.t, 0.06, i % 8 === 3 ? 1100 : 850);
    if (i % 8 === 4) skin(c.g, c.t, 0.05);
    if (bar === 15 && i >= 8) skin(c.g, c.t, 0.03 + (i - 8) * 0.012);
    return;
  }
  const last = bar >= 16;
  sing(c, FIESTA, tremolo, bar === 1 ? 0.12 : last ? 0.115 : 0.14, bar === 18 || bar === 19 ? -12 : 0);
  under(c, FIESTA, h, tremolo, last ? 0.05 : 0.06);
  if (bar === 18 || bar === 19) sing(c, FIESTA, glass, 0.07);
  if (last || bar >= 6) sing(c, FIESTA, last ? violin : guitar, last ? 0.05 : 0.08);
  broken(c, h, [null, null, 1, 2, null, null, 3, 2], guitar, 0.06, 2);
  if (bar === 22 && i >= 12) return;
  walk(c, h, upright, 0.17);
  fiesta(c, bar < 2 ? 0.2 : last ? 0.25 : 0.2);
  if (last && i === 0 && bar % 2 === 0) air(c.g, c.t, 0.05, 0.8, 5000);
});

// ---- orchestra -------------------------------------------------------------

// Low D and a horn; the strings take it up; woodwinds in B minor; then a whole step up to E for the rest.
const ORCHESTRA = [
  ...pick(PADAYON, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10), ...line('76:4 81:4 83:8'),
  ...shifted(pick(PADAYON, 4, 5, 15, 16, 17), 2), ...line('88:12 -:4 | 71:4 76:2 78:2 80:6 78:2 | 76:16'),
];
const ORCHESTRA_CELLO = [
  ...pick(PADAYON_CELLO, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10), ...line('57:4 61:4 59:8'),
  ...shifted(pick(PADAYON_CELLO, 4, 5, 15, 16, 17), 2), ...line('56:12 -:4 | 56:8 61:8 | 56:16'),
];
const ORCHESTRA_HARMONY = [...pick(CHORDS, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10), ...harmony('A/C# B', 65, 40), ...raised(pick(CHORDS, 4, 5, 15, 16, 17), 2), ...harmony('E | E/G# A6 | E', 66, 40)];
const pelikula = piece('padayon-orchestra', 0.97, [0.4, 0.4, 0.5, 0.55, 0.65, 0.7, 0.75, 0.75, 0.5, 0.55, 0.6, 0.7, 0.95, 0.95, 1.05, 1.1, 1.15, 1.15, 0.45, 0.5], (c) => {
  const h = ORCHESTRA_HARMONY; const { bar, i } = c;
  if (bar < 17 || bar === 18) sing(c, ORCHESTRA_CELLO, cello, bar < 12 ? 0.11 : 0.09);
  if (bar < 4) {
    sing(c, ORCHESTRA, frenchHorn, 0.24);
    if (bar > 1) sing(c, ORCHESTRA, violin, 0.07);
    bed(c, h, warm, 0.05);
    root(c, h, warm, 0.09);
    if (bar % 2 === 1 && i >= 8 && i % 4 === 0) harp(c.g, c.t, on(c, h).chord[1 + ((i >> 2) % 3)]! + 12, c.sd * 5, 0.05);
  } else if (bar < 8) {
    sing(c, ORCHESTRA, violin, 0.14);
    if (bar > 5) sing(c, ORCHESTRA, frenchHorn, 0.07, -12);
    bed(c, h, warm, 0.045);
    root(c, h, upright, 0.15);
    broken(c, h, [null, 1, 2, 3, null, 3, 2, 1], harp, 0.045, 3);
    if (i === 0) taiko(c.g, c.t, 0.14);
  } else if (bar < 12) {
    // Woodwinds over trembling strings.
    sing(c, ORCHESTRA, flute, 0.14);
    under(c, ORCHESTRA, h, frenchHorn, 0.08);
    broken(c, h, [1, 2, 1, 2], strings, 0.028, 1.5);
    root(c, h, warm, 0.1);
    if (bar === 11) {
      if (i % 2 === 0) taiko(c.g, c.t, 0.05 + i * 0.01);
      if (i === 1) c.g.noise({ t: c.t, dur: c.sd * 15, gain: 0.04, attack: c.sd * 14.5, filter: { type: 'highpass', freq: 4500 } });
    }
  } else if (bar < 17) {
    sing(c, ORCHESTRA, trumpets, 0.085, bar > 13 ? -12 : 0);
    sing(c, ORCHESTRA, violin, 0.1);
    bed(c, h, warm, 0.034);
    root(c, h, upright, 0.16);
    broken(c, h, [1, null, 3, 2, 1, null, 2, 3], strings, 0.03, 1.5);
    if (i === 0 || i === 6 || i === 8 || i === 14) taiko(c.g, c.t, i ? 0.17 : 0.26);
    if (i === 0 && (bar === 12 || bar === 14)) air(c.g, c.t, 0.07, 1.8, 4500);
  } else if (bar === 17) {
    if (i) return;
    taiko(c.g, c.t, 0.4);
    air(c.g, c.t, 0.09, 2.4, 4000);
    violin(c.g, c.t, 88, c.sd * 12, 0.09);
    for (const n of [64, 71, 76, 80]) trumpets(c.g, c.t, n, c.sd * 12, 0.05);
    for (const n of [40, 52, 59]) frenchHorn(c.g, c.t, n, c.sd * 13, 0.08);
  } else {
    // The horn remembers how it began.
    sing(c, ORCHESTRA, bar === 18 ? frenchHorn : piano, bar === 18 ? 0.2 : 0.12);
    bed(c, h, warm, 0.055);
    root(c, h, warm, 0.09);
    if (bar === 19 && i === 4) glass(c.g, c.t, 83, c.sd * 8, 0.05);
    if (bar === 19 && i === 8) glass(c.g, c.t, 88, c.sd * 6, 0.05);
  }
}, 0.35);

// ---- electronic ------------------------------------------------------------

// The tune stays where it is while the chords underneath move to B minor, G, D and A.
const NEON = [
  ...pick(PADAYON, 0, 1, 2, 3, 4, 5, 6, 7), ...pick(PADAYON, 4, 5, 2, 3),
  ...line('78:3 81:3 83:2 81:4 78:4 | 79:3 83:3 86:2 83:4 79:4'), ...pick(PADAYON, 15), ...line('85:3 83:3 81:2 76:4 -:4'),
  ...pick(PADAYON, 8, 9, 10), ...line('74:4 76:4 81:8'),
  ...pick(PADAYON, 4, 5, 15, 16, 17), ...line('86:12 -:4 | 69:4 74:2 76:2 78:6 76:2 | 74:16'),
];
const NEON_HARMONY = [
  ...pick(CHORDS, 0, 1, 2, 3, 4, 5, 6, 7), ...harmony('Bm7 | G | D/F# | A7sus4 A | Bm | G | D | A'),
  ...pick(CHORDS, 8, 9, 10), ...harmony('Gmaj7 A | Bm7 | G | D/F# | G A/G | Em7 A | D | D/F# G6 | D'),
];
/** A lead that is wide without being bright. */
const lead: Voice = (g, t, m, dur, gain) => {
  for (const detune of [-9, 9]) g.tone({ t, freq: hz(m), detune, dur, gain: gain * 0.6, type: 'sawtooth', attack: 0.008, release: Math.min(0.12, dur * 0.4), filter: { type: 'lowpass', freq: 2600, to: 1500 } });
};
const neon = piece('padayon-electronic', 1.2, [0.5, 0.5, 0.6, 0.65, 0.7, 0.7, 0.75, 0.75, 0.9, 0.9, 0.9, 0.9, 0.95, 0.95, 0.95, 0.9, 0.55, 0.55, 0.6, 0.7, 1, 1, 1, 1, 1, 0.95, 0.5, 0.45], (c) => {
  const h = NEON_HARMONY; const { bar, i } = c;
  if (bar >= 16 && bar < 20) {
    // Half the pace, B minor, nobody on the beat.
    sing(c, NEON, piano, 0.2);
    bed(c, h, warm, 0.06);
    root(c, h, warm, 0.09);
    broken(c, h, [null, null, null, 12, null, null, 13, null], glass, 0.06, 5);
    if (bar === 19) {
      skin(c.g, c.t, 0.015 + i * 0.006, 1800);
      if (i === 0) c.g.noise({ t: c.t, dur: c.sd * 15, gain: 0.1, attack: c.sd * 14.5, filter: { type: 'bandpass', freq: 400, to: 6000, q: 2 } });
    }
    return;
  }
  if (bar >= 25) {
    if (bar === 25 && i === 0) {
      boom(c.g, c.t, 0.4, 110, 0.4);
      air(c.g, c.t, 0.09, 1.8, 4500);
    }
    sing(c, NEON, bar === 25 ? lead : piano, bar === 25 ? 0.07 : 0.17, bar === 25 ? -12 : 0);
    sing(c, NEON, glass, 0.06, bar === 25 ? 0 : 12);
    bed(c, h, warm, 0.05);
    root(c, h, upright, 0.15);
    if (bar === 25) broken(c, h, [11, 2, 3, 12, 2, 3, 11, 2], synth, 0.02, 1);
    return;
  }
  const drop = bar >= 8; const big = bar >= 20;
  // The arpeggio runs through everything and opens as it goes.
  const step = [11, 2, 3, 12, 2, 3, 11, 2, 12, 3, 2, 11, 3, 2, 12, 3][i]!;
  synth(c.g, c.t, on(c, h).chord[step % 10]! + (step >= 10 ? 12 : 0), c.sd, 0.026 + Math.min(bar, 8) * 0.0015);
  if (bar < 4) {
    sing(c, NEON, glass, 0.2);
    bed(c, h, warm, 0.04);
    root(c, h, warm, 0.07);
    return;
  }
  sing(c, NEON, drop ? lead : synth, drop ? 0.12 : 0.09, bar === 14 || bar === 22 || bar === 23 ? -12 : 0);
  if (bar >= 12) sing(c, NEON, glass, 0.055, bar === 14 || bar >= 22 ? 0 : 12);
  if (big) sing(c, NEON, violin, 0.045);
  if (i % 4 === 0 && !(bar === 7 && i >= 8)) boom(c.g, c.t, drop ? 0.32 : 0.22, 120, 0.18);
  if (i % 4 === 2) {
    // Chords on the off-beat: the pumping comes from the writing, not from a compressor.
    bass(c.g, c.t, on(c, h).chord[0]! + 12, c.sd * 2, drop ? 0.15 : 0.11, 'sawtooth');
    for (const n of on(c, h).chord.slice(1)) harp(c.g, c.t, n, c.sd * 2, drop ? 0.05 : 0.035);
    air(c.g, c.t, drop ? 0.045 : 0.025, 0.07);
  }
  if (i % 8 === 4) skin(c.g, c.t, drop ? 0.15 : 0.08, 1700, 0.11);
  if (drop && (i === 3 || i === 11 || i === 14)) wood(c.g, c.t, 0.05, i === 14 ? 1100 : 850);
  if ((bar === 8 || bar === 20) && i === 0) air(c.g, c.t, 0.09, 1.5, 4500);
  if (bar === 7 && i === 0) c.g.noise({ t: c.t, dur: c.sd * 15, gain: 0.09, attack: c.sd * 14.5, filter: { type: 'bandpass', freq: 400, to: 6000, q: 2 } });
});

// ---- koto ------------------------------------------------------------------

/** The tune on the five notes D E F# A B: its two others move to the nearest of them. */
const five = (theme: Theme): Theme => theme.map((bar) => new Map([...bar].map(([at, [n, len]]) => [at, [n % 12 === 7 ? n + 2 : n % 12 === 1 ? n - 2 : n, len] as const])));
// The middle turns to the darker five, B C E F# G.
const KOTO = [
  ...five(pick(PADAYON, 0, 1, 2, 3, 4, 5, 6, 7)), ...line('71:4 76:4 78:6 79:2 | 76:4 72:4 71:8 | 71:2 76:2 79:4 83:6 79:2 | 76:6 72:2 71:8'),
  ...five(pick(PADAYON, 0, 5)), ...line('76:6 71:2 76:8 | 74:16'),
];
const KOTO_HARMONY = harmony(
  `D5 | Bm7 | D D/F# | Esus4 Asus4 | D | Bm7 D/F# | Esus4 D/F# | Bm7 Asus4 | Em/B | Am Em | Em | Am Bsus4 | D5 | Bm7 D/F# | Esus4 Asus4 | D5`,
);
const sakura = piece('padayon-koto', 1.38, [0.75, 0.7, 0.8, 0.85, 0.8, 0.85, 0.95, 0.9, 0.65, 0.7, 1, 0.7, 0.8, 0.8, 0.7, 0.65], (c) => {
  const h = KOTO_HARMONY; const { bar, i } = c;
  const winds = bar >= 4 && bar < 12;
  if (winds) {
    sing(c, KOTO, shakuhachi, 0.1);
    broken(c, h, bar < 8 ? [null, 1, 2, 3, null, 3, 11, 2] : [null, null, 1, null, null, 2, null, 3], koto, 0.075, 3);
    bed(c, h, warm, 0.02);
    root(c, h, felt, 0.12);
  } else {
    sing(c, KOTO, koto, 0.36);
    if (bar > 1) sing(c, KOTO, shakuhachi, bar === 15 ? 0.05 : 0.035);
    root(c, h, felt, 0.1);
    // Space after the phrase, then a brushed chord.
    if (i === 12 && (bar === 1 || bar === 3)) [59, 62, 66, 69, 71].forEach((n, k) => koto(c.g, c.t + k * 0.06, bar === 1 ? n : n + 5 - (n === 59 || n === 62 || n === 66 ? 3 : 0), c.sd * 4, 0.07));
  }
  if (i === 0 && bar % 2 === 0) wood(c.g, c.t, 0.11, 1100);
  if ((i === 10 || i === 13) && bar % 4 === 3) wood(c.g, c.t, i === 10 ? 0.07 : 0.045, 900);
  if (i === 0 && (bar === 4 || bar === 8 || bar === 12)) c.g.bell(c.t, hz(on(c, h).chord[1]!), 3, 0.05);
  if (winds && bar >= 6 && bar !== 8 && bar !== 9 && (i === 0 || i === 6)) taiko(c.g, c.t, i ? 0.08 : 0.13);
  if (bar === 15) {
    if (i === 6) koto(c.g, c.t, 81, c.sd * 5, 0.09);
    if (i === 8) koto(c.g, c.t, 86, c.sd * 8, 0.08);
    if (i === 14) wood(c.g, c.t, 0.05, 1100);
  }
}, 0.45);

// ---- lantern ---------------------------------------------------------------

// A step lower, in C: a music box and a guitar, and at the end the motif at half its pace.
const PAROL = shifted([...pick(PADAYON, 0, 1, 4, 5, 6, 7, 8, 9, 10), ...line('69:8 74:4 76:4 | 78:12 76:4 | 74:8 70:8 | 69:4 71:4 74:8 | -:16')], -2);
const PAROL_CELLO = shifted([...pick(PADAYON_CELLO, 0, 1, 4, 5, 6, 7, 8, 9, 10), ...line('54:16 | 59:16 | 58:16 | 57:8 54:8 | -:16')], -2);
const PAROL_HARMONY = raised([...pick(CHORDS, 0, 1, 4, 5, 6, 7, 8, 9, 10), ...harmony('D | Gmaj7 | Gm6 | D | D', 65, 40)], -2);
const parol = piece('padayon-lantern', 1.31, [0.75, 0.7, 0.85, 0.9, 1, 0.9, 0.75, 0.8, 0.9, 0.8, 0.75, 0.7, 0.55, 0.45], (c) => {
  const h = PAROL_HARMONY; const { bar, i } = c;
  const slow = bar >= 9;
  sing(c, PAROL, slow ? piano : glass, slow ? 0.17 : 0.18);
  if (!slow) sing(c, PAROL, felt, 0.06);
  else if (bar < 11) sing(c, PAROL, glass, 0.04, 12);
  if (bar === 13) {
    roll(c, [48, 55, 64, 67, 72], guitar, 0.09, 0.12);
    if (i === 8) glass(c.g, c.t, 79, c.sd * 8, 0.05);
    if (i === 10) glass(c.g, c.t, 84, c.sd * 6, 0.05);
    return;
  }
  bed(c, h, warm, 0.034);
  root(c, h, warm, 0.055);
  if (bar > 1) sing(c, PAROL_CELLO, cello, 0.045);
  broken(c, h, slow ? [0, null, null, null, 2, null, null, null, 3, null, null, null, 2, null, null, null] : bar >= 6 ? [0, null, null, 2, null, null, 3, null] : [0, null, 1, null, 2, null, 3, null], guitar, 0.085, 5);
}, 0.6);

export const PADAYON_TRACKS: Record<VariationId, TrackDef> = {
  'padayon-piano': solo, 'padayon-fiesta': pista, 'padayon-orchestra': pelikula, 'padayon-electronic': neon, 'padayon-koto': sakura, 'padayon-lantern': parol,
};
