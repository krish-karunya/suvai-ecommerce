import { expect, test } from "@playwright/test";

// The test server has no Google client, as on preview deploys (architecture §8). The full
// Google round trip is covered by tests/api/customer-google.test.ts with a stand-in Google.
test.describe("Continue with Google (C09, C11, FR-047)", () => {
  test("without a Google client, the button explains and keeps the page to return to", async ({ page }) => {
    await page.goto("/checkout");
    await expect(page).toHaveURL(/\/login\?returnTo=%2Fcheckout$/);
    await page.getByRole("link", { name: "Continue with Google" }).click();

    await expect(page).toHaveURL(/\/login\?error=google-unavailable&returnTo=%2Fcheckout$/);
    await expect(page.getByText("Google sign-in isn't available here yet.", { exact: false })).toBeVisible();
    await expect(page.getByRole("link", { name: "Create account" })).toHaveAttribute(
      "href",
      "/signup?returnTo=%2Fcheckout",
    );
  });

  test("the sign-up page offers Google too", async ({ page }) => {
    await page.goto("/signup");
    await expect(page.getByRole("link", { name: "Continue with Google" })).toHaveAttribute(
      "href",
      "/api/auth/google/start",
    );
  });

  test("the last step asks to start again when there is no Google sign-in to finish", async ({ page }) => {
    await page.goto("/signup/google");
    await expect(page.getByRole("heading", { level: 1, name: "Please start again" })).toBeVisible();
    await page.getByRole("link", { name: "Back to log in" }).click();
    await expect(page).toHaveURL(/\/login$/);
  });
});
