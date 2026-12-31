/** One short original sting per firework id. */
import type { Group, ToneOpts } from './synth';
import { hz } from './synth';
import { WORLD_SIGNATURES } from './world-signatures';

type Sting = (g: Group, t: number) => void;

/** Plays MIDI notes one after another. */
function run(
  g: Group,
  t: number,
  step: number,
  notes: number[],
  opts: Partial<ToneOpts> & { dur: number; gain: number },
): void {
  notes.forEach((n, i) => g.tone({ ...opts, t: t + i * step, freq: hz(n) }));
}

function brass(g: Group, t: number, midi: number, dur: number, gain = 0.07): void {
  for (const detune of [-9, 9]) {
    g.tone({
      t,
      freq: hz(midi),
      detune,
      dur,
      gain,
      type: 'sawtooth',
      attack: 0.04,
      release: dur * 0.3,
      filter: { type: 'lowpass', freq: 700, to: 2800 },
    });
  }
}

function drum(g: Group, t: number, freq: number, gain = 0.3): void {
  g.tone({ t, freq, to: freq * 0.5, dur: 0.18, gain });
  g.noise({ t, dur: 0.05, gain: gain * 0.4, filter: { type: 'bandpass', freq: freq * 8 } });
}

function click(g: Group, t: number, freq: number, gain = 0.15, dur = 0.03): void {
  g.noise({ t, dur, gain, attack: 0.001, filter: { type: 'bandpass', freq, q: 4 } });
}

/** A vowel-ish blip: sawtooth through a formant bandpass. */
function voice(g: Group, t: number, from: number, to: number, formant: number, dur: number, gain = 0.22): void {
  g.tone({
    t,
    freq: from,
    to,
    dur,
    gain,
    type: 'sawtooth',
    attack: 0.015,
    filter: { type: 'bandpass', freq: formant, q: 5 },
  });
}

function buzz(g: Group, t: number, dur: number, freq = 110): void {
  g.tone({ t, freq, dur, gain: 0.12, type: 'square', release: 0.03, filter: { type: 'lowpass', freq: 1400 } });
  g.tone({ t, freq: freq * 1.06, dur, gain: 0.1, type: 'square', release: 0.03, filter: { type: 'lowpass', freq: 1400 } });
}

