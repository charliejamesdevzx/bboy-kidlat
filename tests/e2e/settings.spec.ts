import type { Page } from '@playwright/test';
import { advance, boot, expect, openPanel, start, test } from './helpers';

const settings = (page: Page) => page.evaluate(() => window.kidlat.store.data.settings);
const openSettings = (page: Page) => openPanel(page, /^Settings$/);

test('language switches on the title screen and persists', async ({ page }) => {
  await boot(page);
  await expect(page.locator('#go')).toHaveText('SINDIHAN NA!');
  await page.locator('.langs button', { hasText: 'English' }).click();
  await expect(page.locator('#go')).toHaveText('LIGHT IT UP!');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await page.locator('.langs button', { hasText: 'Bisaya' }).click();
  await expect(page.locator('#go')).toHaveText('SINDIHI NA!');
  await page.reload();
  await expect(page.locator('#go')).toHaveText('SINDIHI NA!');
});

test('language switches from the settings panel', async ({ page }) => {
  await start(page);
  await openSettings(page);
  await page.locator('.panel select').first().selectOption('en');
  await expect(page.locator('#auto')).toHaveText('Auto');
  await expect(page.locator('#slow')).toHaveText('Slow-mo');
  await expect(page.locator('.chip[data-g="legend"]')).toHaveText('Legends');
});

test('settings persist across a reload', async ({ page }) => {
  await start(page);
  await openSettings(page);
  await page.locator('.panel select').nth(1).selectOption('low');
  await page.locator('.panel input[type="range"]').nth(0).fill('0.35');
  await page.locator('.panel input[type="range"]').nth(1).fill('0.1');
  await page.locator('.panel input[type="range"]').nth(3).fill('0.5');
  const boxes = page.locator('.panel input[type="checkbox"]');
  await boxes.nth(0).uncheck();
  await boxes.nth(3).uncheck();
  const saved = await settings(page);
  expect(saved).toMatchObject({ quality: 'low', bloom: false, shake: false, density: 0.5, audio: { master: 0.35, music: 0.1 } });
  await page.reload();
  await page.waitForFunction(() => !!window.kidlat?.world);
  expect(await settings(page)).toEqual(saved);
});

test('mute button, M key and volume reach the audio engine', async ({ page }) => {
  await start(page);
  const levels = () => page.evaluate(() => (window.kidlat.audio as unknown as { levels: { muted: boolean; master: number } }).levels);
  const button = page.locator('.tools button').first();
  await button.click();
  expect((await levels()).muted).toBe(true);
  await expect(button).toHaveAttribute('aria-label', /Tunog/);
  await page.evaluate(() => (document.activeElement as HTMLElement).blur());
  await page.keyboard.press('m');
  expect((await levels()).muted).toBe(false);
  await button.click();
  await openSettings(page);
  await page.locator('.panel input[type="range"]').first().fill('0.45');
  expect(await levels()).toMatchObject({ muted: false, master: 0.45 }); // moving the volume unmutes
});

test('the current group chip stays highlighted after the HUD redraws', async ({ page }) => {
  await start(page);
  const current = page.locator('.chip[aria-pressed="true"]');
  await expect(current).toHaveCount(1);
  await page.locator('.tools button').first().click(); // mute redraws the HUD
  await expect(current).toHaveCount(1);
});

test('reduced motion is respected from the first visit', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await start(page);
  expect(await settings(page)).toMatchObject({ reduceMotion: true, reduceFlash: true, shake: false });
  await page.locator('#finale').click();
  await advance(page, 52);
  await expect(page.locator('.end h2')).toBeVisible();
});

test('the gentler-lights box on the title screen is remembered', async ({ page }) => {
  await boot(page);
  await page.locator('.note input').check();
  expect((await settings(page)).reduceFlash).toBe(true);
});
