import { Schema, type InferSchemaType } from "mongoose";

import { ADDRESS_LABELS, CUSTOMER_STATUSES } from "@/shared/enums";
import { MOBILE_PATTERN } from "@/shared/patterns";
import { lowerKey } from "@/shared/text";

import { defineModel, demoFlag, EMBEDDED, int, RECORD_OPTIONS, text } from "../schema";

/** P-50. */
export const MAX_SAVED_ADDRESSES = 5;

const consentSchema = new Schema(
  { policyVersion: { ...int(1), required: true }, acceptedAt: { type: Date, required: true } },
  EMBEDDED,
);

/** Keeps its own `_id`: the address endpoints use it. */
const addressSchema = new Schema(
  {
    label: { type: String, enum: ADDRESS_LABELS, required: true },
    deliveryAreaId: { type: Schema.Types.ObjectId, ref: "DeliveryArea", required: true },
    line: { ...text(5, 200), required: true },
    landmark: { ...text(3, 100), required: true },
    note: text(0, 200),
    isDefault: { type: Boolean, required: true, default: false },
  },
  { strict: "throw" },
);

const statsSchema = new Schema(
  {
    orderCount: { ...int(0), required: true, default: 0 },
    /** 0 means the first-order limit applies (BR-029). */
    deliveredCount: { ...int(0), required: true, default: 0 },
    firstOrderAt: Date,
    lastOrderAt: Date,
  },
  EMBEDDED,
);

/** Database §5.1 (FR-043, FR-046 to FR-051). Deleted for good when the account is removed. */
const schema = new Schema(
  {
    mobile: { type: String, match: MOBILE_PATTERN, required: true },
    name: { ...text(2, 50), required: true },
    nameLower: { type: String, required: true },
    email: String,
    /** argon2id; absent for accounts that only use Google (BR-043). Never selected by default. */
    passwordHash: { type: String, select: false },
    googleSub: String,
    status: { type: String, enum: CUSTOMER_STATUSES, required: true, default: "ACTIVE" },
    disabledReason: text(0, 200),
    mustChangePassword: { type: Boolean, required: true, default: false },
    tempPasswordExpiresAt: Date,
    failedSignIns: { ...int(0), default: 0 },
    lockedUntil: Date,
    consent: { type: consentSchema, required: true },
    addresses: { type: [addressSchema], default: [] },
    stats: { type: statsSchema, required: true, default: () => ({}) },
    lastSignInAt: Date,
    isDemo: demoFlag,
  },
  RECORD_OPTIONS,
);

schema.pre("validate", function () {
  this.nameLower = lowerKey(this.name);

  if (this.status === "DISABLED" && !this.disabledReason) {
    this.invalidate("disabledReason", "is required to disable an account");
  }
  if (this.addresses.length > MAX_SAVED_ADDRESSES) {
    this.invalidate("addresses", "can hold up to 5 addresses (P-50)");
  }
  const defaults = this.addresses.filter(({ isDefault }) => isDefault).length;
  if (this.addresses.length > 0 && defaults !== 1) {
    this.invalidate("addresses", "needs exactly one default address (P-50)");
  }
});

schema.index({ mobile: 1 }, { unique: true });
schema.index({ googleSub: 1 }, { unique: true, partialFilterExpression: { googleSub: { $exists: true } } });
schema.index({ nameLower: 1 });
schema.index({ "addresses.deliveryAreaId": 1 });

export type Customer = InferSchemaType<typeof schema>;
export const CustomerModel = defineModel("Customer", schema, "customers");
