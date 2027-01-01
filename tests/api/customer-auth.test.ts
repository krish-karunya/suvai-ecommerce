import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { POST as login } from "@/../app/api/auth/login/route";
import { POST as logout } from "@/../app/api/auth/logout/route";
import { GET as me } from "@/../app/api/auth/me/route";
import { POST as refresh } from "@/../app/api/auth/refresh/route";
import { POST as signUp } from "@/../app/api/auth/signup/route";
import { endAllSessions } from "@/server/auth/refresh";
import { AuditLogModel, AuthSessionModel, CustomerModel, ShopSettingsModel } from "@/server/db/models";
import { meSchema } from "@/shared/schemas/customer";
import { errorBodySchema } from "@/shared/schemas/error";

import { Browser, codeOf } from "./browser";
import { setUpTestDatabase } from "./database";
import { initSettings } from "../../scripts/lib/init-settings";

setUpTestDatabase("customers");

const ACCESS = "__Host-suvai_at";
const MINUTE = 60_000;
const details = {
  name: "Lakshmi Devi",
  mobile: "98765 43210",
  password: "murungakkai",
  confirmPassword: "murungakkai",
  acceptTerms: true,
};
const credentials = { mobile: details.mobile, password: details.password };

const errorOf = (body: unknown) => errorBodySchema.parse(body).error;
const whoAmI = async (browser: Browser) => meSchema.parse((await browser.call(me, "GET")).body);
const account = () => CustomerModel.findOne({ mobile: "+919876543210" }).select("+passwordHash").orFail();

