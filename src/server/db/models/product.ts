import { Schema, type InferSchemaType } from "mongoose";

import { lowerKey, searchTokensFor, slugify } from "@/shared/text";

import { defineModel, demoFlag, RECORD_OPTIONS, text } from "../schema";

/** Database §2.2 (FR-010, FR-028). What is sold sits in its variants. */
const schema = new Schema(
  {
    name: { ...text(2, 80), required: true },
    nameLower: { type: String, required: true },
    slug: { type: String, required: true },
    description: text(0, 500),
    categoryId: { type: Schema.Types.ObjectId, ref: "Category", required: true },
    imagePublicId: String,
    aliases: { type: [String], default: [] },
    searchTokens: { type: [String], required: true },
    active: { type: Boolean, required: true, default: true },
    isDemo: demoFlag,
  },
  RECORD_OPTIONS,
);

schema.pre("validate", function () {
  this.nameLower = lowerKey(this.name);
  this.slug ||= slugify(this.name);
  this.searchTokens = searchTokensFor([this.name, ...this.aliases]);
});

schema.index({ slug: 1 }, { unique: true });
schema.index({ categoryId: 1, active: 1, nameLower: 1 });
schema.index({ searchTokens: 1 });
schema.index({ active: 1, nameLower: 1 });

export type Product = InferSchemaType<typeof schema>;
export const ProductModel = defineModel("Product", schema, "products");
