import type { AudioEngine } from '../audio';
import { INSTRUMENTS, air, boom, skin, taiko, wood, type InstrumentId, type Kit } from '../audio/instruments';
import type { DrumKind } from '../audio/types';
import { KIND, type RGB, type Style, type Vec3 } from '../engine/particle';
import type { World } from '../engine/world';
import { C, mix, scale as dim } from '../fireworks/palette';
import { BAR, CHROMA, MAX_LEN, ORC, decodeSong, encodeSong, loadSongs, storeSongs, type Note, type Song } from '../share/orchestra-codec';
import type { Director } from './director';
import { read, type Pt } from './gesture';

/* ---------- music ---------- */
/** Every scale sits on D, so the bed track never has to change key. The bed is major: other moods play without it. */
export const SCALES = [
  { id: 'happy', steps: [0, 2, 4, 7, 9], bed: true },
  { id: 'bright', steps: [0, 2, 4, 5, 7, 9, 11], bed: true },
  { id: 'wistful', steps: [0, 3, 5, 7, 10], bed: false },
  { id: 'garden', steps: [0, 2, 3, 7, 8], bed: false },
  { id: 'desert', steps: [0, 1, 4, 5, 7, 8, 10], bed: false },
  { id: 'gong', steps: [0, 2, 5, 7, 10], bed: false },
] as const;
/** D below middle C: the lowest row. */
const ROOT = 50;
export const BED_TEMPO = 96;
export const QUANT = ['free', 'light', 'tight'] as const;

/** Rows from bottom to top: two octaves and the root above them. */
export const rows = (scale: number): number => SCALES[scale]!.steps.length * 2 + 1;
export function semitones(scale: number, d: number): number {
  if (d >= CHROMA) return d - CHROMA;
  const s = SCALES[scale]!.steps; const r = Math.max(0, Math.min(14, d));
  return s[r % s.length]! + 12 * Math.floor(r / s.length);
}
const NAMES = ['D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B', 'C', 'C♯'];
export const noteName = (scale: number, d: number): string => NAMES[semitones(scale, d) % 12]!;
/** `f` runs from the top of the sky (0) to the bottom (1): higher up is higher in pitch. */
export function degreeAt(scale: number, f: number): number {
  const n = rows(scale);
  return Math.max(0, Math.min(n - 1, Math.floor((1 - (f - 0.1) / 0.8) * n)));
}
/** Where a row's firework opens when there is no finger. */
export const heightOf = (scale: number, d: number): number => 0.74 - 0.52 * Math.min(1, semitones(scale, d) / 24);
/** Pulls a time in sixteenths towards the grid. */
export function quantise(step: number, quant: number): number {
  return step + (Math.round(step) - step) * [0, 0.6, 1][quant]!;
}
/** A loop is a whole, round number of bars, so it sits on the bed's chords. A tail of two sixteenths does not earn another bar. */
export function loopBars(steps: number): number {
  const need = Math.max(1, Math.ceil((steps - 2) / BAR));
  return ORC.bars.find((b) => b >= need) ?? 8;
}

export interface Due { n: Note; at: number }
/** Every note whose turn falls in (from, to], in order. `at` is on the same scale as `from` and `to`. */
export function due(layers: readonly Note[][], length: number, anchor: number, from: number, to: number): Due[] {
  const out: Due[] = [];
  for (const layer of layers) for (const n of layer) {
    let at = anchor + n.t + Math.max(0, Math.floor((from - anchor - n.t) / length)) * length;
    while (at <= from) at += length;
    for (; at <= to; at += length) out.push({ n, at });
  }
  return out.sort((a, b) => a.at - b.at);
}

/** The loop, in sixteenths on a clock that only goes forward. It knows nothing about sound or pictures. */
export class Looper {
  layers: Note[][] = [];
  bars = 0;
  playing = false;
  take: Note[] | null = null;
  private start: number | null = null;
  private anchor = 0;
  private done = 0;

  get recording(): boolean { return this.take !== null; }
  get length(): number { return this.bars * BAR; }
  get full(): boolean { return this.layers.length >= ORC.layers; }
  /** Position inside the loop, or -1 when it is not running. */
  at(pos: number): number { return this.playing && pos >= this.anchor ? (pos - this.anchor) % this.length : -1; }

  play(pos: number): void {
    if (!this.layers.length) return;
    this.anchor = Math.ceil((pos - 0.5) / BAR) * BAR; this.done = this.anchor - 0.001; this.playing = true;
  }
  stop(): void { this.playing = false; this.take = null; }

  /** The first take waits for the first note; later ones last one time round the loop. */
  arm(pos: number): boolean {
    if (this.full || this.take) return false;
    if (this.layers.length && !this.playing) this.play(pos);
    this.take = []; this.start = this.layers.length ? Math.max(pos, this.anchor) : null;
    return true;
  }

  add(n: Note): void {
    const take = this.take; if (!take || take.length >= ORC.events) return;
    this.start ??= Math.floor(n.t / BAR) * BAR;
    let t = this.layers.length ? (n.t - this.anchor) % this.length : n.t - this.start;
    if (t < 0) t += this.layers.length ? this.length : -t;
    if (t < (this.layers.length ? this.length : 8 * BAR) - 1 / 16) take.push({ ...n, t });
  }

