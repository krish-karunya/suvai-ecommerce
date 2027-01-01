import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { AccountType } from "@/server/auth/accounts";
import type { SessionTokens } from "@/server/auth/cookies";
import { requireAdmin, requireCustomer } from "@/server/auth/guards";
import { verifyPassword } from "@/server/auth/lockout";
import { hashPassword } from "@/server/auth/passwords";
import { endAllSessions, endSession, refreshSession, startSession } from "@/server/auth/refresh";
import { checkAccessToken, type Identity } from "@/server/auth/tokens";
import { AdminUserModel, AuditLogModel, AuthSessionModel, CustomerModel } from "@/server/db/models";

import { setUpTestDatabase } from "./database";

setUpTestDatabase("auth");

const PASSWORD = "murungakkai-sambar";
const START = new Date("2027-01-01T04:30:00Z");
const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

let customerId: string;
let adminId: string;

const passwordHash = await hashPassword(PASSWORD);

beforeEach(async () => {
  // Only the clock is replaced; the database driver needs real timers.
  vi.useFakeTimers({ toFake: ["Date"], now: START });
  const customer = await CustomerModel.create({
    mobile: "+919876543210",
    name: "Lakshmi",
    passwordHash,
    consent: { policyVersion: 1, acceptedAt: START },
  });
  const admin = await AdminUserModel.create({
    loginId: "owner",
    name: "Owner",
    passwordHash,
    mustChangePassword: false,
  });
  customerId = customer.id;
  adminId = admin.id;
});

afterEach(() => {
  vi.useRealTimers();
});

function wait(ms: number): void {
  vi.setSystemTime(Date.now() + ms);
}

const signIn = (accountType: AccountType = "CUSTOMER") =>
  startSession(accountType, accountType === "ADMIN" ? adminId : customerId, "Chrome on Android");

async function identityOf(tokens: SessionTokens, accountType: AccountType = "CUSTOMER"): Promise<Identity> {
  const check = await checkAccessToken(tokens.accessToken, accountType);
  if (check.status !== "VALID") {
    throw new Error(`The access token is ${check.status}`);
  }
  return check.identity;
}

const ENDED = { code: "SESSION_ENDED", status: 401 };
const liveSessions = () => AuthSessionModel.countDocuments({ revokedAt: null });

describe("staying signed in (BR-040, FR-048)", () => {
  it("stores only the hash of the refresh token", async () => {
    const { refreshToken } = await signIn();
    const session = await AuthSessionModel.findOne().lean().orFail();
    expect(JSON.stringify(session)).not.toContain(refreshToken);
    expect(session).toMatchObject({ accountType: "CUSTOMER", deviceLabel: "Chrome on Android" });
  });

  it("gives new tokens for the same session, and retires the old one", async () => {
    const first = await signIn();
    wait(MINUTE);
    const second = await refreshSession("CUSTOMER", first.refreshToken);
    expect(second.refreshToken).toBeDefined();
    expect(second.refreshToken).not.toBe(first.refreshToken);
    expect(await identityOf(second)).toEqual(await identityOf(first));
  });

  it("FR-048 AC-2: lasts 30 days after the last use for a customer", async () => {
    let tokens = await signIn();
    wait(29 * DAY);
    tokens = await refreshSession("CUSTOMER", tokens.refreshToken);
    wait(29 * DAY);
    tokens = await refreshSession("CUSTOMER", tokens.refreshToken);
    wait(31 * DAY);
    await expect(refreshSession("CUSTOMER", tokens.refreshToken)).rejects.toMatchObject(ENDED);
  });

  it("FR-021 AC-3: lasts 12 hours after the last use for an admin", async () => {
    let tokens = await signIn("ADMIN");
    wait(11 * HOUR);
    tokens = await refreshSession("ADMIN", tokens.refreshToken);
    wait(12 * HOUR + SECOND);
    await expect(refreshSession("ADMIN", tokens.refreshToken)).rejects.toMatchObject(ENDED);
  });

  it.each([
    ["CUSTOMER", 20 * DAY, 180 * DAY],
    ["ADMIN", 10 * HOUR, 7 * DAY],
  ] as const)("ends at the hard limit, even when used all the time: %s", async (type, pause, limit) => {
    let tokens = await signIn(type);
    let passed = 0;
    while (passed + pause < limit) {
      wait(pause);
      passed += pause;
      tokens = await refreshSession(type, tokens.refreshToken);
    }
    wait(limit - passed);
    await expect(refreshSession(type, tokens.refreshToken)).rejects.toMatchObject(ENDED);
  });

  it("refuses a missing, unknown or wrong-side token", async () => {
    const { refreshToken } = await signIn();
    await expect(refreshSession("CUSTOMER", undefined)).rejects.toMatchObject(ENDED);
    await expect(refreshSession("CUSTOMER", "unknown")).rejects.toMatchObject(ENDED);
    await expect(refreshSession("ADMIN", refreshToken)).rejects.toMatchObject(ENDED);
    expect(await liveSessions()).toBe(1);
  });
});

