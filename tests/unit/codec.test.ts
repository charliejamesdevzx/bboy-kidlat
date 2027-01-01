import { describe, expect, it } from 'vitest';
import { FIREWORKS } from '../../src/fireworks/catalog';
import { DEFAULT_LAB, LAB_SHAPES, LAB_SOUNDS, PATTERN_NAMES, type LabConfig } from '../../src/fireworks/custom';
import { LIMITS, cleanShow, cleanText, decodeShared, encodeShared, type Shared } from '../../src/share/codec';

const b64 = (s: string | Uint8Array) => Buffer.from(s).toString('base64url');
const link = (kind: string, v: unknown) => `#${kind}=${b64(JSON.stringify(v))}`;
const round = (s: Shared) => decodeShared(`#${encodeShared(s)}`);
const HIDDEN = /[\p{Cc}\p{Cf}<>]/u;

describe('round trips', () => {
  it('lab, across every pattern, shape and sound', () => {
    PATTERN_NAMES.forEach((pattern, i) => {
      const lab: LabConfig = { ...DEFAULT_LAB, name: 'Niño 🎆’s', pattern, shape: LAB_SHAPES[i % LAB_SHAPES.length]!, sound: LAB_SOUNDS[i % LAB_SOUNDS.length]!, density: 0.35, trail: 0, glow: 1, secs: 4.25 };
      expect(round({ kind: 'lab', lab })).toEqual({ kind: 'lab', lab });
    });
  });

  it('show, including a full grid with the longest ids', () => {
    const id = [...FIREWORKS].sort((a, b) => b.id.length - a.id.length)[0]!.id;
    const cells = [...Array(LIMITS.cells)].map((_, i) => ({ step: i % LIMITS.steps, lane: Math.floor(i / LIMITS.steps), id }));
    const s: Shared = { kind: 'show', show: { cells } };
    expect(encodeShared(s).length).toBeLessThanOrEqual(LIMITS.hash);
    expect(round(s)).toEqual(s);
  });

  it('greeting with unicode, at maximum length', () => {
    const greeting = { to: '🎆'.repeat(LIMITS.from), from: '漢'.repeat(LIMITS.from), message: '😀'.repeat(LIMITS.message) };
    const s: Shared = { kind: 'greeting', greeting };
    expect(encodeShared(s).length).toBeLessThanOrEqual(LIMITS.hash);
    expect(round(s)).toEqual(s);
  });

  it('produces a URL-safe hash', () => {
    expect(encodeShared({ kind: 'greeting', greeting: { to: '???>>>', from: 'ÿÿÿ', message: 'a' } })).toMatch(/^bati=[A-Za-z0-9_-]+$/);
  });
});

describe('cleanText', () => {
  it('strips bidi overrides, controls, zero-width and markup brackets', () => {
    const out = cleanText('a\u202Eb\u0000c\u200Bd<script>\n\te</script>', 100);
    expect(out).not.toMatch(HIDDEN);
    expect(out).toContain('script');
  });
  it('keeps joined emoji whole', () => {
    for (const s of ['👨‍👩‍👧‍👦', '❤️‍🔥', '👩🏽‍💻', '🏳️‍🌈', 'Mula sa 👨‍👩‍👧 namin']) expect(cleanText(s, 90)).toBe(s);
  });
  it('keeps the joiner nowhere else', () => {
    expect(cleanText('a\u200Db', 90)).toBe('a b');
    expect(cleanText('👨\u200D\u200D👩', 90)).toBe('👨 👩');
    expect(cleanText('\u200D👨\u200Dx\u200D', 90)).toBe('👨 x');
    expect(cleanText('👨‍👩‍👧', 2)).toBe('👨');
  });
  it('truncates by code point and rejects non-strings', () => {
    expect(cleanText('😀'.repeat(50), 3)).toBe('😀😀😀');
    expect(cleanText('x'.repeat(1_000_000), 5)).toBe('xxxxx');
    for (const v of [null, undefined, 1, {}, [], { toString: () => 'x' }]) expect(cleanText(v, 10)).toBe('');
  });
});

