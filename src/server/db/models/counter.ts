import { Schema, type InferSchemaType } from "mongoose";

import { defineModel, int, LOG_OPTIONS } from "../schema";

/** Database §6.2: `_id` is "order:YYMMDD" (India date); `seq` is the last number given out that day. */
const schema = new Schema(
  { _id: { type: String, required: true }, seq: { ...int(0), required: true, default: 0 } },
  LOG_OPTIONS,
);

export type Counter = InferSchemaType<typeof schema>;
export const CounterModel = defineModel("Counter", schema, "counters");
