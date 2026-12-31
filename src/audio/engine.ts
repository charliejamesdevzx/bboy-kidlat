import { isBoomKind, playBoom, playLaunch, playUi } from './booms';
import { INSTRUMENTS, air, boom as thud, skin, taiko, wood, type InstrumentId } from './instruments';
import { Chain, encodeWav } from './mix';
import { TRACKS } from './music';
import { SIGNATURES, SIGNATURE_GAIN } from './signatures';
import { Group, hz, makeNoiseBank, type NoiseBank } from './synth';
import type { AudioLevels, BoomKind, DrumKind, MusicTrack, TrackDef, UiSound } from './types';

export const MAX_VOICES = 40;
/** Voices for notes the player plays. */
export const MAX_NOTES = 32;
/** Longest performance wavOf() renders. */
const MAX_WAV_SECONDS = 120;
const BOOM_THROTTLE = 0.03;
const TICK_MS = 100;
const LOOKAHEAD = 0.4;

interface NoteOpts {
  gain?: number;
  pan?: number;
  /** Seconds from now. */
  at?: number;
}

interface AudioGlobals {
  AudioContext?: typeof AudioContext;
  OfflineAudioContext?: typeof OfflineAudioContext;
  webkitOfflineAudioContext?: typeof OfflineAudioContext;
  webkitAudioContext?: typeof AudioContext;
}

interface Voice {
  group: Group;
  nodes: AudioNode[];
}

interface Graph {
  ctx: AudioContext;
  bank: NoiseBank;
  chain: Chain;
}

interface Playing {
  def: TrackDef;
  group: Group;
  gain: GainNode;
  step: number;
  next: number;
  /** Context time of the first beat. */
  start: number;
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

const DRUMS: Record<DrumKind, (g: Group, t: number, gain: number) => void> = {
  kick: (g, t, v) => thud(g, t, 0.34 * v, 130, 0.24),
  snare: (g, t, v) => {
    skin(g, t, 0.3 * v, 1900, 0.14);
    thud(g, t, 0.12 * v, 220, 0.09);
  },
  hat: (g, t, v) => air(g, t, 0.1 * v, 0.05),
  taiko: (g, t, v) => taiko(g, t, 0.3 * v),
  wood: (g, t, v) => wood(g, t, 0.22 * v),
};

/** A voice gain feeding `bus`, panned when the browser can. */
function strip(ctx: BaseAudioContext, bus: AudioNode, pan: number, level: number): { out: GainNode; tail: AudioNode; nodes: AudioNode[] } {
  const out = ctx.createGain();
  out.gain.value = level;
  const nodes: AudioNode[] = [out];
  let tail: AudioNode = out;
  if (typeof ctx.createStereoPanner === 'function') {
    const panner = ctx.createStereoPanner();
    panner.pan.value = clamp(pan, -1, 1, 0);
    out.connect(panner);
    nodes.push(panner);
    tail = panner;
  }
  tail.connect(bus);
  return { out, tail, nodes };
}

export class AudioEngine {
  private graph: Graph | null = null;
  private broken = false;
  private disposed = false;
  private paused = false;
  private ready = false;
  private unlocking: Promise<void> | null = null;
  private levels: Required<AudioLevels> = { master: 0.8, music: 0.6, sfx: 0.8, muted: false, ambience: 0.7, mode: 'auto' };
  private readonly voices = new Set<Voice>();
  private readonly notes = new Set<Voice>();
  private unlisten: (() => void) | null = null;
  private readonly lastBoom = new Map<BoomKind, number>();
  private playing: Playing | null = null;
  private readonly fading = new Set<ReturnType<typeof setTimeout>>();
  private ambience: Ambience | null = null;
  private wantAmbience = false;
  private wantTrack: MusicTrack | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private tap: { node: AnalyserNode; data: Uint8Array<ArrayBuffer> } | null = null;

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

  /** Number of played notes and drum hits still alive. */
  get noteCount(): number {
    return this.notes.size;
  }

