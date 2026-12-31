/** The soundtrack player: what plays next, and the one track sounding now. No DOM here. */
import type { MusicTrack } from '../audio/types';

export type Repeat = 'off' | 'all' | 'one';

export class Queue {
  repeat: Repeat = 'off';
  shuffle = false;
  private order: number[];
  private at = 0;

  constructor(private readonly n: number, private readonly rand: () => number = Math.random) {
    this.order = Array.from({ length: n }, (_, i) => i);
  }

  get current(): number { return this.order[this.at]!; }

  select(i: number): void {
    if (i < 0 || i >= this.n || i === this.current) return;
    const from = this.order.indexOf(i);
    if (!this.shuffle) { this.at = from; return; }
    // Keep the rest of the shuffled round intact: move the chosen track up to play now.
    this.order.splice(from, 1);
    if (from < this.at) this.at--;
    this.order.splice(++this.at, 0, i);
  }

  setShuffle(on: boolean): void {
    const now = this.current;
    this.shuffle = on;
    this.order = Array.from({ length: this.n }, (_, i) => i);
    if (on) { this.mix(); this.order.splice(this.order.indexOf(now), 1); this.order.unshift(now); this.at = 0; }
    else this.at = now;
  }

  /** The next track; null at the end of the album unless told to wrap. */
  next(wrap: boolean): number | null {
    if (this.at < this.n - 1) return this.order[++this.at]!;
    if (!wrap) return null;
    if (this.shuffle) {
      const last = this.current;
      this.mix();
      if (this.n > 1 && this.order[0] === last) this.order.push(this.order.shift()!);
    }
    this.at = 0;
    return this.current;
  }

  prev(): number {
    this.at = this.at > 0 ? this.at - 1 : this.n - 1;
    return this.current;
  }

  private mix(): void {
    for (let i = this.order.length - 1; i > 0; i--) {
      const j = Math.floor(this.rand() * (i + 1));
      [this.order[i], this.order[j]] = [this.order[j]!, this.order[i]!];
    }
  }
}

/** What the player needs from the audio engine. */
export interface Deck {
  startMusic(id: MusicTrack): number;
  stopMusic(fade?: number): void;
  songTime(): number | null;
  seekSong(seconds: number): void;
  suspend(): void;
  resume(): void;
  startAmbience(): void;
  stopAmbience(): void;
  closeSpectrum(): void;
}

export interface Cut { id: string; secs: number }

/** Seconds of ring-out after the last bar before moving on. */
const TAIL = 1.2;
const POLL = 200;

/** Repeat, shuffle and continuous play are kept for as long as the page lives. */
export const prefs: { repeat: Repeat; shuffle: boolean; continuous: boolean } = { repeat: 'off', shuffle: false, continuous: true };

export class AlbumPlayer {
  state: 'stopped' | 'playing' | 'paused' = 'stopped';
  /** Seconds into the current track. */
  pos = 0;
  readonly queue: Queue;
  onChange: () => void = () => {};
  private timer: ReturnType<typeof setInterval> | null = null;
  private gone = false;

  constructor(private readonly audio: Deck, readonly tracks: readonly Cut[], rand?: () => number) {
    this.queue = new Queue(tracks.length, rand);
    this.queue.repeat = prefs.repeat;
    if (prefs.shuffle) this.queue.setShuffle(true);
    audio.stopMusic(0.5);
    audio.stopAmbience();
  }

  get index(): number { return this.queue.current; }
  get track(): Cut { return this.tracks[this.index]!; }
  get continuous(): boolean { return prefs.continuous; }

  play(i = this.index): void {
    this.queue.select(i);
    this.start();
  }

  toggle(): void {
    if (this.gone) return;
    if (this.state === 'playing') { this.audio.suspend(); this.halt('paused'); }
    else if (this.state === 'paused') { this.audio.resume(); this.run(); }
    else this.start();
  }

  next(): void { this.queue.next(true); this.start(); }

  /** Back to the top of this track first, as record players do; then to the one before. */
  prev(): void { if (this.pos <= 3) this.queue.prev(); this.start(); }

  seek(seconds: number): void {
    if (this.gone || !Number.isFinite(seconds)) return;
    const to = Math.min(this.track.secs - 0.5, Math.max(0, seconds));
    if (this.state === 'stopped') this.start();
    this.pos = to;
    this.audio.seekSong(to);
    this.onChange();
  }

  cycleRepeat(): void {
    prefs.repeat = this.queue.repeat = ({ off: 'all', all: 'one', one: 'off' } as const)[this.queue.repeat];
    this.onChange();
  }

  toggleShuffle(): void { prefs.shuffle = !this.queue.shuffle; this.queue.setShuffle(prefs.shuffle); this.onChange(); }

  toggleContinuous(): void { prefs.continuous = !prefs.continuous; this.onChange(); }

  /** Reads the audio clock and moves on when the track is over. */
  poll(): void {
    if (this.state !== 'playing') return;
    const t = this.audio.songTime();
    const { secs } = this.track;
    // The engine lets a finished track go, after which there is no clock to read.
    if (t === null ? this.pos >= secs : t >= secs + TAIL) { this.ended(); return; }
    if (t !== null) this.pos = Math.min(secs, Math.max(0, t));
    this.onChange();
  }

  /** Silences the album and hands the engine back running. */
  dispose(): void {
    if (this.gone) return;
    this.halt('stopped');
    this.gone = true;
    this.onChange = () => {};
    this.audio.stopMusic(0.2);
    this.audio.resume();
    this.audio.closeSpectrum();
    this.audio.startAmbience();
  }

  private ended(): void {
    if (this.queue.repeat === 'one') { this.start(); return; }
    if (prefs.continuous && this.queue.next(this.queue.repeat === 'all') !== null) { this.start(); return; }
    this.audio.stopMusic(0.3);
    this.pos = 0;
    this.halt('stopped');
  }

  private start(): void {
    if (this.gone) return;
    this.pos = 0;
    this.audio.resume();
    this.audio.startMusic(this.track.id as MusicTrack);
    this.run();
  }

  private run(): void {
    this.state = 'playing';
    this.timer ??= setInterval(() => this.poll(), POLL);
    this.onChange();
  }

  private halt(state: 'stopped' | 'paused'): void {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
    this.state = state;
    this.onChange();
  }
}
