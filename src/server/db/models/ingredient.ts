import { Schema, type InferSchemaType } from "mongoose";

import { CONVERSION_UNITS, INGREDIENT_BASE_UNITS } from "@/shared/enums";
import { lowerKey } from "@/shared/text";

import { defineModel, demoFlag, EMBEDDED, RECORD_OPTIONS, text } from "../schema";

const conversionSchema = new Schema(
  {
    fromUnit: { type: String, enum: CONVERSION_UNITS, required: true },
    toBase: {
      type: Number,
      required: true,
      validate: { validator: (amount: number) => amount > 0, message: "must be more than 0" },
    },
  },
  EMBEDDED,
);

/** Which shop products supply the ingredient; stored inside it (D-01, FR-032). */
const mappingSchema = new Schema(
  {
    primaryProductId: { type: Schema.Types.ObjectId, ref: "Product" },
    alternativeProductIds: { type: [{ type: Schema.Types.ObjectId, ref: "Product" }], default: [] },
    active: { type: Boolean, required: true, default: true },
  },
  EMBEDDED,
);

/** Database §3.1 (FR-031, FR-032). */
const schema = new Schema(
  {
    name: { ...text(2, 60), required: true },
    aliases: { type: [String], default: [] },
    /** Name and aliases in lower case. Unique across all ingredients (FR-031 AC-1). */
    matchKeys: { type: [String], required: true },
    baseUnit: { type: String, enum: INGREDIENT_BASE_UNITS, required: true },
    conversions: { type: [conversionSchema], default: [] },
    mapping: { type: mappingSchema, required: true, default: () => ({}) },
    active: { type: Boolean, required: true, default: true },
    isDemo: demoFlag,
  },
  RECORD_OPTIONS,
);

schema.pre("validate", function () {
  this.matchKeys = [...new Set([this.name, ...this.aliases].map(lowerKey))];
});

schema.index({ matchKeys: 1 }, { unique: true });
schema.index({ "mapping.primaryProductId": 1 });
schema.index({ "mapping.alternativeProductIds": 1 });

export type Ingredient = InferSchemaType<typeof schema>;
export const IngredientModel = defineModel("Ingredient", schema, "ingredients");
