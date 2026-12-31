export interface Pt { x: number; y: number }
export type Shape = 'tap' | 'circle' | 'line' | 'bend';
export interface Read { shape: Shape; turn: number; length: number; chord: number; centre: Pt; radius: number }

/** Sums how far a path has turned, ignoring jitter shorter than `step`. Positive is clockwise on screen. */
export function turning(pts: readonly Pt[], step: number): number {
  let turn = 0; let last: number | null = null; let from = pts[0]!;
  for (const p of pts) {
    const dx = p.x - from.x; const dy = p.y - from.y;
    if (Math.hypot(dx, dy) < step) continue;
    const a = Math.atan2(dy, dx);
    if (last !== null) { let d = a - last; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; turn += d; }
    last = a; from = p;
  }
  return turn;
}

/** What a finished stroke meant. `size` is the shorter side of the screen, so it works the same on a phone and a wall. */
export function read(pts: readonly Pt[], size: number): Read {
  let length = 0; let cx = 0; let cy = 0;
  pts.forEach((p, i) => { if (i) length += Math.hypot(p.x - pts[i - 1]!.x, p.y - pts[i - 1]!.y); cx += p.x; cy += p.y; });
  const centre = { x: cx / pts.length, y: cy / pts.length }; const a = pts[0]!; const b = pts[pts.length - 1]!;
  const radius = pts.reduce((s, p) => s + Math.hypot(p.x - centre.x, p.y - centre.y), 0) / pts.length;
  const chord = Math.hypot(b.x - a.x, b.y - a.y); const turn = turning(pts, Math.max(5, size * 0.014));
  const shape: Shape = length < Math.max(12, size * 0.02) ? 'tap'
    : Math.abs(turn) > 4.7 && radius > size * 0.045 ? 'circle'
    : chord > size * 0.3 && chord / length > 0.94 ? 'line' : 'bend';
  return { shape, turn, length, chord, centre, radius };
}
