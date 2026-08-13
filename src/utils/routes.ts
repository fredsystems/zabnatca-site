/**
 * Mapping between content-collection entry ids and site URLs.
 *
 * Astro's glob loader derives an entry's `id` from its filename, so
 * `bidding.md` becomes `"bidding"` and `index.md` becomes `"index"`. The home
 * page is the one case where the id and the URL disagree, and that mismatch
 * has to be handled identically in three places — `getStaticPaths`, the
 * navigation, and any internal link built from an id. Centralising it here
 * stops those three drifting apart, which would silently produce a page
 * served at `/index` instead of `/`.
 */

/** The entry id that represents the site root. */
const ROOT_ID = "index";

/** Strips leading and trailing slashes so ids and paths compare cleanly. */
function normalize(id: string): string {
  return id.replace(/^\/+/, "").replace(/\/+$/, "");
}

/**
 * The URL path a content entry is served at.
 *
 * `index` maps to `/`; everything else maps to `/<id>`.
 */
export function pagePath(id: string): string {
  const clean = normalize(id);

  if (clean === "" || clean === ROOT_ID) {
    return "/";
  }

  return `/${clean}`;
}

/**
 * The value for the `[...slug]` rest parameter in `getStaticPaths`.
 *
 * Astro renders a rest parameter of `undefined` at the site root, which is how
 * a catch-all route serves `/`. Returning an empty string instead would
 * produce a build error about a duplicate or malformed route, so the
 * distinction matters.
 */
export function slugParam(id: string): string | undefined {
  const clean = normalize(id);

  if (clean === "" || clean === ROOT_ID) {
    return undefined;
  }

  return clean;
}

/** True when the entry is the site's home page. */
export function isHome(id: string): boolean {
  return pagePath(id) === "/";
}
