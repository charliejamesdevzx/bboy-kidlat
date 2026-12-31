import { readFile } from 'node:fs/promises';
import type { Download, Page } from '@playwright/test';
import { advance, boot, expect, fired, mode, openPanel, start, test } from './helpers';

const b64 = (v: unknown) => Buffer.from(JSON.stringify(v)).toString('base64url');

async function expectJpeg(d: Download, name: string): Promise<void> {
  expect(d.suggestedFilename()).toBe(name);
  const bytes = await readFile(await d.path());
  expect(bytes.subarray(0, 3)).toEqual(Buffer.from([0xff, 0xd8, 0xff]));
  expect(bytes.length).toBeGreaterThan(20_000);
}

const lastLink = async (page: Page): Promise<string> => {
  await expect.poll(() => page.evaluate(() => window.__copied.length)).toBeGreaterThan(0);
  return page.evaluate(() => window.__copied.at(-1)!);
};

test('photo download is a real JPEG', async ({ page }) => {
  await start(page);
  await advance(page, 1);
  await page.waitForTimeout(300);
  const [download] = await Promise.all([page.waitForEvent('download'), page.locator('.tools button[title="Kumuha ng litrato"]').click()]);
  await expectJpeg(download, 'bboy-kidlat-2027.jpg');
});

test('greeting card download and greeting link', async ({ page }) => {
  await start(page);
  await openPanel(page, /Magpadala ng bati/);
  await page.locator('.panel input').nth(0).fill('Nanay');
  await page.locator('.panel input').nth(1).fill('Junjun');
  await page.locator('.panel textarea').fill('Manigong Bagong Taon <3 ñ 🎆');
  const [download] = await Promise.all([page.waitForEvent('download'), page.locator('.panel .row button').first().click()]);
  await expectJpeg(download, 'bati-2027.jpg');
  await page.locator('.panel .row button').nth(1).click();
  const url = await lastLink(page);
  expect(url).toContain('#bati=');
  expect(url).not.toContain('debug');

  await page.goto('about:blank');
  await boot(page, { hash: new URL(url).hash });
  await expect(page.locator('.shared')).toContainText('Junjun');
  await page.locator('#go').click();
  await advance(page, 6);
  await expect(page.locator('.caption b')).toContainText('Nanay!');
  await expect(page.locator('.caption span')).toContainText('Manigong Bagong Taon 3 ñ 🎆');
});

test('lab: design, save, share and reopen', async ({ page }) => {
  await start(page);
  await openPanel(page, /Fireworks Lab/);
  await page.locator('.panel input[type="text"]').fill('Sinulog Spark');
  await page.locator('.panel select').first().selectOption('heart');
  await page.locator('.panel input[type="color"]').first().fill('#ff0000');
  const row = page.locator('.panel .row button');
  await row.nth(0).click();
  await row.nth(2).click();
  await expect(page.locator('.panel .saved')).toContainText('Sinulog Spark');
  await page.locator('.panel .row button').nth(3).click();
  const url = await lastLink(page);
  expect(url).toContain('#lab=');
  expect(await page.evaluate(() => window.kidlat.store.data.achievements)).toContain('artist');

  await page.evaluate(() => localStorage.clear());
  await page.goto('about:blank');
  await boot(page, { hash: new URL(url).hash });
  await expect(page.locator('.shared')).toContainText('Sinulog Spark');
  await page.locator('#go').click();
  await advance(page, 6);
  expect(await page.evaluate(() => window.kidlat.store.data.lab)).toMatchObject({ name: 'Sinulog Spark', pattern: 'heart', c1: '#ff0000' });
});

test('composer: arrange, play, share and reopen', async ({ page }) => {
  await start(page);
  await openPanel(page, /Show Composer/);
  await page.locator('.panel .pick button', { hasText: 'Lechon' }).click();
  await page.locator('.panel .cell').nth(0).click();
  await page.locator('.panel .cell').nth(20).click();
  await expect(page.locator('.panel .cell.on')).toHaveCount(2);
  const before = (await fired(page)).length;
  await page.locator('.panel .row button').nth(0).click();
  await advance(page, 13);
  expect((await fired(page)).slice(before)).toEqual(['lechon', 'lechon']);
  await page.locator('.panel .row button').nth(1).click();
  const url = await lastLink(page);
  expect(url).toContain('#show=');
  await page.locator('.panel .row button').nth(2).click();
  await expect(page.locator('.panel .cell.on')).toHaveCount(0);

  await page.goto('about:blank');
  await boot(page, { hash: new URL(url).hash });
  await page.locator('#go').click();
  await advance(page, 18);
  expect(await fired(page)).toEqual(['kidlat', 'lechon', 'lechon']);
});

test('a link pasted while playing runs straight away', async ({ page }) => {
  await start(page);
  await page.evaluate((h) => { location.hash = h; }, `bati=${b64(['Kuya', '', 'hello'])}`);
  await expect(page.locator('.caption b')).toContainText('Kuya!');
});

test('a link pasted during the finale ends it and runs', async ({ page }) => {
  await start(page);
  await page.locator('#finale').click();
  await page.evaluate((h) => { location.hash = h; }, `bati=${b64(['Kuya', '', 'hello'])}`);
  await expect(page.locator('.caption b')).toContainText('Kuya!');
  expect(await page.evaluate(() => window.kidlat.mode)).toBe('play');
  await expect(page.locator('.hud')).not.toHaveClass(/off/);
});

const hostile: [string, string][] = [
  ['not base64', '#bati=%%%'],
  ['not json', '#lab=AAAA'],
  ['prototype pollution', `#bati=${b64({ __proto__: { x: 1 } })}`],
  ['oversized', `#bati=${b64(['a'.repeat(5000), '', 'b'])}`],
  ['unknown firework ids', `#show=${b64([[0, '__proto__'], [1, 'constructor']])}`],
  ['script injection key', '#<img src=x onerror=alert(1)>'],
];
for (const [name, hash] of hostile) {
  test(`hostile hash is ignored: ${name}`, async ({ page, problems }) => {
    let dialogs = 0;
    page.on('dialog', (d) => { dialogs++; void d.dismiss(); });
    await boot(page, { hash });
    await expect(page.locator('.shared')).toHaveCount(0);
    await page.locator('#go').click();
    await advance(page, 8);
    expect(await mode(page)).toBe('play');
    expect(dialogs).toBe(0);
    expect(problems.console).toEqual([]);
  });
}

test('markup in a shared greeting is shown as plain text', async ({ page }) => {
  await boot(page, { hash: `#bati=${b64(['<b>x</b>', '<img src=x onerror=alert(1)>', '\u202Eevil <script>'])}` });
  await page.locator('#go').click();
  await advance(page, 6);
  await expect(page.locator('#ui img, #ui script, .caption b b')).toHaveCount(0);
  expect(await page.locator('.caption').textContent()).not.toMatch(/[<>\u202E]/);
});
