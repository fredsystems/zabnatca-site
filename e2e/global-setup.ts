import { execFileSync } from "node:child_process";
import { BASE_URL } from "./server";

/**
 * Builds the site and starts the preview server before any test runs.
 *
 * Playwright's built-in `webServer` option cannot be used here. Astro 7's
 * `astro preview` daemonises: it forks a detached server, prints its pid and
 * returns after about two seconds. Playwright expects the command it spawns to
 * stay alive for the duration of the run, so it reports "webServer exited
 * early" and aborts.
 *
 * Worse, the daemon outlives the run. With `reuseExistingServer` a leftover
 * daemon satisfies Playwright's port check, the rebuild is skipped, and the
 * whole suite silently runs against stale HTML. That produced two false
 * results during development: an accessibility audit reporting contrast
 * failures that had already been fixed, and a tab suite failing on markup that
 * was present in the source.
 *
 * Driving the daemon explicitly fixes both. The stop below clears any stale
 * server before building, and `global-teardown.ts` stops it again afterwards
 * so nothing is left listening.
 */

/**
 * @param detaches - whether the command leaves a background process behind.
 *   Those must not inherit stdio. The preview daemon outlives this process, so
 *   inheriting would leave it holding the parent's stdout and stderr pipes
 *   open. A shell does not care, but a GitHub Actions runner waits for every
 *   handle on a step's pipe to close before the step is considered finished —
 *   so the job hangs indefinitely after the tests have already passed.
 */
function runAstro(args: string[], { allowFailure = false, detaches = false } = {}): void {
  try {
    execFileSync("npx", ["astro", ...args], { stdio: detaches ? "ignore" : "inherit" });
  } catch (error) {
    if (!allowFailure) {
      throw error;
    }
    // Nothing was running, which is the normal case on a clean machine.
  }
}

async function waitForServer(timeoutMs: number): Promise<void> {
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    try {
      const response = await fetch(BASE_URL);
      if (response.ok) {
        return;
      }
    } catch {
      // Connection refused while the server is still coming up.
    }

    await new Promise((resolve) => setTimeout(resolve, 250));
  }

  throw new Error(`Preview server never became ready at ${BASE_URL}`);
}

export default async function globalSetup(): Promise<void> {
  // Clear any daemon left behind by an interrupted run, so the build below is
  // guaranteed to be what the tests actually exercise.
  runAstro(["preview", "stop"], { allowFailure: true, detaches: true });

  // `npm run build` is `astro check && astro build`, so a type error or a
  // content file that violates the schema fails here rather than surfacing as
  // a confusing pile of failed assertions.
  execFileSync("npm", ["run", "build"], { stdio: "inherit" });

  runAstro(["preview"], { detaches: true });
  await waitForServer(60_000);
}
