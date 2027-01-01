import { Schema, type InferSchemaType } from "mongoose";

import { ACCOUNT_TYPES, REVOKE_REASONS } from "@/shared/enums";
import { SHA256_HEX_PATTERN } from "@/shared/patterns";

import { defineModel, RECORD_OPTIONS, text } from "../schema";

/** Older retired tokens are simply unknown. */
export const MAX_RETIRED_HASHES = 50;

/** Database §5.4 (BR-040, ADR-017): one document per signed-in device. Only token hashes are kept. */
const schema = new Schema(
  {
    accountType: { type: String, enum: ACCOUNT_TYPES, required: true },
    accountId: { type: Schema.Types.ObjectId, required: true },
    currentTokenHash: { type: String, match: SHA256_HEX_PATTERN, required: true },
    previousTokenHash: { type: String, match: SHA256_HEX_PATTERN },
    rotatedAt: Date,
    /** A retired token that comes back means it was stolen: every session is ended. */
    retiredTokenHashes: {
      type: [String],
      default: [],
      validate: {
        validator: (hashes: string[]) => hashes.length <= MAX_RETIRED_HASHES,
        message: "keeps the last 50 only",
      },
    },
    deviceLabel: text(0, 80),
    lastUsedAt: { type: Date, required: true },
    idleExpiresAt: { type: Date, required: true },
    absoluteExpiresAt: { type: Date, required: true },
    /** The earlier of the two limits; MongoDB deletes the document then. */
    expiresAt: { type: Date, required: true },
    revokedAt: Date,
    revokeReason: { type: String, enum: REVOKE_REASONS },
  },
  RECORD_OPTIONS,
);

schema.index({ currentTokenHash: 1 }, { unique: true });
schema.index({ retiredTokenHashes: 1 });
schema.index({ accountType: 1, accountId: 1, revokedAt: 1 });
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export type AuthSession = InferSchemaType<typeof schema>;
export const AuthSessionModel = defineModel("AuthSession", schema, "auth_sessions");
