import { describe, expect, it } from "vitest";

import { mergeNeeds, type NeededIngredient } from "@/domain/merge";
import type { IngredientUnits, Unit } from "@/domain/units";

const UNITS: Record<string, IngredientUnits> = {
  onion: { baseUnit: "g", conversions: [{ fromUnit: "piece", toBase: 120 }] },
  rice: { baseUnit: "g", conversions: [] },
  oil: { baseUnit: "ml", conversions: [] },
  chilli: { baseUnit: "g", conversions: [] },
  turmeric: { baseUnit: "g", conversions: [{ fromUnit: "tbsp", toBase: 9 }] },
  coriander: { baseUnit: "g", conversions: [] },
  salt: { baseUnit: "g", conversions: [] },
};

function unitsOf(id: string): IngredientUnits {
  const units = UNITS[id];
  if (!units) {
    throw new Error(`No units for ${id}`);
  }
  return units;
}

const need = (
  ingredientId: string,
  planEntryId: string,
  quantity: number | null,
  unit: Unit = "g",
  essential = true,
): NeededIngredient => ({
  ingredientId,
  planEntryId,
  essential,
  amount: quantity === null ? null : { quantity, unit },
});

const merge = (...needed: NeededIngredient[]) => mergeNeeds(needed, unitsOf);

describe("merging (BR-002)", () => {
  it("FR-006 AC-1: onion for three dishes is one line of 650 g with its breakdown", () => {
    expect(
      merge(need("onion", "biryani", 400), need("onion", "raita", 100), need("onion", "kurma", 150)),
    ).toEqual([
      {
        ingredientId: "onion",
        essential: true,
        amounts: [{ quantity: 650, unit: "g" }],
        toTaste: false,
        checkQuantity: false,
        breakdown: [
          { planEntryId: "biryani", amounts: [{ quantity: 400, unit: "g" }] },
          { planEntryId: "raita", amounts: [{ quantity: 100, unit: "g" }] },
          { planEntryId: "kurma", amounts: [{ quantity: 150, unit: "g" }] },
        ],
      },
    ]);
  });

  it("FR-006 AC-2: rice and oil stay separate lines", () => {
    const lines = merge(need("rice", "a", 500), need("oil", "a", 500, "ml"));
    expect(lines.map(({ ingredientId, amounts }) => [ingredientId, amounts])).toEqual([
      ["rice", [{ quantity: 500, unit: "g" }]],
      ["oil", [{ quantity: 500, unit: "ml" }]],
    ]);
  });

  it("FR-006 AC-3: 1 tsp and 1 tbsp are 20 ml, or grams when a conversion exists", () => {
    const [chilli] = merge(need("chilli", "a", 1, "tsp"), need("chilli", "b", 1, "tbsp"));
    expect(chilli).toMatchObject({ amounts: [{ quantity: 20, unit: "ml" }], checkQuantity: true });

    const [turmeric] = merge(need("turmeric", "a", 1, "tsp"), need("turmeric", "b", 1, "tbsp"));
    expect(turmeric).toMatchObject({ amounts: [{ quantity: 12, unit: "g" }], checkQuantity: false });
  });

  it("keeps amounts that can't be joined side by side, base unit first", () => {
    const [line] = merge(need("coriander", "a", 2, "bunch"), need("coriander", "b", 100));
    expect(line).toMatchObject({
      amounts: [
        { quantity: 100, unit: "g" },
        { quantity: 2, unit: "bunch" },
      ],
      checkQuantity: true,
    });
  });

  it("DEC-68: essential and optional needs of one ingredient are two lines", () => {
    const lines = merge(need("coriander", "a", 50), need("coriander", "b", 20, "g", false));
    expect(lines.map(({ essential, amounts }) => [essential, amounts[0]?.quantity])).toEqual([
      [true, 50],
      [false, 20],
    ]);
  });

  it("has no amount for salt to taste, unless another dish gives one", () => {
    expect(merge(need("salt", "a", null), need("salt", "b", null))).toMatchObject([
      { toTaste: true, amounts: [], checkQuantity: false, breakdown: [{ amounts: [] }, { amounts: [] }] },
    ]);
    expect(merge(need("salt", "a", null), need("salt", "b", 5))).toMatchObject([
      { toTaste: false, amounts: [{ quantity: 5, unit: "g" }] },
    ]);
  });

  it("adds an ingredient that one dish uses twice", () => {
    const [line] = merge(need("onion", "a", 1, "piece"), need("onion", "a", 30));
    expect(line?.breakdown).toEqual([{ planEntryId: "a", amounts: [{ quantity: 150, unit: "g" }] }]);
  });

  it("has a breakdown that adds up to the total after rounding, and leaves its input alone", () => {
    const input = ["a", "b", "c"].map((dish) => need("turmeric", dish, 0.5, "tsp"));
    const before = structuredClone(input);
    const [line] = mergeNeeds(input, unitsOf);
    const parts = line?.breakdown.map(({ amounts }) => amounts[0]?.quantity ?? 0) ?? [];
    expect(parts).toEqual([2, 2, 2]);
    expect(line?.amounts).toEqual([{ quantity: 6, unit: "g" }]);
    expect(input).toEqual(before);
  });
});
