import { errorBodySchema, type ErrorBody } from "@/shared/schemas/error";

import type { z } from "zod";

type Area = "admin" | "shop";

const REFRESH_PATH: Record<Area, string> = {
  admin: "/api/admin/auth/refresh",
  shop: "/api/auth/refresh",
};

const UNREACHABLE: ErrorBody["error"] = {
  code: "INTERNAL",
  message: "Can't reach the shop. Check your connection and try again",
  details: {},
  requestId: "",
};

/** A refusal from the API. `message` can be shown to the user. */
export class ApiError extends Error {
  override readonly name = "ApiError";
  readonly code: ErrorBody["error"]["code"];
  readonly fields: Record<string, string>;
  readonly details: Record<string, unknown>;

  constructor(error: ErrorBody["error"]) {
    super(error.message);
    this.code = error.code;
    this.fields = error.fields ?? {};
    this.details = error.details;
  }
}

interface ApiRequest<Output> {
  area: Area;
  path: string;
  method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  /** Checks the answer, so the browser and the server can't drift apart (ADR-013). */
  response: z.ZodType<Output>;
}

/** Calls the API. When the 15-minute token is over, it is renewed once and the call repeated. */
export async function callApi<Output>(request: ApiRequest<Output>): Promise<Output> {
  let response = await send(request);
  if (response.status === 401 && (await codeOf(response.clone())) === "UNAUTHENTICATED") {
    if (await refreshSignIn(request.area)) {
      response = await send(request);
    }
  }
  if (!response.ok) {
    throw new ApiError(await readError(response));
  }
  return request.response.parse(response.status === 204 ? undefined : await response.json());
}

async function send({ path, method = "GET", body }: ApiRequest<unknown>): Promise<Response> {
  try {
    return await fetch(path, {
      method,
      // The server accepts changes only as JSON, even when there is nothing to send (API §1.2).
      ...(method !== "GET" && { headers: { "Content-Type": "application/json" } }),
      ...(body !== undefined && { body: JSON.stringify(body) }),
    });
  } catch {
    // The browser gives no useful reason for a failed connection.
    throw new ApiError(UNREACHABLE);
  }
}

/**
 * Gets new sign-in cookies; false when the session is over. Tabs take turns: an admin
 * refresh token works once only, and a second use would sign out every device (BR-040).
 */
export async function refreshSignIn(area: Area): Promise<boolean> {
  return navigator.locks.request(`suvai-refresh-${area}`, async () => {
    const response = await send({ area, path: REFRESH_PATH[area], method: "POST" } as ApiRequest<unknown>);
    return response.ok;
  });
}

async function readError(response: Response): Promise<ErrorBody["error"]> {
  const parsed = errorBodySchema.safeParse(await response.json().catch(() => null));
  return parsed.success
    ? parsed.data.error
    : { ...UNREACHABLE, message: "Something went wrong. Please try again" };
}

async function codeOf(response: Response): Promise<string> {
  return (await readError(response)).code;
}

/** What to show for any failure. Unknown ones get a general message. */
export function messageOf(error: unknown): string {
  return error instanceof ApiError ? error.message : "Something went wrong. Please try again";
}