  /** Ends the take. False when nothing was played. */
  commit(pos: number): boolean {
    const take = this.take; if (!take) return false;
    this.take = null;
    if (!take.length) return false;
    take.sort((a, b) => a.t - b.t);
    if (!this.layers.length) {
      this.bars = loopBars(Math.max(pos - this.start!, take[take.length - 1]!.t + 2.5));
      this.anchor = this.start!; this.playing = true;
      // What was just played by hand must not sound again at once.
      this.done = pos + 0.5;
    }
    this.layers.push(take);
    return true;
  }

  undo(): boolean {
    if (this.take) { this.take = null; return true; }
    if (!this.layers.pop()) return false;
    if (!this.layers.length) { this.bars = 0; this.playing = false; }
    return true;
  }
  clear(): void { this.layers = []; this.bars = 0; this.playing = false; this.take = null; }
  load(layers: Note[][], bars: number): void { this.clear(); this.layers = layers.map((l) => l.slice()); this.bars = bars; }

  /** What to sound next, and whether a take just ended by itself (8 bars, or once round). */
  advance(pos: number, ahead: number): { due: Due[]; ended: boolean } {
    let ended = false;
    if (this.take && this.start !== null && pos - this.start >= (this.layers.length ? this.length : 8 * BAR)) ended = this.commit(pos);
    if (!this.playing) return { due: [], ended };
    const to = pos + ahead;
    // A hidden tab or a long stall: skip what was missed instead of playing it all at once.
    if (pos - this.done > 4) this.done = pos;
    const list = due(this.layers, this.length, this.anchor, this.done, to);
    this.done = Math.max(this.done, to);
    return { due: list, ended };
  }
}

/* ---------- instruments ---------- */
export type Look = 'bolt' | 'hanabi' | 'phoenix' | 'galaxy' | 'dragon' | 'lantern' | 'willow' | 'marites' | 'budots';
export interface Instrument { id: Look; name: string; voice: InstrumentId | null; octave: number; gain: number; colors: [string, string]; a: RGB; b: RGB }
const inst = (id: Look, name: string, voice: InstrumentId | null, octave: number, gain: number, colors: [string, string], a: RGB, b: RGB): Instrument => ({ id, name, voice, octave, gain, colors, a, b });
export const INSTRUMENTS_ORC: readonly Instrument[] = [
  inst('bolt', 'Kidlat', null, 0, 1, ['#8fd0ff', '#ffd23c'], [0.55, 0.95, 1.9], C.gold),
  inst('hanabi', 'Hanabi', 'koto', 12, 0.9, ['#ff6f9f', '#ffd23c'], C.rose, C.gold),
  inst('phoenix', 'Phoenix', 'violin', 12, 0.6, ['#ff8c2e', '#ff3b30'], C.amber, C.red),
  inst('galaxy', 'Galaxy', 'strings', 0, 0.32, ['#8f6bff', '#2be0d0'], C.violet, C.turq),
  inst('dragon', 'Dragon', 'brass', 0, 0.46, ['#ff3b30', '#ffc23c'], C.red, C.gold),
  inst('lantern', 'Lantern', 'bells', 24, 0.5, ['#ffb02e', '#39e07a'], [1.6, 0.66, 0.1], [0.2, 1.2, 0.5]),
  inst('willow', 'Golden Willow', 'harp', 12, 0.7, ['#ffd23c', '#a8713a'], C.kin, C.ember),
  inst('marites', 'Marites', 'bamboo', 12, 0.9, ['#ff5bd0', '#c8ff5b'], C.pink, C.lime),
  inst('budots', 'Budots', 'synth', 0, 0.5, ['#2bffea', '#ff2bd6'], [0.1, 1.5, 0.9], [1.7, 0.12, 1.3]),
];

/** One sound of a note, `at` seconds after it. The same list drives the speakers and the saved file. */
export type Hit = { at: number; gain: number } & ({ drum: DrumKind } | { voice: InstrumentId; midi: number; dur: number });

/** The note two and four rows up: a chord that cannot leave the scale. */
export const above = (d: number, k: number): number => (d >= CHROMA ? d + [0, 4, 7][k]! : Math.min(14, d + k * 2));

