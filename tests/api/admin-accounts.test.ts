import { beforeEach, describe, expect, it } from "vitest";

import { POST as resetPassword } from "@/../app/api/admin/admins/[id]/reset-password/route";
import { PATCH as updateAdmin } from "@/../app/api/admin/admins/[id]/route";
import { GET as listAdmins, POST as addAdmin } from "@/../app/api/admin/admins/route";
import { POST as login } from "@/../app/api/admin/auth/login/route";
import { POST as logout } from "@/../app/api/admin/auth/logout/route";
import { GET as me } from "@/../app/api/admin/auth/me/route";
import { POST as changePassword } from "@/../app/api/admin/auth/password/route";
import { POST as refresh } from "@/../app/api/admin/auth/refresh/route";
import { hashPassword } from "@/server/auth/passwords";
import { AdminUserModel, AuditLogModel, AuthSessionModel, CustomerModel } from "@/server/db/models";
import { resetAdminPassword } from "@/server/services/admin-accounts";
import { adminListSchema, type AdminAccount } from "@/shared/schemas/admin";
import { errorBodySchema } from "@/shared/schemas/error";

import { setUpTestDatabase } from "./database";

setUpTestDatabase("admins");

const SITE = "http://localhost:3000";
const PASSWORD = "sundal-and-murukku";
const passwordHash = await hashPassword(PASSWORD);

type Endpoint = (request: Request, context: { params: Promise<Record<string, string>> }) => Promise<Response>;

/** A browser that keeps its cookies. */
class Browser {
  private readonly cookies = new Map<string, string>();

  async call(
    endpoint: Endpoint,
    method: "GET" | "POST" | "PATCH",
    body?: unknown,
    params: Record<string, string> = {},
  ): Promise<{ status: number; body: unknown; response: Response }> {
    const cookie = [...this.cookies].map(([name, value]) => `${name}=${value}`).join("; ");
    const request = new Request(`${SITE}/api/test`, {
      method,
      headers: { cookie, origin: SITE, "content-type": "application/json" },
      ...(body !== undefined && { body: JSON.stringify(body) }),
    });
    const response = await endpoint(request, { params: Promise.resolve(params) });
    for (const line of response.headers.getSetCookie()) {
      const [, name, value] = /^([^=]+)=([^;]*)/.exec(line)!;
      if (value === "") {
        this.cookies.delete(name!);
      } else {
        this.cookies.set(name!, value!);
      }
    }
    const text = await response.text();
    return { status: response.status, body: text === "" ? null : JSON.parse(text), response };
  }

  get cookieNames(): string[] {
    return [...this.cookies.keys()];
  }

  async signIn(loginId: string, password = PASSWORD) {
    return this.call(login, "POST", { loginId, password });
  }
}

const codeOf = (body: unknown) => errorBodySchema.parse(body).error.code;

let owner: Browser;
let ownerId: string;
let familyId: string;

async function createAccount(loginId: string, changes: object = {}): Promise<string> {
  const account = await AdminUserModel.create({
    loginId,
    name: loginId,
    passwordHash,
    mustChangePassword: false,
    ...changes,
  });
  return account.id;
}

beforeEach(async () => {
  ownerId = await createAccount("owner");
  familyId = await createAccount("family");
  owner = new Browser();
  await owner.signIn("owner");
});

async function accounts(browser = owner): Promise<AdminAccount[]> {
  return adminListSchema.parse((await browser.call(listAdmins, "GET")).body).items;
}

