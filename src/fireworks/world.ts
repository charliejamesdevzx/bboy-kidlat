import type { RGB, Style, Vec3 } from '../engine/particle';
import { flyDragon, flyPhoenix } from './creatures';
import type { Effect } from './effects';
import { crown, sketch } from './festival';
import { v3, type Fx } from './fx';
import { glit, glyph, petal, willow } from './looks';
import { C, hue, mix, scale } from './palette';

/*
 * "Mundo": tributes to the world's best-known displays. Each one copies what makes
 * that display recognisable (the shell style, the landmark, the choreography).
 */
const TAU = Math.PI * 2;
/** Where the landmarks stand: just above the city roofs. */
const GROUND = 7;
/** A particle that stays where it is put: landmarks are drawn with these. */
const lamp = (a: RGB, life: number, o: Partial<Style> = {}): Style => ({ life, lifeVar: 0.06, size: 0.36, a: scale(a, 0.6), b: scale(a, 0.35), drag: 1, gravity: 3, hold: life - 0.7, twinkle: 0.15, ...o });
const beam = (a: RGB, life: number, size = 0.2): Style => ({ life, lifeVar: 0.04, size, a: scale(a, 0.75), b: scale(a, 0.4) });
/** Keeps a landmark `w` wide on screen. */
const stand = (fx: Fx, p: Vec3, w: number): number => { const m = Math.max(0, fx.halfW * 0.95 - w); return Math.max(-m, Math.min(m, p.x)); };
/** One comet per call site: the building block of a star mine. */
const jet = (fx: Fx, x: number, y: number, a: number, speed: number, col: RGB, n = 12, spread = 0.09, life = 1.6): void => {
  for (let i = fx.count(n); i > 0; i--) {
    const q = a + fx.r(-spread, spread); const v = speed * fx.r(0.65, 1.05) * fx.k;
    fx.host.emit(x, y, -30, Math.cos(q) * v, Math.sin(q) * v, fx.r(-2, 2), { life, lifeVar: 0.25, size: 0.42, a: col, b: C.gold, trail: 0.24, drag: 1, gravity: 11, twinkle: 0.3 });
  }
};
/** An even fan of long comets. `lean` > 0 tips it to the right. */
const rays = (fx: Fx, x: number, y: number, n: number, spread: number, power: number, col: RGB, b: RGB, lean = 0): void => {
  for (let i = 0; i < n; i++) { const a = Math.PI / 2 - lean - (i / (n - 1) - 0.5) * spread; const v = power * fx.k * 1.2; fx.host.emit(x, y, -31, Math.cos(a) * v, Math.sin(a) * v, 0, { life: 1.9, lifeVar: 0.04, size: 0.42, a: col, b, trail: 0.7, drag: 0.9, gravity: 11, twinkle: 0.3 }); }
};
/** Japanese shells are perfect spheres whose stars change colour together and go out together. */
const kiku = (fx: Fx, p: Vec3, r: number, n: number, a: RGB, b: RGB, o: Partial<Style> = {}): void =>
  fx.burst(p, 'chrysanthemum', r, n, petal(a, b, { life: 2.7, lifeVar: 0.03, trail: 0.5, drag: 1.9, gravity: 2, hold: 0.7, ...o }));

/** Hangs in the air until it nearly touches the water. */
const weep = (a: RGB, o: Partial<Style> = {}): Style => willow(a, { life: 5.4, lifeVar: 0.12, size: 0.32, trail: 1.8, drag: 1.15, gravity: 4, twinkle: 0.8, ...o });
/** One layer of a sphere whose stars change colour more than once: each stage hands its flight to the next. */
const relay = (fx: Fx, p: Vec3, r: number, n: number, stages: readonly RGB[], step: number, o: Partial<Style> = {}): void => {
  const c = fx.count(n); const d = 1.9; const v = r * fx.k * d;
  for (let i = 0; i < c; i++) {
    const y = 1 - (2 * (i + 0.5)) / c; const s = Math.sqrt(1 - y * y); const a = i * 2.39996; const dir = [Math.cos(a) * s, y, Math.sin(a) * s] as const;
    stages.forEach((col, j) => {
      const t = j * step; const e = (1 - Math.exp(-d * t)) / d; const left = v * Math.exp(-d * t); const last = j === stages.length - 1;
      fx.host.emit(p.x + dir[0] * v * e, p.y + dir[1] * v * e, p.z + dir[2] * v * e, dir[0] * left, dir[1] * left, dir[2] * left,
        { life: last ? 2 : step * 1.5, lifeVar: 0.02, size: 0.5, a: col, b: stages[j + 1] ?? scale(col, 0.7), trail: 0.4, drag: d, gravity: last ? 2 : 0, hold: 0.5, ...o }, t);
    });
  }
};

