/** Short original stings for the newer destinations and the cross-country fusions. */
import type { Group, ToneOpts } from './synth';
import { hz } from './synth';

export type Sting = (g: Group, t: number) => void;

/** [seconds from start, MIDI note] pairs on one voice. */
function phrase(g: Group, t: number, notes: readonly (readonly [number, number])[], opts: Omit<ToneOpts, 't' | 'freq'>): void {
  for (const [at, n] of notes) g.tone({ ...opts, t: t + at, freq: hz(n) });
}

/** Evenly spaced notes. */
const every = (gap: number, ...notes: number[]): [number, number][] => notes.map((n, i) => [i * gap, n]);

function boom(g: Group, t: number, freq: number, gain = 0.35): void {
  g.tone({ t, freq, to: freq * 0.5, dur: 0.25, gain });
}

function skin(g: Group, t: number, freq: number, gain = 0.2, dur = 0.05): void {
  g.noise({ t, dur, gain, attack: 0.001, filter: { type: 'bandpass', freq, q: 3 } });
}

const PLUCK = { dur: 0.5, gain: 0.11, type: 'triangle', attack: 0.002 } as const;
const BRASS = { dur: 0.45, gain: 0.06, type: 'sawtooth', attack: 0.04, filter: { type: 'lowpass', freq: 2600 } } as const;
const TREMOLO = { dur: 0.45, gain: 0.07, type: 'sawtooth', attack: 0.01, chop: 14, filter: { type: 'lowpass', freq: 2600 } } as const;
const SYNTH = { dur: 0.12, gain: 0.08, type: 'square', filter: { type: 'lowpass', freq: 2400 } } as const;

