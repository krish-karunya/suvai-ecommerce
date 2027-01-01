import { Schema, type InferSchemaType } from "mongoose";

import { AUDIT_ACTIONS } from "@/shared/enums";

import { defineModel, LOG_OPTIONS, makeAppendOnly } from "../schema";
import { actorSchema } from "./actor";
import { expiryOfLog } from "./log-expiry";

/** Database §7.2 (NFR-013). */
const schema = new Schema(
  {
    at: { type: Date, required: true, default: () => new Date() },
    actor: { type: actorSchema, required: true },
    action: { type: String, enum: AUDIT_ACTIONS, required: true },
    targetType: String,
    targetId: Schema.Types.ObjectId,
    /** Field names and IDs only: no names, mobiles, addresses, emails, passwords or tokens (NFR-008). */
    details: { type: Map, of: Schema.Types.Mixed },
    requestId: String,
    expiresAt: { type: Date, required: true, default: expiryOfLog },
  },
  LOG_OPTIONS,
);
makeAppendOnly(schema);

schema.index({ at: -1 });
schema.index({ targetType: 1, targetId: 1, at: -1 });
schema.index({ action: 1, at: -1 });
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export type AuditLog = InferSchemaType<typeof schema>;
export const AuditLogModel = defineModel("AuditLog", schema, "audit_logs");