/** Omagari: spheres inside spheres, every layer changing colour in its own time. */
const hanabi: Effect = (fx, p) => {
  const k = fx.k;
  const side = Math.min(33 * k, fx.halfW * 0.6);
  fx.audio.signature('hanabi', fx.pan(p));
  // Five nested spheres; the colours travel inwards, so it seems to go on for ever.
  fx.boom(p, 'heavy', 1.4, C.gold);
  const tones = [C.gold, C.rose, C.violet, C.turq, C.white];
  [[27, 330], [20.5, 190], [14.5, 110], [9, 56], [4, 22]].forEach(([r, n], i) => relay(fx, p, r!, n!, [C.gold, tones[(i + 1) % 5]!, tones[(i + 3) % 5]!], 0.55));
  fx.after(0.9, () => fx.say('Tamaya~! Kagiya~!'));
  // Botan: a peony, all colour and no tail.
  for (const s of [-1, 1]) fx.after(1.5 + (s + 1) * 0.2, () => {
    const q = v3(p.x + s * side, p.y - 5 * k);
    fx.boom(q, 'peony', 0.95, s < 0 ? C.purple : C.green, 0.6);
    kiku(fx, q, 17, 190, s < 0 ? C.purple : C.green, s < 0 ? C.pink : C.cyan, { trail: 0.07, size: 0.75 });
    kiku(fx, q, 8, 60, C.white, C.gold, { trail: 0.07, size: 0.6 });
  });
  // Senrin: "a thousand rings", many small flowers opening as one.
  fx.after(2.7, () => {
    fx.boom(p, 'pop', 0.8, C.pink, 0.4);
    for (let i = 0; i < 19; i++) {
      const a = i * 2.4; const l = Math.sqrt((i + 0.5) / 19) * 24 * k;
      const q = v3(p.x + Math.cos(a) * l, p.y + Math.sin(a) * l);
      fx.after(0.25 + fx.r(0, 0.18), () => fx.burst(q, 'chrysanthemum', 5.2, 34, petal(hue(i / 19), C.white, { life: 1.3, lifeVar: 0.05, trail: 0.12, drag: 3, size: 0.45 })));
    }
    fx.after(0.3, () => fx.audio.boom('crackle', 0.8, fx.pan(p)));
  });
  // Kamuro: the golden crown that hangs until it touches the river.
  fx.after(4.3, () => {
    fx.boom(p, 'willow', 1.7, C.gold, 1.2);
    fx.burst(p, 'chrysanthemum', 33, 460, willow(C.gold, { life: 5.2, lifeVar: 0.12, trail: 1.5, gravity: 5, twinkle: 0.7 }));
  });
};

