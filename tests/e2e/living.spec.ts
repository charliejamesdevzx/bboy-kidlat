import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { boot, expect, mode, start, test } from './helpers';

/** Draws on the sky with the mouse, points as fractions of the screen. */
async function stroke(page: Page, pts: [number, number][]): Promise<void> {
  const v = page.viewportSize()!; const at = (p: [number, number]): [number, number] => [p[0] * v.width, p[1] * v.height];
  await page.mouse.move(...at(pts[0]!)); await page.mouse.down();
  for (const p of pts.slice(1)) await page.mouse.move(...at(p));
  await page.mouse.up();
}
/** Width and height from the frame header of a JPEG. */
function jpegSize(b: Buffer): [number, number] { let i = 2; while (b[i + 1]! < 0xc0 || b[i + 1]! > 0xc2) i += 2 + b.readUInt16BE(i + 2); return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]; }
const spy = (page: Page): Promise<void> => page.evaluate(() => { const w = window as unknown as { __acts: string[] }; w.__acts = []; window.kidlat.sky!.onAct = (a) => w.__acts.push(a); });
const acts = (page: Page): Promise<string[]> => page.evaluate(() => (window as unknown as { __acts: string[] }).__acts);
const round = (n: number, r: number, cx = 0.5, cy = 0.28): [number, number][] => Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * Math.PI * 2.1; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.6]; });

test('Living Sky: every gesture answers, nothing launches by accident, and leaving puts it all back', async ({ page }) => {
  await start(page);
  const before = await page.evaluate(() => window.__fired.length);
  await page.locator('#living').click(); expect(await mode(page)).toBe('living');
  await expect(page.locator('#lesson')).toBeVisible(); await spy(page);
  await stroke(page, Array.from({ length: 16 }, (_, i) => [0.2 + i * 0.035, 0.28 + Math.sin(i * 0.45) * 0.09]));
  await expect(page.locator('#lesson')).toHaveCount(0);
  await stroke(page, round(24, 0.16));
  await stroke(page, Array.from({ length: 12 }, (_, i) => [0.1 + i * 0.07, 0.2]));
  await stroke(page, [[0.5, 0.3]]);
  const got = await acts(page); expect(got.slice(0, 3)).toEqual(['bend', 'galaxy', 'curtain']);
  expect(await page.evaluate(() => window.__fired.length)).toBe(before);
  await page.locator('#l-done').click(); expect(await mode(page)).toBe('play');
  expect(await page.evaluate(() => [window.kidlat.sky, window.kidlat.world.field.count])).toEqual([null, 0]);
  await expect(page.locator('.bar')).toBeVisible();
});

test('Living Sky: two fingers grow the sky', async ({ page }) => {
  await start(page); await page.locator('#living').click(); await spy(page);
  const grow = await page.evaluate(async () => {
    const c = window.kidlat.canvas; const w = innerWidth / 2; const h = innerHeight * 0.3; let most = 0;
    const send = (type: string, id: number, x: number): void => { c.dispatchEvent(new PointerEvent(type, { pointerId: id, clientX: x, clientY: h, button: 0, bubbles: true, pointerType: 'touch' })); };
    send('pointerdown', 11, w - 20); send('pointerdown', 12, w + 20);
    for (let i = 1; i < 14; i++) { send('pointermove', 11, w - 20 - i * 8); send('pointermove', 12, w + 20 + i * 8); await new Promise((r) => setTimeout(r, 40)); most = Math.max(most, ...Array.from({ length: 4 }, (_, j) => window.kidlat.world.field.b[j * 4 + 2]!)); }
    send('pointerup', 11, 0); send('pointerup', 12, 0); return most;
  });
  expect(grow).toBeGreaterThan(0.1); expect(await acts(page)).toEqual(['grow']);
});

