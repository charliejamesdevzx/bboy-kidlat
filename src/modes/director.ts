import type { AudioEngine } from '../audio';
import type { RGB, Vec3 } from '../engine/particle';
import { createRng, range } from '../engine/rng';
import { Scheduler } from '../engine/scheduler';
import type { World } from '../engine/world';
import { byId, type FireworkMeta } from '../fireworks/catalog';
import { EFFECTS, type Effect } from '../fireworks/effects';
import { Fx, v3 } from '../fireworks/fx';
import { C, fromHex } from '../fireworks/palette';
import type { Reaction } from '../fireworks/reactions';

export interface FireOptions { from?: number; instant?: boolean; silentCaption?: boolean }
const MAX_SHOWS = 9;

/** Launches fireworks, one cancellable group per show. */
export class Director {
  readonly clock = new Scheduler();
  readonly rng = createRng((Date.now() ^ 0x2027) >>> 0);
  fx!: Fx;
  private group = 1;
  private live: number[] = [];
  onCaption: (m: FireworkMeta) => void = () => {};
  onSay: (t: string) => void = () => {};
  onFired: (id: string) => void = () => {};
  /** A show hands the sky to the player for a while (true), then takes it back. */
  onInvite: (open: boolean) => void = () => {};
  /** During that stretch: a firework has opened here, and can be played with. */
  onOpen: (p: Vec3, r: number, col: RGB) => void = () => {};

  constructor(readonly audio: AudioEngine) {}

  bind(world: World): void { this.fx = new Fx(world, this.clock, this.audio, this.rng, (t) => this.onSay(t)); }

  newGroup(): number { return ++this.group; }

  randomSpot(): Vec3 {
    const { halfW, topY } = this.fx;
    return v3(range(this.rng, -0.45, 0.45) * halfW, range(this.rng, topY - 16, topY - 6));
  }

  clampSpot(p: Vec3): Vec3 {
    const w = this.fx.halfW * 0.9;
    return v3(Math.max(-w, Math.min(w, p.x)), Math.max(17, Math.min(this.fx.topY + 4, p.y)));
  }

  fire(id: string, at: Vec3 | null, o: FireOptions = {}): boolean {
    const meta = byId(id);
    const effect = EFFECTS[id];
    if (!meta || !effect) return false;
    this.run(effect, at, fromHex(meta.colors[0], 1.5), o);
    if (!o.silentCaption) this.onCaption(meta);
    this.onFired(id);
    return true;
  }

  /** Plays a firework at `p` inside the caller's group, so a longer show can cancel it. */
  perform(id: string, p: Vec3): void {
    const meta = byId(id);
    const effect = EFFECTS[id];
    if (!meta || !effect) return;
    this.onCaption(meta);
    this.onFired(id);
    effect(this.fx, p);
  }

  run(effect: Effect, at: Vec3 | null, color = C.gold as Readonly<[number, number, number]>, o: FireOptions = {}): void {
    const p = this.clampSpot(at ?? this.randomSpot());
    const g = this.newGroup();
    this.live.push(g);
    if (this.live.length > MAX_SHOWS) this.clock.cancel(this.live.shift()!);
    const prev = this.clock.current;
    this.clock.current = g;
    if (o.instant) effect(this.fx, p);
    else this.fx.rise(v3(o.from ?? p.x * 0.7 + range(this.rng, -5, 5), 0.5), p, 0.62 + p.y * 0.0045, color, () => effect(this.fx, p));
    this.clock.current = prev;
  }

  /** Lets the last two fireworks go and plays what they become together. */
  merge(r: Reaction, world: World): void {
    for (const g of this.live.splice(-2)) this.clock.cancel(g);
    const g = this.newGroup(); this.live.push(g);
    const prev = this.clock.current; this.clock.current = g; r.run(this.fx, world); this.clock.current = prev;
  }

  stop(): void { this.clock.clear(); this.live = []; }
}