/** Nagaoka, Niigata: the two-kilometre Phoenix, Niagara, and the giant sanshakudama. */
const nagaoka: Effect = (fx, p) => {
  const k = fx.k; const W = fx.halfW * 0.94;
  const c = v3(0, Math.min(p.y, fx.topY - 9));
  fx.audio.signature('nagaoka', 0);
  // The whole riverbank fires, from the middle outwards.
  for (let i = 0; i < 9; i++) fx.after(i * 0.16, () => {
    for (const s of i ? [-1, 1] : [1]) {
      const x = (s * W * i) / 8;
      jet(fx, x, 2, Math.PI / 2 - s * 0.12, 38, i % 2 ? C.amber : C.gold, 16, 0.16, 2);
      if (i % 2 === 0) fx.after(0.5, () => { const q = v3(x, 25 * k + 4); fx.burst(q, 'willow', 10, 60, willow(C.gold, { life: 2.6, trail: 0.7 })); fx.audio.boom('pop', 0.6, s * i / 8); });
    }
  });
  // The bird climbs out of the smoke, beating its wings.
  const h = Math.min(47 * k, W * 1.75); const secs = 3.5; const y1 = Math.min(c.y, fx.topY + 9 - h * 0.3);
  const at = (u: number, t: number): Vec3 => v3(Math.sin(t * 0.7) * 1.5, y1 - 7 * k * (1 - Math.min(1, u * 1.5)) ** 2 + Math.sin(t * 2.2) * 0.8 * k);
  fx.after(1.4, () => {
    fx.boom(c, 'heavy', 1.4, C.amber, 0.7);
    flyPhoenix(fx, secs, h, at, (u, t) => ({ grow: Math.min(1.2, u * 4.5), spread: Math.min(1, 0.25 + u * 2.6), beat: Math.sin(t * 2.7) * 0.85 + 0.12 }));
    fx.say('Bumabangon mula sa abo.');
  });
  // Its feathers scatter, and every feather becomes a small firework.
  fx.after(1.4 + secs, () => {
    const q = at(1, secs); fx.boom(q, 'peony', 1.3, C.amber, 0.5);
    for (let i = 0; i < 16; i++) {
      const s = i % 2 ? 1 : -1; const j = Math.floor(i / 2) / 7; const a = 1.25 - j * 1.75; const l = h * fx.r(0.5, 0.78); const T = 0.55 + j * 0.25; const e = (1 - Math.exp(-1.2 * T)) / 1.2;
      const x0 = q.x + s * h * 0.12; const to = v3(Math.max(-W, Math.min(W, q.x + s * Math.cos(a) * l * 1.15)), Math.min(fx.topY + 4, q.y + Math.sin(a) * l * 0.62));
      fx.host.emit(x0, q.y, q.z, (to.x - x0) / e, (to.y - q.y) / e, 0, { life: T * 1.1, size: 0.6, a: C.gold, b: C.red, trail: 0.7, drag: 1.2, twinkle: 0.5 });
      fx.after(T, () => { fx.burst(to, 'chrysanthemum', 7.5, 44, petal(i % 3 ? C.gold : C.ice, i % 3 ? C.red : C.blue, { life: 1.7, size: 0.36, trail: 0.45, drag: 2.2 })); if (i % 4 === 0) fx.audio.boom('pop', 0.7, fx.pan(to)); });
    }
  });
  // Niagara: a waterfall of sparks the width of the river.
  fx.after(2.6, () => {
    fx.animate(2.6, 50, () => { for (let i = 0; i < 5; i++) fx.host.emit(fx.r(-W, W), 15, -30, fx.r(-0.6, 0.6), fx.r(-3, 0), 0, { life: 1.25, lifeVar: 0.2, size: 0.34, a: C.white, b: C.gold, trail: 0.3, drag: 0.5, gravity: 17, twinkle: 0.5 }); });
    fx.audio.boom('willow', 0.9, 0);
  });
  // The wall: golden willows from bank to bank, on one beat.
  fx.after(6, () => {
    fx.boom(c, 'thunder', 1.9, C.gold, 0.9);
    const n = fx.halfW < 40 ? 3 : 7;
    for (let i = 0; i < n; i++) { const x = W * (-0.9 + (1.8 * i) / (n - 1)); fx.burst(v3(x, c.y - 2 - (i % 2) * 6 * k), 'chrysanthemum', i % 2 ? 19 : 23, n === 3 ? 170 : 105, weep(C.kin, { life: 4.4 })); }
    for (let i = 0; i < 9; i++) jet(fx, W * (-1 + i * 0.25), 2, Math.PI / 2, 34, C.gold, 6, 0.2, 2);
  });
};

