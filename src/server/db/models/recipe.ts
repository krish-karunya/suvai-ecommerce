import { Schema, type InferSchemaType } from "mongoose";

import { ALLERGENS, RECIPE_SOURCES, RECIPE_STATUSES, RECIPE_UNITS, SCALING_RULES } from "@/shared/enums";

import { defineModel, demoFlag, EMBEDDED, int, RECORD_OPTIONS, text } from "../schema";

const MAX_SERVINGS = 20;
const MAX_MINUTES = 600;

const recipeIngredientSchema = new Schema(
  {
    /** Stable within the recipe, so steps can point at a line. */
    lineId: { type: String, required: true },
    ingredientId: { type: Schema.Types.ObjectId, ref: "Ingredient", required: true },
    quantity: Number,
    unit: { type: String, enum: RECIPE_UNITS },
    toTaste: { type: Boolean, required: true, default: false },
    essential: { type: Boolean, required: true, default: true },
    scaling: { type: String, enum: SCALING_RULES, required: true, default: "LINEAR" },
    prepNote: text(0, 100),
  },
  EMBEDDED,
);

const stepSchema = new Schema(
  {
    order: { ...int(1), required: true },
    text: { ...text(1, 500), required: true },
    ingredientLineIds: { type: [String], default: [] },
  },
  EMBEDDED,
);

/** Database §3.3 (FR-034 to FR-036): one document per version, kept for the orders that used it. */
const schema = new Schema(
  {
    dishId: { type: Schema.Types.ObjectId, ref: "Dish", required: true },
    version: { ...int(1), required: true },
    status: { type: String, enum: RECIPE_STATUSES, required: true, default: "DRAFT" },
    source: { type: String, enum: RECIPE_SOURCES, required: true },
    aiDraftLogId: { type: Schema.Types.ObjectId, ref: "AiDraftLog" },
    baseServings: { ...int(1, MAX_SERVINGS), required: true },
    ingredients: { type: [recipeIngredientSchema], default: [] },
    steps: { type: [stepSchema], default: [] },
    tips: { type: [String], default: [] },
    equipment: { type: [String], default: [] },
    prepMinutes: { ...int(0, MAX_MINUTES), required: true },
    cookMinutes: { ...int(0, MAX_MINUTES), required: true },
    allergens: { type: [{ type: String, enum: ALLERGENS }], default: [] },
    createdBy: { type: Schema.Types.ObjectId, ref: "AdminUser", required: true },
    approvedBy: { type: Schema.Types.ObjectId, ref: "AdminUser" },
    approvedAt: Date,
    publishedAt: Date,
    retiredAt: Date,
    isDemo: demoFlag,
  },
  // `version` is the recipe's own version number; edits are tracked by `__v`.
  RECORD_OPTIONS,
);

schema.pre("validate", function () {
  if (this.source === "AI" && !this.aiDraftLogId) {
    this.invalidate("aiDraftLogId", "is required for an AI draft");
  }
  // A new draft may be empty or half filled (API-080). It must be complete before customers see it.
  if (this.status === "DRAFT") {
    return;
  }
  if (this.ingredients.length === 0) {
    this.invalidate("ingredients", "needs at least one ingredient");
  }
  if (this.steps.length === 0) {
    this.invalidate("steps", "needs at least one step");
  }
  this.ingredients.forEach((line, index) => {
    if (line.toTaste) {
      return;
    }
    if (!line.quantity || line.quantity <= 0) {
      this.invalidate(`ingredients.${index}.quantity`, "must be more than 0 (BR-001)");
    }
    if (!line.unit) {
      this.invalidate(`ingredients.${index}.unit`, "is required (BR-001)");
    }
  });
});

schema.index({ dishId: 1, version: -1 }, { unique: true });
// Only one published version per dish.
schema.index({ dishId: 1 }, { unique: true, partialFilterExpression: { status: "PUBLISHED" } });
schema.index({ "ingredients.ingredientId": 1 });

export type Recipe = InferSchemaType<typeof schema>;
export const RecipeModel = defineModel("Recipe", schema, "recipes");