export const WORLD_SIGNATURES: Readonly<Record<string, Sting>> = {
  // Midnight Singularity: a clock running down, everything pulled inward, then gold.
  singularity(g, t) {
    [0, 0.11, 0.25, 0.43, 0.66].forEach((at, i) => g.tone({ t: t + at, freq: i % 2 ? 1500 : 2000, to: 1100, dur: 0.05, gain: 0.12, attack: 0.001 }));
    g.tone({ t: t + 0.6, freq: 520, to: 36, dur: 0.6, gain: 0.14, type: 'sawtooth', attack: 0.25, release: 0.08, filter: { type: 'lowpass', freq: 2400, to: 120 } });
    g.noise({ t: t + 0.6, dur: 0.58, gain: 0.16, attack: 0.5, filter: { type: 'bandpass', freq: 3500, to: 180, q: 2 } });
    boom(g, t + 1.22, 100, 0.3);
    for (const n of [50, 57, 62, 66, 69, 74]) g.tone({ t: t + 1.22, freq: hz(n), dur: 1.2, gain: 0.038, type: n < 66 ? 'sawtooth' : 'triangle', attack: 0.03, release: 0.4, filter: { type: 'lowpass', freq: 2200 } });
    g.bell(t + 1.22, hz(81), 1.2, 0.06);
  },
  // A precise arpeggio and one clean kick.
  singapore(g, t) {
    phrase(g, t, every(0.1, 64, 71, 76, 79, 83, 88, 83, 88), SYNTH);
    boom(g, t + 0.85, 130, 0.45);
    g.bell(t + 0.85, hz(88), 1, 0.09);
  },
  seoul(g, t) {
    for (const n of [60, 64, 67]) g.tone({ t, freq: hz(n), dur: 1.9, gain: 0.04, type: 'triangle', attack: 0.3 });
    phrase(g, t + 0.1, [[0, 72], [0.18, 76], [0.36, 79], [0.75, 77], [0.93, 76]], { dur: 0.6, gain: 0.1, type: 'triangle' });
    for (const at of [0, 0.56, 1.12]) boom(g, t + at, 110, 0.2);
  },
  rio(g, t) {
    for (let i = 0; i < 12; i++) skin(g, t + i * 0.11, 3800, i % 4 === 3 ? 0.22 : 0.09);
    for (const at of [0.22, 0.66, 1.1]) boom(g, t + at, 85);
    ([[0, 1150], [0.17, 860], [0.33, 1150], [0.6, 860]] as const).forEach(([at, f]) => g.tone({ t: t + at, freq: f, dur: 0.08, gain: 0.09 }));
    for (const n of [72, 76, 79]) g.tone({ ...BRASS, t: t + 1.32, freq: hz(n) });
    g.tone({ t: t + 1.32, freq: 2350, dur: 0.3, gain: 0.04, release: 0.04, chop: 24 });
  },
  montreal(g, t) {
    for (const n of [50, 57, 66, 73]) g.tone({ t, freq: hz(n), dur: 2.2, gain: 0.04, type: 'triangle', attack: 1 });
    boom(g, t + 1.15, 80, 0.45);
    g.noise({ t: t + 1.15, dur: 1.1, gain: 0.12, filter: { type: 'highpass', freq: 3500 } });
    g.bell(t + 1.15, hz(81), 1.2, 0.11);
  },
  liuyang(g, t) {
    boom(g, t, 90, 0.5);
    phrase(g, t + 0.1, every(0.07, 69, 72, 74, 76, 79, 81, 84, 86, 88), PLUCK);
    boom(g, t + 0.85, 70, 0.55);
    g.bell(t + 0.85, hz(57), 1.5, 0.15);
  },
  rhine(g, t) {
    phrase(g, t, [[0, 60], [0.4, 65], [0.8, 69]], { dur: 1.2, gain: 0.09, type: 'triangle', attack: 0.15 });
    for (const n of [41, 53]) g.tone({ t, freq: hz(n), dur: 2.2, gain: 0.05, type: 'sawtooth', attack: 0.5, filter: { type: 'lowpass', freq: 800 } });
  },
  taipei(g, t) {
    phrase(g, t, every(0.11, 69, 72, 74, 76, 79, 81, 84, 86), SYNTH);
    phrase(g, t + 0.95, [[0, 81], [0.22, 81], [0.44, 93]], SYNTH);
    boom(g, t + 1.39, 150, 0.45);
  },
  cebu(g, t) {
    phrase(g, t, [[0, 69], [0.3, 74], [0.45, 76], [0.6, 78]], TREMOLO);
    g.tone({ ...TREMOLO, t: t + 1.05, freq: hz(81), dur: 1 });
    for (const [at, n] of every(0.3, 86, 90, 93)) g.bell(t + 1.05 + at, hz(n), 0.8, 0.07);
    for (const at of [0, 0.6, 1.05]) boom(g, t + at, 100, 0.3);
  },
  // Japan + Philippines: koto answered by rondalla.
  hanabisugbo(g, t) {
    phrase(g, t, [[0, 76], [0.18, 77], [0.36, 81], [0.6, 83]], PLUCK);
    phrase(g, t + 0.95, [[0, 81], [0.25, 85]], TREMOLO);
    g.bell(t + 1.5, hz(88), 0.9, 0.1);
    boom(g, t + 0.95, 95);
  },
  // Dubai + Singapore: hijaz turn over a clean pulse.
  skyline(g, t) {
    phrase(g, t, every(0.17, 62, 63, 66, 69, 74), { dur: 0.3, gain: 0.08, type: 'sawtooth', filter: { type: 'lowpass', freq: 2200 } });
    phrase(g, t + 0.95, every(0.08, 74, 78, 81, 86, 90), SYNTH);
    for (const at of [0, 0.34, 0.68, 1.35]) boom(g, t + at, 130, 0.3);
  },
  // Sydney + Hong Kong: strings, then a gong.
  harbour(g, t) {
    phrase(g, t, every(0.11, 62, 69, 66, 69, 64, 71, 67, 71), { dur: 0.18, gain: 0.07, type: 'sawtooth', filter: { type: 'lowpass', freq: 2400 } });
    for (const n of [74, 79, 83]) g.tone({ ...BRASS, t: t + 0.95, freq: hz(n), dur: 0.8 });
    g.bell(t + 0.95, hz(50), 1.5, 0.18);
    boom(g, t + 0.95, 100, 0.45);
  },
  // Paris + Seoul: harp threes into a soft synth ending.
  eternal(g, t) {
    phrase(g, t, every(0.13, 57, 60, 64, 69, 72, 76), PLUCK);
    for (const n of [60, 64, 67]) g.tone({ t: t + 0.8, freq: hz(n), dur: 1.4, gain: 0.04, type: 'triangle', attack: 0.3 });
    phrase(g, t + 0.85, [[0, 79], [0.3, 84]], { dur: 0.9, gain: 0.09, type: 'triangle', attack: 0.03 });
  },
  // Brazil + Philippines: two fiestas at once.
  fiesta(g, t) {
    for (let i = 0; i < 10; i++) skin(g, t + i * 0.12, i % 2 ? 3800 : 2200, i % 3 === 0 ? 0.2 : 0.09);
    for (const at of [0, 0.36, 0.72, 0.96]) boom(g, t + at, 95);
    phrase(g, t + 0.1, [[0, 78], [0.2, 81], [0.4, 79], [0.7, 83], [0.9, 86]], TREMOLO);
    g.bell(t + 1.25, hz(74), 0.9, 0.11);
  },
  // Canada + Japan: wide pad under falling plucks.
  aurorahanabi(g, t) {
    for (const n of [52, 59, 66]) g.tone({ t, freq: hz(n), dur: 2.3, gain: 0.045, type: 'triangle', attack: 0.8, vibrato: { rate: 4, depth: 3 } });
    phrase(g, t + 0.4, [[0, 88], [0.25, 83], [0.5, 81], [0.85, 77], [1.15, 76]], PLUCK);
    g.bell(t + 1.55, hz(95), 0.8, 0.07);
  },
  // New York + London: brass stabs and a great bell.
  alliance(g, t) {
    for (const at of [0, 0.3, 0.42]) for (const n of [62, 65, 70]) g.tone({ ...BRASS, t: t + at, freq: hz(n), dur: 0.2, gain: 0.045 });
    for (const [at, n] of every(0.25, 70, 67, 63)) g.bell(t + 0.75 + at, hz(n), 1, 0.08);
    g.bell(t + 1.5, hz(46), 1, 0.2);
    boom(g, t + 1.5, 80, 0.4);
  },
  // Liuyang + Cebu: the dragon arrives.
  dragonkidlat(g, t) {
    g.noise({ t, dur: 0.12, gain: 0.45, attack: 0.001, filter: { type: 'highpass', freq: 2000 } });
    g.noise({ t: t + 0.05, buffer: 'brown', dur: 1.4, gain: 0.4, chop: 9 });
    phrase(g, t + 0.25, every(0.08, 69, 74, 76, 78, 81, 86, 88, 90), PLUCK);
    g.bell(t + 1.05, hz(50), 1.4, 0.2);
    g.tone({ ...TREMOLO, t: t + 1.05, freq: hz(86), dur: 0.9 });
    boom(g, t + 1.05, 70, 0.55);
  },
};
