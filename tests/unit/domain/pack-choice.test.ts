import { describe, expect, it } from "vitest";

import { canBeBought, choosePack, type PackOption } from "@/domain/pack-choice";
import type { Amount, IngredientUnits } from "@/domain/units";

const MAX_PACKS = 10;
const GRAMS: IngredientUnits = { baseUnit: "g", conversions: [] };

const pack = (
  id: string,
  size: number,
  rupees: number,
  changes: { unit?: "g" | "ml" | "piece" | "bunch" | "packet"; available?: number } = {},
): PackOption => ({ kind: "PACK", id, size, unit: "g", pricePaise: rupees * 100, available: 50, ...changes });

const loose = (
  rupeesPerKg: number,
  changes: Partial<Extract<PackOption, { kind: "LOOSE" }>> = {},
): PackOption => ({
  kind: "LOOSE",
  id: "loose",
  sellUnit: "kg",
  minQty: 250,
  stepQty: 250,
  maxQty: 5000,
  pricePaise: rupeesPerKg * 100,
  available: 20_000,
  ...changes,
});

const choose = (
  need: number | Amount[],
  options: PackOption[],
  units: IngredientUnits = GRAMS,
  maxPacks = MAX_PACKS,
) => choosePack(typeof need === "number" ? [{ quantity: need, unit: "g" }] : need, options, units, maxPacks);

const RICE = [pack("500g", 500, 60), pack("1kg", 1000, 110), pack("5kg", 5000, 500)];

describe("pack choice (BR-024, DEC-67)", () => {
  it("FR-007 AC-1: 650 g of onion in steps of 250 g is 750 g", () => {
    expect(choose(650, [loose(40)])).toEqual({
      variantId: "loose",
      quantity: 750,
      amountPaise: 3000,
      checkQuantity: false,
      belowRequirement: false,
    });
  });

  it("FR-007 AC-2: 500 g of rice is one 500 g pack", () => {
    expect(choose(500, RICE)).toMatchObject({ variantId: "500g", quantity: 1, amountPaise: 6000 });
  });

  it("DEC-67: 1.2 kg of rice is 3 × 500 g, not a 5 kg bag", () => {
    expect(choose(1200, RICE)).toMatchObject({ variantId: "500g", quantity: 3, amountPaise: 18_000 });
  });

  it.each([
    [100, "500g", 1],
    [900, "1kg", 1],
    [1000, "1kg", 1],
    [4600, "5kg", 1],
    // 9 × ₹110 = ₹990 is less than two 5 kg bags for ₹1,000; for 10 kg the bags win.
    [9000, "1kg", 9],
    [10_000, "5kg", 2],
  ])("covers %s g of rice in the cheapest way", (need, variantId, quantity) => {
    expect(choose(need, RICE)).toMatchObject({ variantId, quantity, belowRequirement: false });
  });

  it("takes the fewest items when prices are equal", () => {
    expect(choose(1000, [pack("half", 500, 50), pack("full", 1000, 100)])).toMatchObject({
      variantId: "full",
    });
    expect(choose(1000, [pack("half", 500, 50), loose(100)])).toMatchObject({ variantId: "loose" });
  });

  it("compares loose with packs", () => {
    expect(choose(500, [pack("500g", 500, 60), loose(100)])).toMatchObject({
      variantId: "loose",
      quantity: 500,
    });
  });

  it("skips what is out of stock, and packs of which too few are left", () => {
    expect(choose(500, [pack("500g", 500, 60, { available: 0 }), pack("1kg", 1000, 110)])).toMatchObject({
      variantId: "1kg",
    });
    expect(choose(1200, [pack("500g", 500, 60, { available: 2 }), pack("1kg", 1000, 110)])).toMatchObject({
      variantId: "1kg",
      quantity: 2,
    });
  });

  it("offers as much as possible when nothing covers the need, and says so", () => {
    expect(choose(5000, [pack("100g", 100, 20)])).toMatchObject({ quantity: 10, belowRequirement: true });
    expect(choose(2000, [loose(40, { available: 1100 })])).toMatchObject({
      quantity: 1000,
      belowRequirement: true,
    });
    expect(choose(9000, [loose(40)])).toMatchObject({ quantity: 5000, belowRequirement: true });
  });

  it("starts loose items at their minimum and keeps to their steps", () => {
    expect(choose(40, [loose(40)])).toMatchObject({ quantity: 250 });
    expect(choose(400, [loose(40, { minQty: 100, stepQty: 250, maxQty: 5100 })])).toMatchObject({
      quantity: 600,
    });
  });

  it("returns nothing when nothing can be bought", () => {
    expect(choose(500, [pack("500g", 500, 60, { available: 0 }), loose(40, { available: 200 })])).toBeNull();
    expect(choose(500, [])).toBeNull();
  });
});

describe("pack choice across units", () => {
  const coconut: IngredientUnits = { baseUnit: "g", conversions: [{ fromUnit: "piece", toBase: 400 }] };
  const byPiece = pack("coconut", 1, 35, { unit: "piece" });

  it("turns grams into pieces when the ingredient has a conversion", () => {
    expect(choose(600, [byPiece], coconut)).toMatchObject({ quantity: 2, checkQuantity: false });
  });

  it("adds up mixed amounts when all can be converted", () => {
    const need: Amount[] = [
      { quantity: 300, unit: "g" },
      { quantity: 1, unit: "piece" },
    ];
    expect(choose(need, [byPiece], coconut)).toMatchObject({ quantity: 2 });
  });

  it.each<[string, Amount[]]>([
    ["the product's unit is unknown", [{ quantity: 600, unit: "g" }]],
    [
      "a part can't be converted",
      [
        { quantity: 1, unit: "packet" },
        { quantity: 2, unit: "bunch" },
      ],
    ],
  ])("takes the smallest pack with a check note when %s", (_case, need) => {
    const packets = [pack("big", 3, 50, { unit: "packet" }), pack("small", 1, 20, { unit: "packet" })];
    expect(choose(need, packets)).toMatchObject({ variantId: "small", quantity: 1, checkQuantity: true });
  });

  it("takes the smallest pack for an ingredient to taste, without a note", () => {
    expect(choose([], [loose(20), ...RICE])).toMatchObject({
      variantId: "500g",
      quantity: 1,
      checkQuantity: false,
      belowRequirement: false,
    });
    expect(choose([], [loose(20)])).toMatchObject({ variantId: "loose", quantity: 250, amountPaise: 500 });
  });
});

describe("canBeBought", () => {
  it("needs one pack, or the minimum of a loose item", () => {
    expect(canBeBought(pack("a", 500, 60, { available: 1 }))).toBe(true);
    expect(canBeBought(pack("a", 500, 60, { available: 0 }))).toBe(false);
    expect(canBeBought(loose(40, { available: 250 }))).toBe(true);
    expect(canBeBought(loose(40, { available: 249 }))).toBe(false);
  });
});
