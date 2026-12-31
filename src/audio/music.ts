/** Original sequenced music. Each track is a function of the 16th-note step. */
import type { Group } from './synth';
import { hz } from './synth';
import { FINALE_BARS, FINALE_BPM, type MusicTrack } from './types';

export interface TrackDef {
  bpm: number;
  /** Total 16th steps; omitted means loop forever. */
  steps?: number;
  /** Volume trim, so tracks are equally loud. */
  level?: number;
  play(g: Group, step: number, t: number, sixteenth: number): void;
}

// D major pentatonic home; chord roots D, G, B, A.
const ROOTS = [38, 43, 47, 45];
const CHORDS = [
  [62, 66, 69],
  [62, 67, 71],
  [62, 66, 71],
  [64, 69, 73],
];
const OSTINATO = [74, 0, 81, 78, 0, 83, 81, 0, 76, 0, 81, 74, 78, 0, 76, 0];

// Four-bar anthem line: [16th step, MIDI note, length in 16ths].
const ANTHEM: [number, number, number][] = [
  [0, 69, 3], [3, 74, 3], [6, 76, 2], [8, 78, 6], [14, 76, 2],
  [16, 79, 4], [20, 78, 2], [22, 74, 4], [26, 71, 3], [29, 74, 3],
  [32, 83, 6], [38, 81, 2], [40, 78, 3], [43, 76, 3], [46, 78, 2],
  [48, 81, 3], [51, 76, 3], [54, 73, 2], [56, 76, 4], [60, 81, 4],
];

function lowDrum(g: Group, t: number, gain: number): void {
  g.tone({ t, freq: 115, to: 48, dur: 0.22, gain });
}

function highDrum(g: Group, t: number, gain: number): void {
  g.tone({ t, freq: 260, to: 190, dur: 0.09, gain: gain * 0.6, type: 'triangle' });
  g.noise({ t, dur: 0.07, gain, filter: { type: 'bandpass', freq: 2200, q: 1.5 } });
}

function wood(g: Group, t: number, gain: number): void {
  g.tone({ t, freq: 1180, to: 950, dur: 0.04, gain });
}

function bass(g: Group, t: number, midi: number, dur: number, gain: number): void {
  g.tone({ t, freq: hz(midi), dur, gain, type: 'triangle', release: dur * 0.4 });
}

/** Rondalla-style tremolo: one oscillator re-picked by gating, not many notes. */
function tremolo(g: Group, t: number, midi: number, dur: number, gain: number): void {
  g.tone({
    t,
    freq: hz(midi),
    dur,
    gain,
    type: 'sawtooth',
    attack: 0.01,
    release: Math.min(0.12, dur * 0.5),
    chop: 14,
    filter: { type: 'lowpass', freq: 2600 },
  });
}

function pad(g: Group, t: number, notes: number[], dur: number, gain: number): void {
  for (const n of notes) {
    g.tone({ t, freq: hz(n), dur, gain, type: 'triangle', attack: dur * 0.3, release: dur * 0.35 });
  }
}

/** Ati-atihan style interlocking pattern over one bar. */
function drums(g: Group, i: number, t: number, gain: number): void {
  if (i === 0 || i === 6 || i === 8 || i === 11) lowDrum(g, t, gain);
  if (i === 4 || i === 12 || i === 14 || i === 15) highDrum(g, t, gain * 0.55);
  if (i % 4 === 2 || i === 7) wood(g, t, gain * 0.25);
}

const festive: TrackDef = {
  bpm: 112,
  play(g, step, t, sd) {
    const i = step % 16;
    const bar = Math.floor(step / 16);
    const chord = bar % 4;
    drums(g, i, t, 0.22);
    const note = OSTINATO[i];
    if (note) g.bell(t, hz(note), 0.35, 0.07);
    if (i === 0 || i === 8 || i === 14) bass(g, t, ROOTS[chord]!, sd * 3, 0.14);
    if (bar % 8 >= 4 && (i === 0 || i === 8)) tremolo(g, t, CHORDS[chord]![i === 0 ? 2 : 1]!, sd * 7, 0.035);
  },
};

const relax: TrackDef = {
  bpm: 72,
  play(g, step, t, sd) {
    const i = step % 32;
    const chord = Math.floor(step / 32) % 4;
    if (i === 0) {
      pad(g, t, CHORDS[chord]!, sd * 36, 0.035);
      g.tone({ t, freq: hz(ROOTS[chord]!), dur: sd * 32, gain: 0.07, attack: sd * 8 });
    }
    if (i === 6 || i === 17 || i === 22 || (i === 28 && chord % 2 === 1)) {
      const scale = [74, 76, 78, 81, 83, 86];
      g.bell(t, hz(scale[(step * 5 + chord) % scale.length]!), 2.2, 0.055);
    }
  },
};

