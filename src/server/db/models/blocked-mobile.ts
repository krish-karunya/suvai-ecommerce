import { Schema, type InferSchemaType } from "mongoose";

import { MOBILE_PATTERN } from "@/shared/patterns";

import { defineModel, RECORD_OPTIONS, text } from "../schema";

/** Database §5.2 (BR-030, D-02): kept apart from customers, so a block outlives the account. */
const schema = new Schema(
  {
    mobile: { type: String, match: MOBILE_PATTERN, required: true },
    reason: { ...text(1, 200), required: true },
    blockedBy: { type: Schema.Types.ObjectId, ref: "AdminUser", required: true },
    blockedAt: { type: Date, required: true, default: () => new Date() },
  },
  RECORD_OPTIONS,
);

schema.index({ mobile: 1 }, { unique: true });

export type BlockedMobile = InferSchemaType<typeof schema>;
export const BlockedMobileModel = defineModel("BlockedMobile", schema, "blocked_mobiles");
