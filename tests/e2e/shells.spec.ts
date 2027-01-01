import { expect, test, type Page } from "@playwright/test";

import { signInAs } from "./sign-in";

const LAPTOP = { width: 1440, height: 900 };
/** Friday 1 Jan 2027, 10:00 in Arni: the shop's starting hours say it is open. */
const OPEN_TIME = new Date("2027-01-01T04:30:00Z");

/** No page may scroll sideways (NFR-001). */
async function expectNoSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
}

test.describe("shop frame on a 360 px phone (C01)", () => {
  test("shows the wordmark, shop status, search, footer and bottom navigation", async ({ page }) => {
    // The browser works out the state from the saved hours (DEC-74).
    await page.clock.setFixedTime(OPEN_TIME);
    const response = await page.goto("/");

    expect(response?.status()).toBe(200);
    await expect(page).toHaveTitle("SUVAI");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(page.getByRole("link", { name: "SUVAI home" })).toBeVisible();
    await expect(page.getByText("Open now", { exact: true })).toBeVisible();
    await expect(page.getByRole("textbox", { name: /Search dishes/ })).toBeVisible();

    const nav = page.getByRole("navigation", { name: "Main" });
    await expect(nav.getByRole("link")).toHaveText(["Home", "Dishes", "Shop", "Cart", "Account"]);
    await expect(nav.getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("contentinfo")).toContainText("FSSAI licence no.");
    await expectNoSidewaysScroll(page);
  });

  test("gives every link and button in the bottom navigation a 44 px tap area", async ({ page }) => {
    await page.goto("/");
    for (const link of await page.getByRole("navigation", { name: "Main" }).getByRole("link").all()) {
      const box = await link.boundingBox();
      expect(box?.width).toBeGreaterThanOrEqual(44);
      expect(box?.height).toBeGreaterThanOrEqual(44);
    }
  });

  test("search swaps the language hint for a clear button and opens the results page", async ({ page }) => {
    await page.goto("/");
    const search = page.getByRole("search");
    const input = search.getByRole("textbox");

    await expect(search.getByText("தமிழ்")).toBeVisible();
    await input.fill("தக்காளி");
    await expect(search.getByText("தமிழ்")).toBeHidden();
    await search.getByRole("button", { name: "Clear search" }).click();
    await expect(input).toHaveValue("");
    await expect(input).toBeFocused();

    await input.fill("tom");
    await input.press("Enter");
    await expect(page).toHaveURL("/search?q=tom");
  });

  test("an unknown address shows a friendly page with a way home", async ({ page }) => {
    const response = await page.goto("/no-such-page");
    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1, name: "Page not found" })).toBeVisible();
    await page.getByRole("link", { name: "Go to home" }).click();
    await expect(page).toHaveURL("/");
  });
});

test.describe("shop frame on a laptop (C01)", () => {
  test.use({ viewport: LAPTOP });

  test("replaces the phone navigation with the header and category bar", async ({ page }) => {
    await page.clock.setFixedTime(OPEN_TIME);
    await page.goto("/");

    await expect(page.getByRole("navigation", { name: "Main" })).toBeHidden();
    await expect(page.getByRole("status")).toHaveText("Open now · Delivering today till 9 PM");
    await expect(page.getByRole("link", { name: "Track order" })).toBeVisible();
    await expect(page.getByRole("banner").getByRole("search")).toBeVisible();

    const categories = page.getByRole("navigation", { name: "Categories" });
    await expect(categories.getByRole("link")).toHaveText([
      "All categories",
      "Home",
      "Dishes",
      "Vegetables",
      "Dals & Pulses",
      "Rice & Flour",
      "Spices",
      "Oils & Ghee",
      "Dairy",
      "Meal plan",
    ]);
    await expectNoSidewaysScroll(page);
  });

  test("the first Tab press offers to skip to the content", async ({ page }) => {
    await page.goto("/");
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("main")).toBeFocused();
  });
});

test.describe("admin frame on a phone (A03)", () => {
  test.beforeEach(({ context, baseURL }) => signInAs("ADMIN", context, baseURL));

  test("shows the top bar and the bottom bar, with the other sections under More", async ({ page }) => {
    await page.goto("/admin");

    await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
    await expect(page.getByRole("link", { name: /Taking orders/ })).toBeVisible();
    const menu = page.getByRole("navigation", { name: "Admin menu" });
    await expect(menu.getByRole("link")).toHaveText(["Orders", "Stock", "Dashboard"]);

    await menu.getByRole("button", { name: "More" }).click();
    const more = page.getByRole("dialog", { name: "More" });
    await expect(more.getByRole("link")).toHaveText([
      "Products",
      "Categories",
      "Ingredients",
      "Dishes",
      "Customers",
      "Settings",
      "Admin accounts",
    ]);
    await page.keyboard.press("Escape");
    await expect(more).toBeHidden();
    await expectNoSidewaysScroll(page);
  });

  test("keeps the admin panel out of search engines", async ({ page }) => {
    await page.goto("/admin");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  });
});

test.describe("admin frame on a laptop (A02)", () => {
  test.use({ viewport: LAPTOP });
  test.beforeEach(({ context, baseURL }) => signInAs("ADMIN", context, baseURL));

  test("shows the sidebar with the nine sections, who is signed in, and today's date", async ({ page }) => {
    await page.goto("/admin");

    const menu = page.getByRole("navigation", { name: "Admin menu" });
    await expect(menu.getByRole("link")).toHaveCount(10);
    await expect(menu.getByRole("link", { name: "Owner, admin accounts" })).toBeVisible();
    await expect(menu.getByRole("link", { name: "Dashboard" })).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("button", { name: "More" })).toBeHidden();

    const today = new Intl.DateTimeFormat("en-IN", { dateStyle: "full", timeZone: "Asia/Kolkata" });
    await expect(page.getByRole("banner")).toContainText(today.format(new Date()));
    await expectNoSidewaysScroll(page);
  });
});
