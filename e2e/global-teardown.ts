import { execFileSync } from "node:child_process";

/**
 * Stops the detached preview server started by `global-setup.ts`.
 *
 * Astro 7's preview server is a daemon and survives the process that launched
 * it. Without this it keeps listening after the run finishes, and the next run
 * would either reuse it or fail to bind.
 */
export default function globalTeardown(): void {
  try {
    execFileSync("npx", ["astro", "preview", "stop"], { stdio: "inherit" });
  } catch {
    // Already stopped, or never started because setup failed.
  }
}
