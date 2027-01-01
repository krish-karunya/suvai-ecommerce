import { randomUUID } from "node:crypto";

import { Types } from "mongoose";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PATCH as editAddress, DELETE as removeAddress } from "@/../app/api/account/addresses/[id]/route";
import { POST as addAddress } from "@/../app/api/account/addresses/route";
import { POST as logoutAll } from "@/../app/api/account/logout-all/route";
import { POST as changePassword } from "@/../app/api/account/password/route";
import {
  DELETE as deleteAccount,
  GET as getAccount,
  PATCH as updateProfile,
} from "@/../app/api/account/route";
import { POST as login } from "@/../app/api/auth/login/route";
import { GET as me } from "@/../app/api/auth/me/route";
import { POST as signUp } from "@/../app/api/auth/signup/route";
import { setSessionCookies } from "@/server/auth/cookies";
import { issueGoogleReauth } from "@/server/auth/google";
import { startSession } from "@/server/auth/refresh";
import {
  AuditLogModel,
  AuthSessionModel,
  CustomerModel,
  DeliveryAreaModel,
  OrderModel,
} from "@/server/db/models";
import { accountSchema, addressListSchema } from "@/shared/schemas/account";
import { meSchema } from "@/shared/schemas/customer";
import { errorBodySchema } from "@/shared/schemas/error";

import { Browser, codeOf } from "./browser";
import { setUpTestDatabase } from "./database";
import { initSettings } from "../../scripts/lib/init-settings";

setUpTestDatabase("customer_account");

const MOBILE = "+919876543210";
const details = {
  name: "Lakshmi Devi",
  mobile: "98765 43210",
  password: "murungakkai",
  confirmPassword: "murungakkai",
  acceptTerms: true,
};
const credentials = { mobile: details.mobile, password: details.password };

const errorOf = (body: unknown) => errorBodySchema.parse(body).error;
const accountOf = async (browser: Browser) =>
  accountSchema.parse((await browser.call(getAccount, "GET")).body);
const signedIn = async (browser: Browser) => meSchema.parse((await browser.call(me, "GET")).body).signedIn;

let phone: Browser;
let gandhiNagar: string;
let kosapalayam: string;

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-01-01T04:30:00Z") });
  await initSettings();
  const areas = await DeliveryAreaModel.create([
    { name: "Gandhi Nagar", chargePaise: 3000 },
    { name: "Kosapalayam", chargePaise: 4000 },
  ]);
  gandhiNagar = String(areas[0]?._id);
  kosapalayam = String(areas[1]?._id);
  phone = new Browser();
  await phone.call(signUp, "POST", details);
});
afterEach(() => {
  vi.useRealTimers();
});

const home = () => ({
  label: "HOME",
  deliveryAreaId: gandhiNagar,
  line: "12, 3rd Street",
  landmark: "Near temple",
  note: null,
  isDefault: false,
});

async function saveAddress(browser: Browser, changes: Record<string, unknown> = {}) {
  return browser.call(addAddress, "POST", { ...home(), ...changes });
}

