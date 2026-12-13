/**
 * Builds the top navigation from content-collection entries.
 *
 * Kept out of `Nav.astro` because the grouping, ordering and current-page
 * rules are exactly the logic that breaks quietly: a page that falls out of
 * its dropdown, or a menu that stops highlighting, still renders. Here they
 * are unit-tested.
 */
import { pagePath } from "./routes";

/** The nav-relevant frontmatter of one page. */
export interface NavSource {
  id: string;
  navLabel?: string | undefined;
  navMenu?: string | undefined;
  order: number;
}

export interface NavLink {
  kind: "link";
  label: string;
  href: string;
  isCurrent: boolean;
}

export interface NavMenu {
  kind: "menu";
  label: string;
  /** True when one of the menu's links is the page being viewed. */
  containsCurrent: boolean;
  items: NavLink[];
}

export type NavItem = NavLink | NavMenu;

/**
 * Strips trailing slashes so `/bidding` and `/bidding/` both match the same
 * nav entry. The root stays `/`.
 */
export function normalizePath(pathname: string): string {
  return pathname.replace(/\/+$/, "") || "/";
}

interface Ordered {
  order: number;
  label: string;
}

/** Lowest `order` first; equal orders fall back to the label so the result
 * does not depend on the order files were read from disk. */
function byOrder(a: Ordered, b: Ordered): number {
  return a.order - b.order || a.label.localeCompare(b.label);
}

/**
 * The navigation for a page at `currentPath`.
 *
 * Pages without a `navLabel` are left out. Pages that share a `navMenu`
 * collapse into one dropdown with that label, placed where its lowest-ordered
 * page would have been.
 */
export function buildNav(sources: readonly NavSource[], currentPath: string): NavItem[] {
  const current = normalizePath(currentPath);

  const top: (Ordered & { item: NavItem })[] = [];
  const menus = new Map<string, { order: number; links: (Ordered & { link: NavLink })[] }>();

  for (const source of sources) {
    if (source.navLabel === undefined) {
      continue;
    }

    const href = pagePath(source.id);
    const link: NavLink = {
      kind: "link",
      label: source.navLabel,
      href,
      isCurrent: href === current,
    };

    if (source.navMenu === undefined) {
      top.push({ order: source.order, label: link.label, item: link });
      continue;
    }

    const menu = menus.get(source.navMenu) ?? { order: source.order, links: [] };
    menu.order = Math.min(menu.order, source.order);
    menu.links.push({ order: source.order, label: link.label, link });
    menus.set(source.navMenu, menu);
  }

  for (const [label, menu] of menus) {
    const items = menu.links.sort(byOrder).map(({ link }) => link);
    top.push({
      order: menu.order,
      label,
      item: {
        kind: "menu",
        label,
        containsCurrent: items.some((link) => link.isCurrent),
        items,
      },
    });
  }

  return top.sort(byOrder).map(({ item }) => item);
}