export function hits(n: Note, scale: number, sd: number): Hit[] {
  const me = INSTRUMENTS_ORC[n.i]!; const out: Hit[] = [];
  const midi = (d: number): number => ROOT + me.octave + semitones(scale, d);
  const gain = me.gain * (0.7 + n.v * 0.55);
  const note = (m: number, dur: number, g = gain, at = 0): void => { out.push({ at, gain: g, voice: me.voice!, midi: m, dur }); };
  const drum = (kind: DrumKind, g = gain, at = 0): void => { out.push({ at, gain: g, drum: kind }); };
  if (n.chord) {
    const dur = Math.max(0.6, Math.min(6, n.len * sd));
    if (!me.voice) { for (let k = 0; k * 4 < n.len; k++) drum(k % 2 ? 'snare' : 'kick', gain * 0.8, k * 4 * sd); return out; }
    for (let k = 0; k < 3; k++) note(midi(above(n.d, k)), dur, gain * 0.7, me.id === 'willow' || me.id === 'marites' ? k * sd : 0);
    return out;
  }
  const zone = semitones(scale, n.d) / 25;
  // Left is short and crisp, right is long and sung.
  const feel = 0.75 + n.x * 0.5;
  switch (me.id) {
    case 'bolt': drum(zone < 0.25 ? 'taiko' : zone < 0.5 ? 'kick' : zone < 0.75 ? 'snare' : 'wood'); break;
    case 'budots':
      drum(zone < 0.34 ? 'kick' : zone < 0.67 ? 'snare' : 'hat', 0.6); drum('hat', 0.3, sd);
      note(midi(n.d), sd * 1.5); note(midi(n.d) + 12, sd, gain * 0.45, sd * 2);
      break;
    case 'willow': for (let k = 0; k < 3; k++) note(midi(above(n.d, k)), 0.9, gain * (1 - k * 0.2), k * sd * 0.5); break;
    case 'marites': note(midi(n.d), 0.2); note(midi(n.d), 0.15, gain * 0.6, 0.085); note(midi(above(n.d, 1)), 0.18, gain * 0.7, 0.17); break;
    case 'galaxy': for (let k = 0; k < 3; k++) note(midi(above(n.d, k)), 1.5 * feel); break;
    default: note(midi(n.d), ({ hanabi: 0.6, phoenix: 1.1, dragon: 0.45, lantern: 1.3 })[me.id] * feel);
  }
  return out;
}

/** The engine's drum kit, for rendering to a file. */
const KIT: Record<DrumKind, (g: Kit, t: number, v: number) => void> = {
  kick: (g, t, v) => boom(g, t, 0.34 * v, 130, 0.24),
  snare: (g, t, v) => { skin(g, t, 0.3 * v, 1900, 0.14); boom(g, t, 0.12 * v, 220, 0.09); },
  hat: (g, t, v) => air(g, t, 0.1 * v, 0.05),
  taiko: (g, t, v) => taiko(g, t, 0.3 * v),
  wood: (g, t, v) => wood(g, t, 0.22 * v),
};

export interface OrchestraOpts {
  /** Where the sky ends on screen, in CSS pixels (the top of the control bar). */
  floor?: () => number;
  /** Gentler lights or reduced motion. */
  calm?: () => boolean;
  /** Seconds, for tests. */
  now?: () => number;
}
export type Status = 'armed' | 'recording' | 'looping' | 'stopped' | 'undone' | 'cleared' | 'full' | 'empty' | 'saved' | 'nosave' | 'loaded';

interface Finger { pts: Pt[]; last: Pt; degree: number; noteAt: number; downAt: number; moved: number; hold: { from: number; step: number; next: number; petal: number } | null }
const HOLD = 0.45;
const MAX_FINGERS = 5;
/** Sparks allowed in the sky before new fireworks thin out. */
const BUDGET = 2900;
const AHEAD = 0.16;
const TAU = Math.PI * 2;
const KEYS = 'asdfghjkl';
const PIANO = 'awsedftgyhujkol';

/**
 * Sky Orchestra: the sky is a keyboard. Height is pitch, left and right is stereo, and every note
 * opens its own small firework where it was played. A looper layers up to four parts.
 */
export class SkyOrchestra {
  readonly loop = new Looper();
  instrument = 1;
  scale = 0;
  tempo = BED_TEMPO;
  quant = 1;
  chromatic = false;
  bedMuted = false;
  onChange: () => void = () => {};
  onStatus: (s: Status) => void = () => {};
  /** Each beat: 0..3, and the bar of the loop (-1 when no loop runs). */
  onBeat: (beat: number, bar: number) => void = () => {};

  private readonly fingers = new Map<number, Finger>();
  private queue: { at: number; fn: () => void }[] = [];
  private origin = 0;
  private lastRaw = NaN;
  private skew = 0;
  private beat = -1;
  private bedOn: boolean | null = null;
  private lastTap = -9;
  private flashes: number[] = [];
  private gone = false;

  constructor(private readonly d: Director, private readonly world: World, private readonly audio: AudioEngine, readonly opts: OrchestraOpts = {}) {
    this.origin = this.now();
    world.setNight(0.6);
    this.origin = this.now();
    this.bed();
  }

  /** Seconds that only go forward: the audio clock when it runs, with no jump when it stops or starts. */
  private now(): number {
    const raw = this.opts.now?.() ?? this.audio.beatClock ?? performance.now() / 1000;
    if (raw < this.lastRaw - 0.05 || raw > this.lastRaw + 1.5) this.skew += this.lastRaw - raw;
    this.lastRaw = raw;
    return raw + this.skew;
  }
  private get sd(): number { return 60 / this.tempo / 4; }
  /** Where we are, in sixteenths. */
  get pos(): number { return (this.now() - this.origin) / this.sd; }
  private get floor(): number { return Math.max(120, this.opts.floor?.() ?? innerHeight * 0.75); }

