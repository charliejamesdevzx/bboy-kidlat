import { KIND, type RGB, type Style, type Vec3 } from '../engine/particle';
import { pick } from '../engine/rng';
import { C, hue, mix, scale } from './palette';
import { PATTERN_NAMES } from './patterns';
import { shapePoints, textPoints } from './shapes';
import { v3, type Fx } from './fx';

export type Effect = (fx: Fx, p: Vec3) => void;

/* Reusable looks */
const petal = (a: RGB, b: RGB, o: Partial<Style> = {}): Style => ({ life: 2.5, lifeVar: 0.18, size: 0.5, a, b, trail: 0.42, drag: 1.5, gravity: 3.2, hold: 0.25, ...o });
const willow = (a: RGB, o: Partial<Style> = {}): Style => ({ life: 4.2, lifeVar: 0.25, size: 0.42, a, b: C.ember, trail: 1.05, drag: 1.0, gravity: 4.6, hold: 0.3, twinkle: 0.55, ...o });
const glyph = (a: RGB, o: Partial<Style> = {}): Style => ({ life: 2.7, lifeVar: 0.1, size: 1, a: scale(a, 0.62), b: scale(a, 0.42), drag: 6, gravity: 5, hold: 1.7, twinkle: 0.18, ...o });
const glit = (a: RGB, o: Partial<Style> = {}): Style => ({ life: 2.8, lifeVar: 0.4, size: 0.55, a, b: C.gold, drag: 1.4, gravity: 2.6, twinkle: 1, kind: KIND.spark, ...o });
const off = (p: Vec3, x: number, y: number, z = 0): Vec3 => v3(p.x + x, p.y + y, p.z + z);

const kidlat: Effect = (fx, p) => {
  const k = fx.k;
  fx.audio.signature('kidlat', fx.pan(p));
  const sky = Math.max(p.y + 26 * k, fx.topY + 14);
  for (const [dx, t] of [[-26, 0], [24, 0.1], [2, 0.2]] as const) fx.after(t, () => fx.bolt(v3(p.x + dx * k, sky), p, C.ice, 0.7, 0.55));
  fx.after(0.24, () => {
    fx.boom(p, 'thunder', 1.6, C.ice, 1.3);
    fx.shockwave(p, 34, C.blue);
    fx.shockwave(p, 25, C.ice, 0.32);
    fx.burst(p, 'chrysanthemum', 24, 420, petal(C.ice, C.blue, { life: 2.9, trail: 0.5, size: 0.55 }));
    fx.shape(p, 'bolt', 23, 560, glyph(C.gold, { life: 3.2, size: 0.42, hold: 2.1 }));
  });
  fx.after(0.75, () => {
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.3;
      fx.bolt(off(p, Math.cos(a) * 11 * k, Math.sin(a) * 11 * k), off(p, Math.cos(a) * 29 * k, Math.sin(a) * 29 * k), C.blue, 0.42, 0.6, 1);
    }
  });
  fx.after(1.35, () => {
    fx.boom(p, 'heavy', 1.3, C.gold);
    fx.burst(p, 'willow', 33, 300, willow(C.gold));
    fx.crackle(p, 24, 120, C.white);
  });
};

const opus: Effect = (fx, p) => {
  const k = fx.k;
  const msg = 'TOKEN\nLIMIT';
  fx.boom(p, 'digital', 0.6, C.purple, 0.4);
  const h = fx.text(p, msg, 9, glyph(C.purple, { life: 1.5, hold: 1.4, kind: KIND.square, twinkle: 0 }));
  fx.after(0.15, () => fx.audio.signature('opus', fx.pan(p)));
  // Tokens drain inwards...
  fx.animate(0.9, 60, () => {
    const a = fx.r(0, Math.PI * 2);
    const l = fx.r(22, 34) * k;
    fx.host.emit(p.x + Math.cos(a) * l, p.y + Math.sin(a) * l, p.z, -Math.cos(a) * l * 1.6, -Math.sin(a) * l * 1.6, 0, { life: 0.6, size: 0.34, a: C.gold, trail: 0.12, drag: 0.6, kind: KIND.square });
  });
  fx.after(1.15, () => {
    fx.boom(p, 'heavy', 1.9, C.purple, 1.4);
    fx.host.glitch(0.7, 0.4);
    fx.shatter(p, textPoints(msg, Math.round(Math.min(1500, msg.length * 74 * Math.max(0.62, fx.host.density)))), h, 34, { life: 2.2, lifeVar: 0.3, size: 0.42, a: C.purple, b: C.pink, drag: 0.9, gravity: 5, kind: KIND.square, trail: 0.1 });
    fx.shockwave(p, 38, C.gold);
    // A twelve-ray starburst.
    fx.burst(p, (i, n, r) => { const ray = i % 12; const t = Math.floor(i / 12) / (n / 12); const a = (ray / 12) * 6.283 + (r() - 0.5) * 0.05; const l = (0.35 + 0.65 * t) * (ray % 2 ? 0.72 : 1); return [Math.cos(a) * l, Math.sin(a) * l, 0]; },
      30, 380, (i) => petal(i % 12 % 2 ? C.gold : C.purple, i % 12 % 2 ? C.amber : C.pink, { life: 2.6, gravity: 1, trail: 0.5 }));
    fx.say('Context window has left the chat.');
  });
  // ...and what is left becomes a digital constellation.
  fx.after(2.2, () => {
    const nodes: Vec3[] = [];
    for (let i = 0; i < 26; i++) { const a = i * 2.4; const l = Math.sqrt((i + 1) / 26) * 34 * k; nodes.push(off(p, Math.cos(a) * l * 1.15, Math.sin(a) * l * 0.75)); }
    nodes.forEach((n, i) => fx.after(i * 0.03, () => {
      fx.host.emit(n.x, n.y, n.z, 0, 0, 0, { life: 3.4, size: 1.5, a: i % 3 ? C.purple : C.gold, kind: KIND.spark, twinkle: 0.4 });
      nodes.slice(0, i).map((m) => ({ m, d: Math.hypot(m.x - n.x, m.y - n.y) })).sort((a, b) => a.d - b.d).slice(0, 2)
        .forEach(({ m }) => fx.line(n, m, { life: 3, size: 0.15, a: scale(C.purple, 0.6), b: scale(C.gold, 0.4) }));
    }));
    fx.audio.boom('chime', 1, fx.pan(p));
  });
};

