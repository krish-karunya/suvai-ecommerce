import { convert, roundUp, toStandardUnit, type Amount, type IngredientUnits } from "./units";

/** One ingredient of one planned dish, already scaled (BR-025). `amount` is null for "to taste". */
export interface NeededIngredient {
  ingredientId: string;
  /** Which entry of the meal plan needs it; the same dish at two meals is two entries. */
  planEntryId: string;
  essential: boolean;
  amount: Amount | null;
}

export interface BreakdownEntry {
  planEntryId: string;
  /** Empty when this dish only needs it to taste. */
  amounts: Amount[];
}

export interface GroceryNeed {
  ingredientId: string;
  essential: boolean;
  /** One amount normally; more when some can't be converted ("100 g + 2 pieces"). Base unit first. */
  amounts: Amount[];
  /** Every dish needs it only to taste, so there is no amount. */
  toTaste: boolean;
  /** Some amount could not be converted to the ingredient's base unit. */
  checkQuantity: boolean;
  /** What each dish needs; always adds up to `amounts`. */
  breakdown: BreakdownEntry[];
}

/**
 * Joins the ingredients of all planned dishes into one line each (BR-002), in the order
 * they first appear. An ingredient that is essential in one dish and optional in another
 * gets two lines, so nobody pays for optional items without choosing them (DEC-68).
 */
export function mergeNeeds(
  needed: readonly NeededIngredient[],
  unitsOf: (ingredientId: string) => IngredientUnits,
): GroceryNeed[] {
  const lines = new Map<string, GroceryNeed>();

  for (const { ingredientId, planEntryId, essential, amount } of needed) {
    const key = `${ingredientId}:${essential ? "essential" : "optional"}`;
    let line = lines.get(key);
    if (!line) {
      line = { ingredientId, essential, amounts: [], toTaste: true, checkQuantity: false, breakdown: [] };
      lines.set(key, line);
    }

    let entry = line.breakdown.find((candidate) => candidate.planEntryId === planEntryId);
    if (!entry) {
      entry = { planEntryId, amounts: [] };
      line.breakdown.push(entry);
    }

    if (amount) {
      const { baseUnit } = unitsOf(ingredientId);
      const converted = toCommonUnit(amount, unitsOf(ingredientId));
      addAmount(line.amounts, converted, baseUnit);
      addAmount(entry.amounts, converted, baseUnit);
      line.toTaste = false;
      line.checkQuantity ||= converted.unit !== baseUnit;
    }
  }

  return [...lines.values()];
}

/** In the base unit when there is a conversion, otherwise in plain g, ml, pieces or bunches. */
function toCommonUnit(amount: Amount, units: IngredientUnits): Amount {
  const inBase = convert(amount, units.baseUnit, units);
  const common = inBase === null ? toStandardUnit(amount) : { quantity: inBase, unit: units.baseUnit };
  // Rounded for each dish, so the breakdown adds up to the total the customer sees.
  return common.unit === "g" || common.unit === "ml"
    ? { ...common, quantity: roundUp(common.quantity) }
    : common;
}

function addAmount(amounts: Amount[], added: Amount, baseUnit: string): void {
  const existing = amounts.find(({ unit }) => unit === added.unit);
  if (existing) {
    existing.quantity += added.quantity;
  } else if (added.unit === baseUnit) {
    amounts.unshift({ ...added });
  } else {
    amounts.push({ ...added });
  }
}
