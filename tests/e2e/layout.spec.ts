import type { Page } from '@playwright/test';
import { advance, boot, expect, start, test } from './helpers';

const SIZES = [[390, 844], [844, 390], [768, 1024], [1440, 900], [320, 568]] as const;
const MIN = 40;

/** Visible controls with their boxes; a checkbox is measured by the label that toggles it. */
const controls = (page: Page, scope: string) =>
  page.evaluate((sel) => {
    const out: { name: string; x: number; y: number; w: number; h: number; scrolls: boolean }[] = [];
    for (const el of document.querySelectorAll<HTMLElement>(sel)) {
      const target = el.matches('input[type="checkbox"]') ? el.closest('label')! : el;
      const r = target.getBoundingClientRect();
      if (!r.width || !r.height || getComputedStyle(el).visibility === 'hidden') continue;
      out.push({ name: `${el.tagName.toLowerCase()}.${el.className}[${(el.getAttribute('aria-label') ?? el.textContent ?? '').slice(0, 30)}]`, x: r.x, y: r.y, w: r.width, h: r.height, scrolls: !!el.closest('.tray, .chips, .panel') });
    }
    return out;
  }, scope);

const small = (list: Awaited<ReturnType<typeof controls>>) => list.filter((c) => c.w < MIN - 0.5 || c.h < MIN - 0.5).map((c) => `${c.name} ${Math.round(c.w)}x${Math.round(c.h)}`);
const outside = (list: Awaited<ReturnType<typeof controls>>, w: number, h: number) =>
  list.filter((c) => !c.scrolls && (c.x < -0.5 || c.y < -0.5 || c.x + c.w > w + 0.5 || c.y + c.h > h + 0.5)).map((c) => `${c.name} at ${Math.round(c.x)},${Math.round(c.y)} ${Math.round(c.w)}x${Math.round(c.h)}`);
const overflow = (page: Page) => page.evaluate(() => Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - innerWidth);

for (const [width, height] of SIZES) {
  test.describe(`${width}x${height}`, () => {
    test.use({ viewport: { width, height } });

    test('title screen fits', async ({ page }) => {
      await boot(page);
      const list = await controls(page, '.intro button, .intro input');
      expect(outside(list, width, height)).toEqual([]);
      expect(small(list)).toEqual([]);
      expect(await overflow(page)).toBeLessThanOrEqual(0);
    });

    test('HUD controls are all on screen, unobstructed and at least 40px', async ({ page }) => {
      await start(page);
      await page.waitForTimeout(700);
      const list = await controls(page, '.hud button');
      expect(outside(list, width, height)).toEqual([]);
      expect(small(list)).toEqual([]);
      expect(await overflow(page)).toBeLessThanOrEqual(0);
      const covered = await page.evaluate(() =>
        [...document.querySelectorAll<HTMLElement>('.top button, .bar button')]
          .filter((el) => el.offsetWidth)
          // The filter row scrolls sideways: each filter must be reachable by scrolling to it.
          .filter((el) => { if (el.closest('.chips')) el.scrollIntoView({ inline: 'center', block: 'nearest' }); const r = el.getBoundingClientRect(); return !el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); })
          .map((el) => el.getAttribute('aria-label') ?? el.textContent),
      );
      expect(covered).toEqual([]);
      // There must still be sky to tap.
      expect(await page.evaluate(() => document.elementFromPoint(innerWidth / 2, innerHeight * 0.3)?.id)).toBe('sky');
    });

    test('panels fit and their controls are at least 40px', async ({ page }) => {
      await start(page);
      const problems: string[] = [];
      for (const id of ['menu', 'collection', 'lab', 'composer', 'countdown', 'greeting', 'awards', 'settings'] as const) {
        await page.evaluate((p) => window.kidlat.open(p), id);
        await page.waitForTimeout(300);
        const box = (await page.locator('.panel').boundingBox())!;
        if (box.x < -0.5 || box.x + box.width > width + 0.5 || box.y < -0.5 || box.y + box.height > height + 0.5) problems.push(`${id}: panel off screen ${JSON.stringify(box)}`);
        const x = await page.evaluate(() => { const p = document.querySelector('.panel')!; return p.scrollWidth - p.clientWidth; });
        if (x > 1) problems.push(`${id}: panel scrolls sideways by ${x}px`);
        // Composer cells are covered by their own test.
        problems.push(...small(await controls(page, '.panel button:not(.cell), .panel input, .panel select, .panel textarea')).map((s) => `${id}: ${s}`));
      }
      expect(problems).toEqual([]);
      expect(await overflow(page)).toBeLessThanOrEqual(0);
    });

    test('finale end screen fits', async ({ page }) => {
      await start(page);
      await page.evaluate(() => window.kidlat.finale());
      await expect.poll(() => page.evaluate(() => window.kidlat.director.clock.size)).toBeGreaterThan(30);
      const skip = await controls(page, '.over button');
      expect(outside(skip, width, height)).toEqual([]);
      await advance(page, 52);
      const list = await controls(page, '.end button');
      expect(list).toHaveLength(3);
      expect(outside(list, width, height)).toEqual([]);
      expect(small(list)).toEqual([]);
    });
  });
}

test('composer grid cells are at least 40px on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await start(page);
  await page.evaluate(() => window.kidlat.open('composer'));
  const box = (await page.locator('.panel .cell').first().boundingBox())!;
  expect(Math.round(box.width), `cell is ${Math.round(box.width)}x${Math.round(box.height)}`).toBeGreaterThanOrEqual(MIN);
});
