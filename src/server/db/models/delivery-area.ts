import { Schema, type InferSchemaType } from "mongoose";

import { PINCODE_PATTERN } from "@/shared/patterns";
import { lowerKey } from "@/shared/text";

import { defineModel, demoFlag, paise, RECORD_OPTIONS, text } from "../schema";

/** ₹500 (FR-025). */
const MAX_CHARGE_PAISE = 50_000;

/** Database §4.1 (FR-025). */
const schema = new Schema(
  {
    name: { ...text(2, 60), required: true },
    nameLower: { type: String, required: true },
    pincode: { type: String, match: PINCODE_PATTERN },
    chargePaise: { ...paise(MAX_CHARGE_PAISE), required: true },
    active: { type: Boolean, required: true, default: true },
    isDemo: demoFlag,
  },
  RECORD_OPTIONS,
);

schema.pre("validate", function () {
  this.nameLower = lowerKey(this.name);
});

schema.index({ nameLower: 1 }, { unique: true });
schema.index({ active: 1, nameLower: 1 });

export type DeliveryArea = InferSchemaType<typeof schema>;
export const DeliveryAreaModel = defineModel("DeliveryArea", schema, "delivery_areas");