export const SIGNATURES: Readonly<Record<string, Sting>> = {
  kidlat(g, t) {
    g.noise({ t, dur: 0.12, gain: 0.5, attack: 0.001, filter: { type: 'highpass', freq: 2000 } });
    g.tone({ t, freq: 2400, to: 60, dur: 0.35, gain: 0.14, type: 'sawtooth', chop: 55 });
    g.noise({ t: t + 0.06, buffer: 'brown', dur: 1.8, gain: 0.5, chop: 9 });
    g.tone({ t: t + 0.04, freq: 75, to: 30, dur: 1.2, gain: 0.45 });
  },
  opus(g, t) {
    for (const n of [50, 57, 62, 66, 69, 74]) {
      for (const detune of [-11, 11]) {
        g.tone({
          t,
          freq: hz(n),
          detune,
          dur: 2.4,
          gain: 0.03,
          type: 'sawtooth',
          attack: 0.5,
          release: 0.8,
          vibrato: { rate: 5, depth: 3 },
          filter: { type: 'bandpass', freq: 850, to: 1300, q: 1.2 },
        });
      }
    }
    // Token counter ticking down faster and lower until empty.
    let at = t + 0.3;
    for (let i = 0; i < 18; i++) {
      g.tone({ t: at, freq: 2200 - i * 90, dur: 0.035, gain: 0.07, type: 'square' });
      at += 0.14 - i * 0.0055;
    }
    buzz(g, at + 0.05, 0.3, 90);
  },
  sonnet(g, t) {
    run(g, t, 0.055, [69, 73, 76, 81, 85, 88, 81, 85, 88, 93, 97, 100], {
      dur: 0.11,
      gain: 0.1,
      type: 'triangle',
    });
    g.bell(t + 0.68, hz(93), 0.9, 0.1);
  },
  bisaya(g, t) {
    [180, 180, 240, 150, 240, 200, 150, 110].forEach((f, i) => drum(g, t + i * 0.085, f));
    for (const n of [62, 66, 69, 74]) brass(g, t + 0.72, n, 0.7, 0.055);
    g.bell(t + 0.72, hz(86), 0.8, 0.08);
  },
  pambansang(g, t) {
    const line: [number, number, number][] = [
      [0, 62, 0.3],
      [0.33, 69, 0.2],
      [0.55, 69, 0.2],
      [0.77, 74, 0.45],
      [1.25, 71, 0.25],
      [1.52, 76, 0.3],
      [1.85, 78, 1.0],
    ];
    for (const [at, n, d] of line) brass(g, t + at, n, d, 0.075);
    for (const n of [50, 57, 66, 69]) brass(g, t + 1.85, n, 1.0, 0.04);
    drum(g, t, 90);
    drum(g, t + 1.85, 70, 0.4);
  },
  dragon(g, t) {
    g.tone({
      t,
      freq: 85,
      to: 55,
      dur: 1.2,
      gain: 0.22,
      type: 'sawtooth',
      attack: 0.25,
      chop: 31,
      filter: { type: 'lowpass', freq: 300, to: 1100 },
    });
    g.noise({ t, buffer: 'brown', dur: 1.2, gain: 0.35, attack: 0.3, filter: { type: 'bandpass', freq: 250, to: 700 } });
    g.bell(t + 1.15, 98, 2.4, 0.3);
    g.bell(t + 1.15, 147, 1.8, 0.12);
  },
  breaker(g, t) {
    g.tone({ t, freq: 160, to: 28, dur: 0.9, gain: 0.55 });
    g.noise({ t: t + 0.5, dur: 1.2, gain: 0.2, attack: 1.1, filter: { type: 'bandpass', freq: 300, to: 6000, q: 2 } });
    g.tone({ t: t + 0.5, freq: 110, to: 880, dur: 1.2, gain: 0.07, type: 'sawtooth', attack: 1.0 });
    drum(g, t + 1.72, 100, 0.45);
  },
  marites(g, t) {
    let at = t;
    for (let i = 0; i < 16; i++) {
      const f = 190 + Math.random() * 130;
      voice(g, at, f, f * (0.8 + Math.random() * 0.5), 700 + Math.random() * 1600, 0.07, 0.2);
      if (i % 3 === 0) click(g, at + 0.03, 5500, 0.08, 0.08);
      at += 0.07 + Math.random() * 0.04 + (i === 9 ? 0.18 : 0);
    }
  },
  sahod(g, t) {
    click(g, t, 3000, 0.25);
    click(g, t + 0.09, 2000, 0.25);
    g.bell(t + 0.16, 1568, 0.7, 0.14);
    g.bell(t + 0.16, 2093, 0.7, 0.09);
    [67, 66, 65].forEach((n, i) => {
      brass(g, t + 0.8 + i * 0.32, n - 7, 0.3);
    });
    g.tone({
      t: t + 1.76,
      freq: hz(57),
      to: hz(50),
      dur: 0.9,
      gain: 0.12,
      type: 'sawtooth',
      release: 0.3,
      vibrato: { rate: 6, depth: 6 },
      filter: { type: 'lowpass', freq: 1200 },
    });
  },
  lechon(g, t) {
    for (let i = 0; i < 22; i++) {
      click(g, t + i * 0.045 + Math.random() * 0.03, 1500 + Math.random() * 4500, 0.15 + Math.random() * 0.25);
    }
    g.noise({ t, buffer: 'crackle', dur: 1.3, gain: 0.3, filter: { type: 'highpass', freq: 1500 } });
  },
  utang(g, t) {
    for (let i = 0; i < 12; i++) click(g, t + i * (0.11 - i * 0.004), i % 2 ? 500 : 750, 0.4, 0.045);
    for (let i = 0; i < 5; i++) {
      const at = t + 0.25 + i * 0.17;
      g.tone({ t: at, freq: hz(83), dur: 0.05, gain: 0.07, type: 'square' });
      g.tone({ t: at + 0.05, freq: hz(88), dur: 0.14, gain: 0.07, type: 'square' });
    }
  },
  judgemental(g, t) {
    run(g, t, 0.06, [62, 64, 66, 69, 71, 74, 76, 78, 81, 83, 86, 88, 90], {
      dur: 0.35,
      gain: 0.07,
      type: 'triangle',
    });
    g.tone({ t, freq: 300, to: 2400, dur: 0.9, gain: 0.04 });
    voice(g, t + 1.0, 220, 150, 600, 0.45, 0.25);
  },
  balikbayan(g, t) {
    g.noise({ t, buffer: 'brown', dur: 1.8, gain: 0.4, attack: 0.9, filter: { type: 'lowpass', freq: 1800, to: 300 } });
    g.tone({
      t,
      freq: 520,
      to: 300,
      dur: 1.8,
      gain: 0.06,
      type: 'sawtooth',
      attack: 0.9,
      filter: { type: 'lowpass', freq: 1500 },
    });
    g.bell(t + 1.6, hz(80), 0.8, 0.13);
    g.bell(t + 2.0, hz(75), 1.1, 0.13);
  },
  tita(g, t) {
    [200, 245, 300].forEach((f, i) => {
      // "hm" hum, then the rising "mm?"
      voice(g, t + i * 0.5, f, f, 350, 0.1, 0.25);
      voice(g, t + i * 0.5 + 0.12, f, f * 1.45, 500 + i * 120, 0.3, 0.28);
    });
  },
  sanaall(g, t) {
    run(g, t, 0.085, [62, 66, 69, 73, 74, 78, 81, 85, 86, 90], { dur: 1.3, gain: 0.075, type: 'triangle' });
    for (const n of [50, 57, 66]) g.tone({ t, freq: hz(n), dur: 2.2, gain: 0.04, attack: 0.6 });
  },
  chairman(g, t) {
    g.tone({ t, freq: 2750, to: 2900, dur: 0.5, gain: 0.05, attack: 0.35 });
    for (const at of [0.55, 0.75]) {
      click(g, t + at, 900, 0.5, 0.05);
      g.tone({ t: t + at, freq: 190, to: 120, dur: 0.12, gain: 0.3 });
    }
    for (let i = 0; i < 18; i++) {
      click(g, t + 1.0 + i * 0.042, 1800, 0.06 + i * 0.012, 0.05);
    }
    drum(g, t + 1.8, 80, 0.45);
  },
  gitpush(g, t) {
    for (let i = 0; i < 12; i++) {
      g.tone({
        t: t + i * 0.035,
        freq: 80 + Math.random() * 2400,
        dur: 0.03,
        gain: 0.09,
        type: 'square',
      });
    }
    g.noise({ t, dur: 0.42, gain: 0.12, rate: 0.12, chop: 34 });
    buzz(g, t + 0.5, 0.16);
    buzz(g, t + 0.72, 0.16);
    g.tone({ t: t + 1.0, freq: 130, to: 30, dur: 0.6, gain: 0.55 });
    g.noise({ t: t + 1.0, dur: 0.3, gain: 0.35, filter: { type: 'lowpass', freq: 1200 } });
  },
  merge(g, t) {
    for (const [from, type] of [
      [330, 'sawtooth'],
      [587, 'triangle'],
    ] as const) {
      g.tone({
        t,
        freq: from,
        to: 440,
        glide: 1.1,
        dur: 1.7,
        gain: 0.09,
        type,
        attack: 0.1,
        release: 0.4,
        filter: { type: 'lowpass', freq: 2200 },
      });
    }
    g.bell(t + 1.15, 880, 1.0, 0.11);
  },
  bug(g, t) {
    for (const f of [180, 187]) {
      g.tone({
        t,
        freq: f,
        to: f * 1.3,
        dur: 1.4,
        gain: 0.08,
        type: 'sawtooth',
        attack: 0.2,
        release: 0.3,
        chop: 26,
        vibrato: { rate: 7, depth: 35 },
        filter: { type: 'bandpass', freq: 1100, q: 1.5 },
      });
    }
    click(g, t + 1.45, 700, 0.4, 0.09);
  },
  works(g, t) {
    for (const at of [0, 0.16, 0.32, 0.55, 0.9]) g.tone({ t: t + at, freq: hz(76), dur: 0.08, gain: 0.11 });
    run(g, t + 1.55, 0.11, [74, 78, 81], { dur: 0.16, gain: 0.12, type: 'triangle' });
    for (const n of [74, 78, 81, 86]) brass(g, t + 1.9, n, 0.7, 0.045);
  },
  npm(g, t) {
    let at = t;
    for (let i = 0; i < 32; i++) {
      g.tone({ t: at, freq: 500 + i * 55, dur: 0.028, gain: 0.08, type: 'square' });
      at += Math.max(0.018, 0.13 * Math.pow(0.9, i));
    }
    drum(g, at + 0.03, 110, 0.35);
  },
  notfound(g, t) {
    buzz(g, t, 0.18, 130);
    buzz(g, t + 0.25, 0.35, 98);
    g.noise({ t: t + 0.85, dur: 0.15, gain: 0.2, filter: { type: 'highpass', freq: 3000 } });
    [81, 88, 93].forEach((n, i) => g.bell(t + 0.9 + i * 0.1, hz(n), 1.1, 0.11));
  },
  friday(g, t) {
    for (const at of [0, 0.7, 1.35]) {
      g.tone({ t: t + at, freq: 70, to: 40, dur: 0.16, gain: 0.5 });
      g.tone({ t: t + at + 0.19, freq: 60, to: 36, dur: 0.16, gain: 0.35 });
    }
    g.tone({ t, freq: 466, to: 494, dur: 1.9, gain: 0.03, type: 'triangle', attack: 1.5 });
    run(g, t + 2.0, 0.09, [74, 81, 86], { dur: 0.6, gain: 0.11, type: 'triangle' });
  },
  vibe(g, t) {
    [50, 62, 57, 65, 60, 69, 72, 74].forEach((n, i) => {
      g.tone({
        t: t + i * 0.11,
        freq: hz(n),
        dur: 0.2,
        gain: 0.14,
        type: 'sawtooth',
        filter: { type: 'lowpass', freq: 4500, to: 300, q: 9 },
      });
    });
  },
  overflow(g, t) {
    for (let i = 0; i < 9; i++) {
      g.tone({ t: t + i * 0.11, freq: hz(55 + i * 4), dur: 0.09, gain: 0.09, type: 'square' });
    }
    for (let i = 0; i < 14; i++) {
      const at = t + 1.1 + i * 0.05 + Math.random() * 0.03;
      g.tone({ t: at, freq: 900 - i * 50 + Math.random() * 120, to: 80, dur: 0.11, gain: 0.1, type: 'triangle' });
      click(g, at, 1200 - i * 60, 0.15);
    }
    drum(g, t + 1.9, 75, 0.45);
  },
  hello(g, t) {
    g.tone({ t, freq: 987, dur: 0.14, gain: 0.1, type: 'square', release: 0.02 });
    run(g, t + 0.28, 0.13, [72, 79, 84], { dur: 0.12, gain: 0.08, type: 'square', release: 0.02 });
    g.noise({ t: t + 0.7, dur: 0.25, gain: 0.05, chop: 40, filter: { type: 'bandpass', freq: 1800 } });
  },
  konami(g, t) {
    run(g, t, 0.07, [55, 59, 62, 67, 57, 61, 64, 69, 59, 63, 66, 71], {
      dur: 0.07,
      gain: 0.09,
      type: 'square',
      release: 0.01,
    });
    run(g, t + 0.9, 0.09, [74, 78, 83], { dur: 0.09, gain: 0.09, type: 'square', release: 0.01 });
    g.tone({ t: t + 1.17, freq: hz(86), dur: 0.55, gain: 0.09, type: 'square', vibrato: { rate: 11, depth: 22 } });
  },
  secret(g, t) {
    for (const [at, from, to] of [
      [0, 300, 1500],
      [0.14, 1500, 250],
      [0.3, 400, 1900],
      [0.4, 1900, 500],
    ] as const) {
      g.noise({ t: t + at, dur: 0.11, gain: 0.45, filter: { type: 'bandpass', freq: from, to, q: 6 } });
    }
    drum(g, t + 0.6, 90, 0.5);
    click(g, t + 0.84, 1900, 0.45, 0.12);
    drum(g, t + 1.02, 90, 0.4);
    drum(g, t + 1.14, 90, 0.5);
    click(g, t + 1.32, 1900, 0.5, 0.16);
  },
  rice(g, t) {
    for (let i = 0; i < 70; i++) {
      // Density swells then thins, like poured grain.
      const at = t + (i / 70) * 1.6 + Math.random() * 0.08;
      click(g, at, 3000 + Math.random() * 5000, 0.05 + Math.sin((i / 70) * Math.PI) * 0.16, 0.018);
    }
  },
  commit(g, t) {
    let at = t;
    for (let i = 0; i < 11; i++) {
      click(g, at, 2200 + Math.random() * 1500, 0.16);
      at += 0.06 + Math.random() * 0.05;
    }
    click(g, at + 0.18, 800, 0.45, 0.07);
    g.tone({ t: at + 0.18, freq: 160, to: 70, dur: 0.16, gain: 0.3 });
    g.bell(at + 0.34, hz(88), 0.5, 0.07);
  },
  // A plucked phrase in the miyako-bushi scale, over a festival drum.
  hanabi(g, t) {
    drum(g, t, 95, 0.35);
    [76, 77, 81, 83, 84, 83, 81, 77, 76].forEach((n, i) => {
      g.tone({ t: t + 0.1 + i * 0.16 + (i > 4 ? 0.12 : 0), freq: hz(n), dur: 0.7, gain: 0.11, type: 'triangle', attack: 0.002, release: 0.6 });
      g.tone({ t: t + 0.1 + i * 0.16 + (i > 4 ? 0.12 : 0), freq: hz(n + 12), dur: 0.2, gain: 0.03, type: 'sawtooth', attack: 0.002, release: 0.18 });
    });
  },
  nagaoka(g, t) {
    // Taiko, speeding up into the wings.
    let at = t;
    for (let i = 0; i < 14; i++) { drum(g, at, i % 4 ? 85 : 62, 0.24 + i * 0.012); at += 0.2 - i * 0.0095; }
    for (const n of [57, 64, 69, 76]) brass(g, at, n, 1.4, 0.05);
  },
  sydney(g, t) {
    // A low drone with a slow growl.
    for (const m of [1, 2, 3]) g.tone({ t, freq: 73 * m, dur: 1.7, gain: 0.13 / m, type: 'sawtooth', attack: 0.12, release: 0.5, vibrato: { rate: 6, depth: 14 }, filter: { type: 'bandpass', freq: 320, to: 950, q: 2 } });
    run(g, t + 0.9, 0.09, [69, 74, 78, 81], { dur: 0.35, gain: 0.08, type: 'triangle' });
  },
  hongkong(g, t) {
    run(g, t, 0.1, [74, 76, 79, 81, 83, 81, 86, 88], { dur: 0.3, gain: 0.09, type: 'triangle' });
    for (let i = 0; i < 5; i++) g.tone({ t: t + i * 0.16, freq: 1900 - i * 120, to: 320, dur: 0.14, gain: 0.05, type: 'sawtooth' });
    g.bell(t + 0.85, hz(62), 1.8, 0.14);
  },
  dubai(g, t) {
    [0, 0.22, 0.33, 0.55, 0.77, 0.88, 1.1].forEach((d, i) => drum(g, t + d, i % 3 ? 210 : 105, 0.26));
    run(g, t + 0.1, 0.13, [62, 63, 66, 67, 69, 67, 69, 74], { dur: 0.28, gain: 0.08, type: 'sawtooth', filter: { type: 'lowpass', freq: 2200 } });
  },
  paris(g, t) {
    // Musette waltz: two reeds, slightly out of tune with each other.
    [[0, 76], [0.24, 81], [0.48, 84], [0.72, 83], [0.96, 81], [1.2, 80], [1.44, 81]].forEach(([d, n]) => { for (const detune of [-14, 14]) g.tone({ t: t + d!, freq: hz(n!), detune, dur: 0.26, gain: 0.05, type: 'square', attack: 0.02, filter: { type: 'lowpass', freq: 2400 } }); });
    for (const d of [0, 0.72, 1.44]) g.tone({ t: t + d, freq: hz(45), dur: 0.3, gain: 0.16, type: 'triangle' });
  },
  london(g, t) {
    // Four bells and a very large one.
    [68, 66, 64, 59].forEach((n, i) => g.bell(t + i * 0.2, hz(n), 1.3, 0.1));
    g.bell(t + 0.95, hz(40), 2.8, 0.22);
  },
  newyork(g, t) {
    // Swung brass stabs.
    ([[0, 65], [0.3, 68], [0.4, 70], [0.72, 72], [1.02, 75], [1.12, 77]] as const).forEach(([d, n]) => { brass(g, t + d, n, 0.22, 0.06); brass(g, t + d, n - 5, 0.22, 0.035); });
    for (let i = 0; i < 6; i++) click(g, t + i * 0.2 + (i % 2 ? 0.07 : 0), 7000, 0.12);
  },
  // One round bloom: everything opens together and is gone.
  chrysanthemum(g, t) {
    g.tone({ t, freq: 140, to: 60, dur: 0.3, gain: 0.3 });
    g.noise({ t, dur: 0.5, gain: 0.2, attack: 0.09, filter: { type: 'bandpass', freq: 1200, to: 3200, q: 0.8 } });
    for (const n of [74, 78, 81, 86]) g.bell(t + 0.06, hz(n), 1.3, 0.07);
  },
  // Dry and jagged: three cracks, then the air rolling.
  lightning(g, t) {
    [0, 0.07, 0.19].forEach((at, i) => g.noise({ t: t + at, dur: 0.05, gain: i === 2 ? 0.6 : 0.35, attack: 0.001, filter: { type: 'highpass', freq: 2600 } }));
    g.noise({ t: t + 0.22, dur: 0.3, gain: 0.3, filter: { type: 'bandpass', freq: 1500, to: 300, q: 0.7 } });
    g.noise({ t: t + 0.3, buffer: 'brown', dur: 1.5, gain: 0.3, chop: 5.5, release: 1, filter: { type: 'lowpass', freq: 500, to: 160 } });
  },
  // Three wingbeats, then a climbing horn call.
  phoenix(g, t) {
    for (let i = 0; i < 3; i++) g.noise({ t: t + i * 0.36, buffer: 'brown', dur: 0.34, gain: 0.3 + i * 0.05, attack: 0.16, filter: { type: 'bandpass', freq: 450, to: 1100, q: 0.9 } });
    [62, 69, 74, 81].forEach((n, i) => g.tone({ t: t + 1.05 + i * 0.17, freq: hz(n), dur: i === 3 ? 1.4 : 0.3, gain: 0.08, wave: 'brass', attack: 0.05, release: 0.2 }));
    g.noise({ t: t + 1.5, dur: 1.2, gain: 0.07, attack: 0.5, filter: { type: 'highpass', freq: 4000 } });
  },
  // Two voices sliding through each other, and a ring that closes.
  portal(g, t) {
    g.tone({ t, freq: 220, to: 660, dur: 1.5, gain: 0.09, attack: 0.5, chop: 9, vibrato: { rate: 7, depth: 9 } });
    g.tone({ t, freq: 990, to: 330, dur: 1.5, gain: 0.06, attack: 0.5, chop: 13, type: 'triangle' });
    g.noise({ t: t + 0.4, dur: 1.1, gain: 0.09, attack: 0.9, filter: { type: 'bandpass', freq: 400, to: 2600, q: 5 } });
    g.bell(t + 1.5, hz(69), 1.6, 0.12);
  },
  // Lanterns let go: warm, sparse and quiet, nothing with an edge.
  lantern(g, t) {
    g.noise({ t, buffer: 'brown', dur: 2.6, gain: 0.08, attack: 1.2, filter: { type: 'bandpass', freq: 500, q: 0.7 } });
    [69, 74, 78, 81].forEach((n, i) => g.tone({ t: t + 0.2 + i * 0.55, freq: hz(n), dur: 1.6, gain: 0.07, wave: 'horn', attack: 0.3 }));
    g.bell(t + 2.4, hz(86), 1.4, 0.03);
  },
  ...WORLD_SIGNATURES,
  continue(g, t) {
    for (const at of [0, 0.09, 0.17, 0.28, 0.35, 0.47, 1.45, 1.52, 1.6, 1.68, 1.75, 1.83, 1.9]) {
      click(g, t + at, 2200 + Math.random() * 1500, 0.17);
    }
    g.tone({ t: t + 0.85, freq: 440, to: 415, dur: 0.3, gain: 0.05, type: 'triangle' });
    g.bell(t + 2.05, hz(81), 0.6, 0.09);
  },
};

/** Loudness make-up for stings that are thin by nature (narrow filters, tiny clicks). */
export const SIGNATURE_GAIN: Readonly<Record<string, number>> = {
  marites: 3.5,
  utang: 3,
  tita: 3,
  judgemental: 2.2,
  hello: 2,
  bug: 2.2,
  konami: 2,
  rice: 2.2,
  continue: 1.8,
  sonnet: 1.7,
};
