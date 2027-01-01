import { describe, expect, it } from "vitest";

import { formatMobile, telHref, whatsappHref } from "@/shared/contact";
import { formatLongDate } from "@/shared/dates";
import { splitStatusMessage } from "@/shared/shop";

describe("splitStatusMessage (FR-001)", () => {
  it("separates the headline from the detail", () => {
    expect(splitStatusMessage("Open now · Delivering today till 9 PM")).toEqual({
      headline: "Open now",
      detail: "Delivering today till 9 PM",
    });
  });

  it("keeps later separators in the detail", () => {
    expect(splitStatusMessage("A · B · C")).toEqual({ headline: "A", detail: "B · C" });
  });

  it("accepts a message without a detail", () => {
    expect(splitStatusMessage("Closed now")).toEqual({ headline: "Closed now", detail: null });
  });
});

describe("contact links (FR-019)", () => {
  const phone = "+910000000000";

  it("formats Indian mobile numbers and leaves others as stored", () => {
    expect(formatMobile(phone)).toBe("+91 00000 00000");
    expect(formatMobile("04173 000000")).toBe("04173 000000");
  });

  it("builds call and WhatsApp links", () => {
    expect(telHref(phone)).toBe("tel:+910000000000");
    expect(whatsappHref(phone)).toBe("https://wa.me/910000000000");
  });
});

describe("formatLongDate (NFR-011)", () => {
  it("uses the date in India, not in UTC", () => {
    expect(formatLongDate(new Date("2026-12-31T20:00:00Z"))).toBe("Friday, 1 January 2027");
  });
});
