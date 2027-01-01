import { describe, expect, it } from "vitest";

import {
  changePayment,
  isEditable,
  isFinal,
  moveOrder,
  nextStatuses,
  type OrderActor,
  type OrderState,
  type OrderStatus,
  type StockEffect,
} from "@/domain/order-machine";
import { ORDER_STATUSES } from "@/shared/enums";

const at = (status: OrderStatus, paymentStatus: OrderState["paymentStatus"] = "PENDING"): OrderState => ({
  status,
  paymentStatus,
});

/** PRD §7.2, row by row: from, to, who, stock effect, payment afterwards. */
const ALLOWED: [OrderStatus, OrderStatus, OrderActor, StockEffect, OrderState["paymentStatus"]][] = [
  ["PLACED", "ACCEPTED", "ADMIN", "NONE", "PENDING"],
  ["PLACED", "CANCELLED", "CUSTOMER", "RELEASE", "VOID"],
  ["PLACED", "CANCELLED", "ADMIN", "RELEASE", "VOID"],
  ["PLACED", "REJECTED", "ADMIN", "RELEASE", "VOID"],
  ["ACCEPTED", "REJECTED", "ADMIN", "RELEASE", "VOID"],
  ["ACCEPTED", "PREPARING", "ADMIN", "NONE", "PENDING"],
  ["ACCEPTED", "CANCELLED", "ADMIN", "RELEASE", "VOID"],
  ["PREPARING", "CANCELLED", "ADMIN", "RELEASE", "VOID"],
  ["PREPARING", "OUT_FOR_DELIVERY", "ADMIN", "NONE", "PENDING"],
  ["OUT_FOR_DELIVERY", "DELIVERED", "ADMIN", "SELL", "PENDING"],
  ["OUT_FOR_DELIVERY", "DELIVERY_FAILED", "ADMIN", "RELEASE_OR_WRITE_OFF", "VOID"],
];

describe("order steps (PRD §7.2, BR-019)", () => {
  it.each(ALLOWED)("%s → %s by %s: stock %s, payment %s", (from, to, actor, stock, paymentStatus) => {
    expect(moveOrder(at(from), { to, actor, hasReason: true })).toEqual({
      ok: true,
      state: { status: to, paymentStatus },
      stock,
    });
  });

  it("refuses every other step", () => {
    const allowed = new Set(ALLOWED.map(([from, to, actor]) => `${from}>${to}:${actor}`));
    for (const from of ORDER_STATUSES) {
      for (const to of ORDER_STATUSES) {
        for (const actor of ["ADMIN", "CUSTOMER"] as const) {
          const result = moveOrder(at(from), { to, actor, hasReason: true });
          expect(result.ok, `${from} → ${to} by ${actor}`).toBe(allowed.has(`${from}>${to}:${actor}`));
        }
      }
    }
  });

  it("FR-038 AC-1: a new order can be accepted, rejected or cancelled", () => {
    expect(nextStatuses("PLACED", "ADMIN")).toEqual(["ACCEPTED", "REJECTED", "CANCELLED"]);
  });

  it("BR-021: a customer can only cancel, and only a new order", () => {
    expect(nextStatuses("PLACED", "CUSTOMER")).toEqual(["CANCELLED"]);
    expect(nextStatuses("ACCEPTED", "CUSTOMER")).toEqual([]);
  });

  it.each<[OrderStatus, OrderStatus]>([
    ["PLACED", "REJECTED"],
    ["PLACED", "CANCELLED"],
    ["PREPARING", "CANCELLED"],
    ["OUT_FOR_DELIVERY", "DELIVERY_FAILED"],
  ])("FR-038 AC-2: an admin needs a reason for %s → %s", (from, to) => {
    expect(moveOrder(at(from), { to, actor: "ADMIN", hasReason: false })).toEqual({
      ok: false,
      problem: "REASON_REQUIRED",
    });
  });

  it("FR-018: a customer's reason is optional", () => {
    expect(moveOrder(at("PLACED"), { to: "CANCELLED", actor: "CUSTOMER", hasReason: false }).ok).toBe(true);
  });

  it("FR-038 AC-3: marking a delivered order delivered again changes nothing", () => {
    expect(moveOrder(at("DELIVERED"), { to: "DELIVERED", actor: "ADMIN", hasReason: false })).toEqual({
      ok: false,
      problem: "INVALID_TRANSITION",
    });
  });

  it("knows which orders are finished and which can be edited (BR-036)", () => {
    expect(ORDER_STATUSES.filter(isFinal)).toEqual(["DELIVERED", "CANCELLED", "REJECTED", "DELIVERY_FAILED"]);
    expect(ORDER_STATUSES.filter(isEditable)).toEqual(["PLACED", "ACCEPTED", "PREPARING"]);
  });
});

describe("payment (BR-020, FR-040)", () => {
  it("is marked paid, and unpaid again with a reason", () => {
    expect(changePayment(at("DELIVERED"), { action: "MARK_PAID" })).toEqual({
      ok: true,
      paymentStatus: "PAID",
    });
    expect(changePayment(at("DELIVERED", "PAID"), { action: "MARK_UNPAID", hasReason: true })).toEqual({
      ok: true,
      paymentStatus: "PENDING",
    });
    expect(changePayment(at("DELIVERED", "PAID"), { action: "MARK_UNPAID", hasReason: false })).toEqual({
      ok: false,
      problem: "REASON_REQUIRED",
    });
  });

  it("AC-1: only a delivered order can be paid", () => {
    for (const status of ORDER_STATUSES.filter((candidate) => candidate !== "DELIVERED")) {
      expect(changePayment(at(status), { action: "MARK_PAID" })).toEqual({
        ok: false,
        problem: "NOT_DELIVERED",
      });
    }
  });

  it("can't be marked paid twice", () => {
    expect(changePayment(at("DELIVERED", "PAID"), { action: "MARK_PAID" })).toMatchObject({ ok: false });
  });

  it("AC-2: delivered and paid in one go", () => {
    const delivered = moveOrder(at("OUT_FOR_DELIVERY"), {
      to: "DELIVERED",
      actor: "ADMIN",
      hasReason: false,
    });
    expect(delivered.ok && changePayment(delivered.state, { action: "MARK_PAID" })).toEqual({
      ok: true,
      paymentStatus: "PAID",
    });
  });
});
