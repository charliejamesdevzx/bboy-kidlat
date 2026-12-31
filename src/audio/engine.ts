import { isBoomKind, playBoom, playLaunch, playUi } from './booms';
import { TRACKS, type TrackDef } from './music';
import { SIGNATURES, SIGNATURE_GAIN } from './signatures';
import { Group, hz, makeImpulse, makeNoiseBank, type NoiseBank } from './synth';
import type { AudioLevels, BoomKind, MusicTrack, UiSound } from './types';

export const MAX_VOICES = 40;
const BOOM_THROTTLE = 0.03;
const TICK_MS = 100;
const LOOKAHEAD = 0.4;

interface AudioGlobals {
  AudioContext?: typeof AudioContext;
  webkitAudioContext?: typeof AudioContext;
}

interface Voice {
  group: Group;
  nodes: AudioNode[];
}

interface Graph {
  ctx: AudioContext;
  bank: NoiseBank;
  /** Everything mixes here, before compressor, limiter and master volume. */
  mix: GainNode;
  sfx: GainNode;
  music: GainNode;
  reverb: GainNode;
  echo: GainNode;
  master: GainNode;
}

interface Playing {
  def: TrackDef;
  group: Group;
  gain: GainNode;
  step: number;
  next: number;
}

interface Ambience {
  group: Group;
  gain: GainNode;
  nextEvent: number;
}

function contextClass(): typeof AudioContext | undefined {
  const g = globalThis as unknown as AudioGlobals;
  return g.AudioContext ?? g.webkitAudioContext;
}

const clamp = (v: number, lo: number, hi: number, fallback: number): number =>
  Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fallback;

/** Audio must never break the game: swallow anything Web Audio throws. */
function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

/** Linear below 0.7, then saturates so the output can never exceed ~0.95. */
function limiterCurve(): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(1025);
  for (let i = 0; i < curve.length; i++) {
    const x = (i / 512) - 1;
    const a = Math.abs(x);
    const y = a <= 0.7 ? a : 0.7 + 0.25 * Math.tanh((a - 0.7) / 0.25);
    curve[i] = Math.sign(x) * y;
  }
  return curve;
}

export class AudioEngine {
  private graph: Graph | null = null;
  private broken = false;
  private disposed = false;
  private paused = false;
  private ready = false;
  private unlocking: Promise<void> | null = null;
  private levels: AudioLevels = { master: 0.8, music: 0.6, sfx: 0.8, muted: false };
  private readonly voices = new Set<Voice>();
  private readonly lastBoom = new Map<BoomKind, number>();
  private playing: Playing | null = null;
  private readonly fading = new Set<ReturnType<typeof setTimeout>>();
  private ambience: Ambience | null = null;
  private wantAmbience = false;
  private wantTrack: MusicTrack | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;

  get unlocked(): boolean {
    return this.ready && !this.disposed;
  }

  get available(): boolean {
    return !this.broken && contextClass() !== undefined;
  }

  /** Number of sound-effect voices currently alive. */
  get voiceCount(): number {
    return this.voices.size;
  }

  unlock(): Promise<void> {
    if (this.disposed || !this.available) return Promise.resolve();
    if (this.ready) {
      return this.paused || this.graph?.ctx.state === 'running' ? Promise.resolve() : this.wake();
    }
    this.unlocking ??= this.doUnlock().finally(() => {
      this.unlocking = null;
    });
    return this.unlocking;
  }

  setLevels(l: AudioLevels): void {
    safe(() => {
      this.levels = {
        master: clamp(l.master, 0, 1, this.levels.master),
        music: clamp(l.music, 0, 1, this.levels.music),
        sfx: clamp(l.sfx, 0, 1, this.levels.sfx),
        muted: Boolean(l.muted),
      };
      this.applyLevels(0.05);
    }, undefined);
  }

  launch(pan: number, duration: number): void {
    safe(() => {
      const v = this.voice(pan, 0.15, 0);
      if (v) playLaunch(v.group, clamp(duration, 0.1, 6, 1), this.now());
    }, undefined);
  }

