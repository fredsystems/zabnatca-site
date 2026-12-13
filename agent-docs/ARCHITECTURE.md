# Architecture

## What this replaces

A WordPress install serving `www.zabnatca.org`. WordPress meant a database, a
PHP runtime, a plugin surface and a login page, all to publish what is
essentially a heading, a warning and six lists of links.

This is a static site. `astro build` emits HTML into `dist/`, nginx serves
those files, and content changes ship as a new container image. There is no
database, no runtime rendering, no writable directory and no login.

## Almost no client-side JavaScript

The build ships no `.js` file at all, and every page carries exactly one small
inline script, the theme script. The whole site, including all four colour
themes, is roughly 150 KB, of which about 12 KB is CSS.

This is deliberate and enforced by tests:

- The audience often reads this on a phone on facility wifi.
- A page that does not depend on scripts cannot break because one failed to
  load.
- It permits an unusually strict Content Security Policy. `nginx.conf` allows
  only the theme script, by its SHA-256 hash, so an injected `<script>` cannot
  execute even if one were somehow introduced into the HTML.

Astro supports interactive islands via `client:` directives. Using one would
break all of the above. See `AGENTS.md`.

### The theme script

`src/scripts/theme.js` is the one exception, approved by the maintainer so
readers can override the system light/dark setting. Its design keeps the
exception as small as possible:

- **Auto is CSS.** With no stored choice, a `prefers-color-scheme` media query
  in `main.scss` picks `$light-flavor` or `$dark-flavor`. That works with
  JavaScript blocked, so the script is an enhancement, never a requirement.
- **The script only remembers an override.** It reads `localStorage` and sets
  `data-theme="light|dark"` on `<html>`. It never names a flavour, so swapping
  flavours needs no script change, and therefore no new hash.
- **Inline, in `<head>`.** It runs before first paint, so a stored choice
  never flashes the wrong theme. `BaseLayout.astro` inlines the file's raw
  bytes with `?raw` and `is:inline`, which Astro emits unchanged; the hash
  nginx allows is the hash of the source file.
- **The toggle is hidden without it.** `ThemeToggle.astro` renders `hidden`,
  and the script reveals it, so a reader with JavaScript blocked is not shown
  buttons that do nothing.

The CSP hash is kept honest twice: `src/utils/__tests__/csp.test.ts` hashes
`theme.js` and fails with the new value if `nginx.conf` disagrees, and the e2e
static server sends the policy read from `nginx.conf`, so the theme tests run
under exactly what production enforces.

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
     dist/  ── COPY ──►  nginx-unprivileged image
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

Pages sharing a `navMenu` collapse into a dropdown. The grouping, ordering and
current-page rules are in `src/utils/nav.ts` and unit-tested; `Nav.astro` only
renders the result. The dropdown is a native `<details>`/`<summary>`, which
opens by tap and keyboard with no script. A scripted menu would break the
zero-JavaScript rule, and the ARIA menu pattern describes application menus,
not site navigation. The one cost is that an open menu does not close on an
outside tap.

The panel opens leftwards from its trigger's right edge, and the link list is
pushed to the right even when it wraps onto its own row on a phone. Together
those keep the panel on screen at 320px, which an e2e test checks by measuring
its box: an absolutely positioned panel can hang off the left edge without
causing any horizontal scroll.

## Area tabs without JavaScript

The bidding page groups documents by area behind a row of tabs. It contains no
script.

The tabs are hidden radio inputs plus `:checked ~` sibling selectors. Radios
were chosen over `role="tab"` deliberately: the ARIA tab pattern requires
JavaScript to be correct, expecting roving tabindex, arrow-key handling and
managed `aria-selected`. Applying those roles to static markup would announce
a widget that then does not behave like one, which is worse than not using the
pattern. Radios are natively focusable, natively arrow-key navigable, and
announce accurately.

`:target` was the other candidate. It would put the selected area in the URL,
which is genuinely appealing, but the browser scrolls to the targeted element
on activation - on a phone that jump lands the reader somewhere they did not
ask to be.

Because Sass cannot know the area ids at build time, the pairing rules are
generated by a `@for` loop with a fixed bound. The schema caps `items` at the
same number so exceeding it fails the build with a clear message instead of
leaving the extra tabs inert.

Panels are hidden with `display: none` rather than `visibility` or opacity, so
their links leave the tab order and the accessibility tree entirely.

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
`nginx/nginx-unprivileged:1-alpine` with only `dist/` and `nginx.conf` copied
in. Node, npm, `node_modules` and the entire source tree stay in the build
stage, so the shipped image contains no toolchain and no application source.

Both base images are pinned by digest, not tag, because a tag is mutable.

**Nothing in the container runs as root.** The stock `nginx` image starts its
master process as root and needs `CHOWN`, `SETUID` and `SETGID` to drop to its
worker user, so it cannot run with capabilities dropped. The unprivileged
variant runs every process as UID 101, so the image runs with:

```bash
docker run --read-only --tmpfs /tmp --cap-drop ALL \
  --security-opt no-new-privileges -p 80:8080 <image>
```

It listens on **8080**, not 80; map whichever host port you need to it.
`/tmp` is the one writable path nginx needs, for its pid file and temp files.
The site files are root-owned and read-only to UID 101.

Use `nginx/nginx-unprivileged`, not `nginxinc/nginx-unprivileged`, which many
guides still name. The project moved, and the old name stopped receiving
builds at nginx 1.31.7.

`/healthz` is a plain text endpoint for container health checks.

`nginx.conf` computes cache headers through a `map` rather than with
`add_header` inside each location. This avoids an inheritance rule that is
easy to get wrong: `add_header` directives are inherited by a location only if
that location declares none of its own, so adding a per-location cache header
would have silently dropped every security header.
