import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Scoped to the colocated unit tests. Without an explicit `include`,
    // Vitest also collects `e2e/*.spec.ts` — those are Playwright tests, and
    // they fail immediately under Vitest because `@playwright/test` has no
    // Vitest-compatible runner. The result is a run that reports "2 failed
    // files, 57 tests passed", which reads like a broken suite when nothing
    // is actually wrong.
    include: ["src/**/__tests__/**/*.test.ts"],
    exclude: ["node_modules", "dist", ".astro", "e2e", "playwright-report", "test-results"],

    coverage: {
      provider: "v8",
      reporter: ["text", "html"],

      // Only the pure logic is measured. `.astro` components are covered by
      // the Playwright suite instead, and mixing the two produces a
      // meaningless blended percentage.
      include: ["src/utils/**/*.ts"],

      // These modules are small, pure and total — every branch is reachable
      // from a plain function call, so there is no excuse for gaps.
      thresholds: {
        lines: 90,
        functions: 90,
        branches: 85,
        statements: 90,
      },
    },
  },
});
