import { defineConfig, devices } from '@playwright/test'

/**
 * Automatische Tests: Ein simuliertes iPhone klickt sich durch die wichtigsten Abläufe der App.
 * Lokal starten mit:  npm test
 */
export default defineConfig({
  testDir: './tests',
  timeout: 45_000,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    ...devices['iPhone 14 Pro'],
    // Playwright simuliert ein iPhone mit Chromium – WebKit wird nicht gebraucht
    browserName: 'chromium',
    baseURL: 'http://localhost:4174',
    trace: 'off',
  },
  webServer: {
    command: 'npm run build && npx vite preview --port 4174 --strictPort',
    url: 'http://localhost:4174',
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
})
