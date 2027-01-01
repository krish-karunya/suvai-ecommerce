import { expect, test, type Page } from "@playwright/test";

async function signUp(page: Page, mobile: string): Promise<void> {
  await page.goto("/signup");
  await page.getByLabel("Your name").fill("Meena Kumari");
  await page.getByLabel("Mobile number").fill(mobile);
  await page.getByLabel("Password", { exact: true }).fill("murungakkai");
  await page.getByLabel("Confirm password").fill("murungakkai");
  await page.getByLabel("I agree to the").check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/:\d+\/$/);
}

test.describe("account (C18, FR-048, FR-049)", () => {
  test("save an address, rename, and log out of all devices", async ({ page }, testInfo) => {
    await signUp(page, `912345678${testInfo.retry}`);
    await page.goto("/account");
    await expect(page.getByRole("heading", { level: 1, name: "Meena Kumari" })).toBeVisible();
    await expect(page.getByRole("tab", { name: "Addresses" })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByText("No saved addresses yet")).toBeVisible();

    await page.getByRole("button", { name: "Add address" }).click();
    const dialog = page.getByRole("dialog", { name: "Add address" });
    await dialog.getByRole("button", { name: "Save address" }).click();
    // The message under the field, not the placeholder that says the same.
    await expect(dialog.locator("#address-area-message")).toHaveText("Choose your area");
    await expect(dialog.getByText("Please add a landmark")).toBeVisible();

    await dialog.getByRole("combobox", { name: "Delivery area" }).click();
    await page.getByRole("option", { name: "Kosapalayam" }).click();
    await dialog.getByLabel("Address", { exact: true }).fill("45, Bazaar Road");
    await dialog.getByLabel("Landmark").fill("Opposite bus stand");
    await dialog.getByRole("button", { name: "Save address" }).click();
    await expect(page.getByRole("status").getByText("Address saved")).toBeVisible();
    await expect(page.getByText("45, Bazaar Road, Kosapalayam")).toBeVisible();
    await expect(page.getByText("Default")).toBeVisible();

    await page.getByRole("tab", { name: "Profile" }).click();
    await page.getByLabel("Name").fill("Meena K");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Meena K" })).toBeVisible();

    await page.getByRole("tab", { name: "Security" }).click();
    await page.getByRole("button", { name: "Log out all" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Log out all" }).click();
    await expect(page).toHaveURL(/\/login$/);
    await page.goto("/account");
    await expect(page).toHaveURL(/\/login\?returnTo=%2Faccount$/);
  });

  test("the account page fits a 360 px phone", async ({ page }, testInfo) => {
    await signUp(page, `912345670${testInfo.retry}`);
    for (const tab of ["addresses", "profile", "security"]) {
      await page.goto(`/account?tab=${tab}`);
      await expect(page.getByRole("tab", { selected: true })).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBe(0);
    }
  });
});
