import { createHmac } from "node:crypto";

import { connectToDatabase } from "@/server/db/connect";
import { RateLimitModel } from "@/server/db/models/rate-limit";
import { isDuplicateKeyError } from "@/server/describe-error";
import { getEnv } from "@/server/env";
import { AppError } from "@/server/errors";

const MINUTE = 60;
const QUARTER_HOUR = 15 * MINUTE;
const HOUR = 60 * MINUTE;

/** Limits per visitor address (API §1.8, P-48, NFR-007). */
export const RATE_LIMITS = {
  signIn: { limit: 20, windowSeconds: QUARTER_HOUR },
  /** New accounts. Refused sign-ups don't count; see `limitSuccesses`. */
  signUp: { limit: 5, windowSeconds: HOUR },
  /** Every sign-up sent, so that refused ones can't be repeated without end. */
  signUpAttempt: { limit: 20, windowSeconds: QUARTER_HOUR },
  refresh: { limit: 60, windowSeconds: QUARTER_HOUR },
  adminSignIn: { limit: 20, windowSeconds: QUARTER_HOUR },
  placeOrder: { limit: 10, windowSeconds: HOUR },
  search: { limit: 60, windowSeconds: MINUTE },
  groceryList: { limit: 60, windowSeconds: MINUTE },
} as const;

export type RateLimitName = keyof typeof RATE_LIMITS;

/**
 * The visitor's address. On Netlify it comes from a header that Netlify itself sets and
 * visitors can't fake. Elsewhere (a developer's laptop) everyone shares one counter.
 */
function clientAddress(request: Request): string {
  return request.headers.get("x-nf-client-connection-ip") ?? "local";
}

/** Raw addresses are never stored (database §7.1). */
function rateLimitKey(name: RateLimitName, address: string): string {
  const hash = createHmac("sha256", getEnv().RATE_LIMIT_SALT).update(address).digest("hex");
  return `${name}:ip:${hash}`;
}

/** Counts this request and refuses it with 429 when the visitor is over the limit. */
export async function enforceRateLimit(name: RateLimitName, request: Request): Promise<void> {
  const { limit, windowSeconds } = RATE_LIMITS[name];
  const key = rateLimitKey(name, clientAddress(request));
  const now = new Date();

  await connectToDatabase();
  const { count, expiresAt } = await countHit(key, now, windowSeconds);

  if (count > limit) {
    const retryAfterSeconds = Math.max(1, Math.ceil((expiresAt.getTime() - now.getTime()) / 1000));
    const minutes = Math.ceil(retryAfterSeconds / MINUTE);
    throw new AppError("RATE_LIMITED", {
      message: `Too many attempts. Please try again in ${minutes} ${minutes === 1 ? "minute" : "minutes"}`,
      retryAfterSeconds,
    });
  }
}

/**
 * Runs `work` under a limit that counts only what succeeds. The place is taken before the
 * work, so requests arriving together can't slip past the limit, and given back when the
 * work is refused.
 */
export async function limitSuccesses<Result>(
  name: RateLimitName,
  request: Request,
  work: () => Promise<Result>,
): Promise<Result> {
  await enforceRateLimit(name, request);
  try {
    return await work();
  } catch (error) {
    if (error instanceof AppError) {
      const key = rateLimitKey(name, clientAddress(request));
      await RateLimitModel.updateOne({ key, count: { $gt: 0 } }, { $inc: { count: -1 } });
    }
    throw error;
  }
}

/**
 * Adds one to the counter, or starts a new window when the old one is over. It is a
 * single database step, so requests arriving together are all counted. MongoDB removes
 * old counters only about once a minute, which is why the end of the window is checked here.
 */
async function countHit(
  key: string,
  now: Date,
  windowSeconds: number,
): Promise<{ count: number; expiresAt: Date }> {
  const windowEnd = new Date(now.getTime() + windowSeconds * 1000);
  // False as well when the counter does not exist yet.
  const stillOpen = { $gt: ["$expiresAt", now] };
  const nextValues = {
    key,
    count: { $cond: [stillOpen, { $add: ["$count", 1] }, 1] },
    windowStart: { $cond: [stillOpen, "$windowStart", now] },
    expiresAt: { $cond: [stillOpen, "$expiresAt", windowEnd] },
  };
  const update = () =>
    RateLimitModel.findOneAndUpdate({ key }, [{ $set: nextValues }], {
      upsert: true,
      returnDocument: "after",
      updatePipeline: true,
    })
      .lean()
      .orFail();

  try {
    return await update();
  } catch (error) {
    // Two first requests at the same moment: one created the counter, so add to it.
    if (isDuplicateKeyError(error)) {
      return update();
    }
    throw error;
  }
}
