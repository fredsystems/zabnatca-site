import { describe, expect, it } from "vitest";
import { slugify, uniqueSlugs } from "../slug";

describe("slugify", () => {
  it("lowercases and hyphenates the real area names", () => {
    expect(slugify("East")).toBe("east");
    expect(slugify("North West")).toBe("north-west");
    expect(slugify("TMU")).toBe("tmu");
  });

  it("collapses runs of separators into a single hyphen", () => {
    expect(slugify("South   East")).toBe("south-east");
    expect(slugify("A -- B")).toBe("a-b");
  });

  it("strips leading and trailing separators", () => {
    expect(slugify("  East  ")).toBe("east");
    expect(slugify("--East--")).toBe("east");
  });

  it("drops characters that are not valid in an id fragment", () => {
    expect(slugify("Area 51 (north)")).toBe("area-51-north");
  });

  it("returns an empty string when nothing survives", () => {
    expect(slugify("!!!")).toBe("");
    expect(slugify("")).toBe("");
  });
});

describe("uniqueSlugs", () => {
  it("passes through distinct names unchanged", () => {
    expect(uniqueSlugs(["East", "North", "North West", "TMU"])).toEqual([
      "east",
      "north",
      "north-west",
      "tmu",
    ]);
  });

  it("suffixes duplicates rather than emitting a colliding id", () => {
    // Two elements sharing an id silently breaks <label for>: tapping one
    // area's tab would open a different area's panel.
    expect(uniqueSlugs(["East", "East", "East"])).toEqual(["east", "east-2", "east-3"]);
  });

  it("treats names that differ only in punctuation as duplicates", () => {
    expect(uniqueSlugs(["North West", "north-west"])).toEqual(["north-west", "north-west-2"]);
  });

  it("falls back to an index when a name slugifies to nothing", () => {
    expect(uniqueSlugs(["!!!", "East"])).toEqual(["item-0", "east"]);
  });

  it("returns one slug per input, always", () => {
    const names = ["East", "East", "!!!", "TMU", ""];
    const slugs = uniqueSlugs(names);

    expect(slugs).toHaveLength(names.length);
    expect(new Set(slugs).size).toBe(names.length);
    expect(slugs.every((s) => s.length > 0)).toBe(true);
  });

  it("handles an empty list", () => {
    expect(uniqueSlugs([])).toEqual([]);
  });
});
