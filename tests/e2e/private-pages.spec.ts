import { expect, test } from "@playwright/test";

import { signInAs } from "./sign-in";

test.describe("private pages (architecture §6.1)", () => {
  for (const [path, signIn] of [
    ["/admin", "/admin/login?returnTo=%2Fadmin"],
    ["/admin/orders?status=PLACED", "/admin/login?returnTo=%2Fadmin%2Forders%3Fstatus%3DPLACED"],
    ["/checkout", "/login?returnTo=%2Fcheckout"],
    ["/account/addresses", "/login?returnTo=%2Faccount%2Faddresses"],
  ] as const) {
    test(`sends signed-out visitors of ${path} to log in`, async ({ request }) => {
      const response = await request.get(path, { maxRedirects: 0 });
      expect(response.status()).toBe(307);
      const target = new URL(response.headers().location!, "http://localhost");
      expect(target.pathname + target.search).toBe(signIn);
      expect(response.headers()["cache-control"]).toBe("no-store");
    });
  }

  test("a customer's sign-in doesn't open the admin panel", async ({ context, page, baseURL }) => {
    await signInAs("CUSTOMER", context, baseURL);
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/login\?returnTo=/);
  });

  test("an expired token needs a refresh first", async ({ context, page, baseURL }) => {
    await signInAs("ADMIN", context, baseURL, "-1m");
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/login\?returnTo=/);
  });

  test("the shop itself stays open to everyone", async ({ request }) => {
    expect((await request.get("/", { maxRedirects: 0 })).status()).toBe(200);
  });
});
