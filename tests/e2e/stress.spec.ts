import type { CDPSession, Page } from '@playwright/test';
import { FIREWORKS } from '../../src/fireworks/catalog';
import { expect, start, test } from './helpers';

const IDS = FIREWORKS.map((f) => f.id);
const MAX_JOBS = 4000;

interface Round { peakAlive: number; capacity: number; peakJobs: number; frames: number[] }

/** ~150 launches across every firework with mode switching, sampling budgets each frame. */
const round = (page: Page): Promise<Round> =>
  page.evaluate(async (ids) => {
    const k = window.kidlat;
    const pools = k.world as unknown as { trails?: { capacity: number }; heads?: { capacity: number }; pool?: { capacity: number } };
    const capacity = pools.pool?.capacity ?? pools.trails!.capacity + pools.heads!.capacity;
    const out = { peakAlive: 0, capacity, peakJobs: 0, frames: [] as number[] };
    let last = performance.now();
    const frame = () => new Promise<void>((ok) => requestAnimationFrame((t) => {
      out.frames.push(t - last);
      last = t;
      out.peakJobs = Math.max(out.peakJobs, k.director.clock.size);
      if (out.frames.length % 5 === 0) out.peakAlive = Math.max(out.peakAlive, k.world.alive);
      ok();
    }));
    const wait = async (n: number) => { for (let i = 0; i < n; i++) await frame(); };
    for (let i = 0; i < 150; i++) {
      // Every other launch bursts at once: otherwise the show cap cancels most shells before they open.
      k.director.fire(ids[i % ids.length]!, null, { instant: i % 2 === 0 });
      await wait(4);
      if (i % 25 === 24) {
        const step = Math.floor(i / 25);
        if (step % 3 === 0) { k.finale(); await wait(20); document.querySelector<HTMLButtonElement>('#skip')?.click(); }
        else if (step % 3 === 1) { k.relax(); await wait(20); window.dispatchEvent(new KeyboardEvent('keydown', { key: 'x' })); }
        else { k.countdown(3); await wait(20); document.querySelector<HTMLButtonElement>('.over button')?.click(); }
        for (const p of ['lab', 'composer', 'settings', null] as const) k.open(p);
        await wait(2);
      }
    }
    // Let the sky drain so both rounds are measured from the same resting state.
    k.director.stop();
    for (let i = 0; i < 100; i++) k.director.clock.advance(0.1);
    await wait(10);
    return out;
  }, IDS);

async function heap(cdp: CDPSession): Promise<number> {
  for (let i = 0; i < 3; i++) await cdp.send('HeapProfiler.collectGarbage');
  return (await cdp.send('Runtime.getHeapUsage')).usedSize / 1048576;
}

test('stays within budget and does not leak under spam', async ({ page, problems }) => {
  test.setTimeout(150_000);
  await start(page);
  const cdp = await page.context().newCDPSession(page);
  await round(page); // warm-up: fills the shape cache and compiles shaders
  const h1 = await heap(cdp);
  const a = await round(page);
  const h2 = await heap(cdp);
  const b = await round(page);
  const h3 = await heap(cdp);

  const frames = [...a.frames, ...b.frames].sort((x, y) => x - y);
  const avg = frames.reduce((s, x) => s + x, 0) / frames.length;
  const p95 = frames[Math.floor(frames.length * 0.95)]!;
  const tier = await page.evaluate(() => `${window.kidlat.world.kind}/${window.kidlat.world.tier}`);
  console.log(`[stress] ${tier} frames=${frames.length} avg=${avg.toFixed(1)}ms p95=${p95.toFixed(1)}ms`);
  console.log(`[stress] heap MB after rounds 1/2/3: ${h1.toFixed(1)} / ${h2.toFixed(1)} / ${h3.toFixed(1)}`);
  console.log(`[stress] peak alive ${Math.max(a.peakAlive, b.peakAlive)} of ${a.capacity}; peak jobs ${Math.max(a.peakJobs, b.peakJobs)} of ${MAX_JOBS}`);

  for (const r of [a, b]) {
    expect(r.peakAlive).toBeGreaterThan(5000);
    expect(r.peakAlive).toBeLessThanOrEqual(r.capacity);
    expect(r.peakJobs).toBeLessThan(MAX_JOBS);
  }
  expect(h3 - h2).toBeLessThan(8);
  expect(await page.evaluate(() => window.kidlat.director.clock.size)).toBeLessThan(50);
  expect(problems.console).toEqual([]);
});
