import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  webServer: { command: 'npm run build && npm run preview -- --port 4173', port: 4173, reuseExistingServer: true },
  use: { baseURL: 'http://localhost:4173', browserName: 'chromium' },
  projects: [
    { name: 'phone', testIgnore: 'computer.spec.ts', use: { ...devices['iPhone 15'], browserName: 'chromium' } },
    { name: 'computer', use: { viewport: { width: 1280, height: 960 } }, testMatch: 'computer.spec.ts' },
  ],
})
