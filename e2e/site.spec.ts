import { expect, test } from "@playwright/test";

const ROUTES = ["/", "/bidding", "/bidding-archive", "/2026-annual-leave", "/2025-leave"] as const;

test.describe("minimal JavaScript", () => {
  test("the theme script is the only script on any page", async ({ page }) => {
    // Shipping no JavaScript is the site's defining performance constraint,
    // with the inline theme script as its one exception. Adding a framework
    // component or a `client:` directive would silently start shipping a
    // bundle; asserting it here makes that regression fail loudly.
    for (const route of [...ROUTES, "/this-route-does-not-exist"]) {
      await page.goto(route);

      const scripts = page.locator("script");
      await expect(scripts, `${route} must ship exactly one <script>`).toHaveCount(1);
      // Inline, so nothing is fetched and nothing else can be loaded.
      await expect(scripts, `${route}'s script must be inline`).not.toHaveAttribute("src");
      // `textContent`, not `toContainText`: a script renders no text, so the
      // latter always sees an empty string.
      expect(await scripts.textContent()).toContain("zab-theme");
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

    // So is the bidding menu, which is a native <details>.
    const nav = page.getByRole("navigation", { name: "Main" });
    await nav.locator("summary").click();
    await nav.getByRole("link", { name: "Previous years" }).click();
    await expect(page).toHaveURL("/bidding-archive");

    // The theme toggle needs the script, so it stays hidden rather than
    // offering buttons that do nothing.
    await expect(page.locator("#theme-toggle")).toBeHidden();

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
    await page.goto("/");

    const nav = page.getByRole("navigation", { name: "Main" });
    await expect(nav.getByRole("link", { name: "About" })).toHaveAttribute("aria-current", "page");
    await expect(nav.locator("summary", { hasText: "Bidding" })).toBeVisible();
  });

  test("the bidding menu lists current and previous years", async ({ page }) => {
    await page.goto("/");

    const nav = page.getByRole("navigation", { name: "Main" });
    const current = nav.getByRole("link", { name: /^Current/ });

    // Closed by default, so its links are not visible or tabbable.
    await expect(current).toBeHidden();

    await nav.locator("summary", { hasText: "Bidding" }).click();
    await expect(current).toBeVisible();
    await expect(nav.getByRole("link", { name: "Previous years" })).toBeVisible();

    await current.click();
    await expect(page).toHaveURL("/bidding");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Annual Leave Bidding");
  });

  test("the bidding menu marks the page being viewed", async ({ page }) => {
    await page.goto("/bidding-archive");

    const nav = page.getByRole("navigation", { name: "Main" });
    await expect(nav.locator("summary")).toHaveClass(/nav__link--current/);

    await nav.locator("summary").click();
    await expect(nav.getByRole("link", { name: "Previous years" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(nav.getByRole("link", { name: /^Current/ })).not.toHaveAttribute("aria-current");
  });

  test("the bidding menu opens by keyboard", async ({ page }) => {
    await page.goto("/");

    const summary = page.getByRole("navigation", { name: "Main" }).locator("summary");
    await summary.focus();
    await page.keyboard.press("Enter");

    await expect(page.getByRole("link", { name: /^Current/ })).toBeVisible();
  });

  test("the previous years page links to every archive", async ({ page }) => {
    await page.goto("/bidding-archive");

    const main = page.locator("main");
    await expect(main.locator('a[href="/2026-annual-leave"]')).toBeVisible();
    await expect(main.locator('a[href="/2025-leave"]')).toBeVisible();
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

  test("the footer links to NATCA National and Instagram safely", async ({ page }) => {
    await page.goto("/");
    const footer = page.getByRole("navigation", { name: "Footer" });

    const natca = footer.getByRole("link", { name: /NATCA National/ });
    await expect(natca).toHaveAttribute("href", "https://www.natca.org");

    const instagram = footer.getByRole("link", { name: /Instagram/ });
    await expect(instagram).toHaveAttribute("href", "https://www.instagram.com/zabnatca/");
    await expect(instagram).toHaveAttribute("target", "_blank");
    await expect(instagram).toHaveAttribute("rel", /noopener/);
    await expect(instagram).toHaveAttribute("rel", /noreferrer/);

    // The badge is decorative: it sits beside the word "Instagram", so it is
    // hidden from screen readers rather than announced twice.
    const badge = instagram.locator("svg");
    await expect(badge).toBeVisible();
    await expect(badge).toHaveAttribute("aria-hidden", "true");
  });

  test("visited links are not restyled", async ({ page }) => {
    // Links deliberately look the same once opened. Browsers hide the visited
    // state from `getComputedStyle` for privacy, so comparing colours would
    // pass no matter what. Check the stylesheets for a `:visited` rule instead.
    await page.goto("/bidding");

    const visitedRules = await page.evaluate(() => {
      const found: string[] = [];
      const walk = (rules: CSSRuleList): void => {
        for (const rule of Array.from(rules)) {
          if (rule instanceof CSSStyleRule && rule.selectorText.includes(":visited")) {
            found.push(rule.selectorText);
          }
          if ("cssRules" in rule && rule.cssRules instanceof CSSRuleList) {
            walk(rule.cssRules);
          }
        }
      };
      for (const sheet of Array.from(document.styleSheets)) {
        walk(sheet.cssRules);
      }
      return found;
    });

    expect(visitedRules).toEqual([]);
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

    const archive = page.locator('main a[href="/bidding-archive"]');
    await expect(archive).toHaveCount(1);
    await expect(archive).not.toHaveAttribute("target", "_blank");
  });
});

test.describe("mobile layout", () => {
  test.use({ viewport: { width: 320, height: 640 } });

  test("no page scrolls horizontally at 320px", async ({ page }) => {
    // 320px is the narrowest viewport still in real use. The bidding page is
    // full of very long Google Sheets URLs, which is exactly what causes
    // horizontal overflow if a wrapping rule is missed.
    for (const route of ROUTES) {
      await page.goto(route);

      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );

      expect(overflow, `${route} overflows horizontally at 320px`).toBeLessThanOrEqual(0);
    }
  });

  test("the open bidding menu stays on screen at 320px", async ({ page }) => {
    // The panel is absolutely positioned, so it can hang off the left edge
    // without causing any scroll at all. Check its box, not just scrollWidth.
    await page.goto("/");
    await page.getByRole("navigation", { name: "Main" }).locator("summary").click();

    const box = await page.locator(".nav__submenu").boundingBox();
    expect(box?.x ?? -1).toBeGreaterThanOrEqual(0);
    expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(320);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test("theme toggle tap targets meet the 44px minimum", async ({ page }) => {
    await page.goto("/");

    const labels = page.locator("#theme-toggle label");
    await expect(labels).toHaveCount(3);

    // Width as well as height: the labels are short words in small text, so
    // padding alone can leave one narrower than a fingertip.
    for (let i = 0; i < 3; i++) {
      const box = await labels.nth(i).boundingBox();
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
      expect(box?.width ?? 0).toBeGreaterThanOrEqual(44);
    }
  });

  test("nav tap targets meet the 44px minimum", async ({ page }) => {
    await page.goto("/");
    const nav = page.getByRole("navigation", { name: "Main" });
    await nav.locator("summary").click();

    const targets = nav.locator(".nav__link, .nav__sublink");
    const count = await targets.count();
    expect(count).toBeGreaterThanOrEqual(4);

    for (let i = 0; i < count; i++) {
      const box = await targets.nth(i).boundingBox();
      expect(box?.height ?? 0).toBeGreaterThanOrEqual(44);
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
