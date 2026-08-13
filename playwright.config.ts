import { defineConfig, devices } from "@playwright/test";

const PORT = 4321;
const BASE_URL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,

  // A committed `test.only` would silently reduce CI to a single test.
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? "github" : "html",

  // Spread rather than `workers: isCI ? 1 : undefined`, because
  // `exactOptionalPropertyTypes` rejects an explicitly-passed `undefined`.
  // Omitting the key entirely is also the correct behaviour: Playwright then
  // derives a worker count from the available CPUs.
  ...(process.env.CI ? { workers: 1 } : {}),

  use: {
    baseURL: BASE_URL,
    trace: "on-first-retry",
  },

  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    // A large share of this site's traffic is controllers on a phone, so the
    // mobile viewport is a first-class target rather than an afterthought.
    { name: "mobile", use: { ...devices["Pixel 5"] } },
  ],

  webServer: {
    // Tests run against `preview`, which serves the real `dist/` output, not
    // against the dev server. That means the assertions cover the artifact
    // that actually ships — minified CSS, hashed asset URLs and directory-style
    // routing included.
    command: "npm run build && npm run preview",
    url: BASE_URL,
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
});
