import { shopStatus } from "@/domain/availability";
import { listActiveAreas } from "@/server/services/delivery-areas";
import { openingSettingsOf, policyIsDraft, readSettings, toShopInfo } from "@/server/services/shop-settings";
import { formatMobile } from "@/shared/contact";
import { indiaDate } from "@/shared/dates";
import { formatRupees } from "@/shared/money";
import type { InfoPage, InfoPageSlug, PublicShop } from "@/shared/shop";
import { formatTime, formatWeeklyHours } from "@/shared/shop-hours";

import { DRAFT_MARKER, POLICY_TITLES, policyText } from "./policy-drafts";

/** P-08. */
export const CART_LINE_LIMIT = 50;

/** API-001: everything the shop pages need about the shop, in one call. */
export async function getPublicShop(now = new Date()): Promise<PublicShop> {
  const [settings, areas] = await Promise.all([readSettings(), listActiveAreas()]);
  const shop = toShopInfo(settings, now);
  const { nextOpenAt } = shopStatus(now, openingSettingsOf(settings));
  const fixed = settings.chargeMode === "FIXED";
  return {
    profile: shop.profile,
    compliance: shop.compliance,
    status: { ...shop.status, nextOpenAt: nextOpenAt?.toISOString() ?? null },
    hours: shop.hours,
    delivery: {
      chargeMode: settings.chargeMode,
      fixedChargePaise: fixed ? settings.fixedChargePaise : null,
      areas: areas.map((area) => ({
        ...area,
        chargePaise: fixed ? settings.fixedChargePaise : area.chargePaise,
      })),
    },
    orderRules: {
      minOrderPaise: settings.minOrderPaise,
      maxPacksPerVariant: settings.maxPacksPerVariant,
      cartLineLimit: CART_LINE_LIMIT,
    },
    policyVersion: settings.policyVersion,
  };
}

const TITLES: Record<InfoPageSlug, string> = {
  delivery: "Delivery information",
  cancellation: POLICY_TITLES.cancellation,
  terms: POLICY_TITLES.terms,
  privacy: POLICY_TITLES.privacy,
  about: "About SUVAI",
};

/**
 * API-002 (FR-020). The policy pages are the admin's text; Delivery information and About
 * are written from the live settings, so they change with them (FR-020 AC-2).
 */
export async function getInfoPage(slug: InfoPageSlug, now = new Date()): Promise<InfoPage> {
  const settings = await readSettings();
  const changedAt = (settings.updatedAt ?? now).toISOString();

  if (slug === "terms" || slug === "privacy" || slug === "cancellation") {
    return {
      slug,
      title: TITLES[slug],
      // The draft line becomes `isDraft`, which the page shows as a notice.
      body: policyText(settings[slug], slug).replace(DRAFT_MARKER, "").trim(),
      updatedAt: (settings.policyUpdatedAt?.[slug] ?? settings.createdAt ?? now).toISOString(),
      isDraft: policyIsDraft(settings, slug),
    };
  }

  const shop = toShopInfo(settings, now);
  const contact = contactSection(shop);
  if (slug === "about") {
    const lines = [
      `${escape(shop.profile.displayName)} is the online shop of ${escape(shop.profile.legalName ?? "[LEGAL NAME]")}, a family grocery shop in Arni, Tamil Nadu. Pick a dish and the number of servings, and we pack the groceries for it.`,
      contact,
    ];
    return { slug, title: TITLES.about, body: lines.join("\n\n"), updatedAt: changedAt, isDraft: false };
  }

  const areas = await listActiveAreas();
  const fixed = settings.chargeMode === "FIXED";
  const upcoming = settings.holidays
    .filter(({ date }) => date >= indiaDate(now))
    .sort((a, b) => a.date.localeCompare(b.date));
  const body = [
    "## Where we deliver",
    settings.deliveryInfoIntro.trim() ||
      "We deliver in these areas of Arni. Other areas are not covered yet — call the shop to ask.",
    areas.length === 0
      ? "We're not delivering to any area right now. Please call the shop."
      : [
          "| Area | Delivery charge |",
          "|---|---|",
          ...areas.map(
            ({ name, chargePaise }) =>
              `| ${escape(name)} | ${formatRupees(fixed ? settings.fixedChargePaise : chargePaise)} |`,
          ),
        ].join("\n"),
    "## When we deliver",
    `Orders placed before ${formatTime(settings.sameDayCutoff)} on an open day are delivered the same day. Later orders, and orders placed while the shop is closed, are delivered from the next opening time.`,
    "## Shop hours",
    [
      formatWeeklyHours(shop.hours),
      ...upcoming.map(({ date, note }) => `- Closed on ${longDate(date)}${note ? ` (${escape(note)})` : ""}`),
    ].join("\n\n"),
    "## Payment",
    "Pay on delivery — cash or UPI at the door. We do not take card or online payments.",
    contact,
  ];
  return { slug, title: TITLES.delivery, body: body.join("\n\n"), updatedAt: changedAt, isDraft: false };
}

function contactSection(shop: ReturnType<typeof toShopInfo>): string {
  const { profile, compliance } = shop;
  const officer = compliance.grievanceOfficer;
  const lines = [
    `Phone: ${profile.phone ? formatMobile(profile.phone) : "[SHOP PHONE]"}`,
    `WhatsApp: ${profile.whatsapp ? formatMobile(profile.whatsapp) : "[SHOP WHATSAPP]"}`,
    ...(profile.email ? [`Email: ${escape(profile.email)}`] : []),
    `Address: ${escape(profile.address ?? "[SHOP ADDRESS], Arni, Tamil Nadu")}`,
    `Grievance officer: ${escape([officer.name, officer.designation].filter(Boolean).join(", ") || "Owner")}${officer.phone ? ` · ${formatMobile(officer.phone)}` : ""}${officer.email ? ` · ${escape(officer.email)}` : ""}`,
    `FSSAI licence no. ${compliance.fssaiNumber ?? "[NUMBER]"}`,
  ];
  return ["## Contact", lines.map((line) => `- ${line}`).join("\n")].join("\n\n");
}

const longDateFormat = new Intl.DateTimeFormat("en-IN", {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

function longDate(date: string): string {
  return longDateFormat.format(new Date(`${date}T00:00:00Z`));
}

/** Settings text goes into Markdown as plain words, never as formatting. */
function escape(text: string): string {
  return text.replace(/[\\`*_{}[\]()#+!|<>~-]/g, (character) => `\\${character}`);
}