const sonnet: Effect = (fx, p) => {
  fx.audio.signature('sonnet', fx.pan(p));
  const n = 14;
  const span = Math.min(fx.halfW * 0.82, 50);
  const spots: Vec3[] = [];
  for (let i = 0; i < n; i++) spots.push(v3(-span + (2 * span * i) / (n - 1), p.y + Math.sin(i * 0.9) * 9 * fx.k));
  spots.forEach((q, i) => fx.after(i * 0.085, () => {
    if (i % 3 === 0) fx.boom(q, 'pop', 0.4, C.cyan, 0.2);
    fx.burst(q, 'ring', 6.5, 34, { life: 1.1, size: 0.4, a: i % 2 ? C.amber : C.cyan, b: C.white, trail: 0.12, drag: 3 });
    fx.burst(q, 'star', 3.2, 30, { life: 1.1, size: 0.3, a: C.white, drag: 4 });
  }));
  fx.after(1.5, () => {
    fx.boom(p, 'ring', 1.3, C.cyan);
    spots.forEach((q, i) => { if (i % 2 === 0) fx.burst(q, 'crossette', 13, 60, petal(i % 4 ? C.amber : C.cyan, C.blue, { life: 1.9, drag: 2.2, trail: 0.3 })); });
    fx.shockwave(p, 40, C.amber, 0.5);
  });
};

const HOORAYS = ['HALA!', 'AGOY!', 'KUSOG KAAYO!', 'BAI!', 'LAMIA!', 'SUS!', 'GRABEHA!'];
const bisaya: Effect = (fx, p) => {
  fx.audio.signature('bisaya', fx.pan(p));
  const h0 = fx.rng();
  const spots = [p, off(p, -34 * fx.k, 6 * fx.k), off(p, 34 * fx.k, 4 * fx.k), off(p, -19 * fx.k, -15 * fx.k), off(p, 20 * fx.k, -14 * fx.k)];
  spots.forEach((q, i) => fx.after(i * 0.2, () => {
    fx.boom(q, i ? 'peony' : 'heavy', i ? 0.8 : 1.6, hue(h0 + i * 0.2));
    fx.burst(q, i ? 'chrysanthemum' : 'corona', i ? 15 : 31, i ? 130 : 420, (j) => petal(hue(h0 + i * 0.2 + (j % 3) * 0.08), hue(h0 + i * 0.2 + 0.35), { trail: 0.4 }));
    if (i % 2) fx.burst(q, 'saturn', 11, 70, glit(C.gold));
  }));
  fx.after(0.85, () => fx.text(off(p, 0, 2), pick(fx.rng, HOORAYS), 13, (x) => glyph(mix(hue(x * 0.8, 1.5), C.white, 0.45), { life: 3.1, hold: 2.1 })));
  fx.after(1.7, () => fx.crackle(p, 30, 160, C.gold));
};

const pambansang: Effect = (fx, p) => {
  const k = fx.k;
  fx.audio.signature('pambansang', 0);
  // Blue above, red below, sweeping out from the hoist.
  const w = Math.min(fx.halfW * 0.9, 50 * k + 6);
  for (const [sgn, col] of [[1, C.blue], [-1, C.red]] as const) {
    const n = fx.count(330);
    for (let i = 0; i < n; i++) {
      const a = sgn * (0.02 + fx.rng() * 0.62);
      const l = w * (0.55 + fx.rng() * 0.95);
      const d = 1.5;
      fx.host.emit(p.x - w * 0.62, p.y, p.z, Math.cos(a) * l * d, Math.sin(a) * l * d, fx.r(-9, 9), petal(col, col, { life: 3.6, trail: 0.6, gravity: 1.6, hold: 1.4 }));
    }
  }
  fx.boom(p, 'heavy', 1.6, C.blue);
  fx.after(0.35, () => { fx.boom(off(p, 6, -4), 'peony', 1.2, C.red); });
  fx.after(0.7, () => {
    const c = off(p, -w * 0.32, 0);
    fx.burst(c, 'sun', 15, 420, { life: 3.4, lifeVar: 0.1, size: 0.6, a: C.gold, b: C.amber, drag: 4.5, gravity: 4, hold: 2.4, twinkle: 0.3, trail: 0.12 });
    fx.audio.boom('chime', 1.2, 0);
    for (const [x, y] of [[-w * 0.62, 17], [-w * 0.62, -17], [w * 0.10, 0]] as const) {
      const s = off(p, x, y * k);
      fx.shape(s, 'star', 8, 150, glyph(C.gold, { size: 0.42, life: 3.2, hold: 2.3 }));
    }
  });
  fx.after(2.3, () => { fx.boom(p, 'willow', 1.3, C.gold); fx.burst(p, 'willow', 36, 260, willow(C.white)); });
};

const dragon: Effect = (fx, p) => {
  const k = Math.max(0.62, fx.k);
  const W = fx.halfW;
  const T = 6.4;
  fx.audio.signature('dragon', -0.8);
  const y0 = Math.min(p.y, fx.topY - 12 * k);
  const path = (t: number): Vec3 => { const u = t / T; return v3(-W * 1.25 + u * W * 2.15, y0 + Math.sin(t * 1.75) * 9 * k + Math.sin(t * 0.8 + 1) * 3 * k, -30 + Math.cos(t * 1.3) * 6); };
  const head = shapePoints('dragonHead', fx.count(300));
  const size = 17 * k;
  const len = Math.min(2.7, (W * 1.35) / ((W * 2.15) / T));
  fx.animate(T, 30, (t) => {
    const c = path(t);
    const n = path(t + 0.05);
    const a = Math.atan2(n.y - c.y, n.x - c.x) * 0.8;
    const cs = Math.cos(a); const sn = Math.sin(a);
    for (let i = 0; i < head.count; i++) {
      const x = head.pts[i * 2]! * size; const y = head.pts[i * 2 + 1]! * size;
      fx.host.emit(c.x + x * cs - y * sn, c.y + x * sn + y * cs, c.z, 0, 0, 0, { life: 0.085, size: 0.36, a: y > size * 0.12 ? C.red : C.gold, drag: 1 });
    }
    // Body: a tube of scales with a mane, following the head's exact path.
    const seg = Math.round(74 * Math.max(0.6, fx.host.density));
    for (let j = 1; j < seg; j++) {
      const u = j / seg;
      const tt = t - 0.14 - u * len;
      const b = path(tt); const b2 = path(tt + 0.04);
      const l = Math.hypot(b2.x - b.x, b2.y - b.y) || 1;
      const nx = -(b2.y - b.y) / l; const ny = (b2.x - b.x) / l;
      const r = 3.7 * k * (1 - u) ** 0.55 * Math.min(1, 0.62 + u * 3);
      const band = Math.sin(j * 1.25 - t * 5);
      for (let q = -2; q <= 2; q++) {
        const f = q / 2;
        const col = q === 2 ? C.red : q === -2 ? C.amber : mix(C.gold, C.green, band * 0.5 + 0.5);
        fx.host.emit(b.x + nx * r * f, b.y + ny * r * f, b.z, 0, 0, 0, { life: 0.085, size: 0.42 * (1 - u * 0.5), a: scale(col, 0.8), drag: 1 });
      }
      if (j % 4 === 0) fx.line(v3(b.x + nx * r, b.y + ny * r, b.z), v3(b.x + nx * r * 1.9 - ny * -1.4, b.y + ny * r * 1.9 - nx * 1.4, b.z), { life: 0.085, size: 0.3, a: C.amber });
      if (j % 9 === 0 && fx.rng() < 0.5) fx.host.emit(b.x, b.y, b.z, fx.r(-2, 2), fx.r(-4, 0), 0, { life: 1.4, size: 0.3, a: C.gold, b: C.ember, gravity: 4, twinkle: 0.9, trail: 0.15 });
    }
    // Fire breath
    if (t > 2.2) for (let i = 0; i < fx.count(16); i++) {
      const sp = fx.r(24, 52) * k; const aa = a - 0.12 + fx.r(-0.2, 0.2);
      fx.host.emit(c.x + size * 0.46 * cs, c.y + size * 0.46 * sn - 0.5, c.z, Math.cos(aa) * sp, Math.sin(aa) * sp, 0, { life: 0.8, lifeVar: 0.4, size: 0.5, a: scale(C.amber, 0.5), b: C.red, trail: 0.13, drag: 2.2, gravity: -5 });
    }
    if (Math.round(t * 30) % 14 === 0) fx.host.flash(c, C.amber, 0.45, 2);
  });
  fx.after(2.2, () => fx.audio.boom('willow', 1.1, 0));
  fx.after(T - 0.2, () => { const e = v3(W * 0.62, y0); fx.boom(e, 'heavy', 1.6, C.red); fx.burst(e, 'chrysanthemum', 26, 340, petal(C.gold, C.red)); fx.crackle(e, 20, 120, C.gold); });
};

