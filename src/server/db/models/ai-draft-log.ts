import { Schema, type InferSchemaType } from "mongoose";

import { AI_DRAFT_RESULTS } from "@/shared/enums";

import { defineModel, int, LOG_OPTIONS, text } from "../schema";
import { expiryOfLog } from "./log-expiry";

/** Database §3.4 (FR-034). Holds dish details only, never customer data (BR-031). */
const schema = new Schema(
  {
    adminId: { type: Schema.Types.ObjectId, ref: "AdminUser", required: true },
    dishName: { type: String, required: true },
    baseServings: { ...int(1), required: true },
    notes: String,
    result: { type: String, enum: AI_DRAFT_RESULTS, required: true },
    errorText: text(0, 500),
    model: String,
    inputTokens: int(0),
    outputTokens: int(0),
    at: { type: Date, required: true, default: () => new Date() },
    expiresAt: { type: Date, required: true, default: expiryOfLog },
  },
  LOG_OPTIONS,
);

schema.index({ adminId: 1, at: -1 });
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export type AiDraftLog = InferSchemaType<typeof schema>;
export const AiDraftLogModel = defineModel("AiDraftLog", schema, "ai_draft_logs");
