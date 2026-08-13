# Architecture

## What this replaces

A WordPress install serving `www.zabnatca.org`. WordPress meant a database, a
PHP runtime, a plugin surface and a login page, all to publish what is
essentially a heading, a warning and six lists of links.

This is a static site. `astro build` emits HTML into `dist/`, nginx serves
those files, and content changes ship as a new container image. There is no
database, no runtime rendering, no writable directory and no login.

## Zero client-side JavaScript

The build ships no `.js` file at all. The whole site, including all four
colour themes, is roughly 148 KB, of which about 12 KB is CSS.

This is deliberate and enforced by a test:

- The audience often reads this on a phone on facility wifi.
- A page with no scripts cannot break because a script failed to load.
- It permits an unusually strict Content Security Policy. `nginx.conf` sets
  `script-src 'none'`, so an injected `<script>` cannot execute even if one
  were somehow introduced into the HTML.

Astro supports interactive islands via `client:` directives. Using one would
break all of the above. See `AGENTS.md`.

## Build pipeline

```text
src/content/pages/*.md
        │
        │  glob loader + Zod schema  (src/content.config.ts)
        ▼
  content collection ── getStaticPaths ──► src/pages/[...slug].astro
        │                                            │
        │                                            ├─ BaseLayout.astro
        │                                            ├─ Callout / CallToAction
        │                                            └─ LinkGroup ─► LinkCard
        ▼
     dist/  ── COPY ──►  nginx:alpine image
```

`astro check` runs before `astro build`, so a type error or a content file
that violates the schema fails the build rather than deploying.

## Routing

One route file, `src/pages/[...slug].astro`, renders every content page. Its
`getStaticPaths` enumerates the collection, so adding a markdown file adds a
page with no routing change.

Entry ids come from filenames, and the home page is the one case where the id
and the address disagree: `index.md` must be served at `/`, not `/index`. That
mapping lives in `src/utils/routes.ts` rather than being repeated inline,
because it is needed in three places - `getStaticPaths`, the navigation, and
any internal link built from an id - and the three drifting apart would
silently produce a site with no home page.

Astro is configured with `build.format: "directory"`, so `bidding.md` becomes
`dist/bidding/index.html`. nginx resolves that with
`try_files $uri $uri/index.html $uri/`. The middle term matters: with only
`$uri/`, a request for `/bidding` gets a 301 to `/bidding/` and pays an extra
round trip. Resolving the index file directly serves the page immediately.

## Navigation

The nav is generated from the content collection, not hand-maintained. Any
page with a `navLabel` appears, sorted by `order`. This is why adding a page is
genuinely a one-file operation.

## Derived link presentation

Content authors write a label and an address. `src/utils/links.ts` derives the
icon, the `target`, the `rel` tokens, the screen-reader suffix and the
destination hint from the address alone.

The alternative was asking authors to declare all of that per link, roughly
thirty times on the bidding page. Keeping the authoring surface small is what
makes the site maintainable by whoever inherits it.

The logic is pure and total: it never throws and never returns null. A typo'd
URL degrades to a plain internal link rather than failing the build the night
before bidding opens.

## Frontmatter markdown

Page bodies go through Astro's markdown pipeline. Frontmatter fields do not -
they arrive as plain strings. A callout written as `[the bidding page](/bidding)`
therefore shipped those literal brackets to the reader.

`src/utils/markdown.ts` fixes this with `marked.parseInline`, which renders
emphasis, links and code spans without wrapping the result in a `<p>`. It runs
at build time and adds nothing to the page.

Astro's own markdown processor was not reused for this. In Astro 7 it is
`@astrojs/markdown-satteri`, a 0.x package with no documented inline entry
point, and depending on an internal of the framework to render a callout is a
worse trade than one small, stable library.

## Development environment

`flake.nix` defines two shells.

| Shell      | Contains                                       | Used by            |
| ---------- | ---------------------------------------------- | ------------------ |
| `default`  | node, typescript, biome, prettier, imagemagick, oxipng | Daily work and CI lint |
| `.#e2e`    | The above plus the Playwright browser bundle   | End-to-end tests   |

They are split because `playwright-driver.browsers` is a 2.1 GiB closure.
Folding it into `default` would make the CI lint job download 2.1 GiB before
it could lint a markdown file.

Playwright cannot use its own downloaded browsers on NixOS - they are
dynamically linked against an FHS layout that does not exist - so the `.#e2e`
shell points `PLAYWRIGHT_BROWSERS_PATH` at the nixpkgs bundle. This makes
nixpkgs `playwright-driver` and the `@playwright/test` version a lockstep
pair; a mismatch produces "Executable doesn't exist". Renovate is configured
not to bump either automatically.

CI runs Playwright on plain Ubuntu instead, where letting Playwright fetch its
own browsers is both correct and much cheaper.

## Toolchain notes

**The shared `tsc` pre-commit hook is disabled** (`enableTsc = false` in
`flake.nix`). It runs `typescript-go --build`, which cannot parse `.astro`
single-file components or resolve the ambient types Astro generates into
`.astro/types.d.ts`. It reported fabricated errors on every page.
`npm run check` replaces it and is stricter, because it also validates content
frontmatter against the schema.

**Biome comes from nix, not npm.** The `@biomejs/biome` package ships a
dynamically linked binary that will not run on NixOS. `npm run lint` calls the
`biome` on `PATH`, which the dev shell supplies. The config schema in
`biome.json` is pinned to the same version to avoid a lint-version skew.

**Biome does not lint `.astro` files.** Prettier covers them through
`npm run format`, using `prettier-plugin-astro` passed explicitly on the
command line. The plugin is deliberately absent from `.prettierrc`: the
pre-commit `prettier` is a nix binary that cannot resolve a plugin from
`node_modules`, and naming it there would break the hook whenever dependencies
are not installed.

**`npm ci` runs no install scripts.** `package.json` declares `allowScripts`
with `esbuild` and `@parcel/watcher` explicitly denied. Both were verified
unnecessary: esbuild ships a statically linked binary through its platform
optional-dependency, and `@parcel/watcher` only matters to `sass --watch`,
which is never used. The container build therefore executes no arbitrary
postinstall code.

**`playwright-core` is pinned by an override.** `@axe-core/playwright` pulls a
newer `playwright-core` than `@playwright/test`, and two copies make their
`Page` types structurally incompatible, which fails `astro check`. The
override in `package.json` forces one copy.

## Container

Two stages. The first installs dependencies and builds; the second is
`nginx:alpine` with only `dist/` and `nginx.conf` copied in. Node, npm,
`node_modules` and the entire source tree stay in the build stage, so the
shipped image contains no toolchain and no application source.

Both base images are pinned by digest, not tag, because a tag is mutable.

The image holds no state and is safe to run with a read-only root filesystem
and all capabilities dropped except `NET_BIND_SERVICE`. `/healthz` is a plain
text endpoint for container health checks.

`nginx.conf` computes cache headers through a `map` rather than with
`add_header` inside each location. This avoids an inheritance rule that is
easy to get wrong: `add_header` directives are inherited by a location only if
that location declares none of its own, so adding a per-location cache header
would have silently dropped every security header.