const breaker: Effect = (fx, p) => {
  const k = fx.k;
  const W = fx.halfW;
  fx.audio.signature('breaker', 0);
  const c = v3(0, Math.max(p.y, 38));
  // Everything is pulled in first.
  fx.animate(1.1, 60, (_t, u) => {
    for (let i = 0; i < 3; i++) { const a = fx.r(0, 6.28); const l = (44 - u * 14) * k; fx.host.emit(c.x + Math.cos(a) * l, c.y + Math.sin(a) * l * 0.7, c.z, -Math.cos(a) * l * 1.5, -Math.sin(a) * l * 1.05, 0, { life: 0.7, size: 0.4, a: hue(a / 6.28), b: C.white, trail: 0.2, drag: 0.4, spin: 0.8 }); }
  });
  fx.after(1.25, () => {
    fx.boom(c, 'thunder', 2, C.white, 1.5);
    fx.shockwave(c, 58, C.gold); fx.shockwave(c, 44, C.pink, 0.35); fx.shockwave(c, 32, C.cyan, 0.7);
    fx.burst(c, 'corona', 46, 640, (i) => petal(hue(i * 0.002 + 0.5), C.gold, { life: 3.2, size: 0.6, trail: 0.55 }));
    fx.text(c, '2027', 25, (x) => glyph(mix(C.gold, C.white, x), { life: 4.4, hold: 3.4, a: scale(mix(C.gold, C.white, x), 0.95) }), { n: 900 });
  });
  for (let i = 0; i < 5; i++) fx.after(2.3 + i * 0.32, () => {
    const q = v3(W * (-0.8 + 0.4 * i), 26 + (i % 2) * 10);
    fx.boom(q, 'peony', 1.0, hue(i * 0.2)); fx.burst(q, i % 2 ? 'galaxy' : 'saturn', 16, 180, (j) => petal(hue(i * 0.2 + (j % 2) * 0.12), C.white, { spin: i % 2 ? 0.6 : 0 }));
  });
  fx.after(4.6, () => { for (const s of [-1, 1]) for (let i = 0; i < 4; i++) fx.bolt(v3(s * W * (0.25 + i * 0.22), fx.topY + 16), v3(s * W * (0.2 + i * 0.2), 9), C.ice, 0.5, 0.5, 1); fx.boom(c, 'thunder', 1.6, C.blue, 0.6); });
  fx.after(5.3, () => {
    for (let i = 0; i < 9; i++) { const x = W * (-0.95 + (1.9 * i) / 8); fx.burst(v3(x, 3), 'palm', 26, 70, willow(i % 2 ? C.gold : C.silver, { life: 3.4 })); }
    fx.boom(v3(0, 10), 'heavy', 1.8, C.gold);
  });
  fx.after(6.6, () => { fx.boom(c, 'willow', 2, C.gold, 1.4); fx.burst(c, 'willow', 58, 700, willow(C.gold, { life: 5.6, trail: 1.3 })); fx.crackle(c, 46, 240, C.white); });
};

const marites: Effect = (fx, p) => {
  const k = fx.k;
  fx.audio.signature('marites', fx.pan(p));
  const W = fx.halfW * 0.9;
  const words = ['PSST!', 'UY!', 'HA?!', 'TALAGA?', 'NAKU!', 'SECRET LANG HA'];
  let said = 0;
  const node = (q: Vec3, depth: number, h: number): void => {
    fx.boom(q, 'pop', 0.75 - depth * 0.12, hue(h), 0.3);
    fx.burst(q, 'chrysanthemum', 9 - depth * 1.3, 80 - depth * 12, petal(hue(h), C.gold, { life: 1.7, trail: 0.22, drag: 2.4 }));
    if (depth < 3 && said < words.length && (depth < 2 || fx.rng() < 0.4)) fx.text(q, words[said++]!, 5.5, glyph(C.white, { life: 1.5, hold: 1 }));
    if (depth >= 3) return;
    const kids = depth === 0 ? 4 : 3;
    for (let i = 0; i < kids; i++) {
      const a = (i / kids) * 6.28 + fx.r(-0.4, 0.4) + depth;
      const l = fx.r(14, 23) * k;
      const to = v3(Math.max(-W, Math.min(W, q.x + Math.cos(a) * l * 1.5)), Math.max(17, Math.min(fx.topY, q.y + Math.sin(a) * l * 0.8)));
      const dur = fx.r(0.45, 0.7);
      fx.host.emit(q.x, q.y, q.z, (to.x - q.x) / dur, (to.y - q.y) / dur, 0, { life: dur * 1.15, size: 0.6, a: hue(h + 0.12), b: C.gold, trail: 0.3, drag: 0 });
      fx.after(dur, () => node(to, depth + 1, h + 0.13 + i * 0.03));
    }
  };
  node(p, 0, 0.86);
};

