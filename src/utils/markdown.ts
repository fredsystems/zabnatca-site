import { marked } from "marked";

/**
 * Inline markdown rendering for short strings that live in frontmatter.
 *
 * Page *bodies* are rendered by Astro's own markdown pipeline. Frontmatter
 * *fields* are not — they arrive as plain strings. Without this, a callout
 * written as `[the bidding page](/bidding)` renders those literal brackets to
 * the reader, which is exactly the bug this module was added to fix.
 *
 * `parseInline` rather than `parse` is deliberate: it renders emphasis, links
 * and code spans but does not wrap the result in a `<p>`, so the calling
 * component keeps control of its own block structure.
 *
 * ## On trust
 *
 * The output is injected with `set:html`, so it is not escaped. That is safe
 * here and only here: this content comes from markdown files in this
 * repository, authored by maintainers and rendered at build time. There is no
 * user input anywhere in this site — no forms, no comments, no CMS, no runtime
 * rendering. If that ever changes, this function must sanitize before
 * returning.
 */

// GitHub-flavoured markdown, but with `breaks` off so that YAML folded
// scalars (the `>-` blocks used throughout the content files) do not turn
// their soft line wraps into stray <br> tags.
marked.use({
  gfm: true,
  breaks: false,
});

/**
 * Renders a single line of markdown to HTML.
 *
 * Returns an empty string for empty input rather than throwing, so an
 * optional frontmatter field can be passed straight through.
 */
export function renderInline(text: string): string {
  const trimmed = text.trim();

  if (trimmed.length === 0) {
    return "";
  }

  // `parseInline` is synchronous unless an async extension is registered, and
  // none is. The cast documents that invariant rather than hiding it behind an
  // unnecessary `await` in every calling component.
  return marked.parseInline(trimmed) as string;
}
