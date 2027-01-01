import { describe, expect, it } from "vitest";

import { cleanName, lowerKey, searchTokensFor, slugify } from "@/shared/text";
import { stockUnitFor, variantLabel, type VariantShape } from "@/shared/variant";

describe("text clean-up (database D-06)", () => {
  it("removes extra spaces and invisible joiners", () => {
    expect(cleanName("  Toor \n Dal\u200C ")).toBe("Toor Dal");
    expect(lowerKey("TOOR Dal")).toBe("toor dal");
  });

  it("makes web addresses from names", () => {
    expect(slugify("Dals & Pulses")).toBe("dals-pulses");
    expect(slugify("Café Purée")).toBe("cafe-puree");
    expect(slugify("தக்காளி சாதம்")).toBe("தக்காளி-சாதம்");
  });

  it("lists each search word once and keeps Tamil vowel signs", () => {
    expect(searchTokensFor(["Tomato Rice", "thakkali sadam", "தக்காளி", "RICE"])).toEqual([
      "tomato",
      "rice",
      "thakkali",
      "sadam",
      "தக்காளி",
    ]);
  });
});

describe("variant names and stock units", () => {
  it.each<[VariantShape, string, string]>([
    [{ kind: "PACK", pack: { size: 500, unit: "g" } }, "500 g", "pack"],
    [{ kind: "PACK", pack: { size: 1000, unit: "g" } }, "1 kg", "pack"],
    [{ kind: "PACK", pack: { size: 1500, unit: "ml" } }, "1.5 l", "pack"],
    [{ kind: "PACK", pack: { size: 1, unit: "bunch" } }, "1 bunch", "pack"],
    [{ kind: "LOOSE", loose: { sellUnit: "kg" } }, "Loose · per kg", "g"],
    [{ kind: "LOOSE", loose: { sellUnit: "l" } }, "Loose · per l", "ml"],
    [{ kind: "LOOSE", loose: { sellUnit: "piece" } }, "Loose · per piece", "piece"],
  ])("%j is %s, counted in %s", (shape, label, unit) => {
    expect(variantLabel(shape)).toBe(label);
    expect(stockUnitFor(shape)).toBe(unit);
  });
});
