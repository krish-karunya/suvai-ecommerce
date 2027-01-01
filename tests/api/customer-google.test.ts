import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { GET as callback } from "@/../app/api/auth/google/callback/route";
import { POST as complete } from "@/../app/api/auth/google/complete/route";
import { GET as start } from "@/../app/api/auth/google/start/route";
import { POST as login } from "@/../app/api/auth/login/route";
import { POST as signUp } from "@/../app/api/auth/signup/route";
import { readGoogleReauth } from "@/server/auth/google";
import { AuditLogModel, CustomerModel, ShopSettingsModel } from "@/server/db/models";
import { meSchema } from "@/shared/schemas/customer";

import { Browser, codeOf } from "./browser";
import { setUpTestDatabase } from "./database";
import { initSettings } from "../../scripts/lib/init-settings";
import { FakeGoogle } from "../fake-google";

setUpTestDatabase("customer_google");

const ACCESS = "__Host-suvai_at";
const PENDING = "__Host-suvai_google_pending";
const FLOW = "__Secure-suvai_google_flow";
const MOBILE = "+919876543210";
const lakshmi = { sub: "google-1234", email: "lakshmi@example.com", name: "Lakshmi Devi" };
const finish = { name: "Lakshmi Devi", mobile: "98765 43210", acceptTerms: true, password: null };

let google: FakeGoogle;
let phone: Browser;

beforeAll(async () => {
  google = await FakeGoogle.create();
});
beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-01-01T04:30:00Z") });
  google.install();
  google.tokenStatus = 200;
  phone = new Browser();
  await initSettings();
});
afterEach(() => {
  vi.useRealTimers();
});

interface SignInOptions {
  returnTo?: string;
  reauth?: boolean;
  claims?: Record<string, unknown>;
  forged?: boolean;
}

/** "Continue with Google" up to the callback (API-017, API-018); returns the callback's answer. */
async function continueWithGoogle(browser: Browser, options: SignInOptions = {}) {
  const returnTo = options.returnTo ?? "/checkout";
  const started = await browser.call(
    start,
    "GET",
    undefined,
    {},
    `/api/auth/google/start?returnTo=${encodeURIComponent(returnTo)}${options.reauth ? "&reauth=1" : ""}`,
  );
  expect(started.status).toBe(302);
  const googlePage = new URL(started.response.headers.get("Location") ?? "");
  google.idToken = await google.signIdToken(
    { ...lakshmi, ...options.claims, nonce: googlePage.searchParams.get("nonce") },
    options.forged ? { key: await FakeGoogle.otherKey() } : {},
  );
  const state = googlePage.searchParams.get("state") ?? "";
  return browser.call(
    callback,
    "GET",
    undefined,
    {},
    `/api/auth/google/callback?state=${state}&code=4%2Fabc&scope=openid+email+profile&authuser=0`,
  );
}

const locationOf = (answer: { response: Response }) => answer.response.headers.get("Location");
const customers = () => CustomerModel.find().select("+passwordHash").lean();

describe("API-017: start", () => {
  it("sends the browser to Google and keeps only pages of this site to return to", async () => {
    const answer = await phone.call(
      start,
      "GET",
      undefined,
      {},
      "/api/auth/google/start?returnTo=https%3A%2F%2Fevil.example.com",
    );
    expect(answer.status).toBe(302);
    expect(locationOf(answer)).toMatch(/^https:\/\/accounts\.google\.com\/o\/oauth2\/v2\/auth\?/);
    expect(phone.cookieNames).toContain(FLOW);

    const back = await continueWithGoogle(phone, { returnTo: "https://evil.example.com" });
    // A new Google account, so it goes on to add the mobile number; the page to return to is "/".
    expect(locationOf(back)).toBe("/signup/google");
    const done = await phone.call(complete, "POST", finish);
    expect(done.status).toBe(201);
  });
});