let phone: Browser;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-01-01T04:30:00Z") });
  phone = new Browser();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("API-012: sign up (FR-046)", () => {
  it("AC-1: creates the account, keeps only a hash of the password, and signs in", async () => {
    await initSettings();
    await ShopSettingsModel.updateOne({}, { policyVersion: 3 });
    const { status, body, response } = await phone.call(signUp, "POST", details);

    expect(status).toBe(201);
    expect(body).toEqual({
      signedIn: true,
      customer: {
        id: (await account()).id,
        firstName: "Lakshmi",
        mustChangePassword: false,
        policyAccepted: true,
      },
    });
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    const saved = await account();
    expect(saved.passwordHash).toMatch(/^\$argon2id\$/);
    expect(saved.consent).toMatchObject({ policyVersion: 3, acceptedAt: new Date() });
    expect(await whoAmI(phone)).toEqual(body);
  });

  it("AC-2: refuses a number that has an account", async () => {
    await phone.call(signUp, "POST", details);
    const { status, body } = await new Browser().call(signUp, "POST", { ...details, name: "Kumar" });
    const message = "This number already has an account. Log in, or use 'Forgot password'";
    expect(status).toBe(409);
    expect(errorOf(body)).toMatchObject({ code: "MOBILE_TAKEN", message, fields: { mobile: message } });
    expect(await CustomerModel.countDocuments()).toBe(1);
  });

  it("creates one account when two sign-ups arrive together (BR-041)", async () => {
    const results = await Promise.all([1, 2, 3].map(() => new Browser().call(signUp, "POST", details)));
    expect(results.map(({ status }) => status).sort()).toEqual([201, 409, 409]);
    expect(await CustomerModel.countDocuments()).toBe(1);
  });

  it.each([
    [
      "the mobile number as password (AC-3)",
      { password: "9876543210", confirmPassword: "9876543210" },
      "password",
    ],
    ["a common password", { password: "password1", confirmPassword: "password1" }, "password"],
    ["a wrong number (AC-4)", { mobile: "51234 56789" }, "mobile"],
    ["terms that are not accepted", { acceptTerms: false }, "acceptTerms"],
  ])("refuses %s", async (_case, change, field) => {
    const { status, body } = await phone.call(signUp, "POST", { ...details, ...change });
    expect(status).toBe(400);
    expect(Object.keys(errorOf(body).fields ?? {})).toEqual([field]);
    expect(await CustomerModel.countDocuments()).toBe(0);
  });

  it("allows 5 sign-ups an hour from one address (P-48)", async () => {
    for (let count = 0; count < 5; count += 1) {
      await new Browser().call(signUp, "POST", { ...details, mobile: `987654321${count}` });
    }
    const { status, body, response } = await new Browser().call(signUp, "POST", {
      ...details,
      mobile: "9876543219",
    });
    expect(status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("3600");
    expect(errorOf(body).message).toBe("Too many attempts. Please try again in 60 minutes");
  });

  it("doesn't count refused sign-ups towards the 5", async () => {
    await phone.call(signUp, "POST", details);
    const common = { password: "password1", confirmPassword: "password1" };
    for (let count = 0; count < 3; count += 1) {
      expect((await phone.call(signUp, "POST", details)).status).toBe(409);
      expect((await phone.call(signUp, "POST", { ...details, ...common })).status).toBe(400);
    }
    for (let count = 1; count < 5; count += 1) {
      const next = await phone.call(signUp, "POST", { ...details, mobile: `987654321${count}` });
      expect(next.status).toBe(201);
    }
    expect((await phone.call(signUp, "POST", { ...details, mobile: "9876543219" })).status).toBe(429);
  });

  it("stops refused sign-ups after 20 in 15 minutes", async () => {
    for (let count = 0; count < 20; count += 1) {
      expect((await phone.call(signUp, "POST", { ...details, acceptTerms: false })).status).toBe(400);
    }
    const { status, response } = await phone.call(signUp, "POST", details);
    expect(status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("900");
  });
});

describe("API-013: log in (FR-048)", () => {
  beforeEach(async () => {
    await new Browser().call(signUp, "POST", details);
  });

  it("signs in on another device", async () => {
    const { status, body } = await phone.call(login, "POST", credentials);
    expect(status).toBe(200);
    expect(body).toMatchObject({ signedIn: true, customer: { firstName: "Lakshmi" } });
    expect(phone.cookieNames).toEqual([ACCESS, "__Secure-suvai_rt"]);
    expect(await AuthSessionModel.countDocuments({ accountType: "CUSTOMER" })).toBe(2);
  });

  it("gives the same answer for an unknown number and a wrong password", async () => {
    const unknown = errorOf((await phone.call(login, "POST", { ...credentials, mobile: "9000000009" })).body);
    const wrong = errorOf((await phone.call(login, "POST", { ...credentials, password: "x" })).body);
    expect({ ...unknown, requestId: "" }).toEqual({ ...wrong, requestId: "" });
    expect(wrong.message).toBe("Mobile number or password is incorrect");
  });

  it("AC-1: locks the account for 15 minutes after 5 wrong passwords", async () => {
    for (let count = 0; count < 5; count += 1) {
      await phone.call(login, "POST", { ...credentials, password: "wrong" });
    }
    const locked = await phone.call(login, "POST", credentials);
    expect(locked.status).toBe(423);
    expect(errorOf(locked.body).message).toBe("Account locked. Try again after 10:15 AM");
    vi.setSystemTime(Date.now() + 15 * MINUTE);
    expect((await phone.call(login, "POST", credentials)).status).toBe(200);
  });

  it("FR-043: tells a disabled customer to call the shop, but only with the right password", async () => {
    await CustomerModel.updateOne({}, { status: "DISABLED", disabledReason: "Misuse" });
    const { status, body } = await phone.call(login, "POST", credentials);
    expect([status, errorOf(body).message]).toEqual([403, "Please call the shop"]);
    expect(codeOf((await phone.call(login, "POST", { ...credentials, password: "x" })).body)).toBe(
      "INVALID_CREDENTIALS",
    );
  });

  it("FR-050: accepts a temporary password for 24 hours and asks for a new one", async () => {
    const tempPasswordExpiresAt = new Date(Date.now() + 24 * 60 * MINUTE);
    await CustomerModel.updateOne({}, { mustChangePassword: true, tempPasswordExpiresAt });
    const { body } = await phone.call(login, "POST", credentials);
    expect(body).toMatchObject({ customer: { mustChangePassword: true } });

    vi.setSystemTime(Date.now() + 25 * 60 * MINUTE);
    const late = await new Browser().call(login, "POST", credentials);
    expect([late.status, codeOf(late.body)]).toEqual([401, "TEMP_PASSWORD_EXPIRED"]);
  });

  it("records the sign-in without personal data (NFR-008, NFR-013)", async () => {
    await phone.call(login, "POST", credentials);
    const logs = await AuditLogModel.find({ action: "SIGNIN_OK" }).lean();
    expect(logs).toHaveLength(2);
    expect(JSON.stringify(logs)).not.toMatch(/Lakshmi|98765/);
  });
});

describe("API-014 to API-016: staying signed in", () => {
  beforeEach(async () => {
    await phone.call(signUp, "POST", details);
  });

  it("works for visitors who are signed out", async () => {
    const { status, body } = await new Browser().call(me, "GET");
    expect([status, body]).toEqual([200, { signedIn: false }]);
  });

  it("asks the browser to refresh after 15 minutes, and then knows the customer again", async () => {
    vi.setSystemTime(Date.now() + 16 * MINUTE);
    const expired = await phone.call(me, "GET");
    expect([expired.status, codeOf(expired.body)]).toEqual([401, "UNAUTHENTICATED"]);
    expect((await phone.call(refresh, "POST")).status).toBe(200);
    expect(await whoAmI(phone)).toMatchObject({ signedIn: true });
  });

  it("renews a token that no longer works while the session is good", async () => {
    phone.setCookie(ACCESS, "signed-with-a-retired-key");
    const refused = await phone.call(me, "GET");
    expect([refused.status, codeOf(refused.body)]).toEqual([401, "UNAUTHENTICATED"]);
    expect((await phone.call(refresh, "POST")).status).toBe(200);
    expect(await whoAmI(phone)).toMatchObject({ signedIn: true });
  });

  it("treats a made-up token without a session as signed out", async () => {
    const stranger = new Browser();
    stranger.setCookie(ACCESS, "nonsense");
    expect((await stranger.call(me, "GET")).status).toBe(401);
    expect(codeOf((await stranger.call(refresh, "POST")).body)).toBe("SESSION_ENDED");
    expect(stranger.cookieNames).toEqual([]);
    expect(await whoAmI(stranger)).toEqual({ signedIn: false });
  });

  it("removes the cookies once the session was ended elsewhere", async () => {
    await endAllSessions("CUSTOMER", (await account()).id, "LOGOUT_ALL");
    expect(codeOf((await phone.call(me, "GET")).body)).toBe("SESSION_ENDED");
    expect(phone.cookieNames).toEqual([]);
    expect(await whoAmI(phone)).toEqual({ signedIn: false });
  });

  it("FR-012: says when the policies have changed since they were accepted", async () => {
    await initSettings();
    await ShopSettingsModel.updateOne({}, { policyVersion: 2 });
    expect(await whoAmI(phone)).toMatchObject({ customer: { policyAccepted: false } });
  });

  it("logs out this device only", async () => {
    const laptop = new Browser();
    await laptop.call(login, "POST", credentials);
    expect((await laptop.call(logout, "POST")).status).toBe(204);
    expect(laptop.cookieNames).toEqual([]);
    expect((await laptop.call(logout, "POST")).status).toBe(401);
    expect(await whoAmI(phone)).toMatchObject({ signedIn: true });
  });
});
