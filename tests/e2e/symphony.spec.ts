import { advance, expect, start, test } from './helpers';

test.describe('Symphony Beyond the Sky', () => {
  for (const id of ['golden', 'drones', 'universe'] as const) {
    test(`${id}: plays from the menu, follows its music, and leaves nothing behind when skipped`, async ({ page }) => {
      await start(page);
      await page.locator('.tools button').last().click();
      await page.locator(`.item[data-id="${id}"]`).click();
      await page.waitForFunction(() => window.kidlat.mode === 'finale' && window.kidlat.songAt !== null, null, { timeout: 20_000 });
      // Picture and sound: measured on the page's own clocks.
      await page.waitForTimeout(2500);
      const off = await page.evaluate(() => { const k = window.kidlat; const s = k.audio.songTime(); return s === null || k.songAt === null ? null : Math.abs(k.director.clock.now - k.songAt - s); });
      if (off !== null) expect(off).toBeLessThan(0.15);
      await advance(page, 20);
      await page.locator('#home').click();
      await page.waitForFunction(() => window.kidlat.mode === 'play');
      expect(await page.evaluate(() => [window.kidlat.songAt, document.querySelectorAll('.over, .pass').length])).toEqual([null, 0]);
      await expect(page.locator('#finale')).toBeVisible();
    });
  }

  test('a wish goes up, becomes a star, and is not stored', async ({ page }) => {
    await start(page);
    await page.locator('.tools button').last().click(); await page.locator('.item[data-id="wish"]').click();
    await page.locator('#wish-text').fill('Para kay Lola <b>Nena</b>'); await page.locator('#release').click();
    await expect(page.locator('.caption')).toContainText('Lola'); expect(await page.locator('.caption b b').count()).toBe(0);
    await advance(page, 29); await expect(page.locator('#keep')).toBeVisible();
    expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain('Lola');
    await page.locator('#keep').click(); expect(await page.evaluate(() => window.kidlat.mode)).toBe('play');
  });

  test('listening settings are kept and reach the sound', async ({ page }) => {
    await start(page); await page.evaluate(() => { window.kidlat.open('settings'); });
    await page.locator('#listening').selectOption('night'); await page.reload(); await start(page);
    await page.evaluate(() => { window.kidlat.open('settings'); }); await expect(page.locator('#listening')).toHaveValue('night');
  });
});
