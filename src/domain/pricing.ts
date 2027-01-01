import type { CHARGE_MODES, SELL_UNITS } from "@/shared/enums";
import { assertPaise } from "@/shared/money";

/** A loose price is for 1 kg or 1 l, while quantities are in g or ml; pieces are priced one by one. */
const QUANTITY_PER_PRICE: Record<(typeof SELL_UNITS)[number], number> = { kg: 1000, l: 1000, piece: 1 };

export type Priced =
  | { kind: "PACK"; pricePaise: number }
  | { kind: "LOOSE"; sellUnit: keyof typeof QUANTITY_PER_PRICE; pricePaise: number };

/** Price of one line in whole paise; loose amounts are rounded half-up (BR-034). */
export function lineAmount(item: Priced, quantity: number): number {
  assertPaise(item.pricePaise);
  if (!Number.isSafeInteger(quantity) || quantity < 0) {
    throw new RangeError("Quantity must be a whole number of packs, g, ml or pieces");
  }
  const per = item.kind === "PACK" ? 1 : QUANTITY_PER_PRICE[item.sellUnit];
  // Whole numbers all the way: no decimals, so no rounding surprises.
  const amount = Math.floor((2 * item.pricePaise * quantity + per) / (2 * per));
  assertPaise(amount);
  return amount;
}

export interface DeliverySettings {
  chargeMode: (typeof CHARGE_MODES)[number];
  fixedChargePaise: number;
  /** Null in V1: there is no free delivery (DEC-29). */
  freeDeliveryThresholdPaise: number | null;
}

/** One charge for every area, or each area's own (BR-035). */
export function deliveryCharge(
  settings: DeliverySettings,
  areaChargePaise: number,
  subtotalPaise: number,
): number {
  const { chargeMode, fixedChargePaise, freeDeliveryThresholdPaise } = settings;
  if (freeDeliveryThresholdPaise !== null && subtotalPaise >= freeDeliveryThresholdPaise) {
    return 0;
  }
  return chargeMode === "FIXED" ? fixedChargePaise : areaChargePaise;
}

export interface OrderTotals {
  subtotalPaise: number;
  deliveryChargePaise: number;
  totalPaise: number;
}

/** Total = lines + delivery, with no round-off (BR-034). */
export function orderTotals(lineAmountsPaise: readonly number[], deliveryChargePaise: number): OrderTotals {
  const subtotalPaise = lineAmountsPaise.reduce((sum, amount) => sum + amount, 0);
  const totalPaise = subtotalPaise + deliveryChargePaise;
  assertPaise(totalPaise);
  return { subtotalPaise, deliveryChargePaise, totalPaise };
}
