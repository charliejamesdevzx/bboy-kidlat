/** Low-level synth primitives: enveloped tones and noise, grouped so they can be stolen or torn down. */

export interface NoiseBank {
  white: AudioBuffer;
  brown: AudioBuffer;
  crackle: AudioBuffer;
}

export function makeNoiseBank(ctx: BaseAudioContext): NoiseBank {
  const rate = ctx.sampleRate;
  const make = (seconds: number, fill: (data: Float32Array) => void): AudioBuffer => {
    const buf = ctx.createBuffer(1, Math.floor(rate * seconds), rate);
    fill(buf.getChannelData(0));
    return buf;
  };
  return {
    white: make(2, (d) => {
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }),
    brown: make(3, (d) => {
      let v = 0;
      for (let i = 0; i < d.length; i++) {
        v = (v + 0.02 * (Math.random() * 2 - 1)) / 1.02;
        d[i] = Math.max(-1, Math.min(1, v * 3.5));
      }
      // The buffer loops: tilt it so the end meets the start, or the seam ticks.
      const drift = d[d.length - 1]! - d[0]!;
      for (let i = 0; i < d.length; i++) d[i] = d[i]! - (drift * i) / (d.length - 1);
    }),
    // Sparse decaying spikes: a firework's crackle tail in one cheap buffer.
    crackle: make(2.5, (d) => {
      let env = 0;
      for (let i = 0; i < d.length; i++) {
        if (Math.random() < 45 / rate) env = 0.4 + Math.random() * 0.6;
        d[i] = env * (Math.random() * 2 - 1);
        env *= 0.985;
      }
    }),
  };
}

/** Short stereo decaying-noise impulse for the shared convolver. */
export function makeImpulse(ctx: BaseAudioContext, seconds: number): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let low = 0;
    for (let i = 0; i < length; i++) {
      low += 0.35 * (Math.random() * 2 - 1 - low);
      d[i] = low * Math.pow(1 - i / length, 2.8);
    }
  }
  return buf;
}

export interface FilterSpec {
  type: BiquadFilterType;
  freq: number;
  to?: number;
  q?: number;
}

/** Loudness of each harmonic, starting with the fundamental: one oscillator, a whole instrument's body. */
export const WAVES = {
  piano: [1, 0.5, 0.28, 0.2, 0.1, 0.09, 0.03, 0.04],
  cello: [0.8, 1, 0.6, 0.5, 0.42, 0.25, 0.2, 0.14, 0.1, 0.08],
  violin: [1, 0.7, 0.75, 0.55, 0.4, 0.32, 0.24, 0.18, 0.12, 0.1, 0.07],
  brass: [0.7, 0.9, 1, 0.85, 0.65, 0.5, 0.36, 0.25, 0.17, 0.1],
  horn: [1, 0.75, 0.45, 0.2, 0.09, 0.04],
  flute: [1, 0.28, 0.12, 0.04, 0.02],
  plucked: [1, 0.72, 0.5, 0.42, 0.2, 0.22, 0.12, 0.1, 0.06],
  nylon: [1, 0.45, 0.35, 0.12, 0.1, 0.05],
  reed: [0.9, 0.35, 1, 0.3, 0.75, 0.22, 0.4, 0.12, 0.2],
  glass: [1, 0, 0.32, 0, 0.12, 0, 0.05],
} as const;
export type Wave = keyof typeof WAVES;

const waveCache = new WeakMap<BaseAudioContext, Map<Wave, PeriodicWave>>();
function periodic(ctx: BaseAudioContext, name: Wave): PeriodicWave {
  let made = waveCache.get(ctx);
  if (!made) waveCache.set(ctx, (made = new Map()));
  let w = made.get(name);
  if (!w) {
    const sines = new Float32Array([0, ...WAVES[name]]);
    w = ctx.createPeriodicWave(new Float32Array(sines.length), sines);
    made.set(name, w);
  }
  return w;
}

interface CommonOpts {
  /** Start time on the context clock. */
  t: number;
  dur: number;
  gain: number;
  attack?: number;
  /** Stay at full level until the last `release` seconds instead of decaying right away. */
  release?: number;
  filter?: FilterSpec;
  /** Amplitude gate / tremolo rate in Hz. */
  chop?: number;
  out?: AudioNode;
}

export interface ToneOpts extends CommonOpts {
  freq: number;
  to?: number;
  /** Seconds taken to reach `to` (defaults to the whole duration). */
  glide?: number;
  type?: OscillatorType;
  /** A harmonic recipe from WAVES instead of a plain `type`. */
  wave?: Wave;
  detune?: number;
  vibrato?: { rate: number; depth: number };
}

