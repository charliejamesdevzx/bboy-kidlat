import { describe, expect, it } from 'vitest';
import { FIREWORKS, SECRETS } from '../../src/fireworks/catalog';
import { ACHIEVEMENTS, earned } from '../../src/modes/achievements';

const legends = FIREWORKS.filter((f) => f.group === 'legend').map((f) => f.id);
const secrets = SECRETS.map((f) => f.id);
const world = FIREWORKS.filter((f) => f.group === 'world').map((f) => f.id);
const get = (seen: string[], counts: Record<string, number> = {}, lang = 'fil') => earned({ seen, counts, lang, legends, secrets, world });

describe('achievements', () => {
  it('earns nothing with no history', () => expect(get([])).toEqual([]));

  it('counts, language and pairs', () => {
    expect(get(['marites'], { marites: 2 })).toEqual(['first']);
    expect(get(['marites'], { marites: 3 })).toContain('marites');
    expect(get(['bisaya'], { bisaya: 1 }, 'fil')).not.toContain('bisaya');
    expect(get(['bisaya'], { bisaya: 1 }, 'ceb')).toContain('bisaya');
    expect(get(['gitpush'])).not.toContain('git');
    expect(get(['gitpush', 'merge'])).toContain('git');
    expect(get(['opus'])).toContain('token');
    expect(get(['friday'])).toContain('friday');
    expect(get(['rice'])).toContain('secret');
  });

  it('Cebu Legend needs every Alamat', () => {
    expect(get(legends.slice(1))).not.toContain('cebu');
    expect(get(legends)).toContain('cebu');
  });

  it('World Tourist needs every Mundo firework', () => {
    expect(world).toHaveLength(16);
    expect(get(world.slice(1))).not.toContain('world');
    expect(get(world)).toContain('world');
  });

  it('only ever returns known ids, and all ids are unique with text in 3 languages', () => {
    const ids = ACHIEVEMENTS.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of get(FIREWORKS.map((f) => f.id), { marites: 9, bisaya: 1 }, 'ceb')) expect(ids).toContain(id);
    for (const a of ACHIEVEMENTS) for (const l of ['en', 'fil', 'ceb'] as const) expect(a.how[l].trim()).not.toBe('');
  });
});
