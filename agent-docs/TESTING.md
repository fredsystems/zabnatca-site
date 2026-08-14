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

Vitest covers `src/utils/`, currently 68 tests over four modules:

- `links.ts` - classifying an address into internal, external, `tel:` or
  `mailto:`, and deriving the icon, `rel`, `target` and screen-reader text.
- `routes.ts` - mapping content entry ids to URLs, including the `index.md`
  to `/` special case.
- `markdown.ts` - inline markdown rendering for frontmatter fields.
- `slug.ts` - deriving unique element ids from area names for the tab
  controls.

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

Tests run against the preview server, which serves the real `dist/` output,
not the dev server. Assertions therefore cover the artifact that actually
ships, including minified CSS, hashed asset URLs and directory-style routing.

Two projects run: desktop, and a Pixel 5 mobile emulation. Mobile is a
first-class target, not an afterthought.

### Why there is no webServer block

Playwright's `webServer` option is not used. Astro 7's `astro preview`
daemonises: it forks a detached server, prints its pid and returns after about
two seconds. Playwright expects the process it spawns to stay in the
foreground, so it aborts with "webServer exited early".

`e2e/global-setup.ts` drives the daemon instead - stop, build, start, wait for
a response - and `e2e/global-teardown.ts` stops it again. Nothing is left
listening after a run.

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

When writing a loop like that, note that an `expect` failure throws. An
earlier version reported only Frappe's failures and never reached Latte, which
was also failing. Prefer collecting results across the loop when you need to
see everything at once.

### Behavioural coverage

`e2e/site.spec.ts` asserts:

- **No page ships a `<script>` element**, and the site works with JavaScript
  disabled entirely. This is the constraint most easily lost by accident.
- The home page leads with the bidding call to action. Leave bidding was the
  old front page, so losing that shortcut would make the site a regression for
  its main audience.
- The nav is generated from content and marks the current page.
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

One trap has already been hit here twice, and it is worth recognising. Because
the preview server is a detached daemon, one left over from an earlier run
keeps listening on port 4321. Anything that treats "the port answers" as "the
server is current" then runs the whole suite against stale HTML.

It produced two impossible-looking results during development: an
accessibility audit reporting contrast failures that had already been fixed,
and a tab suite failing on markup that was plainly present in the source.

The global setup now stops any stale daemon before building, so this should
not recur. If results still look impossible, check what is actually listening
and what it is serving:

```bash
ss -lntp | grep 4321
npx astro preview status
npx astro preview stop
```

Note that `pkill -f "astro preview"` does not match it - the process command
line is `astro.mjs preview`. Worse, that pattern matches the shell running the
`pkill` itself, so the command appears to hang while killing its own session.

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