/** Sydney: the Harbour Bridge as a launcher, with a waterfall off the deck. */
const sydney: Effect = (fx, p) => {
  const k = fx.k; const w = Math.min(fx.halfW * 0.86, 46 * k);
  const x0 = stand(fx, p, w); const deck = GROUND + 6; const H = 19 * k;
  const arch = (u: number, d = 0): Vec3 => v3(x0 + u * w, deck - 3 + (H - d) * (1 - u * u) + d);
  const T = 6;
  fx.audio.signature('sydney', fx.pan(p));
  fx.boom(v3(x0, deck), 'soft', 1, C.ice, 0.3);
  const n = 22;
  for (let i = 0; i < n; i++) {
    const u = -1 + (2 * i) / n; const v = u + 2 / n;
    fx.line(arch(u), arch(v), beam(C.ice, T, 0.34));
    fx.line(arch(u, 3.4), arch(v, 3.4), beam(C.ice, T, 0.2));
    fx.line(arch(u), arch(v, 3.4), beam(C.blue, T, 0.16));
    const a = arch(u); if (a.y > deck + 1) fx.line(a, v3(a.x, deck), beam(C.blue, T, 0.13));
  }
  fx.line(v3(x0 - w * 1.06, deck), v3(x0 + w * 1.06, deck), beam(C.gold, T, 0.32));
  for (const s of [-1, 1]) for (const d of [0.95, 1.05]) fx.line(v3(x0 + s * w * d, GROUND - 4), v3(x0 + s * w * d, deck + 6.5 * k), beam(C.amber, T, 0.5));
  // Fans race over the arch, then everything goes at once.
  for (let pass = 0; pass < 3; pass++) for (let i = 0; i < 9; i++) fx.after(0.7 + pass * 0.85 + i * 0.05, () => {
    const u = (pass % 2 ? 1 : -1) * (0.84 - i * 0.21); const q = arch(u);
    jet(fx, q.x, q.y, Math.PI / 2 - u * 0.95, 25, [C.gold, C.pink, C.cyan][pass]!, 9, 0.12, 1.4);
    if (i % 3 === 0) fx.audio.boom('pop', 0.55, u);
  });
  fx.after(1.1, () => fx.animate(3.6, 50, () => { for (let i = 0; i < 5; i++) fx.host.emit(x0 + fx.r(-w, w), deck, -30, 0, fx.r(-3, 0), 0, { life: 1, lifeVar: 0.2, size: 0.34, a: C.white, b: C.gold, trail: 0.3, drag: 0.5, gravity: 17, twinkle: 0.5 }); }));
  for (const [i, u] of [-0.7, 0.7, 0].entries()) fx.after(3.4 + i * 0.35, () => {
    const q = v3(x0 + u * w, i === 2 ? fx.topY - 5 : fx.topY - 12);
    fx.boom(q, i === 2 ? 'heavy' : 'peony', i === 2 ? 1.6 : 1.1, hue(0.5 + i * 0.2));
    fx.burst(q, 'chrysanthemum', i === 2 ? 27 : 17, i === 2 ? 340 : 180, petal([C.cyan, C.pink, C.gold][i]!, C.white));
  });
};

