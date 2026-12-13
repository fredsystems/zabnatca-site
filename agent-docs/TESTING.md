# Testing

Three layers, each covering what the others cannot.

| Layer          | Tool               | Covers                                    |
| -------------- | ------------------ | ----------------------------------------- |
| Types and data | `astro check`      | TypeScript, and content against the schema |
| Unit           | Vitest             | Pure logic in `src/utils/`                 |
| End-to-end     | Playwright and axe | Rendered pages, accessibility, layout      |

## The mandate

- New logic in `src/utils/` requires unit tests in the same change.
- Every bug fix requires a regression test that fails without the fix.
- A task is not finished because it compiles and the old tests still pass.

## Type and schema checking

```bash
npm run check
```

This is the type gate, replacing the shared `tsc` pre-commit hook, which
cannot parse `.astro` files. It must report 0 errors, 0 warnings and 0 hints -
hints included, because that is how a deprecation such as importing `z` from
`astro:content` surfaces before it becomes a breakage.

It also validates every content file against the Zod schema in
`src/content.config.ts`. A missing `title`, an unknown `tone`, or a link with
no `href` fails here, naming the file and field. Content correctness is a
compile-time property of this site.

## Unit tests

```bash
npm test
npm run test:coverage
```

Vitest covers `src/utils/`, currently 89 tests over six modules:

- `links.ts` - classifying an address into internal, external, `tel:` or
  `mailto:`, and deriving the icon, `rel`, `target` and screen-reader text.
- `routes.ts` - mapping content entry ids to URLs, including the `index.md`
  to `/` special case.
- `markdown.ts` - inline markdown rendering for frontmatter fields.
- `slug.ts` - deriving unique element ids from area names for the tab
  controls.
- `nav.ts` - grouping `navMenu` pages into dropdowns, ordering, and marking
  the current page without matching on a path prefix.
- `csp.ts` - reading the CSP out of `nginx.conf` and hashing inline scripts.
  Its tests also check that `nginx.conf` allows the theme script's current
  hash and no other script. If you edit `src/scripts/theme.js`, this is the
  test that fails, and its message is the new value for `nginx.conf`.

Coverage thresholds are 90% lines, functions and statements, 85% branches,
measured over `src/utils/` only. `.astro` components are covered by Playwright
instead; blending the two produces a meaningless number.

`vitest.config.ts` restricts collection to `src/**/__tests__/**/*.test.ts`.
Without that, Vitest also picks up `e2e/*.spec.ts`, which fail immediately
because Playwright specs have no Vitest runner - producing a run that looks
broken when nothing is wrong.

### What these tests are for

They are not there to hit a percentage. Each one pins a decision that is easy
to get wrong and invisible when it breaks:

- A protocol-relative address such as `//docs.google.com/x` starts with `/`,
  so a naive check calls it internal and strips its `rel` and `target`.
- `https://zabnatca.org/2025-leave/` is our own site written absolutely, and
  must not be decorated as an off-site link. The old WordPress content is full
  of these.
- `docs.google.com.evil.test` must not match `docs.google.com`. That is an
  exact host comparison, not a substring check.
- `slugParam("index")` must return `undefined`, not `""`. Astro renders a rest
  parameter of `undefined` at the site root; an empty string is a build error.
- Two areas must never produce the same slug. A duplicate `id` silently breaks
  the `<label for>` association, so tapping one area's tab would open a
  different area's panel.

### Area tabs

`e2e/area-tabs.spec.ts` covers the CSS-only tabs: exactly one panel visible at
a time, every area selectable, three documents per area, keyboard operation by
arrow key, tab targets clearing 44px, and the contact block sitting below the
tabs.

Two of those matter more than the rest. The tabs must keep working with
JavaScript disabled, because they are the one interactive-feeling part of a
site that ships no scripts. And hidden panels must stay unreachable by
keyboard - they are hidden with `display: none` specifically so their links
leave the tab order, rather than with `visibility` or opacity, which would
strand a keyboard user in content they cannot see.

When asserting on tab names, pass `exact: true`. Playwright matches accessible
names by substring, so `getByRole("radio", { name: "East" })` also matches
"South East" and the assertion fails in a confusing way.

## End-to-end and accessibility

```bash
nix develop .#e2e --command npm run test:e2e
```

The second dev shell is required because the Playwright browsers are a 2.1 GiB
closure kept out of the default shell. See `ARCHITECTURE.md`.

Tests run against the real `dist/` output, not the dev server. Assertions
therefore cover the artifact that actually ships, including minified CSS,
hashed asset URLs and directory-style routing.

Two projects run: desktop, and a Pixel 5 mobile emulation. Mobile is a
first-class target, not an afterthought.

`@playwright/test` and the `playwright-core` override in `package.json` must
match nixpkgs' `playwright-driver`, which supplies the browsers in the `e2e`
shell. A mismatch fails every test with "Executable doesn't exist". Check
the version the `e2e` shell actually uses before bumping either:

```bash
nix eval --raw --inputs-from . nixpkgs#playwright-driver.version
```

`--inputs-from .` resolves `nixpkgs` to this flake's locked input. Without
it, the command reads your registry's nixpkgs, which may be a different
revision.

### The test server

Playwright's `webServer` builds the site and starts `e2e/static-server.ts`, a
small foreground server that mirrors nginx's routing. `astro preview` is not
used because it daemonises on a workstation but not on a CI runner; the file
explains the bugs that caused.

It listens on port 4329, not Astro's default 4321, so the suite runs while a
dev server is up. `reuseExistingServer` is off, so a stale server on that port
fails the run rather than being tested against.

### Accessibility auditing

`e2e/accessibility.spec.ts` runs axe against every route with the
`wcag2a`, `wcag2aa`, `wcag21a` and `wcag21aa` tags.

It then repeats the audit for all four Catppuccin flavours by setting
`data-flavor` on `<html>`. A flavour that is unreadable is not a usable
option, and Latte inverts the entire palette.

This test earned its place. It found, and forced fixes for, contrast failures
in Frappe and Latte that no amount of reading the CSS would have caught -
including one structural bug where every card in the site sat on a surface
Catppuccin does not guarantee contrast against. The ratios are recorded in
`THEMING.md`.

The test waits for running CSS transitions to finish after each swap. Without
that, axe samples colours mid-fade: Latte's text is still part-way from
Mocha's light text to its own dark, measures around 3.8:1, and fails. It
passed or failed depending on runner speed, and a slower runner image turned
it into a near-constant CI failure. A reader switching themes sees that
state only as a brief fade.

When writing a loop like that, note that an `expect` failure throws. An
earlier version reported only Frappe's failures and never reached Latte, which
was also failing. Prefer collecting results across the loop when you need to
see everything at once.

### Theme

`e2e/theme.spec.ts` covers Auto following the system setting (including with
JavaScript disabled), the Light and Dark overrides persisting across pages and
reloads, returning to Auto, keyboard operation, a choice made in another tab,
and the script not being refused by the Content Security Policy.

These tests run under the production CSP, which `e2e/static-server.ts` reads
from `nginx.conf`. Put a wrong hash there and the toggle tests fail, because
the script is blocked exactly as it would be in production.

The theme in effect is read from the computed `color-scheme` on `<html>`,
which each flavour sets from its own palette, so the tests name no flavour.

### Behavioural coverage

`e2e/site.spec.ts` asserts:

- **Every page ships exactly one `<script>`**, the inline theme script, and
  the site works with JavaScript disabled entirely. This is the constraint
  most easily lost by accident.
- No stylesheet contains a `:visited` rule. Links deliberately look the same
  once opened, and browsers hide the visited state from `getComputedStyle`,
  so the stylesheets are the only thing a test can check.
- The home page leads with the bidding call to action. Leave bidding was the
  old front page, so losing that shortcut would make the site a regression for
  its main audience.
- The nav is generated from content and marks the current page.
- The Bidding dropdown opens by tap, by keyboard and with JavaScript disabled,
  marks the page being viewed, keeps its panel on screen at 320px, and has
  44px tap targets. The flavour audit runs with it open, so its panel's
  contrast is checked in all four flavours.
- The archive page's markdown link renders as a link. This is the regression
  test for a real bug: it once shipped as the literal text
  `[Annual Leave Bidding](/bidding)`.
- Unknown routes return a real 404 status and the styled 404 page.
- The skip link is the first keyboard stop.
- Every off-site link carries `noopener` and `noreferrer` and opens in a new
  tab, while `tel:` and `mailto:` do not.
- No page scrolls horizontally at 320px. The bidding page is full of very long
  Google Sheets URLs, which is exactly what causes overflow when a wrapping
  rule is missed.
- Every link tap target is at least 44px tall.

## Flaky tests

A test that fails intermittently is a broken test. Do not retry it, skip it,
or raise its timeout to make it pass. Find the cause.

Two causes have been hit here, and both are worth recognising:

- **A stale server.** When the suite used a detached `astro preview`, one left
  over from an earlier run kept answering on the port, and the suite tested
  stale HTML: contrast failures that were already fixed, and tab failures on
  markup plainly in the source. The foreground server above removed this. If
  results look impossible, check what is listening with `ss -lntp | grep 4329`.
- **Measuring a transition.** Anything that changes styles on a loaded page and
  then asserts on colour or layout races the site's CSS transitions. Wait for
  `document.getAnimations()` to finish instead of adding a timeout; see the
  flavour audit.

When CI fails, download the `playwright-report` artifact from the run. It
includes the traces captured on retry.

## Before opening a pull request

```bash
npm run check
npm run lint
npm run format:check
npm run test:coverage
pre-commit run --all-files
nix develop .#e2e --command npm run test:e2e
```

CI runs all of these. The image build runs `astro check` again, so a type or
content error fails the deploy as well.
