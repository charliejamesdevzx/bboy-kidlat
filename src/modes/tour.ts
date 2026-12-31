import { HOME, type Pose, type World } from '../engine/world';
import { v3 } from '../fireworks/fx';
import { C } from '../fireworks/palette';
import type { Director } from './director';

/** [firework, seconds on stage]. Japan opens; Cebu gets the last word. */
export const TOUR: readonly (readonly [id: string, secs: number])[] = [
  ['hanabi', 7.4], ['nagaoka', 8.4], ['sydney', 6.6], ['hongkong', 6.9], ['dubai', 6.6], ['paris', 6.8], ['london', 6.7], ['newyork', 7], ['kidlat', 3.2], ['pambansang', 6.5],
];
const LEAD = 1.2;
export const TOUR_SECONDS = LEAD + TOUR.reduce((s, [, secs]) => s + secs, 0);

const pose = (p: Partial<Pose>): Pose => ({ ...HOME, ...p });

/** World Tour: every famous display back to back, then home. */
export function startTour(d: Director, world: World, onEnd: () => void): number {
  const { fx, clock } = d;
  const group = d.newGroup();
  const at = (s: number, fn: () => void): void => clock.at(t0 + s, fn, group);
  const t0 = clock.now;
  let t = LEAD;
  world.setParty(0.5);
  world.shot(pose({ y: 6, z: 74, ly: 25 }), 1.6);
  TOUR.forEach(([id, secs], i) => {
    const p = v3(0, fx.topY - 12);
    // Rise and burst stay inside this group so Skip cancels everything.
    at(t - 0.8, () => fx.rise(v3(0, 0.5), p, 0.8, C.gold, () => d.perform(id, p)));
    at(t, () => world.shot(pose({ x: (i % 2 ? 1 : -1) * 5, y: 6 + (i % 3), z: 74 + (i % 2) * 3, ly: 25 }), secs * 0.8));
    t += secs;
  });
  at(TOUR_SECONDS - 6.5, () => world.setParty(1));
  at(TOUR_SECONDS, () => { world.setParty(0); world.shot(HOME, 2.5); onEnd(); });
  return group;
}
