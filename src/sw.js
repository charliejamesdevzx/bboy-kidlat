// Filled in at build time by vite.config.ts.
/* global Request, Response, setTimeout */
const CACHE = 'kidlat-__VERSION__';
const ASSETS = __ASSETS__;
/** A navigation slower than this gets the saved page. */
const WAIT = 4000;
/** Every hashed file a built page names: its tags, plus the lazy chunks listed in its release meta. */
const FILES = /\/assets\/[^"'\s>]+/g;
/** Files of a newer release, checked before its page was shown, so that page does not have to fetch them again. */
const held = new Map();

/** The current release first, so unhashed files never come from the older one. */
const saved = async (req) => (await caches.match(req, { cacheName: CACHE, ignoreVary: true })) ?? caches.match(req, { ignoreVary: true });

async function precache() {
  const had = await caches.has(CACHE);
  try {
    const cache = await caches.open(CACHE);
    // Unhashed files must not come stale out of the HTTP cache.
    await cache.addAll(ASSETS.filter((u) => u !== '/').map((u) => new Request(u, u.startsWith('/assets/') ? {} : { cache: 'no-cache' })));
    const page = await fetch('/', { cache: 'no-cache' });
    // A half-propagated deploy can still serve another release's page: fail and try again later.
    if (!page.ok || ((await page.clone().text()).match(FILES) ?? []).some((f) => !ASSETS.includes(f))) throw new Error('page and files differ');
    // The page goes in last, so a cache that has it is complete.
    await cache.put('/', page);
  } catch (err) {
    if (!had) await caches.delete(CACHE);
    throw err;
  }
}

/** Keeps this release and the one before it: tabs still open on that one lazy-load its chunks. */
async function prune() {
  const others = (await caches.keys()).filter((k) => k.startsWith('kidlat-') && k !== CACHE);
  let previous;
  for (const k of [...others].reverse()) {
    if (await caches.match('/', { cacheName: k, ignoreVary: true })) { previous = k; break; }
  }
  await Promise.all(others.filter((k) => k !== previous).map((k) => caches.delete(k)));
}

async function hold(path) {
  if (await caches.match(path, { ignoreVary: true })) return;
  const res = await fetch(path);
  if (!res.ok) throw new Error(`${res.status} ${path}`);
  // Read the whole body: a file cut off half way has not arrived.
  held.set(new URL(path, location.origin).href, new Response(await res.blob(), res));
}

/** The server's page, but only if everything it needs can be had. */
async function fresh(request, old) {
  const res = await fetch(request);
  if (res.type === 'opaqueredirect') return res;
  if (!res.ok) return undefined;
  const html = await res.clone().text();
  if (html !== (await old.text())) await Promise.all([...new Set(html.match(FILES))].map(hold));
  return res;
}

async function navigate(request) {
  const old = await saved('/');
  if (!old) return fetch(request);
  const late = new Promise((done) => setTimeout(done, WAIT));
  return (await Promise.race([fresh(request, old.clone()).catch(() => undefined), late])) ?? old;
}

self.addEventListener('install', (e) => { e.waitUntil(precache().then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => { e.waitUntil(prune().then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (e.request.mode === 'navigate') {
    if (url.pathname === '/' || url.pathname === '/index.html') e.respondWith(navigate(e.request));
    return;
  }
  // Only install writes to the cache, so it holds the build's own files and nothing else.
  e.respondWith(saved(e.request).then((hit) => hit ?? held.get(url.href)?.clone() ?? fetch(e.request)));
});
