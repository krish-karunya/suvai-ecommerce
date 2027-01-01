import { Error as MongooseError, mongo } from "mongoose";

const DUPLICATE_KEY = 11_000;

type ErrorDescription = Record<string, unknown>;

/** Hides mobile numbers and email addresses that a message may quote. */
function maskPersonalData(text: string): string {
  return text
    .replace(/(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?!\d)/g, "[number]")
    .replace(/[^\s"'<>]+@[^\s"'<>]+\.[^\s"'<>]+/g, "[email]");
}

/** The call stack without its first lines, which repeat the message. */
function stackFrames(error: Error): string | undefined {
  return error.stack
    ?.split("\n")
    .filter((line) => /^\s+at /.test(line))
    .join("\n");
}

/**
 * Turns an error into something safe to log. Database errors quote the value that
 * failed ("dup key: { mobile: … }"), so only field names are kept from those (NFR-008).
 */
export function describeError(error: unknown): ErrorDescription {
  if (!(error instanceof Error)) {
    return { type: typeof error };
  }

  const stack = stackFrames(error);

  if (error instanceof MongooseError.ValidationError) {
    const fields = Object.fromEntries(
      Object.entries(error.errors).map(([path, problem]) => [path, problem.kind]),
    );
    return { type: error.name, fields, stack };
  }
  if (error instanceof MongooseError.CastError) {
    return { type: error.name, field: error.path, expected: error.kind, stack };
  }
  if (error instanceof mongo.MongoServerError) {
    const keyPattern = isDuplicateKeyError(error) ? Object.keys(error.keyPattern) : undefined;
    return { type: error.name, code: error.code, codeName: error.codeName, keyPattern, stack };
  }

  return {
    type: error.name,
    message: maskPersonalData(error.message),
    stack,
    ...(error.cause === undefined ? {} : { cause: describeError(error.cause) }),
  };
}

type DuplicateKeyError = mongo.MongoServerError & { keyPattern: Record<string, number> };

/** A unique index refused the write. `keyPattern` holds the field names of that index. */
export function isDuplicateKeyError(error: unknown): error is DuplicateKeyError {
  return (
    error instanceof mongo.MongoServerError &&
    error.code === DUPLICATE_KEY &&
    typeof error.keyPattern === "object"
  );
}