export interface NoiseOpts extends CommonOpts {
  buffer?: keyof NoiseBank;
  rate?: number;
}

const FLOOR = 0.0001;

export class Group {
  private readonly sources = new Set<AudioScheduledSourceNode>();
  onEmpty: (() => void) | null = null;

  constructor(
    readonly ctx: BaseAudioContext,
    readonly out: AudioNode,
    private readonly bank: NoiseBank,
  ) {}

  get size(): number {
    return this.sources.size;
  }

  tone(o: ToneOpts): void {
    const osc = this.ctx.createOscillator();
    const t = Math.max(0, o.t);
    if (o.wave && typeof this.ctx.createPeriodicWave === 'function') osc.setPeriodicWave(periodic(this.ctx, o.wave));
    else osc.type = o.type ?? 'sine';
    osc.frequency.setValueAtTime(Math.max(1, o.freq), t);
    if (o.to !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, o.to), t + (o.glide ?? o.dur));
    }
    if (o.detune) osc.detune.setValueAtTime(o.detune, t);
    if (o.vibrato) this.lfo(osc.frequency, o.vibrato.rate, o.vibrato.depth, t, o.dur);
    this.play(osc, o, t, 0);
  }

  noise(o: NoiseOpts): void {
    const src = this.ctx.createBufferSource();
    const buffer = this.bank[o.buffer ?? 'white'];
    src.buffer = buffer;
    src.loop = true;
    src.playbackRate.value = o.rate ?? 1;
    // Random start offset so reused buffers never sound identical.
    this.play(src, o, Math.max(0, o.t), Math.random() * buffer.duration * 0.5);
  }

  /** Inharmonic partials, like a kulintang boss gong or a bell. */
  bell(t: number, freq: number, dur: number, gain: number, out?: AudioNode): void {
    this.tone({ t, freq, dur, gain, attack: 0.003, out });
    this.tone({ t, freq: freq * 2.76, dur: dur * 0.45, gain: gain * 0.35, attack: 0.002, out });
    this.tone({ t, freq: freq * 5.4, dur: dur * 0.18, gain: gain * 0.14, attack: 0.001, out });
  }

  stopAll(at: number): void {
    for (const s of this.sources) {
      try {
        s.stop(at);
      } catch {
        // already stopped
      }
    }
  }

  private lfo(target: AudioParam, rate: number, depth: number, t: number, dur: number): void {
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.frequency.value = rate;
    amp.gain.value = depth;
    osc.connect(amp);
    amp.connect(target);
    this.track(osc, [amp]);
    osc.start(t);
    osc.stop(t + dur + 0.03);
  }

  private play(src: OscillatorNode | AudioBufferSourceNode, o: CommonOpts, t: number, offset: number): void {
    const ctx = this.ctx;
    const nodes: AudioNode[] = [];
    let head: AudioNode = src;
    const chain = (node: AudioNode): void => {
      head.connect(node);
      head = node;
      nodes.push(node);
    };

    if (o.filter) {
      const f = ctx.createBiquadFilter();
      f.type = o.filter.type;
      f.frequency.setValueAtTime(o.filter.freq, t);
      if (o.filter.to !== undefined) f.frequency.exponentialRampToValueAtTime(o.filter.to, t + o.dur);
      f.Q.value = o.filter.q ?? 0.8;
      chain(f);
    }

    const env = ctx.createGain();
    const peak = Math.max(FLOOR, o.gain);
    const attack = Math.min(o.attack ?? 0.005, o.dur * 0.9);
    env.gain.setValueAtTime(FLOOR, t);
    env.gain.linearRampToValueAtTime(peak, t + attack);
    if (o.release !== undefined) env.gain.setValueAtTime(peak, t + Math.max(attack, o.dur - o.release));
    env.gain.exponentialRampToValueAtTime(FLOOR, t + o.dur);
    chain(env);

    if (o.chop) {
      const gate = ctx.createGain();
      gate.gain.value = 0.5;
      this.lfo(gate.gain, o.chop, 0.5, t, o.dur);
      chain(gate);
    }

    head.connect(o.out ?? this.out);
    this.track(src, nodes);
    if ('buffer' in src) src.start(t, offset);
    else src.start(t);
    src.stop(t + o.dur + 0.03);
  }

  private track(src: AudioScheduledSourceNode, nodes: AudioNode[]): void {
    this.sources.add(src);
    src.onended = () => {
      src.disconnect();
      for (const n of nodes) n.disconnect();
      this.sources.delete(src);
      if (this.sources.size === 0) this.onEmpty?.();
    };
  }
}

/** Equal-tempered frequency from a MIDI note number. */
export const hz = (midi: number): number => 440 * Math.pow(2, (midi - 69) / 12);
