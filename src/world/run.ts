import { HOME, type World } from '../engine/world';
import type { Director } from '../modes/director';
import { BRIDGE_LEAD, INTERLUDE_SECS } from '../audio/interludes';
import { showSecs, type DestId, type ShowId } from './score';
import { Show } from './show';
import { SHOWS } from './shows';

export interface Running { group: number; seconds: number; show: Show }

/** The last message of One Sky needs a quiet sky and time to be read. */
const tail = (id: ShowId): number => (id === 'onesky' ? 3.4 : id === 'golden' || id === 'universe' ? 1.6 : 0.6);
/** Seconds between arriving somewhere and its first beat. */
export const ARRIVE = 0.75;
/** Between two stops the music never stops: an interlude carries it, and sets how long the gap is. */
export const tripSeconds = (ids: readonly ShowId[]): number => ids.reduce((s, id, i) => s + showSecs(id) + (i + 1 < ids.length ? INTERLUDE_SECS - BRIDGE_LEAD : tail(id) + ARRIVE), 0);

/** Starts one performance. `delay` is how long until its music's first beat. */
export function perform(d: Director, world: World, id: ShowId, delay: number, onEnd: () => void, solid = true): Running {
  const group = d.newGroup();
  const show = new Show(d, world, id, d.clock.now + delay, group, solid);
  world.setNight(0.5);
  SHOWS[id](show);
  const seconds = showSecs(id) + tail(id);
  d.clock.at(show.t0 + seconds, onEnd, group);
  return { group, seconds: seconds + delay, show };
}

/** Puts the world back the way free play expects it. */
export function goHome(world: World, secs = 2): void { world.setVenue(null); world.setNight(1); world.setExposure(1); world.setParty(0); world.shot(HOME, secs); }

/** Festival Tour: about three minutes. The Complete Tour visits everything. */
export const FESTIVAL: readonly DestId[] = ['nagaoka', 'sydney', 'paris', 'rio', 'cebu'];
