import { shopStatus, type OpeningSettings } from "@/domain/availability";
import { connectToDatabase } from "@/server/db/connect";
import { SHOP_SETTINGS_ID, ShopSettingsModel, type ShopSettings } from "@/server/db/models/shop-settings";
import { AppError } from "@/server/errors";
import { isDraftText, policyText } from "@/server/shop/policy-drafts";
import { indiaDate } from "@/shared/dates";
import type { AdminSettings, SettingsPatch, SettingsSection } from "@/shared/schemas/settings";
import type { DayHours, OpeningRules, ShopInfo } from "@/shared/shop";

import { recordAudit } from "./audit";

import type { HydratedDocument } from "mongoose";

/** The shop's one settings record (database §4.2; FR-020, FR-023 to FR-026, FR-043). */

const SUNDAY = 0;
const DAYS = [0, 1, 2, 3, 4, 5, 6];
/** ₹25. DEC-29: every order pays for delivery, so this must not start at ₹0. */
const STARTING_CHARGE_PAISE = 2500;

/** The starting values of a new shop (database §9.1, P-18), with sample hours to review. */
export function defaultSettings() {
  return {
    weeklyHours: DAYS.map((day) =>
      day === SUNDAY ? { day, closed: true } : { day, closed: false, open: "08:00", close: "21:00" },
    ),
    sameDayCutoff: "18:00",
    fixedChargePaise: STARTING_CHARGE_PAISE,
  };
}

/** Unsaved starting values have no version or times yet. */
export type SettingsRecord = Omit<ShopSettings, "createdAt" | "updatedAt"> & {
  __v?: number;
  createdAt?: Date;
  updatedAt?: Date;
};

/**
 * The saved settings, or the starting values while none are saved, so the shop pages work
 * before `db:init-settings` has run. Nothing is written here.
 */
export async function readSettings(): Promise<SettingsRecord> {
  await connectToDatabase();
  const saved = await ShopSettingsModel.findById(SHOP_SETTINGS_ID).lean<SettingsRecord>();
  return saved ?? new ShopSettingsModel(defaultSettings()).toObject<SettingsRecord>();
}

export function openingSettingsOf(settings: SettingsRecord): OpeningSettings {
  return {
    weeklyHours: settings.weeklyHours,
    holidays: settings.holidays.map(({ date }) => date),
    sameDayCutoff: settings.sameDayCutoff,
    paused: settings.paused,
    pauseMessage: settings.pauseMessage ?? null,
  };
}

export function dayHoursOf(settings: SettingsRecord): DayHours[] {
  return [...settings.weeklyHours]
    .sort((a, b) => a.day - b.day)
    .map(({ day, closed, open, close }) =>
      closed || !open || !close ? { day, closed: true as const } : { day, open, close },
    );
}

/** What every page frame shows (FR-001, FR-019, FR-023, FR-024). */
export function toShopInfo(settings: SettingsRecord, now: Date): ShopInfo {
  const opening: OpeningRules = {
    hours: dayHoursOf(settings),
    holidays: settings.holidays.map(({ date }) => date),
    sameDayCutoff: settings.sameDayCutoff,
    paused: settings.paused,
    pauseMessage: settings.pauseMessage ?? null,
  };
  const { state, message } = shopStatus(now, openingSettingsOf(settings));
  return {
    profile: {
      displayName: settings.displayName,
      legalName: settings.legalName ?? null,
      address: settings.address ?? null,
      phone: settings.phone ?? null,
      whatsapp: settings.whatsapp ?? null,
      email: settings.email ?? null,
      logoUrl: null,
    },
    compliance: {
      fssaiNumber: settings.fssaiNumber ?? null,
      grievanceOfficer: {
        name: settings.grievanceOfficer?.name ?? null,
        designation: settings.grievanceOfficer?.designation ?? null,
        phone: settings.grievanceOfficer?.phone ?? null,
        email: settings.grievanceOfficer?.email ?? null,
      },
    },
    hours: opening.hours,
    opening,
    status: { state, message },
  };
}

/** API-044. Empty policy pages show the starter draft, ready to edit (DEC-71). */
export async function getAdminSettings(): Promise<AdminSettings> {
  return toAdminSettings(await readSettings());
}

export function toAdminSettings(settings: SettingsRecord): AdminSettings {
  const shop = toShopInfo(settings, new Date());
  const updated = settings.policyUpdatedAt;
  return {
    version: settings.__v ?? 0,
    profile: {
      displayName: shop.profile.displayName,
      legalName: shop.profile.legalName,
      address: shop.profile.address,
      phone: shop.profile.phone,
      whatsapp: shop.profile.whatsapp,
      email: shop.profile.email,
    },
    compliance: { ...shop.compliance, gstin: settings.gstin ?? null },
    hours: {
      weeklyHours: [...settings.weeklyHours]
        .sort((a, b) => a.day - b.day)
        .map(({ day, closed, open, close }) => ({ day, closed, open: open ?? null, close: close ?? null })),
      sameDayCutoff: settings.sameDayCutoff,
      paused: settings.paused,
      pauseMessage: settings.pauseMessage ?? null,
    },
    holidays: {
      holidays: [...settings.holidays]
        .sort((a, b) => a.date.localeCompare(b.date))
        .map(({ date, note }) => ({ date, note: note ?? null })),
    },
    orderRules: {
      minOrderPaise: settings.minOrderPaise,
      maxPacksPerVariant: settings.maxPacksPerVariant,
      firstOrderCapPaise: settings.firstOrderCapPaise,
      maxOrdersPerMobilePerDay: settings.maxOrdersPerMobilePerDay,
    },
    delivery: { chargeMode: settings.chargeMode, fixedChargePaise: settings.fixedChargePaise },
    policies: {
      terms: policyText(settings.terms, "terms"),
      privacy: policyText(settings.privacy, "privacy"),
      cancellation: policyText(settings.cancellation, "cancellation"),
      deliveryInfoIntro: settings.deliveryInfoIntro,
      policyVersion: settings.policyVersion,
      updatedAt: {
        terms: updated?.terms?.toISOString() ?? null,
        privacy: updated?.privacy?.toISOString() ?? null,
        cancellation: updated?.cancellation?.toISOString() ?? null,
      },
    },
    retention: { retentionDays: settings.retentionDays ?? null },
    updatedAt: (settings.updatedAt ?? new Date()).toISOString(),
  };
}

