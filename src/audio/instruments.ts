/** The orchestra: every pitched voice and drum the compositions and Sky Orchestra play. All synthesised, no samples. */
import { type Group, hz } from './synth';

export type Kit = Pick<Group, 'tone' | 'noise' | 'bell'>;
export type Voice = (g: Kit, t: number, midi: number, dur: number, gain: number) => void;

/** Koto, harp, guitar: fast triangle with a quiet, short saw an octave up. */
export const pluck: Voice = (g, t, m, dur, gain) => {
  const d = Math.max(0.25, dur);
  g.tone({ t, freq: hz(m), dur: d, gain, type: 'triangle', attack: 0.002 });
  g.tone({ t, freq: hz(m + 12), dur: d * 0.35, gain: gain * 0.25, type: 'sawtooth', attack: 0.002 });
};

/** One-oscillator voices for arpeggios and octave doublings, so busy bars stay cheap. */
export const harp: Voice = (g, t, m, dur, gain) => g.tone({ t, freq: hz(m), dur: Math.max(0.25, dur), gain, type: 'triangle', attack: 0.002 });

export const soft: Voice = (g, t, m, dur, gain) => {
  g.tone({ t, freq: hz(m), dur, gain, type: 'sawtooth', attack: Math.min(0.12, dur * 0.3), release: dur * 0.3, filter: { type: 'lowpass', freq: 1800 } });
};

export const strings: Voice = (g, t, m, dur, gain) => {
  for (const detune of [-8, 8]) {
    g.tone({ t, freq: hz(m), detune, dur, gain: gain * 0.6, type: 'sawtooth', attack: Math.min(0.12, dur * 0.3), release: dur * 0.3, filter: { type: 'lowpass', freq: 2400 } });
  }
};

export const brass: Voice = (g, t, m, dur, gain) => {
  for (const detune of [-10, 10]) {
    g.tone({ t, freq: hz(m), detune, dur, gain: gain * 0.65, type: 'sawtooth', attack: 0.05, release: dur * 0.3, filter: { type: 'lowpass', freq: 500, to: 3000 } });
  }
};

/** Rondalla: one string re-picked by a gate, with a soft body underneath. */
export const tremolo: Voice = (g, t, m, dur, gain) => {
  g.tone({ t, freq: hz(m), dur, gain, type: 'sawtooth', attack: 0.01, release: Math.min(0.14, dur * 0.5), chop: 14, filter: { type: 'lowpass', freq: 2600 } });
};

export const reed: Voice = (g, t, m, dur, gain) => {
  g.tone({ t, freq: hz(m), dur, gain, type: 'sawtooth', attack: 0.03, release: dur * 0.3, vibrato: { rate: 5.5, depth: hz(m) * 0.008 }, filter: { type: 'bandpass', freq: 1400, q: 1.2 } });
};

export const synth: Voice = (g, t, m, dur, gain) => {
  g.tone({ t, freq: hz(m), dur, gain, type: 'square', release: Math.min(0.1, dur * 0.4), filter: { type: 'lowpass', freq: 2200 } });
};

export const chime: Voice = (g, t, m, dur, gain) => g.bell(t, hz(m), Math.max(0.4, dur), gain);

export const horn: Voice = (g, t, m, dur, gain) => {
  g.tone({ t, freq: hz(m), dur, gain, type: 'triangle', attack: Math.min(0.15, dur * 0.3), release: dur * 0.35 });
  g.tone({ t, freq: hz(m), dur, gain: gain * 0.4, type: 'sawtooth', attack: Math.min(0.2, dur * 0.4), release: dur * 0.35, filter: { type: 'lowpass', freq: 900 } });
};

export function pad(g: Kit, t: number, notes: readonly number[], dur: number, gain = 0.028, type: OscillatorType = 'triangle'): void {
  for (const n of notes) {
    g.tone({ t, freq: hz(n), dur, gain, type, attack: dur * 0.25, release: dur * 0.3, filter: type === 'sawtooth' ? { type: 'lowpass', freq: 1300 } : undefined });
  }
}

export function bass(g: Kit, t: number, m: number, dur: number, gain = 0.14, type: OscillatorType = 'triangle'): void {
  g.tone({ t, freq: hz(m), dur, gain, type, release: dur * 0.4, filter: type === 'sawtooth' ? { type: 'lowpass', freq: 600 } : undefined });
}

/** Any drum with a pitched body: kick, surdo, taiko, timpani. */
export function boom(g: Kit, t: number, gain: number, freq = 115, dur = 0.22): void {
  g.tone({ t, freq, to: freq * 0.45, dur, gain });
}

export function taiko(g: Kit, t: number, gain: number): void {
  boom(g, t, gain, 95, 0.5);
  g.noise({ t, buffer: 'brown', dur: 0.25, gain: gain * 0.6, filter: { type: 'lowpass', freq: 500 } });
}

