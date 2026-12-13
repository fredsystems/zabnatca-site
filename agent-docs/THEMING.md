# Theming

The site uses [Catppuccin](https://github.com/catppuccin/catppuccin). All four
flavours are built; two are in use, one dark and one light.

| Flavour     | Appearance                          | Notes                        |
| ----------- | ----------------------------------- | ---------------------------- |
| `mocha`     | Darkest                             | The dark theme               |
| `macchiato` | Dark, slightly warmer and softer    |                              |
| `frappe`    | Dark, lowest contrast               |                              |
| `latte`     | Light                               | The light theme              |

## Which theme a reader sees

| Toggle in the footer | Result                                           |
| -------------------- | ------------------------------------------------ |
| Auto (the default)   | Follows the device's light/dark setting          |
| Light                | The light flavour, remembered on this device     |
| Dark                 | The dark flavour, remembered on this device      |

Auto is a `prefers-color-scheme` media query, so it works with JavaScript
blocked. A browser that reports no preference gets the dark flavour. The
toggle needs the inline theme script and is hidden without it. See "The theme
script" in `ARCHITECTURE.md` for how that script is kept to the minimum.

## Changing the flavours permanently

Edit two lines in `src/styles/_theme.scss`:

```scss
$dark-flavor: "mocha" !default;
$light-flavor: "latte" !default;
```

Rebuild. That is the entire change. No component references a flavour by name,
because components style themselves with semantic tokens rather than palette
colours, and the theme script only ever says "light" or "dark".

## Demonstrating a flavour without rebuilding

Every flavour is also emitted as a `[data-flavor="..."]` block. Set that
attribute on `<html>` in browser devtools and the whole page re-themes
instantly, with no JavaScript and no server round trip:

```html
<html lang="en" data-flavor="latte">
```

This exists so alternatives can be shown against the real deployed site in
seconds. The cost is about thirty custom-property declarations per flavour,
which compress well because the property names repeat.

A `data-flavor` attribute wins over both Auto and the toggle, so a demo shows
the flavour asked for whatever the machine's setting.

Do not ship a hardcoded `data-flavor` attribute in the layout to change the
site's look. Change `$dark-flavor` or `$light-flavor` instead.

## File layout

| File              | Contains                                                |
| ----------------- | ------------------------------------------------------- |
| `_flavors.scss`   | The four palettes, verbatim. Data only, no selectors     |
| `_theme.scss`     | Active flavour, brand colours, semantic token mapping    |
| `_tokens.scss`    | Spacing, radii, breakpoints, fonts. Not colours          |
| `main.scss`       | Emits `:root` and the per-flavour override blocks        |

`_flavors.scss` holds upstream constants. Never edit the numbers there to
adjust an appearance; change the mapping in `_theme.scss`.

Colours are CSS custom properties because a single attribute must be able to
re-theme the page. Spacing and breakpoints are Sass variables because they
never change at runtime and compile away to nothing.

## Semantic tokens

Components use these. They must not use `--color-base`, `--color-surface0` or
any raw hex.

### Surfaces

One ordering holds for light and dark flavours alike: `band` is darkest, the
page sits above it, and cards sit above the page.

| Token                    | Use                                     |
| ------------------------ | --------------------------------------- |
| `--color-band`           | Nav and footer bands                    |
| `--color-page`           | Page background                         |
| `--color-surface`        | Cards, callouts, code spans             |
| `--color-surface-hover`  | Hover fill, only under `--color-text`   |

Card content deliberately lands on `--color-surface`, which is the palette's
`base`. Catppuccin tunes every accent ramp to clear 4.5:1 against `base`
specifically, so anything inside a card inherits that guarantee.

An earlier revision put cards on `surface0`, which is the intuitive choice and
is wrong. `surface0` is lighter than `base` in the dark flavours and darker in
Latte, and accent text missed AA in both directions:

| Flavour | Colour on `surface0` | Ratio  |
| ------- | -------------------- | ------ |
| Frappe  | peach `#ef9f76`      | 4.45:1 |
| Frappe  | blue `#8caaee`       | 4.09:1 |
| Latte   | blue `#256bf5`       | 3.02:1 |
| Latte   | subtext1             | 3.93:1 |

Hover states change the border and shadow, never the fill, for the same
reason. Automated audits do not exercise hover, so a fill swap there would
reintroduce these failures unnoticed.

### Text

| Token                | Use                                            |
| -------------------- | ---------------------------------------------- |
| `--color-text`       | Body copy and headings                         |
| `--color-text-muted` | Notes, captions, "last updated", hints         |
| `--color-on-primary` | Foreground on a filled `--color-primary` control |

`--color-text-muted` maps to `subtext1`, not `subtext0`. `subtext0` fails AA
for text below 18.66px in two flavours: 4.26:1 on Frappe's cards, and 4.06:1
on Latte's nav band. Do not use `--color-subtext0` for body-sized text.

### Roles

| Token                  | Use                     |
| ---------------------- | ----------------------- |
| `--color-primary`      | Links and primary actions |
| `--color-primary-alt`  | Link hover              |
| `--color-success`      | Confirmation            |
| `--color-warning`      | Caution                 |
| `--color-danger`       | Errors, stale content   |
| `--color-info`         | Neutral notices         |

Visited links get no colour of their own, by choice: a link looks the same
whether or not it has been opened. The global `a` rule sets `color`, which
also overrides the browser's default purple. Do not add a `:visited` rule; an
e2e test fails if any shipped stylesheet contains one.

The link colours are darkened in light flavours only. Catppuccin Latte's blue
reaches 4.29:1 against `base`, which fails AA for a site that is structurally a
page full of links. The dark flavours clear AA unmodified and are left exactly
as published.

## Brand colours

Sampled from the Zia mark in `src/assets/zabnatca-logo.png`:

| Token          | Value     |
| -------------- | --------- |
| `--brand-gold` | `#FEC924` |
| `--brand-red`  | `#E4231A` |

These sit outside the flavour system on purpose. They are the union's
identity, so they must not shift when the flavour changes, or the palette
drifts away from the logo in the header.

Both are decorative only. Never use them as a text colour and never place text
on them. `--brand-gold` on Latte's background is about 1.6:1.

`--color-accent-warm` echoes the gold and tracks the flavour, and is also
decorative only - rules, borders, underlines. Latte's peach is `#fe640b`,
which reaches 2.63:1 against the card surface. Latte has no warm ramp clearing
4.5:1 except `red`, which is already the danger colour. Warm text is therefore
not available in every flavour; anything that must read as text uses
`--color-text`.

## Verifying a change

The Playwright suite audits every route in all four flavours with axe:

```bash
nix develop .#e2e --command npm run test:e2e
```

That test is what found every ratio quoted above. If you change a colour
mapping, run it before committing.