describe("API-018 and API-019: first Google sign-in (FR-047)", () => {
  it("AC-1: a new number gets one account with Google linked and no password", async () => {
    const back = await continueWithGoogle(phone);

    expect(back.status).toBe(302);
    expect(locationOf(back)).toBe("/signup/google");
    expect(phone.cookieNames).toContain(PENDING);
    expect(phone.cookieNames).not.toContain(FLOW);
    expect(phone.cookieNames).not.toContain(ACCESS);
    expect(await customers()).toHaveLength(0);

    const done = await phone.call(complete, "POST", finish);
    expect(done.status).toBe(201);
    expect(meSchema.parse(done.body)).toMatchObject({ signedIn: true, customer: { firstName: "Lakshmi" } });
    expect(phone.cookieNames).toContain(ACCESS);
    expect(phone.cookieNames).not.toContain(PENDING);

    const [account] = await customers();
    expect(account).toMatchObject({ mobile: MOBILE, googleSub: "google-1234", email: "lakshmi@example.com" });
    expect(account?.passwordHash).toBeUndefined();
    expect(account?.consent.policyVersion).toBe(1);
  });

  it("signs a linked Google account straight in and returns to the page it came from", async () => {
    await continueWithGoogle(phone);
    await phone.call(complete, "POST", finish);

    const laptop = new Browser();
    const back = await continueWithGoogle(laptop, { returnTo: "/my-orders" });
    expect(locationOf(back)).toBe("/my-orders");
    expect(laptop.cookieNames).toContain(ACCESS);
    expect(await customers()).toHaveLength(1);
    const audit = await AuditLogModel.find({ action: "SIGNIN_OK" }).lean();
    expect(audit.map(({ details }) => details)).toEqual([{ method: "GOOGLE_SIGN_UP" }, { method: "GOOGLE" }]);
  });

  it("AC-2: links Google to a password account once its password is given", async () => {
    await new Browser().call(signUp, "POST", {
      name: "Lakshmi",
      mobile: "98765 43210",
      password: "murungakkai",
      confirmPassword: "murungakkai",
      acceptTerms: true,
    });
    await continueWithGoogle(phone);

    const asked = await phone.call(complete, "POST", finish);
    expect(asked.status).toBe(409);
    expect(codeOf(asked.body)).toBe("LINK_PASSWORD_REQUIRED");

    const wrong = await phone.call(complete, "POST", { ...finish, password: "not-this-one" });
    expect(wrong.status).toBe(401);
    expect(codeOf(wrong.body)).toBe("INVALID_CREDENTIALS");
    expect((await CustomerModel.findOne({ mobile: MOBILE }).lean())?.failedSignIns).toBe(1);

    const linked = await phone.call(complete, "POST", { ...finish, password: "murungakkai" });
    expect(linked.status).toBe(200);
    expect(phone.cookieNames).toContain(ACCESS);

    const all = await customers();
    expect(all).toHaveLength(1);
    expect(all[0]).toMatchObject({ name: "Lakshmi", googleSub: "google-1234", email: "lakshmi@example.com" });
    expect(all[0]?.passwordHash).toBeDefined();

    // Both sign-in methods open the same account.
    const withPassword = await new Browser().call(login, "POST", {
      mobile: "98765 43210",
      password: "murungakkai",
    });
    const laptop = new Browser();
    await continueWithGoogle(laptop);
    expect(withPassword.status).toBe(200);
    expect(laptop.cookieNames).toContain(ACCESS);
    expect(meSchema.parse(withPassword.body)).toMatchObject({ customer: { id: String(all[0]?._id) } });
  });

  it("records a newer policy version when a link accepts the current Terms", async () => {
    await new Browser().call(signUp, "POST", {
      name: "Lakshmi",
      mobile: "98765 43210",
      password: "murungakkai",
      confirmPassword: "murungakkai",
      acceptTerms: true,
    });
    await ShopSettingsModel.updateOne({}, { policyVersion: 2 });
    await continueWithGoogle(phone);
    const linked = await phone.call(complete, "POST", { ...finish, password: "murungakkai" });
    expect(meSchema.parse(linked.body)).toMatchObject({ customer: { policyAccepted: true } });
    expect((await CustomerModel.findOne({ mobile: MOBILE }).lean())?.consent.policyVersion).toBe(2);
  });

  it("refuses a number linked to another Google account", async () => {
    await CustomerModel.create({
      mobile: MOBILE,
      name: "Ravi",
      googleSub: "google-other",
      consent: { policyVersion: 1, acceptedAt: new Date() },
    });
    await continueWithGoogle(phone);
    const answer = await phone.call(complete, "POST", { ...finish, password: "anything" });
    expect(answer.status).toBe(409);
    expect(codeOf(answer.body)).toBe("GOOGLE_LINK_CONFLICT");
    expect((await CustomerModel.findOne({ mobile: MOBILE }).lean())?.googleSub).toBe("google-other");
  });

  it("asks to start again when the 10-minute note is missing or expired", async () => {
    const without = await phone.call(complete, "POST", finish);
    expect(without.status).toBe(401);
    expect(codeOf(without.body)).toBe("SESSION_ENDED");

    await continueWithGoogle(phone);
    vi.setSystemTime(new Date("2027-01-01T04:41:00Z"));
    const late = await phone.call(complete, "POST", finish);
    expect(codeOf(late.body)).toBe("SESSION_ENDED");
    expect(await customers()).toHaveLength(0);
  });

  it("checks the fields as sign-up does", async () => {
    await continueWithGoogle(phone);
    const answer = await phone.call(complete, "POST", {
      ...finish,
      mobile: "51234 56789",
      acceptTerms: false,
    });
    expect(answer.status).toBe(400);
    expect(codeOf(answer.body)).toBe("VALIDATION_ERROR");
  });
});