describe("API-035 to API-038: signing in and out (FR-021)", () => {
  it("signs in with the login ID in any mix of capitals, and remembers when", async () => {
    const browser = new Browser();
    const { status, body, response } = await browser.signIn(" Family ");
    expect(status).toBe(200);
    expect(body).toEqual({
      admin: { id: familyId, name: "family", loginId: "family", mustChangePassword: false },
    });
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(browser.cookieNames).toEqual(["__Host-suvai_admin_at", "__Secure-suvai_admin_rt"]);
    expect((await browser.call(me, "GET")).body).toEqual(body);
    expect((await AdminUserModel.findById(familyId).orFail()).lastSignInAt).toBeInstanceOf(Date);
    expect(await AuditLogModel.countDocuments({ action: "SIGNIN_OK", targetId: familyId })).toBe(1);
  });

  it("gives the same answer for an unknown login ID and a wrong password", async () => {
    const unknown = errorBodySchema.parse((await new Browser().signIn("nobody")).body).error;
    const wrong = errorBodySchema.parse((await new Browser().signIn("owner", "wrong")).body).error;
    expect({ ...unknown, requestId: "" }).toEqual({ ...wrong, requestId: "" });
    expect(wrong.code).toBe("INVALID_CREDENTIALS");
  });

  it("AC-1: locks the account after 5 wrong passwords", async () => {
    for (let count = 0; count < 5; count += 1) {
      await new Browser().signIn("family", "wrong");
    }
    const { status, body } = await new Browser().signIn("family");
    expect(status).toBe(423);
    expect(errorBodySchema.parse(body).error.message).toMatch(/^Account locked\. Try again after \d/);
  });

  it("says that an account is disabled only to someone with its password", async () => {
    await AdminUserModel.updateOne({ _id: familyId }, { active: false });
    expect(codeOf((await new Browser().signIn("family")).body)).toBe("ACCOUNT_DISABLED");
    expect(codeOf((await new Browser().signIn("family", "wrong")).body)).toBe("INVALID_CREDENTIALS");
    expect(await AuthSessionModel.countDocuments({ accountId: familyId })).toBe(0);
  });

  it("renews the cookies, and removes them when the session has ended", async () => {
    const renewed = await owner.call(refresh, "POST");
    expect(renewed.status).toBe(200);
    expect((await owner.call(me, "GET")).status).toBe(200);

    await AuthSessionModel.updateMany({}, { revokedAt: new Date(), revokeReason: "LOGOUT_ALL" });
    const refused = await owner.call(refresh, "POST");
    expect([refused.status, codeOf(refused.body)]).toEqual([401, "SESSION_ENDED"]);
    expect(owner.cookieNames).toEqual([]);
  });

  it("signs out this device only", async () => {
    const laptop = new Browser();
    await laptop.signIn("owner");
    expect((await laptop.call(logout, "POST")).status).toBe(204);
    expect(laptop.cookieNames).toEqual([]);
    expect((await laptop.call(me, "GET")).status).toBe(401);
    expect((await owner.call(me, "GET")).status).toBe(200);
  });
});

describe("API-039: changing your own password", () => {
  const change = (currentPassword: string, newPassword: string, confirmPassword = newPassword) => ({
    currentPassword,
    newPassword,
    confirmPassword,
  });

  it("keeps this device signed in and signs out the others", async () => {
    const laptop = new Browser();
    await laptop.signIn("owner");
    expect((await owner.call(changePassword, "POST", change(PASSWORD, "karuveppilai-rasam"))).status).toBe(
      200,
    );
    expect((await owner.call(me, "GET")).status).toBe(200);
    expect((await laptop.call(me, "GET")).status).toBe(401);
    expect((await new Browser().signIn("owner")).status).toBe(401);
    expect((await new Browser().signIn("owner", "karuveppilai-rasam")).status).toBe(200);
  });

  it.each([
    ["a short one", change(PASSWORD, "ninechars"), "newPassword"],
    ["a common one", change(PASSWORD, "1234567890"), "newPassword"],
    ["the same one", change(PASSWORD, PASSWORD), "newPassword"],
    ["a different repeat", change(PASSWORD, "karuveppilai-rasam", "other"), "confirmPassword"],
  ])("refuses %s", async (_case, body, field) => {
    const { status, body: answer } = await owner.call(changePassword, "POST", body);
    expect(status).toBe(400);
    expect(Object.keys(errorBodySchema.parse(answer).error.fields ?? {})).toEqual([field]);
  });

  it("needs the current password", async () => {
    const { body } = await owner.call(changePassword, "POST", change("wrong", "karuveppilai-rasam"));
    expect(codeOf(body)).toBe("INVALID_CREDENTIALS");
  });
});