  /* ---------- the bed ---------- */
  get bedFits(): boolean { return SCALES[this.scale]!.bed && this.tempo === BED_TEMPO; }
  private bed(): void {
    const want = this.bedFits && !this.bedMuted;
    if (want === this.bedOn) return;
    this.bedOn = want;
    if (!want) { this.audio.stopMusic(0.4); return; }
    const delay = this.audio.startMusic('orchestra');
    if (!delay) { this.audio.stopMusic(0.4); return; }
    // The bed starts from its first chord, so the clock and the loop start with it. A take in progress is kept as it is.
    if (this.loop.recording) this.loop.commit(this.pos);
    this.origin = this.now() + delay;
    if (this.loop.playing) this.loop.play(0);
  }

  /* ---------- settings ---------- */
  setInstrument(i: number): void { if (INSTRUMENTS_ORC[i]) { this.instrument = i; this.onChange(); } }
  setScale(i: number): void { if (SCALES[i]) { this.scale = i; this.bed(); this.onChange(); } }
  setTempo(bpm: number): void {
    const t = Math.max(ORC.tempoLo, Math.min(ORC.tempoHi, Math.round(bpm) || BED_TEMPO)); if (t === this.tempo) return;
    const pos = this.pos; this.tempo = t; this.origin = this.now() - pos * this.sd;
    this.bed(); this.onChange();
  }
  setQuant(q: number): void { if (QUANT[q]) { this.quant = q; this.onChange(); } }
  setChromatic(on: boolean): void { this.chromatic = on; this.onChange(); }
  muteBed(on: boolean): void { this.bedMuted = on; this.bed(); this.onChange(); }

  /* ---------- playing ---------- */
  /** One note by hand: sounds, shows and (while recording) is kept, all at the same moment. */
  play(d: number, x: number, y: number, v = 0.55, i = this.instrument): void {
    const pos = this.pos; const t = quantise(pos, this.quant);
    const n: Note = { t, i, d, x, y, v, chord: false, len: 2 };
    const wait = Math.max(0, t - pos) * this.sd;
    this.sound(n, wait);
    this.later(wait, () => this.bloom(n));
    if (this.loop.recording) { const first = !this.loop.take!.length; this.loop.add(n); if (first) { this.onStatus('recording'); this.onChange(); } }
  }

  /** A note button or key: spread across the sky by pitch, so a scale reads as a staircase. */
  strike(d: number): void {
    const s = semitones(this.scale, d);
    this.play(d, 0.14 + 0.72 * Math.min(1, s / 24) + (Math.random() - 0.5) * 0.02, heightOf(this.scale, d));
  }

  private later(secs: number, fn: () => void): void { if (secs < 0.012) fn(); else if (this.queue.length < 600) this.queue.push({ at: this.now() + secs, fn }); }

  private above(d: number, k: number): number { return above(d, k); }

  private sound(n: Note, wait: number): void {
    const pan = Math.max(-0.8, Math.min(0.8, n.x * 1.6 - 0.8));
    for (const h of hits(n, this.scale, this.sd)) {
      const o = { gain: h.gain, pan, at: wait + h.at };
      if ('drum' in h) this.audio.drum(h.drum, o);
      else this.audio.note({ ...o, inst: h.voice, midi: h.midi, dur: h.dur });
    }
  }

  /* ---------- fireworks ---------- */
  private spot(x: number, y: number): Vec3 { return this.world.toWorld(x * innerWidth, y * this.floor); }

