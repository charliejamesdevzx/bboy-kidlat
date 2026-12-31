import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AudioEngine, FINALE_BARS, FINALE_BPM, type BoomKind } from '../../src/audio';

class FakeParam {
  value = 0;
  target: number | null = null;
  setValueAtTime(v: number): void {
    this.value = v;
  }
  linearRampToValueAtTime(): void {}
  exponentialRampToValueAtTime(v: number): void {
    if (v <= 0) throw new RangeError('exponential ramp to <= 0');
  }
  setTargetAtTime(v: number): void {
    this.target = v;
  }
  cancelScheduledValues(): void {}
}

class FakeNode {
  gain = new FakeParam();
  frequency = new FakeParam();
  detune = new FakeParam();
  Q = new FakeParam();
  pan = new FakeParam();
  playbackRate = new FakeParam();
  delayTime = new FakeParam();
  threshold = new FakeParam();
  knee = new FakeParam();
  ratio = new FakeParam();
  attack = new FakeParam();
  release = new FakeParam();
  type = '';
  loop = false;
  curve: Float32Array | null = null;
  buffer: unknown = null;
  onended: (() => void) | null = null;
  stopAt = Infinity;
  connect(): void {}
  disconnect(): void {}
  start(): void {}
  stop(at = 0): void {
    this.stopAt = at;
  }
}

class FakeContext {
  static instances: FakeContext[] = [];
  currentTime = 0;
  sampleRate = 8000;
  state = 'suspended';
  destination = new FakeNode();
  gains: FakeNode[] = [];
  sources: FakeNode[] = [];
  closed = 0;
  constructor() {
    FakeContext.instances.push(this);
  }
  private source(): FakeNode {
    const n = new FakeNode();
    this.sources.push(n);
    return n;
  }
  createGain(): FakeNode {
    const n = new FakeNode();
    this.gains.push(n);
    return n;
  }
  createOscillator = (): FakeNode => this.source();
  createBufferSource = (): FakeNode => this.source();
  createBiquadFilter = (): FakeNode => new FakeNode();
  createStereoPanner = (): FakeNode => new FakeNode();
  createDynamicsCompressor = (): FakeNode => new FakeNode();
  createWaveShaper = (): FakeNode => new FakeNode();
  createConvolver = (): FakeNode => new FakeNode();
  createDelay = (): FakeNode => new FakeNode();
  createBuffer(channels: number, length: number, rate: number) {
    const data = Array.from({ length: channels }, () => new Float32Array(length));
    return { duration: length / rate, getChannelData: (c: number) => data[c]! };
  }
  async resume(): Promise<void> {
    this.state = 'running';
  }
  async suspend(): Promise<void> {
    this.state = 'suspended';
  }
  async close(): Promise<void> {
    this.closed++;
    this.state = 'closed';
  }
  /** Advance the clock and fire onended for finished sources. */
  advance(seconds: number): void {
    this.currentTime += seconds;
    for (const s of this.sources) {
      if (s.stopAt <= this.currentTime && s.onended) {
        const done = s.onended;
        s.onended = null;
        done();
      }
    }
  }
}

const IDS = [
  'kidlat', 'opus', 'sonnet', 'bisaya', 'pambansang', 'dragon', 'breaker', 'marites', 'sahod',
  'lechon', 'utang', 'judgemental', 'balikbayan', 'tita', 'sanaall', 'chairman', 'gitpush', 'merge',
  'bug', 'works', 'npm', 'notfound', 'friday', 'vibe', 'overflow', 'hello', 'konami', 'secret',
  'rice', 'commit', 'continue',
];
const KINDS: BoomKind[] = [
  'peony', 'willow', 'ring', 'digital', 'thunder', 'soft', 'heavy', 'pop', 'crackle', 'chime',
];

const ctx = (): FakeContext => FakeContext.instances.at(-1)!;

describe('AudioEngine without Web Audio', () => {
  it('is a silent no-op', async () => {
    vi.stubGlobal('AudioContext', undefined);
    vi.stubGlobal('webkitAudioContext', undefined);
    const a = new AudioEngine();
    expect(a.available).toBe(false);
    await a.unlock();
    expect(a.unlocked).toBe(false);
    expect(() => {
      a.setLevels({ master: 1, music: 1, sfx: 1, muted: false });
      a.launch(0, 1);
      a.boom('peony', 1, 0);
      a.signature('kidlat');
      a.ui('go');
      a.startAmbience();
      a.stopAmbience();
      a.stopMusic();
      a.suspend();
      a.resume();
      a.dispose();
    }).not.toThrow();
    expect(a.startMusic('finale')).toBe(0);
    vi.unstubAllGlobals();
  });
});

