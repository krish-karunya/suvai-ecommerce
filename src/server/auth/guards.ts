import { getEnv } from "@/server/env";
import { AppError } from "@/server/errors";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * CSRF protection (API §1.2, architecture §6.3): a request that changes something must
 * come from our own pages, shown by its Origin header, and carry JSON, which a form on
 * another site can't send.
 */
export function assertSameOrigin(request: Request): void {
  if (SAFE_METHODS.has(request.method)) {
    return;
  }
  const mediaType = request.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase();
  if (request.headers.get("origin") !== getEnv().SITE_URL || mediaType !== "application/json") {
    throw new AppError("CSRF_REJECTED");
  }
}