/** Dubai: a tower that is itself the launcher, over dancing fountains. */
const dubai: Effect = (fx, p) => {
  const k = fx.k; const x0 = stand(fx, p, 9 * k); const base = GROUND - 3; const H = fx.topY - 13 * k - base; const T = 6.4;
  /** Half width of the stepped spire at height u. */
  const half = (u: number): number => 6.2 * k * Math.max(0.05, 1 - Math.ceil(u * 9) / 9) + 0.35;
  fx.audio.signature('dubai', fx.pan(p));
  const rows = 34;
  for (let i = 0; i < rows; i++) {
    const u = i / rows; const y = base + u * H; const d = half(u); const at = u * 0.9;
    fx.after(at, () => {
      fx.line(v3(x0 - d, y), v3(x0 + d, y), beam(mix(C.blue, C.ice, u), T - at, 0.2));
      for (const s of [-1, 1]) fx.line(v3(x0 + s * d, y), v3(x0 + s * d, y + H / rows), beam(C.silver, T - at, 0.24));
    });
  }
  fx.after(0.9, () => fx.line(v3(x0, base + H * 0.9), v3(x0, base + H + 5 * k), beam(C.white, T - 0.9, 0.3)));
  // Shells spiral up the tower, twice.
  for (let i = 0; i < 26; i++) fx.after(1.1 + i * 0.09, () => {
    const u = (i % 13) / 12; const y = base + 6 + u * (H - 8); const col = i < 13 ? C.gold : hue(0.75 + u * 0.4);
    const s = i < 13 ? (i % 2 ? 1 : -1) : 0;
    for (const q of s ? [s] : [-1, 1]) jet(fx, x0 + q * half(u), y, q > 0 ? 0.42 : Math.PI - 0.42, 27, col, 11, 0.16, 1.5);
    if (i % 2 === 0) fx.audio.boom('pop', 0.5, fx.pan(p) + s * 0.2);
  });
  fx.after(0.8, () => fx.animate(4.6, 40, (t) => {
    for (const q of [-3, -2, -1, 1, 2, 3]) { const x = x0 + q * Math.min(7 * k, fx.halfW * 0.28); fx.host.emit(x, 2, -28, Math.sin(t * 2.4 + q) * 7, (19 + 6 * Math.sin(t * 3 + q * 0.9)) * k, 0, { life: 1.3, size: 0.32, a: C.white, b: C.ice, trail: 0.16, drag: 0.4, gravity: 22 }); }
  }));
  fx.after(3.9, () => {
    const q = v3(x0, base + H);
    fx.boom(q, 'heavy', 1.8, C.gold, 1.2);
    // The tower puts on its crown: seven tall points, a pearl on each, turquoise in the band.
    const h = Math.min(24 * k, fx.halfW * 1.2); const o = v3(q.x, q.y + h * 0.36);
    const tips = [-3, -2, -1, 0, 1, 2, 3].map((i) => [i * 0.2, 0.42 - Math.abs(i) * 0.085 - (i % 2 ? 0.02 : 0)] as const);
    const rim = (y: number): (readonly [number, number])[] => Array.from({ length: 13 }, (_, i) => { const x = -0.44 + i * (0.88 / 12); return [x, y + x * x * 0.35] as const; });
    const points: (readonly [number, number])[] = [];
    for (const [x, y] of tips) points.push([x * 0.7 - 0.065, -0.2 + x * x * 0.2], [x, y]);
    points.push([0.485, -0.128]);
    sketch(fx, o, h, [{ pts: rim(-0.38), col: C.gold, size: 0.6 }, { pts: rim(-0.24), col: C.gold, size: 0.6 }, { pts: points, col: C.gold, size: 0.55 }], 3.1);
    for (const [x, y] of tips) fx.host.emit(o.x, o.y, -29, x * h * 5, (y + 0.04) * h * 5, 0, { life: 3.1, size: 1.5, a: C.white, b: C.gold, drag: 5, hold: 2.2, gravity: 3 });
    for (let i = 0; i < 9; i++) { const x = -0.38 + i * 0.095; fx.host.emit(o.x, o.y, -29, x * h * 5, (-0.31 + x * x * 0.35) * h * 5, 0, { life: 3.1, size: 1, a: i % 2 ? C.turq : C.ice, drag: 5, hold: 2.2, gravity: 3 }); }
    // Gold spills down both sides like dunes.
    for (let i = 0; i < 9; i++) fx.after(i * 0.05, () => { for (const s of [-1, 1]) rays(fx, x0 + s * half(i / 9), base + H * (0.92 - i * 0.09), 3, 0.3, 20 + i * 1.6, i % 3 ? C.gold : C.champagne, C.kin, s * 1.05); });
  });
};

