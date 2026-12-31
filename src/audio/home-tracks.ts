/** Japan, Cebu, the specials and the two journeys: the pieces that carry the BBOY KIDLAT motif. */
import {
  accordion, air, bass, bed, boom, brass, broken, cello, felt, flute, frenchHorn, fresh, glass, guitar, harmony, harp, hz, koto, kulintangGong, line, on, oud,
  piano, reed, shifted, show, sing, skin, solo, strings, synth, taiko, tiw, tremolo, trumpets, upright, violin, warm, wood, type Ctx, type Harmony, type Voice,
} from './kit';
import { DUBAI, PARIS, SYDNEY } from './abroad-tracks';
import type { TrackDef } from './types';

/** D major around the F# above middle C: the chord most of these pieces come home to. */
const HOME_D = [38, 66, 69, 74];

// ---- shared players --------------------------------------------------------

export const KULINTANG = [null, null, null, 12, null, null, 11, null, 13, null, null, 12, null, null, 11, null] as const;

export function fiesta(c: Ctx, gain: number): void {
  if (c.i === 0 || c.i === 6 || c.i === 8 || c.i === 11) boom(c.g, c.t, gain);
  if (c.i === 4 || c.i === 12 || c.i === 14 || c.i === 15) skin(c.g, c.t, gain * 0.5);
  if (c.i % 4 === 2 || c.i === 7) wood(c.g, c.t, gain * 0.25);
}

/** Root, fifth, and a step towards the next chord. */
export function walk(c: Ctx, h: Harmony, voice: Voice, gain: number): void {
  const root = on(c, h).chord[0]!;
  const next = c.i < 8 ? on({ ...c, i: 8 }, h).chord[0]! : on({ ...c, bar: c.bar + 1, i: 0 }, h).chord[0]!;
  if (c.i === 0 || c.i === 8) voice(c.g, c.t, root, c.sd * 5, gain);
  else if (c.i === 6 || (c.i === 14 && next === root)) voice(c.g, c.t, root + 12, c.sd * 2, gain * 0.7);
  else if (c.i === 14) voice(c.g, c.t, next > root ? next - 2 : next + 2, c.sd * 2, gain * 0.7);
}

/** One long bass note per chord. */
export function root(c: Ctx, h: Harmony, voice: Voice, gain: number): void {
  const len = fresh(c, h);
  if (len) voice(c.g, c.t, on(c, h).chord[0]!, c.sd * len, gain);
}

// ---- Cebu ------------------------------------------------------------------

// "Padayon", D major. Piano alone, rondalla, theme, a sheltered middle, budots, silence, and the theme an octave higher.
export const PADAYON = line(
  `69:4 74:2 76:2 78:6 76:2 | 74:12 -:4 | 69:4 74:2 76:2 81:6 79:2 | 78:3 76:3 74:2 76:8 |
   69:4 74:2 76:2 78:6 76:2 | 74:4 71:2 74:2 79:6 78:2 | 79:3 78:3 76:2 78:4 74:4 | 76:3 74:3 71:2 73:4 76:4 |
   78:6 74:2 73:6 69:2 | 71:6 74:2 78:4 76:4 | 79:6 78:2 76:4 -:4 |
   69:1 -:1 74:1 76:1 78:2 76:1 -:1 78:1 76:1 74:2 76:1 74:1 71:2 | 71:1 -:1 74:1 76:1 78:1 -:1 81:2 78:1 81:1 78:1 76:1 74:2 71:1 74:1 | 74:1 71:1 -:1 74:1 76:1 -:1 79:2 76:1 73:1 -:1 76:1 78:1 79:1 81:2 |
   69:4 74:2 76:2 78:8 | 81:4 86:2 88:2 90:6 88:2 | 86:4 83:2 86:2 91:4 88:4 | 79:3 76:3 79:2 81:4 85:4`,
);
export const PADAYON_CELLO = line(
  `-:16 | -:16 | -:8 57:4 59:4 | 55:4 59:4 57:8 |
   54:8 57:4 61:4 | 62:6 59:2 55:4 59:4 | 55:4 59:4 57:4 54:4 | 59:4 55:4 57:4 61:4 |
   59:4 62:4 61:4 57:4 | 55:4 59:4 57:8 | 55:4 59:4 62:4 61:4 | -:16 | -:16 | -:16 | -:16 |
   54:4 57:4 62:4 57:4 | 59:4 62:4 61:4 57:4 | 55:4 59:4 61:4 64:4`,
);
export const PADAYON_HARMONY = harmony(
  `D | Bm | D D/F# | Em7 A | D D/C# | Bm G | Em7 D/F# | G A | Bm F#m | G D/F# | Em7 A7sus4 | D | Bm | G A | D | D D/F# | G A/G | Em7 A | D | D`,
);

/** The Cebuano party beat: four on the floor, bass between the beats, hats at twice the pace. */
function budots(c: Ctx, h: Harmony, gain: number): void {
  if (c.i % 4 === 0) boom(c.g, c.t, gain, 120, 0.2);
  if (c.i % 4 === 2) bass(c.g, c.t, on(c, h).chord[0]! + 12, c.sd * 1.8, gain * 0.4, 'sawtooth');
  if (c.i % 4 === 2) air(c.g, c.t, gain * 0.18, 0.09, 6000);
  if (c.i % 8 === 4) skin(c.g, c.t, gain * 0.45, 1700, 0.11);
  if (c.i === 7 || c.i === 15) for (const k of [0, 1, 2]) air(c.g, c.t + (k * c.sd) / 3, gain * 0.12, 0.03, 8000);
  if (c.i % 8 === 3 || c.i % 8 === 6) wood(c.g, c.t, gain * 0.2, 900);
}

