/**
 * The address the Playwright suite talks to.
 *
 * Shared between `playwright.config.ts` and `static-server.ts` so the port
 * cannot drift between the server that is started and the server the tests
 * are pointed at.
 */
// Deliberately not 4321, which is `astro dev`'s default. Sharing it meant the
// suite refused to start whenever a dev server was running.
export const PORT = 4329;

export const BASE_URL = `http://localhost:${PORT}`;
