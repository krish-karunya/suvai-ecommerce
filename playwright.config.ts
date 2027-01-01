import { defineConfig, devices } from "@playwright/test";

import { E2E_SIGNING_KEYS } from "./tests/e2e/signing-keys";

const PORT = Number(process.env.E2E_PORT ?? 3100);
const baseURL = process.env.E2E_BASE_URL ?? `http://localhost:${PORT}`;
const isCI = Boolean(process.env.CI);
// Optional: use an already-installed Chromium instead of Playwright's own download.
const chromiumPath = process.env.PLAYWRIGHT_CHROMIUM_PATH;

// End-to-end tests run on a 360 px phone viewport (architecture §14.4, NFR-001).
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  reporter: isCI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL,
    trace: "retain-on-failure",
    ...(chromiumPath ? { launchOptions: { executablePath: chromiumPath } } : {}),
  },
  projects: [
    {
      name: "mobile-360",
      use: { ...devices["Pixel 5"], viewport: { width: 360, height: 780 } },
    },
  ],
  // Without E2E_BASE_URL, test the production build locally.
  ...(process.env.E2E_BASE_URL
    ? {}
    : {
        webServer: {
          command: `npx tsx tests/e2e/server.mts ${PORT}`,
          url: baseURL,
          reuseExistingServer: !isCI,
          timeout: 120_000,
          // The server script adds MONGODB_URI: a temporary database, never a real one.
          gracefulShutdown: { signal: "SIGTERM", timeout: 10_000 },
          env: {
            SITE_URL: baseURL,
            RATE_LIMIT_SALT: "e2e-only-salt-e2e-only-salt-e2e-only",
            // Always the test keys: the tests sign their own tokens with them.
            JWT_SIGNING_KEYS: JSON.stringify(E2E_SIGNING_KEYS),
          },
        },
      }),
});
