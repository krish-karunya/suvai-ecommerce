import { SignJWT } from "jose";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { clearSessionCookies, readCookie, setSessionCookies } from "@/server/auth/cookies";
import { deviceLabelOf } from "@/server/auth/device";
import { hashPassword, isCommonPassword, isCorrectPassword } from "@/server/auth/passwords";
import { checkAccessToken, createRefreshToken, signAccessToken, type Identity } from "@/server/auth/tokens";
import { formatClock } from "@/shared/dates";

const KEY = { kid: "test", secret: "test-only-".repeat(5) };
const ACCOUNT = "a".repeat(24);
const SESSION = "b".repeat(24);
const customer: Identity = { accountType: "CUSTOMER", accountId: ACCOUNT, sessionId: SESSION };

const encode = (secret: string) => new TextEncoder().encode(secret);

/** A token like ours, with some parts changed. */
function forge(
  changes: { claims?: object; kid?: string; secret?: string; audience?: string; issuer?: string } = {},
): Promise<string> {
  return new SignJWT({ sid: SESSION, role: "CUSTOMER", ...changes.claims })
    .setProtectedHeader({ alg: "HS256", kid: changes.kid ?? KEY.kid })
    .setSubject(ACCOUNT)
    .setIssuer(changes.issuer ?? "suvai")
    .setAudience(changes.audience ?? "suvai-shop")
    .setIssuedAt()
    .setExpirationTime("15m")
    .sign(encode(changes.secret ?? KEY.secret));
}

describe("access tokens (BR-040, ADR-017)", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("identifies the account and session, and holds nothing personal", async () => {
    const token = await signAccessToken(customer);
    expect(await checkAccessToken(token, "CUSTOMER")).toEqual({ status: "VALID", identity: customer });

    const payload = JSON.parse(Buffer.from(token.split(".")[1]!, "base64url").toString()) as object;
    expect(Object.keys(payload).sort()).toEqual(["aud", "exp", "iat", "iss", "role", "sid", "sub"]);
  });

  it("works for 15 minutes", async () => {
    vi.useFakeTimers({ now: new Date("2027-01-01T10:00:00Z") });
    const token = await signAccessToken(customer);
    vi.setSystemTime(new Date("2027-01-01T10:14:59Z"));
    expect((await checkAccessToken(token, "CUSTOMER")).status).toBe("VALID");
    vi.setSystemTime(new Date("2027-01-01T10:15:01Z"));
    expect(await checkAccessToken(token, "CUSTOMER")).toEqual({ status: "EXPIRED" });
  });

  it("is useless on the other side of the shop (FR-021 AC-4)", async () => {
    expect((await checkAccessToken(await signAccessToken(customer), "ADMIN")).status).toBe("INVALID");
    const admin = await signAccessToken({ ...customer, accountType: "ADMIN" });
    expect((await checkAccessToken(admin, "CUSTOMER")).status).toBe("INVALID");
  });

  it("the helper makes tokens that are accepted when nothing is changed", async () => {
    expect((await checkAccessToken(await forge(), "CUSTOMER")).status).toBe("VALID");
  });

  it.each<[string, Parameters<typeof forge>[0]]>([
    ["signed with another key", { secret: "another-key".repeat(5) }],
    ["naming an unknown key", { kid: "other" }],
    ["for another audience", { audience: "suvai-admin" }],
    ["from another issuer", { issuer: "someone" }],
    ["claiming another role", { claims: { role: "ADMIN" } }],
    ["without a session", { claims: { sid: undefined } }],
  ])("refuses a token %s", async (_case, changes) => {
    expect((await checkAccessToken(await forge(changes), "CUSTOMER")).status).toBe("INVALID");
  });

  it("refuses changed, unsigned and nonsense tokens", async () => {
    const [header, , signature] = (await signAccessToken(customer)).split(".");
    const claims = { sub: "c".repeat(24), sid: SESSION, role: "CUSTOMER", iss: "suvai", aud: "suvai-shop" };
    const body = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
    const payload = body({ ...claims, exp: 9_999_999_999 });
    for (const token of [
      `${header!}.${payload}.${signature!}`,
      `${body({ alg: "none", kid: KEY.kid })}.${payload}.`,
      "nonsense",
      "",
    ]) {
      expect((await checkAccessToken(token, "CUSTOMER")).status).toBe("INVALID");
    }
  });
});

