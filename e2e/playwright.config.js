import { execFileSync } from 'node:child_process'
import { defineConfig, devices } from '@playwright/test'

// A free port for each run, so this never meets another server. Workers inherit the variable.
process.env.E2E_PORT ||= execFileSync(process.execPath, [
  '-e', "const s = require('net').createServer().listen(0, () => { console.log(s.address().port); s.close() })",
]).toString().trim()
const url = `http://localhost:${process.env.E2E_PORT}`

export default defineConfig({
  testDir: '.',
  outputDir: './.results',
  fullyParallel: true,
  workers: 4,
  forbidOnly: Boolean(process.env.CI),
  // On GitHub, also a report to download when something fails.
  reporter: process.env.CI ? [['list'], ['html', { outputFolder: './report', open: 'never' }]] : 'list',
  timeout: 180_000, // a walk through every slide waits for each one to finish arriving
  use: { baseURL: url, trace: 'retain-on-failure' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'phone', use: { ...devices['iPhone 13'], viewport: { width: 390, height: 664 } } },
  ],
  webServer: {
    // Built as Vercel builds it. The key is a stand-in that only switches posters on: the browser answers
    // /api/posters itself, and `vite preview` has no lookup of its own.
    // A second copy has the visit counter in, for counted.spec.js, which serves it itself.
    command: `npx vite build --outDir e2e/.dist --emptyOutDir && COUNT_VISITS=1 npx vite build --outDir e2e/.dist-counted --emptyOutDir && npx vite preview --outDir e2e/.dist --port ${process.env.E2E_PORT} --strictPort`,
    cwd: '..',
    url,
    env: { POSTERS_API: '1', TMDB_API_KEY: 'made-up-key-for-tests' },
    reuseExistingServer: false,
  },
})