const sahod: Effect = (fx, p) => {
  const k = fx.k;
  fx.audio.signature('sahod', fx.pan(p));
  fx.boom(p, 'chime', 1.1, C.gold, 0.5);
  fx.burst(p, 'ring', 21, 130, glit(C.gold, { life: 1.8 }));
  const h = fx.text(p, '₱30,000', 14, glyph(C.green, { life: 1.7, hold: 1.6, twinkle: 0 }));
  // Bills leave one by one, each with somewhere to be.
  const bills = ['KURYENTE', 'TUBIG', 'WIFI', 'UTANG', 'SHOPEE', 'MILK TEA'];
  bills.forEach((b, i) => fx.after(1.35 + i * 0.27, () => {
    const s = i % 2 ? 1 : -1;
    const q = off(p, s * (9 + (i % 3) * 7) * k, (12 - i * 5) * k);
    fx.text(q, b, 4.4, glyph(C.red, { life: 1.1, hold: 0.6 }), { inPlace: true, drift: v3(s * 16, 3, 0) });
    fx.audio.boom('pop', 0.35, s * 0.4);
  }));
  fx.after(1.55, () => {
    const set = textPoints('₱30,000', Math.round(Math.min(1500, 7 * 74 * Math.max(0.62, fx.host.density))));
    for (let i = 0; i < set.count; i++) fx.host.emit(p.x + set.pts[i * 2]! * h, p.y + set.pts[i * 2 + 1]! * h, p.z, fx.r(3, 26), fx.r(2, 14), 0,
      { life: 1.7, lifeVar: 0.5, size: 0.34, a: scale(C.green, 0.7), b: C.ember, drag: 0.7, gravity: 6, turb: 2, trail: 0.12 }, (set.pts[i * 2]! / set.width + 0.5) * 1.1);
  });
  fx.after(3.4, () => { fx.text(p, '₱0.00', 9, glyph(C.silver, { life: 2, hold: 1.2 })); fx.boom(p, 'soft', 0.4, C.silver, 0.2); });
};

const tita: Effect = (fx, p) => {
  const k = fx.k;
  const W = fx.halfW;
  fx.audio.signature('tita', fx.pan(p));
  for (let i = 0; i < 9; i++) fx.after(i * 0.17, () => {
    const q = v3(Math.max(-W * 0.85, Math.min(W * 0.85, p.x + Math.sin(i * 2.4) * (8 + i * 4) * k)), p.y + Math.cos(i * 1.9) * 13 * k);
    if (i % 2 === 0) fx.boom(q, 'pop', 0.5, C.purple, 0.2);
    fx.text(q, '?', i === 0 ? 20 : fx.r(7, 14), glyph(i % 2 ? C.pink : C.purple, { life: 1.9, hold: 1 }));
  });
  fx.after(1.95, () => {
    fx.boom(p, 'peony', 1.4, C.pink);
    fx.burst(p, 'corona', 34, 280, petal(C.pink, C.purple));
    fx.text(p, 'MAY JOWA\nKA NA BA?', 11, glyph(C.white, { life: 3, hold: 2 }));
  });
  fx.after(4.2, () => { fx.text(off(p, 0, -4 * k), 'TUMATABA KA YATA', 5.5, glyph(C.pink, { life: 1.8, hold: 1.1 })); });
};

const lechon: Effect = (fx, p) => {
  const k = fx.k;
  fx.audio.signature('lechon', fx.pan(p));
  fx.boom(p, 'heavy', 1.2, C.amber);
  const h = fx.shape(p, 'pig', 34, 900, (_x, y) => glyph(mix(C.red, C.gold, y * 0.75 + 0.1), { life: 4.4, hold: 3.6, size: 0.42, twinkle: 0.25 }));
  fx.after(0.35, () => fx.animate(3.3, 34, () => {
    // Coals below, oil popping above.
    for (let i = 0; i < 4; i++) fx.host.emit(p.x + fx.r(-0.36, 0.36) * h, p.y - h * 0.44, p.z + 1, fx.r(-1, 1), fx.r(3, 10), 0, { life: 0.9, lifeVar: 0.5, size: 0.85, a: C.amber, b: C.red, drag: 0.8, gravity: -3, turb: 0.8 });
    if (fx.rng() < 0.4) fx.host.emit(p.x + fx.r(-0.35, 0.35) * h, p.y + fx.r(-0.12, 0.2) * h, p.z + 1, fx.r(-9, 9), fx.r(4, 12), 0, { life: 0.8, size: 0.6, a: C.gold, kind: KIND.spark, gravity: 16 });
  }));
  fx.after(2.0, () => fx.text(off(p, 0, 20 * k), 'LAMI KAAYO!', 6, glyph(C.gold, { life: 2.4, hold: 1.6 })));
  fx.after(3.9, () => { fx.boom(p, 'crackle', 1.3, C.gold); fx.burst(p, 'chrysanthemum', 24, 260, glit(C.gold)); });
};

const utang: Effect = (fx, p) => {
  const k = fx.k;
  fx.audio.signature('utang', fx.pan(p));
  const rx = Math.min(fx.halfW * 0.66, 34 * k);
  const debtor = textPoints('₱', fx.count(130));
  const chaser = textPoints('BAYAD!', Math.round(300 * Math.max(0.7, fx.host.density)));
  const at = (t: number): Vec3 => off(p, Math.cos(t * 2.1) * rx, Math.sin(t * 4.2) * 9 * k);
  const stamp = (set: typeof debtor, c: Vec3, h: number, col: RGB): void => {
    const s = set.step * h * 0.6;
    for (let i = 0; i < set.count; i++) fx.host.emit(c.x + set.pts[i * 2]! * h, c.y + set.pts[i * 2 + 1]! * h, c.z, 0, 0, 0, { life: 0.09, size: Math.max(0.2, s), a: scale(col, 0.42), drag: 1 });
  };
  fx.animate(4.2, 28, (t) => {
    const s = 1 + 0.12 * Math.sin(t * 22);
    const a = at(t);
    stamp(debtor, a, 9 * k * s, C.green);
    fx.host.emit(a.x, a.y - 3 * k, a.z, fx.r(-3, 3), fx.r(-2, 2), 0, { life: 0.8, size: 0.5, a: C.gold, kind: KIND.spark, gravity: 5 });
    stamp(chaser, at(t - 0.62), 6 * k, C.red);
  });
  fx.after(4.2, () => {
    const q = at(4.2);
    fx.boom(q, 'pop', 0.9, C.green, 1.4);
    fx.burst(q, 'chrysanthemum', 15, 140, petal(C.green, C.gold, { life: 1.6 }));
    fx.after(0.35, () => fx.text(p, 'SEEN', 9, glyph(C.silver, { life: 2.2, hold: 1.4 })));
  });
};

