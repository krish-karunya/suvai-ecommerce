import { Schema, type InferSchemaType } from "mongoose";

import { STOCK_MOVEMENT_TYPES } from "@/shared/enums";

import { defineModel, demoFlag, int, LOG_OPTIONS, makeAppendOnly, text } from "../schema";
import { actorSchema } from "./actor";

const MANUAL_TYPES: readonly string[] = ["RECEIVED", "ADJUSTMENT", "WRITE_OFF"];

/** Database §2.4: the stock ledger. Every change is one line, and lines are never edited (BR-018). */
const schema = new Schema(
  {
    variantId: { type: Schema.Types.ObjectId, ref: "Variant", required: true },
    type: { type: String, enum: STOCK_MOVEMENT_TYPES, required: true },
    /** Signed effect in the stock unit. */
    quantity: {
      type: Number,
      required: true,
      validate: {
        validator: (quantity: number) => Number.isSafeInteger(quantity) && quantity !== 0,
        message: "must be a whole number other than 0",
      },
    },
    onHandAfter: { ...int(0), required: true },
    reservedAfter: { ...int(0), required: true },
    reason: text(1, 200),
    note: text(0, 200),
    actor: { type: actorSchema, required: true },
    orderId: { type: Schema.Types.ObjectId, ref: "Order" },
    /** e.g. "ord:<orderId>:SOLD:<lineNo>"; unique, so each effect of an order happens once. */
    eventKey: String,
    at: { type: Date, required: true, default: () => new Date() },
    isDemo: demoFlag,
  },
  LOG_OPTIONS,
);

schema.pre("validate", function () {
  if (MANUAL_TYPES.includes(this.type)) {
    if (!this.reason) {
      this.invalidate("reason", "is required for a manual change (BR-022)");
    }
  } else if (!this.orderId || !this.eventKey) {
    this.invalidate("eventKey", "order movements need the order and an event key (BR-018)");
  }
});
makeAppendOnly(schema);

schema.index({ variantId: 1, at: -1 });
schema.index({ orderId: 1 });
schema.index({ eventKey: 1 }, { unique: true, partialFilterExpression: { eventKey: { $exists: true } } });

export type StockMovement = InferSchemaType<typeof schema>;
export const StockMovementModel = defineModel("StockMovement", schema, "stock_movements");
