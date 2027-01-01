import { describe, expect, it } from "vitest";

import { deliveryCharge, lineAmount, orderTotals, type DeliverySettings } from "@/domain/pricing";

describe("line amount (BR-034)", () => {
  const loose = (pricePaise: number, sellUnit: "kg" | "l" | "piece" = "kg") =>
    ({ kind: "LOOSE", sellUnit, pricePaise }) as const;

  it("multiplies packs, and weighs loose items", () => {
    expect(lineAmount({ kind: "PACK", pricePaise: 11_000 }, 2)).toBe(22_000);
    expect(lineAmount(loose(4000), 750)).toBe(3000);
    expect(lineAmount(loose(9000, "l"), 500)).toBe(4500);
    expect(lineAmount(loose(600, "piece"), 3)).toBe(1800);
  });

  it("FR-039 AC-1: half a kilo less costs the price of 500 g less", () => {
    const potato = loose(3600);
    expect(lineAmount(potato, 1000) - lineAmount(potato, 500)).toBe(1800);
  });

  it("rounds half a paisa up", () => {
    expect(lineAmount(loose(4001), 250)).toBe(1000);
    expect(lineAmount(loose(4002), 250)).toBe(1001);
    expect(lineAmount(loose(4003), 250)).toBe(1001);
    expect(lineAmount(loose(333), 500)).toBe(167);
  });

  it("refuses part of a paisa, and quantities that aren't whole", () => {
    expect(() => lineAmount(loose(10.5), 250)).toThrow(RangeError);
    expect(() => lineAmount(loose(1000), 0.5)).toThrow(RangeError);
    expect(() => lineAmount(loose(1000), -1)).toThrow(RangeError);
  });
});

describe("delivery charge and total (BR-034, BR-035)", () => {
  const settings = (changes: Partial<DeliverySettings>): DeliverySettings => ({
    chargeMode: "FIXED",
    fixedChargePaise: 2500,
    freeDeliveryThresholdPaise: null,
    ...changes,
  });

  it("FR-025 AC-1: fixed mode is ₹25 for any area", () => {
    expect(deliveryCharge(settings({}), 4000, 30_000)).toBe(2500);
  });

  it("FR-025 AC-2: per-area mode is ₹20 for area A and ₹40 for area B", () => {
    const perArea = settings({ chargeMode: "PER_AREA" });
    expect(deliveryCharge(perArea, 2000, 30_000)).toBe(2000);
    expect(deliveryCharge(perArea, 4000, 30_000)).toBe(4000);
  });

  it("FR-013 AC-2: ₹480 with free delivery from ₹500 and a ₹30 area is ₹510", () => {
    const withThreshold = settings({ chargeMode: "PER_AREA", freeDeliveryThresholdPaise: 50_000 });
    const charge = deliveryCharge(withThreshold, 3000, 48_000);
    expect(orderTotals([40_000, 8000], charge)).toEqual({
      subtotalPaise: 48_000,
      deliveryChargePaise: 3000,
      totalPaise: 51_000,
    });
    expect(deliveryCharge(withThreshold, 3000, 50_000)).toBe(0);
  });

  it("DEC-29: without a threshold delivery is never free", () => {
    expect(deliveryCharge(settings({}), 0, 1_00_00_000)).toBe(2500);
  });
});
