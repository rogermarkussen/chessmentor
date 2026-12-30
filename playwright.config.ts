import { defineConfig, devices } from '@playwright/test'

const port = 4184

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: false,
  workers: 1,
  forbidOnly: true,
  retries: 0,
  reporter: 'line',
  use: {
    baseURL: `http://127.0.0.1:${port}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } } },
  ],
  webServer: {
    command: `node e2e/tjener.ts ${port}`,
    url: `http://127.0.0.1:${port}/api/helse`,
    reuseExistingServer: false,
    timeout: 30000,
  },
})
