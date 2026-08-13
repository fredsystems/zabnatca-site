import { describe, expect, it } from "vitest";
import {
  accessibleSuffix,
  classifyLink,
  destinationLabel,
  iconForHref,
  isExternal,
  linkRel,
  linkTarget,
} from "../links";

describe("classifyLink", () => {
  it("recognises tel: links", () => {
    // Real value from the bidding page: a TEAM bridge with a conference ID
    // appended after commas.
    expect(classifyLink("tel:+13462350792,,357169702")).toBe("tel");
  });

  it("recognises mailto: links", () => {
    expect(classifyLink("mailto:zabnatca@zabnatca.org")).toBe("mailto");
  });

  it("treats a scheme in mixed case as that scheme", () => {
    expect(classifyLink("MailTo:zabnatca@zabnatca.org")).toBe("mailto");
    expect(classifyLink("TEL:5058564699")).toBe("tel");
  });

  it("treats root-relative paths as internal", () => {
    expect(classifyLink("/bidding")).toBe("internal");
  });

  it("treats bare relative paths as internal", () => {
    expect(classifyLink("bidding")).toBe("internal");
  });

  it("treats fragments as internal", () => {
    expect(classifyLink("#bid-schedule")).toBe("internal");
  });

  it("treats third-party absolute URLs as external", () => {
    expect(classifyLink("https://docs.google.com/spreadsheets/d/abc/edit")).toBe("external");
  });

  it("treats our own absolute URLs as internal, not external", () => {
    // The legacy WordPress content linked to its own pages absolutely. Those
    // must not be decorated as off-site links.
    expect(classifyLink("https://zabnatca.org/2025-leave/")).toBe("internal");
    expect(classifyLink("https://www.zabnatca.org/bidding")).toBe("internal");
  });

  it("ignores host casing when deciding internal vs external", () => {
    expect(classifyLink("https://WWW.ZabNatca.ORG/bidding")).toBe("internal");
  });

  it("classifies protocol-relative URLs by host, not as a root path", () => {
    // Regression guard: "//host/path" starts with "/", so a naive
    // root-relative check would call this internal and strip its rel/target.
    expect(classifyLink("//docs.google.com/spreadsheets/d/abc")).toBe("external");
    expect(classifyLink("//zabnatca.org/bidding")).toBe("internal");
  });

  it("degrades to internal for empty or whitespace input rather than throwing", () => {
    expect(classifyLink("")).toBe("internal");
    expect(classifyLink("   ")).toBe("internal");
  });

  it("tolerates surrounding whitespace from hand-edited frontmatter", () => {
    expect(classifyLink("  https://docs.google.com/x  ")).toBe("external");
  });

  it("does not throw on a malformed absolute URL", () => {
    // A typo'd URL must not fail the build the night before bidding opens.
    expect(() => classifyLink("https://")).not.toThrow();
  });
});

describe("isExternal", () => {
  it("is true only for off-site http(s) links", () => {
    expect(isExternal("https://docs.google.com/x")).toBe(true);
    expect(isExternal("https://zabnatca.org/x")).toBe(false);
    expect(isExternal("/bidding")).toBe(false);
    expect(isExternal("tel:5058564699")).toBe(false);
    expect(isExternal("mailto:a@b.org")).toBe(false);
  });
});

describe("linkRel", () => {
  it("returns the safe token pair for external links", () => {
    expect(linkRel("https://docs.google.com/x")).toBe("noopener noreferrer");
  });

  it("returns undefined for everything that stays on-site", () => {
    expect(linkRel("/bidding")).toBeUndefined();
    expect(linkRel("tel:5058564699")).toBeUndefined();
    expect(linkRel("mailto:a@b.org")).toBeUndefined();
  });
});

describe("linkTarget", () => {
  it("opens external links in a new tab", () => {
    expect(linkTarget("https://docs.google.com/x")).toBe("_blank");
  });

  it("navigates in place for internal links", () => {
    expect(linkTarget("/bidding")).toBeUndefined();
  });

  it("navigates in place for tel: so the dialer handoff is not orphaned", () => {
    expect(linkTarget("tel:5058564699")).toBeUndefined();
  });
});

describe("destinationLabel", () => {
  it("returns the bare host for an external link", () => {
    expect(destinationLabel("https://docs.google.com/spreadsheets/d/abc/edit")).toBe(
      "docs.google.com",
    );
  });

  it("strips a www. prefix", () => {
    expect(destinationLabel("https://www.aps.edu/schools/calendars")).toBe("aps.edu");
  });

  it("lowercases the host", () => {
    expect(destinationLabel("https://DOCS.GOOGLE.COM/x")).toBe("docs.google.com");
  });

  it("handles protocol-relative external URLs", () => {
    expect(destinationLabel("//drive.google.com/file/d/abc")).toBe("drive.google.com");
  });

  it("returns undefined for internal links, so we never label our own host", () => {
    expect(destinationLabel("/bidding")).toBeUndefined();
    expect(destinationLabel("https://zabnatca.org/2025-leave/")).toBeUndefined();
  });

  it("returns undefined for tel: and mailto:", () => {
    expect(destinationLabel("tel:5058564699")).toBeUndefined();
    expect(destinationLabel("mailto:a@b.org")).toBeUndefined();
  });
});

describe("iconForHref", () => {
  it("picks a phone icon for tel: and an envelope for mailto:", () => {
    expect(iconForHref("tel:5058564699")).toBe("phone");
    expect(iconForHref("mailto:zabnatca@zabnatca.org")).toBe("mail");
  });

  it("picks a chevron for internal navigation", () => {
    expect(iconForHref("/bidding")).toBe("chevron");
    expect(iconForHref("https://zabnatca.org/2025-leave/")).toBe("chevron");
  });

  it("distinguishes Google document types, which is the whole point", () => {
    // Nearly every link on the bidding page is a docs.google.com URL. The
    // icon is the only cue that says which kind of document it is.
    expect(iconForHref("https://docs.google.com/spreadsheets/d/abc/edit?usp=sharing")).toBe(
      "sheet",
    );
    expect(iconForHref("https://docs.google.com/presentation/d/abc/edit?usp=sharing")).toBe(
      "slides",
    );
    expect(iconForHref("https://docs.google.com/document/d/abc/edit")).toBe("file");
  });

  it("treats Drive links as files", () => {
    expect(iconForHref("https://drive.google.com/file/d/abc/view")).toBe("file");
  });

  it("falls back to a generic external icon for other hosts", () => {
    expect(iconForHref("https://www.aps.edu/schools/calendars")).toBe("external");
    expect(iconForHref("https://teams.microsoft.com/l/meetup-join/x")).toBe("external");
  });

  it("does not mistake a lookalike host for Google", () => {
    // Guards against a substring check being used instead of an exact host
    // comparison.
    expect(iconForHref("https://docs.google.com.evil.test/spreadsheets/d/abc")).toBe("external");
  });

  it("does not throw on a malformed external URL", () => {
    expect(() => iconForHref("https://")).not.toThrow();
  });
});

describe("accessibleSuffix", () => {
  it("warns that external links open a new tab", () => {
    expect(accessibleSuffix("https://docs.google.com/x")).toBe("opens in a new tab");
  });

  it("describes the handoff for tel: and mailto:", () => {
    expect(accessibleSuffix("tel:5058564699")).toBe("starts a phone call");
    expect(accessibleSuffix("mailto:a@b.org")).toBe("opens your email app");
  });

  it("adds nothing to plain internal navigation", () => {
    expect(accessibleSuffix("/bidding")).toBeUndefined();
  });
});
