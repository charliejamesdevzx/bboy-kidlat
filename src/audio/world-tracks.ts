/** One original composition per performance. */
import type { ShowId } from '../world/score';
import { ABROAD_TRACKS } from './abroad-tracks';
import { HOME_TRACKS } from './home-tracks';
import type { TrackDef } from './types';

export const WORLD_TRACKS: Record<ShowId, TrackDef> = { ...ABROAD_TRACKS, ...HOME_TRACKS };