describe('AudioEngine', () => {
  let audio: AudioEngine;

  beforeEach(() => {
    vi.useFakeTimers();
    FakeContext.instances = [];
    vi.stubGlobal('AudioContext', FakeContext);
    audio = new AudioEngine();
  });
  afterEach(() => {
    audio.dispose();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('creates no context before unlock, and only one after', async () => {
    audio.boom('peony', 1, 0);
    audio.ui('tap');
    audio.startAmbience();
    audio.startMusic('festive');
    audio.setLevels({ master: 0.5, music: 0.5, sfx: 0.5, muted: false });
    expect(FakeContext.instances).toHaveLength(0);
    expect(audio.unlocked).toBe(false);
    await Promise.all([audio.unlock(), audio.unlock()]);
    await audio.unlock();
    expect(FakeContext.instances).toHaveLength(1);
    expect(audio.unlocked).toBe(true);
  });

  it('accepts the webkit prefix', async () => {
    vi.stubGlobal('AudioContext', undefined);
    vi.stubGlobal('webkitAudioContext', FakeContext);
    await audio.unlock();
    expect(audio.unlocked).toBe(true);
  });

  it('clamps levels and mutes', async () => {
    audio.setLevels({ master: 7, music: -1, sfx: 0.5, muted: false });
    await audio.unlock();
    const master = ctx().gains[0]!.gain;
    const heard = () => ctx().gains.map((g) => g.gain.target);
    expect(master.target).toBe(1);
    expect(heard()).toContain(0.5); // effects
    expect(heard()).toContain(0.7); // ambience default
    audio.setLevels({ master: 1, music: Number.NaN, sfx: 2, muted: true, ambience: 0.25 });
    expect(master.target).toBe(0);
    expect(heard()).toContain(0.25);
    for (const v of heard()) expect(v === null || Number.isFinite(v)).toBe(true);
  });

  it('limits voices and releases them when sources end', async () => {
    await audio.unlock();
    for (let i = 0; i < 100; i++) {
      ctx().currentTime += 0.04;
      audio.boom('heavy', 1, 0);
    }
    expect(audio.voiceCount).toBe(40);
    ctx().advance(30);
    expect(audio.voiceCount).toBe(0);
  });

  it('throttles identical booms', async () => {
    await audio.unlock();
    audio.boom('pop', 1, 0);
    audio.boom('pop', 1, 0);
    audio.boom('ring', 1, 0);
    expect(audio.voiceCount).toBe(2);
  });

  it('ignores unknown signatures', async () => {
    await audio.unlock();
    for (const id of ['nope', '', 'toString', '__proto__']) audio.signature(id);
    expect(audio.voiceCount).toBe(0);
  });

  it('plays every listed signature, boom kind and ui sound', async () => {
    await audio.unlock();
    for (const id of IDS) {
      const before = ctx().sources.length;
      audio.signature(id, 0.3);
      expect(ctx().sources.length, id).toBeGreaterThan(before);
      ctx().advance(10);
      expect(audio.voiceCount, id).toBe(0);
    }
    for (const kind of KINDS) {
      const before = ctx().sources.length;
      audio.boom(kind, 2, -1);
      expect(ctx().sources.length, kind).toBeGreaterThan(before);
      ctx().advance(10);
    }
    for (const k of ['tap', 'select', 'unlock', 'tick', 'go'] as const) audio.ui(k);
    audio.launch(2, 1.5);
    expect(audio.voiceCount).toBe(6);
  });

  it('schedules music without bursting after a throttled timer', async () => {
    await audio.unlock();
    expect(audio.startMusic('finale')).toBeGreaterThan(0);
    ctx().advance(20);
    const before = ctx().sources.length;
    vi.advanceTimersByTime(100);
    // 0.4 s of lookahead, not 20 s of backlog.
    expect(ctx().sources.length - before).toBeLessThan(150);
  });

  it('runs the whole finale and then stops its timer', async () => {
    await audio.unlock();
    audio.startMusic('finale');
    for (let i = 0; i < 520; i++) {
      ctx().advance(0.1);
      vi.advanceTimersByTime(100);
    }
    expect(vi.getTimerCount()).toBe(0);
  });

  it('ignores effects while suspended', async () => {
    await audio.unlock();
    audio.suspend();
    audio.boom('peony', 1, 0);
    expect(audio.voiceCount).toBe(0);
    audio.resume();
    audio.boom('peony', 1, 0);
    expect(audio.voiceCount).toBe(1);
  });

  it('dispose closes the context once and stays quiet', async () => {
    await audio.unlock();
    audio.startAmbience();
    audio.startMusic('relax');
    audio.dispose();
    audio.dispose();
    expect(ctx().closed).toBe(1);
    expect(audio.unlocked).toBe(false);
    audio.boom('peony', 1, 0);
    await audio.unlock();
    expect(FakeContext.instances).toHaveLength(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('has a 45 s finale', () => {
    expect(FINALE_BPM).toBe(128);
    expect(FINALE_BARS).toBe(24);
    expect((FINALE_BARS * 4 * 60) / FINALE_BPM).toBe(45);
  });
});

describe('the visualiser tap', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('is made on first use, released on close, and tracks can be asked after', async () => {
    const tap = { fftSize: 0, smoothingTimeConstant: 0, frequencyBinCount: 256, getByteFrequencyData: vi.fn() };
    const create = vi.fn(() => tap);
    class Tapped extends FakeContext {
      createAnalyser = create;
    }
    vi.stubGlobal('AudioContext', Tapped);
    const engine = new AudioEngine();
    expect(engine.spectrum()).toBeNull();
    await engine.unlock();
    expect(create).not.toHaveBeenCalled();
    expect(engine.spectrum()).toHaveLength(256);
    engine.spectrum();
    expect(create).toHaveBeenCalledTimes(1);
    engine.closeSpectrum();
    engine.closeSpectrum();
    engine.spectrum();
    expect(create).toHaveBeenCalledTimes(2);
    expect(engine.hasTrack('festive')).toBe(true);
    expect(engine.hasTrack('toString')).toBe(false);
    engine.dispose();
    expect(engine.spectrum()).toBeNull();
  });
});
