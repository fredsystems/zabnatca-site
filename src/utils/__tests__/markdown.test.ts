import { describe, expect, it } from "vitest";
import { renderInline } from "../markdown";

describe("renderInline", () => {
  it("renders a markdown link, which is the bug this module exists to fix", () => {
    // Regression test. The 2025-leave archive page points readers at the
    // current bidding page through a callout; before inline rendering existed
    // that link shipped to production as literal "[text](/bidding)".
    expect(renderInline("See the [Annual Leave Bidding](/bidding) page.")).toBe(
      'See the <a href="/bidding">Annual Leave Bidding</a> page.',
    );
  });

  it("renders bold and italic emphasis", () => {
    expect(renderInline("**bold**")).toBe("<strong>bold</strong>");
    expect(renderInline("_italic_")).toBe("<em>italic</em>");
  });

  it("renders code spans, used for naming files and frontmatter keys", () => {
    expect(renderInline("edit `src/content/pages/index.md`")).toBe(
      "edit <code>src/content/pages/index.md</code>",
    );
  });

  it("does not wrap output in a paragraph", () => {
    // The calling component supplies its own block element. A stray <p> here
    // would nest <p> inside <p> and be silently reparented by the browser.
    const result = renderInline("plain text");
    expect(result).toBe("plain text");
    expect(result).not.toContain("<p>");
  });

  it("leaves plain text untouched", () => {
    expect(renderInline("No markup at all.")).toBe("No markup at all.");
  });

  it("does not convert soft line wraps into <br>", () => {
    // Content files use YAML folded scalars (`>-`), which preserve single
    // newlines. With `breaks: true` every wrapped line in a callout would
    // gain a spurious line break.
    expect(renderInline("one\ntwo")).not.toContain("<br");
  });

  it("returns an empty string for empty or whitespace-only input", () => {
    expect(renderInline("")).toBe("");
    expect(renderInline("   \n  ")).toBe("");
  });

  it("trims surrounding whitespace from folded YAML scalars", () => {
    expect(renderInline("  hello  ")).toBe("hello");
  });

  it("escapes a bare ampersand into a valid entity", () => {
    expect(renderInline("BWS &amp; leave")).toContain("&amp;");
  });
});
