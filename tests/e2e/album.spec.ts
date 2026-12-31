import type { Page } from '@playwright/test';
import { expect, mode, start, test } from './helpers';

const enter = async (page: Page): Promise<void> => {
  await start(page);
  await page.evaluate(() => (window.kidlat as unknown as { album(): void }).album());
  await expect(page.locator('.album')).toBeVisible();
};

test('Soundtrack: plays, seeks, changes track, and closing puts the sky back', async ({ page }) => {
  await enter(page);
  expect(await mode(page)).toBe('album');
  expect(await page.locator('.alb-track').count()).toBeGreaterThanOrEqual(20);
  await page.locator('#alb-play').click();
  await expect(page.locator('.album')).toHaveClass(/playing/);
  await page.locator('#alb-next').click();
  await expect(page.locator('#alb-t-hanabi')).toHaveAttribute('aria-current', 'true');
  await page.locator('#alb-seek').fill('15');
  await expect(page.locator('.alb-seek .alb-time').first()).toHaveText(/0:1[5-9]/);
  await page.locator('#alb-close').click();
  await expect(page.locator('.album')).toHaveCount(0);
  expect(await mode(page)).toBe('play');
});

test('Soundtrack: keyboard', async ({ page }) => {
  await enter(page);
  await expect(page.locator('#alb-play')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('.album')).toHaveClass(/playing/);
  await page.keyboard.press('p');
  await expect(page.locator('.album')).not.toHaveClass(/playing/);
  await page.locator('#alb-t-paris').focus();
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('#alb-t-hongkong')).toBeFocused();
  await page.keyboard.press('Escape');
  expect(await mode(page)).toBe('play');
});

test('Soundtrack: no sideways scroll, and every control is big enough to touch', async ({ page }) => {
  await enter(page);
  for (const [width, height] of [[320, 568], [390, 844], [844, 390], [1280, 720]] as const) {
    await page.setViewportSize({ width, height });
    const bad = await page.evaluate(() => {
      const a = document.querySelector('.album')!;
      const small = [...a.querySelectorAll('button, input')].filter((e) => { const r = e.getBoundingClientRect(); return r.height < 44 || r.width < 44; }).map((e) => e.id);
      return { wide: a.scrollWidth - a.clientWidth, small };
    });
    expect(bad).toEqual({ wide: 0, small: [] });
  }
});
