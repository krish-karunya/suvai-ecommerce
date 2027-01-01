import type { CONVERSION_UNITS, INGREDIENT_BASE_UNITS, PACK_UNITS, RECIPE_UNITS } from "@/shared/enums";

export type Unit = (typeof RECIPE_UNITS)[number] | (typeof PACK_UNITS)[number];
export type BaseUnit = (typeof INGREDIENT_BASE_UNITS)[number];

export interface Amount {
  quantity: number;
  unit: Unit;
}

/** One of an ingredient's own conversions, e.g. 1 tbsp = 8 g (FR-031). */
export interface Conversion {
  fromUnit: (typeof CONVERSION_UNITS)[number];
  toBase: number;
}

/** What is needed to convert amounts of one ingredient. */
export interface IngredientUnits {
  baseUnit: BaseUnit;
  conversions: readonly Conversion[];
}

/** The standard conversions (FR-031). Units of one group convert freely into each other. */
const STANDARD: Record<Unit, { group: Unit; factor: number }> = {
  g: { group: "g", factor: 1 },
  kg: { group: "g", factor: 1000 },
  ml: { group: "ml", factor: 1 },
  l: { group: "ml", factor: 1000 },
  tsp: { group: "ml", factor: 5 },
  tbsp: { group: "ml", factor: 15 },
  cup: { group: "ml", factor: 240 },
  piece: { group: "piece", factor: 1 },
  bunch: { group: "bunch", factor: 1 },
  packet: { group: "packet", factor: 1 },
};

/** Far below any real quantity, far above the rounding noise of computer decimals. */
const NOISE = 1e-9;

/** Rounds up to a whole number, without turning 600.0000000001 into 601. */
export function roundUp(value: number): number {
  return Math.ceil(value - NOISE);
}

/** True when `amount` is at least `needed`, ignoring the same rounding noise. */
export function covers(amount: number, needed: number): boolean {
  return amount >= needed - NOISE;
}

/** The amount in the plain unit of its group: 1 tbsp → 15 ml, 2 kg → 2000 g. */
export function toStandardUnit({ quantity, unit }: Amount): Amount {
  const { group, factor } = STANDARD[unit];
  return { quantity: quantity * factor, unit: group };
}

/** How many base units one `unit` of this ingredient is, or null when nobody has said. */
function baseUnitsPer(unit: Unit, { baseUnit, conversions }: IngredientUnits): number | null {
  const from = STANDARD[unit];
  // The ingredient's own conversion for exactly this unit always wins.
  const own = conversions.find(({ fromUnit }) => fromUnit === unit);
  if (own && unit !== baseUnit) {
    return own.toBase;
  }
  const base = STANDARD[baseUnit];
  if (from.group === base.group) {
    return from.factor / base.factor;
  }
  // "1 tbsp = 8 g" also tells what a teaspoon weighs.
  const related = conversions.find(({ fromUnit }) => STANDARD[fromUnit].group === from.group);
  return related ? (related.toBase * from.factor) / STANDARD[related.fromUnit].factor : null;
}

/** Converts an amount of one ingredient, or returns null when there is no conversion. */
export function convert(amount: Amount, to: Unit, units: IngredientUnits): number | null {
  const from = STANDARD[amount.unit];
  const target = STANDARD[to];
  if (amount.unit === to) {
    return amount.quantity;
  }
  const perFrom = baseUnitsPer(amount.unit, units);
  const perTo = baseUnitsPer(to, units);
  if (perFrom !== null && perTo !== null) {
    return (amount.quantity * perFrom) / perTo;
  }
  return from.group === target.group ? (amount.quantity * from.factor) / target.factor : null;
}