const padayon = (c: Ctx): void => {
  const h = PADAYON_HARMONY;
  if (c.bar < 2 || c.bar === 14) {
    sing(c, PADAYON, piano, solo(c, c.bar ? 0.12 : 0.1));
    if (c.bar === 1 && c.i % 4 === 0 && c.i > 0) felt(c.g, c.t, on(c, h).chord[c.i >> 2]!, c.sd * 8, solo(c, 0.035));
  } else if (c.bar < 4) {
    sing(c, PADAYON, tremolo, 0.22);
    broken(c, h, [0, null, 2, null, 3, null, 2, null], guitar, 0.15);
    sing(c, PADAYON_CELLO, cello, 0.1);
  } else if (c.bar < 8) {
    sing(c, PADAYON, tremolo, 0.12);
    sing(c, PADAYON, guitar, 0.09);
    sing(c, PADAYON_CELLO, cello, 0.075);
    bed(c, h, warm, 0.026);
    walk(c, h, upright, 0.13);
    broken(c, h, KULINTANG, kulintangGong, 0.034);
    fiesta(c, 0.16 + (c.bar - 4) * 0.02);
  } else if (c.bar < 11) {
    sing(c, PADAYON, flute, 0.17);
    sing(c, PADAYON_CELLO, cello, 0.1);
    broken(c, h, [0, null, 2, null, 3, null, 1, null], guitar, 0.09);
    if (c.bar === 10) broken(c, h, KULINTANG, kulintangGong, 0.04);
  } else if (c.bar < 14) {
    // The lead calls, the rondalla answers, then the gongs, and in the last bar they all go up together.
    if (c.i < 8 || c.bar === 13) sing(c, PADAYON, tiw, c.bar === 13 ? 0.085 : 0.115);
    if (c.bar === 13 || (c.bar === 11 && c.i >= 8)) sing(c, PADAYON, tremolo, c.bar === 13 ? 0.05 : 0.19);
    if (c.bar === 12 && c.i >= 8) {
      sing(c, PADAYON, kulintangGong, 0.1);
      sing(c, PADAYON, guitar, 0.08, -12);
    }
    budots(c, h, 0.3);
    bed(c, h, warm, 0.03);
  } else {
    sing(c, PADAYON, tremolo, 0.085, c.bar === 17 ? 0 : -12);
    sing(c, PADAYON, violin, 0.08);
    sing(c, PADAYON_CELLO, cello, 0.085);
    bed(c, h, warm, 0.03);
    walk(c, h, upright, 0.14);
    broken(c, h, KULINTANG, kulintangGong, 0.034);
    fiesta(c, 0.24);
  }
};

const cebu = show('cebu', {
  chords: [HOME_D],
  theme: PADAYON,
  voice: strings,
  hit(c) {
    boom(c.g, c.t, 0.3, 100, 0.45);
    if (c.e >= 0.8) air(c.g, c.t, 0.1, 1.4, 4500);
  },
  hush: padayon,
  play: padayon,
});

// ---- Nagaoka ---------------------------------------------------------------

// "Phoenix of a Thousand Wishes": E minor that opens into G major when the phoenix rises at bar 7.
const PHOENIX = line(
  `71:8 76:8 | 79:6 78:2 76:8 | 71:4 76:2 78:2 79:6 78:2 | 76:4 74:2 76:2 78:8 | 79:6 83:2 81:6 78:2 | 79:4 78:2 76:2 79:4 76:4 |
   74:6 -:10 | 74:4 79:2 81:2 83:6 81:2 | 79:4 76:2 79:2 86:6 84:2 | 83:4 79:2 83:2 81:4 78:4`,
);
const PHOENIX_CELLO = line(
  `-:16 | -:16 | 55:8 59:8 | 60:8 57:4 54:4 | 59:4 62:4 57:4 54:4 | 55:4 59:4 60:4 55:4 | -:16 | 55:8 59:4 62:4 | 60:4 64:4 62:4 57:4 | 59:4 62:4 57:4 62:4`,
);
const PHOENIX_HARMONY = harmony('Em | Cmaj7 | Em G/D | C D | G D/F# | Em C | D7sus4 | G G/B | C D | Em7 D | G | G');

const phoenix = (c: Ctx): void => {
  const h = PHOENIX_HARMONY;
  if (c.bar < 2 || c.bar === 6) {
    sing(c, PHOENIX, piano, solo(c, 0.1));
    if (c.bar === 1) broken(c, h, [null, null, 1, null, 2, null, 3, null], koto, solo(c, 0.035));
    return;
  }
  const risen = c.bar >= 7;
  sing(c, PHOENIX, piano, risen ? 0.12 : 0.15);
  if (c.bar >= 4) sing(c, PHOENIX, violin, risen ? 0.08 : 0.055);
  sing(c, PHOENIX_CELLO, cello, 0.075);
  bed(c, h, warm, risen ? 0.034 : 0.03);
  root(c, h, risen ? upright : felt, risen ? 0.14 : 0.1);
  // Water under everything: the koto fills between the melody's notes.
  broken(c, h, risen ? [null, 1, 2, 3, 11, 3, 2, 1] : [null, null, 1, null, 2, null, 3, null], koto, risen ? 0.04 : 0.065);
  if (c.e >= 0.75 && (c.i === 6 || c.i === 8 || c.i === 14)) taiko(c.g, c.t, c.i === 8 ? 0.26 : 0.16);
};

const nagaoka = show('nagaoka', {
  chords: [[43, 67, 71, 74]],
  theme: PHOENIX,
  voice: strings,
  hit(c) {
    if (c.bar >= 7) taiko(c.g, c.t, 0.34);
    if (c.bar < 8) c.g.bell(c.t, hz(on(c, PHOENIX_HARMONY).chord[1]!), 2.6, 0.06);
  },
  hush: phoenix,
  play: phoenix,
});

// ---- Hanabi ----------------------------------------------------------------

// "Flowers of Eternity": the five notes E F A B C. Each flower is a pluck that opens into an even count of petals.
const FLOWERS = line(
  `76:4 -:8 77:2 76:2 | 71:8 -:8 | 76:4 81:2 83:2 84:6 83:2 | 81:5 77:3 76:8 | 84:3 83:3 81:2 83:8 | 76:4 -:4 77:4 -:4 | 76:4 81:2 83:2 84:4 88:4 | 89:4 88:2 84:2 83:8`,
);
const FLOWERS_HARMONY = harmony('Am | Esus4 | Am | F Am/E | F Esus4 | Am | Am Am/G | F Esus4 | Am | Am');
/** Per bar: [step, petals, 16ths they take]. */
const PETALS: readonly (readonly (readonly [number, number, number])[])[] = [
  [[11, 3, 3]], [[8, 2, 4], [12, 3, 4]], [[8, 4, 4]], [[0, 5, 5], [8, 6, 4]], [[0, 5, 5], [8, 8, 8]], [[15, 6, 1]], [[0, 5, 5], [8, 6, 3]], [[0, 5, 5], [8, 6, 6]],
];
const IN_SCALE = [64, 65, 69, 71, 72, 76, 77, 81, 83, 84] as const;