const judgemental: Effect = (fx, p) => {
  fx.audio.signature('judgemental', fx.pan(p));
  const all = PATTERN_NAMES.filter((n) => n !== 'pixel');
  for (let i = 0; i < 4; i++) fx.after(i * 0.38, () => {
    const q = i ? off(p, fx.r(-20, 20) * fx.k, fx.r(-9, 9) * fx.k) : p;
    const h0 = fx.rng(); const dir = pick(fx.rng, [-1, 1]);
    fx.boom(q, pick(fx.rng, ['peony', 'ring', 'willow', 'digital'] as const), 1.1, hue(h0));
    fx.burst(q, pick(fx.rng, all), fx.r(17, 29), 340, (j, n) => petal(hue(h0 + j / n), hue(h0 + j / n + 0.3), { spin: dir * fx.r(0, 0.7), trail: 0.4 }), fx.r(-0.4, 0.4));
  });
};

const balikbayan: Effect = (fx, p) => {
  const k = Math.max(0.65, fx.k);
  const W = fx.halfW;
  fx.audio.signature('balikbayan', -0.8);
  const T = 4.6;
  const y = Math.min(fx.topY - 4, p.y + 9 * k);
  const plane = shapePoints('plane', fx.count(330));
  const at = (t: number): Vec3 => v3(-W * 1.2 + (t / T) * W * 2.5, y + Math.sin(t) * 2);
  fx.animate(T, 30, (t) => {
    const c = at(t); const h = 19 * k;
    for (let i = 0; i < plane.count; i++) fx.host.emit(c.x + plane.pts[i * 2]! * h, c.y + plane.pts[i * 2 + 1]! * h, c.z, 0, 0, 0, { life: 0.085, size: 0.36, a: plane.pts[i * 2 + 1]! > 0.06 ? C.ice : C.silver, drag: 1 });
    for (let i = 0; i < 3; i++) fx.host.emit(c.x - h * 0.48, c.y + fx.r(-0.6, 0.6), c.z, fx.r(-6, 0), fx.r(-1, 1), 0, { life: 1.9, lifeVar: 0.4, size: 0.4, a: pick(fx.rng, [C.blue, C.red, C.gold]), b: C.ember, gravity: 1.5, twinkle: 0.8, trail: 0.2 });
  });
  for (let i = 0; i < 4; i++) fx.after(1.0 + i * 0.75, () => {
    const c = at(1.0 + i * 0.75);
    const fall = 1.0;
    fx.shape(v3(c.x, c.y - 6 * k), 'box', 8 * k, 170, { life: fall, size: 0.34, a: C.amber, b: C.gold, drag: 0, gravity: 0 }, { inPlace: true, drift: v3(4, -13 * k, 0) });
    fx.after(fall, () => {
      const q = v3(c.x + 4, c.y - 6 * k - 13 * k);
      fx.boom(q, 'peony', 0.95, hue(i * 0.22 + 0.05));
      fx.burst(q, i % 2 ? 'palm' : 'chrysanthemum', 16, 190, petal(hue(i * 0.22 + 0.05), C.gold));
      fx.text(q, ['SPAM', 'TSOKOLATE', 'SABON', 'MISS U'][i]!, 5, glyph(C.white, { life: 1.7, hold: 1 }));
    });
  });
};

const sanaall: Effect = (fx, p) => {
  const k = fx.k;
  fx.audio.signature('sanaall', fx.pan(p));
  fx.boom(p, 'peony', 1.3, C.pink);
  for (let i = 0; i < 3; i++) fx.burst(p, 'heart', 21 - i * 5.5, 190 - i * 40, { life: 3, lifeVar: 0.1, size: 0.55, a: i % 2 ? C.white : C.pink, b: C.red, drag: 3.4, gravity: 3, hold: 1.5, trail: 0.16, twinkle: 0.2 });
  [[-24, 9], [24, 7], [-17, -11], [19, -12]].forEach(([x, y], i) => fx.after(0.5 + i * 0.2, () => {
    const q = off(p, x! * k, y! * k);
    fx.audio.boom('pop', 0.5, fx.pan(q));
    fx.burst(q, 'heart', 7.5, 70, { life: 2.2, size: 0.42, a: hue(0.9 + i * 0.03), b: C.red, drag: 3.4, gravity: 3, hold: 1, trail: 0.1 });
  }));
  fx.after(1.6, () => fx.text(p, 'SANA ALL', 8, glyph(C.white, { life: 2.4, hold: 1.6 })));
  fx.after(2.5, () => { fx.boom(p, 'willow', 1.4, C.gold); fx.burst(p, 'willow', 34, 330, willow(C.gold, { life: 4.6 })); });
};

const chairman: Effect = (fx, p) => {
  const W = fx.halfW * 0.86;
  fx.audio.signature('chairman', 0);
  const n = fx.halfW < 34 ? 5 : 7;
  const x = (i: number): number => -W + (2 * W * i) / (n - 1);
  for (let i = 0; i < n; i++) fx.after(Math.abs(i - (n - 1) / 2) * 0.13, () => {
    fx.burst(v3(x(i), 3), 'palm', 21, 76, willow(i % 2 ? C.gold : C.blue, { life: 2.8, trail: 0.7 }));
    if (i % 2 === 0) fx.boom(v3(x(i), 8), 'pop', 0.8, C.gold, 0.5);
  });
  fx.after(1.0, () => {
    fx.boom(p, 'heavy', 1.5, C.gold);
    for (let i = 0; i < n; i++) fx.burst(v3(x(i), p.y - 15 * fx.k + Math.abs(i / (n - 1) - 0.5) * 22), 'saturn', 9, 120, petal([C.red, C.gold, C.blue][i % 3]!, C.white, { life: 2.3 }));
  });
  fx.after(1.9, () => fx.text(v3(0, p.y + 6), 'PROJECT OF:\nKAPITAN', 9, glyph(C.gold, { life: 3, hold: 2.1 })));
  fx.after(3.4, () => { fx.boom(p, 'crackle', 1.2, C.gold); for (let i = 0; i < n; i++) fx.crackle(v3(x(i), p.y), 10, 46, hue(i / n)); });
};

