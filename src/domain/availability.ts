import type { ShopStatus } from "@/shared/shop";
import { formatTime } from "@/shared/shop-hours";

// --- Dishes (BR-026) ------------------------------------------------------------------

export interface EssentialIngredient {
  ingredientId: string;
  mapping: {
    active: boolean;
    primaryProductId: string | null;
    alternativeProductIds: readonly string[];
  };
}

/** True when the shop can supply the product now: it is active and has a variant to buy. */
type CanSupply = (productId: string) => boolean;

/**
 * Essential ingredients that no mapped product can supply today. The dish is available
 * when the list is empty. Optional ingredients never matter here (DEC-20).
 */
export function missingIngredients(
  essentials: readonly EssentialIngredient[],
  canSupply: CanSupply,
): string[] {
  return essentials
    .filter(({ mapping }) => {
      const productIds = [mapping.primaryProductId, ...mapping.alternativeProductIds];
      return !(mapping.active && productIds.some((id) => id !== null && canSupply(id)));
    })
    .map(({ ingredientId }) => ingredientId);
}

/** Essential ingredients without an active primary product: the dish can't be published (FR-036 AC-3). */
export function unmappedIngredients(
  essentials: readonly EssentialIngredient[],
  isProductActive: (productId: string) => boolean,
): string[] {
  return essentials
    .filter(({ mapping }) => {
      const { active, primaryProductId } = mapping;
      return !(active && primaryProductId !== null && isProductActive(primaryProductId));
    })
    .map(({ ingredientId }) => ingredientId);
}

// --- Opening hours and expected delivery (BR-027) -------------------------------------

export interface OpeningDay {
  day: number;
  closed: boolean;
  open?: string | null;
  close?: string | null;
}

export interface OpeningSettings {
  weeklyHours: readonly OpeningDay[];
  /** Calendar dates, "2027-01-15". */
  holidays: readonly string[];
  /** "18:00": orders from then on are delivered on the next opening day. */
  sameDayCutoff: string;
  paused: boolean;
  pauseMessage?: string | null;
}

export interface ExpectedDelivery {
  /** "Today", "Today from 8 AM" or "Monday, 4 Jan from 8 AM" (FR-013). */
  text: string;
  from: Date;
}

const INDIA_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
/** Far enough for any holiday list; a shop closed longer than this should use Pause. */
const DAYS_TO_SEARCH = 60;

/** India has one time zone and no summer time, so a fixed offset is exact (NFR-011). */
interface IndiaTime {
  date: string;
  day: number;
  time: string;
}

function inIndia(moment: Date): IndiaTime {
  const shifted = new Date(moment.getTime() + INDIA_OFFSET_MS);
  const iso = shifted.toISOString();
  return { date: iso.slice(0, 10), day: shifted.getUTCDay(), time: iso.slice(11, 16) };
}

function indiaMoment(date: string, time: string): Date {
  return new Date(`${date}T${time}:00+05:30`);
}

/** Opening and closing time of that day, or null when the shop stays closed. */
function hoursOn(
  { date, day }: IndiaTime,
  settings: OpeningSettings,
): { open: string; close: string } | null {
  const hours = settings.weeklyHours.find((entry) => entry.day === day);
  if (!hours || hours.closed || !hours.open || !hours.close || settings.holidays.includes(date)) {
    return null;
  }
  return { open: hours.open, close: hours.close };
}

interface Opening {
  opensAt: Date;
  daysAhead: number;
  time: string;
}

/** The next time the shop opens after `now`, looking from `firstDay` days ahead. */
function nextOpening(now: Date, settings: OpeningSettings, firstDay: 0 | 1): Opening | null {
  for (let daysAhead = firstDay; daysAhead <= DAYS_TO_SEARCH; daysAhead += 1) {
    const day = inIndia(new Date(now.getTime() + daysAhead * DAY_MS));
    const hours = hoursOn(day, settings);
    if (hours) {
      const opensAt = indiaMoment(day.date, hours.open);
      if (opensAt > now) {
        return { opensAt, daysAhead, time: hours.open };
      }
    }
  }
  return null;
}

/** Times as "HH:mm" compare correctly as text. */
function closingTimeIfOpen(now: Date, settings: OpeningSettings): string | null {
  const today = inIndia(now);
  const hours = hoursOn(today, settings);
  return hours && today.time >= hours.open && today.time < hours.close ? hours.close : null;
}

/**
 * When an order placed now is delivered (BR-027): today while the shop is open and before
 * the cut-off, otherwise from the next opening. Null when the shop takes no orders, or has
 * no opening day ahead.
 */
export function expectedDelivery(now: Date, settings: OpeningSettings): ExpectedDelivery | null {
  if (settings.paused) {
    return null;
  }
  const open = closingTimeIfOpen(now, settings) !== null;
  if (open && inIndia(now).time < settings.sameDayCutoff) {
    return { text: "Today", from: now };
  }
  const next = nextOpening(now, settings, open ? 1 : 0);
  if (!next) {
    return null;
  }
  // Saved with the order and read on later days, so it names the date, never "tomorrow".
  const day = next.daysAhead === 0 ? "Today" : longDay.format(next.opensAt);
  return { text: `${day} from ${formatTime(next.time)}`, from: next.opensAt };
}

const longDay = new Intl.DateTimeFormat("en-IN", {
  weekday: "long",
  day: "numeric",
  month: "short",
  timeZone: "Asia/Kolkata",
});

/** The shop's state for the banner on every page (FR-001, FR-024). */
export function shopStatus(now: Date, settings: OpeningSettings): ShopStatus & { nextOpenAt: Date | null } {
  if (settings.paused) {
    const message = ["Not taking orders", settings.pauseMessage].filter(Boolean).join(" · ");
    return { state: "PAUSED", message, nextOpenAt: null };
  }

  const closesAt = closingTimeIfOpen(now, settings);
  const next = nextOpening(now, settings, closesAt === null ? 0 : 1);
  const later = next
    ? `Orders placed now will be delivered from ${bannerDay(next)}, ${formatTime(next.time)}`
    : null;

  if (closesAt === null) {
    const message = ["Closed now", later].filter(Boolean).join(" · ");
    return { state: "CLOSED", message, nextOpenAt: next?.opensAt ?? null };
  }
  const beforeCutoff = inIndia(now).time < settings.sameDayCutoff;
  const detail = beforeCutoff ? `Delivering today till ${formatTime(closesAt)}` : later;
  return {
    state: "OPEN",
    message: ["Open now", detail].filter(Boolean).join(" · "),
    nextOpenAt: next?.opensAt ?? null,
  };
}

/** In the middle of a sentence: "today", "tomorrow", "Monday, 4 Jan". */
function bannerDay({ opensAt, daysAhead }: Opening): string {
  return ["today", "tomorrow"][daysAhead] ?? longDay.format(opensAt);
}