function anthem(g: Group, step: number, t: number, sd: number, gain: number, lift: boolean): void {
  const pos = step % 64;
  for (const [at, midi, len] of ANTHEM) {
    if (at !== pos) continue;
    tremolo(g, t, midi, sd * len, gain);
    g.tone({ t, freq: hz(midi), dur: sd * len, gain: gain * 0.9, type: 'square', release: sd, filter: { type: 'lowpass', freq: 1800 } });
    if (lift) {
      g.bell(t, hz(midi + 12), 0.5, gain * 0.7);
      tremolo(g, t, midi - 5, sd * len, gain * 0.45);
    }
  }
}

const finale: TrackDef = {
  bpm: FINALE_BPM,
  steps: FINALE_BARS * 16,
  play(g, step, t, sd) {
    const bar = Math.floor(step / 16);
    const i = step % 16;
    const chord = bar % 4;

    if (bar < 4) {
      // Intro: heartbeat and sparse bells.
      if (i === 0) lowDrum(g, t, 0.45);
      if (i === 3) lowDrum(g, t, 0.28);
      if (i === 8) g.bell(t, hz([81, 78, 83, 76][bar]!), 1.6, 0.09);
      if (i === 0 && bar % 2 === 0) pad(g, t, [50, 57], sd * 32, 0.05);
    } else if (bar < 8) {
      // Build: melody enters, drums thicken.
      const heat = (bar - 3) / 4;
      drums(g, i, t, 0.18 + heat * 0.18);
      if (bar >= 6 && i % 2 === 0) highDrum(g, t, 0.05 + heat * 0.06);
      if (bar === 7 && i >= 8) highDrum(g, t, 0.06 + i * 0.01);
      if (i === 0) {
        bass(g, t, ROOTS[chord]!, sd * 14, 0.14);
        pad(g, t, CHORDS[chord]!, sd * 16, 0.025 + heat * 0.015);
      }
      anthem(g, step - 64, t, sd, 0.04, false);
    } else if (bar < 16 || (bar >= 18 && bar < 23)) {
      // Drops.
      const big = bar >= 18;
      const from = big ? 18 : 8;
      const c = (bar - from) % 4;
      drums(g, i, t, 0.36);
      if (i % 4 === 0) lowDrum(g, t, 0.34);
      if (i % 2 === 0) bass(g, t, ROOTS[c]! + (i % 4 === 2 ? 12 : 0), sd * 1.7, 0.16);
      if (i === 0) {
        pad(g, t, CHORDS[c]!, sd * 16, 0.03);
        if ((bar - from) % 4 === 0) g.noise({ t, dur: 1.4, gain: 0.12, filter: { type: 'highpass', freq: 5000 } });
      }
      anthem(g, step - from * 16, t, sd, big ? 0.06 : 0.05, big);
      if (big) {
        const note = OSTINATO[i];
        if (note) g.bell(t, hz(note + 12), 0.2, 0.04);
        if (i % 2 === 1) g.noise({ t, dur: 0.04, gain: 0.05, filter: { type: 'highpass', freq: 7000 } });
      }
    } else if (bar < 18) {
      // Breakdown: near silence, then a riser.
      if (step === 16 * 16) {
        g.noise({ t, dur: sd * 31, gain: 0.16, attack: sd * 30, filter: { type: 'bandpass', freq: 300, to: 7000, q: 2 } });
        g.tone({ t, freq: hz(50), to: hz(74), dur: sd * 31, gain: 0.07, type: 'sawtooth', attack: sd * 28, release: sd });
      }
      if (i === 0 && bar === 16) g.bell(t, hz(86), 1.5, 0.07);
      if (bar === 17 && i >= 8 && i < 15) highDrum(g, t, (i - 7) * 0.02);
    } else if (step === 23 * 16) {
      // One final chord that rings out to the end.
      lowDrum(g, t, 0.6);
      g.tone({ t, freq: hz(26), dur: 3.2, gain: 0.3 });
      g.noise({ t, dur: 2.8, gain: 0.25, filter: { type: 'highpass', freq: 3000 } });
      for (const n of [50, 57, 62, 66, 69, 74, 78]) {
        g.tone({ t, freq: hz(n), dur: 3.4, gain: 0.045, type: 'sawtooth', filter: { type: 'lowpass', freq: 5000, to: 600 } });
      }
      g.bell(t, hz(86), 3.2, 0.12);
      g.bell(t, hz(50), 3.4, 0.16);
    }
  },
};

/** Festival tracks join when their chunk loads. */
export const TRACKS: Partial<Record<MusicTrack, TrackDef>> = { festive, relax, finale };