  boom(kind: BoomKind, size: number, pan: number): void {
    safe(() => {
      if (!this.graph || this.paused || !isBoomKind(kind)) return;
      const t = this.now();
      const last = this.lastBoom.get(kind);
      if (last !== undefined && t - last < BOOM_THROTTLE) return;
      this.lastBoom.set(kind, t);
      // Duck new booms as the sky gets busy so stacks stay comfortable.
      const level = 0.8 / Math.sqrt(1 + this.voices.size * 0.12);
      const v = this.voice(pan, 0.3, 0.4, level);
      if (v) playBoom(v.group, kind, clamp(size, 0.2, 2, 1), t);
    }, undefined);
  }

  signature(id: string, pan = 0): void {
    safe(() => {
      if (!Object.prototype.hasOwnProperty.call(SIGNATURES, id)) return;
      const v = this.voice(pan, 0.18, 0.08, 0.85 * (SIGNATURE_GAIN[id] ?? 1));
      if (v) SIGNATURES[id]!(v.group, this.now() + 0.01);
    }, undefined);
  }

  ui(kind: UiSound): void {
    safe(() => {
      const v = this.voice(0, 0, 0);
      if (v) playUi(v.group, kind, this.now());
    }, undefined);
  }

  startAmbience(): void {
    safe(() => {
      this.wantAmbience = true;
      const g = this.graph;
      if (!g || this.ambience) return;
      const gain = g.ctx.createGain();
      gain.gain.setValueAtTime(0, g.ctx.currentTime);
      gain.gain.setTargetAtTime(1, g.ctx.currentTime, 0.8);
      gain.connect(g.sfx);
      const group = new Group(g.ctx, gain, g.bank);
      const t = g.ctx.currentTime;
      // Effectively endless layers; stopAmbience ends them.
      const forever = 60 * 60 * 6;
      const bed = { t, dur: forever, attack: 1, release: 1 };
      group.noise({ ...bed, buffer: 'brown', gain: 0.07, filter: { type: 'lowpass', freq: 520 } });
      group.noise({ ...bed, gain: 0.022, chop: 0.13, filter: { type: 'bandpass', freq: 750, q: 0.6 } });
      group.tone({ ...bed, freq: 58, gain: 0.014 });
      group.tone({ ...bed, freq: 87.5, gain: 0.008 });
      this.ambience = { group, gain, nextEvent: t + 2 };
      this.ensureTimer();
    }, undefined);
  }

  stopAmbience(): void {
    safe(() => {
      this.wantAmbience = false;
      const a = this.ambience;
      if (!a || !this.graph) return;
      this.ambience = null;
      this.retire(a.group, a.gain, 0.8);
    }, undefined);
  }

  startMusic(track: MusicTrack): number {
    return safe(() => {
      if (!Object.prototype.hasOwnProperty.call(TRACKS, track)) return 0;
      // Scored tracks are cut to the visuals, so they are never queued for later.
      const def = TRACKS[track]!;
      const scored = def.steps !== undefined;
      this.wantTrack = scored ? null : track;
      const g = this.graph;
      if (!g) return 0;
      if (this.playing?.def === def && !scored) {
        return Math.max(0, this.playing.next - g.ctx.currentTime);
      }
      this.fadeOutTrack(0.8);
      const delay = 0.12;
      const t = g.ctx.currentTime;
      const gain = g.ctx.createGain();
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(def.level ?? 1, t + (scored ? delay : 0.9));
      gain.connect(g.music);
      this.playing = {
        def,
        group: new Group(g.ctx, gain, g.bank),
        gain,
        step: 0,
        next: t + delay,
      };
      this.ensureTimer();
      this.tick();
      return delay;
    }, 0);
  }

  addTracks(more: Partial<Record<MusicTrack, TrackDef>>): void { Object.assign(TRACKS, more); }

  stopMusic(fade = 0.8): void {
    safe(() => {
      this.wantTrack = null;
      this.fadeOutTrack(clamp(fade, 0, 10, 0.8));
    }, undefined);
  }

  /** The mix as a stream, for recording a clip on this device. Null until sound has started. */
  stream(): { stream: MediaStream; stop(): void } | null {
    const g = this.graph;
    if (!g || typeof g.ctx.createMediaStreamDestination !== 'function') return null;
    const out = g.ctx.createMediaStreamDestination();
    g.master.connect(out);
    return { stream: out.stream, stop: () => { try { g.master.disconnect(out); } catch { /* already gone */ } } };
  }

  suspend(): void {
    safe(() => {
      this.paused = true;
      if (this.graph) void this.graph.ctx.suspend().catch(() => undefined);
    }, undefined);
  }

