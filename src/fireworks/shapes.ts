import { createRng } from '../engine/rng';

/** Points in a box one unit tall, centred on the origin, y up. */
export interface PointSet { pts: Float32Array; count: number; width: number; step: number }

type Draw = (c: CanvasRenderingContext2D, w: number, h: number) => void;
const cache = new Map<string, PointSet>();
const CACHE_LIMIT = 90;

function sample(key: string, w: number, h: number, count: number, draw: Draw): PointSet {
  const id = `${key}|${count}`;
  const hit = cache.get(id);
  if (hit) return hit;
  const cv = document.createElement('canvas');
  cv.width = Math.max(1, Math.ceil(w)); cv.height = h;
  const c = cv.getContext('2d', { willReadFrequently: true })!;
  c.fillStyle = c.strokeStyle = '#fff'; c.lineJoin = c.lineCap = 'round';
  draw(c, cv.width, h);
  const px = c.getImageData(0, 0, cv.width, h).data;
  let area = 0;
  for (let i = 3; i < px.length; i += 4) if (px[i]! > 120) area++;
  const step = Math.max(1, Math.sqrt(area / count));
  const rng = createRng(count);
  const out: number[] = [];
  let row = 0;
  for (let y = step / 2; y < h; y += step, row++) {
    for (let x = step / 2 + (row % 2 ? step / 2 : 0); x < cv.width; x += step) {
      const i = (Math.floor(y) * cv.width + Math.floor(x)) * 4 + 3;
      if (px[i]! > 120) out.push((x + (rng() - 0.5) * step * 0.25 - cv.width / 2) / h, (h / 2 - y - (rng() - 0.5) * step * 0.25) / h);
    }
  }
  const set = { pts: new Float32Array(out), count: out.length / 2, width: cv.width / h, step: step / h };
  if (cache.size >= CACHE_LIMIT) cache.delete(cache.keys().next().value!);
  cache.set(id, set);
  return set;
}

const FONT = 'Bungee, Impact, "Arial Black", sans-serif';