/** London: the Eye turns while Big Ben strikes. */
const london: Effect = (fx, p) => {
  const k = fx.k; const R = Math.min(17 * k, fx.halfW * 0.7); const x0 = stand(fx, p, R + 3); const c = v3(x0, GROUND + R); const T = 4.7;
  const spin = 0.5;
  const wheel = (o: Partial<Style>, col: RGB): Style => lamp(col, T, { drag: 5, gravity: 0, spin, ...o });
  const r = R / k;
  fx.audio.signature('london', fx.pan(p));
  fx.burst(c, 'ring', r, 190, wheel({ size: 0.42 }, C.blue));
  fx.burst(c, 'ring', r * 0.94, 130, wheel({ size: 0.24 }, C.ice));
  fx.burst(c, (i, n) => { const a = ((i % 16) / 16) * TAU; const l = Math.floor(i / 16) / (n / 16); return [Math.cos(a) * l, Math.sin(a) * l, 0]; }, r * 0.94, 288, wheel({ size: 0.2 }, C.purple));
  fx.burst(c, (i) => { const a = ((i % 32) / 32) * TAU; return [Math.cos(a) * 1.06, Math.sin(a) * 1.06, 0]; }, r, 64, wheel({ size: 1 }, C.pink));
  for (const s of [-1, 1]) fx.line(c, v3(x0 + s * R * 0.55, 2), beam(C.silver, T, 0.42));
  for (let i = 0; i < 4; i++) fx.after(0.7 + i * 0.8, () => {
    fx.audio.boom('chime', 1.1, fx.pan(c));
    fx.host.flash(c, C.gold, 0.5, 3);
    if (i === 0) fx.say('BONG.');
    // Every pod fires outwards along the rim, like one giant catherine wheel.
    for (let j = 0; j < 16; j++) { const a = (j / 16) * TAU + i * 0.2; jet(fx, c.x + Math.cos(a) * R, c.y + Math.sin(a) * R, a + (i % 2 ? 0.5 : -0.5), 21, [C.red, C.white, C.ice, C.gold][i]!, 6, 0.1, 1.2); }
  });
  fx.after(4.1, () => {
    // The wheel lets go of its lights, and they gather above it as a crown.
    const h = Math.min(30 * k, fx.halfW * 1.6); const o = v3(x0, Math.min(fx.topY - h * 0.28, c.y + 8 * k));
    fx.boom(o, 'heavy', 1.8, C.gold, 0.6);
    crown(fx, o, h, 3.8);
    for (let i = 0; i < 60; i++) { const a = (i / 60) * TAU; fx.host.emit(c.x + Math.cos(a) * R, c.y + Math.sin(a) * R, -31, Math.cos(a) * R * 1.7, Math.sin(a) * R * 1.7, 0, petal([C.red, C.white, C.blue][i % 3]!, C.gold, { life: 2.4, trail: 0.6 })); }
    fx.say('God save the… kapitbahay na may karaoke.');
    for (const s of [-1, 1]) fx.after(0.3, () => { const q = v3(s * fx.halfW * 0.72, fx.topY - 9); fx.boom(q, 'peony', 1, C.red, 0.5); fx.burst(q, 'chrysanthemum', 15, 170, petal(s < 0 ? C.red : C.blue, C.white)); });
  });
};

