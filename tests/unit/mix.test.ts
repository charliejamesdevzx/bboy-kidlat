import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AudioEngine, type AudioLevels } from '../../src/audio';
import { MAX_NOTES } from '../../src/audio/engine';
import { INSTRUMENTS, type InstrumentId } from '../../src/audio/instruments';
import { CURVES, DUCK_DB, DUCK_MAX_DB, encodeWav, fromDb, limiterCurve, resolveCurve } from '../../src/audio/mix';
import { SIGNATURES } from '../../src/audio/signatures';

class Param {
  value = 0;
  target: number | null = null;
  targets: number[] = [];
  setValueAtTime(v: number): void {
    this.value = v;
  }
  linearRampToValueAtTime(): void {}
  exponentialRampToValueAtTime(v: number): void {
    if (v <= 0) throw new RangeError('exponential ramp to <= 0');
  }
  setTargetAtTime(v: number): void {
    this.target = v;
    this.targets.push(v);
  }
  cancelScheduledValues(): void {}
}

class Node {
  gain = new Param();
  frequency = new Param();
  detune = new Param();
  Q = new Param();
  pan = new Param();
  playbackRate = new Param();
  delayTime = new Param();
  threshold = new Param();
  knee = new Param();
  ratio = new Param();
  attack = new Param();
  release = new Param();
  connected = false;
  onended: (() => void) | null = null;
  startAt = 0;
  stopAt = Infinity;
  connect(): void {
    this.connected = true;
  }
  disconnect(): void {
    this.connected = false;
  }
  start(at = 0): void {
    this.startAt = at;
  }
  stop(at = 0): void {
    this.stopAt = at;
  }
  setPeriodicWave(): void {}
}