describe("API-040 and API-041: the list and new admins (FR-022)", () => {
  const newAdmin = { name: "Brother", loginId: "brother", temporaryPassword: "Tq8-mW2-4LxR" };

  it("AC-2: a new admin must choose a password before anything else", async () => {
    expect((await owner.call(addAdmin, "POST", newAdmin)).status).toBe(201);
    const brother = new Browser();
    const { body } = await brother.signIn("brother", newAdmin.temporaryPassword);
    expect(body).toMatchObject({ admin: { mustChangePassword: true } });
    expect(codeOf((await brother.call(listAdmins, "GET")).body)).toBe("PASSWORD_CHANGE_REQUIRED");

    await brother.call(changePassword, "POST", {
      currentPassword: newAdmin.temporaryPassword,
      newPassword: "karuveppilai-rasam",
      confirmPassword: "karuveppilai-rasam",
    });
    expect((await accounts(brother)).map(({ loginId, isYou }) => [loginId, isYou])).toEqual([
      ["owner", false],
      ["family", false],
      ["brother", true],
    ]);
  });

  it("never sends a password or its hash", async () => {
    const { body } = await owner.call(listAdmins, "GET");
    expect(JSON.stringify(body)).not.toMatch(/argon2|passwordHash/);
  });

  it("refuses a login ID that is taken, whatever its capitals", async () => {
    const { status, body } = await owner.call(addAdmin, "POST", { ...newAdmin, loginId: "FAMILY" });
    expect([status, codeOf(body)]).toEqual([409, "DUPLICATE"]);
  });

  it("stops at five accounts, even when several are added at once", async () => {
    const results = await Promise.all(
      [1, 2, 3, 4, 5].map((number) =>
        owner.call(addAdmin, "POST", { ...newAdmin, loginId: `admin${number}` }),
      ),
    );
    expect(results.filter(({ status }) => status === 201)).toHaveLength(3);
    expect(codeOf(results.find(({ status }) => status !== 201)!.body)).toBe("ADMIN_LIMIT");
    expect(await AdminUserModel.countDocuments()).toBe(5);
  });
});

describe("API-042: disabling and enabling (FR-022)", () => {
  async function setActive(browser: Browser, id: string, active: boolean, version?: number) {
    const current = await AdminUserModel.findById(id).lean().orFail();
    return browser.call(updateAdmin, "PATCH", { active, version: version ?? current.__v }, { id });
  }

  it("signs the admin out everywhere, and lets them back in when enabled", async () => {
    const family = new Browser();
    await family.signIn("family");
    expect((await setActive(owner, familyId, false)).body).toMatchObject({ active: false });
    expect((await family.call(me, "GET")).status).toBe(401);
    expect((await setActive(owner, familyId, true)).status).toBe(200);
    expect((await new Browser().signIn("family")).status).toBe(200);
    expect(await AuditLogModel.countDocuments({ action: "ADMIN_ACCOUNT_CHANGE" })).toBe(2);
  });

  it("AC-1: refuses to disable yourself", async () => {
    const { status, body } = await setActive(owner, ownerId, false);
    expect(status).toBe(422);
    expect(errorBodySchema.parse(body).error.message).toBe("At least one active admin is required");
  });

  it("leaves one active admin when two disable each other at the same moment", async () => {
    const family = new Browser();
    await family.signIn("family");
    const results = await Promise.all([setActive(owner, familyId, false), setActive(family, ownerId, false)]);
    expect(results.filter(({ status }) => status === 200)).toHaveLength(1);
    expect(await AdminUserModel.countDocuments({ active: true })).toBe(1);
  });

  it("refuses an outdated version", async () => {
    await setActive(owner, familyId, false);
    const { status, body } = await setActive(owner, familyId, true, 0);
    expect([status, codeOf(body)]).toEqual([409, "CONFLICT"]);
  });

  it("answers 404 for an unknown admin and 400 for a wrong ID", async () => {
    const body = { active: false, version: 0 };
    expect((await owner.call(updateAdmin, "PATCH", body, { id: "f".repeat(24) })).status).toBe(404);
    expect((await owner.call(updateAdmin, "PATCH", body, { id: "x" })).status).toBe(400);
  });
});

