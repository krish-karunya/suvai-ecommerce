import { expect, test } from "@playwright/test";

import { signInAs } from "./sign-in";

test.describe("security headers (architecture §6.3)", () => {
  for (const path of ["/", "/login", "/admin/login", "/api/shop", "/no-such-page"]) {
    test(`are sent with ${path}`, async ({ request }) => {
      const headers = (await request.get(path)).headers();
      const policy = headers["content-security-policy"];
      expect(policy).toContain("default-src 'self'");
      expect(policy).toContain("frame-ancestors 'none'");
      // Only needed by the development server.
      expect(policy).not.toContain("unsafe-eval");
      expect(headers["x-content-type-options"]).toBe("nosniff");
      expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    });
  }

  test("let our own pages load and work", async ({ page, context, baseURL }) => {
    const blocked: string[] = [];
    page.on("console", (message) => {
      if (message.text().includes("Content Security Policy")) {
        blocked.push(message.text());
      }
    });
    await signInAs("ADMIN", context, baseURL);
    for (const path of ["/", "/info/terms", "/signup", "/admin", "/admin/settings"]) {
      await page.goto(path, { waitUntil: "networkidle" });
    }

    // The page's own script answers a tap, so it was not blocked.
    await page.goto("/login");
    await page.getByLabel("Password", { exact: true }).fill("murungakkai");
    await page.getByRole("button", { name: "Show password" }).click();
    await expect(page.getByLabel("Password", { exact: true })).toHaveAttribute("type", "text");
    expect(blocked).toEqual([]);
  });

  test("stop scripts from other sites", async ({ page }) => {
    await page.goto("/login");
    const result = await page.evaluate(
      () =>
        new Promise<string>((resolve) => {
          document.addEventListener("securitypolicyviolation", (event) => {
            resolve(event.effectiveDirective);
          });
          const script = document.createElement("script");
          script.src = "https://evil.example/steal.js";
          document.head.append(script);
        }),
    );
    expect(result).toBe("script-src-elem");
  });
});
