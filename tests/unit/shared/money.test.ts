import { describe, expect, it } from "vitest";

import { assertPaise, formatRupees } from "@/shared/money";

describe("formatRupees (BR-034, NFR-011)", () => {
  it("shows whole rupees without decimals", () => {
    expect(formatRupees(48000)).toBe("₹480");
    expect(formatRupees(0)).toBe("₹0");
  });

  it("shows two decimals when there are paise", () => {
    expect(formatRupees(4550)).toBe("₹45.50");
    expect(formatRupees(1)).toBe("₹0.01");
  });

  it("uses Indian digit grouping", () => {
    expect(formatRupees(10_000_000)).toBe("₹1,00,000");
  });

  it("formats negative amounts", () => {
    expect(formatRupees(-3000)).toBe("-₹30");
  });

  it("rejects values that are not whole paise", () => {
    expect(() => formatRupees(12.5)).toThrow(RangeError);
    expect(() => formatRupees(Number.NaN)).toThrow(RangeError);
    expect(() => formatRupees(Number.MAX_SAFE_INTEGER + 1)).toThrow(RangeError);
  });
});

describe("assertPaise", () => {
  it("accepts safe integers", () => {
    expect(() => {
      assertPaise(14500);
    }).not.toThrow();
  });
});