describe("API-043: resetting a password (FR-022)", () => {
  it("gives a temporary password once, signs them out and lifts a lock", async () => {
    const family = new Browser();
    await family.signIn("family");
    for (let count = 0; count < 5; count += 1) {
      await new Browser().signIn("family", "wrong");
    }
    const { status, body } = await owner.call(resetPassword, "POST", undefined, { id: familyId });
    expect(status).toBe(200);
    const { temporaryPassword } = body as { temporaryPassword: string };

    expect((await family.call(me, "GET")).status).toBe(401);
    const again = await new Browser().signIn("family", temporaryPassword);
    expect(again.body).toMatchObject({ admin: { mustChangePassword: true } });
    const logs = JSON.stringify(await AuditLogModel.find().lean());
    expect(logs).toContain("PASSWORD_RESET");
    expect(logs).not.toContain(temporaryPassword);
  });

  it("isn't for your own password", async () => {
    expect((await owner.call(resetPassword, "POST", undefined, { id: ownerId })).status).toBe(403);
  });

  it("works from the setup command by login ID", async () => {
    const temporaryPassword = await resetAdminPassword({ loginId: "Owner" }, { adminId: null });
    expect((await new Browser().signIn("owner", temporaryPassword)).status).toBe(200);
    await expect(resetAdminPassword({ loginId: "nobody" }, { adminId: null })).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });
});

describe("who may use these endpoints", () => {
  const calls: [string, Endpoint, "GET" | "POST" | "PATCH", unknown, Record<string, string>][] = [
    ["API-037", logout, "POST", undefined, {}],
    ["API-038", me, "GET", undefined, {}],
    [
      "API-039",
      changePassword,
      "POST",
      { currentPassword: "a", newPassword: "karuveppilai", confirmPassword: "karuveppilai" },
      {},
    ],
    ["API-040", listAdmins, "GET", undefined, {}],
    ["API-041", addAdmin, "POST", { name: "Xy", loginId: "xyz", temporaryPassword: "karuveppilai" }, {}],
    ["API-042", updateAdmin, "PATCH", { active: false, version: 0 }, { id: "f".repeat(24) }],
    ["API-043", resetPassword, "POST", undefined, { id: "f".repeat(24) }],
  ];

  it.each(calls)("%s refuses signed-out visitors with 401", async (_api, endpoint, method, body, params) => {
    expect((await new Browser().call(endpoint, method, body, params)).status).toBe(401);
    expect(await AdminUserModel.countDocuments()).toBe(2);
  });

  it.each(calls)(
    "%s refuses customers with 403 (FR-021 AC-4)",
    async (_api, endpoint, method, body, params) => {
      const { startSession } = await import("@/server/auth/refresh");
      const customer = await CustomerModel.create({
        mobile: "+919876543210",
        name: "Lakshmi",
        consent: { policyVersion: 1, acceptedAt: new Date() },
      });
      const { accessToken } = await startSession("CUSTOMER", customer.id, "Chrome");
      const request = new Request(`${SITE}/api/test`, {
        method,
        headers: {
          cookie: `__Host-suvai_at=${accessToken}`,
          origin: SITE,
          "content-type": "application/json",
        },
        ...(body !== undefined && { body: JSON.stringify(body) }),
      });
      expect((await endpoint(request, { params: Promise.resolve(params) })).status).toBe(403);
    },
  );
});
