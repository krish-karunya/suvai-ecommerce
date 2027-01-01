import { describe, expect, it } from "vitest";

import { scaleAmount, type ScalingRule } from "@/domain/scaling";
import { convert, roundUp, type Amount, type IngredientUnits, type Unit } from "@/domain/units";

const scale = (quantity: number, unit: Unit, rule: ScalingRule, servings: number, baseServings = 4): Amount =>
  scaleAmount({ quantity, unit }, rule, { servings, baseServings });

describe("scaling (BR-025)", () => {
  it("FR-004 AC-1: 400 g onion for 4 becomes 600 g for 6", () => {
    expect(scale(400, "g", "LINEAR", 6)).toEqual({ quantity: 600, unit: "g" });
  });

  it("FR-004 AC-2: 2 bay leaves with the fixed rule stay 2", () => {
    expect(scale(2, "piece", "FIXED", 8).quantity).toBe(2);
  });

  it("FR-035 AC-2: 3 whole potatoes for 4 become 5 for 6", () => {
    expect(scale(3, "piece", "WHOLE", 6).quantity).toBe(5);
  });

  it("rounds grams and millilitres up, and leaves spoons and pieces as they are", () => {
    expect(scale(50, "g", "LINEAR", 3).quantity).toBe(38);
    expect(scale(25, "ml", "LINEAR", 1).quantity).toBe(7);
    expect(scale(1, "tsp", "LINEAR", 6).quantity).toBe(1.5);
    expect(scale(1, "piece", "LINEAR", 2).quantity).toBe(0.5);
  });

  it("never adds a gram because of computer decimals", () => {
    expect(scale(2.2, "g", "LINEAR", 20, 4).quantity).toBe(11);
    expect(scale(210, "g", "LINEAR", 7, 3).quantity).toBe(490);
    expect(roundUp(0.1 * 3 * 10)).toBe(3);
  });

  it.each([0, 21, 2.5, Number.NaN])("refuses %s servings (P-04)", (servings) => {
    expect(() => scale(1, "g", "LINEAR", servings)).toThrow(RangeError);
  });
});

describe("unit conversion (FR-031)", () => {
  const plain: IngredientUnits = { baseUnit: "ml", conversions: [] };
  const powder: IngredientUnits = { baseUnit: "g", conversions: [{ fromUnit: "tbsp", toBase: 8 }] };
  const onion: IngredientUnits = { baseUnit: "g", conversions: [{ fromUnit: "piece", toBase: 120 }] };

  it.each<[number, Unit, Unit, number]>([
    [1, "l", "ml", 1000],
    [1, "tsp", "ml", 5],
    [1, "tbsp", "ml", 15],
    [1, "cup", "ml", 240],
    [500, "ml", "l", 0.5],
  ])("knows that %s %s in %s is %s", (quantity, from, to, expected) => {
    expect(convert({ quantity, unit: from }, to, plain)).toBe(expected);
  });

  it("uses the ingredient's own conversions, in both directions", () => {
    expect(convert({ quantity: 2, unit: "piece" }, "g", onion)).toBe(240);
    expect(convert({ quantity: 1, unit: "kg" }, "piece", onion)).toBeCloseTo(8.333, 3);
  });

  it("works out a teaspoon from the tablespoon", () => {
    expect(convert({ quantity: 3, unit: "tsp" }, "g", powder)).toBeCloseTo(8);
  });

  it("prefers the exact conversion over the standard one", () => {
    const own: IngredientUnits = { baseUnit: "ml", conversions: [{ fromUnit: "cup", toBase: 200 }] };
    expect(convert({ quantity: 1, unit: "cup" }, "ml", own)).toBe(200);
  });

  it("says so when there is no conversion", () => {
    expect(convert({ quantity: 1, unit: "bunch" }, "g", onion)).toBeNull();
    expect(convert({ quantity: 1, unit: "g" }, "ml", plain)).toBeNull();
  });
});
