import { expect, test, type Page } from "@playwright/test";

import { signInAs } from "./sign-in";

const LAPTOP = { width: 1440, height: 900 };

/** Settings are one record, so these tests take turns. */
test.describe.configure({ mode: "serial" });

test.use({ viewport: LAPTOP });

test.beforeEach(async ({ context, baseURL }) => {
  await signInAs("ADMIN", context, baseURL);
});

const flash = (page: Page) => page.getByRole("status").filter({ hasText: "change logged by Owner" });

test.describe("A16 Settings (FR-023 to FR-026)", () => {
  test("FR-023: the profile saves half-filled, and the checklist shows what is missing (DEC-70)", async ({
    page,
  }) => {
    await page.goto("/admin/settings");
    await expect(page.getByRole("tab", { name: "Shop profile" })).toHaveAttribute("aria-selected", "true");
    const checklist = page.getByRole("complementary").filter({ hasText: "Before launch" });
    // Start from empty boxes, so a retry starts from the same place.
    for (const label of [
      "Legal name",
      "Shop address",
      "Shop phone",
      "WhatsApp number",
      "FSSAI licence number",
    ]) {
      await page.getByLabel(label, { exact: true }).fill("");
    }
    await page.getByLabel("Name", { exact: true }).fill("");
    await expect(checklist).toContainText("6 of 6 still to fill in");

    await page.getByLabel("Legal name").fill("Sri Murugan Stores");
    await page.getByLabel("Shop address").fill("12, Gandhi Road, Arni 632301");
    await expect(checklist).toContainText("4 of 6 still to fill in");

    await page.getByLabel("WhatsApp number").fill("04173 222333");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.locator("#profile-whatsapp-message")).toHaveText("Enter a 10-digit mobile number");

    await page.getByLabel("WhatsApp number").fill("98765 43210");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(flash(page)).toContainText("Saved · change logged by Owner at");
    await page.reload();
    await expect(page.getByLabel("WhatsApp number")).toHaveValue("+91 98765 43210");

    await page.goto("/info/about");
    await expect(page.getByRole("heading", { level: 1, name: "About SUVAI" })).toBeVisible();
    await expect(page.getByRole("main")).toContainText("the online shop of Sri Murugan Stores");
    await expect(page.getByRole("main")).toContainText("12, Gandhi Road, Arni 632301");
  });

  test("FR-024: holidays are added as a range, and the pause preview shows before saving", async ({
    page,
  }) => {
    await page.goto("/admin/settings?tab=hours");
    await expect(page.getByRole("heading", { name: "Weekly hours" })).toBeVisible();
    const earlier = page.getByRole("button", { name: "Remove 24 – 26 Dec 2027" });
    if ((await earlier.count()) > 0) {
      // Left by a run that failed half-way.
      await earlier.click();
      await page.getByRole("button", { name: "Save changes" }).click();
      await expect(flash(page)).toBeVisible();
    }

    await page.getByRole("button", { name: "Add holiday" }).click();
    await page.getByLabel("First day").fill("2027-12-24");
    await page.getByLabel("Last day").fill("2027-12-26");
    await page.getByLabel("Name (optional)").fill("Christmas");
    await page.getByRole("button", { name: "Add to list" }).click();
    await expect(page.getByText("24 – 26 Dec 2027")).toBeVisible();
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(flash(page)).toBeVisible();
    await expect(page.getByText("24 – 26 Dec 2027")).toBeVisible();

    await page.goto("/info/delivery");
    await expect(page.getByRole("main")).toContainText("Closed on Friday, 24 December 2027 (Christmas)");

    // Pausing is only shown until saved; leaving the tab asks first.
    await page.goto("/admin/settings?tab=hours");
    await page.getByRole("switch", { name: /^Pause orders/ }).click();
    await page.getByLabel("Message customers see").fill("Closed for stock-taking");
    const preview = page.getByRole("complementary").filter({ hasText: "Customers see" });
    await expect(preview).toContainText("Not taking orders · Closed for stock-taking");

    await page.getByRole("tab", { name: "Order rules" }).click();
    await expect(page.getByRole("dialog", { name: "Leave without saving?" })).toBeVisible();
    await page.getByRole("button", { name: "Discard changes" }).click();
    await expect(page).toHaveURL(/\?tab=rules$/);
    await expect(page.getByLabel("Minimum order (₹)")).toHaveValue("0");
  });

  test("FR-025: areas are added, switched off and deleted", async ({ page }) => {
    // A run that failed half-way may have left its area behind.
    const name = `Sathya Nagar ${String(test.info().retry + 1)}`;
    await page.goto("/admin/settings?tab=delivery");
    await page.getByRole("button", { name: "Add area" }).click();
    const dialog = page.getByRole("dialog", { name: "Add area" });
    await dialog.getByLabel("Area name").fill("Kosapalayam");
    await dialog.getByRole("button", { name: "Add area" }).click();
    await expect(dialog.getByText("An area with this name already exists")).toBeVisible();

    await dialog.getByLabel("Area name").fill(name);
    await dialog.getByRole("button", { name: "Add area" }).click();
    await expect(flash(page)).toContainText("Area added");
    await expect(page.getByText(name, { exact: true })).toBeVisible();

    await page.getByRole("switch", { name: `Deliver to ${name}` }).click();
    await expect(flash(page)).toContainText(`${name} switched off`);
    await expect(page.getByRole("switch", { name: `Deliver to ${name}` })).not.toBeChecked();

    await page.getByRole("button", { name: `Delete ${name}` }).click();
    await page.getByRole("button", { name: "Delete area" }).click();
    await expect(flash(page)).toContainText(`${name} deleted`);
    await expect(page.getByText(name, { exact: true })).toBeHidden();
  });

  test("FR-026: order rules stay in their ranges (DEC-73)", async ({ page }) => {
    await page.goto("/admin/settings?tab=rules");
    await page.getByLabel("Orders per mobile per day").fill("25");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText("Up to 20")).toBeVisible();
  });
});

test.describe("C19 information pages (FR-020)", () => {
  test("policy pages show the starter text as a draft, with a switcher to the other pages", async ({
    page,
  }) => {
    await page.goto("/info/terms");
    await expect(page.getByRole("heading", { level: 1, name: "Terms of use" })).toBeVisible();
    await expect(page.getByText("Draft — to be checked by our CA before the shop goes live")).toBeVisible();

    const pages = page.getByRole("navigation", { name: "Help and policies" });
    await expect(pages.getByRole("link", { name: "Terms of use" })).toHaveAttribute("aria-current", "page");
    await pages.getByRole("link", { name: "Delivery information" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Delivery information" })).toBeVisible();
    await expect(page.getByRole("table")).toContainText("Gandhi Nagar");
    await expect(page.getByRole("table")).toContainText("₹25");
  });

  test("an unknown page shows the not-found page, kept out of search results", async ({ page }) => {
    // The pre-built shell has already started the answer, so Next.js marks it noindex instead of 404.
    await page.goto("/info/refunds");
    await expect(page.getByRole("heading", { level: 1, name: "Page not found" })).toBeVisible();
    await expect(page.locator('meta[name="robots"][content*="noindex"]').first()).toBeAttached();
  });
});
