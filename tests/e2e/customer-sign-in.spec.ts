import { expect, test } from "@playwright/test";

test.describe("customer accounts (C09, C10, FR-046, FR-048)", () => {
  test("sign up, log out, and log in again on the page that was asked for", async ({ page }, testInfo) => {
    // Another number for a retry, because the first one may be taken by then.
    const mobile = `987654321${testInfo.retry}`;
    await page.goto("/");
    await page.getByRole("link", { name: "Log in" }).click();
    await page.getByRole("link", { name: "Create account" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Create your account" })).toBeVisible();

    const create = page.getByRole("button", { name: "Create account" });
    await create.click();
    await expect(page.getByText("Please enter your name (2–50 letters)")).toBeVisible();
    await expect(page.getByText("Please accept to continue")).toBeVisible();

    await page.getByLabel("Your name").fill("Lakshmi Devi");
    await page.getByLabel("Mobile number").fill(mobile);
    await page.getByLabel("Password", { exact: true }).fill("password1");
    await page.getByLabel("Confirm password").fill("password1");
    await page.getByLabel("I agree to the").check();
    await create.click();
    await expect(page.getByText(/not your mobile number or a common password/)).toBeVisible();

    await page.getByLabel("Password", { exact: true }).fill("murungakkai");
    await page.getByLabel("Confirm password").fill("murungakkai");
    await create.click();
    await expect(page).toHaveURL(/:\d+\/$/);

    await page.getByRole("button", { name: "Lakshmi, account menu" }).click();
    await expect(page.getByRole("menuitem")).toHaveText(["Profile", "My orders", "Log out"]);
    await page.getByRole("menuitem", { name: "Log out" }).click();
    await expect(page.getByRole("link", { name: "Log in" })).toBeVisible();

    await page.goto("/checkout");
    await expect(page).toHaveURL(/\/login\?returnTo=%2Fcheckout$/);
    await page.getByLabel("Mobile number").fill(mobile);
    await page.getByLabel("Password", { exact: true }).fill("wrong");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page.getByText("Mobile number or password is incorrect")).toBeVisible();
    await page.getByLabel("Password", { exact: true }).fill("murungakkai");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page).toHaveURL(/\/checkout$/);

    // Signed in already: the log-in page has nothing to ask.
    await page.goto("/login");
    await expect(page).toHaveURL(/:\d+\/$/);
  });

  test("the forms fit a 360 px phone", async ({ page }) => {
    for (const path of ["/login", "/signup"]) {
      await page.goto(path);
      await expect(page.getByLabel("Mobile number")).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBe(0);
    }
  });

  test.describe("on a laptop", () => {
    test.use({ viewport: { width: 1440, height: 900 } });

    test("the header links to log in and remembers the page with its query", async ({ page }) => {
      await page.goto("/?from=poster");
      await page.getByRole("banner").getByRole("link", { name: "Log in" }).click();
      await expect(page).toHaveURL(/\/login\?returnTo=%2F%3Ffrom%3Dposter$/);
    });
  });
});