const flowers = (c: Ctx): void => {
  const h = FLOWERS_HARMONY;
  const quiet = c.e <= 0.35;
  sing(c, FLOWERS, koto, quiet ? solo(c, 0.12) : 0.17);
  for (const [at, count, span] of PETALS[c.bar]!) {
    if (at !== c.i) continue;
    for (let k = 0; k < count; k++) harp(c.g, c.t + ((k * span) / count) * c.sd, IN_SCALE[(c.bar % 3) + k]!, c.sd * 5, (quiet ? solo(c, 0.03) : 0.055) * (1 - k * 0.06));
  }
  if (c.i === 8 && c.bar > 0 && c.bar !== 5) glass(c.g, c.t, on(c, h).chord[2]! + 12, c.sd * 10, quiet ? solo(c, 0.03) : 0.05);
  if (quiet) return;
  root(c, h, felt, 0.12);
  if (c.bar >= 3) bed(c, h, warm, c.bar >= 6 ? 0.03 : 0.022, 2);
  if (c.bar >= 6) {
    sing(c, FLOWERS, violin, 0.05, -12);
    if (c.i === 10 || c.i === 14) taiko(c.g, c.t, 0.17);
  }
};

const hanabi = show('hanabi', {
  chords: [[45, 64, 69, 72]],
  theme: FLOWERS,
  voice: warm,
  // One bell per flower.
  hit: (c) => c.g.bell(c.t, hz(on(c, FLOWERS_HARMONY).chord[2]! + 12), 3, 0.1),
  hush: flowers,
  play: flowers,
});

// ---- Golden Heaven ---------------------------------------------------------

// "A Thousand Falling Stars", F major: long tones, and bars where nothing happens on purpose.
const FALLING = line(
  `-:8 72:8 | 77:16 | 72:4 77:4 79:8 | 81:12 79:4 | 77:8 74:8 | 77:4 79:4 76:8 | 72:6 76:2 77:8 | 74:16 | -:16 |
   72:4 77:2 79:2 81:6 79:2 | 77:4 74:4 82:8 | 82:4 79:4 79:4 76:4 | 77:16 | 84:16 | 74:4 77:4 79:4 82:4 | 84:4 81:4 82:4 79:4`,
);
const FALLING_CELLO = line(
  `-:16 | -:16 | -:16 | 53:8 57:8 | 58:8 53:8 | 58:8 60:8 | 57:4 55:4 53:8 | 58:16 | -:16 | 57:8 60:8 | 62:8 58:8 | 58:4 55:4 60:4 55:4 | 57:16 | -:16 | 58:8 60:8 | 62:4 57:4 58:4 60:4`,
);
const FALLING_HARMONY = harmony('F | F | F | F/A | Bb Bb/D | Gm7 C | Am7 Dm | Bb | Bb | F Am/E | Dm7 Bb | Gm7 C | Dm | Dm | Bb C/Bb | Dm7 C7 | F', 65, 41);

const falling = (c: Ctx): void => {
  const h = FALLING_HARMONY;
  if (c.bar < 3 || c.bar === 13) return sing(c, FALLING, piano, solo(c, [0.07, 0.08, 0.09][c.bar] ?? 0.05));
  if (c.bar === 7 || c.bar === 8 || c.bar === 12) {
    sing(c, FALLING, piano, solo(c, 0.08));
    sing(c, FALLING_CELLO, cello, solo(c, 0.035));
    return;
  }
  const full = c.bar >= 9;
  sing(c, FALLING, piano, 0.15);
  if (full) sing(c, FALLING, violin, c.bar >= 14 ? 0.1 : 0.07);
  sing(c, FALLING_CELLO, cello, 0.08);
  bed(c, h, warm, full ? 0.045 : 0.035);
  root(c, h, full ? upright : felt, 0.12);
  if (full) broken(c, h, [null, null, 1, null, 2, null, 3, null, null, null, 13, null, 3, null, 2, null], felt, 0.055, 4);
};
const FALLING_CODA = line('81:6 79:2 77:8 | 74:4 77:4 79:4 76:4 | 72:2 77:1 79:1 81:4 79:2 77:6');
const FALLING_CODA_HARMONY = harmony('F Dm7 | Bb C | F', 65, 41);

const golden = show('golden', {
  chords: [[41, 65, 69, 72]],
  theme: FALLING,
  voice: strings,
  hit: () => undefined,
  hush: falling,
  play: falling,
  // The gold keeps falling: `bar` 1 to 3 after the peak.
  coda(c) {
    const x = { ...c, bar: c.bar - 1 };
    const fade = [1, 0.8, 0.65][x.bar]!;
    sing(x, FALLING_CODA, piano, 0.12 * fade);
    sing(x, FALLING_CODA, violin, 0.035 * fade);
    bed(x, FALLING_CODA_HARMONY, warm, 0.03 * fade);
    root(x, FALLING_CODA_HARMONY, felt, 0.08 * fade);
  },
});

// ---- Drone Symphony --------------------------------------------------------

// E major, one theme in ten costumes, two bars each.
const LIGHTS = line(
  `71:2 -:6 76:2 -:6 | 71:2 -:2 76:2 -:2 78:2 -:2 80:2 -:2 |
   71:4 76:2 78:2 80:6 78:2 | 76:4 73:2 76:2 81:4 78:4 |
   80:2 78:2 76:2 78:2 80:4 85:4 | 83:6 80:2 78:8 |
   64:6 61:2 69:8 | 71:6 63:2 66:8 |
   71:1 -:1 76:1 78:1 80:2 78:2 76:1 -:1 80:1 81:1 83:2 80:2 | 81:1 -:1 80:1 78:1 76:2 73:2 75:1 -:1 78:1 80:1 81:2 78:2 |
   80:6 76:2 75:8 | 73:4 76:4 78:8 |
   71:4 76:4 78:4 75:4 | 76:4 80:4 81:4 85:4 |
   78:4 73:2 78:2 80:6 78:2 | 81:4 80:2 81:2 83:8 |
   68:4 73:2 75:2 76:6 75:2 | 73:4 69:2 73:2 78:4 76:4 |
   76:4 81:4 80:4 76:4 | 78:4 80:2 81:2 83:4 75:4 |
   71:4 76:2 78:2 80:6 78:2 | 83:4 81:2 80:2 78:4 75:4`,
);
const LIGHTS_HARMONY = harmony(
  `E | E | E | C#m A | A | B | F#m7 | G#m7 B | E A | A B | C#m G#m | A B | E B/D# | C#m7 A | F#m E/G# | A B | C#m | A F#m | A E/G# | F#m7 B | E | A B | E | E`,
  66, 40,
);
const LIGHTS_CELLO = line(
  `-:16 | -:16 | -:16 | -:16 | 57:8 61:8 | 59:8 54:8 | -:16 | -:16 | -:16 | -:16 | -:8 56:8 | 57:8 59:8 | 56:8 59:8 | 61:8 57:8 | 57:8 59:8 | 61:8 59:8 | 56:8 61:8 | 61:8 57:8 | 61:8 59:8 | 57:8 59:8 | 56:4 59:4 64:4 59:4 | 57:4 61:4 59:4 63:4`,
);
/** Lights switching on and off in order. */
const SPARKS = [11, 2, 13, 2, 12, 3, 11, 3] as const;

