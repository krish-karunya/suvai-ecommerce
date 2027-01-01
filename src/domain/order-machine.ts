import type { ORDER_STATUSES, PAYMENT_METHODS, PAYMENT_STATUSES } from "@/shared/enums";

export type OrderStatus = (typeof ORDER_STATUSES)[number];
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];
export type OrderActor = "ADMIN" | "CUSTOMER";

/** What happens to the goods set aside for the order (BR-023). */
export type StockEffect = "NONE" | "RELEASE" | "SELL" | "RELEASE_OR_WRITE_OFF";

interface Transition {
  to: OrderStatus;
  customer?: true;
  adminNeedsReason?: true;
  stock: StockEffect;
}

const REJECT: Transition = { to: "REJECTED", adminNeedsReason: true, stock: "RELEASE" };
const CANCEL: Transition = { to: "CANCELLED", adminNeedsReason: true, stock: "RELEASE" };

/** PRD §7.2, the only allowed steps (BR-019). Statuses with no steps are final. */
const TRANSITIONS: Record<OrderStatus, readonly Transition[]> = {
  PLACED: [{ to: "ACCEPTED", stock: "NONE" }, REJECT, { ...CANCEL, customer: true }],
  ACCEPTED: [{ to: "PREPARING", stock: "NONE" }, REJECT, CANCEL],
  PREPARING: [{ to: "OUT_FOR_DELIVERY", stock: "NONE" }, CANCEL],
  OUT_FOR_DELIVERY: [
    { to: "DELIVERED", stock: "SELL" },
    { to: "DELIVERY_FAILED", adminNeedsReason: true, stock: "RELEASE_OR_WRITE_OFF" },
  ],
  DELIVERED: [],
  CANCELLED: [],
  REJECTED: [],
  DELIVERY_FAILED: [],
};

function stepsFor(status: OrderStatus, actor: OrderActor): readonly Transition[] {
  return TRANSITIONS[status].filter(({ customer }) => actor === "ADMIN" || customer === true);
}

/** The statuses this person may choose next, e.g. Accept, Reject and Cancel (FR-038 AC-1). */
export function nextStatuses(status: OrderStatus, actor: OrderActor): OrderStatus[] {
  return stepsFor(status, actor).map(({ to }) => to);
}

/** No further steps: delivered, cancelled, rejected or failed. */
export function isFinal(status: OrderStatus): boolean {
  return TRANSITIONS[status].length === 0;
}

/** Items can change until the order leaves the shop (BR-036). */
export function isEditable(status: OrderStatus): boolean {
  return status === "PLACED" || status === "ACCEPTED" || status === "PREPARING";
}

export interface OrderState {
  status: OrderStatus;
  paymentStatus: PaymentStatus;
}

export interface StepRequest {
  to: OrderStatus;
  actor: OrderActor;
  hasReason: boolean;
}

export type StepResult =
  | { ok: true; state: OrderState; stock: StockEffect }
  | { ok: false; problem: "INVALID_TRANSITION" | "REASON_REQUIRED" };

/**
 * Moves an order one step (BR-017 to BR-023). Asking for the same step twice is refused
 * the second time, so its effects can't happen again (BR-018).
 */
export function moveOrder(order: OrderState, { to, actor, hasReason }: StepRequest): StepResult {
  const step = stepsFor(order.status, actor).find((candidate) => candidate.to === to);
  if (!step) {
    return { ok: false, problem: "INVALID_TRANSITION" };
  }
  if (actor === "ADMIN" && step.adminNeedsReason && !hasReason) {
    return { ok: false, problem: "REASON_REQUIRED" };
  }
  // An order that ends without delivery is never paid (BR-020).
  const paymentStatus = isFinal(to) && to !== "DELIVERED" ? "VOID" : order.paymentStatus;
  return { ok: true, state: { status: to, paymentStatus }, stock: step.stock };
}

export type PaymentRequest = { action: "MARK_PAID" } | { action: "MARK_UNPAID"; hasReason: boolean };

export type PaymentResult =
  | { ok: true; paymentStatus: PaymentStatus }
  | { ok: false; problem: "NOT_DELIVERED" | "INVALID_TRANSITION" | "REASON_REQUIRED" };

/** Records the cash or UPI collected at the door, or takes that back (BR-020, FR-040). */
export function changePayment(order: OrderState, request: PaymentRequest): PaymentResult {
  if (order.status !== "DELIVERED") {
    return { ok: false, problem: "NOT_DELIVERED" };
  }
  const expected: PaymentStatus = request.action === "MARK_PAID" ? "PENDING" : "PAID";
  if (order.paymentStatus !== expected) {
    return { ok: false, problem: "INVALID_TRANSITION" };
  }
  if (request.action === "MARK_UNPAID" && !request.hasReason) {
    return { ok: false, problem: "REASON_REQUIRED" };
  }
  return { ok: true, paymentStatus: request.action === "MARK_PAID" ? "PAID" : "PENDING" };
}
