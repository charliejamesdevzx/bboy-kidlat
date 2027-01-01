import type { Page } from '@playwright/test';
import { advance, expect, mode, start, test } from './helpers';

const saved = (page: Page) => page.evaluate(() => { const d = window.kidlat.store.data; return { stamps: d.stamps, faves: d.faves, abroad: d.abroad, cells: d.show.cells.map((c) => c.id) }; });
const picker = async (page: Page): Promise<void> => { await page.locator('#mundo').click(); await expect(page.locator('.ticket')).toHaveCount(16); };
const place = async (page: Page, id: string): Promise<void> => { await picker(page); await page.locator(`[data-place=${id}]`).click(); await expect(page.locator('#watch')).toBeVisible(); };
/** The show script starts a moment after arrival; wait for it, then move time by hand. */
const arrived = (page: Page) => expect.poll(() => page.evaluate(() => window.kidlat.director.clock.size)).toBeGreaterThan(10);

test('a performance played to the end stamps the passport, and the stamp survives a reload', async ({ page, problems }) => {
  await start(page);
  await place(page, 'nagaoka');
  await page.locator('#watch').click();
  await expect.poll(() => mode(page)).toBe('finale');
  await expect(page.locator('.hud')).toHaveClass(/off/);
  await advance(page, 1); await arrived(page);
  await advance(page, 40);
  await expect(page.locator('.end h2')).toBeVisible();
  expect((await saved(page)).stamps).toEqual(['nagaoka']);
  await page.locator('#explore').click();
  await expect(page.locator('.stamp.on')).toHaveCount(1);
  expect(problems.console).toEqual([]);
  await page.reload();
  await page.waitForFunction(() => !!window.kidlat?.store);
  expect((await saved(page)).stamps).toEqual(['nagaoka']);
});