export function textPoints(text: string, count: number): PointSet {
  const lines = text.split('\n');
  const line = 150;
  const c = document.createElement('canvas').getContext('2d')!;
  c.font = `130px ${FONT}`;
  const w = Math.max(...lines.map((l) => c.measureText(l).width)) + 16;
  return sample(`t:${text}`, w, line * lines.length, count, (g, cw) => {
    g.font = `130px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    lines.forEach((l, i) => g.fillText(l, cw / 2, line * (i + 0.54)));
  });
}

/** 200x200 artwork, y down. `s` paths are stroked, `f` paths are filled. */
const ART = {
  heart: { s: ['M100 178 C20 118 8 78 24 48 C42 16 84 20 100 58 C116 20 158 16 176 48 C192 78 180 118 100 178Z'], lw: 9 },
  star: { s: ['M100 12 L122 74 L188 76 L136 116 L154 180 L100 142 L46 180 L64 116 L12 76 L78 74Z'], lw: 9 },
  bolt: { f: ['M118 6 L44 112 L92 112 L72 196 L158 80 L108 80Z'] },
  butterfly: { s: ['M100 60 C80 10 20 8 14 52 C10 88 50 104 96 104 C54 106 30 128 42 160 C56 190 92 160 100 116 C108 160 144 190 158 160 C170 128 146 106 104 104 C150 104 190 88 186 52 C180 8 120 10 100 60Z', 'M100 56 L100 150', 'M100 56 L82 26', 'M100 56 L118 26'], lw: 6 },
  pig: {
    s: ['M34 96 C36 66 66 54 104 56 C142 56 168 66 172 98 C174 124 158 138 146 140 L146 164 L130 164 L128 144 L76 144 L74 164 L58 164 L56 138 C46 134 40 126 36 118 L16 116 L16 98Z', 'M46 74 L42 52 L64 62', 'M172 92 C186 84 190 98 180 100 C172 102 176 86 190 84', 'M2 106 L16 106', 'M174 112 L198 112', 'M78 72 L96 128', 'M104 70 L122 128', 'M130 72 L146 122'],
    f: ['M52 86 a4 4 0 1 0 .1 0Z'], lw: 6,
  },
  bug: { s: ['M100 58 C140 58 148 94 146 124 C144 162 122 184 100 184 C78 184 56 162 54 124 C52 94 60 58 100 58Z', 'M100 60 L100 182', 'M74 58 C76 32 124 32 126 58', 'M84 36 L70 14', 'M116 36 L130 14', 'M56 96 L22 78', 'M54 124 L16 126', 'M60 154 L26 178', 'M144 96 L178 78', 'M146 124 L184 126', 'M140 154 L174 178'], f: ['M80 92 a8 8 0 1 0 .1 0Z', 'M122 104 a8 8 0 1 0 .1 0Z', 'M80 132 a8 8 0 1 0 .1 0Z', 'M120 144 a8 8 0 1 0 .1 0Z'], lw: 7 },
  plane: { f: ['M8 96 C20 84 40 84 70 86 L112 86 L70 24 L92 24 L146 86 L172 86 L186 58 L198 58 L192 98 L186 110 L146 110 L92 166 L74 166 L108 110 L40 110 C20 110 6 106 8 96Z'] },
  box: { s: ['M24 60 L176 60 L176 176 L24 176Z', 'M24 60 L46 30 L154 30 L176 60', 'M100 30 L100 176', 'M24 104 L176 104'], lw: 8 },
  check: { s: ['M24 108 L78 160 L178 44'], lw: 26 },
  // A b-boy frozen on one hand.
  bboy: { f: ['M70 142 a17 17 0 1 0 .1 0Z'], s: ['M96 190 L104 132', 'M104 132 L122 92', 'M104 132 L72 118 L44 140', 'M122 92 L82 62 L40 74', 'M122 92 L158 66 L150 18', 'M40 74 L26 62', 'M150 18 L170 12'], lw: 17 },
  phoenix: {
    s: ['M100 70 C90 88 91 108 100 128 C109 108 110 88 100 70Z', 'M99 72 C93 56 97 40 110 40 L124 46 L111 50 C106 56 105 62 105 70', 'M106 40 L98 24', 'M110 40 L110 22',
      'M106 86 Q145 13 198 6', 'M94 86 Q55 13 2 6', 'M106 86 Q146 36 199 32', 'M94 86 Q54 36 1 32',
      'M106 86 Q142 57 192 56', 'M94 86 Q58 57 8 56', 'M106 86 Q136 75 180 76', 'M94 86 Q64 75 20 76',
      'M106 86 Q128 81 163 92', 'M94 86 Q72 81 37 92', 'M106 86 Q118 80 143 102', 'M94 86 Q82 80 57 102',
      'M100 126 C102 150 94 176 72 198', 'M100 126 C100 152 108 178 128 198', 'M100 126 C99 156 101 176 100 198'], lw: 5,
  },
  eiffel: {
    s: ['M97 14 C95 74 84 134 56 196', 'M103 14 C105 74 116 134 144 196', 'M76 196 C80 172 90 164 100 164 C110 164 120 172 124 196', 'M56 196 L76 196', 'M124 196 L144 196', 'M70 156 L130 156', 'M72 150 L128 150', 'M84 112 L116 112', 'M85 107 L115 107', 'M94 40 L106 40',
      'M73 148 L112 114', 'M127 148 L88 114', 'M86 105 L108 82', 'M114 105 L92 82', 'M92 80 L106 60', 'M108 80 L94 60', 'M62 194 L88 160', 'M138 194 L112 160', 'M100 14 L100 2'], lw: 3.4,
  },
  bowl: { s: ['M18 104 C20 160 56 184 100 184 C144 184 180 160 182 104Z', 'M34 100 C44 56 74 34 100 34 C126 34 156 56 166 100'], lw: 8 },
  dragonHead: {
    s: ['M10 104 C30 66 58 58 88 62 L112 40 L124 62 C150 62 172 74 192 88 L186 104 L142 108 L176 122 L166 136 L118 132 C88 152 44 150 10 136', 'M88 62 C74 38 48 26 20 28', 'M104 56 C96 28 74 10 50 6', 'M44 78 L22 56', 'M40 144 L22 166', 'M70 148 L60 174', 'M150 106 L154 116', 'M166 102 L168 112'],
    f: ['M120 76 a9 9 0 1 0 .1 0Z', 'M178 84 a4 4 0 1 0 .1 0Z'], lw: 6,
  },
} satisfies Record<string, { s?: string[]; f?: string[]; lw?: number }>;

export type ShapeName = keyof typeof ART;

export function shapePoints(name: ShapeName, count: number): PointSet {
  const art: { s?: string[]; f?: string[]; lw?: number } = ART[name];
  return sample(`s:${name}`, 200, 200, count, (c) => {
    c.lineWidth = art.lw ?? 8;
    for (const d of art.s ?? []) c.stroke(new Path2D(d));
    for (const d of art.f ?? []) c.fill(new Path2D(d));
  });
}
