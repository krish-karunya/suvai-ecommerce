import { Schema } from "mongoose";

import { ACTOR_TYPES } from "@/shared/enums";

import { EMBEDDED } from "../schema";

/** Who did something: an admin, a customer, or the system itself. */
export const actorSchema = new Schema(
  {
    type: { type: String, enum: ACTOR_TYPES, required: true },
    id: Schema.Types.ObjectId,
  },
  EMBEDDED,
);