export function skin(g: Kit, t: number, gain: number, freq = 2200, dur = 0.08): void {
  g.noise({ t, dur, gain, attack: 0.001, filter: { type: 'bandpass', freq, q: 1.5 } });
}

export function air(g: Kit, t: number, gain: number, dur = 0.04, freq = 7000): void {
  g.noise({ t, dur, gain, filter: { type: 'highpass', freq } });
}

export function wood(g: Kit, t: number, gain: number, freq = 1200): void {
  g.tone({ t, freq, to: freq * 0.8, dur: 0.04, gain, attack: 0.001 });
}


/** Felt piano: a soft hammer, a body that dies away faster the higher it is. */
export const piano: Voice = (g, t, m, dur, gain) => {
  const ring = Math.max(0.5, Math.min(4.5, dur * 1.6 + (84 - m) * 0.02));
  g.tone({ t, freq: hz(m), dur: ring, gain, wave: 'piano', attack: 0.004, filter: { type: 'lowpass', freq: 3600, to: 900 } });
  g.tone({ t, freq: hz(m), detune: 5, dur: ring * 0.7, gain: gain * 0.35, type: 'triangle', attack: 0.004 });
};

/** Bowed strings: slow in, singing vibrato. */
export const violin: Voice = (g, t, m, dur, gain) => {
  g.tone({ t, freq: hz(m), dur: dur * 1.06, gain, wave: 'violin', attack: Math.min(0.14, dur * 0.3), release: Math.min(0.3, dur * 0.35), vibrato: { rate: 5.4, depth: hz(m) * 0.006 }, filter: { type: 'lowpass', freq: 3800 } });
};
export const cello: Voice = (g, t, m, dur, gain) => {
  g.tone({ t, freq: hz(m), dur: dur * 1.06, gain, wave: 'cello', attack: Math.min(0.18, dur * 0.3), release: Math.min(0.35, dur * 0.35), vibrato: { rate: 4.8, depth: hz(m) * 0.005 }, filter: { type: 'lowpass', freq: 2200 } });
};
export const flute: Voice = (g, t, m, dur, gain) => {
  g.tone({ t, freq: hz(m), dur, gain, wave: 'flute', attack: Math.min(0.07, dur * 0.3), release: Math.min(0.15, dur * 0.4), vibrato: { rate: 5, depth: hz(m) * 0.004 } });
  g.noise({ t, dur: Math.min(0.16, dur), gain: gain * 0.12, attack: 0.02, filter: { type: 'bandpass', freq: hz(m) * 2, q: 1.5 } });
};
/** Long-necked and long-bridged lutes: koto and guzheng bend into the note, the oud is darker. */
export const koto: Voice = (g, t, m, dur, gain) => {
  g.tone({ t, freq: hz(m) * 1.012, to: hz(m), glide: 0.05, dur: Math.max(0.7, dur * 1.4), gain, wave: 'plucked', attack: 0.002, filter: { type: 'lowpass', freq: 5200, to: 1100 } });
};
export const oud: Voice = (g, t, m, dur, gain) => {
  g.tone({ t, freq: hz(m) * 0.985, to: hz(m), glide: 0.04, dur: Math.max(0.5, dur), gain, wave: 'nylon', attack: 0.003, filter: { type: 'lowpass', freq: 2600, to: 700 } });
  g.tone({ t, freq: hz(m + 12), dur: 0.12, gain: gain * 0.2, type: 'triangle', attack: 0.001 });
};
/** Two reeds a hair apart. */
export const accordion: Voice = (g, t, m, dur, gain) => {
  for (const detune of [-7, 7]) g.tone({ t, freq: hz(m), detune, dur, gain: gain * 0.6, wave: 'reed', attack: Math.min(0.06, dur * 0.3), release: Math.min(0.12, dur * 0.4), filter: { type: 'lowpass', freq: 3000 } });
};
/** Ensemble brass that opens up as it swells. */
export const trumpets: Voice = (g, t, m, dur, gain) => {
  g.tone({ t, freq: hz(m), dur, gain, wave: 'brass', attack: Math.min(0.05, dur * 0.3), release: Math.min(0.2, dur * 0.35), filter: { type: 'lowpass', freq: 1200, to: 4200 } });
};
export const frenchHorn: Voice = (g, t, m, dur, gain) => {
  g.tone({ t, freq: hz(m), dur, gain, wave: 'horn', attack: Math.min(0.12, dur * 0.3), release: Math.min(0.3, dur * 0.35) });
};
/** A row of small bossed gongs. */
export const kulintangGong: Voice = (g, t, m, _dur, gain) => {
  g.tone({ t, freq: hz(m), dur: 0.9, gain, attack: 0.002 });
  g.tone({ t, freq: hz(m) * 2.02, dur: 0.4, gain: gain * 0.5, attack: 0.001 });
  g.tone({ t, freq: hz(m) * 3.4, dur: 0.12, gain: gain * 0.3, attack: 0.001 });
};
export const bamboo: Voice = (g, t, m, _dur, gain) => {
  g.tone({ t, freq: hz(m), to: hz(m) * 0.97, dur: 0.16, gain, type: 'triangle', attack: 0.001 });
  g.noise({ t, dur: 0.03, gain: gain * 0.5, attack: 0.001, filter: { type: 'bandpass', freq: Math.min(6000, hz(m) * 4), q: 3 } });
};
export const glass: Voice = (g, t, m, dur, gain) => g.tone({ t, freq: hz(m), dur: Math.max(0.6, dur * 1.5), gain, wave: 'glass', attack: 0.004 });

