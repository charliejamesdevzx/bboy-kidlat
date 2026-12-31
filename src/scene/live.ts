import type { IUniform } from 'three';

/**
 * uCheer jumps in a single frame. The city uses this eased copy (uHype) so lamps swell and
 * people take off instead of snapping. One number per frame, shared by every scene material.
 */
const cache = new WeakMap<Record<string, IUniform>, { uHype: IUniform<number>; tick: () => void }>();

export function hype(u: Record<string, IUniform>): { uHype: IUniform<number>; tick: () => void } {
  let h = cache.get(u);
  if (!h) {
    const uHype = { value: 0 };
    let last = 0;
    // Safe to call from several draws (and the water's mirror pass): later calls see dt = 0.
    const tick = (): void => {
      const now = u.uReal!.value as number; const goal = u.uCheer!.value as number;
      const dt = Math.max(0, Math.min(0.1, now - last)); last = now;
      uHype.value += (goal - uHype.value) * (1 - Math.exp(-dt * (goal > uHype.value ? 7 : 3)));
    };
    cache.set(u, h = { uHype, tick });
  }
  return h;
}

/** The sky's colour and strength, as scene shaders read them. LIT is 0 at rest, so a quiet night looks as it always has. */
export const SKY_LIGHT = /* glsl */ `uniform vec3 uMood; uniform float uEnergy; uniform float uCalm;
#define LIT smoothstep(0.08, 0.9, uEnergy)
`;
