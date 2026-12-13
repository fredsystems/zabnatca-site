import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// Every route on the site, audited against WCAG 2.1 A and AA.
//
// This matters more than it would for a typical brochure site: the audience is
// a whole facility of controllers, the content is safety- and pay-adjacent, and
// there is no alternative channel for someone who cannot read the page.
const ROUTES = ["/", "/bidding", "/bidding-archive", "/2026-annual-leave", "/2025-leave"] as const;

const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

for (const route of ROUTES) {
  test(`${route} has no accessibility violations`, async ({ page }) => {
    await page.goto(route);

    const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();

    // Report the rule ids rather than the raw node dump, which is unreadable
    // in CI output.
    expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
  });
}

test("the 404 page has no accessibility violations", async ({ page }) => {
  await page.goto("/this-route-does-not-exist");

  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
  expect(results.violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
});

test("colour contrast holds in every Catppuccin flavour", async ({ page }) => {
  // The flavour is a build-time choice, but all four are shipped so they can be
  // demoed live. A flavour that is unreadable is not a usable option, and Latte
  // in particular inverts the whole palette — this is the test that catches a
  // token mapped to the wrong ramp.
  for (const flavor of ["mocha", "macchiato", "frappe", "latte"]) {
    await page.goto("/bidding");
    // Swapping the flavour on a loaded page sets off every colour transition
    // on the site at once. A real visitor never sees this, because the flavour
    // is fixed at build time, but axe does: sampled mid-fade, Latte's text is
    // still halfway between Mocha's light and its own dark, and fails
    // contrast. That race failed CI intermittently. Wait for the transitions
    // to finish so axe measures the colours a reader actually gets.
    // `getAnimations()` flushes the pending style change first, so the
    // transitions the swap starts are already in the list.
    await page.evaluate(async (f) => {
      document.documentElement.setAttribute("data-flavor", f);
      // Opened so the dropdown panel's colours are audited too. Closed, its
      // links are display: none and axe skips them.
      for (const menu of document.querySelectorAll("nav details")) {
        menu.setAttribute("open", "");
      }
      await Promise.all(document.getAnimations().map((animation) => animation.finished));
    }, flavor);

    const results = await new AxeBuilder({ page }).withTags(["wcag2aa"]).analyze();

    expect(
      results.violations.map((v) => `[${flavor}] ${v.id}: ${v.help}`),
      `accessibility violations in the ${flavor} flavour`,
    ).toEqual([]);
  }
});
