import { advance, boot, expect, start, test } from './helpers';

for (const query of ['', 'canvas2d']) {
  test(`loads and runs cleanly ${query ? 'on the Canvas 2D fallback' : 'on the default renderer'}`, async ({ page, problems }, info) => {
    await start(page, { query });
    const kind = await page.evaluate(() => window.kidlat.world.kind);
    info.annotations.push({ type: 'renderer', description: kind });
    console.log(`[${info.project.name}] ${query || 'default'} -> ${kind}`);
    if (query) {
      expect(kind).toBe('canvas2d');
      await expect(page.locator('.toast')).toContainText('WebGL');
    } else if (info.project.name.includes('chromium')) expect(kind).toBe('webgl');
    await page.locator('#sky').click({ position: { x: 200, y: 200 } });
    await advance(page, 1.5);
    await expect.poll(() => page.evaluate(() => window.kidlat.world.alive)).toBeGreaterThan(100);
    await page.waitForTimeout(600);
    expect(problems.console).toEqual([]);
    expect(problems.failed).toEqual([]);
    expect(problems.foreign).toEqual([]);
  });
}

test('the Canvas 2D fallback actually paints', async ({ page }) => {
  await boot(page, { query: 'canvas2d' });
  await page.waitForTimeout(500);
  const colours = await page.evaluate(() => {
    const c = window.kidlat.world.capture();
    const d = c.getContext('2d')!.getImageData(0, 0, c.width, c.height).data;
    const seen = new Set<number>();
    for (let i = 0; i < d.length; i += 4 * 97) seen.add((d[i]! << 16) | (d[i + 1]! << 8) | d[i + 2]!);
    return seen.size;
  });
  expect(colours).toBeGreaterThan(20);
});