/** Paris, 14 July: the tower glitters, then puts on the tricolour. */
const paris: Effect = (fx, p) => {
  const h0 = Math.min(42, fx.topY - 10);
  const x0 = stand(fx, p, 14 * fx.k); const h = Math.min(h0 * fx.k, 1.8 * fx.halfW); const base = GROUND - 3;
  const c = v3(x0, base + h / 2); const top = v3(x0, base + h * 0.96); const T = 6.4;
  fx.audio.signature('paris', fx.pan(p));
  fx.shape(c, 'eiffel', h0, 1000, (_x, y) => lamp(mix(C.amber, C.gold, y), T, { size: 0.36 }), { inPlace: true });
  // The hourly sparkle.
  fx.after(0.5, () => fx.animate(4.6, 40, () => { for (let i = 0; i < 3; i++) { const u = fx.rng(); const w = h * (0.21 * (1 - u) ** 1.9 + 0.012); fx.host.emit(x0 + fx.r(-w, w), base + u * h * 0.95, -29.5, 0, 0, 0, glit(C.white, { life: 0.4, size: 0.95, gravity: 0, b: C.white })); } }));
  // The searchlight.
  fx.after(0.4, () => fx.animate(4.4, 30, (t) => { for (const s of [0, Math.PI]) { const a = t * 0.8 + s; fx.line(top, v3(top.x + Math.cos(a) * 46 * fx.k, top.y + Math.abs(Math.sin(a)) * 8, -30 + Math.sin(a) * 20), { life: 0.07, size: 0.3, a: scale(C.ice, 0.35), b: scale(C.ice, 0.2) }); } }));
  // Tricolour: blue, white, red, left to right.
  for (let i = 0; i < 4; i++) fx.after(1 + i * 0.6, () => {
    [C.blue, C.white, C.red].forEach((col, j) => rays(fx, x0 + (j - 1) * h * 0.13, base + h * 0.25, 6, 0.5, j === 1 ? 24 : 32, col, j === 1 ? C.gold : col, (j - 1) * 0.72));
    fx.audio.boom('pop', 0.8, fx.pan(c));
  });
  for (let i = 0; i < 10; i++) fx.after(3.4 + i * 0.05, () => { for (const s of [-1, 1]) jet(fx, x0, base + h * (0.35 + i * 0.06), s > 0 ? 0.35 : Math.PI - 0.35, 26, s < 0 ? C.blue : C.red, 10, 0.2, 1.7); });
  fx.after(4.1, () => {
    fx.boom(top, 'heavy', 1.6, C.pink);
    fx.shape(v3(x0, Math.min(fx.topY + 2, top.y + 3)), 'heart', 20, 340, glyph(C.pink, { life: 3, hold: 1.8, size: 0.5 }));
    fx.burst(top, 'willow', 27, 240, willow(C.gold));
  });
};

/** New York: the Times Square ball, then a river of barges. */
const newyork: Effect = (fx, p) => {
  const k = fx.k; const x0 = stand(fx, p, 18 * k); const R = 5.4 * k; const D = 3.3;
  const y1 = Math.max(27, p.y - 5); const y0 = fx.topY + 5; const v = (y1 - y0) / D;
  fx.audio.signature('newyork', fx.pan(p));
  fx.line(v3(x0, 4), v3(x0, y0 + R + 3), beam(C.silver, D + 0.3, 0.26));
  const n = fx.count(420);
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * (i + 0.5)) / n; const s = Math.sqrt(1 - y * y); const a = i * 2.39996;
    fx.host.emit(x0 + Math.cos(a) * s * R, y0 + y * R, -30 + Math.sin(a) * s * R, 0, v, 0, { life: D, lifeVar: 0, size: 0.46, a: scale(hue(y * 0.5 + 0.5 + a * 0.02), 0.6), b: scale(C.white, 0.6), drag: 0, gravity: 0, twinkle: 0.9 });
  }
  ['3', '2', '1'].forEach((d, i) => fx.after(0.3 + i, () => { fx.text(v3(x0, 15 * k + 2), d, 11, glyph(C.gold, { life: 0.95, hold: 0.7, twinkle: 0, drag: 9 })); fx.audio.boom('chime', 0.8, fx.pan(p)); }));
  fx.after(D, () => {
    const c = v3(x0, y1);
    fx.boom(c, 'heavy', 1.9, C.white, 1.1);
    fx.burst(c, 'corona', 34, 460, (i) => petal([C.red, C.white, C.blue][i % 3]!, C.gold, { life: 3, trail: 0.5 }));
    fx.text(c, 'HAPPY\nNEW YORK', 9, (x) => glyph(mix(C.gold, C.white, x), { life: 3.2, hold: 2.3 }));
    fx.shockwave(c, 42, C.gold);
  });
  // Barges, evenly spaced and perfectly in time.
  for (let row = 0; row < 3; row++) fx.after(D + 0.8 + row * 0.6, () => {
    for (let i = 0; i < 5; i++) {
      const x = fx.halfW * (-0.84 + 0.42 * i); const col = [C.red, C.white, C.blue][row]!;
      jet(fx, x, 2, Math.PI / 2, 27, col, 10, 0.2);
      fx.after(0.3, () => fx.burst(v3(x, (18 + row * 5) * Math.max(0.85, k)), 'chrysanthemum', 7.5, 56, petal(col, C.gold, { life: 1.7, trail: 0.22, drag: 2.4 })));
    }
    fx.after(0.3, () => { fx.audio.boom('peony', 0.9, 0); fx.host.flash(v3(0, 24), C.white, 0.5, 3); });
  });
};