describe("a refresh token that is used again (FR-048 AC-4)", () => {
  it("is accepted from a second tab within 10 seconds, without another refresh token", async () => {
    const first = await signIn();
    await refreshSession("CUSTOMER", first.refreshToken);
    wait(9 * SECOND);
    const secondTab = await refreshSession("CUSTOMER", first.refreshToken);
    expect(secondTab.refreshToken).toBeUndefined();
    expect(await identityOf(secondTab)).toEqual(await identityOf(first));
  });

  it("ends every session of that account after 10 seconds, and is logged", async () => {
    const stolen = await signIn();
    const otherPhone = await signIn();
    await signIn("ADMIN");
    const fresh = await refreshSession("CUSTOMER", stolen.refreshToken);
    wait(11 * SECOND);

    await expect(refreshSession("CUSTOMER", stolen.refreshToken, "req_1")).rejects.toMatchObject(ENDED);
    await expect(refreshSession("CUSTOMER", fresh.refreshToken)).rejects.toMatchObject(ENDED);
    await expect(refreshSession("CUSTOMER", otherPhone.refreshToken)).rejects.toMatchObject(ENDED);
    expect(await liveSessions(), "the admin stays signed in").toBe(1);
    expect(await AuditLogModel.find().lean()).toMatchObject([
      { action: "TOKEN_REUSE", targetType: "CUSTOMER", requestId: "req_1" },
    ]);
  });

  it("has no 10 seconds of grace after a second refresh", async () => {
    const first = await signIn();
    const second = await refreshSession("CUSTOMER", first.refreshToken);
    await refreshSession("CUSTOMER", second.refreshToken);
    await expect(refreshSession("CUSTOMER", first.refreshToken)).rejects.toMatchObject(ENDED);
    expect(await liveSessions()).toBe(0);
  });

  it("is refused for an admin at once", async () => {
    const first = await signIn("ADMIN");
    await refreshSession("ADMIN", first.refreshToken);
    await expect(refreshSession("ADMIN", first.refreshToken)).rejects.toMatchObject(ENDED);
    expect(await liveSessions()).toBe(0);
  });

  it("gives only one new refresh token when two tabs ask at the same moment", async () => {
    const { refreshToken } = await signIn();
    const answers = await Promise.all([1, 2, 3].map(() => refreshSession("CUSTOMER", refreshToken)));
    expect(answers.filter((answer) => answer.refreshToken !== undefined)).toHaveLength(1);
    expect(await liveSessions()).toBe(1);
  });

  it("remembers the last 50 retired tokens", async () => {
    let tokens = await signIn();
    for (let count = 0; count < 52; count += 1) {
      tokens = await refreshSession("CUSTOMER", tokens.refreshToken);
    }
    const session = await AuthSessionModel.findOne().lean().orFail();
    expect(session.retiredTokenHashes).toHaveLength(50);
  });
});