const formations: readonly ((c: Ctx, h: Harmony) => void)[] = [
  // Lift-off: single lights.
  (c, h) => {
    sing(c, LIGHTS, glass, solo(c, 0.07), 12);
    if (c.bar === 1) broken(c, h, [null, null, 1, null], synth, solo(c, 0.012), 1);
  },
  // Parol: a music box.
  (c, h) => {
    sing(c, LIGHTS, glass, 0.15);
    sing(c, LIGHTS, harp, 0.06, 12);
    broken(c, h, [0, null, 2, null, 3, null, 2, null], guitar, 0.08);
  },
  // Butterfly: flute over fluttering harps.
  (c, h) => {
    sing(c, LIGHTS, flute, 0.105);
    broken(c, h, [1, 2, 3, 2, 11, 3, 2, 3], harp, 0.045, 2);
  },
  // Whale: the melody sinks into cello and horn.
  (c, h) => {
    sing(c, LIGHTS, cello, 0.13);
    sing(c, LIGHTS, frenchHorn, 0.07);
    broken(c, h, [null, null, null, null, 13, null, 12, null], glass, 0.05, 6);
  },
  // Jeepney: chrome, horn section and a grin.
  (c, h) => {
    sing(c, LIGHTS, synth, 0.075);
    sing(c, LIGHTS, trumpets, 0.045);
    if (c.i % 4 === 2) for (const n of on(c, h).chord.slice(1)) guitar(c.g, c.t, n, c.sd, 0.045);
    if (c.i % 8 === 4) skin(c.g, c.t, 0.11);
    wood(c.g, c.t, c.i % 4 === 3 ? 0.04 : 0.018, 1400);
  },
  // Heart.
  (c, h) => {
    sing(c, LIGHTS, piano, solo(c, 0.1));
    broken(c, h, [0, null, null, null, 2, null, null, null, 3, null, null, null, 2, null, null, null], felt, solo(c, 0.03), 5);
  },
  // Globe: strings turning.
  (c, h) => {
    sing(c, LIGHTS, violin, 0.11);
    broken(c, h, [1, null, 2, null, 3, null, 2, null], strings, 0.035, 2);
    broken(c, h, [null, 13, null, 12], harp, 0.03, 2);
  },
  // Phoenix.
  (c, h) => {
    sing(c, LIGHTS, trumpets, 0.075);
    sing(c, LIGHTS, violin, 0.06);
    broken(c, h, SPARKS, synth, 0.02, 1);
  },
  // Dragon: the motif in the minor, low and driven.
  (c, h) => {
    sing(c, LIGHTS, reed, 0.15);
    sing(c, LIGHTS, violin, 0.055, 12);
    if (c.i % 2 === 0) bass(c.g, c.t, on(c, h).chord[0]! + 12, c.sd * 1.6, 0.06, 'sawtooth');
    if (c.i === 6 || c.i === 14) taiko(c.g, c.t, 0.16);
  },
  // Sun and three stars: a hymn.
  (c, h) => {
    sing(c, LIGHTS, trumpets, 0.07);
    sing(c, LIGHTS, frenchHorn, 0.07, -12);
    if (c.i === 4 || c.i === 8 || c.i === 12) glass(c.g, c.t, on(c, h).chord[c.i >> 2]! + 12, c.sd * 6, 0.05);
  },
  // BBOY KIDLAT: everybody, the motif as it is.
  (c, h) => {
    sing(c, LIGHTS, trumpets, 0.1);
    sing(c, LIGHTS, violin, 0.075, 12);
    broken(c, h, SPARKS, synth, 0.018, 1);
  },
];
const lights = (c: Ctx): void => {
  const h = LIGHTS_HARMONY;
  const act = c.bar >> 1;
  formations[act]!(c, h);
  if (act === 0 || act === 5) return;
  sing(c, LIGHTS_CELLO, cello, 0.07);
  if (act !== 3 && act !== 6) bed(c, h, warm, 0.024);
  if (act < 4 || act === 6) return root(c, h, felt, 0.11);
  walk(c, h, upright, 0.12);
  if (c.i % 8 === 0 || (act >= 7 && c.i % 4 === 0)) boom(c.g, c.t, 0.2, 105, 0.2);
  if (act >= 7) {
    if (c.i % 8 === 4) skin(c.g, c.t, 0.09, 1900, 0.1);
    if (c.i % 4 === 2) air(c.g, c.t, 0.04);
  }
};

const drones = show('drones', { chords: [[40, 68, 71, 76]], theme: LIGHTS, voice: strings, hit: (c) => air(c.g, c.t, 0.05, 0.9, 5000), hush: lights, play: lights });

// ---- Universe Breaker ------------------------------------------------------

