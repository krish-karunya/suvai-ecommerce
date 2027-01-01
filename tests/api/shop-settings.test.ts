import { Types } from "mongoose";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { POST as login } from "@/../app/api/admin/auth/login/route";
import { DELETE as deleteArea, PATCH as updateArea } from "@/../app/api/admin/delivery-areas/[id]/route";
import { GET as listAreas, POST as addArea } from "@/../app/api/admin/delivery-areas/route";
import { GET as readSettings, PATCH as saveSettings } from "@/../app/api/admin/settings/route";
import { GET as readPage } from "@/../app/api/pages/[slug]/route";
import { GET as readShop } from "@/../app/api/shop/route";
import { hashPassword } from "@/server/auth/passwords";
import { AdminUserModel, AuditLogModel, CustomerModel, ShopSettingsModel } from "@/server/db/models";
import { errorBodySchema } from "@/shared/schemas/error";
import {
  adminSettingsSchema,
  deliveryAreaListSchema,
  deliveryAreaSchema,
  type AdminSettings,
} from "@/shared/schemas/settings";
import { infoPageSchema, publicShopSchema } from "@/shared/shop";

import { Browser, codeOf } from "./browser";
import { setUpTestDatabase } from "./database";
import { initSettings } from "../../scripts/lib/init-settings";

setUpTestDatabase("shop_settings");

const PASSWORD = "sundal-and-murukku";
const passwordHash = await hashPassword(PASSWORD);

let owner: Browser;

const errorOf = (body: unknown) => errorBodySchema.parse(body).error;
const settingsOf = async (): Promise<AdminSettings> =>
  adminSettingsSchema.parse((await owner.call(readSettings, "GET")).body);

beforeEach(async () => {
  // Friday 1 Jan 2027, 10:00 in Arni: an open day.
  vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-01-01T04:30:00Z") });
  await initSettings();
  await AdminUserModel.create({ loginId: "owner", name: "Owner", passwordHash, mustChangePassword: false });
  owner = new Browser();
  await owner.call(login, "POST", { loginId: "owner", password: PASSWORD });
});
afterEach(() => {
  vi.useRealTimers();
});

