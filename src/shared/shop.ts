/**
 * What the shop pages need to know about the shop, in the shape of API-001
 * (docs/06-api.md §3). TASK-011 adds the Zod schema these types then come from.
 */

export type ShopState = "OPEN" | "CLOSED" | "PAUSED";

export interface ShopStatus {
  state: ShopState;
  /** Ready to show, with the headline first: "Open now · Delivering today till 9 PM". */
  message: string;
}

/** Times are 24-hour "HH:mm" in Asia/Kolkata. Day 0 is Sunday. */
export type DayHours = { day: number; closed: true } | { day: number; open: string; close: string };

export interface ShopInfo {
  profile: {
    displayName: string;
    /** Null until the owner provides it (DD-10). */
    address: string | null;
    /** E.164, e.g. +91 followed by ten digits. */
    phone: string | null;
    whatsapp: string | null;
  };
  compliance: {
    fssaiNumber: string | null;
    grievanceOfficer: { designation: string };
  };
  status: ShopStatus;
  hours: DayHours[];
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