  /** One small firework, about 40 to 100 sparks, gone in under two seconds. */
  private bloom(n: Note): void {
    if (this.gone) return;
    if (n.chord) { this.flower(n); return; }
    const me = INSTRUMENTS_ORC[n.i]!; const p = this.spot(n.x, n.y);
    const { fx } = this.d; const alive = this.world.alive;
    const q = (alive > BUDGET ? 0.12 : alive > 1900 ? 0.5 : 1) * Math.max(0.45, fx.host.density);
    const count = (m: number): number => Math.max(4, Math.round(m * q));
    const R = 5.6 * fx.k * (0.8 + n.v * 0.55);
    const out = (vx: number, vy: number, s: Style, delay = 0, ox = 0, oy = 0): void => fx.host.emit(p.x + ox, p.y + oy, p.z, vx, vy, 0, s, delay);
    /** A spark that coasts out to about (x, y) from the finger. */
    const to = (x: number, y: number, s: Style, delay = 0): void => out(x * (s.drag ?? 1), y * (s.drag ?? 1), s, delay);
    this.glow(p, me.a);
    out(0, 0, { life: 0.22, size: 2.4 * fx.k, a: dim(mix(me.a, C.white, 0.5), 0.8), kind: KIND.soft });
    switch (me.id) {
      case 'bolt': {
        const arms = q < 0.5 ? 3 : 5; const turn = fx.r(0, TAU); const white: RGB = [1.2, 1.5, 2];
        for (let k = 0; k < arms; k++) {
          const a = turn + (k * TAU) / arms; const l = R * fx.r(1.1, 1.75);
          // A blue bolt with a thin white one inside it.
          const end = { x: p.x + Math.cos(a) * l, y: p.y + Math.sin(a) * l, z: p.z };
          fx.bolt(p, end, me.a, 0.95 * fx.k, 0.5, 0); fx.bolt(p, end, white, 0.4 * fx.k, 0.24, k % 2);
        }
        for (let k = 0, m = count(22); k < m; k++) { const a = (k / m) * TAU; to(Math.cos(a) * R, Math.sin(a) * R, { life: 0.8, size: 0.48, a: me.b, b: C.ember, drag: 4, gravity: 3, twinkle: 0.7, kind: KIND.spark }); }
        break;
      }
      case 'hanabi': {
        for (const [m, r, col] of [[count(34), 1, me.a], [count(16), 0.52, me.b]] as const) for (let k = 0; k < m; k++) { const a = (k / m) * TAU; to(Math.cos(a) * R * r, Math.sin(a) * R * r, { life: 1.35, lifeVar: 0.05, size: 0.62, a: col, b: dim(col, 0.45), drag: 3.6, gravity: 1.4 }); }
        break;
      }
      case 'phoenix': {
        // Two wings of three feathers each, rising, over a falling tail.
        const m = count(13);
        for (const side of [-1, 1]) for (const [f, len] of [[0, 1.55], [1, 1.2], [2, 0.8]] as const) for (let k = 0; k < m; k++) {
          const u = (k + 1) / m; const x = side * R * len * u; const y = R * ((1.25 - f * 0.45) * u * u * len * 0.8 + 0.3 * Math.sin(u * Math.PI) - f * 0.16 * u);
          to(x, y, { life: 1.1 + u * 0.45, size: 0.68 - u * 0.3, a: mix(C.gold, me.a, u), b: me.b, trail: 0.2, drag: 3.2, gravity: -2.6, twinkle: 0.2 }, u * 0.14);
        }
        for (let k = 1; k <= 3; k++) out(0, 2, { life: 0.9, size: 0.75 - k * 0.1, a: C.gold, b: me.a, gravity: -2 }, 0, 0, k * R * 0.13);
        for (let k = 0; k < count(12); k++) out(fx.r(-1.4, 1.4), fx.r(-8, -2), { life: 1.1, size: 0.45, a: me.a, b: me.b, gravity: 5, trail: 0.25, twinkle: 0.7 }, 0.1);
        break;
      }
      case 'galaxy': {
        const m = count(66); const way = n.x < 0.5 ? 1 : -1;
        for (let k = 0; k < m; k++) { const u = Math.sqrt((k + 1) / m); const a = ((k % 3) * TAU) / 3 + u * 3.6 * way + fx.r(-0.1, 0.1); to(Math.cos(a) * R * 1.25 * u, Math.sin(a) * R * 0.85 * u, { life: 1.9, lifeVar: 0.15, size: 0.6 - u * 0.24, a: mix(C.white, me.a, u), b: me.b, drag: 2.6, spin: way * 0.9, twinkle: 0.45 }); }
        break;
      }
      case 'dragon': {
        // A serpent drawn in order, tail to head.
        const m = count(44); const way = n.x < 0.5 ? 1 : -1; const up = fx.r(-0.25, 0.45);
        for (let k = 0; k < m; k++) { const u = k / m; const x = way * (u - 0.45) * R * 2.7; const y = Math.sin(u * TAU * 1.25) * R * 0.42 + (u - 0.5) * R * up * 2; out(0, 0, { life: 0.75 + u * 0.55, size: 0.34 + u * 0.55, a: k % 4 ? me.a : me.b, b: C.ember, gravity: 1.2, turb: 0.15 }, u * 0.28, x, y); }
        for (let k = 0, h = count(16); k < h; k++) { const a = (k / h) * TAU; out(Math.cos(a) * R * 1.7, Math.sin(a) * R * 1.7, { life: 0.8, size: 0.5, a: me.b, b: me.a, drag: 3.8, trail: 0.16 }, 0.28, way * 0.55 * R * 2.7, R * up); }
        break;
      }
      case 'lantern': {
        const w = R * 0.62; const h = R * 0.85; const rise = 2.6;
        const spark = (x: number, y: number, col: RGB, size: number): void => out(0, rise, { life: 1.8, lifeVar: 0.06, size, a: col, b: dim(col, 0.5), twinkle: 0.15 }, 0, x, y);
        for (let k = 0, m = count(34); k < m; k++) { const a = (k / m) * TAU; spark(Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.6 * w, Math.max(-0.82, Math.min(0.82, Math.sin(a))) * h, me.a, 0.5); }
        for (let k = -2; k <= 2; k++) { spark(k * w * 0.2, h * 0.98, me.b, 0.55); spark(k * w * 0.2, -h * 0.98, me.b, 0.55); }
        for (let k = 1; k <= 4; k++) spark(0, -h - k * R * 0.16, me.b, 0.4);
        out(0, rise, { life: 1.6, size: R * 0.55, a: dim(me.a, 0.4), kind: KIND.soft });
        break;
      }
      case 'willow': {
        for (let k = 0, m = count(48); k < m; k++) { const a = (k / m) * TAU + fx.r(-0.05, 0.05); const r = R * fx.r(0.8, 1.15); to(Math.cos(a) * r * 1.1, Math.sin(a) * r * 0.7 + R * 0.55, { life: 2.3, lifeVar: 0.15, size: 0.48, a: me.a, b: me.b, trail: 1, drag: 2.2, gravity: 10, twinkle: 0.45 }); }
        break;
      }
      case 'marites': {
        // Three little crosses, one after another: the news travels.
        for (const [k, ox, oy] of [[0, 0, 0], [1, 1, 0.55], [2, -0.85, 0.85]] as const) {
          const col = k === 1 ? me.b : me.a; const m = count(5);
          for (let arm = 0; arm < 4; arm++) for (let j = 1; j <= m; j++) { const a = (arm * TAU) / 4 + k * 0.6 + TAU / 8; const r = (R * 0.55 * j) / m; out(Math.cos(a) * r * 4, Math.sin(a) * r * 4, { life: 0.75, size: 0.5, a: col, b: dim(col, 0.5), drag: 4, gravity: 2, kind: KIND.square }, k * 0.085, ox * R * 0.8, oy * R * 0.8); }
        }
        break;
      }
      case 'budots': {
        for (const [size, col, turn] of [[1, me.a, 0], [0.55, me.b, 1]] as const) {
          const m = Math.max(2, Math.round(count(8 * size + 2)));
          for (let side = 0; side < 4; side++) for (let j = 0; j < m; j++) {
            const u = (j / m) * 2 - 1; let x = side % 2 ? (side === 1 ? 1 : -1) : u; let y = side % 2 ? u : side === 0 ? 1 : -1;
            if (turn) [x, y] = [(x - y) * 0.71, (x + y) * 0.71];
            to(x * R * size * 0.9, y * R * size * 0.9, { life: 0.85, size: 0.62, a: col, b: dim(col, 0.5), drag: 6, kind: KIND.square });
          }
        }
        break;
      }
    }
  }

