import { z } from "zod";

import { ERROR_CATALOGUE, type ErrorCode } from "@/shared/errors";

const codes = Object.keys(ERROR_CATALOGUE) as [ErrorCode, ...ErrorCode[]];

/** The body of every failed API call (docs/06-api.md §1.3). */
export const errorBodySchema = z.strictObject({
  error: z.strictObject({
    code: z.enum(codes),
    /** Safe to show to the user. */
    message: z.string(),
    /** Validation errors only: field path → message, e.g. "address.landmark". */
    fields: z.record(z.string(), z.string()).optional(),
    /** Machine-readable extras, e.g. { availableQty: 2000 }. */
    details: z.record(z.string(), z.unknown()),
    /** Matches the server log entry. */
    requestId: z.string(),
  }),
});

export type ErrorBody = z.infer<typeof errorBodySchema>;