  /** The clock to time played notes against: the audio clock when it runs. */
  get beatClock(): number {
    const ctx = this.graph?.ctx;
    return ctx && ctx.state === 'running' ? ctx.currentTime : performance.now() / 1000;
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
        ambience: clamp(l.ambience ?? NaN, 0, 1, this.levels.ambience),
        mode: l.mode === 'auto' || l.mode === 'speaker' || l.mode === 'headphones' || l.mode === 'night' ? l.mode : this.levels.mode,
      };
      this.graph?.chain.apply(this.levels, 0.08);
    }, undefined);
  }

  launch(pan: number, duration: number): void {
    safe(() => {
      const v = this.voice('sfx', pan, 0.15, 0);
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
      const v = this.voice('booms', pan, 0.3, 0.4, level);
      if (!v) return;
      const s = clamp(size, 0.2, 2, 1);
      playBoom(v.group, kind, s, t);
      if (kind === 'heavy' || s >= 1.1) this.graph.chain.duck();
    }, undefined);
  }

  signature(id: string, pan = 0): void {
    safe(() => {
      if (!Object.prototype.hasOwnProperty.call(SIGNATURES, id)) return;
      const v = this.voice('sfx', pan, 0.18, 0.08, 0.85 * (SIGNATURE_GAIN[id] ?? 1));
      if (v) SIGNATURES[id]!(v.group, this.now() + 0.01);
    }, undefined);
  }

  ui(kind: UiSound): void {
    safe(() => {
      const v = this.voice('ui', 0, 0, 0);
      if (v) playUi(v.group, kind, this.now());
    }, undefined);
  }

  /** One note on one of the orchestra's instruments, for players. */
  note(o: NoteOpts & { inst: InstrumentId; midi: number; dur: number }): void {
    safe(() => {
      if (!Object.prototype.hasOwnProperty.call(INSTRUMENTS, o.inst)) return;
      const midi = clamp(o.midi, 24, 108, 69);
      const dur = clamp(o.dur, 0.05, 8, 0.5);
      this.play(o, (g, t, v) => INSTRUMENTS[o.inst](g, t, midi, dur, 0.14 * v));
    }, undefined);
  }

  drum(kind: DrumKind, o: NoteOpts = {}): void {
    safe(() => {
      if (Object.prototype.hasOwnProperty.call(DRUMS, kind)) this.play(o, DRUMS[kind]);
    }, undefined);
  }

  /**
   * Renders what `schedule` puts on the group (times from 0) to a WAV, through the same chain as
   * live sound. Null when the browser cannot render offline.
   */
  async wavOf(seconds: number, schedule: (g: Group) => void): Promise<Blob | null> {
    try {
      const g = globalThis as unknown as AudioGlobals;
      const Offline = g.OfflineAudioContext ?? g.webkitOfflineAudioContext;
      const secs = clamp(seconds, 0.1, MAX_WAV_SECONDS, 0);
      if (!Offline || !(seconds > 0)) return null;
      const rate = 44100;
      const ctx = new Offline(2, Math.ceil(secs * rate), rate);
      const chain = new Chain(ctx);
      // A player who has muted still gets an audible file.
      chain.apply({ ...this.levels, master: 0.9, muted: false }, 0.001);
      schedule(new Group(ctx, chain.instruments, makeNoiseBank(ctx)));
      const buf = await ctx.startRendering();
      return new Blob([encodeWav(buf.getChannelData(0), buf.getChannelData(1), rate)], { type: 'audio/wav' });
    } catch {
      return null;
    }
  }

  startAmbience(): void {
    safe(() => {
      this.wantAmbience = true;
      const g = this.graph;
      if (!g || this.ambience) return;
      const gain = g.ctx.createGain();
      gain.gain.setValueAtTime(0, g.ctx.currentTime);
      gain.gain.setTargetAtTime(1, g.ctx.currentTime, 0.8);
      gain.connect(g.chain.ambience);
      const group = new Group(g.ctx, gain, g.bank);
      const t = g.ctx.currentTime;
      // Effectively endless layers; stopAmbience ends them.
      const forever = 60 * 60 * 6;
      const bed = { t, dur: forever, attack: 1, release: 1 };
      // Water lapping on the quay (two slow, unrelated swells), a light wind and a faraway crowd.
      group.noise({ ...bed, buffer: 'brown', gain: 0.05, chop: 0.21, filter: { type: 'lowpass', freq: 480 } });
      group.noise({ ...bed, buffer: 'brown', gain: 0.035, chop: 0.34, filter: { type: 'bandpass', freq: 700, q: 0.9 } });
      group.noise({ ...bed, gain: 0.006, chop: 0.34, filter: { type: 'bandpass', freq: 1900, q: 1.2 } });
      group.noise({ ...bed, gain: 0.012, chop: 0.07, filter: { type: 'bandpass', freq: 320, q: 0.5 } });
      group.noise({ ...bed, gain: 0.012, chop: 0.13, filter: { type: 'bandpass', freq: 750, q: 0.6 } });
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
      gain.connect(g.chain.music);
      this.playing = {
        def,
        group: new Group(g.ctx, gain, g.bank),
        gain,
        step: 0,
        next: t + delay,
        start: t + delay,
      };
      this.ensureTimer();
      this.tick();
      return delay;
    }, 0);
  }

  /**
   * Where the listener is in a scored track, in seconds from its first beat, or null when there is no
   * running clock to follow. This is the clock the fireworks keep: it includes the output delay, so
   * a wireless speaker does not put the sound behind the picture.
   */
  songTime(): number | null {
    const g = this.graph; const p = this.playing;
    if (!g || !p || p.def.steps === undefined || this.paused || g.ctx.state !== 'running') return null;
    const late = g.ctx.outputLatency || g.ctx.baseLatency || 0;
    return g.ctx.currentTime - p.start - clamp(late, 0, 0.4, 0);
  }

  /** Moves a scored track to `seconds` from its first beat, for when the picture has got far ahead of the sound. */
  seekSong(seconds: number): void {
    safe(() => {
      const g = this.graph; const p = this.playing;
      if (!g || !p || p.def.steps === undefined || !Number.isFinite(seconds)) return;
      const sd = 60 / p.def.bpm / 4; const now = g.ctx.currentTime;
      p.start = now - Math.max(0, seconds);
      p.step = Math.ceil((now + 0.02 - p.start) / sd);
      p.next = p.start + p.step * sd;
      p.group.stopAll(now + 0.02);
    }, undefined);
  }

  addTracks(more: Partial<Record<MusicTrack, TrackDef>>): void { Object.assign(TRACKS, more); }

  hasTrack(id: string): boolean { return Object.prototype.hasOwnProperty.call(TRACKS, id); }

  /** Loudness per frequency bin (0..255) of the whole mix, for a visualiser. The tap is made on first use. */
  spectrum(): Uint8Array | null {
    return safe(() => {
      const g = this.graph;
      if (!g || typeof g.ctx.createAnalyser !== 'function') return null;
      if (!this.tap) {
        const node = g.ctx.createAnalyser();
        node.fftSize = 512;
        node.smoothingTimeConstant = 0.78;
        g.chain.master.connect(node);
        this.tap = { node, data: new Uint8Array(node.frequencyBinCount) };
      }
      this.tap.node.getByteFrequencyData(this.tap.data);
      return this.tap.data;
    }, null);
  }

  closeSpectrum(): void {
    const tap = this.tap;
    this.tap = null;
    if (tap) safe(() => this.graph?.chain.master.disconnect(tap.node), undefined);
  }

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
    const { master } = g.chain;
    master.connect(out);
    return { stream: out.stream, stop: () => { try { master.disconnect(out); } catch { /* already gone */ } } };
  }

  suspend(): void {
    safe(() => {
      this.paused = true;
      this.stopTimer();
      if (this.graph) void this.graph.ctx.suspend().catch(() => undefined);
    }, undefined);
  }

  resume(): void {
    safe(() => {
      this.paused = false;
      if (this.playing || this.ambience) this.ensureTimer();
      if (this.graph) void this.wake();
    }, undefined);
  }

  dispose(): void {
    safe(() => {
      if (this.disposed) return;
      this.disposed = true;
      this.closeSpectrum();
      this.stopTimer();
      this.unlisten?.();
      for (const id of this.fading) clearTimeout(id);
      this.fading.clear();
      const g = this.graph;
      this.graph = null;
      this.playing?.group.stopAll(0);
      this.ambience?.group.stopAll(0);
      for (const v of [...this.voices, ...this.notes]) v.group.stopAll(0);
      this.voices.clear();
      this.notes.clear();
      this.playing = null;
      this.ambience = null;
      if (g) {
        g.chain.master.disconnect();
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
      this.listen();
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

  /** A phone call or a tab switch can leave the context interrupted or suspended: wake it on the next chance. */
  private listen(): void {
    if (this.unlisten || typeof window === 'undefined' || typeof window.addEventListener !== 'function') return;
    const nudge = (): void => {
      const state = this.graph?.ctx.state as string | undefined;
      const hidden = typeof document !== 'undefined' && document.hidden;
      if (!this.paused && !hidden && (state === 'suspended' || state === 'interrupted')) void this.wake();
    };
    const gestures = ['pointerdown', 'keydown', 'touchend'];
    const opts = { capture: true, passive: true };
    for (const type of gestures) window.addEventListener(type, nudge, opts);
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', nudge);
    this.unlisten = () => {
      for (const type of gestures) window.removeEventListener(type, nudge, opts);
      if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', nudge);
      this.unlisten = null;
    };
  }

  private build(): Graph | null {
    const Ctor = contextClass();
    if (!Ctor) return null;
    try {
      const ctx = new Ctor();
      const graph: Graph = { ctx, bank: makeNoiseBank(ctx), chain: new Chain(ctx) };
      graph.chain.apply(this.levels, 0.01);
      return graph;
    } catch {
      this.broken = true;
      return null;
    }
  }

  private now(): number {
    return this.graph?.ctx.currentTime ?? 0;
  }

  /** Allocates a sound-effect voice, stealing the oldest when full. */
  private voice(bus: 'sfx' | 'booms' | 'ui', pan: number, reverbSend: number, echoSend: number, level = 1): Voice | null {
    const g = this.graph;
    if (!g || this.paused || this.disposed) return null;
    this.makeRoom(this.voices, MAX_VOICES);
    const { out, tail, nodes } = strip(g.ctx, g.chain[bus], pan, level);
    const trim = bus === 'booms' ? g.chain.boomGain : 1;
    for (const [amount, to] of [
      [reverbSend, g.chain.reverb],
      [echoSend, g.chain.echo],
    ] as const) {
      if (amount <= 0) continue;
      const send = g.ctx.createGain();
      send.gain.value = amount * trim;
      tail.connect(send);
      send.connect(to);
      nodes.push(send);
    }
    return this.keep(this.voices, new Group(g.ctx, out, g.bank), nodes);
  }

  private play(o: NoteOpts, sound: (g: Group, t: number, gain: number) => void): void {
    const g = this.graph;
    if (!g || this.paused || this.disposed) return;
    this.makeRoom(this.notes, MAX_NOTES);
    const { out, nodes } = strip(g.ctx, g.chain.instruments, o.pan ?? 0, 1);
    const voice = this.keep(this.notes, new Group(g.ctx, out, g.bank), nodes);
    sound(voice.group, g.ctx.currentTime + 0.005 + clamp(o.at ?? 0, 0, 60, 0), clamp(o.gain ?? 1, 0, 1.5, 1));
  }

  private keep(set: Set<Voice>, group: Group, nodes: AudioNode[]): Voice {
    const voice: Voice = { group, nodes };
    group.onEmpty = () => {
      for (const n of voice.nodes) n.disconnect();
      set.delete(voice);
    };
    set.add(voice);
    return voice;
  }

  private makeRoom(set: Set<Voice>, max: number): void {
    while (set.size >= max) {
      const oldest = set.values().next().value;
      if (!oldest) break;
      set.delete(oldest);
      const t = this.now();
      (oldest.nodes[0] as GainNode).gain.setTargetAtTime(0, t, 0.008);
      oldest.group.stopAll(t + 0.05);
    }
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

  private stopTimer(): void {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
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
    if (!this.playing && !this.ambience) this.stopTimer();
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