  /** A little light on the water and buildings, never more than three a second. */
  private glow(p: Vec3, col: RGB): void {
    if (this.opts.calm?.()) return;
    const now = this.now(); this.flashes = this.flashes.filter((t) => now - t < 1);
    if (this.flashes.length >= 3) return;
    this.flashes.push(now); this.d.fx.host.flash(p, col, 0.22, 2.5);
  }

  /** One ring of a growing flower; `u` is how far it has grown. */
  private petals(n: Note, u: number): void {
    if (this.gone || this.world.alive > BUDGET) return;
    const me = INSTRUMENTS_ORC[n.i]!; const p = this.spot(n.x, n.y); const { fx } = this.d;
    // Six petals, turning a little as they open.
    const R = (5 + 8 * u) * fx.k; const m = 36;
    for (let k = 0; k < m; k++) {
      const a = (k / m) * TAU + u * 0.35; const r = R * (0.3 + 0.7 * Math.abs(Math.cos(((a - u * 0.35) * 6) / 2)) ** 1.5);
      fx.host.emit(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, p.z, Math.cos(a) * 1.2, Math.sin(a) * 1.2, 0, { life: 0.5, lifeVar: 0.2, size: 0.55, a: k % 5 ? me.a : me.b, b: me.b, drag: 1, gravity: 0.6, twinkle: 0.3 });
    }
    fx.host.emit(p.x, p.y, p.z, 0, 0, 0, { life: 0.4, size: 1.2 + 2 * u, a: dim(me.b, 0.5), kind: KIND.soft });
  }
  private burst(n: Note, u: number): void {
    if (this.gone || this.world.alive > BUDGET) return;
    const me = INSTRUMENTS_ORC[n.i]!; const p = this.spot(n.x, n.y); const { fx } = this.d;
    const R = (7 + 9 * u) * fx.k; const m = fx.count(70);
    this.glow(p, me.a);
    for (let k = 0; k < m; k++) { const a = (k / m) * TAU; const r = R * (k % 2 ? 1 : 0.68); fx.host.emit(p.x, p.y, p.z, Math.cos(a) * r * 2.4, Math.sin(a) * r * 2.4, 0, { life: 1.6, lifeVar: 0.1, size: 0.55, a: me.a, b: me.b, trail: 0.18, drag: 2.4, gravity: 2.5 }); }
  }
  /** A held chord from the loop: grows for its length, then lets go. */
  private flower(n: Note): void {
    const secs = n.len * this.sd;
    for (let k = 0; k * 0.12 < secs; k++) this.later(k * 0.12, () => this.petals(n, Math.min(1, (k * 0.12) / 3)));
    this.later(secs, () => this.burst(n, Math.min(1, secs / 3)));
  }

