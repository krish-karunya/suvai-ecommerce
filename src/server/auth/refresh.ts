import { connectToDatabase } from "@/server/db/connect";
import { AdminUserModel } from "@/server/db/models/admin-user";
import { AuthSessionModel, MAX_RETIRED_HASHES } from "@/server/db/models/auth-session";
import { CustomerModel } from "@/server/db/models/customer";
import { AppError } from "@/server/errors";
import { recordAudit } from "@/server/services/audit";
import type { REVOKE_REASONS } from "@/shared/enums";

import { SESSION_RULES, type AccountType } from "./accounts";
import { createRefreshToken, hashRefreshToken, signAccessToken, type Identity } from "./tokens";

import type { SessionTokens } from "./cookies";
import type { ClientSession } from "mongoose";

export type RevokeReason = (typeof REVOKE_REASONS)[number];

const SECOND = 1000;

function after(date: Date, seconds: number): Date {
  return new Date(date.getTime() + seconds * SECOND);
}

/** The session ends at the idle limit or at the hard limit, whichever comes first. */
function expiryOf(accountType: AccountType, now: Date, absoluteExpiresAt: Date) {
  const idleExpiresAt = after(now, SESSION_RULES[accountType].idleSeconds);
  const expiresAt = idleExpiresAt < absoluteExpiresAt ? idleExpiresAt : absoluteExpiresAt;
  return { lastUsedAt: now, idleExpiresAt, expiresAt };
}

/** Signs an account in on one device (BR-040). Call it only after the password or Google check. */
export async function startSession(
  accountType: AccountType,
  accountId: string,
  deviceLabel: string,
): Promise<SessionTokens> {
  const now = new Date();
  const { token, hash } = createRefreshToken();
  const absoluteExpiresAt = after(now, SESSION_RULES[accountType].absoluteSeconds);

  await connectToDatabase();
  const session = await AuthSessionModel.create({
    accountType,
    accountId,
    currentTokenHash: hash,
    deviceLabel,
    absoluteExpiresAt,
    ...expiryOf(accountType, now, absoluteExpiresAt),
  });
  const accessToken = await signAccessToken({ accountType, accountId, sessionId: session.id });
  return { accessToken, refreshToken: token };
}

/**
 * Exchanges a refresh token for new tokens and retires the old one (BR-040). A retired
 * token that comes back was copied by someone, so every session of the account is ended.
 */
export async function refreshSession(
  accountType: AccountType,
  refreshToken: string | undefined,
  requestId?: string,
): Promise<SessionTokens> {
  if (refreshToken === undefined) {
    throw new AppError("SESSION_ENDED");
  }
  await connectToDatabase();
  const now = new Date();
  const usedHash = hashRefreshToken(refreshToken);

  const session = await AuthSessionModel.findOne({
    accountType,
    // Tokens of a session that has ended already have no effect, good or bad.
    revokedAt: null,
    // MongoDB removes expired sessions about once a minute; until then this check counts.
    expiresAt: { $gt: now },
    $or: [{ currentTokenHash: usedHash }, { retiredTokenHashes: usedHash }],
  }).lean();
  if (!session) {
    throw new AppError("SESSION_ENDED");
  }

  const accountId = String(session.accountId);
  const identity: Identity = { accountType, accountId, sessionId: String(session._id) };

  if (session.currentTokenHash === usedHash) {
    if (!(await isAccountActive(accountType, accountId))) {
      await endAllSessions(accountType, accountId, "DISABLED");
      throw new AppError("SESSION_ENDED");
    }
    const next = createRefreshToken();
    const { modifiedCount } = await AuthSessionModel.updateOne(
      // Only one of two requests with the same token gets past this line.
      { _id: session._id, currentTokenHash: usedHash, revokedAt: null },
      {
        $set: {
          currentTokenHash: next.hash,
          previousTokenHash: usedHash,
          rotatedAt: now,
          ...expiryOf(accountType, now, session.absoluteExpiresAt),
        },
        $push: { retiredTokenHashes: { $each: [usedHash], $slice: -MAX_RETIRED_HASHES } },
      },
    );
    return modifiedCount === 1
      ? { accessToken: await signAccessToken(identity), refreshToken: next.token }
      : // Another request was a moment faster, so this token is now a retired one.
        refreshSession(accountType, refreshToken, requestId);
  }

  const { graceSeconds } = SESSION_RULES[accountType];
  const justReplaced =
    session.previousTokenHash === usedHash &&
    session.rotatedAt !== null &&
    session.rotatedAt !== undefined &&
    after(session.rotatedAt, graceSeconds) > now;
  if (justReplaced) {
    // The browser's other tab has the new refresh token, and tabs share their cookies.
    return { accessToken: await signAccessToken(identity) };
  }

  await endAllSessions(accountType, accountId, "REUSE");
  await recordAudit({
    actor: { type: "SYSTEM" },
    action: "TOKEN_REUSE",
    target: { type: accountType, id: accountId },
    ...(requestId !== undefined && { requestId }),
  });
  throw new AppError("SESSION_ENDED");
}

async function isAccountActive(accountType: AccountType, accountId: string): Promise<boolean> {
  return (await readAccountState(accountType, accountId))?.active === true;
}

export interface AccountState {
  active: boolean;
  mustChangePassword: boolean;
}

/** Null when the account no longer exists. */
export async function readAccountState(
  accountType: AccountType,
  accountId: string,
): Promise<AccountState | null> {
  if (accountType === "ADMIN") {
    return AdminUserModel.findById(accountId, { _id: 0, active: 1, mustChangePassword: 1 }).lean();
  }
  const customer = await CustomerModel.findById(accountId, { status: 1, mustChangePassword: 1 }).lean();
  return (
    customer && { active: customer.status === "ACTIVE", mustChangePassword: customer.mustChangePassword }
  );
}

/** False as soon as the session was ended, e.g. by "Log out of all devices" (ADR-019). */
export async function isSessionLive({ accountType, accountId, sessionId }: Identity): Promise<boolean> {
  const live = await AuthSessionModel.exists({
    _id: sessionId,
    accountType,
    accountId,
    revokedAt: null,
    expiresAt: { $gt: new Date() },
  });
  return live !== null;
}

/** Logs out one device. */
export async function endSession(identity: Identity): Promise<void> {
  await connectToDatabase();
  await AuthSessionModel.updateOne(
    { _id: identity.sessionId, accountId: identity.accountId, revokedAt: null },
    { $set: { revokedAt: new Date(), revokeReason: "LOGOUT" } },
  );
}

/** Logs out every device, or every other one when `keepSessionId` is given (FR-048). */
export async function endAllSessions(
  accountType: AccountType,
  accountId: string,
  reason: RevokeReason,
  options: { keepSessionId?: string; session?: ClientSession } = {},
): Promise<number> {
  const { keepSessionId, session } = options;
  await connectToDatabase();
  const { modifiedCount } = await AuthSessionModel.updateMany(
    {
      accountType,
      accountId,
      revokedAt: null,
      ...(keepSessionId !== undefined && { _id: { $ne: keepSessionId } }),
    },
    { $set: { revokedAt: new Date(), revokeReason: reason } },
    session ? { session } : {},
  );
  return modifiedCount;
}