/** One bowed oscillator without vibrato: pads and long chords, three or four at a time. */
export const warm: Voice = (g, t, m, dur, gain) => {
  g.tone({ t, freq: hz(m), dur: dur * 1.02, gain, wave: 'cello', attack: Math.min(0.5, dur * 0.3), release: Math.min(0.9, dur * 0.4), filter: { type: 'lowpass', freq: 1500 } });
};
/** Plucked bass with enough overtones to be followed on a phone. */
export const upright: Voice = (g, t, m, dur, gain) => {
  g.tone({ t, freq: hz(m), dur: Math.max(0.3, dur), gain, wave: 'plucked', attack: 0.004, release: dur * 0.5, filter: { type: 'lowpass', freq: 1700, to: 500 } });
};
/** The piano's left hand: one oscillator, so broken chords stay cheap. */
export const felt: Voice = (g, t, m, dur, gain) => {
  g.tone({ t, freq: hz(m), dur: Math.max(0.6, dur * 1.5), gain, wave: 'piano', attack: 0.005, filter: { type: 'lowpass', freq: 2400, to: 700 } });
};
export const guitar: Voice = (g, t, m, dur, gain) => {
  g.tone({ t, freq: hz(m), dur: Math.max(0.5, dur * 1.3), gain, wave: 'nylon', attack: 0.003, filter: { type: 'lowpass', freq: 3200, to: 900 } });
};
/** Bamboo flute: leans into the note from below, more breath, a slow wide vibrato. */
export const shakuhachi: Voice = (g, t, m, dur, gain) => {
  g.tone({ t, freq: hz(m) * 0.965, to: hz(m), glide: Math.min(0.14, dur * 0.3), dur, gain, wave: 'flute', attack: Math.min(0.12, dur * 0.3), release: Math.min(0.35, dur * 0.4), vibrato: { rate: 4.3, depth: hz(m) * 0.007 } });
  g.noise({ t, dur: Math.min(0.4, dur), gain: gain * 0.2, attack: 0.03, filter: { type: 'bandpass', freq: hz(m) * 1.5, q: 1.2 } });
};
/** The playful budots lead: every note is flicked up from below, and rounded off so it can dance without piercing. */
export const tiw: Voice = (g, t, m, dur, gain) => {
  g.tone({ t, freq: hz(m - 3), to: hz(m), glide: 0.045, dur, gain, type: 'square', attack: 0.006, release: Math.min(0.06, dur * 0.4), filter: { type: 'lowpass', freq: 1900, to: 1200 } });
};

/**
 * The five notes that are BBOY KIDLAT: 5-1-2-3-2 of the scale, long-short-short-longest-short.
 * [16th step, semitones from the home note, length in 16ths]. RESOLVED adds the step home.
 */
export type Cell = readonly (readonly [step: number, semitones: number, len: number])[];
export const MOTIF: Cell = [[0, -5, 4], [4, 0, 2], [6, 2, 2], [8, 4, 6], [14, 2, 2]];
export const RESOLVED: Cell = [...MOTIF, [16, 0, 8]];

export interface MotifOpts {
  gain: number;
  /** Length of a 16th in seconds. */
  sd: number;
  /** 2 plays it twice as slowly. */
  speed?: number;
  /** Flattens the third. */
  minor?: boolean;
  cell?: Cell;
}
/** Plays whatever part of the motif starts at `step` 16ths after its beginning. */
export function motif(g: Kit, t: number, step: number, home: number, voice: Voice, { gain, sd, speed = 1, minor = false, cell = MOTIF }: MotifOpts): void {
  for (const [at, up, len] of cell) if (at * speed === step) voice(g, t, home + (minor && up === 4 ? 3 : up), len * speed * sd, gain);
}

/** What Sky Orchestra can hand to a player, by name. */
export const INSTRUMENTS = {
  piano, strings, violin, cello, flute, koto, oud, harp, accordion, brass: trumpets, horn: frenchHorn, bells: chime, kulintang: kulintangGong, bamboo, glass, rondalla: tremolo, synth,
} satisfies Record<string, Voice>;
export type InstrumentId = keyof typeof INSTRUMENTS;