  /** The ribbon of sparks under a dragging finger. */
  private ribbon(a: Pt, b: Pt): void {
    if (this.world.alive > BUDGET) return;
    const me = INSTRUMENTS_ORC[this.instrument]!; const { fx } = this.d;
    const n = Math.min(8, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 10));
    for (let k = 0; k < n; k++) {
      const u = (k + 1) / n; const p = this.world.toWorld(a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u);
      fx.host.emit(p.x, p.y, p.z, fx.r(-0.7, 0.7), fx.r(-0.9, 0.5), 0, { life: 0.8, lifeVar: 0.3, size: 0.42, a: me.a, b: me.b, drag: 1.5, gravity: 1.5, twinkle: 0.4 });
    }
  }

  /* ---------- pointer ---------- */
  private note(f: Pt): { d: number; x: number; y: number } {
    const y = Math.max(0.04, Math.min(0.98, f.y / this.floor));
    return { d: degreeAt(this.scale, y), x: Math.max(0, Math.min(1, f.x / innerWidth)), y };
  }

  down(id: number, x: number, y: number): void {
    if (this.fingers.size >= MAX_FINGERS || this.fingers.has(id)) return;
    const now = this.now(); const last = { x, y }; const n = this.note(last);
    this.fingers.set(id, { pts: [last], last, degree: n.d, noteAt: now, downAt: now, moved: 0, hold: null });
    this.play(n.d, n.x, n.y, now - this.lastTap < 0.25 ? 0.8 : 0.55);
    this.lastTap = now;
  }

  move(id: number, x: number, y: number): void {
    const f = this.fingers.get(id); if (!f) return;
    const at = { x, y }; const prev = f.pts[f.pts.length - 1]!; const step = Math.hypot(x - prev.x, y - prev.y);
    if (step < 3) return;
    const now = this.now(); const first = f.pts[0]!;
    f.pts.push(at); if (f.pts.length > 240) f.pts.splice(1, 1);
    f.moved = Math.max(f.moved, Math.hypot(x - first.x, y - first.y));
    // A resting finger wobbles; only a real move draws.
    if (f.moved < 14 || f.hold) return;
    this.ribbon(prev, at);
    const n = this.note(at); const gap = now - f.noteAt;
    if (gap < 0.07 || (n.d === f.degree && Math.abs(x - f.last.x) < 64)) return;
    const speed = Math.min(1, Math.hypot(x - f.last.x, y - f.last.y) / Math.max(gap, 0.07) / 900);
    // Every row crossed gets its note, a few at most, so a swipe is a run up or down the scale.
    const way = Math.sign(n.d - f.degree); const crossed = Math.min(3, Math.abs(n.d - f.degree) || 1);
    for (let k = crossed - 1; k >= 0; k--) {
      const d = n.d - way * k; const u = 1 - k / crossed;
      this.later((crossed - 1 - k) * 0.045, () => this.play(d, n.x - ((x - f.last.x) / innerWidth) * (1 - u), n.y, 0.3 + speed * 0.6));
    }
    f.degree = n.d; f.noteAt = now; f.last = at;
  }

  up(id: number, cancelled = false): void {
    const f = this.fingers.get(id); if (!f) return;
    this.fingers.delete(id);
    if (f.hold) { this.letGo(f); return; }
    if (cancelled || f.moved < 14) return;
    const g = read(f.pts, Math.min(innerWidth, innerHeight));
    // Circles and zigzags end with a rolled chord.
    let turns = 0; let way = 0; let from = f.pts[0]!.x;
    for (const p of f.pts) if (Math.abs(p.x - from) > 24) { const s = Math.sign(p.x - from); if (way && s !== way) turns++; way = s; from = p.x; }
    if (g.shape !== 'circle' && turns < 3) return;
    const c = this.note(g.centre);
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * TAU - Math.PI / 2; const r = Math.min(90, Math.max(46, g.radius));
      const n = this.note({ x: g.centre.x + Math.cos(a) * r, y: g.centre.y + Math.sin(a) * r });
      this.later(k * this.sd, () => this.play(k < 3 ? this.above(c.d, k) : Math.min(14, c.d + SCALES[this.scale]!.steps.length), n.x, n.y, 0.6));
    }
  }

  private letGo(f: Finger): void {
    const h = f.hold!; f.hold = null;
    const n = this.note(f.pts[0]!); const len = Math.max(4, Math.min(MAX_LEN, Math.round(this.pos - h.step)));
    const note: Note = { t: h.step, i: this.instrument, d: n.d, x: n.x, y: n.y, v: 0.5, chord: true, len };
    this.burst(note, Math.min(1, (this.now() - h.from) / 3));
    if (this.loop.recording) this.loop.add(note);
  }

  private holding(f: Finger, now: number): void {
    if (!f.hold) {
      if (f.moved >= 14 || now - f.downAt < HOLD) return;
      f.hold = { from: now, step: quantise(this.pos, this.quant), next: now, petal: now };
    }
    const h = f.hold; const n = this.note(f.pts[0]!); const age = now - h.from;
    const note: Note = { t: h.step, i: this.instrument, d: n.d, x: n.x, y: n.y, v: 0.5, chord: true, len: 8 };
    // The chord is sung again each half bar while the finger stays, and stops by itself after a while.
    if (now >= h.next && age < 8) { h.next = now + 8 * this.sd; this.sound(note, 0); }
    if (now >= h.petal && age < 8) { h.petal = now + 0.1; this.petals(note, Math.min(1, age / 3)); }
  }

  /* ---------- looper ---------- */
  get state(): 'empty' | 'armed' | 'recording' | 'looping' | 'stopped' {
    const l = this.loop;
    return l.take ? (l.take.length ? 'recording' : 'armed') : l.playing ? 'looping' : l.layers.length ? 'stopped' : 'empty';
  }
  /** The big button: record, finish the take, or start a stopped loop. */
  record(): void {
    const l = this.loop;
    if (l.recording) { this.finishHolds(); if (l.commit(this.pos)) this.onStatus('looping'); else this.onStatus(l.layers.length ? 'looping' : 'stopped'); }
    else if (l.layers.length && !l.playing) { l.play(this.pos); this.onStatus('looping'); }
    else if (l.arm(this.pos)) this.onStatus('armed');
    else this.onStatus('full');
    this.onChange();
  }
  replay(): void { if (!this.loop.layers.length) return this.onStatus('empty'); this.queue = []; this.loop.play(this.pos); this.onStatus('looping'); this.onChange(); }
  stop(): void { this.queue = []; this.loop.stop(); this.onStatus('stopped'); this.onChange(); }
  undo(): void { if (this.loop.undo()) { this.queue = []; this.onStatus('undone'); } else this.onStatus('empty'); this.onChange(); }
  clear(): void { this.queue = []; this.loop.clear(); this.onStatus('cleared'); this.onChange(); }
  private finishHolds(): void { for (const f of this.fingers.values()) if (f.hold) this.letGo(f); }

  /* ---------- songs ---------- */
  song(): Song | null { const l = this.loop; return l.layers.length ? { scale: this.scale, tempo: this.tempo, bars: l.bars, layers: l.layers } : null; }
  code(): string { const s = this.song(); return s ? encodeSong(s) : ''; }
  /** Plays a saved or shared song. False, and nothing changes, when it does not read. */
  load(code: string): boolean {
    const s = decodeSong(code); if (!s) return false;
    const pos = this.pos;
    this.queue = []; this.scale = s.scale; this.tempo = s.tempo; this.origin = this.now() - pos * this.sd;
    this.loop.clear(); this.bed(); this.loop.load(s.layers, s.bars); this.loop.play(this.pos);
    this.onStatus('loaded'); this.onChange();
    return true;
  }
  saved(): string[] { return loadSongs(); }
  save(): boolean {
    const code = this.code(); if (!code) { this.onStatus('empty'); return false; }
    const ok = storeSongs([code, ...loadSongs().filter((c) => c !== code)]);
    this.onStatus(ok ? 'saved' : 'nosave'); this.onChange(); return ok;
  }
  forget(code: string): void { storeSongs(loadSongs().filter((c) => c !== code)); this.onChange(); }

  /** The loop twice through, without the bed, as a WAV. Null when there is nothing to save or the browser cannot render. */
  wav(): Promise<Blob | null> {
    const s = this.song(); if (!s) return Promise.resolve(null);
    const sd = this.sd; const round = s.bars * BAR * sd;
    return this.audio.wavOf(round * 2 + 2.5, (g) => {
      for (const pass of [0, 1]) for (const layer of s.layers) for (const n of layer) for (const h of hits(n, s.scale, sd)) {
        const t = 0.05 + pass * round + n.t * sd + h.at;
        if ('drum' in h) KIT[h.drum](g, t, h.gain);
        else INSTRUMENTS[h.voice](g, t, h.midi, h.dur, 0.14 * h.gain);
      }
    });
  }

  /* ---------- frame ---------- */
  /** Every frame. */
  tick(): void {
    if (this.gone) return;
    const now = this.now();
    if (this.queue.length) { const ready = this.queue.filter((q) => q.at <= now + 0.008); if (ready.length) { this.queue = this.queue.filter((q) => q.at > now + 0.008); for (const q of ready) q.fn(); } }
    for (const f of this.fingers.values()) this.holding(f, now);
    const pos = this.pos; const was = this.loop.recording;
    const { due: list, ended } = this.loop.advance(pos, AHEAD / this.sd);
    for (const { n, at } of list) { const wait = Math.max(0, (at - pos) * this.sd); this.sound(n, wait); this.later(wait, () => this.bloom(n)); }
    if (was && !this.loop.recording) { this.onStatus(ended ? 'looping' : 'stopped'); this.onChange(); }
    const beat = Math.floor(pos / 4);
    if (beat !== this.beat && pos >= 0) { this.beat = beat; const at = this.loop.at(pos); this.onBeat(beat % 4, at < 0 ? -1 : Math.floor(at / BAR)); }
  }

  /* ---------- keyboard ---------- */
  /** True when the key was ours. Escape is left to the app. */
  key(e: KeyboardEvent): boolean {
    if (e.ctrlKey || e.metaKey || e.altKey) return false;
    const tag = (e.target as HTMLElement | null)?.tagName ?? '';
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(tag)) return false;
    const k = e.key.toLowerCase();
    if (k === ' ' || k === 'enter') {
      if (tag === 'BUTTON' || tag === 'SUMMARY') return false;
      if (k !== ' ') return false;
      e.preventDefault(); if (!e.repeat) this.record(); return true;
    }
    const i = this.chromatic ? PIANO.indexOf(k) : KEYS.indexOf(k);
    if (k.length === 1 && i >= 0) { if (!e.repeat) this.strike(this.chromatic ? CHROMA + i : i); return true; }
    if (/^[1-9]$/.test(k)) { this.setInstrument(Number(k) - 1); return true; }
    if (k === 'z') { if (!e.repeat) this.undo(); return true; }
    return false;
  }

  dispose(): void {
    if (this.gone) return;
    this.gone = true;
    this.queue = []; this.fingers.clear(); this.loop.clear();
    if (this.bedOn) this.audio.stopMusic(0.5);
    this.world.setNight(1);
    this.onChange = this.onStatus = this.onBeat = () => {};
  }
}
