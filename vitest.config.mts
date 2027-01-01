import { defineConfig } from "vitest/config";

// Test targets: docs/04-architecture.md §14.4 (confirmed in Stage 11).
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    include: ["tests/unit/**/*.test.{ts,tsx}", "tests/api/**/*.test.ts"],
    environment: "node",
    restoreMocks: true,
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts"],
      exclude: ["src/**/*.d.ts"],
      reporter: ["text", "html", "lcov"],
      thresholds: {
        lines: 70,
        "src/domain/**": { lines: 90 },
      },
    },
  },
});
