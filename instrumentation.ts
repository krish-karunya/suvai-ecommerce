import type { Instrumentation } from "next";

/** Runs once when the server starts: missing or wrong settings stop it here (architecture §14.2). */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { getEnv } = await import("@/server/env");
    getEnv();
  }
}

/** Logs errors from pages. The route pattern is logged, never the address (NFR-008). */
export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { logger } = await import("@/server/logger");
    logger.error({ err: error, method: request.method, route: context.routePath }, "page failed");
  }
};