describe("API-044 and API-045: settings (FR-023 to FR-026)", () => {
  it("shows every setting to an admin only, with the starter policy drafts", async () => {
    expect(codeOf((await new Browser().call(readSettings, "GET")).body)).toBe("UNAUTHENTICATED");

    const settings = await settingsOf();
    expect(settings.version).toBe(0);
    expect(settings.hours.sameDayCutoff).toBe("18:00");
    expect(settings.hours.weeklyHours).toHaveLength(7);
    expect(settings.hours.weeklyHours[0]).toEqual({ day: 0, closed: true, open: null, close: null });
    expect(settings.delivery).toEqual({ chargeMode: "FIXED", fixedChargePaise: 2500 });
    expect(settings.policies.terms).toContain("Draft — to be checked by our CA");
    expect(settings.policies.updatedAt).toEqual({ terms: null, privacy: null, cancellation: null });
  });

  it("saves a half-filled profile, with phone numbers in one form, and logs the sections (DEC-70, DEC-72)", async () => {
    const answer = await owner.call(saveSettings, "PATCH", {
      version: 0,
      profile: {
        displayName: "SUVAI",
        legalName: "",
        address: "12, Gandhi Road, Arni",
        phone: "04173 222333",
        whatsapp: "98765 43210",
        email: "",
      },
    });
    expect(answer.status).toBe(200);
    const saved = adminSettingsSchema.parse(answer.body);
    expect(saved.profile).toEqual({
      displayName: "SUVAI",
      legalName: null,
      address: "12, Gandhi Road, Arni",
      phone: "+914173222333",
      whatsapp: "+919876543210",
      email: null,
    });
    expect(saved.version).toBe(1);

    const entry = await AuditLogModel.findOne({ action: "SETTINGS_UPDATE" }).lean();
    expect(entry?.details).toEqual({ target: "SHOP_SETTINGS", sections: "profile" });
    // No contact details in the log (NFR-008).
    expect(JSON.stringify(entry)).not.toContain("98765");
  });

  it("refuses a WhatsApp landline and puts the message on the field", async () => {
    const answer = await owner.call(saveSettings, "PATCH", {
      version: 0,
      profile: {
        displayName: "SUVAI",
        legalName: null,
        address: null,
        phone: null,
        whatsapp: "04173 222333",
        email: null,
      },
    });
    expect(answer.status).toBe(400);
    expect(errorOf(answer.body).fields).toEqual({ "profile.whatsapp": "Enter a 10-digit mobile number" });
  });

  it("refuses a save made from an older version (API §1.6)", async () => {
    const rules = {
      minOrderPaise: 10_000,
      maxPacksPerVariant: 10,
      firstOrderCapPaise: 0,
      maxOrdersPerMobilePerDay: 0,
    };
    expect((await owner.call(saveSettings, "PATCH", { version: 0, orderRules: rules })).status).toBe(200);
    const stale = await owner.call(saveSettings, "PATCH", {
      version: 0,
      orderRules: { ...rules, minOrderPaise: 0 },
    });
    expect(stale.status).toBe(409);
    expect(codeOf(stale.body)).toBe("CONFLICT");
    expect((await settingsOf()).orderRules.minOrderPaise).toBe(10_000);
  });

  it("keeps order rules in the agreed ranges (DEC-73)", async () => {
    const answer = await owner.call(saveSettings, "PATCH", {
      version: 0,
      orderRules: {
        minOrderPaise: 250_000,
        maxPacksPerVariant: 0,
        firstOrderCapPaise: 50,
        maxOrdersPerMobilePerDay: 21,
      },
    });
    expect(errorOf(answer.body).fields).toEqual({
      "orderRules.minOrderPaise": "Up to ₹2,000",
      "orderRules.maxPacksPerVariant": "At least 1",
      "orderRules.firstOrderCapPaise": "Use whole rupees",
      "orderRules.maxOrdersPerMobilePerDay": "Up to 20",
    });
  });

  it("pauses orders with a message, and the shop says so (FR-024 AC-3)", async () => {
    const { hours } = await settingsOf();
    const withoutMessage = await owner.call(saveSettings, "PATCH", {
      version: 0,
      hours: { ...hours, paused: true, pauseMessage: "" },
    });
    expect(errorOf(withoutMessage.body).fields).toEqual({
      "hours.pauseMessage": "Write the message customers see",
    });

    const paused = await owner.call(saveSettings, "PATCH", {
      version: 0,
      hours: { ...hours, paused: true, pauseMessage: "Closed for Pongal till 16 Jan" },
    });
    expect(paused.status).toBe(200);
    const shop = publicShopSchema.parse((await new Browser().call(readShop, "GET")).body);
    expect(shop.status).toEqual({
      state: "PAUSED",
      message: "Not taking orders · Closed for Pongal till 16 Jan",
      nextOpenAt: null,
    });
  });

  it("refuses closing before opening", async () => {
    const { hours } = await settingsOf();
    const weeklyHours = hours.weeklyHours.map((day) =>
      day.day === 1 ? { ...day, open: "21:00", close: "08:00" } : day,
    );
    const answer = await owner.call(saveSettings, "PATCH", { version: 0, hours: { ...hours, weeklyHours } });
    expect(errorOf(answer.body).fields).toEqual({
      "hours.weeklyHours.1.close": "Closing time must be after opening time",
    });
  });

  it("saves holidays one day each, and refuses a new one in the past (DEC-74)", async () => {
    const holidays = [
      { date: "2027-01-14", note: "Pongal" },
      { date: "2027-01-15", note: "Pongal" },
    ];
    expect((await owner.call(saveSettings, "PATCH", { version: 0, holidays: { holidays } })).status).toBe(
      200,
    );
    expect((await settingsOf()).holidays.holidays).toEqual(holidays);

    const past = await owner.call(saveSettings, "PATCH", {
      version: 1,
      holidays: { holidays: [...holidays, { date: "2026-12-25", note: null }] },
    });
    expect(errorOf(past.body).fields).toEqual({ "holidays.holidays.2.date": "Choose today or a later date" });

    const twice = await owner.call(saveSettings, "PATCH", {
      version: 1,
      holidays: { holidays: [...holidays, { date: "2027-01-14", note: null }] },
    });
    expect(errorOf(twice.body).fields).toEqual({ "holidays.holidays": "Each date can be a holiday once" });
  });

  it("asks customers to accept again only when the Terms or the Privacy policy change (FR-012)", async () => {
    const { policies } = await settingsOf();
    const texts = {
      terms: policies.terms,
      privacy: policies.privacy,
      cancellation: policies.cancellation,
      deliveryInfoIntro: "",
    };
    const unchanged = adminSettingsSchema.parse(
      (await owner.call(saveSettings, "PATCH", { version: 0, policies: texts })).body,
    );
    expect(unchanged.policies.policyVersion).toBe(1);
    expect(unchanged.policies.updatedAt.terms).toBeNull();

    const cancellation = adminSettingsSchema.parse(
      (
        await owner.call(saveSettings, "PATCH", {
          version: 1,
          policies: { ...texts, cancellation: "## Cancelling\n\nCall the shop before it is packed." },
        })
      ).body,
    );
    expect(cancellation.policies.policyVersion).toBe(1);
    expect(cancellation.policies.updatedAt.cancellation).toBe("2027-01-01T04:30:00.000Z");

    const terms = adminSettingsSchema.parse(
      (
        await owner.call(saveSettings, "PATCH", {
          version: 2,
          policies: {
            ...texts,
            cancellation: cancellation.policies.cancellation,
            terms: "## Terms\n\nFinal text.",
          },
        })
      ).body,
    );
    expect(terms.policies.policyVersion).toBe(2);
    expect(publicShopSchema.parse((await new Browser().call(readShop, "GET")).body).policyVersion).toBe(2);
  });

  it("sets and clears the retention period (DEC-33)", async () => {
    const set = await owner.call(saveSettings, "PATCH", { version: 0, retention: { retentionDays: 1095 } });
    expect(adminSettingsSchema.parse(set.body).retention.retentionDays).toBe(1095);
    const cleared = await owner.call(saveSettings, "PATCH", {
      version: 1,
      retention: { retentionDays: null },
    });
    expect(adminSettingsSchema.parse(cleared.body).retention.retentionDays).toBeNull();
    expect((await ShopSettingsModel.findById("shop").lean())?.retentionDays).toBeUndefined();
  });

  it("needs at least one section", async () => {
    expect((await owner.call(saveSettings, "PATCH", { version: 0 })).status).toBe(400);
  });
});

