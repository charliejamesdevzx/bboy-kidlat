import type { Field } from './field';
import type { FxHost } from './host';
import type { Vec3 } from './particle';
import type { EnvArt } from '../world/pen';
import type { Swarm } from '../scene/swarm';
import type { Glow } from '../world/venue';

export type Tier = 'low' | 'medium' | 'high';
export type QualityPref = 'auto' | Tier;

export interface Pose { x: number; y: number; z: number; lx: number; ly: number; lz: number; zoom?: number }
export const HOME: Pose = { x: 0, y: 7, z: 70, lx: 0, ly: 23, lz: -30, zoom: 1 };

export interface CosmosState { portal: number; galaxy: number; planets: number; gold: number }

export interface VisualPrefs { reduceMotion: boolean; reduceFlash: boolean; shake: boolean; bloom: boolean; density: number }

/** A place fireworks happen in: WebGL normally, Canvas 2D when WebGL is unavailable. */
export interface World extends FxHost {
  readonly kind: 'webgl' | 'canvas2d';
  readonly tier: Tier;
  readonly alive: number;
  /** Living Sky: gestures bend every spark through this. */
  readonly field: Field;
  resize(): void;
  setPrefs(p: VisualPrefs): void;
  setQuality(q: QualityPref): void;
  /** Ease the camera to a pose over roughly `seconds`. */
  shot(pose: Pose, seconds: number): void;
  setParty(amount: number): void;
  /** Lights that hold formation in the sky. Null puts them away. */
  setSwarm?(s: Swarm | null): void;
  /** UNIVERSE BREAKER's sky, each part 0..1 and eased by the world. Null brings the ordinary night back. */
  setCosmos?(c: CosmosState | null): void;
  /** Travel: swap Cebu for a destination (or, with `solid` false, draw its landmark in light over Cebu). null goes home. */
  setVenue(art: EnvArt | null, solid?: boolean): void;
  /** Architectural lighting of the current destination. */
  glow(g: Glow): void;
  /** 1 = Cebu's bright holiday sky, lower = the dark a big show wants behind it. */
  setNight(sky: number): void;
  /** Trail length multiplier, for long-exposure photographs. */
  setExposure(trails: number): void;
  /** Photo mode: overall brightness (1 = normal), and film left open so light paints over time (0 = off, else the share kept after a second). */
  setCamera(exposure: number, keep: number): void;
  frame(realDt: number, simDt: number): void;
  toWorld(clientX: number, clientY: number): Vec3;
  /** Is this screen point on the moon? */
  hitsMoon(clientX: number, clientY: number): boolean;
  capture(): HTMLCanvasElement;
  clear(): void;
  dispose(): void;
}

export interface TierSpec { dpr: number; trails: number; heads: number; segments: number; reflection: number; bloom: boolean; samples: number; density: number }
export const TIERS: Record<Tier, TierSpec> = {
  low: { dpr: 1, trails: 3500, heads: 6000, segments: 5, reflection: 256, bloom: false, samples: 0, density: 0.5 },
  medium: { dpr: 1.5, trails: 7000, heads: 12000, segments: 9, reflection: 512, bloom: true, samples: 2, density: 0.75 },
  high: { dpr: 2, trails: 13000, heads: 22000, segments: 12, reflection: 1024, bloom: true, samples: 4, density: 1 },
};

export function pickTier(env: { cores: number; memory: number; mobile: boolean; maxTexture: number }): Tier {
  if (env.maxTexture < 4096 || env.cores <= 2 || env.memory <= 2) return 'low';
  if (env.mobile) return env.cores >= 6 ? 'medium' : 'low';
  return env.cores >= 6 ? 'high' : 'medium';
}

/** Watches frame times and says when to step quality down. Never steps up, so it cannot oscillate. */
export class FrameMonitor {
  private sum = 0;
  private n = 0;
  private warm = 0;
  avg = 16;
  constructor(readonly budgetMs = 21, readonly window = 80) {}
  push(ms: number): boolean {
    if (ms > 250) return false; // tab was hidden
    if (this.warm < 40) { this.warm++; return false; }
    this.sum += ms; this.n++;
    if (this.n < this.window) return false;
    this.avg = this.sum / this.n;
    this.sum = 0; this.n = 0;
    if (this.avg <= this.budgetMs) return false;
    this.warm = 0;
    return true;
  }
}
