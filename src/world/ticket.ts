import { FIREWORKS } from '../fireworks/catalog';
import { createRng } from '../engine/rng';
import { PATTERNS } from '../fireworks/patterns';
import type { DestId } from './score';
import type { EnvArt } from './pen';
import { SKYLINES } from './skylines';
import { paint } from './venue-paint';

/** Home has a real 3D skyline in the game, so only its label needs a drawing: two pylons, the stays, one sun. */
const cebuNear: EnvArt['near'] = (p) => {
  for (const x of [-22, 22]) {
    p.box(x, 0, 2, 34, 0.5); p.neon([x, 34, x, 40], 1.2); p.neon([x - 3, 37, x + 3, 37], 1.2);
    for (let i = 1; i <= 6; i++) for (const s of [-1, 1]) p.neon([x, 34 - i * 2, x + s * i * 3.4, 9], 0.45, 0.8);
  }
  p.box(0, 7, 128, 2, 0.4); p.neon([-64, 9, 64, 9], 0.8);
};

const cache = new Map<string, HTMLCanvasElement>();

/** Packaging art: the place's own skyline in two inks under its own burst. */
export function ticketArt(id: DestId, w = 380, h = 236): HTMLCanvasElement {
  const key = `${id}${w}`; const have = cache.get(key);
  const out = document.createElement('canvas'); out.width = w; out.height = h; out.setAttribute('aria-hidden', 'true');
  const g = out.getContext('2d'); if (!g) return out;
  if (have) { g.drawImage(have, 0, 0); return out; }
  const m = FIREWORKS.find((f) => f.id === id)!; const [a, b] = m.colors;
  const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#0a1030'); sky.addColorStop(0.62, '#131a45'); sky.addColorStop(0.63, a); sky.addColorStop(1, a);
  g.fillStyle = sky; g.fillRect(0, 0, w, h);
  // Burst
  const r = createRng(9); const n = 110; const cx = w * 0.5; const cy = h * 0.33; const s = h * 0.34;
  g.save(); g.lineCap = 'round'; g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) { const [x, y] = PATTERNS[m.thumb](i, n, r); g.strokeStyle = m.colors[i % 2]!; g.lineWidth = 2.4; g.beginPath(); g.moveTo(cx + x * s * 0.35, cy - y * s * 0.35); g.lineTo(cx + x * s, cy - y * s); g.stroke(); }
  g.restore();
  // Skyline: walls in night blue, every architectural light in the second ink.
  const near = id === 'cebu' ? cebuNear : (p: Parameters<EnvArt['near']>[0]): void => SKYLINES[id].near(p);
  const c = paint(near, w, Math.round(w / 2), 64, 64, 11); const q = c.getContext('2d');
  if (q) {
    const im = q.getImageData(0, 0, c.width, c.height); const d = im.data;
    const ink = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
    for (let i = 0; i < d.length; i += 4) { const k = Math.min(1, (d[i + 2]! / 255) * 1.3); const win = d[i + 1]! / 255; const wall = [14, 18, 48]; for (let j = 0; j < 3; j++) d[i + j] = wall[j]! + d[i]! * 0.09 + (ink[j]! - wall[j]!) * k + [235, 180, 90][j]! * win * 0.7; }
    q.putImageData(im, 0, 0);
    const k = 1.18; g.drawImage(c, (w - w * k) / 2, h * 0.86 - (w / 2) * k, w * k, (w / 2) * k);
  }
  g.fillStyle = '#0b1136'; g.fillRect(0, h * 0.86, w, h * 0.14);
  g.fillStyle = b; g.globalAlpha = 0.55; for (let i = 0; i < 26; i++) g.fillRect(r() * w, h * (0.88 + r() * 0.1), 8 + r() * 26, 1.6);
  g.globalAlpha = 1;
  const keep = document.createElement('canvas'); keep.width = w; keep.height = h; keep.getContext('2d')?.drawImage(out, 0, 0); cache.set(key, keep);
  return out;
}
export const flag = (cc: string): string => String.fromCodePoint(...[...cc.toUpperCase()].map((c) => 127397 + c.charCodeAt(0)));
