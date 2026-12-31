import type { Page } from '@playwright/test';
import { advance, expect, fired, mode, start, test } from './helpers';

const blur = (page: Page) => page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];

test.beforeEach(async ({ page }) => {
  await start(page);
  await blur(page);
});

test('space and digits launch', async ({ page }) => {
  const before = (await fired(page)).length;
  await page.keyboard.press('Space');
  await page.keyboard.press('2');
  expect((await fired(page)).slice(before)).toEqual(['opus', 'opus']);
  await page.keyboard.press('9');
  expect((await fired(page)).at(-1)).toBe(await page.evaluate(() => window.kidlat.selected));
});

test('arrows move the selection and wrap', async ({ page }) => {
  const selected = () => page.evaluate(() => window.kidlat.selected);
  expect(await selected()).toBe('shuffle');
  await page.keyboard.press('ArrowRight');
  expect(await selected()).toBe('kidlat');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  expect(await selected()).toBe('dragonkidlat');
});

test('f starts the finale and Escape leaves it', async ({ page }) => {
  await page.keyboard.press('f');
  expect(await mode(page)).toBe('finale');
  await page.keyboard.press('Escape');
  expect(await mode(page)).toBe('play');
});

test('Escape closes a panel', async ({ page }) => {
  await page.locator('.tools button').last().click();
  await expect(page.locator('.panel')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('.panel')).toHaveCount(0);
});

test('the konami code unlocks a secret', async ({ page }) => {
  for (const k of KONAMI) await page.keyboard.press(k);
  await advance(page, 0.1);
  expect(await fired(page)).toContain('konami');
});

test('typing "rice" unlocks Unlimited Rice and adds its sachet', async ({ page }) => {
  await page.keyboard.type('rice');
  await advance(page, 0.1);
  expect(await fired(page)).toContain('rice');
  await expect(page.locator('.tray [data-id="rice"]')).toBeAttached();
  expect(await mode(page)).toBe('play'); // the letters did not trigger shortcuts
});

test('typing "commit" does not toggle mute half way', async ({ page }) => {
  await page.keyboard.type('commit');
  await advance(page, 0.1);
  expect(await fired(page)).toContain('commit');
  expect(await page.evaluate(() => window.kidlat.store.data.settings.audio.muted)).toBe(false);
});

test('seven taps on the logo unlock the secret protocol', async ({ page }) => {
  for (let i = 0; i < 7; i++) await page.locator('.logo').click();
  await advance(page, 0.1);
  expect(await fired(page)).toContain('secret');
});