describe("API-046 to API-049: delivery areas (FR-025)", () => {
  const gandhiNagar = { name: "Gandhi Nagar", pincode: "632301", chargePaise: 3000, active: true };

  async function add(input: object = gandhiNagar) {
    const answer = await owner.call(addArea, "POST", input);
    return { ...answer, area: answer.status === 201 ? deliveryAreaSchema.parse(answer.body) : undefined };
  }

  it("adds areas, lists them A–Z and refuses the same name twice", async () => {
    const { status, area } = await add();
    expect(status).toBe(201);
    expect(area).toMatchObject({ ...gandhiNagar, version: 0 });
    await add({ name: "Arni Fort", pincode: "", chargePaise: 2000, active: true });

    const duplicate = await add({ ...gandhiNagar, name: "gandhi nagar " });
    expect(duplicate.status).toBe(409);
    expect(errorOf(duplicate.body)).toMatchObject({
      code: "DUPLICATE",
      fields: { name: "An area with this name already exists" },
    });

    const { items } = deliveryAreaListSchema.parse((await owner.call(listAreas, "GET")).body);
    expect(items.map(({ name, pincode }) => [name, pincode])).toEqual([
      ["Arni Fort", null],
      ["Gandhi Nagar", "632301"],
    ]);
  });

  it("switches an area off, so customers no longer see it (FR-025 AC-3)", async () => {
    const { area } = await add();
    const off = await owner.call(updateArea, "PATCH", { active: false, version: 0 }, { id: area!.id });
    expect(deliveryAreaSchema.parse(off.body)).toMatchObject({ active: false, version: 1 });

    const stale = await owner.call(updateArea, "PATCH", { active: true, version: 0 }, { id: area!.id });
    expect(codeOf(stale.body)).toBe("CONFLICT");

    const shop = publicShopSchema.parse((await new Browser().call(readShop, "GET")).body);
    expect(shop.delivery.areas).toEqual([]);
  });

  it("deletes an unused area, and refuses one a saved address uses", async () => {
    const { area: unused } = await add({ ...gandhiNagar, name: "Sathya Nagar" });
    expect((await owner.call(deleteArea, "DELETE", undefined, { id: unused!.id })).status).toBe(204);

    const { area: used } = await add();
    await CustomerModel.collection.insertOne({
      mobile: "+919876543210",
      addresses: [{ deliveryAreaId: new Types.ObjectId(used!.id) }],
    });
    const refused = await owner.call(deleteArea, "DELETE", undefined, { id: used!.id });
    expect(refused.status).toBe(409);
    expect(errorOf(refused.body)).toMatchObject({
      code: "IN_USE",
      message: "Orders or saved addresses use this area. Switch it off instead",
    });
  });
});