describe("ending sessions", () => {
  it("logs out one device", async () => {
    const phone = await signIn();
    const laptop = await signIn();
    await endSession(await identityOf(phone));
    await expect(refreshSession("CUSTOMER", phone.refreshToken)).rejects.toMatchObject(ENDED);
    await expect(refreshSession("CUSTOMER", laptop.refreshToken)).resolves.toBeDefined();
  });

  it("can keep the current device, as after a password change", async () => {
    const phone = await signIn();
    await signIn();
    const { sessionId } = await identityOf(phone);
    expect(
      await endAllSessions("CUSTOMER", customerId, "PASSWORD_CHANGE", { keepSessionId: sessionId }),
    ).toBe(1);
    expect((await AuthSessionModel.findOne({ revokedAt: null }).orFail()).id).toBe(sessionId);
  });

  it("refuses to refresh for a disabled or deleted account", async () => {
    const { refreshToken } = await signIn();
    await CustomerModel.updateOne({ _id: customerId }, { status: "DISABLED", disabledReason: "Misuse" });
    await expect(refreshSession("CUSTOMER", refreshToken)).rejects.toMatchObject(ENDED);
    expect(await liveSessions()).toBe(0);
  });
});

describe("lockout (FR-021 AC-1, FR-048 AC-1)", () => {
  const attempt = (password: string, accountType: AccountType = "CUSTOMER") =>
    verifyPassword({ accountType, accountId: accountType === "ADMIN" ? adminId : customerId, password });
  const WRONG = { code: "INVALID_CREDENTIALS", status: 401 };

  async function failTimes(times: number, accountType?: AccountType): Promise<void> {
    for (let count = 0; count < times; count += 1) {
      await expect(attempt("wrong", accountType)).rejects.toMatchObject(WRONG);
    }
  }

  it.each(["CUSTOMER", "ADMIN"] as const)(
    "refuses the right password for 15 minutes after 5 wrong ones: %s",
    async (accountType) => {
      await failTimes(5, accountType);
      await expect(attempt(PASSWORD, accountType)).rejects.toMatchObject({
        code: "ACCOUNT_LOCKED",
        status: 423,
        message: "Account locked. Try again after 10:15 AM",
        details: { lockedUntil: "2027-01-01T04:45:00.000Z" },
      });
      wait(15 * MINUTE);
      await expect(attempt(PASSWORD, accountType)).resolves.toBeUndefined();
      expect(await AuditLogModel.countDocuments({ action: "SIGNIN_FAIL" })).toBe(5);
      expect(await AuditLogModel.countDocuments({ action: "LOCKOUT" })).toBe(1);
    },
  );

  it("counts only failures in a row", async () => {
    await failTimes(4);
    await attempt(PASSWORD);
    await failTimes(4);
    await expect(attempt(PASSWORD)).resolves.toBeUndefined();
  });

  it("gives five new tries after the lock", async () => {
    await failTimes(5);
    wait(15 * MINUTE);
    await failTimes(4);
    await expect(attempt(PASSWORD)).resolves.toBeUndefined();
  });

  it("checks no more than five of many guesses sent at once", async () => {
    const results = await Promise.allSettled(Array.from({ length: 12 }, () => attempt("wrong")));
    const codes = results.map((result) =>
      result.status === "rejected" ? (result.reason as { code: string }).code : "",
    );
    expect(codes.filter((code) => code === "INVALID_CREDENTIALS")).toHaveLength(5);
    expect(codes.filter((code) => code === "ACCOUNT_LOCKED")).toHaveLength(7);
  });

  it("answers the same for an unknown number and for an account without a password", async () => {
    await expect(
      verifyPassword({ accountType: "CUSTOMER", accountId: null, password: PASSWORD }),
    ).rejects.toMatchObject(WRONG);
    await CustomerModel.updateOne({ _id: customerId }, { $unset: { passwordHash: 1 } });
    await expect(attempt(PASSWORD)).rejects.toMatchObject(WRONG);
  });

  it("keeps mobile numbers and passwords out of the audit trail (NFR-008)", async () => {
    await failTimes(1);
    const text = JSON.stringify(await AuditLogModel.find().lean());
    expect(text).not.toMatch(/9876543210|wrong|Lakshmi/);
  });
});

