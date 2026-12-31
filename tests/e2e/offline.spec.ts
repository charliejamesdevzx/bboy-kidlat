import { advance, expect, test } from './helpers';

test('reloads and plays offline after the first visit', async ({ page, context, browserName, problems }) => {
  test.skip(browserName !== 'chromium', 'service worker offline emulation is checked on chromium');
  await page.goto('/?debug');
  await page.waitForFunction(() => !!window.kidlat);
  await expect.poll(() => page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())?.active), { message: 'service worker never registered', timeout: 15_000 }).toBe(true);
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  problems.failed.length = 0;
  problems.console.length = 0;
  await page.reload();
  await page.waitForFunction(() => !!window.kidlat);
  await page.locator('#go').click();
  await advance(page, 3);
  expect(await page.evaluate(() => window.kidlat.mode)).toBe('play');
  // The festival chunk loads on demand, so it must already be in the cache.
  await page.locator('#mundo').click();
  await expect(page.locator('.ticket')).toHaveCount(16);
  expect(problems.failed).toEqual([]);
  expect(problems.console).toEqual([]);
  await context.setOffline(false);
});