describe('hostile input', () => {
  it.each([
    '', '#', '#lab=', '#nope=abc', '#bati=***', '#bati=a', '#lab=abc', `#bati=${b64('not json')}`, `#bati=${b64('"str"')}`,
    `#bati=${b64('{"__proto__":{"polluted":1}}')}`, `#bati=${b64('null')}`, `#bati=${b64(new Uint8Array([0x5b, 0x22, 0xff, 0x22, 0x5d]))}`,
    `#bati=${b64(JSON.stringify(['a', 'b', 'c']))}&x=1`, `#bati=${b64(JSON.stringify(['', 'only from', '']))}`,
    link('bati', [{}, [], 5]), link('show', []), link('show', [[-1, 'opus'], [9999, 'opus'], [1.5, 'opus'], [0, '__proto__'], [1, 'constructor'], 'x', null]),
    `#bati=${'A'.repeat(LIMITS.hash)}`, `#bati=${b64('['.repeat(1000))}`,
  ])('returns null for %.40s', (h) => expect(decodeShared(h)).toBeNull());

  it('never returns a lab with out-of-range indices, bad colours or wrong types', () => {
    const good = ['n', '#ff0000', '#00ff00', 0, 0, 0.5, 0.5, 0.5, 2, 0];
    expect(decodeShared(link('lab', good))).not.toBeNull();
    const bad: [number, unknown][] = [[1, 'red'], [1, '#ff0000;background:url(x)'], [2, null], [3, 999], [3, '__proto__'], [3, 'length'], [4, -1], [5, '1'], [6, null], [9, 'constructor']];
    for (const [i, v] of bad) {
      const arr = [...good];
      arr[i] = v as string;
      expect(decodeShared(link('lab', arr)), `slot ${i} = ${String(v)}`).toBeNull();
    }
  });

  it('clamps numbers and cleans names', () => {
    const r = decodeShared(link('lab', ['<b>\u202Ex</b>'.repeat(9), '#FF0000', '#00ff00', 0, 0, 99, -4, 2, 1e9, 0]));
    expect(r?.kind).toBe('lab');
    const lab = (r as Extract<Shared, { kind: 'lab' }>).lab;
    expect(lab).toMatchObject({ density: 1, trail: 0, glow: 1, secs: 6, c1: '#ff0000' });
    expect(lab.name).not.toMatch(HIDDEN);
    expect([...lab.name].length).toBeLessThanOrEqual(LIMITS.name);
  });

  it('cleans greetings', () => {
    const r = decodeShared(link('bati', ['<img src=x onerror=alert(1)>', '\u2066evil\u2069', 'hi\u0007 there'.repeat(30)]));
    const g = (r as Extract<Shared, { kind: 'greeting' }>).greeting;
    for (const v of Object.values(g)) expect(v).not.toMatch(HIDDEN);
    expect([...g.message].length).toBeLessThanOrEqual(LIMITS.message);
    expect([...g.to].length).toBeLessThanOrEqual(LIMITS.from);
  });

  it('cleanShow dedupes slots, caps the cell count and tolerates junk', () => {
    expect(cleanShow(null)).toBeNull();
    expect(cleanShow({ cells: {} })).toBeNull();
    expect(cleanShow({ cells: [null, 5, { step: 0, lane: 0, id: 'opus' }, { step: 0, lane: 0, id: 'kidlat' }] })).toEqual({ cells: [{ step: 0, lane: 0, id: 'opus' }] });
    const many = [...Array(500)].map((_, i) => ({ step: i % LIMITS.steps, lane: Math.floor(i / LIMITS.steps) % LIMITS.lanes, id: 'opus' }));
    expect(cleanShow({ cells: many })!.cells.length).toBe(LIMITS.cells);
  });

  it('left Object.prototype alone', () => expect(({} as Record<string, unknown>).polluted).toBeUndefined());
});
