import { advance, expect, fired, sky, start, test } from './helpers';

test('start button begins the show with the signature firework', async ({ page }) => {
  await start(page);
  await expect(page.locator('.intro')).toBeHidden();
  expect(await fired(page)).toContain('kidlat');
});

test('tapping the sky launches, and picking a sachet changes what launches', async ({ page }) => {
  await start(page);
  const at = await sky(page);
  const before = (await fired(page)).length;
  await page.mouse.click(at.x, at.y);
  expect((await fired(page)).slice(before)).toEqual(['opus']);

  const sachet = page.locator('.tray [data-id="sahod"]');
  await sachet.click();
  await expect(sachet).toHaveAttribute('aria-pressed', 'true');
  expect((await fired(page)).at(-1)).toBe('sahod');
  await page.mouse.click(at.x, at.y);
  expect((await fired(page)).slice(-2)).toEqual(['sahod', 'sahod']);
  await advance(page, 0.2);
  await expect(page.locator('.caption b')).toHaveText('Sahod Gone in 60 Seconds');
});

test('drag aims from the press point to the release point', async ({ page }) => {
  await start(page);
  const a = await sky(page, 0.3, 0.45);
  const b = await sky(page, 0.7, 0.3);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 6 });
  await expect(page.locator('.aim line')).toHaveCount(1);
  await page.mouse.up();
  await expect(page.locator('.aim line')).toHaveCount(0);
  const call = await page.evaluate(() => window.__calls.at(-1)!);
  expect(call.from).toBeLessThan(0); // rises from the left
  expect(call.at!.x).toBeGreaterThan(0); // bursts on the right
});

test('holding the sky rapid-fires', async ({ page }) => {
  await start(page);
  const at = await sky(page);
  const before = (await fired(page)).length;
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  await expect.poll(async () => (await fired(page)).length - before).toBeGreaterThanOrEqual(3);
  await page.mouse.up();
  const after = (await fired(page)).length;
  await page.waitForTimeout(900);
  expect((await fired(page)).length).toBe(after);
});

test('a touch tap launches', async ({ page, hasTouch }) => {
  test.skip(!hasTouch, 'touch devices only');
  await start(page);
  const at = await sky(page);
  const before = (await fired(page)).length;
  await page.touchscreen.tap(at.x, at.y);
  await expect.poll(async () => (await fired(page)).length).toBe(before + 1);
});

test('auto and slow-mo toggles work', async ({ page }) => {
  await start(page);
  await page.locator('#slow').click();
  await expect(page.locator('#slow')).toHaveAttribute('aria-pressed', 'true');
  const before = (await fired(page)).length;
  await page.locator('#auto').click();
  await expect.poll(async () => (await fired(page)).length).toBeGreaterThan(before);
});

test('tapping a group chip scrolls the tray to it', async ({ page }) => {
  await start(page);
  await page.locator('.chip[data-g="dev"]').click();
  await expect.poll(() => page.evaluate(() => document.querySelector('.tray')!.scrollLeft)).toBeGreaterThan(200);
});

test('a held launch ends when a show takes the sky or the game is paused', async ({ page }) => {
  await start(page);
  const at = await sky(page);
  const launches = (): Promise<number> => page.evaluate(() => Number(document.body.dataset.launches ?? 0));
  await page.evaluate(() => {
    const app = window.kidlat; const launch = app.launch.bind(app);
    app.launch = (...a) => { document.body.dataset.launches = String(Number(document.body.dataset.launches ?? 0) + 1); launch(...a); };
  });
  await page.mouse.move(at.x, at.y);
  await page.mouse.down();
  await expect.poll(launches).toBeGreaterThan(1);
  await page.keyboard.press('p');
  await page.waitForTimeout(900);
  expect(await page.evaluate(() => window.kidlat.paused)).toBe(true);
  await page.mouse.up();
  await page.keyboard.press('p');
  const before = await launches();
  await page.mouse.down();
  await expect.poll(launches).toBeGreaterThan(before);
  await page.keyboard.press('f');
  const then = await launches();
  await page.waitForTimeout(900);
  expect(await launches()).toBe(then);
  await page.mouse.up();
});
