import { NEW_YEAR_PH, advance, expect, fired, mode, start, test } from './helpers';

test('finale can be started and skipped', async ({ page }) => {
  await start(page);
  await page.locator('#finale').click();
  expect(await mode(page)).toBe('finale');
  await expect(page.locator('.hud')).toHaveClass(/off/);
  await page.locator('#skip').click();
  expect(await mode(page)).toBe('play');
  await expect(page.locator('.hud')).not.toHaveClass(/off/);
  await expect(page.locator('.end')).toHaveCount(0);
  await advance(page, 60);
  await expect(page.locator('.end')).toHaveCount(0);
  expect(await page.evaluate(() => window.kidlat.director.clock.size)).toBe(0);
});

test('finale plays to the end and can be replayed', async ({ page }) => {
  await start(page);
  await page.locator('#finale').click();
  await expect.poll(() => page.evaluate(() => window.kidlat.director.clock.size)).toBeGreaterThan(30);
  await advance(page, 52);
  await expect(page.locator('.end h2')).toBeVisible();
  expect(await fired(page)).toEqual(expect.arrayContaining(['pambansang', 'kidlat', 'bisaya', 'dragon']));
  expect(await page.evaluate(() => window.kidlat.store.data.achievements)).toContain('finale');
  await page.locator('.end button').nth(1).click();
  expect(await mode(page)).toBe('finale');
  await page.locator('#skip').click();
  await page.locator('#finale').click();
  await advance(page, 52);
  await page.locator('#keep').click();
  await expect(page.locator('.hud')).not.toHaveClass(/off/);
});

test('the express World Tour starts from the menu, can be skipped, and replays itself', async ({ page }) => {
  await start(page);
  const tour = async () => { await page.locator('.panel .item', { hasText: 'World Tour' }).click(); await page.locator('#express').click(); };
  await page.locator('.tools button').last().click();
  await tour();
  expect(await mode(page)).toBe('finale');
  await page.locator('#skip').click();
  expect(await page.evaluate(() => window.kidlat.director.clock.size)).toBe(0);
  await page.locator('.tools button').last().click();
  await tour();
  await advance(page, 72);
  await expect(page.locator('.end h2')).toBeVisible();
  expect(await fired(page)).toEqual(expect.arrayContaining(['hanabi', 'nagaoka', 'sydney', 'hongkong', 'dubai', 'paris', 'london', 'newyork']));
  const won = await page.evaluate(() => window.kidlat.store.data.achievements);
  expect(won).not.toContain('finale');
  await page.locator('.end button').nth(1).click();
  await advance(page, 3);
  expect((await fired(page)).at(-1)).toBe('hanabi');
});

test('the simulated countdown leads into the finale', async ({ page }) => {
  await start(page);
  await page.locator('.tools button').last().click();
  await page.locator('.panel .item', { hasText: 'Countdown' }).click();
  await expect(page.locator('.panel .time')).toHaveCount(2);
  await expect(page.locator('.panel .time').first()).toContainText(/\d/);
  await page.locator('.panel .sign').first().click();
  expect(await mode(page)).toBe('count');
  await advance(page, 12.5);
  await expect.poll(() => mode(page)).toBe('finale');
  expect(await page.evaluate(() => window.kidlat.store.data.achievements)).toContain('ny');
});

test('the countdown can be skipped', async ({ page }) => {
  await start(page);
  await page.evaluate(() => window.kidlat.countdown());
  await page.locator('.over button').click();
  expect(await mode(page)).toBe('play');
  await advance(page, 20);
  expect(await mode(page)).toBe('play');
});

test('ten seconds before Philippine midnight the sky takes over, once', async ({ page }) => {
  await start(page);
  await page.clock.setFixedTime(NEW_YEAR_PH - 8000);
  await expect.poll(() => mode(page)).toBe('count');
  await page.clock.setFixedTime(NEW_YEAR_PH + 1000);
  await advance(page, 11);
  await expect.poll(() => mode(page)).toBe('finale');
  await page.locator('#skip').click();
  await page.waitForTimeout(600);
  expect(await mode(page)).toBe('play');
  await expect(page.locator('.clock')).toContainText('2027');
});