const gitpush: Effect = (fx, p) => {
  const k = fx.k;
  fx.audio.signature('gitpush', fx.pan(p));
  fx.text(p, '! [rejected]', 7, glyph(C.red, { life: 1.1, hold: 1, kind: KIND.square, twinkle: 0 }), { inPlace: true });
  fx.host.glitch(0.5, 0.5);
  fx.after(0.95, () => { fx.text(p, '--force', 13, glyph(C.white, { life: 0.8, hold: 0.8, kind: KIND.square, twinkle: 0 }), { inPlace: true }); fx.host.glitch(1, 0.9); });
  fx.after(1.6, () => {
    fx.boom(p, 'digital', 1.8, C.amber, 1.2);
    // Blocks fly out on a rigid grid: a pixel explosion.
    const n = fx.count(560);
    for (let i = 0; i < n; i++) {
      const gx = Math.round(fx.r(-9, 9)); const gy = Math.round(fx.r(-6, 6));
      if (!gx && !gy) continue;
      const s = 3.7 * k; const d = 2.6;
      fx.host.emit(p.x, p.y, p.z, gx * s * d, gy * s * d, 0, { life: 2.8, lifeVar: 0.35, size: fx.r(0.5, 1.3), a: pick(fx.rng, [C.amber, C.red, C.gold, C.white]), b: C.purple, drag: d, gravity: 9, hold: 1.0, kind: KIND.square, trail: i % 4 ? 0 : 0.16 });
    }
    fx.shockwave(p, 32, C.amber);
  });
  fx.after(2.7, () => fx.say('+ 1 firework, − 14 na buwan ng trabaho ng teammate mo'));
};

const friday: Effect = (fx, p) => {
  fx.audio.signature('friday', fx.pan(p));
  ['3', '2', '1'].forEach((n, i) => fx.after(i * 0.62, () => fx.text(p, n, 15, glyph(C.red, { life: 0.62, hold: 0.6, twinkle: 0 }), { inPlace: true })));
  // One small, terrible pause.
  fx.after(1.95, () => fx.host.emit(p.x, p.y, p.z, 0, 0, 0, { life: 1.1, size: 0.8, a: C.red, twinkle: 0.6 }));
  fx.after(3.0, () => {
    fx.boom(p, 'heavy', 1.8, C.green, 1.3);
    fx.shape(p, 'check', 26, 520, glyph(C.green, { life: 3, hold: 2, size: 0.55 }));
    fx.burst(p, 'chrysanthemum', 31, 460, petal(C.green, C.gold));
    fx.shockwave(p, 38, C.white);
    fx.say('Build passed. Uwi na. Patayin ang phone.');
  });
  fx.after(3.8, () => { for (const s of [-1, 1]) { const q = off(p, s * 26 * fx.k, -3); fx.boom(q, 'peony', 0.9, C.gold); fx.burst(q, 'willow', 20, 170, willow(C.gold)); } });
};

const works: Effect = (fx, p) => {
  const k = fx.k;
  fx.audio.signature('works', fx.pan(p));
  const pct = ['12%', '64%', '98%', '99%', '99%', '99%'];
  pct.forEach((t, i) => fx.after(i * 0.42, () => fx.text(p, t, 7, glyph(C.white, { life: 0.44, hold: 0.4, twinkle: 0, a: C.cyan, b: C.ice }), { inPlace: true })));
  fx.animate(2.6, 40, (t) => {
    const a = -t * 7;
    fx.host.emit(p.x + Math.cos(a) * 13 * k, p.y + Math.sin(a) * 13 * k, p.z, 0, 0, 0, { life: 0.72, size: 0.8, a: C.ice, b: C.blue });
  });
  fx.after(2.75, () => {
    fx.boom(p, 'heavy', 1.9, C.ice, 1.4);
    fx.burst(p, 'chrysanthemum', 33, 520, (i) => petal(i % 2 ? C.ice : C.white, i % 2 ? C.blue : C.gold, { life: 3 }));
    fx.burst(p, 'saturn', 22, 220, glit(C.gold, { life: 3.4 }));
    fx.shockwave(p, 42, C.cyan);
    fx.say('Edi i-ship natin ang machine mo.');
  });
};

const merge: Effect = (fx, p) => {
  const d = Math.min(fx.halfW * 0.8, 40 * fx.k);
  fx.audio.signature('merge', fx.pan(p));
  const T = 1.15;
  for (const s of [-1, 1]) {
    const col = s < 0 ? C.green : C.pink;
    fx.text(off(p, s * d, 0), s < 0 ? '<<<< HEAD' : 'main >>>>', 5, glyph(col, { life: T + 0.1, hold: 3, twinkle: 0 }), { inPlace: true, drift: v3((-s * d * 0.55) , 0, 0) });
    fx.animate(T, 45, (t, u) => { for (let i = 0; i < 4; i++) { const a = t * 11 + i * 1.57; fx.host.emit(p.x + s * d * (1 - u), p.y - 7 * fx.k * (1 - u) + Math.sin(a) * 2.6, p.z + Math.cos(a) * 3, s * 6, 0, 0, { life: 0.8, size: 0.45, a: col, trail: 0.12 }); } });
  }
  fx.after(T, () => {
    fx.boom(p, 'digital', 1.4, C.white);
    fx.host.glitch(0.6, 0.35);
    for (const s of [-1, 1]) fx.burst(p, (_i, _n, r) => { const a = (r() - 0.5) * 2.7 + (s > 0 ? 0 : Math.PI); const l = 0.4 + r() * 0.6; return [Math.cos(a) * l, Math.sin(a) * l, 0]; }, 24, 230, petal(s < 0 ? C.pink : C.green, C.white, { life: 1.7 }));
    fx.text(p, '=======', 6, glyph(C.white, { life: 1.4, hold: 1 }));
  });
  fx.after(T + 1.5, () => { fx.boom(p, 'peony', 1.6, C.gold); fx.burst(p, 'galaxy', 31, 620, (i) => petal(i % 2 ? C.green : C.pink, C.gold, { life: 3.2, spin: 0.55, gravity: 1.4 })); });
};

const notfound: Effect = (fx, p) => {
  fx.audio.signature('notfound', fx.pan(p));
  fx.host.glitch(0.9, 1.3);
  for (let i = 0; i < 4; i++) fx.after(i * 0.33, () => fx.text(off(p, fx.r(-2, 2), fx.r(-1, 1)), '404', 19, glyph(i % 2 ? C.white : C.red, { life: 0.36, hold: 0.4, kind: KIND.square, twinkle: 0 }), { inPlace: true }));
  fx.after(1.9, () => {
    fx.boom(p, 'heavy', 1.6, C.pink);
    fx.shape(p, 'butterfly', 36, 700, (x, y) => glyph(hue(x * 0.5 + y * 0.3 + 0.6), { life: 3.4, hold: 2.2, size: 0.4 }));
    fx.burst(p, 'chrysanthemum', 32, 300, petal(C.gold, C.pink));
    fx.say('Ay, nahanap din. Naka-gitignore lang pala.');
  });
};

