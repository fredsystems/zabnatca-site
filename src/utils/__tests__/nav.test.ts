import { describe, expect, it } from "vitest";
import { buildNav, type NavItem, type NavSource, normalizePath } from "../nav";

const SITE: NavSource[] = [
  { id: "index", navLabel: "About", order: 1 },
  { id: "bidding", navLabel: "Current (2027)", navMenu: "Bidding", order: 2 },
  { id: "bidding-archive", navLabel: "Previous years", navMenu: "Bidding", order: 3 },
  { id: "2026-annual-leave", order: 99 },
];

/** Labels only, with menus written as `Menu > child, child`. */
function shape(items: NavItem[]): string[] {
  return items.map((item) =>
    item.kind === "link"
      ? item.label
      : `${item.label} > ${item.items.map((link) => link.label).join(", ")}`,
  );
}

describe("normalizePath", () => {
  it("strips trailing slashes", () => {
    expect(normalizePath("/bidding/")).toBe("/bidding");
    expect(normalizePath("/bidding//")).toBe("/bidding");
  });

  it("keeps the root as a single slash", () => {
    expect(normalizePath("/")).toBe("/");
    expect(normalizePath("")).toBe("/");
  });
});

describe("buildNav", () => {
  it("groups pages that share a navMenu into one dropdown", () => {
    expect(shape(buildNav(SITE, "/"))).toEqual([
      "About",
      "Bidding > Current (2027), Previous years",
    ]);
  });

  it("leaves pages without a navLabel out entirely", () => {
    // Archive pages stay reachable at their address without cluttering the nav.
    const hrefs = buildNav(SITE, "/").flatMap((item) =>
      item.kind === "link" ? [item.href] : item.items.map((link) => link.href),
    );
    expect(hrefs).not.toContain("/2026-annual-leave");
  });

  it("places a menu where its lowest-ordered page would be", () => {
    const sources: NavSource[] = [
      { id: "a", navLabel: "A", order: 5 },
      { id: "b", navLabel: "B late", navMenu: "M", order: 9 },
      { id: "c", navLabel: "C early", navMenu: "M", order: 1 },
    ];
    expect(shape(buildNav(sources, "/"))).toEqual(["M > C early, B late", "A"]);
  });

  it("does not depend on the order entries arrive in", () => {
    const reversed = [...SITE].reverse();
    expect(shape(buildNav(reversed, "/"))).toEqual(shape(buildNav(SITE, "/")));
  });

  it("breaks order ties by label", () => {
    const sources: NavSource[] = [
      { id: "z", navLabel: "Zulu", order: 1 },
      { id: "a", navLabel: "Alpha", order: 1 },
    ];
    expect(shape(buildNav(sources, "/"))).toEqual(["Alpha", "Zulu"]);
  });

  it("maps the index entry to the root", () => {
    const [about] = buildNav(SITE, "/");
    expect(about).toMatchObject({ kind: "link", href: "/" });
  });

  it("marks a top-level link as current", () => {
    const [about, bidding] = buildNav(SITE, "/");
    expect(about).toMatchObject({ isCurrent: true });
    expect(bidding).toMatchObject({ containsCurrent: false });
  });

  it("marks the child link and its menu when a menu page is current", () => {
    const [about, bidding] = buildNav(SITE, "/bidding-archive/");

    expect(about).toMatchObject({ isCurrent: false });
    expect(bidding?.kind).toBe("menu");
    if (bidding?.kind !== "menu") {
      return;
    }
    expect(bidding.containsCurrent).toBe(true);
    expect(bidding.items.map((link) => link.isCurrent)).toEqual([false, true]);
  });

  it("marks nothing on a page outside the nav", () => {
    const items = buildNav(SITE, "/2026-annual-leave");
    expect(items).toMatchObject([
      { kind: "link", isCurrent: false },
      { kind: "menu", containsCurrent: false },
    ]);
  });

  it("does not treat a path prefix as the current page", () => {
    // `/bidding-archive` starts with `/bidding`; a prefix match would light up
    // "Current" while the reader is looking at the archive.
    const [, bidding] = buildNav(SITE, "/bidding-archive");
    if (bidding?.kind !== "menu") {
      throw new Error("expected a menu");
    }
    expect(bidding.items[0]?.isCurrent).toBe(false);
  });

  it("returns an empty nav when no page opts in", () => {
    expect(buildNav([{ id: "x", order: 1 }], "/")).toEqual([]);
  });
});
