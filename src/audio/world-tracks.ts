/**
 * One original composition per World Festival show. Tempo, length and loudness come from
 * SCORES, so the music and the choreography agree bar by bar. Bar numbers here are 0-based.
 */
import { SCORES, type ShowId } from '../world/score';
import type { TrackDef } from './music';
import { type Group, hz } from './synth';

type Kit = Pick<Group, 'tone' | 'noise' | 'bell'>;
type Voice = (g: Kit, t: number, midi: number, dur: number, gain: number) => void;

/** A theme: per bar, a map from 16th step to [MIDI note, length in 16ths]. */
type Theme = ReadonlyMap<number, readonly [number, number]>[];

/** Parses "note:length" tokens ("-" rests), with bars separated by "|". */
function line(source: string): Theme {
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

// ---- instruments -----------------------------------------------------------

/** Koto, harp, guitar: fast triangle with a quiet, short saw an octave up. */
const pluck: Voice = (g, t, m, dur, gain) => {
  const d = Math.max(0.25, dur);
  g.tone({ t, freq: hz(m), dur: d, gain, type: 'triangle', attack: 0.002 });
  g.tone({ t, freq: hz(m + 12), dur: d * 0.35, gain: gain * 0.25, type: 'sawtooth', attack: 0.002 });
};

/** One-oscillator voices for arpeggios and octave doublings, so busy bars stay cheap. */
const harp: Voice = (g, t, m, dur, gain) => g.tone({ t, freq: hz(m), dur: Math.max(0.25, dur), gain, type: 'triangle', attack: 0.002 });

const soft: Voice = (g, t, m, dur, gain) => {
  g.tone({ t, freq: hz(m), dur, gain, type: 'sawtooth', attack: Math.min(0.12, dur * 0.3), release: dur * 0.3, filter: { type: 'lowpass', freq: 1800 } });
};

const strings: Voice = (g, t, m, dur, gain) => {
  for (const detune of [-8, 8]) {
    g.tone({ t, freq: hz(m), detune, dur, gain: gain * 0.6, type: 'sawtooth', attack: Math.min(0.12, dur * 0.3), release: dur * 0.3, filter: { type: 'lowpass', freq: 2400 } });
  }
};

const brass: Voice = (g, t, m, dur, gain) => {
  for (const detune of [-10, 10]) {
    g.tone({ t, freq: hz(m), detune, dur, gain: gain * 0.65, type: 'sawtooth', attack: 0.05, release: dur * 0.3, filter: { type: 'lowpass', freq: 500, to: 3000 } });
  }
};

/** Rondalla: one string re-picked by a gate, with a soft body underneath. */
const tremolo: Voice = (g, t, m, dur, gain) => {
  g.tone({ t, freq: hz(m), dur, gain, type: 'sawtooth', attack: 0.01, release: Math.min(0.14, dur * 0.5), chop: 14, filter: { type: 'lowpass', freq: 2600 } });
};

const reed: Voice = (g, t, m, dur, gain) => {
  g.tone({ t, freq: hz(m), dur, gain, type: 'sawtooth', attack: 0.03, release: dur * 0.3, vibrato: { rate: 5.5, depth: hz(m) * 0.008 }, filter: { type: 'bandpass', freq: 1400, q: 1.2 } });
};

const synth: Voice = (g, t, m, dur, gain) => {
  g.tone({ t, freq: hz(m), dur, gain, type: 'square', release: Math.min(0.1, dur * 0.4), filter: { type: 'lowpass', freq: 2200 } });
};

const chime: Voice = (g, t, m, dur, gain) => g.bell(t, hz(m), Math.max(0.4, dur), gain);

const horn: Voice = (g, t, m, dur, gain) => {
  g.tone({ t, freq: hz(m), dur, gain, type: 'triangle', attack: Math.min(0.15, dur * 0.3), release: dur * 0.35 });
  g.tone({ t, freq: hz(m), dur, gain: gain * 0.4, type: 'sawtooth', attack: Math.min(0.2, dur * 0.4), release: dur * 0.35, filter: { type: 'lowpass', freq: 900 } });
};

function pad(g: Kit, t: number, notes: readonly number[], dur: number, gain = 0.028, type: OscillatorType = 'triangle'): void {
  for (const n of notes) {
    g.tone({ t, freq: hz(n), dur, gain, type, attack: dur * 0.25, release: dur * 0.3, filter: type === 'sawtooth' ? { type: 'lowpass', freq: 1300 } : undefined });
  }
}

function bass(g: Kit, t: number, m: number, dur: number, gain = 0.14, type: OscillatorType = 'triangle'): void {
  g.tone({ t, freq: hz(m), dur, gain, type, release: dur * 0.4, filter: type === 'sawtooth' ? { type: 'lowpass', freq: 600 } : undefined });
}

/** Any drum with a pitched body: kick, surdo, taiko, timpani. */
function boom(g: Kit, t: number, gain: number, freq = 115, dur = 0.22): void {
  g.tone({ t, freq, to: freq * 0.45, dur, gain });
}

function taiko(g: Kit, t: number, gain: number): void {
  boom(g, t, gain, 95, 0.5);
  g.noise({ t, buffer: 'brown', dur: 0.25, gain: gain * 0.6, filter: { type: 'lowpass', freq: 500 } });
}

function skin(g: Kit, t: number, gain: number, freq = 2200, dur = 0.08): void {
  g.noise({ t, dur, gain, attack: 0.001, filter: { type: 'bandpass', freq, q: 1.5 } });
}

function air(g: Kit, t: number, gain: number, dur = 0.04, freq = 7000): void {
  g.noise({ t, dur, gain, filter: { type: 'highpass', freq } });
}

function wood(g: Kit, t: number, gain: number, freq = 1200): void {
  g.tone({ t, freq, to: freq * 0.8, dur: 0.04, gain, attack: 0.001 });
}

// ---- show runner -----------------------------------------------------------

interface Ctx {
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

interface Show {
  chords: readonly (readonly number[])[];
  /** The voice for quiet bars and the last chord. */
  voice: Voice;
  /** What quiet bars (arc <= 0.25) pick their notes from. */
  theme: Theme;
  /** Downbeat accent for bars with arc >= 0.6. */
  hit(c: Ctx): void;
  play(c: Ctx): void;
  hush?(c: Ctx): void;
}

function sing(c: Ctx, theme: Theme, voice: Voice, gain: number, shift = 0): void {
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

function scaled(g: Group, k: number): Kit {
  return {
    tone: (o) => g.tone({ ...o, gain: o.gain * k }),
    noise: (o) => g.noise({ ...o, gain: o.gain * k }),
    bell: (t, freq, dur, gain) => g.bell(t, freq, dur, gain * k),
  };
}

function show(id: ShowId, s: Show): TrackDef {
  const { bpm, bars, arc } = SCORES[id];
  const end = (bars - 2) * 16;
  const peak = Math.max(...arc);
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
          g.tone({ t, freq: hz(home[0]!), dur: ring, gain: 0.24 });
          air(g, t, 0.2, Math.min(2.8, ring), 3500);
          for (const n of home.slice(1, 4)) s.voice(g, t, n, ring, 0.07);
          g.bell(t, hz(home[1]! + 12), ring, 0.11);
        } else if (step === end + 16 || step === end + 24) {
          g.bell(t, hz(home[step === end + 16 ? 2 : 1]! + 12), sd * 7, 0.025);
        }
        return;
      }
      const e = arc[bar]!;
      const c: Ctx = { g: scaled(g, Math.min(1, 0.08 + e * 0.92)), t, sd, bar, i, e, chord };

      // Riser through the bar before a jump, the peak or the final hit.
      const next = arc[bar + 1] ?? 0;
      const jump = next - e >= 0.2 || (next === peak && e < peak) || (bar + 1) * 16 === end;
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

const upper = (c: Ctx): readonly number[] => c.chord.slice(1);

// ---- themes ----------------------------------------------------------------

// Cebu: D major, the melody the whole festival comes home to.
const CEBU = line(
  `69:4 74:2 76:2 78:6 76:2 | 74:4 71:2 74:2 79:8 | 78:3 81:3 78:2 76:4 74:4 | 76:6 73:2 76:4 -:4 |
   69:4 74:2 76:2 81:6 79:2 | 83:4 81:2 79:2 78:8 | 76:3 78:3 79:2 81:4 76:4 | 74:12 -:4`,
);
const CEBU_CHORDS = [[38, 62, 66, 69], [43, 62, 67, 71], [47, 62, 66, 71], [45, 61, 64, 69]];

// Nagaoka: E minor, slow, ends each phrase reaching upward.
const NAGAOKA = line(
  `71:8 76:4 74:4 | 72:6 71:2 67:8 | 69:4 71:4 74:6 71:2 | 71:12 -:4 |
   71:4 76:4 79:8 | 78:4 76:2 74:2 76:8 | 74:4 78:4 81:4 79:4 | 80:12 -:4`,
);

// Hanabi: miyako-bushi on E (E F A B C), mostly rests.
const HANABI = line(
  `76:4 -:8 77:4 | 76:2 -:6 71:8 | -:4 81:4 83:2 -:6 | 77:3 -:1 76:8 -:4 |
   -:2 83:2 84:4 -:8 | 83:4 -:4 81:4 77:4 | 76:2 77:2 81:4 -:8 | 84:4 83:4 81:2 77:2 76:4`,
);

// Dubai: D hijaz-coloured (D Eb F# G A Bb C).
const DUBAI = line(
  `62:6 63:2 66:4 67:4 | 69:6 70:2 69:4 66:4 | 67:3 69:3 72:2 70:4 69:4 | 66:4 63:4 62:8 |
   74:6 72:2 70:4 69:4 | 70:3 69:3 67:2 66:8 | 69:4 74:4 75:4 74:4 | 72:2 70:2 69:2 66:2 74:8`,
);

const SYDNEY = line(
  `74:6 78:2 81:8 | 79:4 78:2 76:2 74:8 | 76:6 79:2 83:8 | 81:12 -:4 |
   78:4 81:4 86:8 | 85:4 83:2 81:2 79:8 | 78:4 79:4 81:4 83:4 | 85:8 86:8`,
);

const SINGAPORE = line(
  `76:3 79:3 83:2 -:4 81:4 | 79:3 76:3 74:2 -:8 | 76:3 79:3 84:2 -:4 83:4 | 81:6 79:2 78:8 |
   83:3 86:3 88:2 -:4 86:4 | 83:6 81:2 79:8 | 81:3 84:3 88:2 86:4 84:4 | 83:8 87:8`,
);

const LONDON = line(
  `67:8 70:4 74:4 | 75:8 74:4 70:4 | 72:6 74:2 75:4 77:4 | 74:12 -:4 |
   79:4 74:4 70:4 74:4 | 75:6 77:2 79:8 | 80:4 79:4 77:4 75:4 | 74:4 78:4 79:8`,
);

const PARIS = line(
  `76:6 74:2 72:4 69:4 | 71:6 72:2 74:8 | 79:6 77:2 76:4 72:4 | 71:4 68:4 71:8 |
   81:6 79:2 77:4 74:4 | 76:8 72:4 76:4 | 77:4 76:4 74:4 71:4 | 72:4 71:4 69:8`,
);

const HONGKONG = line(
  `74:3 74:3 76:2 79:4 81:4 | 83:6 81:2 79:8 | 81:3 81:3 83:2 86:4 83:4 | 81:4 79:4 76:8 |
   86:3 86:3 83:2 81:4 83:4 | 88:6 86:2 83:8 | 81:2 83:2 86:4 83:4 81:4 | 79:12 -:4`,
);

const SEOUL = line(
  `-:2 72:2 76:4 79:6 76:2 | 77:4 76:2 74:6 -:4 | -:2 71:2 74:4 79:6 74:2 | 76:12 -:4 |
   -:2 76:2 81:4 84:6 83:2 | 81:4 79:2 77:6 -:4 | -:2 74:2 79:4 83:4 86:4 | 84:8 80:8`,
);

const RIO = line(
  `79:3 76:3 79:2 -:2 81:2 79:4 | 77:3 74:3 77:2 -:2 79:2 77:4 | 76:3 72:3 76:2 79:3 81:3 83:2 | 84:6 79:2 -:8 |
   84:2 84:2 83:3 81:3 79:6 | 81:2 81:2 79:3 77:3 74:6 | 76:3 79:3 84:2 83:2 81:2 79:2 83:2 | 84:8 -:8`,
);

const MONTREAL = line(
  `66:12 69:4 | 71:8 73:8 | 74:12 73:4 | 69:16 |
   73:6 76:2 78:8 | 76:4 74:4 71:8 | 74:6 78:2 81:8 | 80:8 76:8`,
);

const LIUYANG = line(
  `69:2 72:2 74:2 76:2 79:8 | 76:4 74:2 72:2 74:8 | 72:2 74:2 76:2 79:2 81:8 | 79:4 76:4 74:8 |
   81:2 84:2 86:2 84:2 81:8 | 79:2 81:2 79:2 76:2 74:8 | 76:4 79:4 81:4 84:4 | 81:12 -:4`,
);

const RHINE = line(
  `65:8 69:4 72:4 | 74:12 72:4 | 70:8 69:4 67:4 | 67:8 64:8 |
   72:8 77:4 76:4 | 74:8 70:4 74:4 | 72:4 69:4 70:4 67:4 | 65:16`,
);

const NEWYORK = line(
  `-:2 70:2 74:3 75:1 77:6 -:2 | 79:3 77:3 74:2 -:8 | -:2 72:2 75:3 77:1 79:6 -:2 | 81:3 79:3 77:2 -:8 |
   82:6 81:2 77:4 74:4 | 79:3 82:3 84:2 -:8 | 82:3 79:3 75:2 77:3 79:3 81:2 | 82:8 -:8`,
);

const TAIPEI_SCALE = [57, 60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84, 86, 88, 91, 93, 96];
const TAIPEI = line(
  `81:4 -:4 79:2 81:6 | 84:4 -:4 81:2 79:6 | 76:3 79:3 81:2 86:8 | 84:6 81:2 79:8 |
   88:4 -:4 86:2 84:6 | 86:4 84:4 81:8 | 84:3 86:3 88:2 91:8 | 88:12 -:4`,
);

// ---- the shows -------------------------------------------------------------

const nagaoka = show('nagaoka', {
  chords: [[40, 59, 64, 67], [36, 60, 64, 67], [43, 59, 62, 67], [47, 59, 63, 66]],
  theme: NAGAOKA,
  voice: pluck,
  hit(c) {
    c.g.bell(c.t, hz(c.chord[1]! - 12), 2.6, 0.16);
    if (c.e >= 0.9) taiko(c.g, c.t, 0.5);
    else boom(c.g, c.t, 0.2, 80, 0.6);
  },
  play(c) {
    if (c.i === 0) {
      pad(c.g, c.t, upper(c), c.sd * 18, 0.03);
      bass(c.g, c.t, c.chord[0]!, c.sd * 16, 0.1, 'sine');
    }
    sing(c, NAGAOKA, pluck, 0.09);
    if (c.e >= 0.5 && c.i % 4 === 2) pluck(c.g, c.t, upper(c)[(c.i >> 2) % 3]!, c.sd * 5, 0.035);
    if (c.e >= 0.75) sing(c, NAGAOKA, soft, 0.04, -12);
    if (c.e >= 0.9 && (c.i === 8 || c.i === 11)) taiko(c.g, c.t, 0.3);
  },
});

const hanabi = show('hanabi', {
  chords: [[40, 59, 64, 69], [45, 57, 64, 71], [41, 60, 65, 69], [40, 59, 64, 71]],
  theme: HANABI,
  voice: pluck,
  // One bell per flower.
  hit: (c) => c.g.bell(c.t, hz(c.chord[2]! + 12), 3, 0.18),
  play(c) {
    sing(c, HANABI, pluck, 0.13);
    if (c.e >= 0.45 && c.i === 0) bass(c.g, c.t, c.chord[0]!, c.sd * 12, 0.08, 'sine');
    if (c.e >= 0.7 && c.i === 0) pad(c.g, c.t, upper(c).slice(0, 2), c.sd * 16, 0.02);
    if (c.e >= 0.85) sing(c, HANABI, pluck, 0.05, -12);
    if (c.e >= 1 && (c.i === 8 || c.i === 14)) taiko(c.g, c.t, 0.28);
  },
});

const dubai = show('dubai', {
  chords: [[38, 57, 62, 66], [39, 58, 63, 67], [43, 58, 62, 67], [38, 57, 62, 66]],
  theme: DUBAI,
  voice: brass,
  hit(c) {
    taiko(c.g, c.t, 0.5);
    boom(c.g, c.t, 0.4, 60, 0.8);
    air(c.g, c.t, 0.09, 1.5, 4000);
  },
  play(c) {
    if (c.i === 3 || c.i === 6 || c.i === 10) boom(c.g, c.t, 0.18, 140);
    if (c.i === 8) boom(c.g, c.t, 0.3, 75, 0.4);
    if (c.e >= 0.45 && (c.i % 4 === 2 || c.i === 15)) skin(c.g, c.t, 0.07, 3200, 0.05);
    if (c.i === 0) {
      bass(c.g, c.t, c.chord[0]! - 12, c.sd * 16, 0.16, 'sawtooth');
      // Brass-like swell on the harmony.
      for (const n of upper(c)) c.g.tone({ t: c.t, freq: hz(n - 12), dur: c.sd * 16, gain: 0.025, type: 'sawtooth', attack: c.sd * 10, release: c.sd * 4, filter: { type: 'lowpass', freq: 400, to: 1900 } });
    }
    sing(c, DUBAI, reed, 0.11);
    if (c.e >= 0.75) sing(c, DUBAI, synth, 0.02, 12);
  },
});

const sydney = show('sydney', {
  chords: [[38, 62, 66, 69], [43, 62, 67, 71], [40, 64, 67, 71], [45, 61, 64, 69]],
  theme: SYDNEY,
  voice: strings,
  hit(c) {
    boom(c.g, c.t, 0.45, 100, 0.5);
    air(c.g, c.t, 0.1, 1.2, 4500);
  },
  play(c) {
    // Driving ostinato: root, fifth, third in eighths.
    const tones = upper(c);
    if (c.i % 2 === 0) strings(c.g, c.t, tones[[0, 2, 1, 2][(c.i >> 1) % 4]!]!, c.sd * 1.6, 0.055);
    if (c.i % 4 === 0 && c.e >= 0.45) bass(c.g, c.t, c.chord[0]!, c.sd * 3, 0.14);
    sing(c, SYDNEY, horn, 0.09);
    if (c.e >= 0.65 && c.i % 8 === 4) skin(c.g, c.t, 0.14);
    if (c.e >= 0.7 && (c.i === 6 || c.i === 8 || c.i === 14)) boom(c.g, c.t, 0.22);
    if (c.e >= 0.85) sing(c, SYDNEY, harp, 0.045, 12);
  },
});

const singapore = show('singapore', {
  chords: [[40, 64, 67, 71], [36, 64, 67, 72], [45, 64, 69, 72], [47, 63, 66, 71]],
  theme: SINGAPORE,
  voice: synth,
  hit(c) {
    boom(c.g, c.t, 0.5, 140, 0.3);
    c.g.bell(c.t, hz(c.chord[1]! + 24), 1.2, 0.07);
  },
  play(c) {
    const tones = upper(c);
    const step = [0, 1, 2, 1][c.i % 4]!;
    if (c.e >= 0.3) synth(c.g, c.t, tones[step]! + (c.i % 8 < 4 ? 0 : 12), c.sd * 0.8, 0.025);
    if (c.e >= 0.45 && c.i % 4 === 0) boom(c.g, c.t, 0.32, 130, 0.16);
    if (c.e >= 0.55 && c.i % 4 === 2) air(c.g, c.t, 0.06, 0.035, 8000);
    if (c.e >= 0.65 && c.i % 8 === 4) skin(c.g, c.t, 0.11, 1800, 0.06);
    if (c.i === 0 || c.i === 10) bass(c.g, c.t, c.chord[0]!, c.sd * 5, 0.14);
    if (c.i === 0) pad(c.g, c.t, tones, c.sd * 16, 0.018);
    if (c.e >= 0.5) sing(c, SINGAPORE, chime, 0.065);
  },
});

const london = show('london', {
  chords: [[43, 58, 62, 67], [39, 58, 63, 67], [41, 60, 65, 68], [38, 57, 62, 66]],
  theme: LONDON,
  voice: brass,
  hit(c) {
    boom(c.g, c.t, 0.55, 90, 0.7);
    c.g.bell(c.t, hz(43), 2.4, 0.2);
    air(c.g, c.t, c.bar === 4 ? 0.22 : 0.08, 1.8, 3000);
  },
  // The first two bars are only the clock and a distant line.
  hush(c) {
    if (c.i % 4 === 0) wood(c.g, c.t, 0.2, c.i % 8 === 0 ? 2100 : 1600);
    if (c.i === 0 && c.bar % 2 === 1) pad(c.g, c.t, [43, 55], c.sd * 16, 0.04);
  },
  play(c) {
    if (c.bar < 4) {
      if (c.i % 4 === 0) {
        wood(c.g, c.t, 0.22, c.i % 8 === 0 ? 2100 : 1600);
        // Countdown toll, once a beat, swelling.
        c.g.bell(c.t, hz(55), c.sd * 6, 0.12 + ((c.bar - 2) * 4 + c.i / 4) * 0.022);
      }
      if (c.i === 0) pad(c.g, c.t, [43, 50], c.sd * 16, 0.04, 'sawtooth');
      return;
    }
    if (c.i % 2 === 0) wood(c.g, c.t, 0.04, c.i % 4 ? 1600 : 2100);
    if (c.i === 0 || c.i === 7 || c.i === 8) boom(c.g, c.t, 0.34);
    if (c.i === 4 || c.i === 12) skin(c.g, c.t, 0.2, 1500, 0.14);
    if (c.i % 2 === 0) bass(c.g, c.t, c.chord[0]! - (c.i % 8 === 0 ? 12 : 0), c.sd * 1.7, 0.13, 'sawtooth');
    if (c.i === 0) pad(c.g, c.t, upper(c), c.sd * 16, 0.028, 'sawtooth');
    sing(c, LONDON, brass, 0.085);
    if (c.e >= 0.85) sing(c, LONDON, soft, 0.04, 12);
  },
});

const paris = show('paris', {
  chords: [[45, 57, 60, 64], [43, 59, 62, 67], [48, 60, 64, 67], [40, 59, 64, 68]],
  theme: PARIS,
  voice: strings,
  hit(c) {
    boom(c.g, c.t, 0.3, 90, 0.5);
    c.g.bell(c.t, hz(c.chord[1]! + 24), 2, 0.1);
  },
  play(c) {
    // Harp in groups of three across each beat.
    if (c.i % 4 === 0) {
      const tones = upper(c);
      const run = [0, 1, 2, 1, 2, 0, 2, 1, 0, 1, 2, 1];
      for (let k = 0; k < 3; k++) {
        const n = (c.i / 4) * 3 + k;
        harp(c.g, c.t + (k * c.sd * 4) / 3, tones[run[n]!]! + (n >= 4 && n < 8 ? 12 : 0), c.sd * 3, 0.04);
      }
    }
    if (c.i === 0) bass(c.g, c.t, c.chord[0]!, c.sd * 14, 0.12);
    sing(c, PARIS, strings, 0.1);
    if (c.e >= 0.55 && c.i === 0) pad(c.g, c.t, upper(c).slice(0, 2), c.sd * 17, 0.026);
    if (c.e >= 0.85) sing(c, PARIS, soft, 0.045, -12);
  },
});

const hongkong = show('hongkong', {
  chords: [[43, 62, 67, 71], [40, 64, 67, 71], [36, 64, 67, 72], [38, 62, 66, 69]],
  theme: HONGKONG,
  voice: brass,
  hit(c) {
    boom(c.g, c.t, 0.5, 100, 0.4);
    // Gong.
    c.g.bell(c.t, hz(50), 2, 0.17);
    air(c.g, c.t, 0.1, 1, 3000);
  },
  play(c) {
    if (c.i === 0 || c.i === 3 || c.i === 8 || c.i === 10) boom(c.g, c.t, 0.28, 130);
    if (c.i === 4 || c.i === 12 || (c.e >= 0.7 && (c.i === 14 || c.i === 15))) skin(c.g, c.t, 0.14, 900, 0.1);
    if (c.e >= 0.55 && c.i % 2 === 0) wood(c.g, c.t, 0.05, c.i % 4 ? 900 : 1300);
    if (c.i % 4 === 0) bass(c.g, c.t, c.chord[0]! + (c.i % 8 ? 7 : 0), c.sd * 3, 0.13);
    sing(c, HONGKONG, brass, 0.085);
    if (c.e >= 0.65 && c.i === 6) for (const n of upper(c).slice(0, 2)) brass(c.g, c.t, n, c.sd * 2, 0.04);
    if (c.e >= 0.85) sing(c, HONGKONG, harp, 0.045, 12);
  },
});

const seoul = show('seoul', {
  chords: [[48, 60, 64, 67], [41, 60, 65, 69], [43, 59, 62, 67], [45, 60, 64, 69]],
  theme: SEOUL,
  voice: synth,
  hit(c) {
    boom(c.g, c.t, 0.45, 120, 0.3);
    air(c.g, c.t, 0.09, 1.1, 5000);
    c.g.bell(c.t, hz(c.chord[1]! + 24), 1.5, 0.06);
  },
  play(c) {
    // Pads breathe after each beat, as if ducked by the kick.
    if (c.i % 4 === 1) pad(c.g, c.t, upper(c), c.sd * 3.4, c.e >= 0.5 ? 0.035 : 0.025, 'sawtooth');
    if (c.e >= 0.5 && c.i % 4 === 0) boom(c.g, c.t, 0.3, 120, 0.18);
    if (c.e >= 0.6 && c.i % 8 === 4) skin(c.g, c.t, 0.13, 1700, 0.12);
    if (c.e >= 0.7 && c.i % 4 === 2) air(c.g, c.t, 0.05);
    if (c.i % 2 === 0 && c.e >= 0.4) bass(c.g, c.t, c.chord[0]!, c.sd * 1.5, c.i % 4 ? 0.12 : 0.05);
    if (c.e < 0.4 && c.i === 0) bass(c.g, c.t, c.chord[0]!, c.sd * 14, 0.1);
    sing(c, SEOUL, reed, 0.11);
    if (c.e >= 0.85) sing(c, SEOUL, synth, 0.025, 12);
  },
});

const rio = show('rio', {
  chords: [[36, 60, 64, 67], [38, 62, 65, 69], [43, 59, 62, 65], [36, 60, 64, 67]],
  theme: RIO,
  voice: brass,
  hit(c) {
    boom(c.g, c.t, 0.5, 90, 0.5);
    air(c.g, c.t, 0.11, 0.9, 4000);
    // Whistle, only at the top.
    if (c.e >= 0.95) c.g.tone({ t: c.t, freq: 2350, dur: 0.3, gain: 0.04, release: 0.04, chop: 24 });
  },
  play(c) {
    // Surdo answers on two and four.
    if (c.i % 8 === 4) boom(c.g, c.t, 0.34, 85, 0.35);
    else if (c.i % 8 === 0) boom(c.g, c.t, 0.18, 110, 0.14);
    // Caixa.
    if (c.e >= 0.4) skin(c.g, c.t, [0.07, 0.025, 0.04, 0.09][c.i % 4]!, 3800, 0.04);
    // Agogo, two tones.
    if (c.e >= 0.6 && [0, 3, 6, 10, 12].includes(c.i)) wood(c.g, c.t, 0.06, c.i % 3 ? 1150 : 860);
    if (c.i === 0 || c.i === 6 || c.i === 8 || c.i === 14) bass(c.g, c.t, c.chord[0]! + (c.i === 6 || c.i === 14 ? 7 : 0), c.sd * 2, 0.13);
    if (c.i === 2 || c.i === 5 || c.i === 11) for (const n of upper(c)) pluck(c.g, c.t, n, c.sd, 0.022);
    sing(c, RIO, reed, 0.11);
    if (c.e >= 0.85) sing(c, RIO, soft, 0.04, -12);
  },
});

const montreal = show('montreal', {
  chords: [[38, 57, 62, 66], [45, 57, 61, 64], [43, 59, 62, 66], [47, 57, 62, 66]],
  theme: MONTREAL,
  voice: horn,
  hit(c) {
    taiko(c.g, c.t, 0.4);
    air(c.g, c.t, 0.11, 2.2, 3500);
    c.g.bell(c.t, hz(c.chord[2]! + 12), 2.6, 0.1);
  },
  play(c) {
    if (c.i === 0) {
      pad(c.g, c.t, upper(c), c.sd * 20, 0.032);
      bass(c.g, c.t, c.chord[0]!, c.sd * 16, 0.12, 'sine');
    }
    sing(c, MONTREAL, horn, 0.1);
    if (c.i % 6 === 3) pluck(c.g, c.t, upper(c)[(c.bar + c.i) % 3]! + 12, c.sd * 8, 0.035);
    // Calm gives way to full all at once.
    if (c.e >= 0.6) {
      if (c.i === 0 || c.i === 10) boom(c.g, c.t, 0.36);
      if (c.i % 8 === 4) skin(c.g, c.t, 0.17, 1300, 0.2);
      if (c.i % 4 === 2) bass(c.g, c.t, c.chord[0]! + 12, c.sd * 1.6, 0.07, 'sawtooth');
      sing(c, MONTREAL, soft, 0.05, 12);
    }
  },
});

const liuyang = show('liuyang', {
  chords: [[45, 57, 64, 69], [41, 57, 60, 65], [48, 60, 64, 67], [43, 55, 62, 67]],
  theme: LIUYANG,
  voice: strings,
  hit(c) {
    taiko(c.g, c.t, 0.55);
    c.g.bell(c.t, hz(c.chord[1]!), 2, 0.12);
  },
  play(c) {
    if (c.i === 0 || c.i === 8 || (c.e >= 0.65 && (c.i === 6 || c.i === 14))) boom(c.g, c.t, 0.34, 90, 0.35);
    if (c.e >= 0.55 && (c.i === 4 || c.i === 11 || c.i === 12)) skin(c.g, c.t, 0.11, 700, 0.12);
    sing(c, LIUYANG, pluck, 0.11);
    // Bright running answer in the second half of the bar.
    if (c.e >= 0.45 && c.i >= 10) pluck(c.g, c.t, upper(c)[c.i % 3]! + (c.i >= 13 ? 24 : 12), c.sd * 2, 0.03);
    if (c.i === 0) bass(c.g, c.t, c.chord[0]!, c.sd * 14, 0.14);
    if (c.e >= 0.65 && c.i === 0) pad(c.g, c.t, upper(c), c.sd * 16, 0.022, 'sawtooth');
    if (c.e >= 0.85) sing(c, LIUYANG, soft, 0.05, -12);
  },
});

const rhine = show('rhine', {
  chords: [[41, 57, 60, 65], [46, 58, 62, 65], [43, 58, 62, 67], [48, 55, 60, 64]],
  theme: RHINE,
  voice: horn,
  hit(c) {
    boom(c.g, c.t, 0.34, 75, 0.9);
    c.g.bell(c.t, hz(c.chord[1]!), 2.8, 0.11);
    air(c.g, c.t, 0.04, 2, 5000);
  },
  play(c) {
    if (c.i === 0) {
      // Low strings and a horn chorale.
      strings(c.g, c.t, c.chord[0]!, c.sd * 16, 0.09);
      for (const n of upper(c)) soft(c.g, c.t, n, c.sd * 16, 0.02);
    }
    if (c.e >= 0.4 && c.i === 8) strings(c.g, c.t, c.chord[0]! + 7, c.sd * 8, 0.05);
    sing(c, RHINE, horn, 0.11);
    // Gentle rocking in threes, like water.
    if (c.e >= 0.5 && c.i % 8 === 4) {
      for (let k = 0; k < 6; k++) harp(c.g, c.t + (k * c.sd * 4) / 3, upper(c)[k % 3]! + 12, c.sd * 3, 0.022);
    }
    if (c.e >= 0.8) sing(c, RHINE, soft, 0.05, 12);
    if (c.e >= 1 && c.i === 8) boom(c.g, c.t, 0.26, 70, 0.7);
  },
});

const newyork = show('newyork', {
  chords: [[46, 62, 65, 69], [43, 62, 65, 70], [48, 63, 67, 70], [41, 63, 65, 69]],
  theme: NEWYORK,
  voice: brass,
  hit(c) {
    boom(c.g, c.t, 0.42, 100, 0.3);
    air(c.g, c.t, 0.14, 1.3, 4500);
    for (const n of upper(c)) brass(c.g, c.t, n, c.sd * 3, 0.04);
  },
  play(c) {
    // Walking bass: root, third, fifth, leading note.
    if (c.i % 4 === 0) {
      const next = c.chord[0]!;
      bass(c.g, c.t, [next, next + 4, next + 7, next + 9][c.i / 4]!, c.sd * 3.6, 0.15);
    }
    const swung = c.t + (c.i % 4 === 2 ? c.sd * 0.6 : 0);
    if (c.i % 4 === 0 || c.i % 8 === 6) air(c.g, swung, 0.05, 0.09, 8000);
    if (c.e >= 0.5 && c.i % 8 === 4) skin(c.g, c.t, 0.1, 2500, 0.08);
    if (c.e >= 0.6 && (c.i === 10 || c.i === 15)) for (const n of upper(c)) brass(c.g, c.t, n, c.sd, 0.03);
    sing(c, NEWYORK, reed, 0.11);
    if (c.e >= 0.75) sing(c, NEWYORK, soft, 0.05, -12);
  },
});

const taipei = show('taipei', {
  chords: [[45, 57, 64, 69], [45, 60, 64, 69], [41, 60, 65, 69], [43, 62, 67, 71]],
  theme: TAIPEI,
  voice: synth,
  hit(c) {
    boom(c.g, c.t, 0.5, 150, 0.35);
    air(c.g, c.t, 0.11, 0.8, 5000);
  },
  play(c) {
    // The sequence climbs one scale step every bar.
    const from = c.bar % 9;
    if (c.i % 2 === 0) synth(c.g, c.t, TAIPEI_SCALE[from + [0, 2, 4, 2, 5, 4, 7, 5][c.i / 2]!]!, c.sd * 0.9, 0.035);
    if (c.e >= 0.45 && c.i % 4 === 0) boom(c.g, c.t, 0.32, 140, 0.15);
    if (c.e >= 0.55 && c.i % 4 === 2) skin(c.g, c.t, 0.06, 5000, 0.03);
    if (c.e >= 0.65 && (c.i === 3 || c.i === 11)) wood(c.g, c.t, 0.09, 2600);
    if (c.i === 0 || c.i === 6 || c.i === 12) bass(c.g, c.t, c.chord[0]!, c.sd * 3, 0.13, 'sawtooth');
    if (c.i === 0) pad(c.g, c.t, upper(c), c.sd * 16, 0.02);
    // Countdown beeps into the finale.
    if ((c.bar === 10 || c.bar === 11) && c.i % 4 === 0) {
      c.g.tone({ t: c.t, freq: c.bar === 11 && c.i === 12 ? 1760 : 880, dur: 0.12, gain: 0.11, type: 'square', release: 0.02 });
    }
    if (c.e >= 0.65) sing(c, TAIPEI, chime, 0.055);
  },
});

/** Kulintang-like gong pattern drawn from the chord. */
function kulintang(c: Ctx, gain: number): void {
  // The hit already rings a bell on loud downbeats.
  if (![0, 3, 6, 8, 11, 14].includes(c.i) || (c.i === 0 && c.e >= 0.6)) return;
  const tones = upper(c);
  c.g.bell(c.t, hz(tones[(c.i + c.bar) % 3]! + 12), c.sd * 3, gain);
}

function fiesta(c: Ctx, gain: number): void {
  if (c.i === 0 || c.i === 6 || c.i === 8 || c.i === 11) boom(c.g, c.t, gain);
  if (c.i === 4 || c.i === 12 || c.i === 14 || c.i === 15) skin(c.g, c.t, gain * 0.5);
  if (c.i % 4 === 2 || c.i === 7) wood(c.g, c.t, gain * 0.25);
}

const cebu = show('cebu', {
  chords: CEBU_CHORDS,
  theme: CEBU,
  voice: tremolo,
  hit(c) {
    boom(c.g, c.t, 0.45, 100, 0.45);
    c.g.bell(c.t, hz(c.chord[1]! + 12), 1.8, 0.09);
    if (c.e >= 0.8) air(c.g, c.t, 0.11, 1.4, 4500);
  },
  play(c) {
    sing(c, CEBU, tremolo, 0.075);
    if (c.i === 0 || c.i === 8) bass(c.g, c.t, c.chord[0]!, c.sd * 7, 0.14);
    if (c.e < 0.6 && c.i % 4 === 2) pluck(c.g, c.t, upper(c)[c.i >> 2 > 1 ? 1 : 2]!, c.sd * 3, 0.04);
    if (c.e >= 0.45) kulintang(c, c.e >= 0.7 ? 0.045 : 0.03);
    if (c.e >= 0.55) fiesta(c, c.e >= 0.7 ? 0.32 : 0.2);
    if (c.i === 0) pad(c.g, c.t, upper(c), c.sd * 16, 0.02);
    // After the silence the melody comes back doubled and in thirds.
    if (c.bar >= 15) {
      sing(c, CEBU, soft, 0.05, -12);
      sing(c, CEBU, harp, 0.045, 12);
    }
  },
});

// One Sky, One World: acts start at these bars.
const ACTS = [0, 3, 7, 10, 14, 17, 20, 22, 25, 27] as const;
const actOf = (bar: number): number => ACTS.filter((from) => bar >= from).length - 1;

const oneSkyActs: readonly ((c: Ctx) => void)[] = [
  // Quiet Cebu.
  (c) => sing(c, CEBU, tremolo, 0.07),
  // Japan: koto and a bell.
  (c) => {
    sing(c, HANABI, pluck, 0.11);
    if (c.i === 0) c.g.bell(c.t, hz(c.chord[1]!), 2.4, 0.07);
    if (c.i === 0) pad(c.g, c.t, upper(c), c.sd * 17, 0.025);
  },
  // Towers: low drums and brass.
  (c) => {
    if (c.i % 8 === 0 || c.i === 6) taiko(c.g, c.t, 0.28);
    if (c.i === 0) for (const n of upper(c).slice(0, 2)) brass(c.g, c.t, n - 12, c.sd * 15, 0.04);
    sing(c, DUBAI, reed, 0.08);
  },
  // Harbours: string ostinato and a horn.
  (c) => {
    if (c.i % 2 === 0) strings(c.g, c.t, upper(c)[[0, 2, 1, 2][(c.i >> 1) % 4]!]!, c.sd * 1.6, 0.05);
    if (c.i % 4 === 0) boom(c.g, c.t, 0.22);
    if (c.i === 0 || c.i === 8) bass(c.g, c.t, c.chord[0]!, c.sd * 7);
    sing(c, SYDNEY, horn, 0.08);
  },
  // Romance: harp threes and strings.
  (c) => {
    if (c.i % 4 === 0) for (let k = 0; k < 3; k++) harp(c.g, c.t + (k * c.sd * 4) / 3, upper(c)[k]!, c.sd * 3, 0.035);
    if (c.i === 0) bass(c.g, c.t, c.chord[0]!, c.sd * 14, 0.1);
    sing(c, PARIS, strings, 0.085);
  },
  // Carnival.
  (c) => {
    if (c.i % 8 === 4) boom(c.g, c.t, 0.34, 85, 0.35);
    skin(c.g, c.t, [0.06, 0.02, 0.035, 0.075][c.i % 4]!, 3800, 0.04);
    if ([0, 3, 6, 10, 12].includes(c.i)) wood(c.g, c.t, 0.055, c.i % 3 ? 1150 : 860);
    if (c.i === 0 || c.i === 8) bass(c.g, c.t, c.chord[0]!, c.sd * 3, 0.13);
    sing(c, RIO, reed, 0.09);
  },
  // Constellations.
  (c) => {
    if (c.i === 0 || c.i === 6 || c.i === 12) c.g.bell(c.t, hz(upper(c)[c.i % 5 === 0 ? 0 : c.i / 6]! + 24), 2.2, 0.08);
  },
  // Home, sun and stars.
  (c) => {
    sing(c, CEBU, tremolo, 0.075);
    kulintang(c, 0.04);
    if (c.i === 0 || c.i === 8) bass(c.g, c.t, c.chord[0]!, c.sd * 7);
    if (c.i === 0) pad(c.g, c.t, upper(c), c.sd * 17, 0.025);
    if (c.e >= 0.55) fiesta(c, 0.22);
  },
  // Lightning.
  (c) => {
    fiesta(c, 0.34);
    if (c.i === 2 || c.i === 9) c.g.noise({ t: c.t, buffer: 'crackle', dur: 0.4, gain: 0.14, filter: { type: 'highpass', freq: 2000 } });
    if (c.i % 2 === 0) bass(c.g, c.t, c.chord[0]!, c.sd * 1.6, 0.11);
    sing(c, CEBU, tremolo, 0.07);
    sing(c, CEBU, soft, 0.045, -12);
  },
  // "2027": everything.
  (c) => {
    fiesta(c, 0.38);
    kulintang(c, 0.04);
    if (c.i % 4 === 0) bass(c.g, c.t, c.chord[0]!, c.sd * 3);
    sing(c, CEBU, tremolo, 0.075);
    sing(c, CEBU, soft, 0.05, -12);
    sing(c, CEBU, harp, 0.045, 12);
  },
];

const oneSky = show('onesky', {
  chords: CEBU_CHORDS,
  theme: CEBU,
  voice: tremolo,
  hit(c) {
    boom(c.g, c.t, 0.45, 100, 0.45);
    c.g.bell(c.t, hz(c.chord[1]! + 12), 2, 0.09);
    air(c.g, c.t, 0.07, 1.5, 4500);
  },
  hush(c) {
    if (c.bar >= 20) oneSkyActs[6]!(c);
    else if (c.i === 0 || c.i === 8) tremolo(c.g, c.t, c.i ? 74 : 69, c.sd * 8, 0.05);
  },
  play(c) {
    const act = actOf(c.bar);
    // Each borrowed colour keeps its own home key.
    const chords = act === 1 ? [[40, 59, 64, 69]] : act === 2 ? [[38, 57, 62, 66]] : act === 4 ? [[45, 57, 60, 64], [40, 59, 64, 68]] : undefined;
    oneSkyActs[act]!(chords ? { ...c, chord: chords[c.bar % chords.length]! } : c);
  },
});

// Best of BBOY KIDLAT: the 45 s reel, six acts that start at these bars.
const BEST_ACTS = [0, 4, 7, 11, 14, 16] as const;
const bestAct = (bar: number): number => BEST_ACTS.filter((from) => bar >= from).length - 1;
const BEST_CHORDS: readonly (readonly (readonly number[])[])[] = [
  // E for the koto, ending on A so it falls into D.
  [[40, 59, 64, 69], [45, 57, 64, 71], [41, 60, 65, 69], [45, 57, 61, 64]],
  [[38, 62, 66, 69], [43, 62, 67, 71], [45, 61, 64, 69]],
  // Open and unresolved: Dadd9, Gmaj7, Bm7, Asus4.
  [[38, 62, 64, 69], [43, 59, 62, 66], [47, 62, 66, 69], [45, 62, 64, 69]],
  [[35, 50, 56, 59]],
  [[38, 62, 66, 69], [45, 61, 64, 69]],
  // Under the last three bars of the Cebu theme.
  [CEBU_CHORDS[0]!, CEBU_CHORDS[1]!, CEBU_CHORDS[3]!],
];

/** The invitation: slow bells as [step, note], rising to a question and leaving room for the player. */
const INVITE: readonly (readonly (readonly [number, number])[])[] = [
  [[0, 81], [10, 83]],
  [[0, 78], [8, 81]],
  [[0, 81], [6, 83], [10, 86]],
  [[0, 83], [6, 86], [10, 88]],
];

/** One city per beat: its voice, a three-note gesture and a level. */
const CITIES: readonly (readonly [Voice, readonly number[], number])[] = [
  [pluck, [74, 78, 81], 0.14], [brass, [74, 75, 78], 0.09], [synth, [86, 81, 90], 0.05], [reed, [83, 81, 78], 0.13],
  [harp, [78, 81, 86], 0.13], [chime, [90, 86, 93], 0.07], [horn, [74, 81, 83], 0.13], [tremolo, [81, 85, 88], 0.1],
];

const bestActs: readonly ((c: Ctx) => void)[] = [
  // Japan: koto, wood and a lot of space.
  (c) => {
    sing(c, HANABI, pluck, c.bar === 0 ? 0.34 : 0.2);
    if ((c.bar === 0 && c.i === 8) || (c.bar > 0 && (c.i === 0 || c.i === 10))) wood(c.g, c.t, c.bar === 0 ? 0.22 : 0.1, c.i ? 900 : 1300);
    if (c.bar > 0 && c.i === 0) bass(c.g, c.t, c.chord[0]!, c.sd * 14, 0.1, 'sine');
    if (c.bar === 2 && c.i % 4 === 2) pluck(c.g, c.t, upper(c)[c.i >> 2 & 1]! + 12, c.sd * 4, 0.07);
    if (c.bar === 3) {
      if (c.i === 0) pad(c.g, c.t, upper(c), c.sd * 17, 0.028);
      if (c.i >= 12) pluck(c.g, c.t, [69, 73, 76, 81][c.i - 12]!, c.sd * 3, 0.07);
    }
  },
  // The great harbour: strings, a horn and drive.
  (c) => {
    if (c.i % 2 === 0) strings(c.g, c.t, upper(c)[[0, 2, 1, 2][(c.i >> 1) % 4]!]!, c.sd * 1.6, 0.055);
    if (c.i % 4 === 0) bass(c.g, c.t, c.chord[0]!, c.sd * 3, 0.14);
    sing({ ...c, bar: c.bar - 4 }, SYDNEY, horn, 0.1);
    if (c.i % 8 === 4) skin(c.g, c.t, 0.14);
    if (c.i === 6 || c.i === 8 || c.i === 14) boom(c.g, c.t, 0.22);
    if (c.bar === 6) {
      sing({ ...c, bar: 2 }, SYDNEY, harp, 0.045, 12);
      // Held over the barline, into the hush.
      if (c.i === 8) pad(c.g, c.t, upper(c), c.sd * 16, 0.035);
    }
  },
  // Living Sky.
  (c) => {
    const k = c.bar - 7;
    if (c.i === 0) {
      pad(c.g, c.t, upper(c), c.sd * 19, 0.055);
      bass(c.g, c.t, c.chord[0]!, c.sd * 16, 0.1, 'sine');
    }
    for (const [step, n] of INVITE[k]!) if (step === c.i) c.g.bell(c.t, hz(n), c.sd * 9, 0.1);
  },
  // Midnight Singularity: a clock that doubles its pace each bar over a bass climbing by semitones into D.
  (c) => {
    const k = c.bar - 11;
    const every = [4, 2, 1][k]!;
    if (c.i % every === 0) wood(c.g, c.t, c.i % 4 ? 0.07 : 0.14, c.i % (every * 2) ? 1500 : 2000);
    if (c.i % 2 === 0) bass(c.g, c.t, 38 + k * 4 + (c.i >> 2), c.sd * 1.7, 0.09 + k * 0.025, 'sawtooth');
    if (c.i === 0 && k > 0) pad(c.g, c.t, [50 + k, 56 + k], c.sd * 16, 0.02 + k * 0.012, 'sawtooth');
    if (k === 2 && c.i === 1) c.g.noise({ t: c.t, dur: c.sd * 15, gain: 0.07, attack: c.sd * 14, filter: { type: 'bandpass', freq: 300, to: 3000, q: 3 } });
  },
  // The sky tears through many cities: a new colour every beat.
  (c) => {
    const [voice, notes, gain] = CITIES[(c.bar - 14) * 4 + (c.i >> 2)]!;
    const note = [0, undefined, 1, 2][c.i % 4];
    if (note !== undefined) voice(c.g, c.t, notes[note]!, c.sd * 2, gain);
    if (c.i % 4 === 0) {
      boom(c.g, c.t, 0.3, 110, 0.18);
      bass(c.g, c.t, c.chord[0]! + (c.i % 8 ? 7 : 0), c.sd * 3, 0.13);
    }
    if (c.bar === 15) {
      if (c.i % 4 === 2) air(c.g, c.t, 0.07);
      if (c.i >= 10) skin(c.g, c.t, 0.04 + (c.i - 9) * 0.025, 1800);
      if (c.i === 1) c.g.noise({ t: c.t, dur: c.sd * 15, gain: 0.08, attack: c.sd * 14, filter: { type: 'bandpass', freq: 500, to: 6000, q: 2 } });
    }
  },
  // Home to Cebu, one more layer each bar.
  (c) => {
    const k = c.bar - 16;
    const theme = { ...c, bar: 4 + k };
    sing(theme, CEBU, tremolo, 0.085);
    if (k >= 1) sing(theme, CEBU, soft, 0.05, -12);
    if (k === 2) sing(theme, CEBU, harp, 0.045, 12);
    kulintang(c, 0.045);
    fiesta(c, [0.22, 0.28, 0.34][k]!);
    if (c.i === 0 || c.i === 8) bass(c.g, c.t, c.chord[0]!, c.sd * 7, 0.14);
    if (c.i === 0) pad(c.g, c.t, upper(c), c.sd * 17, 0.022);
  },
];

function bestBar(c: Ctx): void {
  const act = bestAct(c.bar);
  const chords = BEST_CHORDS[act]!;
  bestActs[act]!({ ...c, chord: chords[(c.bar - BEST_ACTS[act]!) % chords.length]! });
}

const bestReel = show('best', {
  // The runner's grand hit and ring-out use the first of these: D.
  chords: CEBU_CHORDS,
  theme: CEBU,
  voice: tremolo,
  hit(c) {
    const act = bestAct(c.bar);
    if (act === 0) {
      c.g.bell(c.t, hz(57), 2.4, 0.16);
      taiko(c.g, c.t, 0.35);
    } else if (act === 3) {
      // A low gong under the clock.
      c.g.bell(c.t, hz(47), 2, 0.16);
      boom(c.g, c.t, 0.4, 80, 0.6);
    } else {
      boom(c.g, c.t, 0.45, 100, 0.45);
      air(c.g, c.t, 0.1, 1.2, 4500);
      if (act === 5) c.g.bell(c.t, hz(74), 1.8, 0.08);
    }
  },
  hush: bestBar,
  play: bestBar,
});

// Levels are measured trims: they bring every track to about the loudness of the Grand Finale.
export const WORLD_TRACKS: Record<ShowId, TrackDef> = {
  nagaoka: { ...nagaoka, level: 1.72 },
  hanabi: { ...hanabi, level: 1.76 },
  dubai: { ...dubai, level: 1.57 },
  sydney: { ...sydney, level: 1.5 },
  singapore: { ...singapore, level: 1.4 },
  london: { ...london, level: 1.32 },
  paris: { ...paris, level: 1.82 },
  hongkong: { ...hongkong, level: 1.57 },
  seoul: { ...seoul, level: 1.36 },
  rio: { ...rio, level: 1.58 },
  montreal: { ...montreal, level: 1.22 },
  liuyang: { ...liuyang, level: 1.38 },
  rhine: { ...rhine, level: 1.4 },
  newyork: { ...newyork, level: 1.53 },
  taipei: { ...taipei, level: 1.33 },
  cebu: { ...cebu, level: 1.57 },
  onesky: { ...oneSky, level: 1.84 },
  best: { ...bestReel, level: 1.52 },
};
