import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 90_000,
  expect: { timeout: 10_000 },
  workers: 2,
  fullyParallel: true,
  reporter: 'list',
  use: { baseURL: 'http://127.0.0.1:4175', serviceWorkers: 'block', viewport: {width:1280,height:720}, trace:'retain-on-failure', screenshot:'only-on-failure' },
  webServer: { command:'npm run build && npm run preview -- --port 4175 --strictPort', url:'http://127.0.0.1:4175', reuseExistingServer:true, timeout:120_000,
    // Environment variables beat .env files, so a local playtest setup (.env.local) never leaks into these runs.
    env: { VITE_TEST_TOOLS: 'false' } },
})
