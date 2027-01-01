import { Schema, type InferSchemaType } from "mongoose";

import {
  DATA_REMOVAL_REASONS,
  LINE_SOURCES,
  MEAL_TYPES,
  ORDER_STATUSES,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  STOCK_UNITS,
  VARIANT_KINDS,
} from "@/shared/enums";
import { ORDER_NUMBER_PATTERN, TRACKING_TOKEN_PATTERN, UUID_V4_PATTERN } from "@/shared/patterns";

import { defineModel, demoFlag, EMBEDDED, int, paise, RECORD_OPTIONS } from "../schema";
import { actorSchema } from "./actor";

/** P-08. */
const MAX_ORDER_LINES = 50;

const customerSnapshotSchema = new Schema(
  { name: { type: String, required: true }, mobile: { type: String, required: true }, email: String },
  EMBEDDED,
);

const addressSnapshotSchema = new Schema(
  {
    deliveryAreaId: { type: Schema.Types.ObjectId, ref: "DeliveryArea", required: true },
    areaName: { type: String, required: true },
    line: { type: String, required: true },
    landmark: { type: String, required: true },
    note: String,
  },
  EMBEDDED,
);

/** Names and prices as they were when the order was placed (BR-014). */
const lineSchema = new Schema(
  {
    lineNo: { ...int(1), required: true },
    productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    variantId: { type: Schema.Types.ObjectId, ref: "Variant", required: true },
    productName: { type: String, required: true },
    variantLabel: { type: String, required: true },
    kind: { type: String, enum: VARIANT_KINDS, required: true },
    stockUnit: { type: String, enum: STOCK_UNITS, required: true },
    quantity: { ...int(1), required: true },
    unitPricePaise: { ...paise(), required: true },
    amountPaise: { ...paise(), required: true },
    source: { type: String, enum: LINE_SOURCES, required: true },
  },
  EMBEDDED,
);

/** The recipe version each dish was planned with (BR-016). */
const planSchema = new Schema(
  {
    dishId: { type: Schema.Types.ObjectId, ref: "Dish", required: true },
    dishName: { type: String, required: true },
    meal: { type: String, enum: MEAL_TYPES, required: true },
    servings: { ...int(1), required: true },
    recipeId: { type: Schema.Types.ObjectId, ref: "Recipe", required: true },
    recipeVersion: { ...int(1), required: true },
  },
  EMBEDDED,
);

const statusEventSchema = new Schema(
  {
    /** Empty on the first entry, when the order is placed. */
    from: { type: String, enum: ORDER_STATUSES },
    to: { type: String, enum: ORDER_STATUSES, required: true },
    at: { type: Date, required: true },
    actor: { type: actorSchema, required: true },
    reason: String,
    note: String,
  },
  EMBEDDED,
);

const paymentEventSchema = new Schema(
  {
    from: { type: String, enum: PAYMENT_STATUSES, required: true },
    to: { type: String, enum: PAYMENT_STATUSES, required: true },
    at: { type: Date, required: true },
    adminId: { type: Schema.Types.ObjectId, ref: "AdminUser" },
    method: { type: String, enum: PAYMENT_METHODS },
    reason: String,
  },
  EMBEDDED,
);

const editEventSchema = new Schema(
  {
    at: { type: Date, required: true },
    adminId: { type: Schema.Types.ObjectId, ref: "AdminUser", required: true },
    /** An edit can't be saved without it (BR-015). */
    customerAgreed: {
      type: Boolean,
      required: true,
      validate: { validator: (agreed: boolean) => agreed, message: "must be ticked" },
    },
    before: { type: [lineSchema], required: true },
    after: { type: [lineSchema], required: true },
    subtotalBefore: { ...paise(), required: true },
    subtotalAfter: { ...paise(), required: true },
  },
  EMBEDDED,
);

/** Database §6.1 (FR-013 to FR-018, FR-037 to FR-044). */
const schema = new Schema(
  {
    orderNumber: { type: String, match: ORDER_NUMBER_PATTERN, required: true },
    trackingToken: { type: String, match: TRACKING_TOKEN_PATTERN, required: true },
    /** Removed when the customer deletes the account; the order itself stays (FR-051). */
    customerId: { type: Schema.Types.ObjectId, ref: "Customer" },
    idempotencyKey: { type: String, match: UUID_V4_PATTERN, required: true },
    status: { type: String, enum: ORDER_STATUSES, required: true, default: "PLACED" },
    paymentStatus: { type: String, enum: PAYMENT_STATUSES, required: true, default: "PENDING" },
    paymentMethod: { type: String, enum: PAYMENT_METHODS },
    customerSnapshot: { type: customerSnapshotSchema, required: true },
    addressSnapshot: { type: addressSnapshotSchema, required: true },
    lines: { type: [lineSchema], required: true },
    planSnapshot: { type: [planSchema], default: [] },
    subtotalPaise: { ...paise(), required: true },
    deliveryChargePaise: { ...paise(), required: true },
    totalPaise: { ...paise(), required: true },
    expectedDelivery: {
      type: new Schema(
        { text: { type: String, required: true }, from: { type: Date, required: true } },
        EMBEDDED,
      ),
      required: true,
    },
    isFirstOrder: { type: Boolean, required: true },
    placedAt: { type: Date, required: true },
    acceptedAt: Date,
    deliveredAt: Date,
    paidAt: Date,
    closedAt: Date,
    statusHistory: { type: [statusEventSchema], required: true },
    paymentHistory: { type: [paymentEventSchema], default: [] },
    editHistory: { type: [editEventSchema], default: [] },
    /** Set once the personal fields have been replaced (FR-043). */
    personalData: new Schema(
      {
        removedAt: { type: Date, required: true },
        reason: { type: String, enum: DATA_REMOVAL_REASONS, required: true },
      },
      EMBEDDED,
    ),
    isDemo: demoFlag,
  },
  RECORD_OPTIONS,
);

schema.pre("validate", function () {
  if (this.lines.length < 1 || this.lines.length > MAX_ORDER_LINES) {
    this.invalidate("lines", "needs 1 to 50 lines");
  }
  if (this.totalPaise !== this.subtotalPaise + this.deliveryChargePaise) {
    this.invalidate("totalPaise", "must be the subtotal plus the delivery charge (BR-034)");
  }
  if (!this.customerId && !this.personalData) {
    this.invalidate("customerId", "is required until the personal data is removed");
  }
  if (this.paymentStatus === "PAID" && !this.paymentMethod) {
    this.invalidate("paymentMethod", "is required for a paid order (P-31)");
  }
});

schema.index({ orderNumber: 1 }, { unique: true });
schema.index({ trackingToken: 1 }, { unique: true });
// One order per tap (BR-012).
schema.index({ customerId: 1, idempotencyKey: 1 }, { unique: true });
schema.index({ customerId: 1, placedAt: -1 });
schema.index({ status: 1, placedAt: -1 });
schema.index({ "customerSnapshot.mobile": 1, placedAt: -1 });
schema.index({ deliveredAt: -1 }, { partialFilterExpression: { deliveredAt: { $exists: true } } });
schema.index({ paidAt: -1 }, { partialFilterExpression: { paidAt: { $exists: true } } });
// Retention job: orders that still hold personal data. Query with `personalData: null`.
schema.index({ placedAt: 1 }, { partialFilterExpression: { personalData: null } });
schema.index({ "planSnapshot.dishId": 1, placedAt: -1 });

export type Order = InferSchemaType<typeof schema>;
export const OrderModel = defineModel("Order", schema, "orders");