class Context {
  static last: Context;
  currentTime = 0;
  sampleRate = 8000;
  state = 'suspended';
  destination = new Node();
  gains: Node[] = [];
  nodes: Node[] = [];
  sources: Node[] = [];
  resumes = 0;
  constructor() {
    Context.last = this;
  }
  private node = (): Node => {
    const n = new Node();
    this.nodes.push(n);
    return n;
  };
  private source = (): Node => {
    const n = this.node();
    this.sources.push(n);
    return n;
  };
  createGain = (): Node => {
    const n = this.node();
    this.gains.push(n);
    return n;
  };
  createOscillator = this.source;
  createBufferSource = this.source;
  createBiquadFilter = this.node;
  createStereoPanner = this.node;
  createDynamicsCompressor = this.node;
  createWaveShaper = this.node;
  createConvolver = this.node;
  createDelay = this.node;
  createPeriodicWave = (): object => ({});
  createBuffer(channels: number, length: number, rate: number) {
    const data = Array.from({ length: channels }, () => new Float32Array(length));
    return { duration: length / rate, getChannelData: (c: number) => data[c]! };
  }
  async resume(): Promise<void> {
    this.resumes++;
    this.state = 'running';
  }
  async suspend(): Promise<void> {
    this.state = 'suspended';
  }
  async close(): Promise<void> {
    this.state = 'closed';
  }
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

class Offline extends Context {
  static made: Offline | null = null;
  constructor(readonly channels: number, readonly length: number, rate: number) {
    super();
    this.sampleRate = rate;
    Offline.made = this;
  }
  async startRendering() {
    return this.createBuffer(2, this.length, this.sampleRate);
  }
}

const base: AudioLevels = { master: 0.8, music: 0.6, sfx: 0.8, muted: false };
const fakeParam = (p: unknown): Param => p as Param;

describe('mix helpers', () => {
  it('never lets the limiter reach full scale', () => {
    const c = limiterCurve();
    expect(Math.max(...c.map(Math.abs))).toBeLessThan(0.95);
    expect(c[512]).toBe(0);
  });

  it('has sensible listening curves', () => {
    expect(CURVES.night.boom).toBe(-8);
    expect(CURVES.speaker.harm).toBeGreaterThan(CURVES.neutral.harm);
    expect(CURVES.speaker.shelf).toBeLessThan(CURVES.neutral.shelf);
    expect(CURVES.headphones.shelf).toBeGreaterThan(CURVES.neutral.shelf);
    expect(CURVES.headphones.width).toBeGreaterThan(CURVES.neutral.width);
    expect(CURVES.night.ratio).toBeGreaterThan(CURVES.neutral.ratio);
  });

  it('picks the speaker curve only for small touch screens', () => {
    expect(resolveCurve('auto')).toBe('neutral');
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    vi.stubGlobal('screen', { width: 390, height: 844 });
    expect(resolveCurve('auto')).toBe('speaker');
    vi.stubGlobal('screen', { width: 1024, height: 1366 });
    expect(resolveCurve('auto')).toBe('neutral');
    expect(resolveCurve('night')).toBe('night');
    vi.unstubAllGlobals();
  });

  it('writes a 16-bit stereo WAV and clips safely', () => {
    const v = new DataView(encodeWav(new Float32Array([0, 2]), new Float32Array([-2, 0.5]), 44100));
    expect(v.byteLength).toBe(52);
    expect(String.fromCharCode(v.getUint8(0), v.getUint8(1), v.getUint8(2), v.getUint8(3))).toBe('RIFF');
    expect(v.getUint16(22, true)).toBe(2);
    expect(v.getUint32(24, true)).toBe(44100);
    expect(v.getUint16(34, true)).toBe(16);
    expect(v.getInt16(46, true)).toBe(-32767);
    expect(v.getInt16(48, true)).toBe(32767);
  });
});

describe('mix engine', () => {
  let audio: AudioEngine;
  let winEvents: Record<string, () => void>;

  beforeEach(async () => {
    vi.useFakeTimers();
    winEvents = {};
    vi.stubGlobal('AudioContext', Context);
    vi.stubGlobal('OfflineAudioContext', Offline);
    vi.stubGlobal('window', {
      addEventListener: (type: string, fn: () => void) => { winEvents[type] = fn; },
      removeEventListener: (type: string) => { delete winEvents[type]; },
    });
    audio = new AudioEngine();
    await audio.unlock();
  });
  afterEach(() => {
    audio.dispose();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  const ctx = (): Context => Context.last;
  /** The only gain whose ducking targets are below one. */
  const ducked = (): number[] => ctx().gains.flatMap((g) => g.gain.targets).filter((v) => v > 0.5 && v < 0.99 && v !== 0.8 && v !== 0.7);

  it('ducks the music on big booms only, and never past the limit', () => {
    audio.boom('pop', 0.5, 0);
    expect(ducked()).toEqual([]);
    for (let i = 0; i < 6; i++) {
      ctx().currentTime += 0.05;
      audio.boom('heavy', 1, 0);
    }
    const dips = ducked();
    expect(dips[0]).toBeCloseTo(fromDb(-DUCK_DB));
    expect(Math.min(...dips)).toBeCloseTo(fromDb(-DUCK_MAX_DB));
    // Recovered: the next one starts from the first depth again.
    ctx().currentTime += 2;
    audio.boom('peony', 1.2, 0);
    expect(ducked().at(-1)).toBeCloseTo(fromDb(-DUCK_DB));
  });

  it('switches listening modes by gliding, and keeps the old one when a caller omits it', () => {
    const threshold = fakeParam(ctx().nodes.find((n) => n.threshold.target !== null)!.threshold);
    expect(threshold.target).toBe(CURVES.neutral.threshold);
    audio.setLevels({ ...base, mode: 'night' });
    expect(threshold.target).toBe(CURVES.night.threshold);
    expect(ctx().gains.some((g) => g.gain.target === fromDb(-8))).toBe(true);
    audio.setLevels(base);
    expect(threshold.target).toBe(CURVES.night.threshold);
  });

  it('plays every instrument and drum, then frees them', () => {
    for (const inst of Object.keys(INSTRUMENTS) as InstrumentId[]) {
      const before = ctx().sources.length;
      audio.note({ inst, midi: 64, dur: 0.4 });
      expect(ctx().sources.length, inst).toBeGreaterThan(before);
    }
    for (const kind of ['kick', 'snare', 'hat', 'taiko', 'wood'] as const) audio.drum(kind, { pan: -0.5 });
    expect(audio.noteCount).toBe(Object.keys(INSTRUMENTS).length + 5);
    ctx().advance(30);
    expect(audio.noteCount).toBe(0);
    expect(audio.voiceCount).toBe(0);
  });

  it('limits played notes by stealing the oldest, and honours `at`', () => {
    for (let i = 0; i < 100; i++) audio.note({ inst: 'piano', midi: 60, dur: 1 });
    expect(audio.noteCount).toBe(MAX_NOTES);
    audio.note({ inst: 'glass', midi: 72, dur: 1, at: 2 });
    expect(ctx().sources.at(-1)!.startAt).toBeGreaterThanOrEqual(2);
    audio.note({ inst: 'glass', midi: 72, dur: 1, at: -5 });
    expect(ctx().sources.at(-1)!.startAt).toBeGreaterThanOrEqual(0);
    ctx().advance(30);
    expect(audio.noteCount).toBe(0);
  });

  it('ignores unknown names and bad numbers', () => {
    audio.note({ inst: 'toString' as InstrumentId, midi: 60, dur: 1 });
    audio.drum('__proto__' as 'kick');
    expect(audio.noteCount).toBe(0);
    expect(() => audio.note({ inst: 'koto', midi: Number.NaN, dur: -1, gain: Infinity, at: Number.NaN })).not.toThrow();
  });

  it('disconnects the nodes of a finished voice', () => {
    const before = ctx().nodes.length;
    audio.boom('heavy', 1.5, 0.3);
    audio.note({ inst: 'violin', midi: 69, dur: 1 });
    ctx().advance(30);
    // Sources, filters, envelopes, strips and sends.
    expect(ctx().nodes.slice(before).filter((n) => n.connected)).toEqual([]);
  });

  it('gives a beat clock from the audio context, else from the page', () => {
    ctx().currentTime = 12.5;
    expect(audio.beatClock).toBe(12.5);
    ctx().state = 'suspended';
    expect(audio.beatClock).toBeCloseTo(performance.now() / 1000, 1);
    expect(new AudioEngine().beatClock).toBeCloseTo(performance.now() / 1000, 1);
  });

  it('wakes an interrupted context on the next gesture, but not while paused', () => {
    ctx().state = 'interrupted';
    winEvents.pointerdown!();
    expect(ctx().state).toBe('running');
    audio.suspend();
    const resumes = ctx().resumes;
    winEvents.pointerdown!();
    expect(ctx().resumes).toBe(resumes);
    audio.dispose();
    expect(Object.keys(winEvents)).toEqual([]);
  });

  it('stops its timer when silent or paused', () => {
    expect(vi.getTimerCount()).toBe(0);
    audio.startMusic('festive');
    audio.suspend();
    expect(vi.getTimerCount()).toBe(0);
    audio.resume();
    expect(vi.getTimerCount()).toBe(1);
    audio.stopMusic(0);
    vi.advanceTimersByTime(2000);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('exports a performance as a WAV, capped at two minutes', async () => {
    const blob = await audio.wavOf(2, (g) => INSTRUMENTS.piano(g, 0, 60, 1, 0.1));
    expect(blob?.type).toBe('audio/wav');
    expect(blob?.size).toBe(44 + 2 * 44100 * 4);
    expect(await audio.wavOf(0, () => {})).toBeNull();
    await audio.wavOf(9999, () => {});
    expect(Offline.made!.length).toBe(120 * 44100);
    expect(await audio.wavOf(1, () => { throw new Error('x'); })).toBeNull();
  }, 30_000);

  it('has a distinct sting for each named effect', () => {
    for (const id of ['chrysanthemum', 'lightning', 'phoenix', 'dragon', 'portal', 'lantern']) {
      expect(SIGNATURES[id], id).toBeTypeOf('function');
      const before = ctx().sources.length;
      audio.signature(id);
      expect(ctx().sources.length, id).toBeGreaterThan(before);
    }
    ctx().advance(30);
    expect(audio.voiceCount).toBe(0);
  });
});
