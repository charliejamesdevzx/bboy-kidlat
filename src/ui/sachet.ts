import type { FireworkMeta } from '../fireworks/catalog';
import { createRng } from '../engine/rng';
import { PATTERNS } from '../fireworks/patterns';
import { h } from './dom';

/** Tiny burst portrait drawn from the firework's real launch pattern. */
export function thumb(m: Pick<FireworkMeta, 'thumb' | 'colors'>, px = 60): HTMLCanvasElement {
  const c = h('canvas', { width: px * 2, height: px * 2, 'aria-hidden': 'true' });
  const g = c.getContext('2d');
  if (!g) return c;
  const r = createRng(7); const n = 84; const s = px * 0.86;
  g.translate(px, px); g.lineCap = 'round'; g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const [x, y] = PATTERNS[m.thumb](i, n, r);
    g.strokeStyle = m.colors[i % 2]!; g.globalAlpha = 0.9; g.lineWidth = 2.6;
    g.beginPath(); g.moveTo(x * s * 0.72, -y * s * 0.72); g.lineTo(x * s, -y * s); g.stroke();
    g.fillStyle = '#fff'; g.globalAlpha = 0.7; g.beginPath(); g.arc(x * s, -y * s, 1.7, 0, 7); g.fill();
  }
  return c;
}

/** Fireworks are sold tingi, in sachets hanging from the store window. */
export function sachet(m: Pick<FireworkMeta, 'thumb' | 'colors' | 'short' | 'name' | 'line' | 'id'>, onPick: () => void): HTMLButtonElement {
  return h('button', { class: 'sachet', type: 'button', 'data-id': m.id, 'aria-pressed': 'false', 'aria-label': `${m.name}. ${m.line}`, style: `--a:${m.colors[0]};--b:${m.colors[1]}`, click: onPick },
    h('span', { class: 'sachet-face' }, thumb(m), h('span', { class: 'sachet-name' }, m.short)));
}
