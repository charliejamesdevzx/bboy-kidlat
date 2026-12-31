import './ui/style.css';
import { Fallback2D } from './engine/fallback2d';
import { pickTier, type World } from './engine/world';
import { Store } from './storage/store';
import { App } from './ui/app';

const params = new URLSearchParams(location.search);

function storage(): Storage | null { try { return window.localStorage; } catch { return null; } }

async function createWorld(canvas: HTMLCanvasElement, now: () => number): Promise<World> {
  const probe = params.has('canvas2d') ? null : document.createElement('canvas').getContext('webgl2');
  if (probe) {
    const max = probe.getParameter(probe.MAX_TEXTURE_SIZE) as number;
    probe.getExtension('WEBGL_lose_context')?.loseContext();
    try {
      const { Stage } = await import('./engine/stage');
      const nav = navigator as Navigator & { deviceMemory?: number };
      const mobile = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 900;
      return new Stage(canvas, pickTier({ cores: nav.hardwareConcurrency || 4, memory: nav.deviceMemory ?? 8, mobile, maxTexture: max }), now);
    } catch (e) { console.warn('WebGL unavailable, using the light renderer.', e); }
    // A canvas that has handed out a WebGL context cannot give a 2D one.
    const fresh = canvas.cloneNode() as HTMLCanvasElement;
    canvas.replaceWith(fresh);
    canvas = fresh;
  }
  return new Fallback2D(canvas, now);
}

async function main(): Promise<void> {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Sky text is sampled from the display font, so it has to be ready first; do not wait forever for it.
  await Promise.race([Promise.all([document.fonts.load('40px Bungee', 'A'), document.fonts.load('40px Bungee', '₱')]), new Promise((ok) => setTimeout(ok, 2500))]);
  const store = new Store(storage(), reduced);
  const canvas = document.getElementById('sky') as HTMLCanvasElement;
  let app: App | null = null;
  const world = await createWorld(canvas, () => app?.director.clock.now ?? 0);
  app = new App(store, document.getElementById('sky') as HTMLCanvasElement);
  app.start(world);
  if (params.has('debug')) Object.assign(window, { kidlat: app });
  if ('serviceWorker' in navigator && import.meta.env.PROD) addEventListener('load', () => void navigator.serviceWorker.register('/sw.js').catch(() => {}));
}

void main();
