import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
// `z` is imported from `astro/zod` rather than re-exported from
// `astro:content`. Astro's own module template marks that re-export
// "TODO: remove in Astro 7", and this project is already on Astro 7 — so the
// convenience import is deprecated and will break on a future minor.
import { z } from "astro/zod";

/**
 * ════════════════════════════════════════════════════════════════════════════
 *  HOW TO ADD OR EDIT A PAGE
 * ════════════════════════════════════════════════════════════════════════════
 *
 * Every page on this site is one markdown file in `src/content/pages/`. There
 * is no admin panel, no database and no login — which is the point of moving
 * off WordPress.
 *
 *   1. Create `src/content/pages/<name>.md`. The filename becomes the URL:
 *      `stewards.md` is served at `/stewards`. `index.md` is the home page.
 *   2. Fill in the frontmatter (the block between the `---` lines). `title`
 *      and `description` are required; everything else is optional.
 *   3. Write normal markdown below the frontmatter for prose, and/or use the
 *      `groups:` field for lists of links.
 *   4. Add `navLabel: Something` to put it in the top navigation.
 *   5. Rebuild the container. Done.
 *
 * The schema below is enforced at build time. A missing `title`, a typo in a
 * `tone:` value, or a link with no `href` fails `npm run build` with a message
 * naming the file and field — it can never silently deploy a broken page.
 *
 * Set `draft: true` to work on a page without publishing it. Drafts render on
 * the local dev server and are excluded from the production build.
 */

/** A single labelled destination. */
const linkSchema = z.object({
  /** Visible link text. Keep it short — these are tap targets on a phone. */
  label: z.string().min(1),

  /**
   * Where it goes. May be an absolute URL, a site path (`/bidding`), a
   * `tel:` number or a `mailto:` address.
   *
   * Nothing else needs to be declared: whether the link opens a new tab, what
   * `rel` tokens it carries, which icon it shows and what a screen reader
   * announces are all derived from this string by `src/utils/links.ts`.
   */
  href: z.string().min(1),

  /** Optional clarifying text shown beneath the label. */
  note: z.string().optional(),
});

/**
 * A titled cluster of links — "Bid Schedule", "2026 Leave Calendars", and so
 * on. The bidding page is essentially six of these, which is why they are
 * data rather than hand-written markup.
 */
const groupSchema = z.object({
  title: z.string().min(1),

  /** Optional explanatory line under the group heading. */
  description: z.string().optional(),

  /**
   * `grid` tiles the links into columns — right for short, parallel labels
   * like the six area names (EAST, NORTH, TMU, ...).
   *
   * `list` stacks them full width — right for mixed, sentence-like entries
   * such as the contact block, where labels differ wildly in length.
   */
  layout: z.enum(["grid", "list"]).default("grid"),

  links: z.array(linkSchema).min(1),
});

/** A highlighted notice rendered above the page body. */
const calloutSchema = z.object({
  /**
   * Controls the callout's colour, icon, and the visually-hidden word a
   * screen reader announces before the text ("Warning", "Important", ...).
   *
   * Note that none of these render as `role="alert"`. That role is for
   * content that appears in response to something the user did; using it for
   * static page content makes a screen reader interrupt itself on load and
   * is a common accessibility mistake.
   */
  tone: z.enum(["info", "success", "warning", "danger"]).default("info"),

  /** Optional bold heading inside the callout. */
  title: z.string().optional(),

  /** Body text. Inline markdown (`**bold**`, links) is supported. */
  text: z.string().min(1),
});

const pages = defineCollection({
  loader: glob({ base: "./src/content/pages", pattern: "**/*.md" }),

  schema: z.object({
    /** Browser tab title and, by default, the page's visible heading. */
    title: z.string().min(1),

    /**
     * Meta description for search results and link previews.
     *
     * Capped at 200 characters because search engines truncate around 160 and
     * an over-long description is silently cut mid-sentence. The limit is a
     * build error rather than a lint warning so it cannot drift.
     */
    description: z.string().min(1).max(200),

    /** Visible `<h1>`, when it should differ from the tab title. */
    heading: z.string().optional(),

    /** Short intro paragraph, rendered larger than body text. */
    lede: z.string().optional(),

    /**
     * A single prominent call-to-action button, rendered directly beneath the
     * lede and above the page body.
     *
     * This exists for one specific reason. On the old WordPress site, leave
     * bidding *was* the front page, so everyone at the facility has
     * `zabnatca.org` bookmarked expecting to land on the bid schedule. Now
     * that the front page is an about page, the bidding link has to be the
     * most obvious thing above the fold or the site is a regression for its
     * primary audience.
     */
    cta: z
      .object({
        label: z.string().min(1),
        href: z.string().min(1),
        /** Optional supporting line rendered under the button. */
        note: z.string().optional(),
      })
      .optional(),

    /**
     * Nav link text. Omit entirely to keep the page out of the navigation
     * while still publishing it — used for archive pages such as the 2025
     * leave calendars, which must stay reachable at their original URL for
     * anyone following an old link, without cluttering the nav.
     */
    navLabel: z.string().optional(),

    /** Nav ordering, low to high. Pages without a `navLabel` ignore this. */
    order: z.number().int().nonnegative().default(99),

    /** Hide from the production build while keeping it visible in `npm run dev`. */
    draft: z.boolean().default(false),

    /**
     * When the content was last checked. Rendered as "Last updated ..." so a
     * controller can tell at a glance whether they are looking at current
     * bidding information — the single most important question on this site.
     */
    updated: z.coerce.date().optional(),

    /** Notices shown above the page body. */
    callouts: z.array(calloutSchema).default([]),

    /** Link clusters shown below the markdown body. */
    groups: z.array(groupSchema).default([]),
  }),
});

export const collections = { pages };
