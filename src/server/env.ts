import { z } from "zod";

/** Shortest secret we accept: 32 random characters or more. */
const MIN_SECRET_LENGTH = 32;

function hasDatabaseName(uri: string): boolean {
  return /^mongodb(\+srv)?:\/\/[^/]+\/[^/?]+/.test(uri);
}

/**
 * Every environment variable the server reads (ADR-013). Later tasks add theirs here
 * and in `.env.example`: tokens and Google (TASK-006, TASK-009), Cloudinary (TASK-013),
 * Gemini (TASK-032) and the jobs secret (TASK-033).
 */
const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  LOG_LEVEL: z.enum(["debug", "info", "warn", "error", "silent"]).default("info"),

  /** Without a database name MongoDB silently uses one called "test". */
  MONGODB_URI: z
    .string("is missing")
    .regex(/^mongodb(\+srv)?:\/\//, "must start with mongodb:// or mongodb+srv://")
    .refine(hasDatabaseName, 'needs the database name before the "?", e.g. …mongodb.net/suvai_dev?…'),

  /** The site's own address. State-changing requests must come from it (CSRF, API §1.2). */
  SITE_URL: z
    .url({ protocol: /^https?$/, error: "must be a full address, e.g. http://localhost:3000" })
    .transform((url) => new URL(url).origin),

  /** Mixed into the hash of visitors' IP addresses, so raw addresses are never stored. */
  RATE_LIMIT_SALT: z
    .string("is missing")
    .min(MIN_SECRET_LENGTH, `must have at least ${MIN_SECRET_LENGTH} characters`),
});

export type Env = z.infer<typeof envSchema>;

/** Checks the variables; the error names each problem but never shows a value. */
export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = envSchema.safeParse(source);
  if (result.success) {
    return result.data;
  }
  const problems = result.error.issues.map((issue) => `  - ${issue.path.join(".")} ${issue.message}`);
  throw new Error(
    [
      "SUVAI can't start because some settings are missing or wrong:",
      ...problems,
      "Set them in .env.local (copy .env.example), or in the hosting settings.",
    ].join("\n"),
  );
}

let cached: Env | undefined;

/** The checked environment. `instrumentation.ts` calls it first, when the server starts. */
export function getEnv(): Env {
  cached ??= parseEnv(process.env);
  return cached;
}
