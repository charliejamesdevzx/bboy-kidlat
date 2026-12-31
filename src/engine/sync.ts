/** Keeps the fireworks on the music's clock. */

export interface Follow {
  /** Seconds the show should advance this frame. */
  step: number;
  /** Set when the sound is so far behind that it should jump to the picture instead. */
  seek: number | null;
}

/** Below this the ear and eye agree; corrections stay gentle. */
export const EASY = 0.12;
const MAX_NUDGE = 0.006;

/**
 * `dt` is the frame, `show` the show's time before it and `song` the music's time now (both in seconds from
 * the first beat). Small differences are eased away a few milliseconds a frame; a late picture catches up at
 * once; late sound (a phone that held audio back) is moved to the picture, because a show must never wait.
 */
export function follow(dt: number, show: number, song: number | null): Follow {
  if (song === null) return { step: dt, seek: null };
  const err = song - (show + dt);
  if (Math.abs(err) <= EASY) return { step: Math.max(0, dt + Math.max(-MAX_NUDGE, Math.min(MAX_NUDGE, err * 0.2))), seek: null };
  if (err > 0) return { step: dt + Math.min(err, 1), seek: null };
  // Up to the longest wireless delay the picture simply waits a moment.
  if (err > -0.45) return { step: dt * 0.5, seek: null };
  return { step: dt, seek: show + dt };
}