// "Symphony of the Cosmos": D, with the raised fourth (G#) from bar 3 until the phoenix brings D major back at 17.
const COSMOS = line(
  `69:16 | 74:8 76:8 | 78:12 76:4 | 81:4 86:4 88:8 | 90:4 92:4 88:8 | 90:6 88:2 85:4 81:4 | 78:4 81:4 80:4 83:4 | 81:4 85:4 83:4 88:4 |
   74:4 81:4 80:6 78:2 | 76:4 80:4 78:4 73:4 | 74:4 78:4 76:8 | 73:4 76:4 81:4 78:4 | 74:4 81:4 80:4 76:4 |
   74:4 81:4 80:6 78:2 | 76:4 80:4 81:4 78:4 | 78:2 76:2 74:4 76:2 80:2 83:4 | 81:4 85:4 83:4 80:4 |
   81:4 86:2 88:2 90:6 88:2 | 79:4 78:2 79:2 81:4 76:4 | 83:4 81:2 78:2 76:4 85:4 | 81:16`,
);
const COSMOS_CELLO = line(
  `-:16 | -:16 | -:16 | -:16 | -:16 | 54:8 57:8 | 59:8 61:8 | 57:8 59:8 | 57:8 59:8 | 61:8 57:8 | 59:8 56:8 | 57:8 54:8 | 59:8 56:8 |
   57:8 59:8 | 61:8 57:8 | 59:8 56:8 | 57:8 59:8 | 54:4 57:4 62:4 57:4 | 59:4 62:4 61:4 57:4 | 59:4 62:4 61:4 64:4 | -:16`,
);
const COSMOS_HARMONY = harmony(
  `D | D | D | Dadd9 | E/D | Dadd9 | Bm7 C#m7 | D E | D E/D | C#m7 F#m7 | Bm7 E | A F#m | Bm7 E/G# | D E/D | C#m7 F#m7 | Bm7 E | D E | D D/F# | G A/G | Bm7 A | Asus4`,
  66,
);
const cosmos = (c: Ctx): void => {
  const h = COSMOS_HARMONY;
  if (c.bar < 3) return sing(c, COSMOS, piano, solo(c, 0.1));
  if (c.bar === 20) {
    // The held breath: one high thread.
    if (c.i === 0) violin(c.g, c.t, 81, c.sd * 15, solo(c, 0.035));
    return;
  }
  bed(c, h, warm, c.bar < 6 ? solo(c, 0.022) : 0.035);
  if (c.bar < 6) {
    sing(c, COSMOS, glass, solo(c, 0.06));
    if (c.bar > 3) broken(c, h, [null, null, null, 2, null, null, 3, null], harp, solo(c, 0.018));
    if (c.bar === 5) sing(c, COSMOS_CELLO, cello, 0.07);
    return;
  }
  sing(c, COSMOS_CELLO, cello, 0.075);
  root(c, h, c.bar >= 13 ? upright : felt, 0.12);
  if (c.bar < 8) {
    sing(c, COSMOS, glass, 0.12);
    broken(c, h, [1, 2, 3, 11], harp, 0.035 + (c.bar - 6) * 0.015, 2);
  } else if (c.bar === 8) {
    sing(c, COSMOS, violin, 0.1);
    sing(c, COSMOS, frenchHorn, 0.06, -12);
    broken(c, h, [1, 2, 3, 11, 12, 11, 3, 2], harp, 0.035, 2);
  } else if (c.bar < 13) {
    sing(c, COSMOS, c.bar % 2 ? flute : violin, 0.12);
    // Three against four: planets that do not line up.
    if ((c.bar * 16 + c.i) % 3 === 0) harp(c.g, c.t, on(c, h).chord[1 + (((c.bar * 16 + c.i) / 3) % 3)]! + 12, c.sd * 4, 0.045);
  } else if (c.bar < 17) {
    sing(c, COSMOS, violin, 0.1);
    broken(c, h, [1, 3, 2, 13, 3, 12], glass, 0.045, 2);
    if (c.i % 8 === 0 || c.i === 14) boom(c.g, c.t, 0.2, 90, 0.4);
    if (c.i % 4 === 2) air(c.g, c.t, 0.03);
  } else {
    sing(c, COSMOS, trumpets, 0.075, c.bar === 17 ? -12 : 0);
    sing(c, COSMOS, violin, 0.075);
    broken(c, h, [11, 3, 2, 1], harp, 0.035, 2);
    if (c.i === 6 || c.i === 8 || c.i === 14) taiko(c.g, c.t, 0.2);
  }
};
const COSMOS_CODA = line('83:6 81:2 76:8 | 78:4 74:4 79:4 76:4 | 69:2 74:1 76:1 78:4 76:2 74:6');
const COSMOS_CODA_HARMONY = harmony('Gadd9 A/G | D/F# Em7 | D');

const universe = show('universe', {
  chords: [HOME_D],
  theme: COSMOS,
  voice: strings,
  hit: (c) => {
    boom(c.g, c.t, 0.3, 80, 0.7);
    if (c.e >= 0.8) air(c.g, c.t, 0.07, 1.6, 4500);
  },
  hush: cosmos,
  play: cosmos,
  coda(c) {
    const x = { ...c, bar: c.bar - 1 };
    const fade = [1, 0.85, 0.75][x.bar]!;
    sing(x, COSMOS_CODA, piano, 0.11 * fade);
    if (x.bar < 2) sing(x, COSMOS_CODA, glass, 0.04 * fade, 12);
    bed(x, COSMOS_CODA_HARMONY, warm, 0.03 * fade);
    root(x, COSMOS_CODA_HARMONY, felt, 0.08 * fade);
  },
});

// ---- One Sky, One World ----------------------------------------------------

// Twelve acts, every melody a relative of the motif: D, B minor, G, C, A minor, A, D lydian, and home to D.
const ACTS = [0, 3, 7, 10, 13, 16, 19, 23, 25, 28] as const;
const actOf = (bar: number): number => ACTS.filter((from) => bar >= from).length - 1;

const WORLD = line(
  `69:16 | 69:4 74:4 76:8 | 69:4 74:2 76:2 78:6 76:2 |
   66:4 71:2 73:2 74:6 73:2 | 71:3 74:1 78:4 79:4 78:4 | 79:4 78:2 74:2 73:8 | 74:2 73:2 71:4 74:4 72:4 |
   74:4 79:2 81:2 83:6 81:2 | 79:4 76:2 79:2 84:6 83:2 | 81:3 79:3 76:2 77:4 74:4 |
   67:4 72:2 74:2 76:6 74:2 | 72:4 69:2 72:2 77:4 74:4 | 76:3 77:3 76:2 74:4 71:2 68:2 |
   76:4 81:2 83:2 84:6 83:2 | 81:4 77:2 81:2 83:6 79:2 | 79:4 76:4 80:4 76:4 |
   76:2 -:1 81:1 -:1 83:1 -:1 85:3 83:2 81:2 83:2 | 86:2 -:1 85:2 83:1 81:2 83:3 80:3 83:2 | 85:2 -:1 81:2 78:1 81:2 86:3 88:3 90:2 |
   81:8 86:8 | 88:6 90:2 92:8 | 90:4 86:2 90:2 92:4 88:4 | 93:6 90:2 88:4 85:4 |
   69:4 74:2 76:2 78:6 76:2 | 74:4 71:2 74:2 79:6 78:2 |
   79:3 78:3 76:2 78:4 74:4 | 76:3 74:3 71:2 73:4 76:4 | 83:3 81:3 79:2 81:4 -:4`,
);
const WORLD_CELLO = line(
  `-:16 | -:16 | -:16 | -:16 | 59:8 55:8 | 55:8 57:8 | 59:8 57:4 54:4 | 59:8 55:8 | 55:8 60:8 | 57:8 59:8 |
   -:16 | -:16 | 60:8 59:4 56:4 | 57:8 60:8 | 62:4 57:4 59:8 | 60:8 59:4 56:4 | -:16 | -:16 | -:16 | -:16 | -:16 | 59:8 61:8 | 57:4 62:4 61:4 64:4 |
   54:8 57:4 61:4 | 62:6 59:2 55:4 59:4 | 55:4 59:4 57:4 54:4 | 59:4 62:4 57:4 64:4 | 62:4 59:4 61:4 -:4`,
);
const WORLD_HARMONY = harmony(
  `D | D | D D/C# | Bm | G | Em F#m | Bm D7 | G G/B | Em7 C | Am7 G7 | C C/E | F G/F | Am7 E7 | Am Am/G | Dm7 G7 | C E7 | A | D E | F#m D |
   Dadd9 | E/D | Bm7 C#m7 | D A7 | D D/C# | Bm G | Em7 D/F# | Bm7 A/C# | G A | A | A | D`,
);

