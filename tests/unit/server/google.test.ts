import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import {
  finishGoogleCallback,
  issueGoogleReauth,
  readGoogleReauth,
  readPendingSignUp,
  setPendingCookie,
  startGoogleSignIn,
} from "@/server/auth/google";

import { challengeOf, cookiePair, FakeGoogle, TEST_CLIENT_ID } from "../../fake-google";

const SITE = "http://localhost:3000";
const CALLBACK = `${SITE}/api/auth/google/callback`;
const profile = { sub: "google-1234", email: "lakshmi@example.com", name: "Lakshmi Devi" };

let google: FakeGoogle;

beforeAll(async () => {
  google = await FakeGoogle.create();
});
beforeEach(() => {
  google.install();
  google.tokenStatus = 200;
  google.lastExchange = undefined;
});
afterEach(() => {
  vi.useRealTimers();
});

/** Starts a sign-in and returns what Google and the browser were given. */
async function start(returnTo = "/checkout") {
  const started = await startGoogleSignIn(returnTo);
  if (!started) {
    throw new Error("Google should be set up in the tests");
  }
  const [name, value] = cookiePair(started.cookie);
  return { url: started.url, setCookie: started.cookie, cookie: `${name}=${value}` };
}

function callback(cookie: string | undefined): Request {
  return new Request(`${CALLBACK}?code=abc`, { headers: cookie === undefined ? {} : { cookie } });
}

describe("startGoogleSignIn (API-017, ADR-018)", () => {
  it("asks Google for the basic scopes with PKCE, state and nonce", async () => {
    const { url } = await start();
    const query = url.searchParams;

    expect(url.origin + url.pathname).toBe("https://accounts.google.com/o/oauth2/v2/auth");
    expect(query.get("client_id")).toBe(TEST_CLIENT_ID);
    expect(query.get("redirect_uri")).toBe(CALLBACK);
    expect(query.get("response_type")).toBe("code");
    expect(query.get("scope")).toBe("openid email profile");
    expect(query.get("code_challenge_method")).toBe("S256");
    expect(query.get("code_challenge")).toMatch(/^[\w-]{43}$/);
    expect(query.get("state")).toMatch(/^[\w-]{20,}$/);
    expect(query.get("nonce")).toMatch(/^[\w-]{20,}$/);
    expect(query.get("nonce")).not.toBe(query.get("state"));
  });

  it("remembers the flow in a 10-minute cookie sent only to the Google endpoints", async () => {
    const { setCookie } = await start();
    expect(setCookie).toMatch(/^__Secure-suvai_google_flow=[\w-]+\.[\w-]+\.[\w-]+; /);
    expect(setCookie).toContain("Path=/api/auth/google; Max-Age=600; HttpOnly; Secure; SameSite=Lax");
  });

  it("is switched off when the environment has no Google client (architecture §8)", async () => {
    vi.stubEnv("GOOGLE_CLIENT_ID", "");
    vi.stubEnv("GOOGLE_CLIENT_SECRET", "");
    vi.resetModules();
    const withoutGoogle = await import("@/server/auth/google");
    expect(withoutGoogle.isGoogleConfigured()).toBe(false);
    expect(await withoutGoogle.startGoogleSignIn("/")).toBeNull();
    vi.unstubAllEnvs();
    vi.resetModules();
  });
});

