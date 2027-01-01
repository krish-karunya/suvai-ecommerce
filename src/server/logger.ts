import pino, { type DestinationStream, type LoggerOptions } from "pino";

import { describeError } from "./describe-error";

/** Personal or secret fields that must never reach a log, at the top level or one deeper (NFR-008). */
const PRIVATE_FIELDS = [
  "name",
  "mobile",
  "phone",
  "whatsapp",
  "email",
  "address",
  "addresses",
  "line",
  "landmark",
  "note",
  "password",
  "passwordHash",
  "token",
  "trackingToken",
  "cookie",
  "authorization",
  "ip",
];

/**
 * Structured JSON logs (architecture §14.3). Log IDs, codes and counts only.
 * Redaction is a safety net, not a reason to pass personal data in.
 */
export function createLogger(level: string, destination?: DestinationStream) {
  const options: LoggerOptions = {
    level,
    base: null,
    redact: {
      paths: PRIVATE_FIELDS.flatMap((field) => [field, `*.${field}`]),
      censor: "[private]",
    },
    serializers: { err: describeError },
  };
  return destination ? pino(options, destination) : pino(options);
}

/** Reads LOG_LEVEL directly; it is checked with the other settings when the server starts. */
export const logger = createLogger(process.env.LOG_LEVEL ?? "info");

export type Logger = typeof logger;
