import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:4173'
// Without a graphics card, as on CI, a single frame of the globe can take a good part of a second.
const slow = Boolean(process.env.CI)
export default defineConfig({
  testDir: './e2e',
  timeout: slow ? 120_000 : 45_000,
  expect: { timeout: slow ? 30_000 : 15_000 },
  workers: 1,
  // Lets CI split single files between runners.
  fullyParallel: true,
  use: {
    baseURL,
    channel: process.env.PLAYWRIGHT_CHANNEL,
    launchOptions: { args: ['--enable-unsafe-swiftshader'] },
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1366, height: 768 } } },
    {
      name: 'mobile',
      use: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
    },
  ],
  webServer: { command: 'pnpm preview --host 127.0.0.1 --port 4173 --strictPort', url: baseURL },
})
