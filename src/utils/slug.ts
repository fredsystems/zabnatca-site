/**
 * Slug generation for element ids.
 *
 * The area tabs on the bidding page are built from hidden radio inputs, which
 * means every area needs an `id` for its `<label for="...">` to point at.
 * Those ids are derived from the area names so the markup stays readable
 * ("area-north-west" rather than "area-2"), which matters when someone is
 * debugging the page a year from now.
 */

/** Lowercases and reduces a string to `a-z0-9` separated by single hyphens. */
export function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+/, "")
    .replace(/-+$/, "");
}

/**
 * Slugifies a list of names, guaranteeing every result is unique and non-empty.
 *
 * Duplicates gain a numeric suffix and empty results fall back to their index.
 * A collision here would produce two elements sharing an `id`, which silently
 * breaks the `<label for>` association: clicking one area's tab would select a
 * different area's panel. Guaranteeing uniqueness in code is cheaper than
 * relying on whoever edits the content next to never repeat a name.
 */
export function uniqueSlugs(names: readonly string[]): string[] {
  const seen = new Map<string, number>();

  return names.map((name, index) => {
    const base = slugify(name) || `item-${index}`;
    const previous = seen.get(base);

    if (previous === undefined) {
      seen.set(base, 1);
      return base;
    }

    const next = previous + 1;
    seen.set(base, next);
    return `${base}-${next}`;
  });
}
