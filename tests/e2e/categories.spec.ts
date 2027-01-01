import { expect, test, type Page } from "@playwright/test";

import { signInAs } from "./sign-in";

const LAPTOP = { width: 1440, height: 900 };

/** Categories are shared by every test, so these take turns. Only dish categories change. */
test.describe.configure({ mode: "serial" });

test.beforeEach(async ({ context, baseURL }) => {
  await signInAs("ADMIN", context, baseURL);
});

const flash = (page: Page) =>
  page.getByRole("status").filter({ hasText: /added|saved|hidden|shown|deleted|order/ });
const rows = (page: Page) =>
  page
    .getByRole("tabpanel")
    .getByRole("listitem")
    .filter({ has: page.getByRole("switch") });

/** Moves a category one place with the keyboard, waiting for each step to be announced. */
async function move(page: Page, name: string, key: "ArrowUp" | "ArrowDown", to: string) {
  const announcer = page.getByRole("status").filter({ hasText: name });
  await page.getByRole("button", { name: `Move ${name}` }).focus();
  await page.keyboard.press("Space");
  await expect(announcer).toContainText(`Picked up ${name}`);
  // The list measures its rows just after the pick-up; a key faster than any person misses them.
  await page.waitForTimeout(300);
  await page.keyboard.press(key);
  await expect(announcer).toContainText(`${name} moved to ${to}`);
  await page.keyboard.press("Space");
  await expect(flash(page)).toContainText("New order saved");
}

test.describe("A09 Categories (FR-027)", () => {
  test.use({ viewport: LAPTOP });

  test("lists product categories in order with what uses them, and refuses to delete one in use (AC-1)", async ({
    page,
  }) => {
    await page.goto("/admin/categories");
    await expect(page.getByRole("tab", { name: "Product categories" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(rows(page).first()).toContainText("Vegetables");
    await expect(rows(page).first()).toContainText("1 product");

    await page.getByRole("button", { name: "Delete Vegetables" }).click();
    // Next.js keeps its own page announcer with the same role.
    await expect(page.getByRole("alert").filter({ hasText: "Can't delete" })).toContainText(
      "Can't delete Vegetables — move or deactivate its 1 product first.",
    );
    await expect(page.getByRole("dialog")).toBeHidden();
  });

  test("adds, renames, hides and deletes a dish category", async ({ page }) => {
    // A run that failed half-way may have left its category behind.
    const name = `Chettinad ${String(test.info().retry + 1)}`;
    await page.goto("/admin/categories?type=dish");
    await expect(page.getByRole("tab", { name: "Dish categories" })).toHaveAttribute("aria-selected", "true");

    const form = page.getByRole("complementary");
    await form.getByLabel("Name").fill("kerala");
    await form.getByRole("button", { name: "Add category" }).click();
    await expect(form.getByText("There is already a category with this name")).toBeVisible();

    await form.getByLabel("Name").fill(name);
    await form.getByRole("button", { name: "Add category" }).click();
    await expect(flash(page)).toContainText(`${name} added`);
    await expect(rows(page).last()).toContainText(name);
    await expect(rows(page).last()).toContainText("No dishes yet");

    await page.getByRole("button", { name: `Edit ${name}` }).click();
    await expect(form.getByRole("heading", { name: `Edit ${name}` })).toBeVisible();
    await form.getByLabel("Name").fill(`${name} Special`);
    await form.getByRole("button", { name: "Save category" }).click();
    await expect(flash(page)).toContainText(`${name} Special saved`);

    const renamed = `${name} Special`;
    await page.getByRole("switch", { name: `Show ${renamed} to customers` }).click();
    await expect(flash(page)).toContainText(`${renamed} is hidden from customers`);
    await expect(rows(page).filter({ hasText: renamed })).toContainText("Hidden");

    await page.getByRole("button", { name: `Delete ${renamed}` }).click();
    await page.getByRole("button", { name: "Delete category" }).click();
    await expect(flash(page)).toContainText(`${renamed} deleted`);
    await expect(page.getByText(renamed, { exact: true })).toBeHidden();
  });

  test("moves a category with the keyboard, and keeps the new order", async ({ page }) => {
    await page.goto("/admin/categories?type=dish");
    await expect(rows(page)).toHaveText([/South Indian/, /Tamil Nadu/, /Kerala/]);

    await move(page, "Kerala", "ArrowUp", "position 2 of 3");
    await page.reload();
    await expect(rows(page)).toHaveText([/South Indian/, /Kerala/, /Tamil Nadu/]);

    // Put it back for the next run.
    await move(page, "Kerala", "ArrowDown", "position 3 of 3");
    await page.reload();
    await expect(rows(page)).toHaveText([/South Indian/, /Tamil Nadu/, /Kerala/]);
  });
});

test.describe("A09 on a phone", () => {
  test("adds a category in a dialog", async ({ page }) => {
    await page.goto("/admin/categories?type=dish");
    await page.getByRole("button", { name: "Add category" }).click();
    const dialog = page.getByRole("dialog", { name: "Add category" });
    await expect(dialog).toBeVisible();
    await dialog.getByLabel("Name").fill("x");
    await dialog.getByRole("button", { name: "Add category" }).click();
    await expect(dialog.getByText("Enter a name (2–60 characters)")).toBeVisible();
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).toBeHidden();
  });
});

test.describe("the shop's category bar (FR-027)", () => {
  test.use({ viewport: LAPTOP });

  test("shows the first six active product categories", async ({ page }) => {
    await page.goto("/");
    const bar = page.getByRole("navigation", { name: "Categories" });
    await expect(bar.getByRole("link", { name: "Vegetables" })).toHaveAttribute(
      "href",
      "/products?category=vegetables",
    );
    await expect(bar.getByRole("link", { name: "Nuts & Sweeteners" })).toHaveCount(0);
  });
});
