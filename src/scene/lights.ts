import { Vector3, Vector4 } from 'three';
import { MAX_FLASHES } from '../engine/shaders';
import type { RGB } from '../engine/particle';

/**
 * Firework light thrown on the city. Total brightness is capped and new flashes
 * are eased and rate-limited, so a busy sky glows instead of strobing.
 */
export class FlashLights {
  readonly pos = Array.from({ length: MAX_FLASHES }, () => new Vector4(0, 0, 0, 0));
  readonly col = Array.from({ length: MAX_FLASHES }, () => new Vector3(0, 0, 0));
  readonly uniforms = { uFlashPos: { value: this.pos }, uFlashCol: { value: this.col } };
  /** 0..1 user-controlled flash strength. */
  strength = 1;
  private target = new Float32Array(MAX_FLASHES);
  private decay = new Float32Array(MAX_FLASHES).fill(2);
  private recent: number[] = [];

  add(x: number, y: number, z: number, color: RGB, power: number, decay: number, now: number): void {
    this.recent = this.recent.filter((t) => now - t < 1);
    // Beyond three strong flashes in a second, extra ones only add a gentle glow.
    const soften = this.recent.length >= 3 ? 0.25 : 1;
    if (power > 0.8) this.recent.push(now);
    let slot = 0;
    for (let i = 1; i < MAX_FLASHES; i++) if (this.pos[i]!.w + this.target[i]! < this.pos[slot]!.w + this.target[slot]!) slot = i;
    this.pos[slot]!.set(x, y, z, this.pos[slot]!.w * 0.4);
    this.col[slot]!.set(color[0], color[1], color[2]);
    this.target[slot] = Math.min(1.8, power) * this.strength * soften;
    this.decay[slot] = decay;
  }

  update(dt: number): void {
    let total = 0;
    for (let i = 0; i < MAX_FLASHES; i++) {
      this.target[i] = this.target[i]! * Math.exp(-this.decay[i]! * dt);
      const p = this.pos[i]!;
      p.w += (this.target[i]! - p.w) * Math.min(1, dt * 16);
      total += p.w;
    }
    const cap = 2.6;
    if (total > cap) for (const p of this.pos) p.w *= cap / total;
  }

  clear(): void { this.target.fill(0); for (const p of this.pos) p.w = 0; }
}
