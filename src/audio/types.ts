import type { ShowId } from '../world/score';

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

/** All levels are 0..1. */
export interface AudioLevels {
  master: number;
  music: number;
  sfx: number;
  muted: boolean;
}

export type MusicTrack = 'festive' | 'relax' | 'finale' | ShowId;
export type UiSound = 'tap' | 'select' | 'unlock' | 'tick' | 'go';

export const FINALE_BPM = 128;
/** 24 bars of 4/4 at 128 BPM = 45 s. */
export const FINALE_BARS = 24;
