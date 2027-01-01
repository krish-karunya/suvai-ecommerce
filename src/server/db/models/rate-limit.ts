import { Schema, type InferSchemaType } from "mongoose";

import { defineModel, int, LOG_OPTIONS } from "../schema";

/** Database §7.1 (ADR-004). The key holds a hash of the IP address, never the address. */
const schema = new Schema(
  {
    key: { type: String, required: true },
    count: { ...int(0), required: true },
    windowStart: { type: Date, required: true },
    expiresAt: { type: Date, required: true },
  },
  LOG_OPTIONS,
);

schema.index({ key: 1 }, { unique: true });
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export type RateLimit = InferSchemaType<typeof schema>;
export const RateLimitModel = defineModel("RateLimit", schema, "rate_limits");
