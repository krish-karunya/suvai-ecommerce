import {
  ERROR_CATALOGUE,
  type ErrorCode,
  type FixedErrorCode,
  type SituationalErrorCode,
} from "@/shared/errors";

interface ErrorExtras {
  /** Field path → message, for forms. */
  fields?: Record<string, string>;
  /** Machine-readable extras for the browser. Never personal data of someone else. */
  details?: Record<string, unknown>;
  /** Seconds until the caller may try again; becomes the Retry-After header. */
  retryAfterSeconds?: number;
}

/** The one error type for expected failures (architecture §14.3). Anything else is a bug. */
export class AppError extends Error {
  override readonly name = "AppError";
  readonly code: ErrorCode;
  readonly status: number;
  readonly fields: Record<string, string> | undefined;
  readonly details: Record<string, unknown>;
  readonly retryAfterSeconds: number | undefined;

  constructor(code: FixedErrorCode, extras?: ErrorExtras);
  constructor(code: SituationalErrorCode, extras: ErrorExtras & { message: string });
  constructor(code: ErrorCode, extras: ErrorExtras & { message?: string } = {}) {
    const entry: { status: number; message?: string } = ERROR_CATALOGUE[code];
    super(entry.message ?? extras.message);
    this.code = code;
    this.status = entry.status;
    this.fields = extras.fields;
    this.details = extras.details ?? {};
    this.retryAfterSeconds = extras.retryAfterSeconds;
  }
}
