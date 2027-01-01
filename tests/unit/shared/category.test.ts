import { describe, expect, it } from "vitest";

import {
  categoryFormSchema,
  categoryInputSchema,
  categoryUpdateSchema,
  deleteRefusal,
  itemCountText,
} from "@/shared/schemas/category";

describe("deleting a category (FR-027 AC-1, DEC-77)", () => {
  it("is refused with the PRD's words while active products use it", () => {
    expect(deleteRefusal("PRODUCT", { active: 3, inactive: 1 })).toBe(
      "Move or deactivate its 3 products first",
    );
    expect(deleteRefusal("PRODUCT", { active: 1, inactive: 0 })).toBe(
      "Move or deactivate its 1 product first",
    );
  });

  it("is refused while only inactive products use it, so none is left without a category", () => {
    expect(deleteRefusal("PRODUCT", { active: 0, inactive: 2 })).toBe(
      "Move its 2 inactive products to another category first, or switch the category off",
    );
  });

  it("names dishes for dish categories", () => {
    expect(deleteRefusal("DISH", { active: 4, inactive: 0 })).toBe(
      "Remove it from its 4 published dishes first",
    );
    expect(deleteRefusal("DISH", { active: 0, inactive: 1 })).toBe(
      "Remove it from its 1 unpublished dish first, or switch the category off",
    );
  });

  it("is allowed when nothing uses it", () => {
    expect(deleteRefusal("PRODUCT", { active: 0, inactive: 0 })).toBeNull();
  });
});

describe("item counts on A09", () => {
  it("says how many, and how many are hidden", () => {
    expect(itemCountText("PRODUCT", { active: 36, inactive: 2 })).toBe("38 products · 2 off");
    expect(itemCountText("DISH", { active: 7, inactive: 0 })).toBe("7 dishes");
    expect(itemCountText("DISH", { active: 0, inactive: 1 })).toBe("1 dish · 1 not published");
    expect(itemCountText("PRODUCT", { active: 0, inactive: 0 })).toBe("No products yet");
  });
});

describe("category fields (FR-027)", () => {
  it("trims the name and checks its length", () => {
    expect(categoryFormSchema.parse({ name: "  Fruits ", displayOrder: 7, active: true }).name).toBe(
      "Fruits",
    );
    const short = categoryFormSchema.safeParse({ name: " F ", displayOrder: 0, active: true });
    expect(short.error?.issues[0]?.message).toBe("Enter a name (2–60 characters)");
  });

  it("keeps the display order a whole number from 0", () => {
    const issues = (displayOrder: number) =>
      categoryFormSchema.safeParse({ name: "Fruits", displayOrder, active: true }).error?.issues[0]?.message;
    expect(issues(-1)).toBe("0 or more");
    expect(issues(1.5)).toBe("Use a whole number");
    expect(issues(Number.NaN)).toBe("Enter a number");
  });

  it("takes no image until uploads exist (DEC-76)", () => {
    const base = { type: "PRODUCT", name: "Fruits", displayOrder: 0, active: true };
    expect(categoryInputSchema.safeParse({ ...base, imagePublicId: null }).success).toBe(true);
    expect(categoryInputSchema.safeParse({ ...base, imagePublicId: "suvai/fruits" }).success).toBe(false);
  });

  it("needs a change besides the version, and never changes the type", () => {
    expect(categoryUpdateSchema.safeParse({ version: 0 }).success).toBe(false);
    expect(categoryUpdateSchema.safeParse({ version: 0, active: false }).success).toBe(true);
    expect(categoryUpdateSchema.safeParse({ version: 0, type: "DISH" }).success).toBe(false);
  });
});