const bug: Effect = (fx, p) => {
  const k = Math.max(0.65, fx.k);
  fx.audio.signature('bug', fx.pan(p));
  fx.boom(p, 'soft', 0.5, C.lime, 0.3);
  fx.burst(p, 'chrysanthemum', 7, 60, petal(C.lime, C.lime, { life: 1 }));
  const set = shapePoints('bug', fx.count(420));
  const W = Math.min(fx.halfW * 0.7, 38 * k);
  const at = (t: number): Vec3 => off(p, Math.sin(t * 1.9) * W * Math.min(1, t), Math.sin(t * 3.1) * 11 * k * Math.min(1, t));
  const T = 4;
  fx.animate(T, 30, (t) => {
    const c = at(t); const n = at(t + 0.03);
    const a = Math.atan2(n.y - c.y, n.x - c.x) - Math.PI / 2;
    const cs = Math.cos(a); const sn = Math.sin(a); const h = 15 * k;
    for (let i = 0; i < set.count; i++) {
      let x = set.pts[i * 2]! * h; const y = set.pts[i * 2 + 1]! * h;
      if (Math.abs(x) > h * 0.25) x *= 1 + 0.12 * Math.sin(t * 42 + Math.sign(x) * y);
      fx.host.emit(c.x + x * cs - y * sn, c.y + x * sn + y * cs, c.z, 0, 0, 0, { life: 0.085, size: 0.36, a: Math.abs(x) > h * 0.25 ? C.amber : C.lime, drag: 1 });
    }
    fx.host.emit(c.x, c.y, c.z, fx.r(-3, 3), fx.r(-3, 3), 0, { life: 1.1, size: 0.42, a: C.lime, b: C.amber, twinkle: 0.9 });
  });
  fx.after(T, () => {
    const q = at(T);
    fx.boom(q, 'heavy', 1.5, C.lime); fx.host.glitch(0.6, 0.3);
    fx.burst(q, 'crossette', 27, 300, petal(C.lime, C.amber));
    fx.text(p, 'FEATURE NA!', 8, glyph(C.white, { life: 2.6, hold: 1.7 }));
  });
};

const npm: Effect = (fx, p) => {
  const k = fx.k;
  fx.audio.signature('npm', fx.pan(p));
  let made = 0;
  const grow = (a: Vec3, an: number, len: number, depth: number): void => {
    if (made++ > 420 * Math.max(0.5, fx.host.density)) return;
    const b = v3(a.x + Math.cos(an) * len * k, a.y + Math.sin(an) * len * k);
    const col = mix(C.red, C.white, depth / 7);
    fx.line(a, b, { life: 3.6 - depth * 0.25, size: 0.42 - depth * 0.04, a: col, b: C.red });
    fx.host.emit(b.x, b.y, b.z, 0, 0, 0, { life: 3.2 - depth * 0.2, size: 0.7, a: depth > 4 ? C.gold : C.pink, kind: KIND.square, twinkle: 0.4 });
    if (depth >= 6) { fx.host.emit(b.x, b.y, b.z, Math.cos(an) * 9, Math.sin(an) * 9, 0, petal(C.gold, C.red, { life: 1.6 })); return; }
    const kids = depth < 1 ? 3 : 2;
    for (let i = 0; i < kids; i++) fx.after(0.17, () => grow(b, an + (i - (kids - 1) / 2) * 0.75 + fx.r(-0.2, 0.2), len * 0.82, depth + 1));
  };
  for (let i = 0; i < 5; i++) grow(p, (i / 5) * 6.283 + Math.PI / 2, 8.5, 0);
  fx.boom(p, 'digital', 0.8, C.red, 0.4);
  fx.after(1.3, () => { fx.boom(p, 'crackle', 1.2, C.gold); fx.crackle(p, 30, 150, C.gold); fx.say('Found 0 vulnerabilities. (Weh?)'); });
};

const vibe: Effect = (fx, p) => {
  const k = fx.k;
  fx.audio.signature('vibe', fx.pan(p));
  const neon = [C.pink, C.cyan, C.lime, C.purple, C.gold];
  for (let j = 0; j < 7; j++) fx.after(j * 0.45, () => {
    const a = fx.r(2, 7); const b = Math.round(fx.r(3, 9)); const c1 = neon[j % 5]!; const c2 = neon[(j + 2) % 5]!;
    fx.boom(p, 'digital', 0.7 + j * 0.08, c1, 0.3);
    fx.burst(p, (i, n) => { const t = (i / n) * 6.283; const l = 0.55 + 0.45 * Math.sin(t * b); return [Math.cos(t + Math.sin(t * a) * 0.2) * l, Math.sin(t + Math.sin(t * a) * 0.2) * l, 0]; },
      17 + j * 2.4, 300, { life: 1.5, size: 0.5, a: c1, b: c2, drag: 3, spin: j % 2 ? 1 : -1, trail: 0.24, gravity: 1 });
  });
  fx.after(3.3, () => { fx.boom(p, 'heavy', 1.6, C.pink); fx.text(p, 'GUMANA?!', 10, (x) => glyph(mix(C.pink, C.cyan, x), { life: 2.6, hold: 1.8 })); fx.burst(p, 'chrysanthemum', 32 * Math.min(1, k + 0.3), 340, petal(C.cyan, C.pink)); });
};

const overflow: Effect = (fx, p) => {
  const k = fx.k;
  fx.audio.signature('overflow', fx.pan(p));
  const n = 11;
  const top = Math.min(fx.topY + 2, p.y + 16 * k);
  const base = 14;
  const lh = (top - base) / n;
  const y = (i: number): number => base + i * lh;
  for (let i = 0; i < n; i++) fx.after(i * 0.13, () => {
    const w = 11 * k; const lean = Math.sin(i * 0.9) * i * 0.12 * k;
    const c = mix(C.amber, C.white, i / n);
    for (let q = 0; q < fx.count(70); q++) fx.host.emit(p.x + lean + fx.r(-w, w), y(i) + fx.r(-0.28, 0.28) * lh, p.z, 0, 0, 0, { life: 1.75 - i * 0.13 + 0.35, lifeVar: 0.02, size: 0.42, a: c, kind: KIND.square, drag: 1 });
    if (i % 2 === 0) fx.audio.boom('pop', 0.3, fx.pan(p));
  });
  fx.after(1.75, () => {
    fx.boom(v3(p.x, top), 'heavy', 1.6, C.amber);
    for (let i = 0; i < n; i++) for (let q = 0; q < fx.count(46); q++) fx.host.emit(p.x + fx.r(-11, 11) * k, y(i), p.z, fx.r(-15, 15) * k * (0.3 + i / n), fx.r(0, 22) * (i / n), fx.r(-4, 4), willow(mix(C.amber, C.gold, i / n), { life: 3.6, drag: 0.5, gravity: 11, hold: 0, trail: 0.6 }));
    fx.after(0.4, () => fx.text(v3(p.x, p.y + 4), 'CLOSED AS\nDUPLICATE', 7, glyph(C.white, { life: 2.6, hold: 1.8 })));
  });
};