/** 5 on the last beat of bar 28, then 4-3-2-1: a deep tick and a bell that climbs to the F# of midnight. */
const COUNT = [69, 71, 73, 74, 76] as const;
function countdown(c: Ctx): void {
  const k = c.bar === 28 ? (c.i === 12 ? 0 : -1) : c.i % 4 === 0 ? 1 + (c.i >> 2) : -1;
  if (k < 0) return;
  boom(c.g, c.t, solo(c, 0.13 + k * 0.012), 95, 0.35);
  c.g.bell(c.t, hz(COUNT[k]! + 12), 1.4, solo(c, 0.065));
}

const oneSkyActs: readonly ((c: Ctx) => void)[] = [
  // Silence before midnight: the motif, one more note each bar.
  (c) => {
    sing(c, WORLD, piano, solo(c, 0.1));
    if (c.bar === 2) bed(c, WORLD_HARMONY, warm, solo(c, 0.018));
  },
  // Japan: koto, a bell, water.
  (c) => {
    sing(c, WORLD, koto, 0.2);
    if (c.i === 0) c.g.bell(c.t, hz(on(c, WORLD_HARMONY).chord[2]!), 2.4, 0.05);
    broken(c, WORLD_HARMONY, [null, null, 1, null, 2, null, 3, null], harp, 0.055);
    bed(c, WORLD_HARMONY, warm, c.bar > 3 ? 0.03 : 0.04);
  },
  // Cities of light: a pulse, running lights, bright brass.
  (c) => {
    sing(c, WORLD, trumpets, 0.09);
    broken(c, WORLD_HARMONY, [11, 2, 3, 2, 12, 2, 3, 2], synth, 0.022, 1);
    if (c.i % 4 === 0) boom(c.g, c.t, 0.2, 110, 0.2);
    if (c.i % 4 === 2) bass(c.g, c.t, on(c, WORLD_HARMONY).chord[0]! + 12, c.sd * 1.8, 0.08, 'sawtooth');
    if (c.i % 8 === 4) skin(c.g, c.t, 0.09);
    bed(c, WORLD_HARMONY, warm, 0.028);
  },
  // Harbours: string ostinato and a horn over the water.
  (c) => {
    sing(c, WORLD, frenchHorn, 0.115);
    if (c.bar > 10) sing(c, WORLD, violin, 0.045, 12);
    broken(c, WORLD_HARMONY, [1, null, 3, null, 2, null, 3, null], strings, 0.036, 2);
    walk(c, WORLD_HARMONY, upright, 0.115);
    if (c.i % 8 === 0 || c.i === 6) taiko(c.g, c.t, 0.14);
  },
  // Romance: accordion, harp in threes, a cello answering.
  (c) => {
    sing(c, WORLD, accordion, 0.075);
    if (c.i % 4 === 0) for (let k = 0; k < 3; k++) harp(c.g, c.t + (k * c.sd * 4) / 3, on(c, WORLD_HARMONY).chord[1 + ((k + (c.i >> 2)) % 3)]!, c.sd * 3, 0.045);
    root(c, WORLD_HARMONY, upright, 0.12);
  },
  // Festival of nations.
  (c) => {
    sing(c, WORLD, trumpets, 0.11);
    sing(c, WORLD, reed, 0.1, -12);
    if (c.i % 8 === 4) boom(c.g, c.t, 0.24, 85, 0.3);
    skin(c.g, c.t, [0.05, 0.016, 0.028, 0.06][c.i % 4]!, 3800, 0.04);
    if ([0, 3, 6, 10, 12].includes(c.i)) wood(c.g, c.t, 0.05, c.i % 3 ? 1150 : 860);
    walk(c, WORLD_HARMONY, upright, 0.14);
    if (c.i % 8 === 3 || c.i % 8 === 6) for (const n of on(c, WORLD_HARMONY).chord.slice(1)) guitar(c.g, c.t, n, c.sd, 0.04);
  },
  // The living universe: hushed, then rising all the way home.
  (c) => {
    sing(c, WORLD, glass, c.bar === 19 ? solo(c, 0.06) : c.bar === 20 ? 0.14 : 0.085);
    bed(c, WORLD_HARMONY, warm, c.bar === 19 ? solo(c, 0.02) : 0.03);
    if (c.bar > 19) broken(c, WORLD_HARMONY, [1, 2, 3, 11, 3, 2], harp, c.bar === 20 ? 0.035 : 0.026, 2);
    if (c.bar > 20) {
      root(c, WORLD_HARMONY, upright, 0.12);
      sing(c, WORLD, violin, 0.05, -12);
    }
    if (c.bar === 22 && c.i % 2 === 0) taiko(c.g, c.t, 0.05 + c.i * 0.008);
  },
  // Homecoming.
  (c) => {
    sing(c, WORLD, c.bar === 23 ? guitar : tremolo, c.bar === 23 ? 0.2 : 0.15);
    broken(c, WORLD_HARMONY, [0, null, 2, null, 3, null, 1, null], guitar, 0.085);
    if (c.bar === 24) broken(c, WORLD_HARMONY, KULINTANG, kulintangGong, 0.045);
  },
  // Pilipinas.
  (c) => {
    if (c.bar === 27) {
      // Three great chords, then the held breath before the count.
      if (c.i % 4 === 0 && c.i < 12) {
        for (const n of on(c, WORLD_HARMONY).chord.slice(1)) brass(c.g, c.t, n, c.sd * 3, 0.042);
        upright(c.g, c.t, on(c, WORLD_HARMONY).chord[0]!, c.sd * 3, 0.15);
        boom(c.g, c.t, 0.3);
      }
      return sing(c, WORLD, trumpets, 0.11);
    }
    sing(c, WORLD, tremolo, 0.12);
    sing(c, WORLD, violin, 0.07, 12);
    bed(c, WORLD_HARMONY, warm, 0.032);
    walk(c, WORLD_HARMONY, upright, 0.13);
    broken(c, WORLD_HARMONY, KULINTANG, kulintangGong, 0.032);
    fiesta(c, 0.2);
  },
  countdown,
];
const world = (c: Ctx): void => {
  oneSkyActs[actOf(c.bar)]!(c);
  sing(c, WORLD_CELLO, cello, 0.075);
};

// Pag-asa, then Padayon: the last word is the motif, at rest.
const HOPE = line('78:6 76:2 74:8 | 71:4 74:4 79:6 78:2 | 76:8 73:4 76:4 | 69:4 74:2 76:2 78:6 76:2 | 74:16');
const HOPE_CELLO = line('59:8 57:8 | 55:8 59:8 | 57:8 61:8 | 57:8 59:8 | 54:16');
const HOPE_HARMONY = harmony('Bm7 D/F# | Em7 G | A A/G | D/F# G6 | D');

