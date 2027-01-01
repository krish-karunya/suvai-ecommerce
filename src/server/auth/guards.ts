import { connectToDatabase } from "@/server/db/connect";
import { getEnv } from "@/server/env";
import { AppError } from "@/server/errors";

import { ACCESS_COOKIE, readCookie } from "./cookies";
import { isSessionLive, readAccountState } from "./refresh";
import { checkAccessToken, type Identity } from "./tokens";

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

interface GuardOptions {
  /** For the few endpoints that work with a temporary password: password, `me`, logout (API §1.2). */
  allowPasswordChange?: boolean;
}

/**
 * The signed-in customer, or 401 (API §1.2). Requests that change something also need a
 * session that hasn't been ended, so "Log out of all devices" stops orders at once (ADR-019).
 */
export async function requireCustomer(request: Request, options: GuardOptions = {}): Promise<Identity> {
  const identity = await identityFrom(request, ACCESS_COOKIE.CUSTOMER, "CUSTOMER");
  await assertAccountUsable(identity, { ...options, checkSession: !SAFE_METHODS.has(request.method) });
  return identity;
}

/** The signed-in admin. The session is checked every time; customers get 403 (FR-021 AC-4). */
export async function requireAdmin(request: Request, options: GuardOptions = {}): Promise<Identity> {
  let identity: Identity;
  try {
    identity = await identityFrom(request, ACCESS_COOKIE.ADMIN, "ADMIN");
  } catch (error) {
    if (readCookie(request, ACCESS_COOKIE.ADMIN) === undefined && (await isCustomer(request))) {
      throw new AppError("FORBIDDEN");
    }
    throw error;
  }
  await assertAccountUsable(identity, { ...options, checkSession: true });
  return identity;
}

async function identityFrom(
  request: Request,
  cookie: string,
  accountType: Identity["accountType"],
): Promise<Identity> {
  const check = await checkAccessToken(readCookie(request, cookie) ?? "", accountType);
  if (check.status !== "VALID") {
    throw new AppError("UNAUTHENTICATED");
  }
  return check.identity;
}

async function isCustomer(request: Request): Promise<boolean> {
  const check = await checkAccessToken(readCookie(request, ACCESS_COOKIE.CUSTOMER) ?? "", "CUSTOMER");
  return check.status === "VALID";
}

/** Refuses a disabled or deleted account, an ended session and an unchanged temporary password. */
export async function assertAccountUsable(
  identity: Identity,
  { allowPasswordChange = false, checkSession }: GuardOptions & { checkSession: boolean },
): Promise<void> {
  await connectToDatabase();
  const [account, live] = await Promise.all([
    readAccountState(identity.accountType, identity.accountId),
    checkSession ? isSessionLive(identity) : true,
  ]);
  if (!account?.active || !live) {
    throw new AppError("SESSION_ENDED");
  }
  if (account.mustChangePassword && !allowPasswordChange) {
    throw new AppError("PASSWORD_CHANGE_REQUIRED");
  }
}

/**
 * For pages that work signed in and signed out: the customer, or null without a token. Any
 * token that no longer works gives 401, so that the browser renews it instead of showing
 * "Log in" (API-016). That includes one signed with a key that has been taken out since: the
 * 30-day session behind it is still good.
 */
export async function optionalCustomer(request: Request): Promise<Identity | null> {
  const token = readCookie(request, ACCESS_COOKIE.CUSTOMER);
  if (token === undefined) {
    return null;
  }
  const check = await checkAccessToken(token, "CUSTOMER");
  if (check.status !== "VALID") {
    throw new AppError("UNAUTHENTICATED");
  }
  await assertAccountUsable(check.identity, { allowPasswordChange: true, checkSession: true });
  return check.identity;
}
