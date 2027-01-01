import mongoose, { type InferSchemaType, type Model, type Schema } from "mongoose";

/**
 * Settings of every schema. Unknown fields are refused rather than dropped, and the
 * version key detects two people editing one record (`version` in the API, BR-018).
 */
export const RECORD_OPTIONS = {
  timestamps: true,
  strict: "throw",
  strictQuery: "throw",
  optimisticConcurrency: true,
} as const;

/** For logs and counters, which carry their own time fields and are never edited by people. */
export const LOG_OPTIONS = { strict: "throw", strictQuery: "throw", versionKey: false } as const;

/** Options of embedded parts that need no ID of their own. */
export const EMBEDDED = { _id: false, strict: "throw" } as const;

/** Present on everything the demo data can touch, so it can be removed cleanly (BR-039). */
export const demoFlag = { type: Boolean, required: true, default: false } as const;

const wholeNumber = {
  validator: (value: number | null | undefined) =>
    value === null || value === undefined || Number.isSafeInteger(value),
  message: "must be a whole number",
};

/** A whole number between `min` and `max`. */
export function int(min: number, max = Number.MAX_SAFE_INTEGER) {
  return { type: Number, min, max, validate: wholeNumber } as const;
}

/** Money in whole paise, never negative (BR-034). */
export function paise(max?: number) {
  return int(0, max);
}

/** Text with a length range. */
export function text(min: number, max: number) {
  return { type: String, trim: true, minlength: min, maxlength: max } as const;
}

/**
 * Registers a model once. Development reloads run this file again, so an existing
 * model is reused. The collection name is written out to match the database design.
 */
export function defineModel<AnySchema extends Schema>(
  name: string,
  schema: AnySchema,
  collection: string,
): Model<InferSchemaType<AnySchema>> {
  const existing = mongoose.models[name] as Model<InferSchemaType<AnySchema>> | undefined;
  return existing ?? mongoose.model<InferSchemaType<AnySchema>>(name, schema, collection);
}

/** Refuses every change to saved documents; only the demo clean-up may delete them (BR-017). */
export function makeAppendOnly(schema: Schema): void {
  const refuse = () => {
    throw new Error("This collection is append-only");
  };
  schema.pre(["updateOne", "updateMany", "findOneAndUpdate", "findOneAndReplace", "replaceOne"], refuse);
  schema.pre("save", function () {
    if (!this.isNew) {
      refuse();
    }
  });
}