const oneSky = show('onesky', {
  chords: [HOME_D],
  theme: WORLD,
  voice: strings,
  still: (bar) => bar >= 28,
  hit(c) {
    if (c.bar !== 27) boom(c.g, c.t, 0.24, 95, 0.4);
    air(c.g, c.t, 0.05, 1.3, 4500);
  },
  hush: world,
  play: world,
  coda(c) {
    const x = { ...c, bar: c.bar - 1 };
    const fade = [1, 0.85, 0.8, 0.85, 0.75][x.bar]!;
    sing(x, HOPE, piano, 0.11 * fade);
    sing(x, HOPE_CELLO, cello, 0.03 * fade);
    bed(x, HOPE_HARMONY, warm, 0.02 * fade);
    root(x, HOPE_HARMONY, felt, 0.07 * fade);
    if (x.bar === 1 || x.bar === 3) sing(x, HOPE, glass, 0.04, 12);
    if (x.bar === 4 && c.i === 8) glass(c.g, c.t, 86, c.sd * 14, 0.03);
  },
});

// Best of BBOY KIDLAT: one line through the whole festival. D for Cebu, A minor for the koto, F for the gold, back to D
// for Sydney, D as the dominant of Paris's G minor, G for the drones, E flat for the galaxy, G for the phoenix, and home.
// Every city's tune is its own; Omagari, the phoenix and the Philippine scenes are the motif.
const BEST = [
  ...line(`69:4 74:2 76:2 78:6 76:2 | 74:6 71:2 76:8 | 76:4 81:2 83:2 84:6 83:2 | 81:4 77:4 76:8 | 77:12 79:4 | 82:8 79:8`),
  ...SYDNEY.slice(0, 2), ...shifted([DUBAI[1]!], 12), ...shifted([PARIS[0]!], -2), ...shifted(LIGHTS.slice(6, 9), 3),
  ...line(`67:4 72:4 74:4 77:4 | 79:4 82:4 81:8 | 74:4 79:2 81:2 83:6 81:2 | 79:4 81:2 83:2 86:6 88:2 | -:8 81:8`),
  PADAYON[4]!, PADAYON[5]!, PADAYON[7]!, PADAYON[15]!,
  ...line('83:3 86:3 88:2 91:4 -:4'),
];
const BEST_CELLO = [
  ...line(`-:16 | 59:8 57:8 | -:16 | -:16 | 53:8 57:8 | 58:8 60:8 | -:16 | -:16 | -:16 | 58:8 55:8 | -:16 | -:16 | -:16 |
   55:8 58:8 | 58:8 60:8 | 59:4 62:4 59:4 55:4 | 55:4 59:4 57:8 | -:16`),
  PADAYON_CELLO[4]!, PADAYON_CELLO[5]!, PADAYON_CELLO[7]!, PADAYON_CELLO[15]!,
  ...line('55:4 59:4 57:4 -:4'),
];
const BEST_HARMONY = harmony(
  `D | G A | Am | Dm7 C | F | Bb C | D | G Gm | D5 D | Gm Gm/F | C/E | D/F# | G | Cm Bb/D | Eb F/Eb | G G/B | Em7 G/A | A |
   D D/C# | Bm G | G A | D D/F# | G A7`,
);

