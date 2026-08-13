import { describe, expect, it } from "vitest";
import { isHome, pagePath, slugParam } from "../routes";

describe("pagePath", () => {
  it("maps the index entry to the site root", () => {
    expect(pagePath("index")).toBe("/");
  });

  it("maps a normal entry to a root-relative path", () => {
    expect(pagePath("bidding")).toBe("/bidding");
    expect(pagePath("2025-leave")).toBe("/2025-leave");
  });

  it("preserves nested ids", () => {
    expect(pagePath("archive/2024-leave")).toBe("/archive/2024-leave");
  });

  it("tolerates ids that already carry slashes", () => {
    expect(pagePath("/bidding")).toBe("/bidding");
    expect(pagePath("bidding/")).toBe("/bidding");
    expect(pagePath("/index")).toBe("/");
  });

  it("maps an empty id to the root rather than emitting a bare slash path", () => {
    expect(pagePath("")).toBe("/");
  });
});

describe("slugParam", () => {
  it("returns undefined for the home page", () => {
    // Astro renders a rest parameter of `undefined` at the site root. An
    // empty string here is a build error, so this is the load-bearing case.
    expect(slugParam("index")).toBeUndefined();
    expect(slugParam("")).toBeUndefined();
  });

  it("returns the bare slug for other pages", () => {
    expect(slugParam("bidding")).toBe("bidding");
    expect(slugParam("/2025-leave/")).toBe("2025-leave");
  });
});

describe("isHome", () => {
  it("identifies the home entry however it is written", () => {
    expect(isHome("index")).toBe(true);
    expect(isHome("/index")).toBe(true);
    expect(isHome("")).toBe(true);
  });

  it("rejects every other entry", () => {
    expect(isHome("bidding")).toBe(false);
    expect(isHome("index-of-things")).toBe(false);
  });
});

describe("pagePath and slugParam agree", () => {
  it.each(["index", "bidding", "2025-leave", "archive/old"])(
    "produce a consistent route for %s",
    (id) => {
      const slug = slugParam(id);
      const expected = slug === undefined ? "/" : `/${slug}`;
      expect(pagePath(id)).toBe(expected);
    },
  );
});
