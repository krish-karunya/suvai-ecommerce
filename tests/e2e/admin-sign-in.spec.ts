import { expect, test, type Page } from "@playwright/test";

import { E2E_ADMIN, E2E_NEWCOMER, E2E_RESETTABLE, E2E_SIGN_IN } from "./accounts";
import { signInAs } from "./sign-in";

async function fillSignIn(page: Page, { loginId, password }: { loginId: string; password: string }) {
  await page.getByLabel("Login ID").fill(loginId);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}

const dashboard = (page: Page) => page.getByRole("heading", { level: 1, name: "Dashboard" });

test.describe("admin sign-in (A01, FR-021)", () => {
  test("wrong details are refused without saying which one; right ones open the page that was asked for", async ({
    page,
    context,
    baseURL,
  }) => {
    await page.goto("/admin/settings/admins");
    await expect(page.getByRole("heading", { level: 1, name: "Sign in" })).toBeVisible();

    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page.getByText("Enter your login ID")).toBeVisible();

    await fillSignIn(page, { ...E2E_SIGN_IN, password: "not-the-password" });
    await expect(page.getByText("Login ID or password is not right")).toBeVisible();

    await fillSignIn(page, E2E_SIGN_IN);
    await expect(page).toHaveURL(/\/admin\/settings\/admins$/);
    await expect(page.getByRole("heading", { level: 2, name: E2E_SIGN_IN.name })).toBeVisible();

    // After 15 minutes the token is over; the browser renews it without asking for the password.
    await signInAs("ADMIN", context, baseURL, "-1m");
    await page.goto("/admin");
    await expect(dashboard(page)).toBeVisible();

    await page.getByRole("button", { name: "More" }).click();
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/admin\/login$/);
    await page.goto("/admin");
    await expect(page.getByLabel("Login ID")).toBeVisible();
  });

  test("FR-022 AC-2: a temporary password has to be replaced first", async ({ page }) => {
    await page.goto("/admin/login");
    await fillSignIn(page, E2E_NEWCOMER);
    await expect(page.getByRole("heading", { level: 1, name: "Set a new password" })).toBeVisible();
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/password$/);

    const save = page.getByRole("button", { name: "Save new password" });
    await page.getByLabel("Temporary password").fill("not-the-password");
    await page.getByLabel("New password", { exact: true }).fill("short");
    await page.getByLabel("Repeat the new password").fill("short");
    await save.click();
    await expect(page.getByText("Use 10 or more characters")).toBeVisible();

    await page.getByLabel("New password", { exact: true }).fill("karuveppilai-rasam");
    await page.getByLabel("Repeat the new password").fill("karuveppilai-rasam");
    await save.click();
    await expect(page.getByText("This is not your current password")).toBeVisible();

    await page.getByLabel("Temporary password").fill(E2E_NEWCOMER.password);
    await save.click();
    await expect(dashboard(page)).toBeVisible();
  });
});

test.describe("admin accounts (A17, FR-022)", () => {
  test.beforeEach(({ context, baseURL }) => signInAs("ADMIN", context, baseURL));

  test("adds an admin, who gets a temporary password", async ({ page }) => {
    await page.goto("/admin/settings/admins");
    await page.getByRole("button", { name: "Add admin" }).click();
    await page.getByLabel("Name").fill("Sister");
    await page.getByLabel("Login ID").fill(E2E_ADMIN.loginId.toUpperCase());
    await page.getByRole("button", { name: "Create admin" }).click();
    await expect(page.getByText("This login ID is already used")).toBeVisible();

    await page.getByLabel("Login ID").fill("sister");
    await page.getByRole("button", { name: "Create admin" }).click();
    await expect(page.getByRole("heading", { name: "Sister can sign in now" })).toBeVisible();
    await expect(page.getByText(/^\w{3}-\w{3}-\w{4}$/)).toBeVisible();
    await expect(page.getByRole("region", { name: "Sister", exact: true })).toContainText(
      "Not signed in yet",
    );
  });

  test("resets a password, and disables and enables an account, but never your own", async ({ page }) => {
    await page.goto("/admin/settings/admins");
    const brother = page.getByRole("region", { name: E2E_RESETTABLE.name });
    await brother.getByRole("button", { name: "Reset password" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "Reset password" }).click();
    await expect(dialog.getByText(/^\w{3}-\w{3}-\w{4}$/)).toBeVisible();
    await dialog.getByRole("button", { name: "Done" }).click();
    await expect(brother).toContainText("has a temporary password");

    await brother.getByRole("switch").click();
    await expect(brother).toContainText("Disabled");
    await brother.getByRole("switch").click();
    await expect(brother.getByText("Active")).toBeVisible();

    const you = page.getByRole("region", { name: E2E_ADMIN.name });
    await expect(you.getByRole("link", { name: "Change password" })).toBeVisible();
    await you.getByRole("switch").click();
    await expect(page.getByText("You can't disable your own account while signed in")).toBeVisible();
    await expect(you.getByRole("switch")).toBeChecked();
  });
});
