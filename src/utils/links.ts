/**
 * Link classification.
 *
 * Page content is authored as data in `src/content/pages/*.md`, where a link
 * is nothing but a label and an `href` string. Everything else the markup
 * needs — which icon to show, whether to open a new tab, which `rel` tokens
 * are required, what to announce to a screen reader — is derived here instead
 * of being repeated in frontmatter for every one of the ~30 links on the
 * bidding page.
 *
 * That keeps the authoring surface as small as possible: whoever updates the
 * site next year writes a label and a URL and gets correct, accessible markup
 * for free.
 */

import type { IconName } from "../components/icons";

/** How a link should be presented and annotated. */
export type LinkKind = "internal" | "external" | "tel" | "mailto";

/**
 * Hosts that are "us". A link to one of these is internal even when written
 * absolutely, which matters because the legacy WordPress content used
 * fully-qualified `https://zabnatca.org/...` URLs for its own pages — those
 * should not be dressed up as external links pointing off-site.
 */
const INTERNAL_HOSTS: ReadonlySet<string> = new Set(["zabnatca.org", "www.zabnatca.org"]);

/**
 * Classifies an href.
 *
 * Deliberately total: it never throws and never returns null. Malformed input
 * degrades to a sensible presentation rather than breaking the build, because
 * the cost of a typo'd URL rendering as a plain internal link is far lower
 * than the cost of the whole site failing to deploy the night before bidding
 * opens.
 */
export function classifyLink(href: string): LinkKind {
  const value = href.trim();

  if (value.length === 0) {
    return "internal";
  }

  const lower = value.toLowerCase();

  if (lower.startsWith("tel:")) {
    return "tel";
  }

  if (lower.startsWith("mailto:")) {
    return "mailto";
  }

  // Protocol-relative URLs must be tested before the bare "/" check below,
  // otherwise "//docs.google.com/..." is misread as a site-root path.
  if (lower.startsWith("//")) {
    return hostKind(`https:${value}`);
  }

  if (lower.startsWith("#") || lower.startsWith("/")) {
    return "internal";
  }

  if (lower.startsWith("http://") || lower.startsWith("https://")) {
    return hostKind(value);
  }

  // Anything else is a bare relative path such as "bidding".
  return "internal";
}

/** Resolves an absolute URL to internal/external by hostname. */
function hostKind(absolute: string): LinkKind {
  try {
    const { hostname } = new URL(absolute);
    return INTERNAL_HOSTS.has(hostname.toLowerCase()) ? "internal" : "external";
  } catch {
    // Unparseable but clearly not a local path — treat as off-site so it at
    // least gets the safe `rel` treatment.
    return "external";
  }
}

/** True when the link leaves the site and should open in a new tab. */
export function isExternal(href: string): boolean {
  return classifyLink(href) === "external";
}

/**
 * `rel` tokens for an anchor, or `undefined` when none are needed.
 *
 * `noopener` is the security-relevant one: without it, a page opened via
 * `target="_blank"` can reach back through `window.opener`. `noreferrer` is
 * included because there is no reason to leak this site's URLs to the
 * third-party spreadsheet hosts the bidding page links to.
 */
export function linkRel(href: string): string | undefined {
  return isExternal(href) ? "noopener noreferrer" : undefined;
}

/** `target` for an anchor, or `undefined` to navigate in place. */
export function linkTarget(href: string): "_blank" | undefined {
  return isExternal(href) ? "_blank" : undefined;
}

/**
 * Short, human-readable destination for an external link — e.g.
 * `docs.google.com`.
 *
 * Shown as a sublabel under external links. On the bidding page almost every
 * link is a differently-named Google Sheet, so surfacing the destination host
 * tells a controller what they are about to open before they burn mobile data
 * on it. Returns `undefined` for anything that is not external, since
 * annotating an internal link with our own hostname is just noise.
 */
export function destinationLabel(href: string): string | undefined {
  if (!isExternal(href)) {
    return undefined;
  }

  const value = href.trim();
  const absolute = value.startsWith("//") ? `https:${value}` : value;

  try {
    const { hostname } = new URL(absolute);
    return hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return undefined;
  }
}

/**
 * Picks the icon that best describes where a link goes.
 *
 * Google document types are distinguished because the bidding page is a wall
 * of near-identical google.com URLs: a spreadsheet icon next to "East" tells a
 * controller they are about to open a sheet rather than a slide deck, which is
 * information the label alone does not carry. This is presentation logic, but
 * it lives here rather than in the component so it can be tested — the URL
 * shapes it keys off are the fragile part.
 */
export function iconForHref(href: string): IconName {
  const kind = classifyLink(href);

  if (kind === "tel") {
    return "phone";
  }

  if (kind === "mailto") {
    return "mail";
  }

  if (kind === "internal") {
    return "chevron";
  }

  const value = href.trim();
  const absolute = value.startsWith("//") ? `https:${value}` : value;

  try {
    const { hostname, pathname } = new URL(absolute);
    const host = hostname.toLowerCase();

    if (host === "docs.google.com") {
      if (pathname.startsWith("/spreadsheets/")) {
        return "sheet";
      }
      if (pathname.startsWith("/presentation/")) {
        return "slides";
      }
      if (pathname.startsWith("/document/")) {
        return "file";
      }
    }

    if (host === "drive.google.com") {
      return "file";
    }
  } catch {
    // Fall through to the generic external icon.
  }

  return "external";
}

/**
 * Text appended to an external link's accessible name, warning that activating
 * it leaves the site. Rendered in a visually-hidden span so it is announced
 * without cluttering the visual design.
 */
export function accessibleSuffix(href: string): string | undefined {
  switch (classifyLink(href)) {
    case "external":
      return "opens in a new tab";
    case "tel":
      return "starts a phone call";
    case "mailto":
      return "opens your email app";
    case "internal":
      return undefined;
  }
}
