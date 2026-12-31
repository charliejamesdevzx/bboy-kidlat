import type { ShowId, VariationId } from '../world/score';
import type { Group } from './synth';

export type BoomKind =
  | 'peony'
  | 'willow'
  | 'ring'
  | 'digital'
  | 'thunder'
  | 'soft'
  | 'heavy'
  | 'pop'
  | 'crackle'
  | 'chime';

/** 'auto' picks the small-speaker curve on phones. */
export type ListeningMode = 'auto' | 'speaker' | 'headphones' | 'night';

/** All levels are 0..1. */
export interface AudioLevels {
  master: number;
  music: number;
  sfx: number;
  muted: boolean;
  /** Waterfront bed; 0.7 when not given. */
  ambience?: number;
  mode?: ListeningMode;
}

export type DrumKind = 'kick' | 'snare' | 'hat' | 'taiko' | 'wood';

export type MusicTrack = 'festive' | 'relax' | 'finale' | 'orchestra' | 'lantern' | ShowId | VariationId;
export type UiSound = 'tap' | 'select' | 'unlock' | 'tick' | 'go';

export const FINALE_BPM = 128;
/** 24 bars of 4/4 at 128 BPM = 45 s. */
export const FINALE_BARS = 24;

export interface TrackDef {
  bpm: number;
  /** Total 16th steps; omitted means loop forever. */
  steps?: number;
  /** Volume trim, so tracks are equally loud. */
  level?: number;
  play(g: Group, step: number, t: number, sixteenth: number): void;
}