describe("API-018: answers that don't sign in", () => {
  it("AC-3: a forged Google answer changes nothing", async () => {
    const back = await continueWithGoogle(phone, { forged: true });
    expect(locationOf(back)).toBe("/login?error=google");
    expect(phone.cookieNames).not.toContain(PENDING);
    expect(phone.cookieNames).not.toContain(ACCESS);
    expect(await customers()).toHaveLength(0);
  });

  it("AC-3: an unverified Google email is refused", async () => {
    const back = await continueWithGoogle(phone, { claims: { email_verified: false } });
    expect(locationOf(back)).toBe("/login?error=google");
  });

  it("goes back to log in when the visitor cancels on Google's page", async () => {
    await phone.call(start, "GET", undefined, {}, "/api/auth/google/start?returnTo=%2Fcheckout");
    const back = await phone.call(
      callback,
      "GET",
      undefined,
      {},
      "/api/auth/google/callback?error=access_denied",
    );
    expect(locationOf(back)).toBe("/login?error=google-cancelled&returnTo=%2Fcheckout");
    expect(phone.cookieNames).not.toContain(FLOW);
  });

  it("sends a disabled account to log in with the shop's message", async () => {
    await CustomerModel.create({
      mobile: MOBILE,
      name: "Lakshmi",
      googleSub: "google-1234",
      status: "DISABLED",
      disabledReason: "Asked by the customer",
      consent: { policyVersion: 1, acceptedAt: new Date() },
    });
    const back = await continueWithGoogle(phone);
    expect(locationOf(back)).toBe("/login?error=disabled");
    expect(phone.cookieNames).not.toContain(ACCESS);
  });
});

describe("confirming with Google before deleting the account (FR-051, API-024)", () => {
  it("returns a proof in the fragment and starts no session", async () => {
    await continueWithGoogle(phone);
    await phone.call(complete, "POST", finish);
    const account = await CustomerModel.findOne({ mobile: MOBILE }).orFail();

    const laptop = new Browser();
    const back = await continueWithGoogle(laptop, { returnTo: "/account?tab=security", reauth: true });
    const location = locationOf(back) ?? "";
    expect(location).toMatch(/^\/account\?tab=security#reauth=[\w-]+\.[\w-]+\.[\w-]+$/);
    expect(laptop.cookieNames).not.toContain(ACCESS);
    expect(await readGoogleReauth(location.split("#reauth=")[1])).toBe(String(account._id));
  });

  it("says so when that Google account has no SUVAI account", async () => {
    const back = await continueWithGoogle(phone, { returnTo: "/account", reauth: true });
    expect(locationOf(back)).toBe("/account#reauth=failed");
    expect(phone.cookieNames).not.toContain(PENDING);
  });
});
