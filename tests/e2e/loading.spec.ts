import { expect, test, type Page } from "@playwright/test";

import { signInAs } from "./sign-in";

/** Holds the answer to matching requests until the returned function is called. */
async function hold(page: Page, url: string | RegExp, answer?: { status: number; body: object }) {
  let release: () => void = () => undefined;
  const released = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(url, async (route) => {
    await released;
    await (answer ? route.fulfill({ status: answer.status, json: answer.body }) : route.continue());
  });
  return release;
}

const refusal = (code: string, message: string) => ({
  error: { code, message, details: {}, requestId: "req_test" },
});

test.describe("while something loads", () => {
  test("the header says neither Log in nor a name until it knows who is here", async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    const release = await hold(page, "**/api/auth/me");
    await page.goto("/");
    const header = page.getByRole("banner");
    await expect(header.getByRole("link", { name: "Your account" })).toBeVisible();
    await expect(header.getByRole("link", { name: "Log in" })).toHaveCount(0);
    release();
    await expect(header.getByRole("link", { name: "Log in" })).toBeVisible();
  });

  test("a button shows that it is working and can be used again after a refusal", async ({ page }) => {
    const release = await hold(page, "**/api/auth/login", {
      status: 401,
      body: refusal("INVALID_CREDENTIALS", "Mobile number or password is incorrect"),
    });
    await page.goto("/login");
    await page.getByLabel("Mobile number").fill("98765 43210");
    await page.getByLabel("Password", { exact: true }).fill("wrong");
    await page.getByRole("button", { name: "Log in" }).click();

    const busy = page.getByRole("button", { name: "Logging in…" });
    await expect(busy).toHaveAttribute("aria-busy", "true");
    await expect(busy).toBeDisabled();
    release();
    await expect(page.getByText("Mobile number or password is incorrect")).toBeVisible();
    await expect(page.getByRole("button", { name: "Log in" })).toBeEnabled();
  });

  test("a bar runs at the top from the tap on a link until the next page shows", async ({ page }) => {
    const release = await hold(page, /\/signup\?.*_rsc=/);
    await page.goto("/login");
    const bar = page.getByTestId("navigation-progress");
    await expect(page.getByLabel("Mobile number")).toBeVisible();
    await expect(bar).toHaveCount(0);
    await page.getByRole("link", { name: "Create account" }).click();
    await expect(bar).toBeVisible();
    release();
    await expect(page.getByRole("heading", { level: 1, name: "Create your account" })).toBeVisible();
    await expect(bar).toHaveCount(0);
  });

  test("a switch moves at once, and back when the change is refused", async ({ page, context, baseURL }) => {
    await signInAs("ADMIN", context, baseURL);
    const release = await hold(page, "**/api/admin/delivery-areas/*", {
      status: 409,
      body: refusal("CONFLICT", "Someone else changed this. Refresh to see the latest"),
    });
    await page.goto("/admin/settings?tab=delivery");
    const area = page.getByRole("switch", { name: "Deliver to Gandhi Nagar" });
    await expect(area).toBeChecked();
    await area.click();
    await expect(area).not.toBeChecked();
    await expect(area).toBeDisabled();
    release();
    await expect(page.getByText("Someone else changed this")).toBeVisible();
    await expect(area).toBeChecked();
    await expect(area).toBeEnabled();
  });
});
