import { expect, type Page, test } from "@playwright/test";

/** The six areas at Albuquerque Center, in the order they appear on the page. */
const AREAS = [
  { slug: "east", name: "East" },
  { slug: "north", name: "North" },
  { slug: "north-west", name: "North West" },
  { slug: "south-east", name: "South East" },
  { slug: "south-west", name: "South West" },
  { slug: "tmu", name: "TMU" },
] as const;

/**
 * Clicks an area tab by its visible label.
 *
 * The radio itself is visually hidden, so a real user always activates the
 * label. An anchored regex is required because several area names contain
 * each other - a plain "East" would also match "South East".
 */
async function selectArea(page: Page, name: string): Promise<void> {
  await page
    .locator("label.areas__label")
    .filter({ hasText: new RegExp(`^${name}$`) })
    .click();
}

test.describe("area tabs", () => {
  test("shows exactly one area at a time, defaulting to the first", async ({ page }) => {
    await page.goto("/bidding");

    await expect(page.locator(".areas__panel:visible")).toHaveCount(1);
    await expect(page.locator('.areas__panel[data-area="east"]')).toBeVisible();
  });

  test("selecting an area swaps the visible panel", async ({ page }) => {
    await page.goto("/bidding");

    await selectArea(page, "TMU");

    await expect(page.locator('.areas__panel[data-area="tmu"]')).toBeVisible();
    await expect(page.locator('.areas__panel[data-area="east"]')).toBeHidden();
    await expect(page.locator(".areas__panel:visible")).toHaveCount(1);
  });

  test("every area is selectable and reveals only its own documents", async ({ page }) => {
    await page.goto("/bidding");

    for (const area of AREAS) {
      await selectArea(page, area.name);

      await expect(page.locator(`.areas__panel[data-area="${area.slug}"]`)).toBeVisible();
      await expect(page.locator(".areas__panel:visible")).toHaveCount(1);
    }
  });

  test("each area offers its bid schedule, leave calendar and OT tracks", async ({ page }) => {
    await page.goto("/bidding");

    // The whole point of the tabs: one tap, three documents, instead of
    // scanning three separate six-item grids to find your own area.
    for (const area of AREAS) {
      await selectArea(page, area.name);

      const panel = page.locator(`.areas__panel[data-area="${area.slug}"]`);

      // Case-insensitive, and tolerant of the area name being part of the
      // label. Link text deliberately reads "East Bid Schedule" rather than
      // "Bid schedule": WCAG 2.4.4 wants a link to make sense out of context,
      // and six identical "Bid schedule" links do not.
      await expect(panel.getByRole("link", { name: /bid schedule/i })).toBeVisible();
      await expect(panel.getByRole("link", { name: /leave calendar/i })).toBeVisible();
      await expect(panel.getByRole("link", { name: /ot tracks/i })).toBeVisible();
      await expect(panel.getByRole("link")).toHaveCount(3);
    }
  });

  test("hidden panels are not reachable by keyboard", async ({ page }) => {
    await page.goto("/bidding");

    // Panels are hidden with `display: none`, which removes their links from
    // the tab order and the accessibility tree. `visibility: hidden` or a zero
    // opacity would leave them focusable, stranding keyboard users in content
    // they cannot see.
    await expect(page.locator('.areas__panel[data-area="tmu"] a').first()).toBeHidden();
    await expect(page.locator('.areas__panel[data-area="tmu"]').getByRole("link")).toHaveCount(0);
  });

  test("tabs work with JavaScript disabled", async ({ browser }) => {
    // The tabs are pure CSS. If this fails, someone has introduced a script
    // and broken the site's defining constraint.
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();

    await page.goto("/bidding");
    await expect(page.locator('.areas__panel[data-area="east"]')).toBeVisible();

    await selectArea(page, "South West");

    await expect(page.locator('.areas__panel[data-area="south-west"]')).toBeVisible();
    await expect(page.locator('.areas__panel[data-area="east"]')).toBeHidden();

    await context.close();
  });

  test("tabs are operable by keyboard with arrow keys", async ({ page }) => {
    await page.goto("/bidding");

    // Native radio behaviour, which is exactly why radios were used rather
    // than a role="tab" pattern that needs JavaScript to be correct.
    await page.locator(".areas__radio").first().focus();
    await page.keyboard.press("ArrowRight");

    await expect(page.locator('.areas__panel[data-area="north"]')).toBeVisible();
    await expect(page.locator('.areas__panel[data-area="east"]')).toBeHidden();
  });

  test("each tab announces itself as a radio named after its area", async ({ page }) => {
    await page.goto("/bidding");

    for (const area of AREAS) {
      // `exact` matters: Playwright matches accessible names by substring, so
      // "East" would otherwise also match "South East".
      await expect(
        page.getByRole("radio", { name: area.name, exact: true, includeHidden: true }),
      ).toHaveCount(1);
    }
  });

  test("tab targets meet the 44px minimum", async ({ page }) => {
    await page.goto("/bidding");

    const labels = page.locator("label.areas__label");
    await expect(labels).toHaveCount(AREAS.length);

    for (let i = 0; i < AREAS.length; i++) {
      const box = await labels.nth(i).boundingBox();
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
    }
  });
});

test.describe("bidding page ordering", () => {
  test("area tabs come before the contact block", async ({ page }) => {
    await page.goto("/bidding");

    // Almost everyone arrives for their own area's documents, so the contact
    // details and reference material sit underneath them.
    const areasBox = await page.locator(".areas").boundingBox();
    const contactBox = await page
      .getByRole("heading", { name: "Bidding contact and useful links" })
      .boundingBox();

    expect(areasBox?.y ?? 0).toBeGreaterThan(0);
    expect(contactBox?.y ?? 0).toBeGreaterThan(areasBox?.y ?? 0);
  });

  test("the contact block still carries the bidding line and archive link", async ({ page }) => {
    await page.goto("/bidding");

    await expect(page.locator('a[href^="tel:"]').first()).toBeVisible();
    await expect(page.locator('main a[href="/bidding-archive"]')).toBeVisible();
  });

  test("the 2026 archive keeps the area tabs, without bid schedules", async ({ page }) => {
    await page.goto("/2026-annual-leave");

    const panel = page.locator('.areas__panel[data-area="north-west"]');
    await selectArea(page, "North West");

    await expect(panel.getByRole("link", { name: /2026 North West Leave Calendar/ })).toBeVisible();
    await expect(panel.getByRole("link", { name: /2026 North West OT Tracks/ })).toBeVisible();
    // `includeHidden`: every panel but North West is now display: none, and
    // role queries skip hidden elements by default, so without it a bid
    // schedule in any other area would go unnoticed.
    const allPanels = page.locator(".areas__panel");
    await expect(
      allPanels.getByRole("link", { name: /leave calendar/i, includeHidden: true }),
      "the query must reach the hidden panels, or the next check is vacuous",
    ).toHaveCount(6);
    await expect(
      allPanels.getByRole("link", { name: /bid schedule/i, includeHidden: true }),
    ).toHaveCount(0);
  });
});
