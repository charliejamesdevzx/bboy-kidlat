import { describe, expect, it } from 'vitest';
import { wrap } from '../../src/ui/greeting';

/** Every character is ten wide. */
const pen = { measureText: (s: string) => ({ width: [...s].length * 10 }) } as unknown as CanvasRenderingContext2D;

describe('greeting card lines', () => {
  it('breaks between words', () => {
    expect(wrap(pen, 'happy new year to you', 100)).toEqual(['happy new', 'year to', 'you']);
  });
  it('breaks a word that is wider than the card', () => {
    expect(wrap(pen, `hi ${'y'.repeat(25)} 2027`, 100)).toEqual(['hi', 'y'.repeat(10), 'y'.repeat(10), 'yyyyy 2027']);
  });
  it('breaks text written without spaces, and loses nothing', () => {
    const text = '新年あけましておめでとうございます今年もよろしくお願いいたします';
    const lines = wrap(pen, text, 100);
    expect(lines.every((l) => [...l].length <= 10)).toBe(true);
    expect(lines.join('')).toBe(text);
  });
  it('never cuts an emoji in two', () => {
    expect(wrap(pen, '👩🏽👩🏽👩🏽', 50)).toEqual(['👩🏽👩🏽', '👩🏽']);
  });
});
