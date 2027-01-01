import type { PACK_UNITS, SELL_UNITS, STOCK_UNITS } from "./enums";

type PackUnit = (typeof PACK_UNITS)[number];
type SellUnit = (typeof SELL_UNITS)[number];
type StockUnit = (typeof STOCK_UNITS)[number];

export type VariantShape =
  { kind: "PACK"; pack: { size: number; unit: PackUnit } } | { kind: "LOOSE"; loose: { sellUnit: SellUnit } };

const PER_LARGE_UNIT = 1000;
const LARGE_UNIT: Partial<Record<PackUnit, string>> = { g: "kg", ml: "l" };

const LOOSE_STOCK_UNIT: Record<SellUnit, StockUnit> = { kg: "g", l: "ml", piece: "piece" };

/** Name of a pack size or loose item: "500 g", "1 kg", "1 bunch", "Loose · per kg". */
export function variantLabel(variant: VariantShape): string {
  if (variant.kind === "LOOSE") {
    return `Loose · per ${variant.loose.sellUnit}`;
  }
  const { size, unit } = variant.pack;
  const largeUnit = LARGE_UNIT[unit];
  return largeUnit !== undefined && size >= PER_LARGE_UNIT
    ? `${size / PER_LARGE_UNIT} ${largeUnit}`
    : `${size} ${unit}`;
}

/** Stock is counted in packs, or in g, ml or pieces for loose items (BR-023). */
export function stockUnitFor(variant: VariantShape): StockUnit {
  return variant.kind === "PACK" ? "pack" : LOOSE_STOCK_UNIT[variant.loose.sellUnit];
}
