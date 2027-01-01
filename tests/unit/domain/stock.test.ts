import { describe, expect, it } from "vitest";

import {
  availableStock,
  correctCount,
  isLowStock,
  receive,
  release,
  reservationChanges,
  reserve,
  sell,
  writeOff,
  writeOffReserved,
} from "@/domain/stock";

const stock = (onHand: number, reserved = 0) => ({ onHand, reserved });

describe("stock of an order (BR-023)", () => {
  it("FR-014 AC-3: placing an order reserves its quantity", () => {
    expect(reserve(stock(5000, 1000), 2000)).toEqual({
      stock: stock(5000, 3000),
      type: "RESERVED",
      quantity: -2000,
    });
  });

  it("FR-014 AC-2: the second order for the last kilo is refused", () => {
    const first = reserve(stock(1000), 1000);
    expect(first).toMatchObject({ stock: stock(1000, 1000) });
    expect(reserve(stock(1000, 1000), 1000)).toEqual({ problem: "NOT_ENOUGH", available: 0 });
  });

  it("FR-018 AC-1: cancelling releases 2 kg", () => {
    expect(release(stock(5000, 2000), 2000)).toEqual({
      stock: stock(5000),
      type: "RELEASED",
      quantity: 2000,
    });
  });

  it("FR-038 AC-3: delivery sells what was reserved", () => {
    const sold = sell(stock(5000, 2000), 2000);
    expect(sold).toEqual({ stock: stock(3000), type: "SOLD", quantity: -2000 });
    expect(availableStock(sold.stock)).toBe(availableStock(stock(5000, 2000)));
  });

  it("writes off goods of a failed delivery", () => {
    expect(writeOffReserved(stock(10, 3), 3)).toEqual({ stock: stock(7), type: "WRITE_OFF", quantity: -3 });
  });

  it("BR-018: can't release or sell the same reservation twice", () => {
    const { stock: after } = sell(stock(5, 2), 2);
    expect(() => sell(after, 2)).toThrow(RangeError);
    expect(() => release(after, 2)).toThrow(RangeError);
  });
});

describe("stock changes by the admin (FR-029)", () => {
  it("AC-1: 5 kg with 2 kg reserved can't be set to 1 kg", () => {
    expect(correctCount(stock(5000, 2000), 1000)).toEqual({ problem: "BELOW_RESERVED", reserved: 2000 });
    expect(correctCount(stock(5000, 2000), 2000)).toMatchObject({
      stock: stock(2000, 2000),
      quantity: -3000,
    });
  });

  it("AC-2: 10 packs received are added", () => {
    expect(receive(stock(4, 1), 10)).toEqual({ stock: stock(14, 1), type: "RECEIVED", quantity: 10 });
  });

  it("AC-3: 3 available with an alert level of 3 is low", () => {
    expect(isLowStock(stock(5, 2), 3)).toBe(true);
    expect(isLowStock(stock(6, 2), 3)).toBe(false);
  });

  it("writes off only what isn't reserved", () => {
    expect(writeOff(stock(5, 2), 3)).toMatchObject({ stock: stock(2, 2), type: "WRITE_OFF", quantity: -3 });
    expect(writeOff(stock(5, 2), 4)).toEqual({ problem: "BELOW_RESERVED", reserved: 2 });
  });

  it("records nothing when the count was right", () => {
    expect(correctCount(stock(5), 5)).toBeNull();
  });

  it.each([0, -1, 1.5])("refuses the quantity %s", (quantity) => {
    expect(() => receive(stock(5), quantity)).toThrow(RangeError);
    expect(() => reserve(stock(5), quantity)).toThrow(RangeError);
  });
});

describe("order edits (FR-039, BR-036)", () => {
  it("AC-1: 1 kg reduced to 500 g releases 500 g", () => {
    expect(
      reservationChanges([{ variantId: "potato", quantity: 1000 }], [{ variantId: "potato", quantity: 500 }]),
    ).toEqual([{ variantId: "potato", quantity: -500 }]);
  });

  it("releases a replaced item, reserves its substitute and skips unchanged ones", () => {
    const rice = { variantId: "rice", quantity: 1 };
    expect(
      reservationChanges(
        [rice, { variantId: "tomato", quantity: 500 }],
        [{ variantId: "country-tomato", quantity: 500 }, rice],
      ),
    ).toEqual([
      { variantId: "tomato", quantity: -500 },
      { variantId: "country-tomato", quantity: 500 },
    ]);
  });
});
