import { Schema, type InferSchemaType } from "mongoose";

import { lowerKey } from "@/shared/text";

import { defineModel, int, RECORD_OPTIONS, text } from "../schema";

/** Database §5.3 (FR-021, FR-022). Admins are disabled, never deleted. */
const schema = new Schema(
  {
    loginId: { ...text(3, 60), required: true },
    loginIdLower: { type: String, required: true },
    name: { ...text(2, 50), required: true },
    /** argon2id. Never selected by default. */
    passwordHash: { type: String, required: true, select: false },
    active: { type: Boolean, required: true, default: true },
    mustChangePassword: { type: Boolean, required: true, default: true },
    failedSignIns: { ...int(0), default: 0 },
    lockedUntil: Date,
    lastSignInAt: Date,
  },
  RECORD_OPTIONS,
);

schema.pre("validate", function () {
  this.loginIdLower = lowerKey(this.loginId);
});

schema.index({ loginIdLower: 1 }, { unique: true });

export type AdminUser = InferSchemaType<typeof schema>;
export const AdminUserModel = defineModel("AdminUser", schema, "admin_users");
