import type { Page } from '@playwright/test';
import { boot, expect, mode, start, test } from './helpers';

const enter = async (page: Page): Promise<void> => {
  await start(page);
  await page.evaluate(() => window.kidlat.orchestra());
  await expect(page.locator('.orchestra')).toBeVisible();
};
const layers = (page: Page): Promise<number[]> => page.evaluate(() => window.kidlat.orc!.loop.layers.map((l) => l.length));
const tap = async (page: Page, fx: number, fy: number): Promise<void> => { const v = page.viewportSize()!; await page.mouse.click(v.width * fx, v.height * fy); };

test('Sky Orchestra: taps are recorded into a loop, layered, undone, and leaving puts it all back', async ({ page }) => {
  await enter(page); expect(await mode(page)).toBe('orchestra');
  const before = await page.evaluate(() => window.__fired.length);
  await page.locator('#orc-record').click();
  for (const x of [0.2, 0.4, 0.6]) { await tap(page, x, 0.3); await page.waitForTimeout(200); }
  await page.locator('#orc-record').click(); expect(await layers(page)).toEqual([3]);
  await page.locator('#orc-i-bolt').click(); await page.locator('#orc-record').click(); await tap(page, 0.5, 0.2); await page.locator('#orc-record').click();
  expect(await layers(page)).toEqual([3, 1]);
  await page.locator('#orc-undo').click(); expect(await layers(page)).toEqual([3]);
  expect(await page.evaluate(() => window.__fired.length)).toBe(before);
  await page.locator('#orc-done').click(); expect(await mode(page)).toBe('play');
  expect(await page.evaluate(() => window.kidlat.orc)).toBeNull();
  await expect(page.locator('.orchestra')).toHaveCount(0); await expect(page.locator('.bar')).toBeVisible();
});

test('Sky Orchestra: keyboard only, then save and open the shared link', async ({ page, context }) => {
  await enter(page);
  await page.keyboard.press(' '); for (const k of ['a', 's', 'd']) await page.keyboard.press(k); await page.keyboard.press(' ');
  expect(await layers(page)).toEqual([3]);
  await page.locator('#orc-more').click(); await page.locator('#orc-save').click();
  await expect(page.locator('.orc-list [data-song]')).toHaveCount(1);
  await page.locator('#orc-share').click();
  const url = await page.evaluate(() => window.__copied[0]!); expect(url).toMatch(/#o=[A-Za-z0-9_-]+$/);
  await page.keyboard.press('Escape'); await expect(page.locator('#orc-sheet')).toBeHidden(); expect(await mode(page)).toBe('orchestra');
  await page.keyboard.press('Escape'); expect(await mode(page)).toBe('play');
  const other = await context.newPage(); await boot(other, { hash: new URL(url).hash }); await other.locator('#go').click();
  await expect.poll(() => other.evaluate(() => window.kidlat.orc?.loop.layers.map((l) => l.length))).toEqual([3]);
});

for (const [width, height] of [[320, 568], [390, 844], [844, 390], [1280, 720]] as const) {
  test(`Sky Orchestra fits ${width}x${height}: every control on screen and big enough`, async ({ page }) => {
    await page.setViewportSize({ width, height }); await enter(page);
    const bad = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.orc-bar button')].filter((b) => { const r = b.getBoundingClientRect(); return r.height < 43.5 || r.width < 43.5 || r.left < 0 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5; }).map((b) => b.id));
    expect(bad).toEqual([]);
    await page.locator('#orc-more').click();
    const box = (await page.locator('#orc-sheet').boundingBox())!; expect(box.y).toBeGreaterThanOrEqual(0);
  });
}
