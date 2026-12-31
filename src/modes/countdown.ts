/** Midnight, 1 January 2027 in the Philippines (UTC+8, no daylight saving). */
export const NEW_YEAR_PH = Date.UTC(2026, 11, 31, 16, 0, 0);
/** Midnight, 1 January 2027 wherever the player is. */
export const newYearLocal = (): number => new Date(2027, 0, 1, 0, 0, 0).getTime();

export interface Left { done: boolean; days: number; h: number; m: number; s: number; total: number }

export function timeLeft(target: number, now: number): Left {
  const ms = target - now;
  if (ms <= 0) return { done: true, days: 0, h: 0, m: 0, s: 0, total: 0 };
  const t = Math.ceil(ms / 1000);
  return { done: false, days: Math.floor(t / 86400), h: Math.floor(t / 3600) % 24, m: Math.floor(t / 60) % 60, s: t % 60, total: t };
}

const two = (n: number): string => String(n).padStart(2, '0');
export const clockText = (l: Left): string => `${l.days ? `${l.days}d ` : ''}${two(l.h)}:${two(l.m)}:${two(l.s)}`;