test('Living Sky: the keyboard can do all of it', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard');
  await start(page); await page.keyboard.press('l'); expect(await mode(page)).toBe('living'); await spy(page);
  for (const k of ['ArrowRight', '+', '-', 'g', 'c']) await page.keyboard.press(k);
  expect(await acts(page)).toEqual(['bend', 'grow', 'shrink', 'galaxy', 'curtain']);
  await page.keyboard.press('2'); await expect(page.locator('.caption')).toContainText('Ibong Kidlat'); expect(await acts(page)).toContain('react');
  await page.keyboard.press('Escape'); expect(await mode(page)).toBe('play');
});

test('two fireworks that belong together find each other in free play', async ({ page }) => {
  await start(page);
  await page.evaluate(() => { const k = window.kidlat; k.selected = 'kidlat'; k.launch(null); k.selected = 'nagaoka'; k.launch(null); });
  await expect(page.locator('.caption')).toContainText('Ibong Kidlat', { timeout: 20_000 });
});

test('BEST OF BBOY KIDLAT: from the title screen, hands over the sky, can be skipped and replayed', async ({ page }) => {
  await boot(page); await page.locator('#go-best').click();
  await page.waitForFunction(() => window.kidlat.mode === 'finale' && !!document.querySelector('#home'), null, { timeout: 20_000 });
  // Straight to the player's turn. The show cancels late work itself when it is skipped.
  await page.evaluate(() => { window.kidlat.director.onInvite(true); });
  expect(await page.evaluate(() => !!window.kidlat.sky)).toBe(true); await spy(page);
  await stroke(page, Array.from({ length: 12 }, (_, i) => [0.2 + i * 0.05, 0.3 + Math.sin(i * 0.6) * 0.08])); expect(await acts(page)).toEqual(['bend']);
  await page.evaluate(() => { window.kidlat.director.onInvite(false); }); expect(await page.evaluate(() => window.kidlat.sky)).toBeNull();
  await page.locator('#home').click(); await page.waitForFunction(() => window.kidlat.mode === 'play'); expect(await mode(page)).toBe('play');
  await page.locator('#best').click(); await page.waitForFunction(() => window.kidlat.mode === 'finale' && !!document.querySelector('#home'));
});

test('photo and director mode: every control works and leaves no trace', async ({ page }) => {
  await start(page); await page.evaluate(() => { window.kidlat.studio(); });
  for (const id of ['freeze', 'slowmo', 'long', 'director']) { await page.locator(`#${id}`).click(); await expect(page.locator(`#${id}`)).toHaveAttribute('aria-pressed', 'true'); }
  expect(await page.evaluate(() => [window.kidlat.frozen, window.kidlat.slow])).toEqual([true, true]);
  await page.locator('#exposure').fill('1.4'); await page.locator('#tails').fill('2');
  await page.locator('#frame').click(); await page.locator('#frame').click(); await expect(page.locator('#frame')).toContainText('1:1');
  const box = (await page.locator('.frame').boundingBox())!; expect(Math.abs(box.width - box.height)).toBeLessThan(2);
  const file = page.waitForEvent('download'); await page.locator('#shoot').click(); const d = await file; expect(d.suggestedFilename()).toBe('bboy-kidlat-2027.jpg');
  const [w, h] = jpegSize(readFileSync(await d.path())); expect(Math.abs(w - h)).toBeLessThan(2);
  await page.evaluate(() => { document.querySelector<HTMLElement>('#done')?.click(); });
  expect(await page.evaluate(() => [window.kidlat.frozen, window.kidlat.slow])).toEqual([false, false]); await expect(page.locator('.frame')).toHaveCount(0);
});

test('records a clip to a file on this device', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'the button is only there where the browser can record');
  await start(page); await page.evaluate(() => { window.kidlat.studio(); });
  const file = page.waitForEvent('download', { timeout: 30_000 });
  await page.locator('#record').click(); await expect(page.locator('#record')).toHaveAttribute('aria-pressed', 'true'); await page.waitForTimeout(2500); await page.locator('#record').click();
  const d = await file; expect(d.suggestedFilename()).toMatch(/^bboy-kidlat-2027\.(mp4|webm)$/);
});