/** Hong Kong: a dragon crosses the harbour above three tiers of fans, under slow lasers. */
const hongkong: Effect = (fx, p) => {
  const k = fx.k; const W = fx.halfW; const c = v3(0, Math.min(p.y, fx.topY - 9));
  fx.audio.signature('hongkong', 0);
  const cols = [C.green, C.cyan, C.pink, C.purple];
  fx.animate(5.4, 30, (t) => {
    const fade = Math.min(1, t * 1.5, (5.4 - t) * 1.5);
    for (let i = 0; i < 8; i++) {
      const s = i < 4 ? -1 : 1; const j = i % 4; const x = s * W * (0.24 + j * 0.2);
      const a = Math.PI / 2 + s * Math.sin(t * 1.3 + j * 0.55) * 0.62;
      fx.line(v3(x, 9 + (j % 2) * 4), v3(x + Math.cos(a) * 62, 9 + Math.sin(a) * 62, -34), { life: 0.07, size: 0.24, a: scale(cols[j]!, 0.26 * fade), b: scale(cols[j]!, 0.14 * fade) });
    }
  });
  // Fans in three layers, mirrored: low and wide from the water, tighter and higher behind.
  const layers = [[C.red, C.gold, 29, 1.7, 0.84], [C.gold, C.amber, 36, 1.1, 0.56], [C.cyan, C.blue, 43, 0.7, 0.28]] as const;
  for (let i = 0; i < 9; i++) fx.after(0.3 + i * 0.48, () => {
    const [col, b, power, spread, x] = layers[i % 3]!;
    for (const s of [-1, 1]) { rays(fx, s * W * x, 2, 9, spread, power, col, b); fx.audio.boom('pop', 0.55, s * x); }
    fx.host.flash(v3(0, 8), col, 0.5, 3);
  });
  // The dragon of Victoria swims from Kowloon to Central.
  const D = 4.6; const size = 16 * Math.max(0.62, k); const y0 = c.y + 1;
  flyDragon(fx, D, (t) => { const u = t / D; return v3(-W * 1.15 + u * W * 1.9, y0 + Math.sin(t * 1.9 + 0.6) * 7 * k, -30 + Math.cos(t * 1.4) * 5); }, { size, length: Math.min(2.2, D * 0.5), scales: [C.red, C.gold], spine: C.gold, belly: C.amber });
  fx.after(D, () => {
    const q = v3(Math.min(W * 0.75, Math.max(W * 0.5, W - 24 * k)), y0); const l = v3(-q.x, y0);
    fx.boom(q, 'heavy', 1.6, C.red, 0.6); fx.say('Swerte! Walang bibitaw.');
    // It breaks into a pair, because luck comes in twos.
    for (const o of [q, l]) { fx.burst(o, 'chrysanthemum', 21, 190, petal(C.red, C.gold, { life: 2.6, size: 0.4, trail: 0.6 })); fx.burst(o, 'chrysanthemum', 9, 60, petal(C.gold, C.white, { trail: 0.12 })); }
    for (let i = 0; i < 5; i++) rays(fx, W * (-0.8 + i * 0.4), 2, 7, 1.2, 34, C.gold, C.ember);
  });
  fx.after(D + 0.5, () => { const o = v3(0, c.y + 3); fx.audio.boom('willow', 1.3, 0); fx.burst(o, 'chrysanthemum', 27, 190, weep(C.kin, { life: 3.6 })); });
};

export const WORLD_EFFECTS: Record<string, Effect> = { hanabi, nagaoka, sydney, dubai, london, paris, newyork, hongkong };
