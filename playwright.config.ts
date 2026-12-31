import { defineConfig, devices } from '@playwright/test';

const chromium = { channel: 'chromium', launchOptions: { args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] } };

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  workers: 4,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: [['list']],
  use: { baseURL: 'http://localhost:4173', trace: 'retain-on-failure' },
  webServer: { command: 'npm run build && npm run preview', port: 4173, reuseExistingServer: true, timeout: 180_000 },
  projects: [
    { name: 'desktop-chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 720 }, ...chromium } },
    { name: 'mobile-chromium', use: { ...devices['Pixel 7'], ...chromium }, testIgnore: /stress/ },
    // Software rendering can be slow in these two.
    { name: 'mobile-webkit', use: { ...devices['iPhone 14'] }, testIgnore: /stress/, timeout: 120_000, expect: { timeout: 40_000 } },
    { name: 'desktop-firefox', use: { ...devices['Desktop Firefox'], viewport: { width: 1280, height: 720 } }, testIgnore: /stress/, timeout: 120_000, expect: { timeout: 40_000 } },
  ],
});
