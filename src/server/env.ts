import { z } from "zod";

/** Shortest secret we accept: 32 random characters or more. */
const MIN_SECRET_LENGTH = 32;

function hasDatabaseName(uri: string): boolean {
  return /^mongodb(\+srv)?:\/\/[^/]+\/[^/?]+/.test(uri);
}

/** 256 random bits written in base64url take 43 characters, and in hex 64. */
const MIN_SIGNING_SECRET_LENGTH = 43;

const KEY_FORMAT = 'must look like [{"kid":"2027-01","secret":"…"}], see .env.example';

const signingKeySchema = z.strictObject({
  kid: z.string().regex(/^[A-Za-z0-9_-]{1,32}$/),
  secret: z
    .string()
    .min(
      MIN_SIGNING_SECRET_LENGTH,
      `needs secrets of at least ${MIN_SIGNING_SECRET_LENGTH} random characters`,
    ),
});

function parseKeyList(text: string, context: z.RefinementCtx): unknown {
  try {
    const keys: unknown = JSON.parse(text);
    if (Array.isArray(keys) && keys.length > 0) {
      return keys;
    }
  } catch {
    // Not JSON: same message. The text may hold a real key, so the cause isn't shown.
  }
  context.addIssue({ code: "custom", message: KEY_FORMAT });
  return z.NEVER;
}

/** An empty line in `.env.local` ("GOOGLE_CLIENT_ID=") counts as not set. */
const optionalText = z.preprocess(
  (value) => (value === "" ? undefined : value),
  z.string().trim().min(1).optional(),
);

/**
 * Every environment variable the server reads (ADR-013). Later tasks add theirs here
 * and in `.env.example`: Cloudinary (TASK-013), Gemini (TASK-032) and the jobs secret
 * (TASK-033).
 */
const envSchema = z
  .object({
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

    /**
     * Keys that sign the access tokens (ADR-017). The first one signs; the others still
     * verify, so a new key can be put in front without signing anyone out.
     */
    JWT_SIGNING_KEYS: z
      .string("is missing")
      .transform(parseKeyList)
      .pipe(
        z
          .tuple([signingKeySchema], signingKeySchema, KEY_FORMAT)
          .refine((keys) => new Set(keys.map(({ kid }) => kid)).size === keys.length, "uses a kid twice"),
      ),

    /**
     * "Continue with Google" (FR-047, ADR-018): the OAuth client of this environment. Both
     * or neither; without them the shop offers mobile and password only (architecture §8).
     */
    GOOGLE_CLIENT_ID: optionalText.pipe(
      z
        .string()
        .endsWith(".apps.googleusercontent.com", "must end with .apps.googleusercontent.com")
        .optional(),
    ),
    GOOGLE_CLIENT_SECRET: optionalText,
  })
  .refine(({ GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET }) => !GOOGLE_CLIENT_ID === !GOOGLE_CLIENT_SECRET, {
    path: ["GOOGLE_CLIENT_SECRET"],
    error: "and GOOGLE_CLIENT_ID must be set together, or both left empty",
  });

export type Env = z.infer<typeof envSchema>;

/** Checks the variables; the error names each problem but never shows a value. */
export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = envSchema.safeParse(source);
  if (result.success) {
    return result.data;
  }
  const problems = result.error.issues.map((issue) => `  - ${String(issue.path[0])} ${issue.message}`);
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
