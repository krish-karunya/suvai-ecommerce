import { connectToDatabase } from "@/server/db/connect";
import { AdminUserModel } from "@/server/db/models/admin-user";
import { CustomerModel } from "@/server/db/models/customer";
import { AppError } from "@/server/errors";
import { recordAudit } from "@/server/services/audit";
import { formatClock } from "@/shared/dates";

import { isCorrectPassword, pretendToCheckPassword } from "./passwords";

import type { AccountType } from "./accounts";

/** P-19, P-48: five wrong passwords in a row lock the account for 15 minutes. */
export const MAX_FAILED_SIGN_INS = 5;
const LOCK_MS = 15 * 60 * 1000;

interface PasswordAttempt {
  accountType: AccountType;
  /** Null when nobody has this mobile number or login ID. */
  accountId: string | null;
  password: string;
  requestId?: string;
}

/**
 * Checks a password and counts the wrong ones (FR-021, FR-048). Returns only when it is
 * right. An unknown account gives the same answer, after the same time, as a wrong password.
 */
export async function verifyPassword(attempt: PasswordAttempt): Promise<void> {
  const { accountType, accountId, password } = attempt;
  await connectToDatabase();

  if (accountId === null) {
    await pretendToCheckPassword(password);
    await recordFailure(attempt);
    throw new AppError("INVALID_CREDENTIALS");
  }

  const account = await countAttempt(accountType, accountId);
  // An account that only uses Google has no password.
  if (!account.passwordHash) {
    await pretendToCheckPassword(password);
  } else if (await isCorrectPassword(account.passwordHash, password)) {
    await clearAttempts(accountType, accountId);
    return;
  }

  await recordFailure(attempt);
  if (account.lockedUntil) {
    await recordAudit({
      actor: { type: "SYSTEM" },
      action: "LOCKOUT",
      target: { type: accountType, id: accountId },
      ...(attempt.requestId !== undefined && { requestId: attempt.requestId }),
    });
  }
  throw new AppError("INVALID_CREDENTIALS");
}

/**
 * Counts the attempt before the password is checked, in one database step. So a hundred
 * guesses sent at the same moment still get only five tries. A right password takes the
 * count back to 0.
 */
async function countAttempt(accountType: AccountType, accountId: string) {
  const now = new Date();
  const isLast = { $gte: [{ $add: [{ $ifNull: ["$failedSignIns", 0] }, 1] }, MAX_FAILED_SIGN_INS] };
  const update = [
    {
      $set: {
        lockedUntil: { $cond: [isLast, new Date(now.getTime() + LOCK_MS), "$$REMOVE"] },
        failedSignIns: { $cond: [isLast, 0, { $add: [{ $ifNull: ["$failedSignIns", 0] }, 1] }] },
      },
    },
  ];
  const filter = { _id: accountId, $or: [{ lockedUntil: null }, { lockedUntil: { $lte: now } }] };
  const options = { updatePipeline: true, returnDocument: "after", timestamps: false } as const;
  const fields = "+passwordHash lockedUntil";

  const account =
    accountType === "ADMIN"
      ? await AdminUserModel.findOneAndUpdate(filter, update, options).select(fields).lean()
      : await CustomerModel.findOneAndUpdate(filter, update, options).select(fields).lean();
  if (account) {
    return account;
  }

  const locked =
    accountType === "ADMIN"
      ? await AdminUserModel.findById(accountId, { lockedUntil: 1 }).lean()
      : await CustomerModel.findById(accountId, { lockedUntil: 1 }).lean();
  if (!locked?.lockedUntil) {
    // Deleted, or unlocked, in the last moment.
    throw new AppError("INVALID_CREDENTIALS");
  }
  throw new AppError("ACCOUNT_LOCKED", {
    message: `Account locked. Try again after ${formatClock(locked.lockedUntil)}`,
    details: { lockedUntil: locked.lockedUntil.toISOString() },
  });
}

async function clearAttempts(accountType: AccountType, accountId: string): Promise<void> {
  const update = { $set: { failedSignIns: 0 }, $unset: { lockedUntil: 1 } } as const;
  const options = { timestamps: false };
  if (accountType === "ADMIN") {
    await AdminUserModel.updateOne({ _id: accountId }, update, options);
  } else {
    await CustomerModel.updateOne({ _id: accountId }, update, options);
  }
}

async function recordFailure({ accountType, accountId, requestId }: PasswordAttempt): Promise<void> {
  await recordAudit({
    actor: { type: "SYSTEM" },
    action: "SIGNIN_FAIL",
    ...(accountId !== null && { target: { type: accountType, id: accountId } }),
    details: { accountType },
    ...(requestId !== undefined && { requestId }),
  });
}
