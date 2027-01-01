import type { STOCK_MOVEMENT_TYPES } from "@/shared/enums";

export interface Stock {
  onHand: number;
  reserved: number;
}

export type StockMovementType = (typeof STOCK_MOVEMENT_TYPES)[number];

/** One line of the stock ledger (database §2.4). */
export interface StockChange {
  stock: Stock;
  type: StockMovementType;
  /**
   * Signed effect: on what customers can buy for RESERVED (−) and RELEASED (+), and on
   * the count on the shelf for all others.
   */
  quantity: number;
}

export type StockProblem =
  /** More than can be taken now. */
  | { problem: "NOT_ENOUGH"; available: number }
  /** The shelf count can't go below what open orders hold (FR-029 AC-1). */
  | { problem: "BELOW_RESERVED"; reserved: number };

export type StockResult = StockChange | StockProblem;

/** What customers can still buy (BR-023). */
export function availableStock({ onHand, reserved }: Stock): number {
  return onHand - reserved;
}

/** At or below the alert level (FR-029 AC-3). */
export function isLowStock(stock: Stock, threshold: number): boolean {
  return availableStock(stock) <= threshold;
}

/** An order was placed: set the quantity aside. */
export function reserve(stock: Stock, quantity: number): StockResult {
  assertQuantity(quantity);
  const available = availableStock(stock);
  if (quantity > available) {
    return { problem: "NOT_ENOUGH", available };
  }
  return { stock: { ...stock, reserved: stock.reserved + quantity }, type: "RESERVED", quantity: -quantity };
}

/** The order will not be delivered: customers can buy the quantity again. */
export function release(stock: Stock, quantity: number): StockChange {
  assertReserved(stock, quantity);
  return { stock: { ...stock, reserved: stock.reserved - quantity }, type: "RELEASED", quantity };
}

/** The order was delivered: the goods leave the shelf and the reservation ends. */
export function sell(stock: Stock, quantity: number): StockChange {
  return takeReserved(stock, quantity, "SOLD");
}

/** Goods of a failed delivery that can't be sold again, e.g. wilted greens (BR-023). */
export function writeOffReserved(stock: Stock, quantity: number): StockChange {
  return takeReserved(stock, quantity, "WRITE_OFF");
}

function takeReserved(stock: Stock, quantity: number, type: "SOLD" | "WRITE_OFF"): StockChange {
  assertReserved(stock, quantity);
  return {
    stock: { onHand: stock.onHand - quantity, reserved: stock.reserved - quantity },
    type,
    quantity: -quantity,
  };
}

/** New goods arrived. */
export function receive(stock: Stock, quantity: number): StockChange {
  assertQuantity(quantity);
  return { stock: { ...stock, onHand: stock.onHand + quantity }, type: "RECEIVED", quantity };
}

/** Damaged or expired goods leave the shelf. Goods held for open orders stay. */
export function writeOff(stock: Stock, quantity: number): StockResult {
  assertQuantity(quantity);
  if (quantity > availableStock(stock)) {
    return { problem: "BELOW_RESERVED", reserved: stock.reserved };
  }
  return { stock: { ...stock, onHand: stock.onHand - quantity }, type: "WRITE_OFF", quantity: -quantity };
}

/** The shelf was counted: correct the number. Returns null when it was right already. */
export function correctCount(stock: Stock, counted: number): StockResult | null {
  if (!Number.isSafeInteger(counted) || counted < 0) {
    throw new RangeError("The count must be a whole number, 0 or more");
  }
  if (counted < stock.reserved) {
    return { problem: "BELOW_RESERVED", reserved: stock.reserved };
  }
  const quantity = counted - stock.onHand;
  return quantity === 0 ? null : { stock: { ...stock, onHand: counted }, type: "ADJUSTMENT", quantity };
}

function assertQuantity(quantity: number): void {
  if (!Number.isSafeInteger(quantity) || quantity <= 0) {
    throw new RangeError("The quantity must be a whole number above 0");
  }
}

/** Releasing or selling more than is reserved can only be a fault in our own code (BR-018). */
function assertReserved(stock: Stock, quantity: number): void {
  assertQuantity(quantity);
  if (quantity > stock.reserved) {
    throw new RangeError("More than the reserved quantity");
  }
}

export interface OrderQuantity {
  variantId: string;
  quantity: number;
}

/**
 * What an order edit changes in the reservations (BR-023, FR-039), per variant: above 0
 * is to be reserved, below 0 to be released. Unchanged variants are left out.
 */
export function reservationChanges(
  before: readonly OrderQuantity[],
  after: readonly OrderQuantity[],
): OrderQuantity[] {
  const changes = new Map<string, number>();
  const add = (lines: readonly OrderQuantity[], sign: 1 | -1) => {
    for (const { variantId, quantity } of lines) {
      changes.set(variantId, (changes.get(variantId) ?? 0) + sign * quantity);
    }
  };
  add(before, -1);
  add(after, 1);
  return [...changes]
    .filter(([, quantity]) => quantity !== 0)
    .map(([variantId, quantity]) => ({ variantId, quantity }));
}
