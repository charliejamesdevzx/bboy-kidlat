import { readdirSync, readFileSync, statSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { basename, extname, join } from 'node:path';
import type { BrowserContext, Page } from '@playwright/test';
import { advance, expect, test } from './helpers';

/** The build under test. A release B is made from it in memory: every script renamed, a new worker version, a marked title. */
const DIST = process.env.KIDLAT_DIST ?? 'dist';
const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2', '.png': 'image/png' };
type Files = Map<string, Buffer>;

function read(dir: string, prefix = ''): Files {
  const out: Files = new Map();
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) for (const [k, v] of read(path, `${prefix}/${name}`)) out.set(k, v);
    else out.set(`${prefix}/${name}`, readFileSync(path));
  }
  return out;
}

function release(from: Files, tag: string): Files {
  const scripts = [...from.keys()].filter((p) => p.startsWith('/assets/') && p.endsWith('.js')).map((p) => basename(p));
  const rename = (s: string): string => scripts.reduce((t, n) => t.replaceAll(n, n.replace(/\.js$/, `-${tag}.js`)), s);
  return new Map([...from].map(([path, body]) => {
    if (!/\.(html|js|css)$/.test(path)) return [path, body];
    let text = rename(body.toString());
    if (path === '/sw.js') text = text.replace(/'kidlat-[0-9a-f]+'/, `'kidlat-${tag}'`);
    if (path === '/index.html') text = text.replace('<title>', `<title>[${tag}] `);
    return [rename(path), Buffer.from(text)];
  }));
}

interface Site {
  url: string;
  /** What the host serves now. Like the real one, it forgets the older release's files. */
  files: Files;
  broken: (path: string) => boolean;
  delay: (path: string) => number;
  down: boolean;
}

const A = read(DIST);
const B = release(A, 'b');
const C = release(A, 'c');
const CSP = (JSON.parse(readFileSync('vercel.json', 'utf8')) as { headers: { headers: { key: string; value: string }[] }[] })
  .headers[0]!.headers.find((h) => h.key === 'Content-Security-Policy')!.value;
const cacheOf = (files: Files): string => /'(kidlat-[^']+)'/.exec(files.get('/sw.js')!.toString())![1]!;
const listOf = (files: Files): string[] => JSON.parse(/const ASSETS = (\[.*?\]);/.exec(files.get('/sw.js')!.toString())![1]!) as string[];
const isScript = (p: string): boolean => p.startsWith('/assets/') && p.endsWith('.js');

let server: Server;
let site: Site;

