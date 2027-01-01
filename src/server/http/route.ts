import { randomBytes } from "node:crypto";

import { unstable_rethrow } from "next/navigation";
import { z } from "zod";

import { assertSameOrigin } from "@/server/auth/guards";
import { AppError } from "@/server/errors";
import { logger, type Logger } from "@/server/logger";
import { enforceRateLimit, type RateLimitName } from "@/server/services/rate-limit";
import type { ErrorCode } from "@/shared/errors";

import { errorResponse, toAppError } from "./error-response";

/** How long responses may be kept (API §1.7). Everything private is never stored. */
const CACHE_CONTROL = {
  none: "no-store",
  catalogue: "public, s-maxage=60, stale-while-revalidate=300",
  search: "public, s-maxage=60",
} as const;

const REQUEST_ID_BYTES = 6;
const SERVER_ERROR = 500;

interface RouteOptions<Params, Query, Body> {
  /** The endpoint's ID in docs/06-api.md. Logged instead of the address, which may hold a mobile or token. */
  api: `API-${string}`;
  params?: z.ZodType<Params>;
  query?: z.ZodType<Query>;
  body?: z.ZodType<Body>;
  rateLimit?: RateLimitName;
  cache?: keyof typeof CACHE_CONTROL;
  /** Adds headers to a refusal, e.g. to remove the cookies of a session that has ended. */
  onRefusal?: (error: AppError, headers: Headers) => void;
}

export interface RouteInput<Params, Query, Body> {
  request: Request;
  params: Params;
  query: Query;
  body: Body;
  requestId: string;
  log: Logger;
}

interface NextRouteContext {
  params: Promise<Record<string, string | string[] | undefined>>;
}

/**
 * Wraps every API endpoint, so each one gets the same treatment: a request ID, the origin
 * check, the rate limit, schema validation before any work, the standard error body and
 * one log line without personal data.
 */
export function route<Params = undefined, Query = undefined, Body = undefined>(
  options: RouteOptions<Params, Query, Body>,
  handler: (input: RouteInput<Params, Query, Body>) => Promise<Response>,
): (request: Request, context: NextRouteContext) => Promise<Response> {
  return async (request, context) => {
    const startedAt = performance.now();
    const requestId = `req_${randomBytes(REQUEST_ID_BYTES).toString("hex")}`;
    const log = logger.child({ requestId, api: options.api });

    let response: Response;
    let refusal: ErrorCode | undefined;
    try {
      assertSameOrigin(request);
      if (options.rateLimit) {
        await enforceRateLimit(options.rateLimit, request);
      }
      const input = await parseInput(options, request, context);
      response = withHeaders(
        await handler({ ...input, request, requestId, log: log }),
        CACHE_CONTROL[options.cache ?? "none"],
        requestId,
      );
    } catch (error) {
      // Redirects and Next.js' own signals are not failures.
      unstable_rethrow(error);
      const appError = toAppError(error);
      if (appError.status >= SERVER_ERROR) {
        log.error({ err: error }, "request failed");
      }
      refusal = appError.code;
      response = errorResponse(appError, requestId);
      options.onRefusal?.(appError, response.headers);
    }

    log.info(
      {
        method: request.method,
        status: response.status,
        code: refusal,
        ms: Math.round(performance.now() - startedAt),
      },
      "request",
    );
    return response;
  };
}

async function parseInput<Params, Query, Body>(
  options: RouteOptions<Params, Query, Body>,
  request: Request,
  context: NextRouteContext,
): Promise<{ params: Params; query: Query; body: Body }> {
  // Without a schema the value is `undefined`, as the type parameters' defaults say.
  const nothing = z.undefined() as z.ZodType;
  const noQuery = z.strictObject({}).transform(() => undefined) as z.ZodType;

  const params = (options.params ?? nothing).parse(options.params ? await context.params : undefined);
  const query = (options.query ?? noQuery).parse(queryValues(new URL(request.url)));
  const body = (options.body ?? nothing).parse(options.body ? await readJson(request) : undefined);
  return { params: params as Params, query: query as Query, body: body as Body };
}

/** A parameter given twice becomes a list, which single-value schemas refuse. */
function queryValues(url: URL): Record<string, string | string[]> {
  return Object.fromEntries(
    [...new Set(url.searchParams.keys())].map((key) => {
      const values = url.searchParams.getAll(key);
      return [key, values.length > 1 ? values : (values[0] ?? "")];
    }),
  );
}

async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    // The cause is always the caller's text, so there is nothing to log.
    throw new AppError("VALIDATION_ERROR");
  }
}

function withHeaders(response: Response, cacheControl: string, requestId: string): Response {
  // A copy, because headers of some responses (redirects) can't be changed.
  const headers = new Headers(response.headers);
  headers.set("Cache-Control", cacheControl);
  headers.set("X-Request-Id", requestId);
  return new Response(response.body, { status: response.status, headers });
}