test('the festival tour can pause, skip ahead and go home without stamping', async ({ page }) => {
  await start(page);
  await picker(page);
  await page.locator('#festival').click();
  await expect(page.locator('#skip')).toBeVisible();
  await page.locator('#hold').click();
  expect(await page.evaluate(() => window.kidlat.paused)).toBe(true);
  await page.locator('#hold').click();
  expect(await page.evaluate(() => window.kidlat.paused)).toBe(false);
  for (let i = 0; i < 4; i++) { await advance(page, 3); await page.locator('#skip').click(); }
  await expect(page.locator('#skip')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await expect(page.locator('.hud')).not.toHaveClass(/off/);
  expect(await mode(page)).toBe('play');
  expect(await page.evaluate(() => window.kidlat.director.clock.size)).toBe(0);
  expect((await saved(page)).stamps).toEqual([]);
});

test('switching destinations over and over leaves nothing behind', async ({ page }) => {
  await start(page);
  await picker(page);
  // Hold quality still, so an automatic step down on a busy machine cannot change the counts.
  await page.evaluate(() => { if (window.kidlat.world.kind === 'webgl') { window.kidlat.store.data.settings.quality = 'medium'; window.kidlat.applySettings(); } });
  const count = () => page.evaluate(() => { const w = window.kidlat.world as unknown as { scene?: { children: unknown[] }; renderer?: { info: { memory: { textures: number; geometries: number } } } }; return w.scene ? [w.scene.children.length, w.renderer!.info.memory.textures, w.renderer!.info.memory.geometries] : [0, 0, 0]; });
  const visit = async (ids: string[]): Promise<void> => { for (const id of ids) { await page.evaluate((x) => { const k = window.kidlat; k.world.setVenue(k.fest!.SKYLINES[x as 'paris'], true); for (let i = 0; i < 12; i++) k.world.frame(0.1, 0.1); }, id); } await page.evaluate(() => { const k = window.kidlat; k.world.setVenue(null); for (let i = 0; i < 12; i++) k.world.frame(0.1, 0.1); }); };
  await visit(['paris', 'dubai']);
  const base = await count();
  await visit(['london', 'rio', 'taipei', 'seoul', 'sydney', 'rhine', 'montreal', 'hanabi']);
  const after = await count();
  after.forEach((n, i) => expect(n).toBeLessThanOrEqual(base[i]! + 1));
});

test('One Sky, One World plays all twelve acts and ends back in Cebu', async ({ page }) => {
  await start(page);
  await picker(page);
  await page.locator('#onesky').click();
  await expect.poll(() => mode(page)).toBe('finale');
  await advance(page, 1); await arrived(page);
  await advance(page, 84);
  await expect(page.locator('.caption')).toContainText('Happy New Year 2027!');
  await advance(page, 4);
  await expect(page.locator('.end h2')).toBeVisible();
  expect(await page.evaluate(() => window.kidlat.store.data.achievements)).toContain('onesky');
});

test('a place can be favourited, launched alone, added to a show, and used on a greeting card', async ({ page }) => {
  await start(page);
  await place(page, 'rio');
  await page.locator('#fave').click();
  await expect(page.locator('#fave')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.facts li').first()).toBeVisible();
  await page.getByRole('button', { name: 'Isang putok lang' }).click();
  expect(await page.evaluate(() => window.__fired)).toContain('rio');
  await page.getByRole('button', { name: 'Idagdag sa show ko' }).click();
  await expect(page.locator('.panel .cell.on')).toHaveCount(1);
  expect(await saved(page)).toMatchObject({ faves: ['rio'], cells: ['rio'] });
  await page.evaluate(() => { window.kidlat.open('place'); });
  await page.locator('.panel').getByRole('button', { name: 'Magpadala ng bati' }).click();
  await expect(page.locator('.panel select')).toHaveValue('rio');
});

test('watching over Cebu is remembered', async ({ page }) => {
  await start(page);
  await picker(page);
  await page.getByRole('button', { name: 'Sa langit ng Cebu' }).click();
  expect((await saved(page)).abroad).toBe(false);
  await page.locator('[data-place=dubai]').click();
  await page.locator('#watch').click();
  await expect.poll(() => mode(page)).toBe('finale');
  await advance(page, 4);
  await page.locator('#home').click();
  expect(await mode(page)).toBe('play');
});

test('photo mode freezes, changes angle, hides itself and always lets go', async ({ page }) => {
  await start(page);
  await page.evaluate(() => { window.kidlat.studio(); });
  await expect(page.locator('.hud')).toHaveClass(/off/);
  await page.locator('#freeze').click();
  const t0 = await page.evaluate(() => window.kidlat.director.clock.now);
  await page.waitForTimeout(400);
  expect(await page.evaluate(() => window.kidlat.director.clock.now)).toBe(t0);
  await page.locator('#angle').click();
  await page.locator('#long').click();
  await page.locator('#hide').click();
  await expect(page.locator('.studio')).toHaveClass(/ghost/);
  const v = page.viewportSize()!;
  await page.mouse.click(v.width * 0.6, v.height * 0.4);
  await expect(page.locator('.studio')).not.toHaveClass(/ghost/);
  const dl = page.waitForEvent('download');
  await page.locator('#shoot').click();
  expect((await dl).suggestedFilename()).toBe('bboy-kidlat-2027.jpg');
  await page.keyboard.press('Escape');
  await expect(page.locator('.hud')).not.toHaveClass(/off/);
  await expect.poll(() => page.evaluate(() => window.kidlat.director.clock.now)).toBeGreaterThan(t0);
});

test('photo mode opened from a paused, slowed sky runs, and its slow-mo button tells the truth', async ({ page }) => {
  await start(page);
  await page.locator('#slow').click();
  await page.evaluate(() => { window.kidlat.togglePause(); window.kidlat.studio(); });
  expect(await page.evaluate(() => window.kidlat.paused)).toBe(false);
  await expect(page.locator('#slowmo')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#slowmo').click();
  await expect(page.locator('#slowmo')).toHaveAttribute('aria-pressed', 'false');
  expect(await page.evaluate(() => window.kidlat.slow)).toBe(false);
});

test('a link opened in photo mode leaves no stale slow-mo button', async ({ page }) => {
  await start(page);
  await page.locator('#slow').click();
  await page.evaluate(() => { window.kidlat.studio(); });
  await page.evaluate(() => { location.hash = 'bati=WyJBbmEiLCIiLCJIaSJd'; });
  await expect(page.locator('.hud')).not.toHaveClass(/off/);
  expect(await page.evaluate(() => window.kidlat.slow)).toBe(false);
  await expect(page.locator('#slow')).toHaveAttribute('aria-pressed', 'false');
});

test('the tray folds away and comes back; W opens the World Tour', async ({ page }) => {
  await start(page);
  await page.locator('#slim').click();
  await expect(page.locator('.tray')).toBeHidden();
  await expect(page.locator('#mundo')).toBeVisible();
  await page.locator('#slim').click();
  await expect(page.locator('.tray')).toBeVisible();
  await page.locator('#sky').focus();
  await page.keyboard.press('w');
  await expect(page.locator('.ticket')).toHaveCount(16);
});

for (const [name, width, height] of [['small phone', 320, 568], ['phone', 390, 844], ['landscape phone', 844, 390], ['tablet', 820, 1180], ['desktop', 1440, 900]] as const) test(`festival screens fit a ${name}`, async ({ page }) => {
  await page.setViewportSize({ width, height });
  await start(page);
  const fits = async (what: string): Promise<void> => {
    const bad = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.bar button, .panel button, .trip button, .studio button, .living button')].filter((b) => { const r = b.getBoundingClientRect(); if (!r.width || b.closest('.chips, .tray, .grid')) return false; return r.left < -1 || r.right > innerWidth + 1 || r.height < 43; }).map((b) => `${b.id || b.textContent} ${JSON.stringify(b.getBoundingClientRect())}`));
    expect(bad, what).toEqual([]);
  };
  await fits('dock');
  await picker(page); await fits('picker');
  await page.locator('[data-place=montreal]').click(); await fits('place');
  await page.locator('#watch').click(); await expect(page.locator('.trip')).toBeVisible(); await fits('trip');
  await page.keyboard.press('Escape');
  await page.evaluate(() => { window.kidlat.studio(); }); await fits('photo mode');
  await page.evaluate(() => { window.kidlat.endStudio(); window.kidlat.living(); }); await fits('Living Sky');
});

test('quiet celebration softens sound, light and motion', async ({ page }) => {
  await start(page);
  await page.evaluate(() => { window.kidlat.quiet(); });
  expect(await page.evaluate(() => window.kidlat.store.data.settings)).toMatchObject({ reduceFlash: true, reduceMotion: true, shake: false, audio: { sfx: 0.25 } });
});

test('tapping twice while the festival loads starts one show, not two', async ({ page }) => {
  await start(page);
  await page.evaluate(() => { const k = window.kidlat; const w = window as unknown as { __venues: number }; w.__venues = 0; const set = k.world.setVenue.bind(k.world); k.world.setVenue = (a, s) => { if (a) w.__venues++; set(a, s); }; void k.travel(['paris']); void k.travel(['paris']); });
  await expect.poll(() => mode(page)).toBe('finale');
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => (window as unknown as { __venues: number }).__venues)).toBe(1);
});

test('changing quality again and again frees the old buffers', async ({ page }) => {
  await start(page);
  test.skip(await page.evaluate(() => window.kidlat.world.kind) !== 'webgl', 'WebGL only');
  const textures = (rounds: number) => page.evaluate((n) => { const k = window.kidlat; const w = k.world as unknown as { renderer: { info: { memory: { textures: number } } } }; for (let i = 0; i < n; i++) for (const q of ['low', 'medium', 'high'] as const) { k.store.data.settings.quality = q; k.applySettings(); for (let f = 0; f < 4; f++) k.world.frame(0.05, 0.05); } return w.renderer.info.memory.textures; }, rounds);
  const once = await textures(1);
  expect(await textures(3)).toBeLessThanOrEqual(once + 1);
});

for (const how of ['the button', 'Escape']) {
  test(`going home from a paused trip with ${how} starts the sky again`, async ({ page }) => {
    await start(page);
    await picker(page);
    await page.locator('#festival').click();
    await page.locator('#hold').click();
    expect(await page.evaluate(() => window.kidlat.paused)).toBe(true);
    if (how === 'Escape') await page.keyboard.press('Escape'); else await page.locator('#home').click();
    expect(await mode(page)).toBe('play');
    expect(await page.evaluate(() => window.kidlat.paused)).toBe(false);
    const t0 = await page.evaluate(() => window.kidlat.director.clock.now);
    await expect.poll(() => page.evaluate(() => window.kidlat.director.clock.now)).toBeGreaterThan(t0);
  });
}