  resume(): void {
    safe(() => {
      this.paused = false;
      if (this.graph) void this.wake();
    }, undefined);
  }

  dispose(): void {
    safe(() => {
      if (this.disposed) return;
      this.disposed = true;
      if (this.timer !== null) clearInterval(this.timer);
      this.timer = null;
      for (const id of this.fading) clearTimeout(id);
      this.fading.clear();
      const g = this.graph;
      this.graph = null;
      this.playing?.group.stopAll(0);
      this.ambience?.group.stopAll(0);
      for (const v of this.voices) v.group.stopAll(0);
      this.voices.clear();
      this.playing = null;
      this.ambience = null;
      if (g) {
        g.master.disconnect();
        void g.ctx.close().catch(() => undefined);
      }
    }, undefined);
  }

  private async doUnlock(): Promise<void> {
    try {
      if (!this.graph) this.graph = this.build();
      if (!this.graph) return;
      const { ctx } = this.graph;
      // A silent blip inside the gesture is what actually unlocks iOS.
      const blip = ctx.createBufferSource();
      blip.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
      blip.connect(ctx.destination);
      blip.start(0);
      await this.wake();
      if (this.disposed) return;
      this.ready = true;
      if (this.wantAmbience) this.startAmbience();
      if (this.wantTrack && !this.playing) this.startMusic(this.wantTrack);
    } catch {
      // stay silent
    }
  }

  private async wake(): Promise<void> {
    try {
      await this.graph?.ctx.resume();
    } catch {
      // the next gesture can retry
    }
  }

  private build(): Graph | null {
    const Ctor = contextClass();
    if (!Ctor) return null;
    try {
      const ctx = new Ctor();
      const gain = (value: number, to?: AudioNode): GainNode => {
        const n = ctx.createGain();
        n.gain.value = value;
        if (to) n.connect(to);
        return n;
      };

      const master = gain(0, ctx.destination);
      const limiter = ctx.createWaveShaper();
      limiter.curve = limiterCurve();
      limiter.connect(master);
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.knee.value = 10;
      comp.ratio.value = 12;
      comp.attack.value = 0.003;
      comp.release.value = 0.25;
      // The compressor adds automatic makeup gain; trim it back.
      const trim = gain(1.3, limiter);
      comp.connect(trim);
      const mix = gain(0.7, comp);
      const sfx = gain(0, mix);
      const music = gain(0, mix);

      const convolver = ctx.createConvolver();
      convolver.buffer = makeImpulse(ctx, 1.8);
      const reverb = gain(1);
      reverb.connect(convolver);
      convolver.connect(gain(0.5, sfx));
      music.connect(gain(0.12, reverb));

      // "Mountain" echo: two darkened, delayed copies, shared by all booms.
      const echo = gain(1);
      for (const [time, cutoff, level] of [
        [0.47, 1100, 0.3],
        [0.93, 650, 0.18],
      ] as const) {
        const delay = ctx.createDelay(1.5);
        delay.delayTime.value = time;
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = cutoff;
        echo.connect(delay);
        delay.connect(lp);
        lp.connect(gain(level, sfx));
      }

      const graph: Graph = { ctx, bank: makeNoiseBank(ctx), mix, sfx, music, reverb, echo, master };
      this.graph = graph;
      this.applyLevels(0.01);
      return graph;
    } catch {
      this.broken = true;
      return null;
    }
  }

  private applyLevels(timeConstant: number): void {
    const g = this.graph;
    if (!g) return;
    const t = g.ctx.currentTime;
    const { master, music, sfx, muted } = this.levels;
    g.master.gain.setTargetAtTime(muted ? 0 : master, t, timeConstant);
    g.music.gain.setTargetAtTime(music * 0.6, t, timeConstant);
    g.sfx.gain.setTargetAtTime(sfx, t, timeConstant);
  }

  private now(): number {
    return this.graph?.ctx.currentTime ?? 0;
  }