interface Editor {
  adminId: string;
  requestId: string;
}

/**
 * API-045: saves one or more sections, if nobody else saved since `version` was read
 * (API §1.6). Changing the Terms or Privacy Policy asks customers to accept them again
 * (FR-012). Every save is logged with the names of the sections (NFR-013).
 */
export async function updateSettings(
  patch: SettingsPatch,
  { adminId, requestId }: Editor,
  now = new Date(),
): Promise<AdminSettings> {
  await connectToDatabase();
  const settings =
    (await ShopSettingsModel.findById(SHOP_SETTINGS_ID)) ?? new ShopSettingsModel(defaultSettings());
  if ((settings.isNew ? 0 : settings.__v) !== patch.version) {
    throw new AppError("CONFLICT", { details: { current: toAdminSettings(settings.toObject()) } });
  }

  const changed: SettingsSection[] = [];
  if (patch.profile) {
    settings.set(nullsToUnset(patch.profile));
    changed.push("profile");
  }
  if (patch.compliance) {
    const { grievanceOfficer, ...rest } = patch.compliance;
    settings.set(nullsToUnset(rest));
    settings.set("grievanceOfficer", nullsToUnset(grievanceOfficer));
    changed.push("compliance");
  }
  if (patch.hours) {
    const { weeklyHours, pauseMessage, ...rest } = patch.hours;
    settings.set({
      ...rest,
      weeklyHours: weeklyHours.map(({ day, closed, open, close }) =>
        closed ? { day, closed } : { day, closed, open, close },
      ),
      pauseMessage: pauseMessage ?? undefined,
    });
    changed.push("hours");
  }
  if (patch.holidays) {
    assertNoPastHolidays(settings, patch.holidays.holidays, indiaDate(now));
    settings.set(
      "holidays",
      patch.holidays.holidays.map(({ date, note }) => (note === null ? { date } : { date, note })),
    );
    changed.push("holidays");
  }
  if (patch.orderRules) {
    settings.set(patch.orderRules);
    changed.push("orderRules");
  }
  if (patch.delivery) {
    settings.set(patch.delivery);
    changed.push("delivery");
  }
  if (patch.policies) {
    applyPolicies(settings, patch.policies, now);
    changed.push("policies");
  }
  if (patch.retention) {
    settings.set("retentionDays", patch.retention.retentionDays ?? undefined);
    changed.push("retention");
  }

  settings.set("updatedBy", adminId);
  // Every save gives a new version, so a second admin's stale save is refused (API §1.6).
  if (!settings.isNew) {
    settings.increment();
  }
  await settings.save();
  await recordAudit({
    actor: { type: "ADMIN", id: adminId },
    action: "SETTINGS_UPDATE",
    // The settings record has no ObjectId, so the sections say what changed.
    details: { target: "SHOP_SETTINGS", sections: changed.join(",") },
    requestId,
  });
  return toAdminSettings(settings.toObject());
}

type SettingsDocument = HydratedDocument<ShopSettings>;

/** A holiday already saved may have passed; a new one may not (DEC-74). */
function assertNoPastHolidays(
  settings: SettingsDocument,
  holidays: readonly { date: string }[],
  today: string,
): void {
  const known = new Set(settings.holidays.map(({ date }) => date));
  const index = holidays.findIndex(({ date }) => date < today && !known.has(date));
  if (index !== -1) {
    throw new AppError("VALIDATION_ERROR", {
      fields: { [`holidays.holidays.${index}.date`]: "Choose today or a later date" },
    });
  }
}

function applyPolicies(
  settings: SettingsDocument,
  policies: NonNullable<SettingsPatch["policies"]>,
  now: Date,
): void {
  const pages = ["terms", "privacy", "cancellation"] as const;
  const before = Object.fromEntries(pages.map((page) => [page, policyText(settings[page], page)]));
  for (const page of pages) {
    if (policies[page] !== before[page]) {
      settings.set(page, policies[page]);
      settings.set(`policyUpdatedAt.${page}`, now);
    }
  }
  // Customers accept the Terms and the Privacy Policy, so a change asks them again (FR-012).
  if (policies.terms !== before.terms || policies.privacy !== before.privacy) {
    settings.policyVersion += 1;
  }
  settings.set("deliveryInfoIntro", policies.deliveryInfoIntro);
}

/** A field cleared in the form is removed from the record. */
function nullsToUnset(fields: Record<string, string | null>): Record<string, string | undefined> {
  return Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, value ?? undefined]));
}

/** Whether each policy page still shows starter text (DEC-71). */
export function policyIsDraft(settings: SettingsRecord, page: "terms" | "privacy" | "cancellation"): boolean {
  return isDraftText(policyText(settings[page], page));
}