describe("API-001 and API-002: what customers read (FR-020)", () => {
  it("gives the shop's state, hours, areas and the fixed charge", async () => {
    await owner.call(addArea, "POST", {
      name: "Gandhi Nagar",
      pincode: null,
      chargePaise: 3000,
      active: true,
    });
    const shop = publicShopSchema.parse((await new Browser().call(readShop, "GET")).body);
    expect(shop.status.state).toBe("OPEN");
    expect(shop.delivery).toMatchObject({ chargeMode: "FIXED", fixedChargePaise: 2500 });
    expect(shop.delivery.areas.map(({ name, chargePaise }) => [name, chargePaise])).toEqual([
      ["Gandhi Nagar", 2500],
    ]);
    expect(shop.orderRules.cartLineLimit).toBe(50);
  });

  it("shows a policy page as a draft until its Draft line is removed (DEC-71)", async () => {
    const page = infoPageSchema.parse(
      (await new Browser().call(readPage, "GET", undefined, { slug: "terms" })).body,
    );
    expect(page).toMatchObject({ slug: "terms", title: "Terms of use", isDraft: true });
    expect(page.body).not.toContain("Draft — to be checked");
  });

  it("writes the delivery page from the settings (FR-020 AC-2)", async () => {
    await owner.call(addArea, "POST", {
      name: "Kosapalayam",
      pincode: null,
      chargePaise: 4000,
      active: true,
    });
    const page = infoPageSchema.parse(
      (await new Browser().call(readPage, "GET", undefined, { slug: "delivery" })).body,
    );
    expect(page.isDraft).toBe(false);
    expect(page.body).toContain("| Kosapalayam | ₹25 |");
    expect(page.body).toContain("Orders placed before 6 PM");
  });

  it("answers an unknown page with 404", async () => {
    const answer = await new Browser().call(readPage, "GET", undefined, { slug: "refunds" });
    expect(answer.status).toBe(404);
    expect(codeOf(answer.body)).toBe("NOT_FOUND");
  });
});
