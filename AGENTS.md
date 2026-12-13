# ZAB NATCA Website - Agent Guide

## Read this before making any changes

This is the website for ZAB NATCA, the National Air Traffic Controllers
Association local at Albuquerque Center (ZAB). It replaces a WordPress
install.

The audience is air traffic controllers, frequently on a phone, frequently in
a hurry, looking for leave bidding information. Every decision in this repo
should be weighed against that.

## Documentation map

Start here, then read the specialised documents as needed.

| Document                  | Covers                                              |
| ------------------------- | --------------------------------------------------- |
| `AGENTS.md` (this file)   | Standards, workflow, quality gates                   |
| `agent-docs/CONTENT.md`   | How to add or edit a page - read this first for copy |
| `agent-docs/ARCHITECTURE.md` | How the build and routing fit together            |
| `agent-docs/THEMING.md`   | Catppuccin flavours, tokens, contrast rules          |
| `agent-docs/TESTING.md`   | Test strategy and what must be tested                |

## Non-negotiable constraints

### The site ships no JavaScript, with one exception

The only script is the inline theme script, `src/scripts/theme.js`, which
remembers the reader's Light/Dark/Auto choice. It was a deliberate decision by
the maintainer; there is no second exception.

- `find dist -name '*.js'` must return nothing. The theme script is inlined
  into each page, not shipped as a file.
- Every page must contain exactly that one inline `<script>`. An end-to-end
  test asserts it.
- nginx allows that script by its SHA-256 hash and refuses all others. If you
  edit `theme.js`, `npm test` fails and prints the new hash to put in
  `nginx.conf`.
- The site must stay fully usable with JavaScript blocked. Following the
  system theme is plain CSS; only remembering an override needs the script.

Adding a UI framework, an Astro `client:` directive, or an analytics snippet
breaks this. If something genuinely needs interactivity, raise it rather than
quietly shipping a bundle. A static page that works on facility wifi with
JavaScript blocked is worth more here than any interaction.

### Accessibility is a gate, not a goal

The site targets WCAG 2.1 AA and is audited automatically across all four
colour flavours. Contrast failures fail the build.

Never introduce a colour by hex. Never use `--color-accent-warm`,
`--brand-gold` or `--brand-red` as a text colour. See
`agent-docs/THEMING.md`.

### No summary documents

Do not create `PHASE_2_SUMMARY.md`, `IMPLEMENTATION_NOTES.md`,
`REFACTOR_PLAN.md` or similar. Documentation exists only if it is durable
reference material someone will read again in a year.

Explain **why** in comments next to the code. The code already says what.

## Commands

Run everything inside the nix dev shell (`direnv allow`, or `nix develop`).

| Command                 | Purpose                                          |
| ----------------------- | ------------------------------------------------ |
| `npm run dev`           | Dev server with hot reload, includes drafts      |
| `npm run build`         | `astro check` then `astro build` into `dist/`    |
| `npm run preview`       | Serve the built output                           |
| `npm run check`         | Type and content-schema gate                     |
| `npm run lint`          | Biome over TypeScript                            |
| `npm run format`        | Prettier over `.astro` files                     |
| `npm test`              | Vitest unit tests                                |
| `npm run test:coverage` | Unit tests with coverage thresholds              |
| `npm run test:e2e`      | Playwright, needs `nix develop .#e2e`            |
| `npm run assets:logo`   | Regenerate favicon and social images from logo   |
| `pre-commit run --all-files` | Every lint hook                             |

End-to-end tests need the second dev shell, because the Playwright browsers
are a 2.1 GiB closure kept out of the default one:

```bash
nix develop .#e2e --command npm run test:e2e
```

## Code standards

### TypeScript

- Strict mode via `astro/tsconfigs/strictest`. No `any`; use `unknown` plus a
  type guard.
- Explicit return types on exported functions.
- `exactOptionalPropertyTypes` is on. An optional prop fed from optional
  frontmatter must be declared `note?: string | undefined`, not `note?:
string`, or passing an explicit `undefined` fails to compile.
- `z` is imported from `astro/zod`, never from `astro:content`. Astro 7
  deprecated that re-export and will remove it.

### Styling

- SCSS only. No Tailwind, no Bootstrap, no CSS-in-JS, no inline `style`
  attributes.
- Component styles live in the component's own `<style lang="scss">` block and
  are scoped by Astro automatically.
- Use the semantic tokens. Components reference `var(--color-surface)`,
  never `var(--color-base)` or a raw hex.
- Mobile first. Base styles target 320px; use `@media (min-width: ...)` to add
  breakpoints, never `max-width` to remove them.
- Interactive targets are at least 44x44 CSS pixels. This is enforced by a
  Playwright test.
- Wrap any transition or transform in
  `@media (prefers-reduced-motion: no-preference)`.

### Content

Page copy is never hardcoded in a component. It lives in
`src/content/pages/*.md` and is validated by the schema in
`src/content.config.ts`. See `agent-docs/CONTENT.md`.

## Layout

```text
zabnatca-site/
├── src/
│   ├── assets/          Source logo, processed by astro:assets
│   ├── components/      Astro components, one concept each
│   ├── content/pages/   THE SITE CONTENT - markdown, one file per page
│   ├── content.config.ts  Frontmatter schema, enforced at build time
│   ├── layouts/         BaseLayout, the html shell
│   ├── pages/           Routing only: a catch-all and a 404
│   ├── scripts/         theme.js, the site's only script (inlined)
│   ├── styles/          Palette, tokens, reset, typography
│   └── utils/           Pure, unit-tested logic
├── e2e/                 Playwright specs
├── public/              Generated icons and social images
├── scripts/             Asset generation
├── agent-docs/          Reference documentation
├── Dockerfile           Two-stage build, nginx serves the result
├── nginx.conf           Routing, caching, security headers
└── flake.nix            Dev shells and pre-commit wiring
```

## Git

Use `--no-pager` for programmatic reads:

```bash
git --no-pager diff
git --no-pager log --oneline -10
```

The default branch is `master`. The `no-commit-to-branch` hook blocks commits
to `main` specifically, so `master` is not an arbitrary choice.

Commits follow Conventional Commits. Never use `--no-verify`.

## Before you finish

1. `npm run check` reports 0 errors, 0 warnings, 0 hints.
2. `npm test` passes, and new logic has new tests.
3. `npm run lint` and `npm run format:check` are clean.
4. `pre-commit run --all-files` exits 0.
5. `nix develop .#e2e --command npm run test:e2e` passes, including the
   four-flavour contrast audit.
6. No `.js` file appears in `dist/`, and no `<script>` besides the theme
   script.
7. No raw hex colour and no flavour name outside `src/styles/`.
8. If you fixed a bug, a regression test exists that fails without the fix.
9. `git --no-pager diff` reviewed.
