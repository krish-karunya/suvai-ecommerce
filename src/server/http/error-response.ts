import { Error as MongooseError } from "mongoose";
import { ZodError } from "zod";

import { AppError } from "@/server/errors";
import type { ErrorBody } from "@/shared/schemas/error";

/** Form field messages from a failed schema: first problem per field, keyed by its path. */
export function fieldErrorsFrom(error: ZodError): Record<string, string> {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    const path = issue.path.map(String);
    if (issue.code === "unrecognized_keys") {
      for (const key of issue.keys) {
        fields[[...path, key].join(".")] ??= "This field isn't allowed";
      }
    } else {
      fields[path.join(".")] ??= issue.message;
    }
  }
  return fields;
}

/** Expected failures as they are; anything unknown becomes INTERNAL, without its message. */
export function toAppError(error: unknown): AppError {
  if (error instanceof AppError) {
    return error;
  }
  if (error instanceof ZodError) {
    return new AppError("VALIDATION_ERROR", { fields: fieldErrorsFrom(error) });
  }
  // Someone else saved the record first (BR-018).
  if (error instanceof MongooseError.VersionError) {
    return new AppError("CONFLICT");
  }
  return new AppError("INTERNAL");
}

/** The standard error body (API §1.3). Errors are never cached. */
export function errorResponse(error: AppError, requestId: string): Response {
  const body: ErrorBody = {
    error: {
      code: error.code,
      message: error.message,
      ...(error.fields ? { fields: error.fields } : {}),
      details: error.details,
      requestId,
    },
  };
  const headers = new Headers({ "Cache-Control": "no-store", "X-Request-Id": requestId });
  if (error.retryAfterSeconds !== undefined) {
    headers.set("Retry-After", String(error.retryAfterSeconds));
  }
  return Response.json(body, { status: error.status, headers });
}