const hello: Effect = (fx, p) => {
  fx.audio.signature('hello', fx.pan(p));
  const s = 'HELLO WORLD';
  for (let i = 1; i <= s.length; i++) fx.after(i * 0.09, () => { fx.text(p, s.slice(0, i) + (i < s.length ? '_' : ''), 9, glyph(C.green, { life: i === s.length ? 2.4 : 0.1, lifeVar: 0, hold: 2, kind: KIND.square, twinkle: 0 }), { inPlace: true }); });
  fx.after(2.2, () => { fx.boom(p, 'heavy', 1.6, C.green); fx.burst(p, 'chrysanthemum', 32, 420, petal(C.green, C.white)); fx.text(off(p, 0, -2), '2027', 17, glyph(C.gold, { life: 3, hold: 2 })); });
};

const konami: Effect = (fx, p) => {
  const k = fx.k;
  fx.audio.signature('konami', 0);
  const seq = [[0, 1], [0, 1], [0, -1], [0, -1], [-1, 0], [1, 0], [-1, 0], [1, 0]];
  seq.forEach(([x, y], i) => fx.after(i * 0.16, () => {
    const q = off(p, x! * 20 * k, y! * 14 * k);
    fx.burst(q, 'star', 7, 80, { life: 1.3, size: 0.45, a: hue(i / 8), drag: 4, trail: 0.1 });
    fx.audio.boom('pop', 0.5, x! * 0.6);
  }));
  fx.after(1.5, () => { fx.boom(p, 'heavy', 1.7, C.pink); fx.burst(p, 'star', 30, 480, (i, n) => petal(hue(i / n), C.gold, { drag: 2.4 })); fx.text(p, '+30', 12, glyph(C.white)); });
};

const secret: Effect = (fx, p) => {
  const k = fx.k;
  fx.audio.signature('secret', fx.pan(p));
  const set = shapePoints('bboy', fx.count(420));
  fx.animate(2.0, 30, (t) => {
    const a = t * t * 3.4; const cs = Math.cos(a); const sn = Math.sin(a); const h = 26 * k;
    for (let i = 0; i < set.count; i++) { const x = set.pts[i * 2]! * h; const y = set.pts[i * 2 + 1]! * h; fx.host.emit(p.x + x * cs - y * sn, p.y + x * sn + y * cs, p.z, 0, 0, 0, { life: 0.085, size: 0.44, a: mix(C.blue, C.pink, t / 2), drag: 1 }); }
  });
  fx.after(2.0, () => {
    fx.boom(p, 'thunder', 1.6, C.ice); fx.shockwave(p, 38, C.blue);
    fx.shape(p, 'bboy', 34, 700, glyph(C.white, { life: 3.2, hold: 2.3, size: 0.55 }));
    fx.burst(p, 'spiral', 34, 460, petal(C.blue, C.pink, { spin: 0.8 }));
  });
  fx.after(3.2, () => fx.text(off(p, 0, -19 * k), 'BBOY', 9, glyph(C.gold, { life: 2.4, hold: 1.5 })));
};

const rice: Effect = (fx, p) => {
  const k = fx.k;
  fx.audio.signature('rice', fx.pan(p));
  const b = off(p, 0, -8 * k);
  fx.boom(b, 'soft', 0.9, C.white);
  fx.shape(b, 'bowl', 25, 520, (_x, y) => glyph(y > 0.44 ? C.white : C.blue, { life: 4.6, hold: 4, size: 0.42, twinkle: 0 }));
  fx.after(0.4, () => fx.animate(3.4, 50, () => { for (let i = 0; i < 7; i++) fx.host.emit(b.x + fx.r(-9, 9) * k, fx.topY + 16, b.z, fx.r(-1.5, 1.5), -14, 0, { life: 1.7, lifeVar: 0.2, size: 0.36, a: C.white, b: [1.1, 0.95, 0.7], drag: 0.1, gravity: 13, trail: 0.05 }); }));
  fx.after(3.7, () => { fx.boom(b, 'peony', 1.5, C.white); fx.burst(b, 'willow', 32, 520, { life: 2.6, size: 0.4, a: C.white, b: C.gold, drag: 1.2, gravity: 8, trail: 0.06 }); fx.text(off(p, 0, 7 * k), 'EXTRA RICE!', 7, glyph(C.gold)); });
};

const commit: Effect = (fx, p) => {
  const k = fx.k;
  fx.audio.signature('commit', fx.pan(p));
  const cols = 24; const rows = 7; const s = Math.min(2.7 * k, (fx.halfW * 1.7) / cols);
  for (let x = 0; x < cols; x++) for (let y = 0; y < rows; y++) {
    const lvl = fx.rng();
    fx.host.emit(p.x + (x - cols / 2 + 0.5) * s, p.y + (y - 3) * s, p.z, 0, 0, 0, { life: 3.6 - x * 0.09, lifeVar: 0.02, size: s * 0.62, a: lvl < 0.3 ? [0.02, 0.08, 0.04] : scale(C.green, 0.2 + lvl * 0.75), kind: KIND.square, drag: 1 }, x * 0.09);
  }
  fx.after(3.0, () => { fx.boom(p, 'digital', 1.6, C.green); fx.burst(p, 'pixel', 25, 420, { life: 2.8, lifeVar: 0.3, size: 0.8, a: C.green, b: C.lime, drag: 2.4, gravity: 7, hold: 0.7, kind: KIND.square }); fx.text(p, 'LAST NA TO', 8, glyph(C.white)); });
};

const cont: Effect = (fx, p) => {
  fx.audio.signature('continue', fx.pan(p));
  fx.text(p, 'HAPPY NEW YE', 8, glyph(C.gold, { life: 2.6, hold: 2.5, twinkle: 0 }));
  fx.boom(p, 'soft', 0.8, C.gold, 0.4);
  fx.after(2.6, () => fx.text(p, '...', 8, glyph(C.silver, { life: 1.2, hold: 1.2 }), { inPlace: true }));
  fx.after(2.9, () => fx.say('“Claude, please continue.”'));
  fx.after(4.0, () => {
    fx.boom(p, 'heavy', 1.8, C.amber); fx.text(p, 'AR!!!', 17, glyph(C.white, { life: 3, hold: 2 }));
    fx.burst(p, 'corona', 38, 560, petal(C.amber, C.gold, { life: 3 })); fx.burst(p, 'corona', 26, 200, petal(C.gold, C.red)); fx.shockwave(p, 38, C.gold);
  });
};

export const EFFECTS: Record<string, Effect> = {
  kidlat, opus, sonnet, bisaya, pambansang, dragon, breaker, marites, sahod, tita, lechon, utang, judgemental, balikbayan, sanaall, chairman,
  gitpush, friday, works, merge, notfound, bug, npm, vibe, overflow, hello, konami, secret, rice, commit, continue: cont,
};
