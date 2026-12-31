/**
 * Skylines are painted once onto a canvas that is a map, not a picture:
 * alpha = where something is, green = lit windows, blue = architectural lighting
 * (the lines that change colour with the show), red = how light the wall is.
 * The renderer turns the map into light, so buildings can take part in the performance.
 * All coordinates are world units, x centred, y up from the waterline.
 */
export class Pen {
  constructor(readonly g: CanvasRenderingContext2D, readonly halfW: number, readonly height: number, readonly rng: () => number) {
    const c = g.canvas;
    g.setTransform(c.width / (2 * halfW), 0, 0, -c.height / height, c.width / 2, c.height);
    g.lineJoin = g.lineCap = 'round';
  }

  private wall(shade: number): string { return `rgb(${Math.round(shade * 255)},0,0)`; }
  /** Solid shape from points [x, y, x, y, ...]. `shade` 0..1. */
  solid(pts: readonly number[], shade = 0.3): void { this.trace(pts, true); this.g.fillStyle = this.wall(shade); this.g.fill(); }
  box(x: number, y: number, w: number, h: number, shade = 0.3): void { this.g.fillStyle = this.wall(shade); this.g.fillRect(x - w / 2, y, w, h); }
  disc(x: number, y: number, rx: number, ry = rx, shade = 0.3): void { const g = this.g; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, 7); g.fillStyle = this.wall(shade); g.fill(); }
  /** Unlit structural line (cables, trusses, masts). */
  strut(pts: readonly number[], width = 0.3, shade = 0.4): void { this.trace(pts, false); this.g.lineWidth = width; this.g.strokeStyle = this.wall(shade); this.g.stroke(); }
  /** Architectural light: glows in the show's colour. */
  neon(pts: readonly number[], width = 0.35, level = 1, close = false): void { this.trace(pts, close); this.g.lineWidth = width; this.g.strokeStyle = `rgb(60,0,${Math.round(level * 255)})`; this.g.stroke(); }
  neonArc(x: number, y: number, r: number, a0 = 0, a1 = Math.PI * 2, width = 0.35, level = 1): void { const g = this.g; g.beginPath(); g.arc(x, y, r, a0, a1); g.lineWidth = width; g.strokeStyle = `rgb(60,0,${Math.round(level * 255)})`; g.stroke(); }
  /** Grid of windows inside a box; `lit` is the share that is on. */
  windows(x: number, y: number, w: number, h: number, o: { sx?: number; sy?: number; size?: number; lit?: number } = {}): void {
    const { sx = 0.9, sy = 1.1, size = 0.42, lit = 0.5 } = o;
    for (let i = x - w / 2 + sx / 2; i < x + w / 2 - size / 2; i += sx) for (let j = y + sy / 2; j < y + h - size; j += sy) {
      if (this.rng() > lit) continue;
      this.g.fillStyle = `rgb(60,${Math.round(110 + this.rng() * 145)},0)`; this.g.fillRect(i - size / 2, j, size, size * 1.25);
    }
  }
  private trace(p: readonly number[], close: boolean): void { const g = this.g; g.beginPath(); g.moveTo(p[0]!, p[1]!); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i]!, p[i + 1]!); if (close) g.closePath(); }
}

export interface EnvArt {
  /** Landmark layer, same plane as the fireworks. Canvas spans x -64..64, y 0..64. Keep the landmark within |x| <= 40 so phones see it. */
  near(p: Pen): void;
  /** Distant skyline behind it. Canvas spans x -220..220, y 0..55. */
  far(p: Pen): void;
}