describe("finishGoogleCallback (API-018, FR-047)", () => {
  it("exchanges the code with the PKCE verifier and returns the Google account", async () => {
    const { url, cookie } = await start("/checkout");
    google.idToken = await google.signIdToken({ ...profile, nonce: url.searchParams.get("nonce") });

    const answer = await finishGoogleCallback(
      callback(cookie),
      { code: "abc", state: url.searchParams.get("state")! },
      google.keys(),
    );

    expect(answer).toEqual({
      ok: true,
      profile: { googleId: "google-1234", email: "lakshmi@example.com", name: "Lakshmi Devi" },
      returnTo: "/checkout",
      reauth: false,
    });
    const verifier = google.lastExchange?.get("code_verifier");
    expect(verifier).toBeDefined();
    expect(challengeOf(verifier!)).toBe(url.searchParams.get("code_challenge"));
    expect(google.lastExchange?.get("redirect_uri")).toBe(CALLBACK);
  });

  it("uses an empty name when Google gives none", async () => {
    const { url, cookie } = await start();
    google.idToken = await google.signIdToken({
      sub: profile.sub,
      email: profile.email,
      nonce: url.searchParams.get("nonce"),
    });
    const answer = await finishGoogleCallback(
      callback(cookie),
      { code: "abc", state: url.searchParams.get("state")! },
      google.keys(),
    );
    expect(answer.ok && answer.profile.name).toBe("");
  });

  it("refuses without the flow cookie, and with another state", async () => {
    const { url, cookie } = await start();
    const state = url.searchParams.get("state")!;

    expect(await finishGoogleCallback(callback(undefined), { code: "abc", state }, google.keys())).toEqual({
      ok: false,
      reason: "NO_FLOW",
    });
    expect(
      await finishGoogleCallback(callback(cookie), { code: "abc", state: `${state}x` }, google.keys()),
    ).toEqual({ ok: false, reason: "STATE_MISMATCH" });
    expect(google.lastExchange).toBeUndefined();
  });

  it("refuses a flow cookie older than 10 minutes", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-01-01T04:30:00Z") });
    const { url, cookie } = await start();
    vi.setSystemTime(new Date("2027-01-01T04:41:00Z"));
    const answer = await finishGoogleCallback(
      callback(cookie),
      { code: "abc", state: url.searchParams.get("state")! },
      google.keys(),
    );
    expect(answer).toEqual({ ok: false, reason: "NO_FLOW" });
  });

  it("refuses when Google won't exchange the code", async () => {
    const { url, cookie } = await start();
    google.tokenStatus = 400;
    const answer = await finishGoogleCallback(
      callback(cookie),
      { code: "abc", state: url.searchParams.get("state")! },
      google.keys(),
    );
    expect(answer).toEqual({ ok: false, reason: "EXCHANGE_FAILED" });
  });

  it.each([
    ["signed by another key (forged)", {}, { key: "other" }],
    ["for another app", {}, { audience: "someone-else.apps.googleusercontent.com" }],
    ["from another issuer", {}, { issuer: "https://evil.example.com" }],
    ["expired", {}, { expiresIn: "-1m" }],
    ["with an unverified email", { email_verified: false }, {}],
    ["without an email", { email: undefined }, {}],
    ["with another nonce", { nonce: "replayed-nonce" }, {}],
  ] as const)("AC-3: refuses an ID token %s", async (_case, claims, options) => {
    const { url, cookie } = await start();
    google.idToken = await google.signIdToken(
      { ...profile, nonce: url.searchParams.get("nonce"), ...claims },
      {
        ...("audience" in options && { audience: options.audience }),
        ...("issuer" in options && { issuer: options.issuer }),
        ...("expiresIn" in options && { expiresIn: options.expiresIn }),
        ...("key" in options && { key: await FakeGoogle.otherKey() }),
      },
    );
    const answer = await finishGoogleCallback(
      callback(cookie),
      { code: "abc", state: url.searchParams.get("state")! },
      google.keys(),
    );
    expect(answer).toEqual({ ok: false, reason: "BAD_ID_TOKEN" });
  });
});

describe("the note that waits for the mobile number (API-018, API-019)", () => {
  const pending = {
    googleId: "google-1234",
    email: "lakshmi@example.com",
    name: "Lakshmi",
    returnTo: "/checkout",
  };

  async function pendingToken(): Promise<{ token: string; setCookie: string }> {
    const headers = new Headers();
    await setPendingCookie(headers, pending);
    const [setCookie = ""] = headers.getSetCookie();
    return { token: cookiePair(setCookie)[1], setCookie };
  }

  it("is a 10-minute HTTP-only cookie that reads back as written", async () => {
    const { token, setCookie } = await pendingToken();
    expect(setCookie).toMatch(
      /^__Host-suvai_google_pending=.+; Path=\/; Max-Age=600; HttpOnly; Secure; SameSite=Lax$/,
    );
    expect(await readPendingSignUp(token)).toEqual(pending);
  });

  it("is refused when changed, missing or expired", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-01-01T04:30:00Z") });
    const { token } = await pendingToken();
    const [head, body = "", signature] = token.split(".");
    const changed = `${head}.${body.slice(0, -2)}AA.${signature}`;

    expect(await readPendingSignUp(changed)).toBeNull();
    expect(await readPendingSignUp(undefined)).toBeNull();
    vi.setSystemTime(new Date("2027-01-01T04:41:00Z"));
    expect(await readPendingSignUp(token)).toBeNull();
  });

  it("can't be made from the flow cookie, which has another audience", async () => {
    const { cookie } = await start();
    expect(await readPendingSignUp(cookie.split("=")[1])).toBeNull();
  });
});

describe("confirming with Google before deleting the account (FR-051)", () => {
  it("marks the flow as a confirmation and returns that with the answer", async () => {
    const started = await startGoogleSignIn("/account?tab=security", { reauth: true });
    const [name, value] = cookiePair(started!.cookie);
    google.idToken = await google.signIdToken({ ...profile, nonce: started!.url.searchParams.get("nonce") });
    const answer = await finishGoogleCallback(
      callback(`${name}=${value}`),
      { code: "abc", state: started!.url.searchParams.get("state")! },
      google.keys(),
    );
    expect(answer).toMatchObject({ ok: true, reauth: true, returnTo: "/account?tab=security" });
  });

  it("issues a 5-minute proof for one account", async () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-01-01T04:30:00Z") });
    const proof = await issueGoogleReauth("65a1b2c3d4e5f60718293a4b");
    expect(await readGoogleReauth(proof)).toBe("65a1b2c3d4e5f60718293a4b");
    expect(await readGoogleReauth("forged")).toBeNull();
    vi.setSystemTime(new Date("2027-01-01T04:36:00Z"));
    expect(await readGoogleReauth(proof)).toBeNull();
  });
});