  /** Allocates a sound-effect voice, stealing the oldest when full. */
  private voice(pan: number, reverbSend: number, echoSend: number, level = 1): Voice | null {
    const g = this.graph;
    if (!g || this.paused || this.disposed) return null;
    while (this.voices.size >= MAX_VOICES) {
      const oldest = this.voices.values().next().value;
      if (!oldest) break;
      this.steal(oldest);
    }

    const out = g.ctx.createGain();
    out.gain.value = level;
    const nodes: AudioNode[] = [out];
    let tail: AudioNode = out;
    if (typeof g.ctx.createStereoPanner === 'function') {
      const panner = g.ctx.createStereoPanner();
      panner.pan.value = clamp(pan, -1, 1, 0);
      out.connect(panner);
      nodes.push(panner);
      tail = panner;
    }
    tail.connect(g.sfx);
    for (const [amount, bus] of [
      [reverbSend, g.reverb],
      [echoSend, g.echo],
    ] as const) {
      if (amount <= 0) continue;
      const send = g.ctx.createGain();
      send.gain.value = amount;
      tail.connect(send);
      send.connect(bus);
      nodes.push(send);
    }

    const voice: Voice = { group: new Group(g.ctx, out, g.bank), nodes };
    voice.group.onEmpty = () => {
      for (const n of voice.nodes) n.disconnect();
      this.voices.delete(voice);
    };
    this.voices.add(voice);
    return voice;
  }

  private steal(v: Voice): void {
    this.voices.delete(v);
    const t = this.now();
    const out = v.nodes[0] as GainNode;
    out.gain.setTargetAtTime(0, t, 0.008);
    v.group.stopAll(t + 0.05);
  }

  private fadeOutTrack(fade: number): void {
    const p = this.playing;
    if (!p) return;
    this.playing = null;
    this.retire(p.group, p.gain, fade);
  }

  private retire(group: Group, gain: GainNode, fade: number): void {
    const t = this.now();
    const current = gain.gain.value;
    gain.gain.cancelScheduledValues(t);
    gain.gain.setValueAtTime(current, t);
    gain.gain.linearRampToValueAtTime(0, t + Math.max(0.02, fade));
    group.stopAll(t + Math.max(0.02, fade) + 0.02);
    const id = setTimeout(() => {
      this.fading.delete(id);
      gain.disconnect();
    }, (fade + 0.5) * 1000);
    this.fading.add(id);
  }

  private ensureTimer(): void {
    this.timer ??= setInterval(() => safe(() => this.tick(), undefined), TICK_MS);
  }

  private tick(): void {
    const g = this.graph;
    if (!g) return;
    const now = g.ctx.currentTime;
    const p = this.playing;
    if (p) {
      const sixteenth = 60 / p.def.bpm / 4;
      const total = p.def.steps ?? Infinity;
      // Throttled timer: jump forward in time instead of bursting missed notes.
      if (p.step < total && p.next < now - 0.05) {
        const missed = Math.ceil((now - p.next) / sixteenth);
        p.step += missed;
        p.next += missed * sixteenth;
      }
      while (p.next < now + LOOKAHEAD && p.step < total) {
        p.def.play(p.group, p.step, p.next, sixteenth);
        p.step++;
        p.next += sixteenth;
      }
      // Finite track: release it once the last chord has rung out.
      if (p.step >= total && now > p.next + 3) {
        this.playing = null;
        this.retire(p.group, p.gain, 0.3);
      }
    }
    const a = this.ambience;
    if (a && now >= a.nextEvent) {
      a.nextEvent = now + 2.5 + Math.random() * 5;
      this.farEvent(a.group, now + 0.05);
    }
    if (!this.playing && !this.ambience && this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  private farEvent(group: Group, t: number): void {
    if (Math.random() < 0.22) {
      // Distant torotot: a reedy two-toot party horn.
      for (const [at, dur] of [
        [0, 0.18],
        [0.26, 0.5],
      ] as const) {
        group.tone({
          t: t + at,
          freq: hz(68),
          to: hz(70),
          dur,
          gain: 0.014,
          type: 'sawtooth',
          attack: 0.03,
          release: 0.08,
          filter: { type: 'bandpass', freq: 1100, q: 3 },
        });
      }
      return;
    }
    group.tone({ t, freq: 110, to: 45, dur: 0.4, gain: 0.05 });
    group.noise({ t, buffer: 'brown', dur: 0.7, gain: 0.09, filter: { type: 'lowpass', freq: 600 } });
    group.noise({ t: t + 0.25, buffer: 'crackle', dur: 0.6, gain: 0.025, filter: { type: 'lowpass', freq: 3000 } });
  }
}
