import { redirect } from "next/navigation";
import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { RateLimitModel } from "@/server/db/models";
import { AppError } from "@/server/errors";
import { route } from "@/server/http/route";
import { logger } from "@/server/logger";
import { enforceRateLimit, RATE_LIMITS } from "@/server/services/rate-limit";
import { errorBodySchema } from "@/shared/schemas/error";

import { setUpTestDatabase } from "./database";

setUpTestDatabase("route");

const SITE = "http://localhost:3000";
const context = { params: Promise.resolve({}) };

function post(body: unknown, headers: Record<string, string> = {}): Request {
  return new Request(`${SITE}/api/test`, {
    method: "POST",
    headers: { origin: SITE, "content-type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

/** Checks the standard error body and returns it. */
async function errorOf(response: Response) {
  const { error } = errorBodySchema.parse(await response.json());
  expect(response.headers.get("X-Request-Id")).toBe(error.requestId);
  expect(response.headers.get("Cache-Control")).toBe("no-store");
  return { status: response.status, ...error };
}

const echo = route(
  { api: "API-TEST", body: z.strictObject({ servings: z.int("Enter a whole number").min(1).max(20) }) },
  ({ body }) => Promise.resolve(Response.json(body, { status: 201 })),
);

describe("route: requests that change something (CSRF, API §1.2)", () => {
  it("accepts JSON from our own pages", async () => {
    const response = await echo(
      post({ servings: 4 }, { "content-type": "application/json; charset=utf-8" }),
      context,
    );
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ servings: 4 });
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(response.headers.get("X-Request-Id")).toMatch(/^req_[0-9a-f]{12}$/);
  });

  it.each([
    ["another site", { origin: "https://evil.example" }],
    ["a look-alike address", { origin: `${SITE}.evil.example` }],
    ["a page that hides its origin", { origin: "null" }],
    ["a plain form", { "content-type": "application/x-www-form-urlencoded" }],
  ])("refuses %s", async (_case, headers) => {
    expect(await errorOf(await echo(post({ servings: 4 }, headers), context))).toMatchObject({
      status: 403,
      code: "CSRF_REJECTED",
      message: "Please refresh the page and try again",
    });
  });

  it("refuses a request without an origin", async () => {
    const request = post({ servings: 4 });
    request.headers.delete("origin");
    expect((await echo(request, context)).status).toBe(403);
  });
});

describe("route: validation (API §1.3)", () => {
  it("returns a message for each wrong field", async () => {
    expect(await errorOf(await echo(post({ servings: "four", extra: 1 }), context))).toMatchObject({
      status: 400,
      code: "VALIDATION_ERROR",
      fields: { servings: "Enter a whole number", extra: "This field isn't allowed" },
    });
  });

  it("refuses text that isn't JSON", async () => {
    expect(await errorOf(await echo(post("{"), context))).toMatchObject({
      status: 400,
      code: "VALIDATION_ERROR",
    });
  });

  it("refuses unknown and repeated query parameters (API §1.5)", async () => {
    const list = route(
      {
        api: "API-TEST",
        query: z.strictObject({ limit: z.coerce.number().max(50).default(20) }),
        cache: "catalogue",
      },
      ({ query }) => Promise.resolve(Response.json(query)),
    );
    const get = (search: string) => list(new Request(`${SITE}/api/test${search}`), context);

    const good = await get("?limit=10");
    expect(await good.json()).toEqual({ limit: 10 });
    expect(good.headers.get("Cache-Control")).toBe("public, s-maxage=60, stale-while-revalidate=300");
    expect((await get("?limit=10&limit=20")).status).toBe(400);
    expect((await errorOf(await get("?page=2"))).fields).toEqual({ page: "This field isn't allowed" });

    const plain = route({ api: "API-TEST" }, () => Promise.resolve(Response.json({})));
    expect((await plain(new Request(`${SITE}/api/test?x=1`), context)).status).toBe(400);
  });

  it("checks the parts of the address", async () => {
    const one = route(
      { api: "API-TEST", params: z.object({ id: z.string().regex(/^[0-9a-f]{24}$/) }) },
      ({ params }) => Promise.resolve(Response.json(params)),
    );
    const withId = (id: string) =>
      one(new Request(`${SITE}/api/test/${id}`), { params: Promise.resolve({ id }) });
    expect((await withId("a".repeat(24))).status).toBe(200);
    expect((await withId("1")).status).toBe(400);
  });
});

describe("route: failures (architecture §14.3)", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  const failing = (error: unknown) =>
    route({ api: "API-TEST" }, () => Promise.reject(error as Error))(
      new Request(`${SITE}/api/test`),
      context,
    );

  it("sends an expected refusal with its details", async () => {
    const refusal = new AppError("OUT_OF_STOCK", {
      message: "Only 2 kg of Onion left",
      details: { availableQty: 2000 },
    });
    expect(await errorOf(await failing(refusal))).toMatchObject({
      status: 422,
      message: "Only 2 kg of Onion left",
      details: { availableQty: 2000 },
    });
  });

  it("hides what went wrong inside", async () => {
    const result = await errorOf(await failing(new Error("connect ECONNREFUSED 10.0.0.1")));
    expect(result).toMatchObject({ status: 500, code: "INTERNAL", details: {} });
    expect(JSON.stringify(result)).not.toContain("ECONNREFUSED");
  });

  it("lets Next.js redirects through", async () => {
    const redirecting = route({ api: "API-TEST" }, () => redirect("/login"));
    await expect(redirecting(new Request(`${SITE}/api/test`), context)).rejects.toThrow("NEXT_REDIRECT");
  });

  it("logs the endpoint's ID, never its address", async () => {
    const lines: unknown[] = [];
    vi.spyOn(logger, "child").mockImplementation((bindings) => {
      const log = (fields: unknown) => void lines.push({ ...bindings, ...(fields as object) });
      return { info: log, error: log } as never;
    });
    await route({ api: "API-033" }, () =>
      Promise.reject(new AppError("NOT_FOUND", { message: "Order not found" })),
    )(new Request(`${SITE}/api/track/secret-tracking-token`), context);
    expect(lines).toContainEqual(
      expect.objectContaining({ api: "API-033", method: "GET", status: 404, code: "NOT_FOUND" }),
    );
    expect(JSON.stringify(lines)).not.toContain("secret-tracking-token");
  });
});

describe("rate limits (API §1.8, NFR-007)", () => {
  const from = (address: string) => new Request(SITE, { headers: { "x-nf-client-connection-ip": address } });

  it("refuses the request after the limit and says when to come back", async () => {
    const { limit, windowSeconds } = RATE_LIMITS.signUp;
    for (let attempt = 0; attempt < limit; attempt += 1) {
      await enforceRateLimit("signUp", from("192.0.2.1"));
    }
    const signUp = route({ api: "API-012", rateLimit: "signUp" }, () => Promise.resolve(Response.json({})));
    const response = await signUp(from("192.0.2.1"), context);
    expect(await errorOf(response)).toMatchObject({ status: 429, code: "RATE_LIMITED" });
    const wait = Number(response.headers.get("Retry-After"));
    expect(wait).toBeGreaterThan(windowSeconds - 60);
    expect(wait).toBeLessThanOrEqual(windowSeconds);

    // Another visitor, and another kind of request, are not affected.
    await expect(enforceRateLimit("signUp", from("192.0.2.2"))).resolves.toBeUndefined();
    await expect(enforceRateLimit("signIn", from("192.0.2.1"))).resolves.toBeUndefined();
  });

  it("counts requests that arrive together", async () => {
    const results = await Promise.allSettled(
      Array.from({ length: 12 }, () => enforceRateLimit("placeOrder", from("192.0.2.3"))),
    );
    expect(results.filter(({ status }) => status === "rejected")).toHaveLength(2);
    expect(await RateLimitModel.countDocuments()).toBe(1);
  });

  it("starts again when the window is over, even before MongoDB cleans up", async () => {
    await enforceRateLimit("signUp", from("192.0.2.4"));
    await RateLimitModel.updateOne({}, { count: 99, expiresAt: new Date(Date.now() - 1000) });
    await enforceRateLimit("signUp", from("192.0.2.4"));
    expect((await RateLimitModel.findOne().orFail()).count).toBe(1);
  });

  it("stores no raw address", async () => {
    await enforceRateLimit("search", from("192.0.2.5"));
    expect(JSON.stringify(await RateLimitModel.find())).not.toContain("192.0.2.5");
  });
});
