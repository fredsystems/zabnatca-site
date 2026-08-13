import sitemap from "@astrojs/sitemap";
import { defineConfig } from "astro/config";

// https://astro.build/config
export default defineConfig({
  // Required for @astrojs/sitemap to emit absolute URLs, and for canonical
  // link tags. Keep in sync with the production hostname.
  site: "https://www.zabnatca.org",

  // Fully static output. There is no server, no database and no runtime
  // rendering: `astro build` emits plain HTML that nginx serves directly.
  // Content changes ship as a new container image, which is the whole point
  // of moving off WordPress.
  output: "static",

  // `directory` format emits dist/bidding/index.html rather than
  // dist/bidding.html. That lets nginx resolve a clean, extensionless
  // /bidding URL with a bare `try_files $uri $uri/` and no rewrite rules,
  // and it makes /bidding and /bidding/ both work without a redirect.
  build: {
    format: "directory",
  },

  integrations: [sitemap()],

  // Astro ships zero client-side JavaScript for this site. Nothing here is
  // interactive, so there are no framework integrations and no islands.
  // If that ever changes, prefer a `client:visible` island over making the
  // whole page interactive.
});
