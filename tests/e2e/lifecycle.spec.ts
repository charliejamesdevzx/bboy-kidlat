import type { Page } from '@playwright/test';
import { advance, expect, fired, mode, sky, start, test } from './helpers';

const now = (page: Page) => page.evaluate(() => window.kidlat.director.clock.now);
const hide = (page: Page, hidden: boolean) =>
  page.evaluate((h) => {
    Object.defineProperty(document, 'hidden', { get: () => h, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  }, hidden);

test('pause freezes show time and resume continues it', async ({ page }) => {
  await start(page);
  const button = page.locator('.tools button').nth(1);
  await button.click();
  await expect(page.locator('#paused')).toBeVisible();
  const t = await now(page);
  await page.waitForTimeout(600);
  expect(await now(page)).toBe(t);
  await button.click();
  await expect(page.locator('#paused')).toHaveCount(0);
  await expect.poll(() => now(page)).toBeGreaterThan(t);
});

test('launching while paused resumes', async ({ page }) => {
  await start(page);
  await page.locator('.tools button').nth(1).click();
  const before = (await fired(page)).length;
  const at = await sky(page);
  await page.mouse.click(at.x, at.y);
  await expect(page.locator('#paused')).toHaveCount(0);
  expect((await fired(page)).length).toBe(before + 1);
});

test('a hidden tab stops the loop and audio, then picks up without a jump', async ({ page }) => {
  await start(page);
  await hide(page, true);
  expect(await page.evaluate(() => window.kidlat.running)).toBe(false);
  const t = await now(page);
  await page.waitForTimeout(1200);
  expect(await now(page)).toBe(t);
  await hide(page, false);
  expect(await page.evaluate(() => window.kidlat.running)).toBe(true);
  expect((await now(page)) - t).toBeLessThan(0.6);
  await expect.poll(() => now(page)).toBeGreaterThan(t);
});

test('relax mode hides the HUD and a tap returns', async ({ page }) => {
  await start(page);
  await page.locator('.tools button').last().click();
  await page.locator('.panel .item', { hasText: 'Pahinga' }).click();
  expect(await mode(page)).toBe('relax');
  await expect(page.locator('.hud')).toHaveClass(/off/);
  await advance(page, 8);
  const at = await sky(page);
  await page.mouse.click(at.x, at.y);
  expect(await mode(page)).toBe('play');
  await expect(page.locator('.hud')).not.toHaveClass(/off/);
});

test('survives resizing and rotating mid-show', async ({ page }) => {
  await start(page);
  for (const [width, height] of [[390, 844], [844, 390], [1440, 900]] as const) {
    await page.setViewportSize({ width, height });
    await page.evaluate(() => window.kidlat.launch(null));
    await advance(page, 0.5);
  }
  await expect(page.locator('#finale')).toBeVisible();
});

for (const key of ['Escape', 'a']) {
  test(`leaving relax mode with the ${key} key brings the camera home`, async ({ page }) => {
    await start(page);
    await page.evaluate(() => { window.kidlat.relax(); });
    await page.evaluate(() => {
      const { world } = window.kidlat; const shot = world.shot.bind(world);
      world.shot = (pose, seconds) => { document.body.dataset.shot = `${pose.y},${pose.z}`; shot(pose, seconds); };
    });
    await page.keyboard.press(key);
    expect(await mode(page)).toBe('play');
    await expect(page.locator('body')).toHaveAttribute('data-shot', '7,70');
  });
}
