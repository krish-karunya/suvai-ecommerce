import type { PACK_UNITS, SELL_UNITS } from "@/shared/enums";

import { lineAmount } from "./pricing";
import { convert, covers, roundUp, type Amount, type IngredientUnits, type Unit } from "./units";

/** A variant as the pack rule sees it. `available` is in packs, or in g, ml or pieces for loose items. */
export type PackOption = { id: string; pricePaise: number; available: number } & (
  | { kind: "PACK"; size: number; unit: (typeof PACK_UNITS)[number] }
  | {
      kind: "LOOSE";
      sellUnit: (typeof SELL_UNITS)[number];
      minQty: number;
      stepQty: number;
      maxQty: number;
    }
);

export interface PackChoice {
  variantId: string;
  /** Packs, or g, ml or pieces for loose items. */
  quantity: number;
  amountPaise: number;
  /** The need could not be turned into this product's unit: the customer should check. */
  checkQuantity: boolean;
  /** Stock or the order limit allows less than the recipe needs. */
  belowRequirement: boolean;
}

interface Candidate {
  option: PackOption;
  quantity: number;
  amountPaise: number;
  /** Number of things in the bag; a loose weight is one. */
  items: number;
  /** Share of the need that is covered; 1 or more is enough. */
  coverage: number;
}

const LOOSE_UNIT: Record<(typeof SELL_UNITS)[number], Unit> = { kg: "g", l: "ml", piece: "piece" };

function unitOf(option: PackOption): Unit {
  return option.kind === "PACK" ? option.unit : LOOSE_UNIT[option.sellUnit];
}

/** The smallest quantity of this variant that can be bought. */
function smallestQuantity(option: PackOption): number {
  return option.kind === "PACK" ? 1 : option.minQty;
}

/** True when at least the smallest quantity is in stock (BR-023, BR-026). */
export function canBeBought(option: PackOption): boolean {
  return option.available >= smallestQuantity(option);
}

/**
 * Chooses what to put in the list for one ingredient (BR-024 as changed by DEC-67): the
 * cheapest way to cover the need, comparing every pack size and the loose item. On equal
 * prices the one with fewer items wins. Returns null when nothing can be bought.
 *
 * `need` holds the merged amounts; an empty list means "to taste".
 */
export function choosePack(
  need: readonly Amount[],
  options: readonly PackOption[],
  units: IngredientUnits,
  maxPacks: number,
): PackChoice | null {
  const buyable = options.filter(canBeBought);
  if (buyable.length === 0) {
    return null;
  }

  const candidates = buyable.flatMap((option) => candidateFor(option, need, units, maxPacks) ?? []);
  const best = pickBest(candidates);
  if (best) {
    return {
      variantId: best.option.id,
      quantity: best.quantity,
      amountPaise: best.amountPaise,
      checkQuantity: false,
      belowRequirement: best.coverage < 1,
    };
  }

  // To taste, or no conversion to any of the product's units: start with the smallest pack.
  const smallest = smallestOf(buyable);
  const quantity = smallestQuantity(smallest);
  return {
    variantId: smallest.id,
    quantity,
    amountPaise: lineAmount(smallest, quantity),
    checkQuantity: need.length > 0,
    belowRequirement: false,
  };
}

/** The quantity of one variant that covers the need, or as much as stock and limits allow. */
function candidateFor(
  option: PackOption,
  need: readonly Amount[],
  units: IngredientUnits,
  maxPacks: number,
): Candidate | null {
  const required = totalIn(unitOf(option), need, units);
  if (required === null) {
    return null;
  }

  let quantity: number;
  let covered: number;
  if (option.kind === "PACK") {
    quantity = Math.min(Math.max(1, roundUp(required / option.size)), maxPacks, option.available);
    covered = quantity * option.size;
  } else {
    quantity = looseQuantityFor(required, option);
    covered = quantity;
  }

  return {
    option,
    quantity,
    amountPaise: lineAmount(option, quantity),
    items: option.kind === "PACK" ? quantity : 1,
    coverage: covers(covered, required) ? 1 : covered / required,
  };
}

/** Rounded up to the next step, never below the minimum nor above the maximum or the stock. */
function looseQuantityFor(
  required: number,
  { minQty, stepQty, maxQty, available }: Extract<PackOption, { kind: "LOOSE" }>,
): number {
  const wanted = minQty + Math.max(0, roundUp((required - minQty) / stepQty)) * stepQty;
  const limit = Math.min(maxQty, available);
  const highest = minQty + Math.floor((limit - minQty) / stepQty) * stepQty;
  return Math.min(wanted, highest);
}

/** The whole need in one unit, or null when there is none or a part of it can't be converted. */
function totalIn(unit: Unit, need: readonly Amount[], units: IngredientUnits): number | null {
  if (need.length === 0) {
    return null;
  }
  let total = 0;
  for (const amount of need) {
    const converted = convert(amount, unit, units);
    if (converted === null) {
      return null;
    }
    total += converted;
  }
  return total;
}

/** Full cover first (or the most cover), then the lowest price, then the fewest items. */
function pickBest(candidates: readonly Candidate[]): Candidate | undefined {
  return [...candidates].sort(
    (a, b) => b.coverage - a.coverage || a.amountPaise - b.amountPaise || a.items - b.items,
  )[0];
}

/** Packs before loose; the smallest size of each unit, and the cheapest of those. */
function smallestOf(options: readonly PackOption[]): PackOption {
  const packs = options.filter((option) => option.kind === "PACK");
  const smallestPacks = packs.filter((pack) =>
    packs.every((other) => other.unit !== pack.unit || other.size >= pack.size),
  );
  const pool = smallestPacks.length > 0 ? smallestPacks : options;
  return pool.reduce((cheapest, option) => (option.pricePaise < cheapest.pricePaise ? option : cheapest));
}
