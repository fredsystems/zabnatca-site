# Editing the site

Every page is one markdown file in `src/content/pages/`. There is no admin
panel, no database and no login. To change the site you edit a text file and
rebuild the container.

## Adding a page

1. Create `src/content/pages/<name>.md`. The filename becomes the address, so
   `stewards.md` is served at `/stewards`.
2. Fill in the frontmatter, which is the block between the `---` lines.
   `title` and `description` are required; everything else is optional.
3. Write ordinary markdown below the frontmatter, and use `groups:` for lists
   of links.
4. Add `navLabel:` to put it in the top navigation.
5. Rebuild.

`index.md` is special: it is served at `/` rather than `/index`.

## Checking your work

```bash
npm run dev
```

That serves the site at <http://localhost:4321> and reloads as you type. Draft
pages are visible here and excluded from the real build.

If you get something wrong, the build fails and names the file and the field.
It cannot silently publish a broken page.

## Frontmatter reference

| Field         | Required | Purpose                                          |
| ------------- | -------- | ------------------------------------------------ |
| `title`       | yes      | Browser tab title, and the heading unless overridden |
| `description` | yes      | Search result and link preview text, max 200 chars |
| `heading`     | no       | Visible page heading, when it differs from `title` |
| `lede`        | no       | Short intro paragraph, shown larger than body text |
| `navLabel`    | no       | Text for the nav link. Omit to keep the page out of the nav |
| `order`       | no       | Nav ordering, lowest first. Defaults to 99        |
| `draft`       | no       | `true` hides it from the published site           |
| `updated`     | no       | Date, shown as "Last updated"                     |
| `cta`         | no       | One prominent button under the lede               |
| `callouts`    | no       | Highlighted notices above the body                |
| `areas`       | no       | Per-area tabs, shown above `groups`               |
| `groups`      | no       | Clusters of links below the areas                 |

A page left out of the nav is still published and still reachable at its
address. That is how `2025-leave.md` works: anyone following an old link finds
it, but it does not clutter the navigation.

## Links

A link needs only a label and a destination:

```yaml
- label: East
  href: "https://docs.google.com/spreadsheets/d/abc/edit"
```

Everything else is worked out automatically from the address:

- The icon. A spreadsheet, a slide deck, a Drive file, a phone number, an
  email address and an ordinary web page each get their own.
- Whether it opens in a new tab. Off-site links do; phone and email links do
  not, because that would strand an empty tab on a phone.
- The `rel` attributes that make opening a new tab safe.
- What a screen reader announces, such as "opens in a new tab".
- A small destination hint under off-site links, so a controller can see they
  are about to open `docs.google.com` before spending mobile data on it.

Phone numbers use `tel:` and email uses `mailto:`:

```yaml
- label: Facility phone
  href: "tel:5058564699"
  note: 505-856-4699
```

Quote any address containing `?`, `%` or `&`, which is most Google links.

## Link groups

A group is a heading with links under it. `layout` picks how they are
arranged.

Use `grid` for short, parallel labels such as the six area names. They tile
into columns on wider screens:

```yaml
groups:
  - title: Bid schedule
    layout: grid
    links:
      - label: East
        href: "https://docs.google.com/spreadsheets/d/abc/edit"
      - label: North
        href: "https://docs.google.com/spreadsheets/d/def/edit"
```

Use `list` when the labels are long or uneven, such as a contact block. They
stack full width:

```yaml
groups:
  - title: Bidding contact
    layout: list
    links:
      - label: Bidding line
        href: "tel:+13462350792,,357169702"
        note: Conference ID 357169702
```

Both layouts are a single column on a phone. The difference only applies once
there is room for more.

## Area tabs

`areas` renders a row of tabs. The reader picks their area and sees only that
area's documents.

```yaml
areas:
  title: Your area
  description: Select an area to see only its documents.
  items:
    - name: East
      links:
        - label: Bid schedule
          href: "https://docs.google.com/spreadsheets/d/abc/edit"
        - label: 2026 leave calendar
          href: "https://docs.google.com/spreadsheets/d/def/edit"
        - label: 2026 OT tracks
          href: "https://docs.google.com/spreadsheets/d/ghi/edit"
    - name: TMU
      links:
        - label: Bid schedule
          href: "https://docs.google.com/spreadsheets/d/jkl/edit"
```

Each area takes a `name`, an optional `note` shown at the top of its panel,
and its `links`. The first area is selected when the page loads.

This replaced three separate grids that each listed all six areas. Finding
your own area meant scanning three six-item lists of near-identical labels; now
it is one tap and three links.

A few things worth knowing:

- The tabs are pure CSS and work with JavaScript switched off. Nothing needs
  to be added to make that true, but adding a script to this page would break
  it.
- Switching tabs does not reload the page or change the address.
- Area names must be distinct. If two are the same, the second gets a numeric
  suffix internally so the tabs keep working.
- Twelve areas is the maximum. Beyond that the build fails with a message
  naming the field.
- Areas always render above `groups`, whatever order the frontmatter is
  written in.

## Callouts

A callout is a highlighted notice. `tone` sets its colour, its icon, and the
word a screen reader announces first.

```yaml
callouts:
  - tone: warning
    title: Dark mode can invert the calendar colors
    text: >-
      If your phone is set to dark mode, the colors in the calendars below may
      appear reversed.
```

| Tone      | Announced as | Use for                                  |
| --------- | ------------ | ---------------------------------------- |
| `info`    | Note         | Neutral supporting information            |
| `success` | Confirmed    | Something is done or correct              |
| `warning` | Warning      | Something to watch out for                |
| `danger`  | Important    | Out of date, or likely to cause a mistake |

The `>-` after `text:` lets the message run over several lines while staying
one paragraph. Keep the indentation consistent.

`text` accepts inline markdown, so `**bold**` and `[a link](/bidding)` both
work. `title` does not; keep it plain.

## Call to action

One prominent button, rendered directly under the lede:

```yaml
cta:
  label: Annual Leave Bidding
  href: /bidding
  note: Bid schedules, leave calendars and OT tracks for all six areas.
```

The home page uses this because leave bidding was the front page of the old
site, so most people arrive at the bare address expecting the bid schedule.

## A complete example

```markdown
---
title: Annual Leave Bidding
description: Current bidding information for Albuquerque Center.
heading: 2026 Annual Leave Bidding
lede: Bid schedules and leave calendars for all six areas.
navLabel: Bidding
order: 2
updated: 2026-08-13
callouts:
  - tone: warning
    title: Read this first
    text: Check the [contact list](#) before calling the bidding line.
groups:
  - title: Bid schedule
    layout: grid
    links:
      - label: East
        href: "https://docs.google.com/spreadsheets/d/abc/edit"
      - label: TMU
        href: "https://docs.google.com/spreadsheets/d/def/edit"
---

Optional prose goes here. Plain markdown: paragraphs, `## headings`, lists
and links all work.
```

## Yearly rollover

When bidding moves to a new year:

1. Move the previous calendars into a new archive page, following
   `2025-leave.md`. Give it a `danger` callout saying it is not current, and
   no `navLabel`.
2. Update the three links under each area in `bidding.md`, plus the `heading`
   and the year in each label.
3. Update `updated:` on both.
4. Point the archive link in `bidding.md` at the new archive page.

Keeping the old page at its original address matters. Controllers bookmark
these, and a dead link during bidding is worse than an outdated calendar
clearly marked as outdated.
