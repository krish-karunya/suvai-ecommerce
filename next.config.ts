import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Pre-built catalogue pages refreshed on admin changes (ADR-008).
  cacheComponents: true,
  partialPrefetching: true,
  // Read while the server runs, so it has to be shipped with the API (BR-043).
  outputFileTracingIncludes: { "/api/**": ["./data/common-passwords.txt"] },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
