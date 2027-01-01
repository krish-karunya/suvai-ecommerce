import { describe, expect, it } from "vitest";

import { convert } from "@/domain/units";
import type { ALLERGENS } from "@/shared/enums";

import { PRODUCT_CATEGORIES, PRODUCTS } from "../../../scripts/demo/catalogue";
import { DISH_CATEGORIES, DISHES } from "../../../scripts/demo/dishes";
import { INGREDIENTS } from "../../../scripts/demo/ingredients";
import { checkSeedTarget, formatCounts, isRemovalConfirmed } from "../../../scripts/lib/demo-arguments";

const byName = new Map(INGREDIENTS.map((ingredient) => [ingredient.name, ingredient]));

/** Which ingredients bring an allergen into a dish (P-27). Asafoetida powder is mixed with wheat. */
const ALLERGEN_OF: Record<string, (typeof ALLERGENS)[number]> = {
  Rava: "GLUTEN",
  Asafoetida: "GLUTEN",
  Curd: "MILK",
  Ghee: "MILK",
  Paneer: "MILK",
  "Cashew Nuts": "TREE_NUTS",
  "Gingelly Oil": "SESAME",
  "Mustard Seeds": "MUSTARD",
};

describe("demo catalogue (FR-045)", () => {
  it("has about 100 pack sizes and loose items in known categories", () => {
    const variants = PRODUCTS.flatMap((product) => product.variants);
    expect(variants.length).toBeGreaterThanOrEqual(95);
    expect(variants.length).toBeLessThanOrEqual(110);
    expect(new Set(PRODUCTS.map(({ category }) => category))).toEqual(new Set(PRODUCT_CATEGORIES));
  });

  it("gives every product a Tamil name to search by", () => {
    const withoutTamil = PRODUCTS.filter(
      ({ aliases }) => !aliases.some((alias) => /\p{Script=Tamil}/u.test(alias)),
    );
    expect(withoutTamil.map(({ name }) => name)).toEqual([]);
  });

  it("makes no health claims (BR-038)", () => {
    const text = JSON.stringify([PRODUCTS, DISHES]);
    expect(text).not.toMatch(
      /health|nutrit|protein|vitamin|immun|digest|diabet|cholesterol|cure|heal\b|weight loss/i,
    );
  });
});

describe("demo recipes", () => {
  it("has 15 dishes in known categories", () => {
    expect(DISHES).toHaveLength(15);
    for (const { categories } of DISHES) {
      expect(DISH_CATEGORIES).toEqual(expect.arrayContaining(categories));
    }
  });

  it.each(DISHES.map((dish) => [dish.name, dish] as const))("%s is complete", (_name, dish) => {
    const names = dish.lines.map(({ ingredient }) => ingredient);
    expect(new Set(names).size, "each ingredient is listed once").toBe(names.length);

    // Every step uses listed ingredients, and every ingredient is used in a step.
    const used = new Set(dish.steps.flatMap(([, ingredients]) => ingredients));
    expect([...used].sort()).toEqual([...names].sort());

    for (const { ingredient, amount } of dish.lines) {
      const units = byName.get(ingredient);
      expect(units, ingredient).toBeDefined();
      if (amount && units) {
        expect(convert(amount, units.baseUnit, units), `${ingredient} in ${amount.unit}`).not.toBeNull();
      }
    }
  });

  it.each(DISHES.map((dish) => [dish.name, dish] as const))(
    "%s names its allergens (P-27)",
    (_name, dish) => {
      const expected = new Set(dish.lines.flatMap(({ ingredient }) => ALLERGEN_OF[ingredient] ?? []));
      expect([...dish.allergens].sort()).toEqual([...expected].sort());
    },
  );
});

describe("demo commands", () => {
  it("doesn't put demo products in the real shop by accident", () => {
    expect(() => {
      checkSeedTarget("suvai_prod", []);
    }).toThrow("--confirm-prod");
    expect(() => {
      checkSeedTarget("suvai_prod", ["--confirm-prod"]);
      checkSeedTarget("suvai_dev", []);
    }).not.toThrow();
  });

  it("removes only when the connected database is named", () => {
    expect(isRemovalConfirmed("suvai_dev", [])).toBe(false);
    expect(isRemovalConfirmed("suvai_dev", ["--confirm", "suvai_dev"])).toBe(true);
    expect(() => isRemovalConfirmed("suvai_prod", ["--confirm", "suvai_dev"])).toThrow('"suvai_prod"');
    expect(() => isRemovalConfirmed("suvai_dev", ["--confirm"])).toThrow("--confirm suvai_dev");
  });

  it("lists only what exists", () => {
    expect(formatCounts({ products: 2, orders: 0 })).toBe("  products: 2\n");
  });
});
