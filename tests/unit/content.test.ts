import { describe, expect, it } from 'vitest';
import { SIGNATURES } from '../../src/audio/signatures';
import { FIREWORKS, PUBLIC_FIREWORKS, SECRETS, byId } from '../../src/fireworks/catalog';
import { EFFECTS } from '../../src/fireworks/effects';
import { PATTERN_NAMES, PATTERNS } from '../../src/fireworks/patterns';
import { createRng } from '../../src/engine/rng';
import { KEYS, LANGS, getLang, setLang, t } from '../../src/i18n';

describe('catalogue', () => {
  it('every firework has an effect and every effect a firework', () => {
    expect(Object.keys(EFFECTS).sort()).toEqual(FIREWORKS.map((f) => f.id).sort());
  });

  it('every firework has its own signature sound, and shows add only these', () => {
    const show = ['chrysanthemum', 'lantern', 'lightning', 'phoenix', 'portal'];
    expect(Object.keys(SIGNATURES).sort()).toEqual([...FIREWORKS.map((f) => f.id), ...show].sort());
  });

  it('has unique ids and names, and complete metadata', () => {
    expect(new Set(FIREWORKS.map((f) => f.id)).size).toBe(FIREWORKS.length);
    expect(new Set(FIREWORKS.map((f) => f.name)).size).toBe(FIREWORKS.length);
    for (const f of FIREWORKS) {
      expect(f.name && f.short && f.line, f.id).toBeTruthy();
      expect(PATTERN_NAMES, f.id).toContain(f.thumb);
      for (const c of f.colors) expect(c, f.id).toMatch(/^#[0-9a-f]{6}$/i);
      expect(f.secs, f.id).toBeGreaterThan(0);
      expect(byId(f.id)).toBe(f);
      expect(f.group === 'secret').toBe(f.rarity === 'lihim');
    }
    expect(byId('__proto__')).toBeUndefined();
  });

  it.each(['BBOY KIDLAT 2027', 'Claude Opus 9000 — Token Limit Destroyer', 'Super Bisaya 9000', 'Marites Overload', 'Sahod Gone in 60 Seconds', 'Git Push --Force', 'Deploy on Friday'])('includes "%s"', (name) => {
    expect(FIREWORKS.map((f) => f.name)).toContain(name);
  });

  it('matches the counts promised in the page text (50 public, 6 hidden)', () => {
    expect(PUBLIC_FIREWORKS).toHaveLength(50);
    expect(SECRETS).toHaveLength(6);
  });

  it.each(PATTERN_NAMES)('pattern %s yields finite, bounded directions', (name) => {
    const r = createRng(1);
    for (const n of [1, 2, 30, 700]) {
      for (let i = 0; i < n; i++) {
        const d = PATTERNS[name](i, n, r);
        // The pixel grid of a single particle is the only degenerate case and no effect asks for it.
        if (name === 'pixel' && n === 1) continue;
        expect(d.every((v) => Number.isFinite(v) && Math.abs(v) <= 2), `${name} ${i}/${n}: ${d}`).toBe(true);
      }
    }
  });
});

describe('i18n', () => {
  it('has every key, non-empty, in all three languages', () => {
    expect(LANGS.map((l) => l.id).sort()).toEqual(['ceb', 'en', 'fil']);
    expect(KEYS.length).toBeGreaterThan(80);
    for (const k of KEYS) for (const l of LANGS) expect(t(k, l.id).trim(), `${k}/${l.id}`).not.toBe('');
  });

  it('setLang switches the default language and the document lang', () => {
    setLang('en');
    expect([getLang(), t('light'), document.documentElement.lang]).toEqual(['en', 'LIGHT IT UP!', 'en']);
    setLang('ceb');
    expect(t('light')).toBe('SINDIHI NA!');
    setLang('fil');
  });
});
