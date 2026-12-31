import type { Group } from './synth';
import type { BoomKind, UiSound } from './types';
import { hz } from './synth';

interface BoomShape {
  /** Sub drop: start Hz, length, level. */
  sub: [number, number, number];
  /** Noise body: lowpass Hz, length, level. */
  body: [number, number, number];
  /** Crackle tail: delay, length, level. */
  tail: [number, number, number];
}

const SHAPES: Record<BoomKind, BoomShape> = {
  peony: { sub: [120, 0.6, 0.5], body: [2600, 0.7, 0.4], tail: [0.2, 1.0, 0.16] },
  willow: { sub: [95, 0.8, 0.38], body: [1500, 1.0, 0.25], tail: [0.35, 2.2, 0.22] },
  ring: { sub: [140, 0.4, 0.35], body: [3500, 0.45, 0.3], tail: [0.15, 0.6, 0.08] },
  digital: { sub: [110, 0.4, 0.38], body: [4000, 0.3, 0.2], tail: [0.1, 0.5, 0.07] },
  thunder: { sub: [80, 1.4, 0.6], body: [900, 1.8, 0.5], tail: [0.05, 1.4, 0.2] },
  soft: { sub: [100, 0.5, 0.22], body: [900, 0.6, 0.16], tail: [0.25, 0.8, 0.05] },
  heavy: { sub: [90, 1.2, 0.7], body: [1800, 1.2, 0.45], tail: [0.25, 1.5, 0.15] },
  pop: { sub: [220, 0.12, 0.3], body: [5000, 0.14, 0.28], tail: [0.05, 0.25, 0.05] },
  crackle: { sub: [150, 0.2, 0.18], body: [6000, 0.25, 0.15], tail: [0.03, 1.8, 0.42] },
  chime: { sub: [130, 0.35, 0.2], body: [3000, 0.35, 0.14], tail: [0.2, 0.9, 0.06] },
};

/** Balance of sub against low-mid thump, measured to keep each boom's loudness. */
const SUB_TRIM = 0.84;
const MID = 1.1;

export function isBoomKind(kind: string): kind is BoomKind {
  return Object.prototype.hasOwnProperty.call(SHAPES, kind);
}

/** 1 +/- amount, so two booms of one kind are never the same recording. */
const vary = (amount: number): number => 1 + (Math.random() * 2 - 1) * amount;

export function playBoom(g: Group, kind: BoomKind, size: number, t: number): void {
  const shape = SHAPES[kind];
  const stretch = (0.6 + size * 0.4) * vary(0.1);
  const pitch = (1.25 - size * 0.25) * vary(0.08);
  const level = 0.55 + size * 0.3;

  const [subHz, subDur, subGain] = shape.sub;
  g.tone({ t, freq: subHz * pitch, to: 32 * vary(0.15), dur: subDur * stretch, gain: subGain * level * SUB_TRIM });
  const [cut, bodyDur, bodyGain] = shape.body;
  g.noise({
    t,
    dur: bodyDur * stretch,
    gain: bodyGain * level,
    attack: 0.002,
    filter: { type: 'lowpass', freq: cut * pitch * vary(0.2), to: 220 },
  });
  // Phone speakers lose the sub: this thump in the low mids is what they play.
  g.noise({
    t,
    dur: Math.min(0.6, bodyDur * 0.6) * stretch,
    gain: (subGain + bodyGain) * level * MID,
    attack: 0.004,
    filter: { type: 'bandpass', freq: 520 * pitch * vary(0.15), to: 260, q: 0.8 },
  });
  const [delay, tailDur, tailGain] = shape.tail;
  g.noise({
    t: t + delay * vary(0.25),
    buffer: 'crackle',
    rate: vary(0.2),
    dur: tailDur * stretch,
    gain: tailGain * level,
    attack: 0.05,
    filter: { type: 'highpass', freq: 1800 },
  });

  // Big ones come back once, softer and duller, off the buildings across the water.
  if (size >= 1.1 || kind === 'heavy' || kind === 'thunder') {
    g.noise({ t: t + 0.6 * vary(0.2), buffer: 'brown', dur: 1.1 * stretch, gain: 0.16 * level, attack: 0.09, filter: { type: 'lowpass', freq: 850 * vary(0.2), to: 240 } });
  }

  if (kind === 'ring') {
    g.tone({ t, freq: 740 * pitch, to: 660 * pitch, dur: 0.9, gain: 0.09 });
    g.tone({ t, freq: 1117 * pitch, dur: 0.6, gain: 0.05 });
  } else if (kind === 'digital') {
    [84, 91, 79, 96, 88, 100].forEach((n, i) => {
      g.tone({ t: t + 0.04 + i * 0.055, freq: hz(n), dur: 0.05, gain: 0.07, type: 'square' });
    });
  } else if (kind === 'chime') {
    // Start anywhere in the chord.
    const from = Math.floor(Math.random() * 4);
    [81, 85, 88, 93].forEach((_, i, notes) => g.bell(t + 0.05 + i * 0.09, hz(notes[(i + from) % 4]!), 1.2, 0.1));
  } else if (kind === 'thunder') {
    g.noise({ t: t + 0.12, buffer: 'brown', dur: 2.2 * stretch, gain: 0.45 * level, chop: 7 });
  }
}

export function playLaunch(g: Group, duration: number, t: number): void {
  g.tone({ t, freq: 150, to: 45, dur: 0.18, gain: 0.3 });
  g.noise({ t, dur: 0.12, gain: 0.14, filter: { type: 'lowpass', freq: 700 } });
  g.tone({
    t: t + 0.04,
    freq: 650 + Math.random() * 150,
    to: 1700 + Math.random() * 300,
    dur: duration,
    gain: 0.045,
    attack: duration * 0.4,
    vibrato: { rate: 22, depth: 28 },
  });
  g.noise({
    t: t + 0.04,
    dur: duration,
    gain: 0.05,
    attack: duration * 0.3,
    filter: { type: 'bandpass', freq: 900, to: 3800, q: 3 },
  });
}

export function playUi(g: Group, kind: UiSound, t: number): void {
  switch (kind) {
    case 'tap':
      g.tone({ t, freq: 620, to: 420, dur: 0.06, gain: 0.12 });
      break;
    case 'select':
      g.tone({ t, freq: hz(79), dur: 0.08, gain: 0.1, type: 'triangle' });
      g.tone({ t: t + 0.06, freq: hz(86), dur: 0.12, gain: 0.1, type: 'triangle' });
      break;
    case 'unlock':
      [74, 78, 81, 86].forEach((n, i) => g.bell(t + i * 0.07, hz(n), 0.5, 0.09));
      break;
    case 'tick':
      g.tone({ t, freq: 1050, dur: 0.07, gain: 0.14, type: 'triangle' });
      break;
    case 'go':
      g.tone({ t, freq: 1568, dur: 0.35, gain: 0.14, type: 'triangle', release: 0.15 });
      g.tone({ t, freq: 784, dur: 0.35, gain: 0.08, type: 'square', release: 0.15 });
      break;
  }
}
