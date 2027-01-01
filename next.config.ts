import type { NextConfig } from "next";

const isDevelopment = process.env.NODE_ENV === "development";

/**
 * What a page may load and where it may send data (architecture §6.3): only this site.
 * Pages are pre-built (ADR-008), so the small inline scripts that Next.js puts in them can't
 * carry a fresh nonce per request; that is why inline scripts are allowed. Later tasks add
 * the addresses they need, e.g. Cloudinary for images (TASK-013).
 */
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  // React's error details and hot reloading need the extras during development only.
  `script-src 'self' 'unsafe-inline'${isDevelopment ? " 'unsafe-eval'" : ""}`,
  `connect-src 'self'${isDevelopment ? " ws:" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const SECURITY_HEADERS = [
  { key: "Content-Security-Policy", value: CONTENT_SECURITY_POLICY },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  headers: () => Promise.resolve([{ source: "/:path*", headers: SECURITY_HEADERS }]),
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
