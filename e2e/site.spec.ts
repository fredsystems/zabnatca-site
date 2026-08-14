import { expect, test } from "@playwright/test";

test.describe("zero JavaScript", () => {
  test("no page ships a script element", async ({ page }) => {
    // This is the site's defining performance constraint, and it is easy to
    // lose by accident — adding a single framework component or a `client:`
    // directive would silently start shipping a bundle. Asserting it here
    // makes that regression fail loudly instead of quietly.
    for (const route of ["/", "/bidding", "/2025-leave"]) {
      await page.goto(route);
      await expect(page.locator("script"), `${route} must ship no <script>`).toHaveCount(0);
    }
  });

  test("the site is fully usable with JavaScript disabled", async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();

    await page.goto("/bidding");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Annual Leave Bidding");

    // The default area's documents are reachable with no scripting at all.
    await expect(
      page.locator('.areas__panel[data-area="east"]').getByRole("link", { name: /bid schedule/i }),
    ).toBeVisible();

    await context.close();
  });
});

test.describe("navigation", () => {
  test("the home page leads with the bidding call to action", async ({ page }) => {
    // Leave bidding was the front page of the old WordPress site, so everyone
    // has the bare domain bookmarked expecting the bid schedule. If this
    // shortcut disappears the new site is a regression for its main audience.
    await page.goto("/");

    const cta = page.getByRole("link", { name: /Annual Leave Bidding/ }).first();
    await expect(cta).toBeVisible();

    await cta.click();
    await expect(page).toHaveURL("/bidding");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Annual Leave Bidding");
  });

  test("the nav is generated from content and marks the current page", async ({ page }) => {
    await page.goto("/bidding");

    const nav = page.getByRole("navigation", { name: "Main" });
    await expect(nav.getByRole("link", { name: "About" })).toBeVisible();
    await expect(nav.getByRole("link", { name: "Bidding" })).toBeVisible();

    await expect(nav.getByRole("link", { name: "Bidding" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  test("the archive page is reachable and links back to current bidding", async ({ page }) => {
    await page.goto("/2025-leave");

    // Regression guard: this link lives in frontmatter and is written in
    // markdown. It once shipped as the literal text "[Annual Leave
    // Bidding](/bidding)" because frontmatter was not being rendered as
    // markdown.
    const backLink = page.getByRole("link", { name: "Annual Leave Bidding" });
    await expect(backLink).toBeVisible();
    await expect(backLink).toHaveAttribute("href", "/bidding");

    await expect(page.getByText("[Annual Leave Bidding](/bidding)")).toHaveCount(0);
  });

  test("an unknown route renders the styled 404", async ({ page }) => {
    const response = await page.goto("/this-route-does-not-exist");

    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Page not found");
    await expect(page.getByRole("link", { name: /Annual Leave Bidding/ })).toBeVisible();
  });

  test("the skip link is the first thing a keyboard user reaches", async ({ page }) => {
    await page.goto("/");
    await page.keyboard.press("Tab");

    const focused = page.locator(":focus");
    await expect(focused).toHaveText(/Skip to main content/);
  });
});

test.describe("link safety", () => {
  test("external links carry noopener and open in a new tab", async ({ page }) => {
    await page.goto("/bidding");

    const external = page.locator('a[href^="https://docs.google.com"]');
    const count = await external.count();

    // The bidding page is almost entirely third-party spreadsheet links; if
    // this selector ever matches nothing, the test is silently passing.
    expect(count).toBeGreaterThan(10);

    for (let i = 0; i < count; i++) {
      const link = external.nth(i);
      await expect(link).toHaveAttribute("target", "_blank");
      await expect(link).toHaveAttribute("rel", /noopener/);
      await expect(link).toHaveAttribute("rel", /noreferrer/);
    }
  });

  test("tel: and mailto: links stay in the current tab", async ({ page }) => {
    await page.goto("/bidding");

    // Opening a dialer handoff in a new tab leaves an orphaned blank tab
    // behind on mobile.
    const tel = page.locator('a[href^="tel:"]').first();
    await expect(tel).toHaveCount(1);
    await expect(tel).not.toHaveAttribute("target", "_blank");

    const mail = page.locator('a[href^="mailto:"]').first();
    await expect(mail).not.toHaveAttribute("target", "_blank");
  });

  test("internal links are not decorated as external", async ({ page }) => {
    await page.goto("/bidding");

    const archive = page.locator('a[href="/2025-leave"]');
    await expect(archive).toHaveAttribute("href", "/2025-leave");
    await expect(archive).not.toHaveAttribute("target", "_blank");
  });
});

test.describe("mobile layout", () => {
  test.use({ viewport: { width: 320, height: 640 } });

  test("no page scrolls horizontally at 320px", async ({ page }) => {
    // 320px is the narrowest viewport still in real use. The bidding page is
    // full of very long Google Sheets URLs, which is exactly what causes
    // horizontal overflow if a wrapping rule is missed.
    for (const route of ["/", "/bidding", "/2025-leave"]) {
      await page.goto(route);

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );

      expect(overflow, `${route} overflows horizontally at 320px`).toBeLessThanOrEqual(0);
    }
  });

  test("tap targets meet the 44px minimum", async ({ page }) => {
    await page.goto("/bidding");

    const links = page.locator(".group__items a");
    const count = await links.count();
    expect(count).toBeGreaterThan(0);

    for (let i = 0; i < count; i++) {
      const box = await links.nth(i).boundingBox();
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
    }
  });
});