describe("changing the signing key", () => {
  beforeEach(() => {
    vi.resetModules();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  /** The module as a server with these keys would load it. */
  async function serverWith(keys: object[]) {
    vi.stubEnv("JWT_SIGNING_KEYS", JSON.stringify(keys));
    vi.resetModules();
    return import("@/server/auth/tokens");
  }

  it("signs with the first key and still accepts the older ones", async () => {
    const old = { kid: "old", secret: "o".repeat(43) };
    const fresh = { kid: "new", secret: "n".repeat(43) };
    const oldToken = await (await serverWith([old])).signAccessToken(customer);

    const both = await serverWith([fresh, old]);
    expect((await both.checkAccessToken(oldToken, "CUSTOMER")).status).toBe("VALID");
    const newToken = await both.signAccessToken(customer);

    const after = await serverWith([fresh]);
    expect((await after.checkAccessToken(newToken, "CUSTOMER")).status).toBe("VALID");
    expect((await after.checkAccessToken(oldToken, "CUSTOMER")).status).toBe("INVALID");
  });

  it("asks a returning customer's browser to refresh, instead of showing them logged out", async () => {
    const old = { kid: "old", secret: "o".repeat(43) };
    const fresh = { kid: "new", secret: "n".repeat(43) };
    const oldToken = await (await serverWith([old])).signAccessToken(customer);

    await serverWith([fresh]);
    const { optionalCustomer } = await import("@/server/auth/guards");
    const visit = (cookie: string) =>
      optionalCustomer(new Request("http://localhost", { headers: { cookie } }));
    await expect(visit(`__Host-suvai_at=${oldToken}`)).rejects.toMatchObject({ code: "UNAUTHENTICATED" });
    await expect(visit("other=1")).resolves.toBeNull();
  });
});

describe("refresh tokens", () => {
  it("are 256 random bits, and only the hash is meant to be saved", () => {
    const first = createRefreshToken();
    expect(Buffer.from(first.token, "base64url")).toHaveLength(32);
    expect(first.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(createRefreshToken().token).not.toBe(first.token);
  });
});

describe("cookies (architecture §6.1)", () => {
  it("can't be read by page scripts or sent over plain HTTP", () => {
    const headers = new Headers();
    setSessionCookies(headers, "CUSTOMER", { accessToken: "aaa", refreshToken: "rrr" });
    setSessionCookies(headers, "ADMIN", { accessToken: "aaa", refreshToken: "rrr" });
    expect(headers.getSetCookie()).toEqual([
      "__Host-suvai_at=aaa; Path=/; Max-Age=2592000; HttpOnly; Secure; SameSite=Lax",
      "__Secure-suvai_rt=rrr; Path=/api/auth; Max-Age=2592000; HttpOnly; Secure; SameSite=Strict",
      "__Host-suvai_admin_at=aaa; Path=/; Max-Age=43200; HttpOnly; Secure; SameSite=Lax",
      "__Secure-suvai_admin_rt=rrr; Path=/api/admin/auth; Max-Age=43200; HttpOnly; Secure; SameSite=Strict",
    ]);
  });

  it("keep the refresh token when only the access token is new", () => {
    const headers = new Headers();
    setSessionCookies(headers, "CUSTOMER", { accessToken: "aaa" });
    expect(headers.getSetCookie()).toHaveLength(1);
  });

  it("are cleared with the same name and path", () => {
    const headers = new Headers();
    clearSessionCookies(headers, "ADMIN");
    expect(headers.getSetCookie()).toEqual([
      expect.stringMatching(/^__Host-suvai_admin_at=; Path=\/; Max-Age=0;/),
      expect.stringMatching(/^__Secure-suvai_admin_rt=; Path=\/api\/admin\/auth; Max-Age=0;/),
    ]);
  });

  it("are read by their exact name", () => {
    const request = new Request("http://localhost", { headers: { cookie: "xa=1; a=b=c; empty=" } });
    expect(readCookie(request, "a")).toBe("b=c");
    expect(readCookie(request, "empty")).toBeUndefined();
    expect(readCookie(request, "missing")).toBeUndefined();
    expect(readCookie(new Request("http://localhost"), "a")).toBeUndefined();
  });
});

describe("passwords (BR-043)", () => {
  it("are kept as argon2id hashes with the OWASP parameters", async () => {
    const hash = await hashPassword("correct horse");
    expect(hash).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
    expect(await hashPassword("correct horse")).not.toBe(hash);
    expect(await isCorrectPassword(hash, "correct horse")).toBe(true);
    expect(await isCorrectPassword(hash, "Correct horse")).toBe(false);
  });

  it("match however the keyboard builds a letter", async () => {
    const hash = await hashPassword("caf\u00E9 kadai");
    expect(await isCorrectPassword(hash, "cafe\u0301 kadai")).toBe(true);
  });

  it("are refused when they are among the most common (P-47)", async () => {
    expect(await isCommonPassword("password1")).toBe(true);
    expect(await isCommonPassword("PassWord1")).toBe(true);
    expect(await isCommonPassword("murungakkai-sambar")).toBe(false);
    expect(await isCommonPassword("")).toBe(false);
  });
});

describe("device names (database §5.4)", () => {
  it.each([
    [
      "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/140.0 Mobile Safari/537.36",
      "Chrome on Android",
    ],
    [
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Version/18.0 Mobile Safari/604.1",
      "Safari on iPhone or iPad",
    ],
    ["Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140.0 Safari/537.36 Edg/140.0", "Edge on Windows"],
    [
      "Mozilla/5.0 (Linux; Android 14) SamsungBrowser/26.0 Chrome/122.0 Mobile Safari/537.36",
      "Samsung Internet on Android",
    ],
    ["curl/8.0", "Browser"],
  ])("%s", (userAgent, label) => {
    expect(deviceLabelOf(new Request("http://localhost", { headers: { "user-agent": userAgent } }))).toBe(
      label,
    );
  });
});

describe("formatClock (NFR-011)", () => {
  it("shows India time", () => {
    expect(formatClock(new Date("2027-01-01T13:00:00Z"))).toBe("6:30 PM");
    expect(formatClock(new Date("2027-01-01T18:45:00Z"))).toBe("12:15 AM");
  });
});