describe("guards (architecture §6.1, ADR-019)", () => {
  const CUSTOMER_COOKIE = "__Host-suvai_at";
  const ADMIN_COOKIE = "__Host-suvai_admin_at";

  function request(method: "GET" | "POST", cookies: Record<string, string>): Request {
    const cookie = Object.entries(cookies)
      .map(([name, value]) => `${name}=${value}`)
      .join("; ");
    return new Request("http://localhost:3000/api/test", { method, headers: { cookie } });
  }

  it("lets a customer in and says who it is", async () => {
    const tokens = await signIn();
    const identity = await requireCustomer(request("POST", { [CUSTOMER_COOKIE]: tokens.accessToken }));
    expect(identity).toEqual({
      accountType: "CUSTOMER",
      accountId: customerId,
      sessionId: (await identityOf(tokens)).sessionId,
    });
  });

  it("refuses a missing or expired token with 401", async () => {
    const { accessToken } = await signIn();
    await expect(requireCustomer(request("GET", {}))).rejects.toMatchObject({ status: 401 });
    wait(16 * MINUTE);
    await expect(requireCustomer(request("GET", { [CUSTOMER_COOKIE]: accessToken }))).rejects.toMatchObject({
      code: "UNAUTHENTICATED",
    });
  });

  it("after log-out, stops changes at once and reading within 15 minutes", async () => {
    const tokens = await signIn();
    const cookies = { [CUSTOMER_COOKIE]: tokens.accessToken };
    await endAllSessions("CUSTOMER", customerId, "LOGOUT_ALL");
    await expect(requireCustomer(request("POST", cookies))).rejects.toMatchObject(ENDED);
    await expect(requireCustomer(request("GET", cookies))).resolves.toBeDefined();
    wait(15 * MINUTE + SECOND);
    await expect(requireCustomer(request("GET", cookies))).rejects.toMatchObject({ status: 401 });
  });

  it("stops an admin at once, even when only reading", async () => {
    const tokens = await signIn("ADMIN");
    const get = request("GET", { [ADMIN_COOKIE]: tokens.accessToken });
    await expect(requireAdmin(get)).resolves.toMatchObject({ accountId: adminId });
    await endAllSessions("ADMIN", adminId, "DISABLED");
    await expect(requireAdmin(get)).rejects.toMatchObject(ENDED);
  });

  it("FR-021 AC-4: refuses a customer on admin data with 403", async () => {
    const { accessToken } = await signIn();
    await expect(requireAdmin(request("GET", { [CUSTOMER_COOKIE]: accessToken }))).rejects.toMatchObject({
      code: "FORBIDDEN",
      status: 403,
    });
    await expect(requireAdmin(request("GET", {}))).rejects.toMatchObject({ status: 401 });
  });

  it("P-56: an owner signed in on both sides can still refresh an expired admin token", async () => {
    const admin = await signIn("ADMIN");
    wait(16 * MINUTE);
    const customer = await signIn();
    await expect(
      requireAdmin(
        request("GET", { [ADMIN_COOKIE]: admin.accessToken, [CUSTOMER_COOKIE]: customer.accessToken }),
      ),
    ).rejects.toMatchObject({ code: "UNAUTHENTICATED" });
  });

  it("FR-022 AC-2, FR-050 AC-2: a temporary password opens only the password endpoints", async () => {
    await AdminUserModel.updateOne({ _id: adminId }, { mustChangePassword: true });
    await CustomerModel.updateOne({ _id: customerId }, { mustChangePassword: true });
    const asAdmin = request("GET", { [ADMIN_COOKIE]: (await signIn("ADMIN")).accessToken });
    const asCustomer = request("GET", { [CUSTOMER_COOKIE]: (await signIn()).accessToken });
    const refusal = { code: "PASSWORD_CHANGE_REQUIRED", status: 403 };
    await expect(requireAdmin(asAdmin)).rejects.toMatchObject(refusal);
    await expect(requireCustomer(asCustomer)).rejects.toMatchObject(refusal);
    await expect(requireAdmin(asAdmin, { allowPasswordChange: true })).resolves.toBeDefined();
    await expect(requireCustomer(asCustomer, { allowPasswordChange: true })).resolves.toBeDefined();
  });

  it("refuses a disabled or deleted customer, even when only reading", async () => {
    const get = request("GET", { [CUSTOMER_COOKIE]: (await signIn()).accessToken });
    await CustomerModel.updateOne({ _id: customerId }, { status: "DISABLED", disabledReason: "Misuse" });
    await expect(requireCustomer(get)).rejects.toMatchObject(ENDED);
    await CustomerModel.deleteOne({ _id: customerId });
    await expect(requireCustomer(get)).rejects.toMatchObject(ENDED);
  });
});
