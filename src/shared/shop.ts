import { z } from "zod";

import { CHARGE_MODES } from "./enums";

/**
 * What the shop pages and API-001 tell everyone about the shop (FR-001, FR-019, FR-023 to
 * FR-026; docs/06-api.md §3).
 */

export type ShopState = "OPEN" | "CLOSED" | "PAUSED";

export interface ShopStatus {
  state: ShopState;
  /** Ready to show, with the headline first: "Open now · Delivering today till 9 PM". */
  message: string;
}

/** Times are 24-hour "HH:mm" in Asia/Kolkata. Day 0 is Sunday. */
export type DayHours = { day: number; closed: true } | { day: number; open: string; close: string };

const dayHoursSchema = z.union([
  z.strictObject({ day: z.number().int(), closed: z.literal(true) }),
  z.strictObject({ day: z.number().int(), open: z.string(), close: z.string() }),
]);

const profileSchema = z.strictObject({
  displayName: z.string(),
  legalName: z.string().nullable(),
  /** Null until the owner provides it (DD-10, DEC-70). */
  address: z.string().nullable(),
  /** +91 and ten digits. */
  phone: z.string().nullable(),
  whatsapp: z.string().nullable(),
  email: z.string().nullable(),
  /** The logo comes with image uploads (TASK-013, DEC-74); until then the wordmark. */
  logoUrl: z.null(),
});

const complianceSchema = z.strictObject({
  fssaiNumber: z.string().nullable(),
  grievanceOfficer: z.strictObject({
    name: z.string().nullable(),
    designation: z.string().nullable(),
    phone: z.string().nullable(),
    email: z.string().nullable(),
  }),
});

/** API-001. */
export const publicShopSchema = z.strictObject({
  profile: profileSchema,
  compliance: complianceSchema,
  status: z.strictObject({
    state: z.enum(["OPEN", "CLOSED", "PAUSED"]),
    message: z.string(),
    nextOpenAt: z.string().nullable(),
  }),
  hours: z.array(dayHoursSchema),
  delivery: z.strictObject({
    chargeMode: z.enum(CHARGE_MODES),
    fixedChargePaise: z.number().int().nullable(),
    areas: z.array(z.strictObject({ id: z.string(), name: z.string(), chargePaise: z.number().int() })),
  }),
  orderRules: z.strictObject({
    minOrderPaise: z.number().int(),
    maxPacksPerVariant: z.number().int(),
    cartLineLimit: z.number().int(),
  }),
  policyVersion: z.number().int(),
});
export type PublicShop = z.infer<typeof publicShopSchema>;

/** What the browser needs to work out the shop's state for itself (DEC-74). */
export interface OpeningRules {
  hours: DayHours[];
  /** "2027-01-15" in India. */
  holidays: string[];
  sameDayCutoff: string;
  paused: boolean;
  pauseMessage: string | null;
}

/** The shop as every page frame shows it: contact details, hours and the state right now. */
export interface ShopInfo {
  profile: PublicShop["profile"];
  compliance: PublicShop["compliance"];
  hours: DayHours[];
  opening: OpeningRules;
  /** Worked out when the page was made; the browser keeps it up to date. */
  status: ShopStatus;
}

/** A product category as the navigation shows it (API-004). */
export interface CategoryLink {
  name: string;
  slug: string;
}

/** Splits "Open now · Delivering today" into its headline and the rest. */
export function splitStatusMessage(message: string): { headline: string; detail: string | null } {
  const separator = " · ";
  const index = message.indexOf(separator);
  if (index === -1) {
    return { headline: message, detail: null };
  }
  return { headline: message.slice(0, index), detail: message.slice(index + separator.length) };
}

// --- Information pages (API-002, FR-020, C19) -----------------------------------------

export const INFO_PAGES = ["delivery", "cancellation", "terms", "privacy", "about"] as const;
export type InfoPageSlug = (typeof INFO_PAGES)[number];

export const infoPageSchema = z.strictObject({
  slug: z.enum(INFO_PAGES),
  title: z.string(),
  /** Markdown: headings, lists, bold, links and tables; no HTML (DEC-74). */
  body: z.string(),
  updatedAt: z.string(),
  /** Starter text that the CA has not checked yet (DEC-71). */
  isDraft: z.boolean(),
});
export type InfoPage = z.infer<typeof infoPageSchema>;