describe("API-020 and API-021: profile (FR-049)", () => {
  it("shows the account with its sign-in methods and no addresses yet", async () => {
    const { status, body, response } = await phone.call(getAccount, "GET");
    expect(status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(accountSchema.parse(body)).toMatchObject({
      name: "Lakshmi Devi",
      mobile: MOBILE,
      email: null,
      signInMethods: ["PASSWORD"],
      hasPassword: true,
      addresses: [],
      policyVersion: 1,
    });
  });

  it("changes the name, and refuses a mobile number (P-53)", async () => {
    const renamed = await phone.call(updateProfile, "PATCH", { name: "Lakshmi S" });
    expect(renamed.status).toBe(200);
    expect(accountSchema.parse(renamed.body).name).toBe("Lakshmi S");
    expect((await CustomerModel.findOne({ mobile: MOBILE }).lean())?.nameLower).toBe("lakshmi s");

    const withMobile = await phone.call(updateProfile, "PATCH", { name: "Lakshmi", mobile: "9000000000" });
    expect(withMobile.status).toBe(400);
    expect((await CustomerModel.findOne({ mobile: MOBILE }).lean())?.name).toBe("Lakshmi S");
  });

  it("needs a signed-in customer", async () => {
    const answer = await new Browser().call(getAccount, "GET");
    expect(answer.status).toBe(401);
    expect(codeOf(answer.body)).toBe("UNAUTHENTICATED");
  });
});

describe("API-022: password (FR-049, FR-050)", () => {
  const change = {
    currentPassword: "murungakkai",
    newPassword: "vendakkai-2027",
    confirmPassword: "vendakkai-2027",
  };

  it("changes it with the current password and logs out the other devices only", async () => {
    const laptop = new Browser();
    await laptop.call(login, "POST", credentials);

    const answer = await phone.call(changePassword, "POST", change);
    expect(answer.status).toBe(200);
    expect(await signedIn(phone)).toBe(true);
    const revoked = await AuthSessionModel.find({ revokeReason: "PASSWORD_CHANGE" }).lean();
    expect(revoked).toHaveLength(1);

    expect((await new Browser().call(login, "POST", credentials)).status).toBe(401);
    const withNew = await new Browser().call(login, "POST", { ...credentials, password: change.newPassword });
    expect(withNew.status).toBe(200);
  });

  it("refuses a wrong current password and counts it", async () => {
    const answer = await phone.call(changePassword, "POST", { ...change, currentPassword: "wrong-one" });
    expect(answer.status).toBe(401);
    expect(codeOf(answer.body)).toBe("INVALID_CREDENTIALS");
    expect((await CustomerModel.findOne({ mobile: MOBILE }).lean())?.failedSignIns).toBe(1);
  });

  it.each([
    ["the mobile number", "9876543210"],
    ["a common password", "password1"],
  ])("refuses %s as the new password (P-47)", async (_case, password) => {
    const answer = await phone.call(changePassword, "POST", {
      ...change,
      newPassword: password,
      confirmPassword: password,
    });
    expect(answer.status).toBe(400);
    expect(Object.keys(errorOf(answer.body).fields ?? {})).toEqual(["newPassword"]);
  });

  it("asks a password account for its current password", async () => {
    const answer = await phone.call(changePassword, "POST", { ...change, currentPassword: null });
    expect(answer.status).toBe(400);
    expect(errorOf(answer.body).fields).toEqual({ currentPassword: "Enter your current password" });
  });

  it("replaces a temporary password from the shop and clears the need to change it", async () => {
    await CustomerModel.updateOne(
      { mobile: MOBILE },
      { mustChangePassword: true, tempPasswordExpiresAt: new Date("2027-01-02T04:30:00Z") },
    );
    const answer = await phone.call(changePassword, "POST", change);
    expect(answer.status).toBe(200);
    const saved = await CustomerModel.findOne({ mobile: MOBILE }).lean();
    expect(saved?.mustChangePassword).toBe(false);
    expect(saved?.tempPasswordExpiresAt).toBeUndefined();
  });

  it("AC-3: a Google-only account sets a password and can then log in with it", async () => {
    await CustomerModel.create({
      mobile: "+919123456780",
      name: "Ravi",
      googleSub: "google-ravi",
      consent: { policyVersion: 1, acceptedAt: new Date() },
    });
    const ravi = new Browser();
    const account = await CustomerModel.findOne({ mobile: "+919123456780" }).orFail();
    // Signed in with Google earlier: a session for this device.
    const headers = new Headers();
    setSessionCookies(headers, "CUSTOMER", await startSession("CUSTOMER", String(account._id), "Chrome"));
    for (const line of headers.getSetCookie()) {
      const [pair = ""] = line.split(";");
      const [name = "", value = ""] = pair.split("=");
      ravi.setCookie(name, value);
    }
    expect((await accountOf(ravi)).hasPassword).toBe(false);

    const set = await ravi.call(changePassword, "POST", {
      currentPassword: null,
      newPassword: "keerai-poriyal",
      confirmPassword: "keerai-poriyal",
    });
    expect(set.status).toBe(200);
    const after = await accountOf(ravi);
    expect(after.signInMethods).toEqual(["PASSWORD", "GOOGLE"]);
    const viaPassword = await new Browser().call(login, "POST", {
      mobile: "91234 56780",
      password: "keerai-poriyal",
    });
    expect(viaPassword.status).toBe(200);
  });
});

describe("API-023: log out of all devices (FR-048 AC-3)", () => {
  it("ends every session, this one included", async () => {
    const laptop = new Browser();
    await laptop.call(login, "POST", credentials);

    const answer = await phone.call(logoutAll, "POST");
    expect(answer.status).toBe(204);
    expect(await AuthSessionModel.countDocuments({ revokedAt: null })).toBe(0);
    expect(phone.cookieNames).toEqual([]);
    // The laptop's 15-minute token still reads, but it can't change anything (ADR-019).
    const fromLaptop = await laptop.call(updateProfile, "PATCH", { name: "Someone" });
    expect(codeOf(fromLaptop.body)).toBe("SESSION_ENDED");
  });
});

describe("API-025 to API-027: saved addresses (FR-049, P-50)", () => {
  it("makes the first address the default and lists its area", async () => {
    const answer = await saveAddress(phone);
    expect(answer.status).toBe(201);
    expect(addressListSchema.parse(answer.body).addresses).toEqual([
      expect.objectContaining({
        label: "HOME",
        line: "12, 3rd Street",
        note: null,
        isDefault: true,
        deliveryArea: { id: gandhiNagar, name: "Gandhi Nagar", active: true },
      }),
    ]);
  });

  it("moves the default to the new one when asked", async () => {
    await saveAddress(phone);
    const answer = await saveAddress(phone, { label: "WORK", deliveryAreaId: kosapalayam, isDefault: true });
    const addresses = addressListSchema.parse(answer.body).addresses;
    expect(addresses.map(({ label, isDefault }) => [label, isDefault])).toEqual([
      ["HOME", false],
      ["WORK", true],
    ]);
  });

  it("AC-1: refuses a 6th address", async () => {
    for (let count = 0; count < 5; count += 1) {
      expect((await saveAddress(phone, { line: `${count + 1}, Main Road` })).status).toBe(201);
    }
    const sixth = await saveAddress(phone);
    expect(sixth.status).toBe(422);
    expect(errorOf(sixth.body)).toMatchObject({
      code: "ADDRESS_LIMIT",
      message: "You can save up to 5 addresses",
    });
  });

  it("uses the checkout field rules (FR-012)", async () => {
    const answer = await saveAddress(phone, { line: "12", landmark: "", deliveryAreaId: "" });
    expect(answer.status).toBe(400);
    expect(errorOf(answer.body).fields).toEqual({
      line: "Please enter your address (at least 5 characters)",
      landmark: "Please add a landmark",
      deliveryAreaId: "Choose your area",
    });
  });

  it("refuses an area the shop no longer delivers to, and shows it on saved addresses", async () => {
    await saveAddress(phone);
    await DeliveryAreaModel.updateOne({ _id: kosapalayam }, { active: false });
    const answer = await saveAddress(phone, { deliveryAreaId: kosapalayam });
    expect(answer.status).toBe(422);
    expect(errorOf(answer.body)).toMatchObject({
      code: "AREA_INACTIVE",
      message: "We no longer deliver to Kosapalayam",
    });

    await DeliveryAreaModel.updateOne({ _id: gandhiNagar }, { active: false });
    const [saved] = (await accountOf(phone)).addresses;
    expect(saved?.deliveryArea).toEqual({ id: gandhiNagar, name: "Gandhi Nagar", active: false });
  });

  it("AC-2: editing an address leaves a placed order's copy unchanged", async () => {
    const saved = addressListSchema.parse((await saveAddress(phone)).body).addresses[0]!;
    const customer = await CustomerModel.findOne({ mobile: MOBILE }).orFail();
    await OrderModel.create(testOrder(customer._id, saved.line));

    const edited = await phone.call(
      editAddress,
      "PATCH",
      { ...home(), line: "7, New Street" },
      { id: saved.id },
    );
    expect(edited.status).toBe(200);
    expect(addressListSchema.parse(edited.body).addresses[0]).toMatchObject({
      line: "7, New Street",
      isDefault: true,
    });
    const order = await OrderModel.findOne().lean();
    expect(order?.addressSnapshot.line).toBe("12, 3rd Street");
  });

  it("deletes an address and passes the default on", async () => {
    await saveAddress(phone);
    const list = addressListSchema.parse((await saveAddress(phone, { label: "WORK" })).body).addresses;
    const answer = await phone.call(removeAddress, "DELETE", undefined, { id: list[0]!.id });
    expect(answer.status).toBe(204);
    const left = (await accountOf(phone)).addresses;
    expect(left.map(({ label, isDefault }) => [label, isDefault])).toEqual([["WORK", true]]);
  });

  it("answers 404 for another customer's address", async () => {
    const saved = addressListSchema.parse((await saveAddress(phone)).body).addresses[0]!;
    const kumar = new Browser();
    await kumar.call(signUp, "POST", { ...details, name: "Kumar", mobile: "91234 56789" });
    const answer = await kumar.call(removeAddress, "DELETE", undefined, { id: saved.id });
    expect(answer.status).toBe(404);
    expect((await accountOf(phone)).addresses).toHaveLength(1);
  });
});

describe("API-024: delete my account (FR-051)", () => {
  it("AC-1: deletes the account and sessions; orders keep only amounts and items", async () => {
    await saveAddress(phone);
    const customer = await CustomerModel.findOne({ mobile: MOBILE }).orFail();
    await OrderModel.create({ ...testOrder(customer._id, "12, 3rd Street"), status: "DELIVERED" });

    const answer = await phone.call(deleteAccount, "DELETE", {
      confirmText: "DELETE",
      password: "murungakkai",
    });
    expect(answer.status).toBe(204);
    expect(phone.cookieNames).toEqual([]);
    expect(await CustomerModel.countDocuments()).toBe(0);
    expect(await AuthSessionModel.countDocuments()).toBe(0);

    const order = await OrderModel.findOne().lean();
    expect(order?.customerId).toBeUndefined();
    expect(order?.customerSnapshot).toEqual({ name: "Removed on request", mobile: "Removed on request" });
    expect(order?.addressSnapshot).toMatchObject({
      line: "Removed on request",
      landmark: "Removed on request",
    });
    expect(order?.totalPaise).toBe(4600);
    expect(order?.personalData?.reason).toBe("REQUEST");
    expect(await AuditLogModel.countDocuments({ action: "DATA_REMOVED" })).toBe(1);
    expect((await new Browser().call(login, "POST", credentials)).status).toBe(401);

    // The same number can sign up again as a new account.
    expect((await new Browser().call(signUp, "POST", details)).status).toBe(201);
  });

  it("AC-2: refuses while an order is out for delivery", async () => {
    const customer = await CustomerModel.findOne({ mobile: MOBILE }).orFail();
    await OrderModel.create({ ...testOrder(customer._id, "12, 3rd Street"), status: "OUT_FOR_DELIVERY" });
    const answer = await phone.call(deleteAccount, "DELETE", {
      confirmText: "DELETE",
      password: "murungakkai",
    });
    expect(answer.status).toBe(422);
    expect(codeOf(answer.body)).toBe("ORDER_IN_PROGRESS");
    expect(await CustomerModel.countDocuments()).toBe(1);
  });

  it("needs the right password and the word DELETE", async () => {
    const wrong = await phone.call(deleteAccount, "DELETE", { confirmText: "DELETE", password: "wrong-one" });
    expect(wrong.status).toBe(401);
    const unconfirmed = await phone.call(deleteAccount, "DELETE", {
      confirmText: "delete",
      password: "murungakkai",
    });
    expect(unconfirmed.status).toBe(400);
    expect(await CustomerModel.countDocuments()).toBe(1);
  });

  it("accepts a fresh Google sign-in for the same account only", async () => {
    const customer = await CustomerModel.findOne({ mobile: MOBILE }).orFail();
    await CustomerModel.updateOne({ _id: customer._id }, { googleSub: "google-1234" });

    const someoneElse = await issueGoogleReauth(new Types.ObjectId().toString());
    const refused = await phone.call(deleteAccount, "DELETE", {
      confirmText: "DELETE",
      reauthToken: someoneElse,
    });
    expect(refused.status).toBe(401);

    const proof = await issueGoogleReauth(String(customer._id));
    const answer = await phone.call(deleteAccount, "DELETE", { confirmText: "DELETE", reauthToken: proof });
    expect(answer.status).toBe(204);
    expect(await CustomerModel.countDocuments()).toBe(0);
  });
});

function testOrder(customerId: Types.ObjectId, line: string) {
  return {
    orderNumber: "270101-0001",
    trackingToken: "a".repeat(22),
    customerId,
    idempotencyKey: randomUUID(),
    customerSnapshot: { name: "Lakshmi Devi", mobile: MOBILE, email: "lakshmi@example.com" },
    addressSnapshot: {
      deliveryAreaId: new Types.ObjectId(gandhiNagar),
      areaName: "Gandhi Nagar",
      line,
      landmark: "Near temple",
      note: "Call first",
    },
    lines: [
      {
        lineNo: 1,
        productId: new Types.ObjectId(),
        variantId: new Types.ObjectId(),
        productName: "Sugar",
        variantLabel: "1 kg",
        kind: "PACK" as const,
        stockUnit: "pack" as const,
        quantity: 1,
        unitPricePaise: 4600,
        amountPaise: 4600,
        source: "MANUAL" as const,
      },
    ],
    subtotalPaise: 4600,
    deliveryChargePaise: 0,
    totalPaise: 4600,
    expectedDelivery: { text: "Today", from: new Date() },
    isFirstOrder: true,
    placedAt: new Date(),
    statusHistory: [{ to: "PLACED" as const, at: new Date(), actor: { type: "CUSTOMER" as const } }],
  };
}