/** What the scenes sound like, by the bar each one starts on. */
const BEST_ACTS: readonly (readonly [number, (c: Ctx, h: Harmony) => void])[] = [
  // Cebu: the first thing anyone hears is the motif.
  [0, (c, h) => {
    sing(c, BEST, tremolo, 0.3);
    sing(c, BEST, piano, 0.15);
    sing(c, BEST, glass, 0.05, 12);
    broken(c, h, [0, null, 2, null, 3, null, 2, null], guitar, 0.16);
    broken(c, h, KULINTANG, kulintangGong, 0.05);
    if (c.i % 8 === 0) boom(c.g, c.t, 0.25);
    if (c.i % 8 === 6) skin(c.g, c.t, 0.06);
  }],
  // Omagari: koto, wood, and petals that open where it rests.
  [2, (c, h) => {
    sing(c, BEST, koto, 0.34);
    if (c.i === 0) c.g.bell(c.t, hz(on(c, h).chord[1]!), 2.4, 0.09);
    if (c.i === 0 || c.i === 10) wood(c.g, c.t, 0.12, c.i ? 900 : 1300);
    if (c.i === 9 || c.i === 14) for (let k = 0; k < 4; k++) harp(c.g, c.t + (k * c.sd) / 2, IN_SCALE[3 + k + (c.bar % 2)]!, c.sd * 5, 0.06 - k * 0.008);
    bed(c, h, warm, 0.035);
    root(c, h, felt, 0.13);
    if (c.bar === 3 && c.i >= 8 && c.i % 4 === 0) taiko(c.g, c.t, 0.14 + (c.i - 8) * 0.015);
  }],
  // Golden Heaven: two long phrases, and gold falling through the chord.
  [4, (c, h) => {
    sing(c, BEST, violin, 0.1);
    sing(c, BEST, piano, 0.18);
    bed(c, h, warm, 0.055);
    root(c, h, upright, 0.17);
    broken(c, h, [13, null, 12, null, 11, null, 3, null], glass, 0.055, 6);
  }],
  // Sydney: strings under way, a horn over the water.
  [6, (c, h) => {
    sing(c, BEST, trumpets, 0.1);
    sing(c, BEST, frenchHorn, 0.115);
    broken(c, h, [1, null, 3, null, 2, null, 3, null], strings, 0.045, 2);
    walk(c, h, upright, 0.15);
    if (c.i === 6 || c.i === 8 || c.i === 14) boom(c.g, c.t, 0.22);
    if (c.i % 8 === 4) skin(c.g, c.t, 0.12);
  }],
  // Dubai: a reed and an oud on the half step above A, over a hand drum.
  [8, (c, h) => {
    sing(c, BEST, reed, 0.2);
    sing(c, BEST, oud, 0.15, -12);
    if (c.i % 8 === 0 || c.i === 6) root({ ...c, i: 0 }, h, (g, t, n, _d, gain) => upright(g, t, n, c.sd * 3, gain), 0.15);
    if (c.i === 0 || c.i === 6 || c.i === 8) boom(c.g, c.t, 0.24, 100, 0.3);
    if ([2, 3, 5, 10, 12, 13, 15].includes(c.i)) skin(c.g, c.t, c.i === 12 ? 0.12 : 0.06, 3000, 0.05);
    if (c.i % 8 === 4) for (const n of on(c, h).chord.slice(1)) harp(c.g, c.t, n, c.sd * 3, 0.06);
  }],
  // Paris: accordion, harp in threes, a cello.
  [9, (c, h) => {
    sing(c, BEST, accordion, 0.12);
    sing(c, BEST, violin, 0.04, 12);
    if (c.i % 4 === 0) for (let k = 0; k < 3; k++) harp(c.g, c.t + (k * c.sd * 4) / 3, on(c, h).chord[1 + ((k + (c.i >> 2)) % 3)]!, c.sd * 3, 0.075);
    root(c, h, upright, 0.16);
  }],
  // The whale swims in on the note Paris ended with.
  [10, (c, h) => {
    sing(c, BEST, cello, 0.17);
    sing(c, BEST, frenchHorn, 0.11);
    broken(c, h, [null, null, 13, null, null, 12, null, 11], glass, 0.075, 5);
    bed(c, h, warm, 0.03, 2);
    root(c, h, felt, 0.13);
  }],
  // The jeepney.
  [12, (c, h) => {
    sing(c, BEST, synth, 0.09);
    sing(c, BEST, trumpets, 0.06);
    if (c.i % 4 === 2) for (const n of on(c, h).chord.slice(1)) guitar(c.g, c.t, n, c.sd, 0.07);
    walk(c, h, upright, 0.17);
    if (c.i % 8 === 0 || c.i === 11) boom(c.g, c.t, 0.24);
    if (c.i % 8 === 4) skin(c.g, c.t, 0.14);
    if (c.i % 4 === 3) wood(c.g, c.t, 0.07, 1400);
  }],
  // The portal: the harp doubles its pace as the bass climbs.
  [13, (c, h) => {
    sing(c, BEST, glass, 0.17);
    sing(c, BEST, frenchHorn, 0.08, -12);
    bed(c, h, warm, 0.05);
    root(c, h, upright, 0.16);
    if (c.i >= 8 || c.i % 2 === 0) harp(c.g, c.t, on(c, h).chord[1 + (c.i % 3)]! + 12, c.sd * 2, 0.045 + c.i * 0.002);
  }],
  // The galaxy: everything wide, nothing on the beat but the first.
  [14, (c, h) => {
    sing(c, BEST, violin, 0.095);
    sing(c, BEST, frenchHorn, 0.09, -12);
    bed(c, h, warm, 0.045);
    root(c, h, upright, 0.17);
    broken(c, h, [1, 2, 3, 11, 12, 11, 3, 2], harp, 0.04, 3);
    if (c.i % 8 === 4) glass(c.g, c.t, on(c, h).chord[3]! + 12, c.sd * 6, 0.06);
  }],
  // The phoenix: the motif in G, higher every bar.
  [15, (c, h) => {
    sing(c, BEST, trumpets, 0.115);
    sing(c, BEST, violin, 0.105);
    if (c.bar === 15) sing(c, BEST, violin, 0.035, 12);
    bed(c, h, warm, 0.035);
    walk(c, h, upright, 0.15);
    broken(c, h, [11, 3, 2, 1], harp, 0.045, 2);
    if (c.i === 6 || c.i === 8 || c.i === 14) taiko(c.g, c.t, 0.22);
  }],
  // Held breath: one small light on A, the note Padayon starts from.
  [17, (c) => sing(c, BEST, glass, solo(c, 0.05))],
  // Parols, sun and three stars, flag: home, one more layer each bar.
  [18, (c, h) => {
    const k = c.bar - 18;
    // Nothing on the last beat before midnight.
    if (k === 4 && c.i >= 12) return;
    sing(c, BEST, tremolo, k < 3 ? 0.13 : 0.1, k < 3 ? 0 : -12);
    if (k < 2) sing(c, BEST, guitar, 0.11);
    if (k > 0) sing(c, BEST, violin, 0.05 + k * 0.016);
    if (k > 2) sing(c, BEST, trumpets, 0.1, -12);
    if (k < 4 || c.i < 8) bed(c, h, warm, 0.034, k ? 2 : 3);
    else if (c.i === 8) for (const n of on(c, h).chord.slice(1, 3)) warm(c.g, c.t, n, c.sd * 4, 0.03);
    walk(c, h, upright, 0.15);
    broken(c, h, KULINTANG, kulintangGong, 0.036);
    fiesta(c, 0.18 + k * 0.02);
    if (k === 4) {
      if (c.i === 1) c.g.noise({ t: c.t, dur: c.sd * 11, gain: 0.08, attack: c.sd * 10.5, filter: { type: 'bandpass', freq: 400, to: 6000, q: 2 } });
      if (c.i >= 9) skin(c.g, c.t, 0.04 + (c.i - 7) * 0.025);
    }
  }],
];
const bestBar = (c: Ctx): void => {
  BEST_ACTS.filter(([from]) => c.bar >= from).at(-1)![1](c, BEST_HARMONY);
  if (c.bar !== 22 || c.i < 12) sing(c, BEST_CELLO, cello, 0.09);
};
const BEST_CODA = line('69:4 74:2 76:2 78:6 76:2 | 74:16');
const BEST_CODA_HARMONY = harmony('D/F# G6 | D');

const bestReel = show('best', {
  chords: [HOME_D],
  theme: BEST,
  voice: strings,
  still: (bar) => bar === 17 || bar === 22,
  hit(c) {
    if (c.bar === 3 || c.bar === 9) return;
    boom(c.g, c.t, c.e >= 0.8 ? 0.34 : 0.24, 100, 0.45);
    if (c.e >= 0.8) air(c.g, c.t, 0.08, 1.3, 4500);
  },
  hush: bestBar,
  play: bestBar,
  // The motif once more, this time with the step home.
  coda(c) {
    const x = { ...c, bar: c.bar - 1 };
    sing(x, BEST_CODA, piano, 0.13);
    sing(x, BEST_CODA, glass, 0.045, 12);
    bed(x, BEST_CODA_HARMONY, warm, 0.026);
    root(x, BEST_CODA_HARMONY, felt, 0.09);
    if (x.bar === 1 && c.i === 8) glass(c.g, c.t, 81, c.sd * 8, 0.022);
  },
});

/** Levels are measured trims: every track lands at about the same loudness. */
export const HOME_TRACKS = {
  nagaoka: { ...nagaoka, level: 1.48 },
  hanabi: { ...hanabi, level: 1.66 },
  cebu: { ...cebu, level: 1.43 },
  golden: { ...golden, level: 1.63 },
  drones: { ...drones, level: 1.5 },
  universe: { ...universe, level: 1.57 },
  onesky: { ...oneSky, level: 1.8 },
  best: { ...bestReel, level: 1.14 },
} satisfies Record<string, TrackDef>;
