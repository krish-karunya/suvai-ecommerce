import { describe, expect, it } from "vitest";

import { parseEnv } from "@/server/env";

const valid = {
  MONGODB_URI: "mongodb+srv://user:secret@cluster.mongodb.net/suvai_dev?retryWrites=true",
  SITE_URL: "http://localhost:3000/",
  RATE_LIMIT_SALT: "x".repeat(32),
  JWT_SIGNING_KEYS: JSON.stringify([{ kid: "new", secret: "n".repeat(43) }]),
};

describe("parseEnv (architecture §14.2)", () => {
  it("accepts complete settings and keeps only the origin of the site address", () => {
    expect(parseEnv(valid)).toMatchObject({
      NODE_ENV: "development",
      LOG_LEVEL: "info",
      SITE_URL: "http://localhost:3000",
    });
  });

  it("names every missing setting and says where to put it", () => {
    expect(() => parseEnv({})).toThrow(
      /MONGODB_URI is missing[\s\S]*SITE_URL[\s\S]*RATE_LIMIT_SALT is missing[\s\S]*\.env\.local/,
    );
  });

  it.each([
    "mongodb+srv://user:secret@cluster.mongodb.net/?retryWrites=true",
    "mongodb+srv://user:secret@cluster.mongodb.net",
  ])("refuses an address without a database name", (uri) => {
    expect(() => parseEnv({ ...valid, MONGODB_URI: uri })).toThrow(/needs the database name/);
  });

  it.each([
    ["text that isn't JSON", "secret-key", /must look like/],
    ["no keys", "[]", /must look like/],
    ["a short key", JSON.stringify([{ kid: "a", secret: "secret" }]), /at least 43 random characters/],
    [
      "one name for two keys",
      JSON.stringify(["a", "a"].map((kid) => ({ kid, secret: "k".repeat(43) }))),
      /uses a kid twice/,
    ],
  ])("refuses signing keys with %s", (_case, keys, message) => {
    expect(() => parseEnv({ ...valid, JWT_SIGNING_KEYS: keys })).toThrow(message);
    expect(() => parseEnv({ ...valid, JWT_SIGNING_KEYS: keys })).not.toThrow(/secret-key|"secret"$/);
  });

  it("never shows a value, because it may hold a password", () => {
    const uri = "postgres://user:secret@host/db";
    let message = "";
    try {
      parseEnv({ ...valid, MONGODB_URI: uri, RATE_LIMIT_SALT: "short-salt" });
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toContain("MONGODB_URI must start with mongodb://");
    expect(message).toContain("RATE_LIMIT_SALT must have at least 32 characters");
    expect(message).not.toMatch(/secret|short-salt/);
  });

  describe("Google sign-in client (FR-047, architecture §8)", () => {
    const google = {
      GOOGLE_CLIENT_ID: "123-abc.apps.googleusercontent.com",
      GOOGLE_CLIENT_SECRET: "google-secret",
    };

    it("is optional, and empty lines count as not set", () => {
      expect(parseEnv(valid).GOOGLE_CLIENT_ID).toBeUndefined();
      const empty = parseEnv({ ...valid, GOOGLE_CLIENT_ID: "", GOOGLE_CLIENT_SECRET: "" });
      expect(empty.GOOGLE_CLIENT_ID).toBeUndefined();
      expect(empty.GOOGLE_CLIENT_SECRET).toBeUndefined();
    });

    it("accepts a client ID together with its secret", () => {
      expect(parseEnv({ ...valid, ...google })).toMatchObject(google);
    });

    it.each([
      ["only the ID", { GOOGLE_CLIENT_ID: google.GOOGLE_CLIENT_ID }],
      ["only the secret", { GOOGLE_CLIENT_SECRET: google.GOOGLE_CLIENT_SECRET }],
    ])("refuses %s", (_case, partial) => {
      expect(() => parseEnv({ ...valid, ...partial })).toThrow(/must be set together/);
    });

    it("refuses an ID that is not a Google OAuth client ID", () => {
      expect(() => parseEnv({ ...valid, ...google, GOOGLE_CLIENT_ID: "123-abc" })).toThrow(
        /GOOGLE_CLIENT_ID must end with \.apps\.googleusercontent\.com/,
      );
    });
  });
});
