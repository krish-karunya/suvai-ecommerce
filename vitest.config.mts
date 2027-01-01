import { defineConfig } from "vitest/config";

// Test targets: docs/04-architecture.md §14.4 (confirmed in Stage 11).
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    environment: "node",
    restoreMocks: true,
    // Stand-in settings; the database tests replace MONGODB_URI with their own server.
    env: {
      LOG_LEVEL: "silent",
      MONGODB_URI: "mongodb://127.0.0.1:27017/suvai_test",
      SITE_URL: "http://localhost:3000",
      RATE_LIMIT_SALT: "test-only-salt-test-only-salt-test",
      JWT_SIGNING_KEYS: JSON.stringify([{ kid: "test", secret: "test-only-".repeat(5) }]),
      GOOGLE_CLIENT_ID: "suvai-test.apps.googleusercontent.com",
      GOOGLE_CLIENT_SECRET: "test-only-google-secret",
    },
    projects: [
      {
        extends: true,
        test: { name: "unit", include: ["tests/unit/**/*.test.{ts,tsx}"] },
      },
      {
        // Needs a real MongoDB; the first run downloads one (see tests/api/global-setup.ts).
        extends: true,
        test: {
          name: "api",
          include: ["tests/api/**/*.test.ts"],
          globalSetup: "tests/api/global-setup.ts",
          testTimeout: 15_000,
          hookTimeout: 30_000,
        },
      },
    ],
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts"],
      exclude: ["src/**/*.d.ts", "src/ui/fonts/**"],
      reporter: ["text", "html", "lcov"],
      thresholds: {
        lines: 70,
        "src/domain/**": { lines: 90 },
      },
    },
  },
});
