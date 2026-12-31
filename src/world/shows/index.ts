import type { ShowId } from '../score';
import type { Show } from '../show';
import { dubai, singapore, newyork, taipei } from './towers';
import { sydney, london, paris, hongkong } from './harbours';
import { seoul, rio, montreal, liuyang, rhine } from './festivals';
import { cebu, onesky } from './home';
import { best } from './best';
import { drones } from './drones';
import { golden } from './golden';
import { universe } from './universe';
import { hanabi, nagaoka } from './japan';

export const SHOWS: Record<ShowId, (s: Show) => void> = {
  nagaoka, hanabi, dubai, sydney, singapore, london, paris, hongkong, seoul, rio, montreal, liuyang, rhine, newyork, taipei, cebu, onesky, best, golden, drones, universe,
};
