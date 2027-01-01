import { Schema, type InferSchemaType } from "mongoose";

import { CATEGORY_TYPES } from "@/shared/enums";
import { lowerKey, slugify } from "@/shared/text";

import { defineModel, demoFlag, int, RECORD_OPTIONS, text } from "../schema";

/** Database §2.1 (FR-027): groups of products or of dishes. */
const schema = new Schema(
  {
    type: { type: String, enum: CATEGORY_TYPES, required: true },
    name: { ...text(2, 60), required: true },
    nameLower: { type: String, required: true },
    slug: { type: String, required: true },
    displayOrder: { ...int(0), default: 0 },
    imagePublicId: String,
    active: { type: Boolean, required: true, default: true },
    isDemo: demoFlag,
  },
  RECORD_OPTIONS,
);

schema.pre("validate", function () {
  this.nameLower = lowerKey(this.name);
  this.slug ||= slugify(this.name);
});

schema.index({ type: 1, nameLower: 1 }, { unique: true });
schema.index({ type: 1, slug: 1 }, { unique: true });
schema.index({ type: 1, active: 1, displayOrder: 1 });

export type Category = InferSchemaType<typeof schema>;
export const CategoryModel = defineModel("Category", schema, "categories");
