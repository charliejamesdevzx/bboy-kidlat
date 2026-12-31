import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vitest/config';
import type { Plugin } from 'vite';

/** Writes the service worker with the exact list of built files, so the whole toy works offline after one visit. */
function offline(): Plugin {
  return {
    name: 'offline',
    apply: 'build',
    // The page names all of its release's files, so the worker can check they are there before showing a newer page.
    transformIndexHtml: {
      order: 'post',
      handler(_html, ctx) {
        const files = Object.keys(ctx.bundle ?? {}).filter((f) => f.startsWith('assets/') && !f.endsWith('.map'));
        return [{ tag: 'meta', attrs: { name: 'release', content: files.map((f) => `/${f}`).join(' ') }, injectTo: 'head' }];
      },
    },
    generateBundle(_o, bundle) {
      const files = Object.keys(bundle).filter((f) => !f.endsWith('.map') && f !== 'index.html');
      const assets = ['/', ...files.map((f) => `/${f}`), '/favicon.svg', '/manifest.webmanifest'];
      const worker = readFileSync('src/sw.js', 'utf8');
      // The worker is part of the version: a failed install deletes its cache, which must never be the live one.
      const version = createHash('sha256').update(files.join('|') + readFileSync('index.html', 'utf8') + worker).digest('hex').slice(0, 12);
      const source = worker.replace('__VERSION__', version).replace('__ASSETS__', JSON.stringify(assets));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}

export default defineConfig({
  plugins: [offline()],
  build: { target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 900 },
  test: { include: ['tests/unit/**/*.test.ts'], environment: 'jsdom' },
});
