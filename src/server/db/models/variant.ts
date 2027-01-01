import { Schema, type InferSchemaType } from "mongoose";

import { PACK_UNITS, SELL_UNITS, STOCK_UNITS, VARIANT_KINDS } from "@/shared/enums";
import { stockUnitFor, variantLabel, type VariantShape } from "@/shared/variant";

import { defineModel, demoFlag, EMBEDDED, int, RECORD_OPTIONS, text } from "../schema";

/** ₹1,00,000 (FR-028). */
const MAX_PRICE_PAISE = 1_00_00_000;

const packSchema = new Schema(
  {
    size: {
      type: Number,
      required: true,
      validate: { validator: (size: number) => size > 0, message: "must be more than 0" },
    },
    unit: { type: String, enum: PACK_UNITS, required: true },
  },
  EMBEDDED,
);

const looseSchema = new Schema(
  {
    sellUnit: { type: String, enum: SELL_UNITS, required: true },
    minQty: { ...int(1), required: true },
    stepQty: { ...int(1), required: true },
    maxQty: { ...int(1), required: true },
  },
  EMBEDDED,
);

/** Database §2.3 (FR-028, FR-029): one pack size, or one loose item, with its price and stock. */
const schema = new Schema(
  {
    productId: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    sku: { ...text(3, 40), required: true },
    kind: { type: String, enum: VARIANT_KINDS, required: true },
    pack: packSchema,
    loose: looseSchema,
    label: { type: String, required: true },
    pricePaise: { ...int(1, MAX_PRICE_PAISE), required: true },
    stockUnit: { type: String, enum: STOCK_UNITS, required: true },
    /** Available = on hand − reserved. It is worked out, never stored (BR-023). */
    stockOnHand: { ...int(0), required: true, default: 0 },
    stockReserved: { ...int(0), required: true, default: 0 },
    lowStockThreshold: { ...int(0), default: 0 },
    active: { type: Boolean, required: true, default: true },
    isDemo: demoFlag,
  },
  RECORD_OPTIONS,
);

schema.pre("validate", function () {
  const shape = shapeOf(this);
  if (shape === null) {
    this.invalidate("kind", "needs the pack size or the loose settings that match it");
    return;
  }
  this.label = variantLabel(shape);
  this.stockUnit = stockUnitFor(shape);

  if (this.loose) {
    const { minQty, stepQty, maxQty } = this.loose;
    if (minQty > maxQty) {
      this.invalidate("loose.maxQty", "must not be less than the minimum");
    } else if ((maxQty - minQty) % stepQty !== 0) {
      this.invalidate("loose.stepQty", "must fit evenly between the minimum and the maximum");
    }
  }
  if (this.stockReserved > this.stockOnHand) {
    this.invalidate("stockReserved", "must not be more than the stock on hand");
  }
});

/** Exactly the settings of its kind, or null when they are missing or mixed. */
function shapeOf(variant: Pick<Variant, "kind" | "pack" | "loose">): VariantShape | null {
  const { kind, pack, loose } = variant;
  if (kind === "PACK" && pack && !loose) {
    return { kind, pack };
  }
  return kind === "LOOSE" && loose && !pack ? { kind, loose } : null;
}

schema.index({ sku: 1 }, { unique: true });
schema.index({ productId: 1, active: 1 });
// The same pack size can't be added twice to one product (FR-028 AC-2).
schema.index(
  { productId: 1, "pack.size": 1, "pack.unit": 1 },
  { unique: true, partialFilterExpression: { kind: "PACK" } },
);

export type Variant = InferSchemaType<typeof schema>;
export const VariantModel = defineModel("Variant", schema, "variants");
