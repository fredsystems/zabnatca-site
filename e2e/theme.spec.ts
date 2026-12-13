import { expect, type Page, test } from "@playwright/test";

/**
 * Light/dark theming: "Auto" follows the system setting in pure CSS, and the
 * footer toggle overrides it through the site's one inline script.
 *
 * The theme in effect is read from the computed `color-scheme` on <html>,
 * which every flavour sets from its own palette. That avoids naming flavours
 * here, so swapping `$dark-flavor` or `$light-flavor` needs no test change.
 *
 * Every test runs under the production Content Security Policy, which the
 * static server reads from nginx.conf. If the hash there is stale the script
 * is blocked and the toggle tests fail.
 */

async function scheme(page: Page): Promise<string> {
  return page.evaluate(() => getComputedStyle(document.documentElement).colorScheme);
}

async function choose(page: Page, label: "Auto" | "Light" | "Dark"): Promise<void> {
  await page.locator("#theme-toggle label", { hasText: label }).click();
}

test.describe("auto theme", () => {
  test("follows a dark system setting", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/");
    expect(await scheme(page)).toBe("dark");
  });

  test("follows a light system setting", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");
    expect(await scheme(page)).toBe("light");
  });

  test("follows the system setting with JavaScript disabled", async ({ browser }) => {
    // Auto is CSS, not script, so blocking JavaScript must not cost a reader
    // the theme their phone asks for.
    for (const colorScheme of ["light", "dark"] as const) {
      const context = await browser.newContext({ javaScriptEnabled: false, colorScheme });
      const page = await context.newPage();
      await page.goto("/bidding");
      expect(await scheme(page)).toBe(colorScheme);
      await context.close();
    }
  });
});

test.describe("theme toggle", () => {
  test("starts on Auto and is visible when the script runs", async ({ page }) => {
    await page.goto("/");

    await expect(page.locator("#theme-toggle")).toBeVisible();
    await expect(page.getByRole("radio", { name: "Auto" })).toBeChecked();
  });

  test("the script is not blocked by the security policy", async ({ page }) => {
    const violations: string[] = [];
    page.on("console", (message) => {
      if (/Content Security Policy|Refused to execute/i.test(message.text())) {
        violations.push(message.text());
      }
    });

    await page.goto("/");
    await expect(page.locator("#theme-toggle")).toBeVisible();
    expect(violations).toEqual([]);
  });

  test("Light overrides a dark system setting, and persists", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/");

    await choose(page, "Light");
    expect(await scheme(page)).toBe("light");

    // A different page, loaded fresh: the choice is applied before first
    // paint by the inline script, and the toggle reflects it.
    await page.goto("/bidding");
    expect(await scheme(page)).toBe("light");
    await expect(page.getByRole("radio", { name: "Light" })).toBeChecked();
  });

  test("Dark overrides a light system setting, and persists", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");

    await choose(page, "Dark");
    expect(await scheme(page)).toBe("dark");

    await page.reload();
    expect(await scheme(page)).toBe("dark");
    await expect(page.getByRole("radio", { name: "Dark" })).toBeChecked();
  });

  test("Auto returns to following the system", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/");

    await choose(page, "Light");
    await choose(page, "Auto");
    expect(await scheme(page)).toBe("dark");

    await page.reload();
    expect(await scheme(page)).toBe("dark");
    await expect(page.getByRole("radio", { name: "Auto" })).toBeChecked();

    // Following live, not frozen at the moment Auto was picked.
    await page.emulateMedia({ colorScheme: "light" });
    expect(await scheme(page)).toBe("light");
  });

  test("is operable by keyboard", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/");

    await page.getByRole("radio", { name: "Auto" }).focus();
    // Native radio behaviour: arrow keys move the selection.
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");

    await expect(page.getByRole("radio", { name: "Dark" })).toBeChecked();
    expect(await scheme(page)).toBe("dark");
  });

  test("keeps a choice through a back/forward restore when storage is blocked", async ({
    page,
  }) => {
    // Some privacy modes make localStorage throw. The choice cannot be
    // remembered across pages then, but a page restored from the
    // back/forward cache is the same document and must keep it.
    await page.addInitScript(() => {
      Object.defineProperty(window, "localStorage", {
        get() {
          throw new DOMException("blocked", "SecurityError");
        },
      });
    });
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/");

    await choose(page, "Light");
    expect(await scheme(page)).toBe("light");

    // The event a back/forward cache restore fires. Dispatched directly
    // because whether headless Chromium uses the cache is not guaranteed.
    await page.evaluate(() =>
      window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })),
    );

    expect(await scheme(page)).toBe("light");
    await expect(page.getByRole("radio", { name: "Light" })).toBeChecked();
  });

  test("a theme chosen in another tab reaches this one", async ({ page, context }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/");

    const other = await context.newPage();
    await other.goto("/bidding");
    await choose(other, "Light");

    await expect.poll(() => scheme(page)).toBe("light");
    await expect(page.getByRole("radio", { name: "Light" })).toBeChecked();
  });
});
