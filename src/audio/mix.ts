/** The shared signal chain: buses, listening modes, ducking and the master stage. Also the WAV writer. */
import { makeImpulse } from './synth';
import type { AudioLevels, ListeningMode } from './types';

export type Curve = Exclude<ListeningMode, 'auto'> | 'neutral';

interface Spec {
  /** Music high-pass corner, Hz. */
  cut: number;
  /** Low shelf on music and on effects, dB. */
  shelf: number;
  sfxShelf: number;
  /** Broad lift around 2 kHz, dB. */
  presence: number;
  /** Level of the small-speaker harmonics path. */
  harm: number;
  width: number;
  /** Boom level, dB. */
  boom: number;
  threshold: number;
  ratio: number;
  /** Level gained at the master stage once the compressor's own make-up is taken out, dB. */
  lift: number;
}

export const CURVES: Record<Curve, Spec> = {
  neutral: { cut: 32, shelf: -4, sfxShelf: -2, presence: 3, harm: 0.12, width: 0.24, boom: 0, threshold: -10, ratio: 2.2, lift: 8.5 },
  speaker: { cut: 45, shelf: -8, sfxShelf: -5, presence: 4.5, harm: 0.3, width: 0.18, boom: 0, threshold: -13, ratio: 2.5, lift: 9 },
  headphones: { cut: 28, shelf: -2, sfxShelf: 0, presence: 1.5, harm: 0.04, width: 0.34, boom: -2, threshold: -9, ratio: 2, lift: 8 },
  night: { cut: 42, shelf: -7, sfxShelf: -6, presence: 2, harm: 0.1, width: 0.2, boom: -8, threshold: -30, ratio: 6, lift: 10 },
};

export const DUCK_DB = 2.5;
export const DUCK_MAX_DB = 4;
const DUCK_HOLD = 0.5;

export const fromDb = (db: number): number => Math.pow(10, db / 20);

/** 'auto' means the small-speaker curve on a phone, else the neutral one. */
export function resolveCurve(mode: ListeningMode): Curve {
  if (mode !== 'auto') return mode;
  try {
    return matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 600 ? 'speaker' : 'neutral';
  } catch {
    return 'neutral';
  }
}

/** Linear below 0.7, then saturates so the output can never exceed ~0.91. */
export function limiterCurve(): Float32Array<ArrayBuffer> {
  return shape(1025, (x) => {
    const a = Math.abs(x);
    return Math.sign(x) * (a <= 0.7 ? a : 0.7 + 0.25 * Math.tanh((a - 0.7) / 0.25));
  });
}

/** Lopsided soft clip: adds the even and odd harmonics that let a small speaker suggest a bass note. */
const saturation = (): Float32Array<ArrayBuffer> => shape(1025, (x) => (Math.tanh(3 * (x + 0.12)) - Math.tanh(0.36)) / 2);

function shape(n: number, f: (x: number) => number): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(n);
  for (let i = 0; i < n; i++) curve[i] = f((2 * i) / (n - 1) - 1);
  return curve;
}

export class Chain {
  /** Inputs. Voices connect here; the faders sit behind them. */
  readonly music: GainNode;
  readonly sfx: GainNode;
  readonly booms: GainNode;
  readonly ui: GainNode;
  readonly ambience: GainNode;
  readonly instruments: GainNode;
  /** Reverb send for effects (follows the effects fader) and for sources already faded. */
  readonly reverb: GainNode;
  readonly wet: GainNode;
  /** The "mountain" echo, shared by all booms. */
  readonly echo: GainNode;
  /** Last node before the destination: master volume. */
  readonly master: GainNode;
  /** Current boom trim, for sends that bypass the boom bus. */
  boomGain = 1;

  private readonly musicFader: GainNode;
  private readonly sfxFader: GainNode;
  private readonly duckGain: GainNode;
  private readonly highpass: BiquadFilterNode;
  private readonly shelf: BiquadFilterNode;
  private readonly sfxShelf: BiquadFilterNode;
  private readonly presence: BiquadFilterNode;
  private readonly harm: GainNode;
  private readonly sides: GainNode | null = null;
  private readonly comp: DynamicsCompressorNode;
  private readonly trim: GainNode;
  private duckDb = 0;
  private duckEnd = 0;