test.beforeEach(async ({ browserName }) => {
  test.skip(browserName !== 'chromium', 'service workers are driven reliably on chromium only');
  site = { url: '', files: A, broken: () => false, delay: () => 0, down: false };
  server = createServer((req, res) => {
    const path = new URL(req.url!, 'http://x').pathname;
    // A dropped connection is what being offline looks like to the worker.
    if (site.down) return void req.socket.destroy();
    const body = site.files.get(path === '/' ? '/index.html' : path);
    const status = site.broken(path) ? 503 : body ? 200 : 404;
    setTimeout(() => {
      // no-store: only the worker's own cache may save a test, never the browser's HTTP cache.
      res.writeHead(status, { 'content-type': TYPES[extname(path) || '.html'] ?? 'application/octet-stream', 'cache-control': 'no-store', 'content-security-policy': CSP });
      res.end(status === 200 ? body : 'no');
    }, site.delay(path));
  });
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
  site.url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/?debug`;
});
test.afterEach(async () => {
  server?.closeAllConnections();
  await new Promise((ok) => (server ? server.close(ok) : ok(null)));
});

const cacheNames = (page: Page): Promise<string[]> => page.evaluate(async () => (await caches.keys()).sort());
const booted = (page: Page): Promise<unknown> => page.waitForFunction(() => !!window.kidlat?.world && !!document.querySelector('#go'), undefined, { timeout: 15_000 });

async function open(page: Page): Promise<void> {
  await page.goto(site.url);
  await booted(page);
}

/** The worker of this release is installed, active and in charge of the page. */
async function settled(page: Page, files: Files): Promise<void> {
  await expect.poll(() => page.evaluate(async (name) => {
    const reg = await navigator.serviceWorker.getRegistration();
    return reg?.active?.state === 'activated' && !reg.installing && !reg.waiting && !!navigator.serviceWorker.controller && (await caches.has(name));
  }, cacheOf(files)), { timeout: 40_000 }).toBe(true);
}

/** Waits until an update attempt has started and ended, however it went. */
async function updateTried(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const reg = (await navigator.serviceWorker.getRegistration())!;
    await reg.update().catch(() => {});
    const w = reg.installing;
    if (w && w.state === 'installing') await new Promise<void>((ok) => w.addEventListener('statechange', () => { if (w.state !== 'installing') ok(); }));
  });
}

/** Which release the page is, and proof that its scripts run: it booted with the real renderer. */
async function expectRelease(page: Page, tag: '' | 'b' | 'c'): Promise<void> {
  await booted(page);
  expect(await page.title()).toMatch(tag ? new RegExp(`^\\[${tag}\\] `) : /^BBOY/);
  const scripts = await page.evaluate(() => performance.getEntriesByType('resource').map((r) => r.name).filter((n) => n.endsWith('.js') && n.includes('/assets/')));
  expect(scripts.length).toBeGreaterThanOrEqual(2);
  // Compared with the release's own list: a content hash can itself end in "-b" or "-c".
  const own = [...(tag === 'b' ? B : tag === 'c' ? C : A).keys()];
  for (const s of scripts) expect(own).toContain(new URL(s).pathname);
  expect(await page.evaluate(() => window.kidlat.world.constructor.name === 'Fallback2D')).toBe(false);
}

async function goOffline(context: BrowserContext): Promise<void> {
  site.down = true;
  await context.setOffline(true);
}

async function worldTour(page: Page): Promise<void> {
  await page.locator('#go').click();
  await advance(page, 3);
  await page.locator('#mundo').click();
  await expect(page.locator('.ticket')).toHaveCount(16);
}

test('the first visit caches exactly the build and nothing else', async ({ page }) => {
  await open(page);
  await settled(page, A);
  await page.evaluate(() => Promise.all(['/og.jpg', '/robots.txt', '/icon-180.png', '/nothing-here'].map((u) => fetch(u))));
  const cached = await page.evaluate(async () => {
    const out: Record<string, string[]> = {};
    for (const k of await caches.keys()) out[k] = (await (await caches.open(k)).keys()).map((r) => new URL(r.url).pathname).sort();
    return out;
  });
  expect(cached).toEqual({ [cacheOf(A)]: listOf(A).sort() });
});

test('a new release arrives on the next load, and only two are ever kept', async ({ page }) => {
  test.setTimeout(150_000);
  await open(page);
  await settled(page, A);
  site.files = B;
  await page.reload();
  await expectRelease(page, 'b');
  await settled(page, B);
  await expect.poll(() => cacheNames(page)).toEqual([cacheOf(A), cacheOf(B)].sort());
  site.files = C;
  await page.reload();
  await expectRelease(page, 'c');
  await settled(page, C);
  await expect.poll(() => cacheNames(page)).toEqual([cacheOf(B), cacheOf(C)].sort());
});

test('an interrupted install leaves nothing behind and the old release plays offline', async ({ page, context }) => {
  await open(page);
  await settled(page, A);
  site.files = B;
  site.broken = (p) => p.includes('/festival');
  await page.reload();
  await updateTried(page);
  await expect.poll(() => cacheNames(page)).toEqual([cacheOf(A)]);
  await goOffline(context);
  await page.reload();
  await expectRelease(page, '');
  await worldTour(page);
});

for (const [name, broken] of [['all of its scripts', isScript], ['only its renderer chunk', (p: string) => p.includes('/stage')]] as const) {
  test(`a new page with ${name} failing gives the old release instead`, async ({ page }) => {
    await open(page);
    await settled(page, A);
    site.files = B;
    site.broken = broken;
    await page.reload();
    await expectRelease(page, '');
    await worldTour(page);
    // Once the deploy is whole again the new release comes through.
    site.broken = () => false;
    await page.reload();
    await expectRelease(page, 'b');
  });
}

test('an error page or a very slow page gives the saved one', async ({ page }) => {
  await open(page);
  await settled(page, A);
  site.broken = (p) => p === '/';
  await page.reload();
  await expectRelease(page, '');
  site.broken = () => false;
  site.delay = (p) => (p === '/' ? 20_000 : 0);
  const t0 = Date.now();
  await page.reload();
  await expectRelease(page, '');
  expect(Date.now() - t0).toBeLessThan(12_000);
});

test('a page from another release fails the install', async ({ page }) => {
  await open(page);
  await settled(page, A);
  // Half propagated: the new worker and files are there, "/" is still the old page, and the old files are still served.
  site.files = new Map([...A, ...B, ['/index.html', A.get('/index.html')!]]);
  await updateTried(page);
  await expect.poll(() => cacheNames(page)).toEqual([cacheOf(A)]);
});

test('a tab on the old release can still load the festival after the new one took over', async ({ page, context }) => {
  await open(page);
  await settled(page, A);
  site.files = B;
  const second = await context.newPage();
  await open(second);
  await settled(second, B);
  await expect.poll(async () => (await cacheNames(second)).length).toBe(2);
  await worldTour(page);
});

test('the new release reloads and runs the World Tour offline', async ({ page, context }) => {
  await open(page);
  await settled(page, A);
  site.files = B;
  await page.reload();
  await settled(page, B);
  await goOffline(context);
  await page.reload();
  await expectRelease(page, 'b');
  await worldTour(page);
});

test('going offline before the first install finished breaks nothing', async ({ page, context }) => {
  // The festival file never arrives, so the install is still under way when the network goes.
  site.delay = (p) => (p.includes('/festival') ? 60_000 : 0);
  await open(page);
  await expect.poll(() => page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration())?.installing)).toBe(true);
  await goOffline(context);
  server.closeAllConnections();
  await page.locator('#go').click();
  await advance(page, 3);
  expect(await page.evaluate(() => window.kidlat.mode)).toBe('play');
  await expect.poll(() => cacheNames(page)).toEqual([]);
  site.down = false;
  site.delay = () => 0;
  await context.setOffline(false);
  await page.reload();
  await booted(page);
  await settled(page, A);
});
