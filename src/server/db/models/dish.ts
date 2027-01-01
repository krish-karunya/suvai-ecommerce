import { Schema, type InferSchemaType } from "mongoose";

import { DISH_STATUSES, MEAL_TYPES } from "@/shared/enums";
import { lowerKey, searchTokensFor, slugify } from "@/shared/text";

import { defineModel, demoFlag, EMBEDDED, int, RECORD_OPTIONS, text } from "../schema";

/** Cached answer to "can every essential ingredient be supplied?" (BR-026, D-07). */
const availabilitySchema = new Schema(
  {
    available: { type: Boolean, required: true, default: false },
    missingIngredientIds: { type: [{ type: Schema.Types.ObjectId, ref: "Ingredient" }], default: [] },
    computedAt: { type: Date, required: true, default: () => new Date() },
  },
  EMBEDDED,
);

/** Database §3.2 (FR-001 to FR-004, FR-033). */
const schema = new Schema(
  {
    name: { ...text(2, 80), required: true },
    nameLower: { type: String, required: true },
    slug: { type: String, required: true },
    aliases: { type: [String], default: [] },
    searchTokens: { type: [String], required: true },
    description: text(0, 500),
    imagePublicId: String,
    dishCategoryIds: { type: [{ type: Schema.Types.ObjectId, ref: "Category" }], default: [] },
    mealTypes: { type: [{ type: String, enum: MEAL_TYPES }], required: true },
    isVeg: { type: Boolean, required: true, default: true },
    status: { type: String, enum: DISH_STATUSES, required: true, default: "DRAFT" },
    publishedRecipeId: { type: Schema.Types.ObjectId, ref: "Recipe" },
    availability: { type: availabilitySchema, required: true, default: () => ({}) },
    /** Orders with this dish in the last 30 days; recomputed every night. */
    popularity30d: { ...int(0), required: true, default: 0 },
    isDemo: demoFlag,
  },
  RECORD_OPTIONS,
);

schema.pre("validate", function () {
  this.nameLower = lowerKey(this.name);
  this.slug ||= slugify(this.name);
  this.searchTokens = searchTokensFor([this.name, ...this.aliases]);

  if (this.mealTypes.length === 0) {
    this.invalidate("mealTypes", "needs at least one meal");
  }
  if (this.status === "PUBLISHED") {
    if (!this.publishedRecipeId) {
      this.invalidate("publishedRecipeId", "is required to publish (FR-033 AC-1)");
    }
    if (!this.isVeg) {
      this.invalidate("isVeg", "only vegetarian dishes can be published in V1 (BR-037)");
    }
  }
});

schema.index({ nameLower: 1 }, { unique: true });
schema.index({ slug: 1 }, { unique: true });
schema.index({ status: 1, mealTypes: 1, "availability.available": 1 });
schema.index({ status: 1, dishCategoryIds: 1, popularity30d: -1 });
schema.index({ status: 1, nameLower: 1 });
schema.index({ searchTokens: 1 });

export type Dish = InferSchemaType<typeof schema>;
export const DishModel = defineModel("Dish", schema, "dishes");
