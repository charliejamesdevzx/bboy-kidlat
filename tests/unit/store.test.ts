import { describe, expect, it } from 'vitest';
import { DEFAULT_LAB } from '../../src/fireworks/custom';
import { KEY, MAX_LABS, Store, defaults, parseSave } from '../../src/storage/store';

const parse = (v: unknown) => parseSave(JSON.stringify(v));
const fake = (init: Record<string, string> = {}): Storage => {
  const m = new Map(Object.entries(init));
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) } as unknown as Storage;
};

describe('parseSave', () => {
  it.each([null, '', '{', 'nope', 'null', '1', '"x"', '[]', '{}', '{"settings":null}', '{"settings":[1]}'])('falls back to defaults for %j', (raw) => {
    expect(parseSave(raw)).toEqual(defaults());
  });

  it('discards oversized saves', () => {
    expect(parseSave(JSON.stringify({ achievements: ['first'], pad: 'x'.repeat(60_000) }))).toEqual(defaults());
  });

  it('honours reduced motion in the defaults', () => {
    expect(parseSave(null, true).settings).toMatchObject({ reduceMotion: true, reduceFlash: true, shake: false });
  });

  it('clamps and type-checks hostile values', () => {
    const s = parse({
      settings: { lang: 'xx', quality: 'ultra', density: -5, bloom: 'yes', reduceFlash: 1, audio: { master: 99, music: -1, sfx: 'loud', muted: 'true' } },
      achievements: ['first', 'first', 'bogus', 7, null, '__proto__'],
      seen: ['opus', 'constructor', 'toString', {}, 'opus'],
      lab: { name: '<img src=x>' },
      labs: 'no',
      show: { cells: 'no' },
    });
    expect(s.settings).toMatchObject({ lang: 'fil', quality: 'auto', density: 0.3, bloom: true, reduceFlash: false });
    expect(s.settings.audio).toEqual({ ambience: 0.7, mode: 'auto', master: 1, music: 0, sfx: 0.9, muted: false });
    expect(s.achievements).toEqual(['first']);
    expect(s.seen).toEqual(['opus']);
    expect(s.lab).toEqual(DEFAULT_LAB);
    expect(s.labs).toEqual([]);
    expect(s.show).toEqual({ cells: [] });
  });

  it('keeps at most MAX_LABS valid labs and drops bad ones', () => {
    const labs = [...Array(50)].map((_, i) => (i === 1 ? { ...DEFAULT_LAB, c1: 'red;x' } : { ...DEFAULT_LAB, name: `n${i}` }));
    const out = parse({ labs }).labs;
    expect(out.length).toBe(MAX_LABS - 1);
    expect(out.every((l) => /^#[0-9a-f]{6}$/.test(l.c1))).toBe(true);
  });

  it('cannot pollute prototypes', () => {
    const s = parseSave('{"__proto__":{"polluted":1},"settings":{"__proto__":{"polluted":1},"audio":{"constructor":{"prototype":{"polluted":1}}}}}');
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect((s as unknown as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe('Store', () => {
  it('round trips through storage', () => {
    const storage = fake();
    const a = new Store(storage);
    a.data.settings.lang = 'ceb';
    a.data.achievements.push('first');
    a.save();
    const b = new Store(storage);
    expect(b.data).toEqual(a.data);
  });

  it('survives storage that throws on every access, and no storage at all', () => {
    const bad = {
      getItem: () => { throw new Error('SecurityError'); },
      setItem: () => { throw new Error('QuotaExceededError'); },
    } as unknown as Storage;
    for (const storage of [bad, null]) {
      const s = new Store(storage);
      expect(s.data).toEqual(defaults());
      expect(() => s.save()).not.toThrow();
    }
  });

  it('ignores a corrupt stored value', () => {
    expect(new Store(fake({ [KEY]: '\u0000garbage' })).data).toEqual(defaults());
  });
});