  constructor(private readonly ctx: BaseAudioContext) {
    const gain = (value: number, to?: AudioNode): GainNode => {
      const n = ctx.createGain();
      n.gain.value = value;
      if (to) n.connect(to);
      return n;
    };
    const filter = (type: BiquadFilterType, freq: number, to?: AudioNode, q = 0.7): BiquadFilterNode => {
      const n = ctx.createBiquadFilter();
      n.type = type;
      n.frequency.value = freq;
      n.Q.value = q;
      if (to) n.connect(to);
      return n;
    };

    this.master = gain(0, ctx.destination);
    const limiter = ctx.createWaveShaper();
    limiter.curve = limiterCurve();
    limiter.connect(this.master);
    this.trim = gain(1, limiter);
    this.comp = ctx.createDynamicsCompressor();
    this.comp.knee.value = 8;
    this.comp.attack.value = 0.015;
    this.comp.release.value = 0.25;
    this.comp.connect(this.trim);
    const mix = gain(1, this.comp);

    const convolver = ctx.createConvolver();
    convolver.buffer = makeImpulse(ctx, 1.8);
    convolver.connect(gain(0.5, mix));
    this.wet = gain(1, convolver);
    this.reverb = gain(0, convolver);

    this.echo = gain(0);
    for (const [time, cutoff, level] of [
      [0.47, 1100, 0.3],
      [0.93, 650, 0.18],
    ] as const) {
      const delay = ctx.createDelay(1.5);
      delay.delayTime.value = time;
      this.echo.connect(delay);
      delay.connect(filter('lowpass', cutoff, gain(level, mix)));
    }

    // Music: tone shaping, a parallel harmonics path, ducking, fader, then a little width.
    this.musicFader = gain(0, mix);
    this.musicFader.connect(gain(0.12, this.wet));
    this.duckGain = gain(1, this.musicFader);
    this.presence = filter('peaking', 2100, this.duckGain, 0.6);
    this.shelf = filter('lowshelf', 140, this.presence);
    this.highpass = filter('highpass', 32, this.shelf);
    this.music = gain(1, this.highpass);

    this.harm = gain(0, this.duckGain);
    const top = filter('lowpass', 2200, this.harm);
    // Two high-passes: what is left below this would only eat headroom a phone cannot play.
    const bottom = filter('highpass', 280, filter('highpass', 280, top));
    const saturator = ctx.createWaveShaper();
    saturator.curve = saturation();
    saturator.connect(bottom);
    const drive = gain(7, saturator);
    this.highpass.connect(filter('highpass', 55, filter('lowpass', 200, drive)));

    // Complementary comb: added on the left, subtracted on the right, so a mono sum cancels it exactly.
    if (typeof ctx.createStereoPanner === 'function') {
      const delay = ctx.createDelay(0.05);
      delay.delayTime.value = 0.011;
      delay.channelCount = 1;
      delay.channelCountMode = 'explicit';
      this.musicFader.connect(filter('highpass', 280, delay));
      this.sides = gain(0);
      delay.connect(this.sides);
      const left = ctx.createStereoPanner();
      left.pan.value = -1;
      left.connect(mix);
      const right = ctx.createStereoPanner();
      right.pan.value = 1;
      right.connect(mix);
      this.sides.connect(left);
      this.sides.connect(gain(-1, right));
    }

    this.sfxFader = gain(0, mix);
    this.sfxShelf = filter('lowshelf', 160, this.sfxFader);
    this.sfx = gain(1, this.sfxShelf);
    this.booms = gain(1, this.sfx);
    this.ui = gain(0, mix);
    this.ambience = gain(0, gain(0.6, mix));
    this.instruments = gain(1, mix);
    this.instruments.connect(gain(0.16, this.wet));
  }

  /** Every change glides, so switching modes never clicks. */
  apply(levels: Required<AudioLevels>, tc: number): void {
    const c = CURVES[resolveCurve(levels.mode)];
    const t = this.ctx.currentTime;
    const to = (p: AudioParam, v: number): void => void p.setTargetAtTime(v, t, tc);
    this.boomGain = fromDb(c.boom);
    to(this.master.gain, levels.muted ? 0 : levels.master);
    to(this.musicFader.gain, levels.music * 0.6);
    for (const n of [this.sfxFader, this.ui, this.reverb, this.echo]) to(n.gain, levels.sfx);
    to(this.ambience.gain, levels.ambience);
    to(this.booms.gain, this.boomGain);
    to(this.highpass.frequency, c.cut);
    to(this.shelf.gain, c.shelf);
    to(this.sfxShelf.gain, c.sfxShelf);
    to(this.presence.gain, c.presence);
    to(this.harm.gain, c.harm);
    if (this.sides) to(this.sides.gain, c.width);
    to(this.comp.threshold, c.threshold);
    to(this.comp.ratio, c.ratio);
    // Browsers add make-up gain of about 0.6 of the reduction at full scale; undo it, then lift.
    to(this.trim.gain, fromDb(c.lift + 0.6 * c.threshold * (1 - 1 / c.ratio)));
  }

  /** Dips the music under a big boom: 20 ms down, about half a second back, never deeper than DUCK_MAX_DB. */
  duck(): void {
    const p = this.duckGain.gain;
    const t = this.ctx.currentTime;
    this.duckDb = t < this.duckEnd ? Math.min(DUCK_MAX_DB, this.duckDb + 1) : DUCK_DB;
    this.duckEnd = t + DUCK_HOLD;
    const now = p.value;
    p.cancelScheduledValues(t);
    p.setValueAtTime(now, t);
    p.setTargetAtTime(fromDb(-this.duckDb), t, 0.007);
    p.setTargetAtTime(1, t + 0.025, 0.17);
  }
}

/** 16-bit PCM stereo WAV. */
export function encodeWav(left: Float32Array, right: Float32Array, rate: number): ArrayBuffer {
  const out = new ArrayBuffer(44 + left.length * 4);
  const v = new DataView(out);
  const text = (at: number, s: string): void => {
    for (let i = 0; i < s.length; i++) v.setUint8(at + i, s.charCodeAt(i));
  };
  text(0, 'RIFF');
  v.setUint32(4, out.byteLength - 8, true);
  text(8, 'WAVEfmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 2, true);
  v.setUint32(24, rate, true);
  v.setUint32(28, rate * 4, true);
  v.setUint16(32, 4, true);
  v.setUint16(34, 16, true);
  text(36, 'data');
  v.setUint32(40, left.length * 4, true);
  const s16 = (x: number): number => Math.round(Math.max(-1, Math.min(1, x)) * 32767);
  for (let i = 0; i < left.length; i++) {
    v.setInt16(44 + i * 4, s16(left[i]!), true);
    v.setInt16(46 + i * 4, s16(right[i]!), true);
  }
  return out;
}
