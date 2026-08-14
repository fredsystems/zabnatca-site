import { defineConfig, devices } from "@playwright/test";
import { BASE_URL } from "./e2e/server";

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

  // The build and preview server are driven by these rather than by
  // Playwright's `webServer` option, because Astro 7's preview server
  // daemonises and `webServer` requires a process that stays in the
  // foreground. The full explanation is in e2e/global-setup.ts.
  //
  // Tests therefore run against the real `dist/` output rather than the dev
  // server, so assertions cover the artifact that actually ships — minified
  // CSS, hashed asset URLs and directory-style routing included.
  globalSetup: "./e2e/global-setup.ts",
  globalTeardown: "./e2e/global-teardown.ts",
});
