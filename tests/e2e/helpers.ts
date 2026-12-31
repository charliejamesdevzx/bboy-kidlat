import { expect, test as base, type Page } from '@playwright/test';
import type { App } from '../../src/ui/app';

declare global {
  interface Window {
    kidlat: App;
    __fired: string[];
    __calls: { id: string; at: { x: number; y: number } | null; from?: number }[];
    __copied: string[];
  }
}

export const NEW_YEAR_PH = Date.parse('2026-12-31T16:00:00Z');
/** A month before midnight, so the real countdown never interrupts a test. */
export const CALM = Date.parse('2026-12-01T00:00:00Z');

export interface Problems { console: string[]; failed: string[]; foreign: string[] }

/** Every test also fails on uncaught page errors. */
export const test = base.extend<{ problems: Problems }>({
  problems: [
    async ({ page, baseURL }, use) => {
      const problems: Problems = { console: [], failed: [], foreign: [] };
      const origin = new URL(baseURL!).origin;
      const pageErrors: string[] = [];
      page.on('pageerror', (e) => pageErrors.push(String(e)));
      page.on('console', (m) => { if (m.type() === 'error') problems.console.push(m.text()); });
      page.on('requestfailed', (r) => problems.failed.push(`${r.url()} ${r.failure()?.errorText}`));
      page.on('response', (r) => { if (r.status() >= 400) problems.failed.push(`${r.status()} ${r.url()}`); });
      page.on('request', (r) => { const u = new URL(r.url()); if (/^https?:|^wss?:/.test(u.protocol) && u.origin !== origin) problems.foreign.push(r.url()); });
      await use(problems);
      expect(pageErrors, 'uncaught page errors').toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };

export async function boot(page: Page, o: { query?: string; hash?: string; now?: number } = {}): Promise<void> {
  await page.clock.setFixedTime(o.now ?? CALM);
  await page.addInitScript(() => {
    // Capture share links instead of opening a native share sheet or touching the real clipboard.
    window.__copied = [];
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t: string) => void window.__copied.push(t) }, configurable: true });
  });
  await page.goto(`/?debug${o.query ? `&${o.query}` : ''}${o.hash ?? ''}`);
  await page.waitForFunction(() => !!window.kidlat?.world && !!document.querySelector('#go'));
  await page.evaluate(() => {
    const d = window.kidlat.director;
    window.__fired = [];
    window.__calls = [];
    const fired = d.onFired;
    d.onFired = (id) => { window.__fired.push(id); fired(id); };
    const fire = d.fire.bind(d);
    d.fire = (id, at, opts) => { window.__calls.push({ id, at: at && { x: at.x, y: at.y }, from: opts?.from }); return fire(id, at, opts); };
  });
}

/** Moves show time forward in small steps without waiting for frames. */
export async function advance(page: Page, seconds: number): Promise<void> {
  await page.evaluate((s) => {
    for (let t = 0; t < s; t += 0.05) window.kidlat.director.clock.advance(0.05);
  }, seconds);
}

export async function start(page: Page, o: Parameters<typeof boot>[1] = {}): Promise<void> {
  await boot(page, o);
  await page.locator('#go').click();
  await expect.poll(() => page.evaluate(() => window.kidlat.mode)).toBe('play');
  await advance(page, 2.2);
  await expect(page.locator('.hud')).not.toHaveClass(/off/);
  await expect(page.locator('#finale')).toBeVisible();
}

export const fired = (page: Page): Promise<string[]> => page.evaluate(() => window.__fired);
export const mode = (page: Page): Promise<string> => page.evaluate(() => window.kidlat.mode);
/** A spot of open sky: nothing but the canvas under it. */
export async function sky(page: Page, fx = 0.6, fy = 0.36): Promise<{ x: number; y: number }> {
  const v = page.viewportSize()!;
  const p = { x: Math.round(v.width * fx), y: Math.round(v.height * fy) };
  expect(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.id, p)).toBe('sky');
  return p;
}

export async function openPanel(page: Page, label: RegExp): Promise<void> {
  await page.locator('.tools button').last().click();
  await page.locator('.panel .item, .panel .row button').filter({ hasText: label }).first().click();
}
