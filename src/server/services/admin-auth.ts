import type { SessionTokens } from "@/server/auth/cookies";
import { verifyPassword } from "@/server/auth/lockout";
import { hashPassword, isCommonPassword } from "@/server/auth/passwords";
import { endAllSessions, startSession } from "@/server/auth/refresh";
import type { Identity } from "@/server/auth/tokens";
import { connectToDatabase } from "@/server/db/connect";
import { AdminUserModel } from "@/server/db/models/admin-user";
import { AppError } from "@/server/errors";
import { recordAudit } from "@/server/services/audit";
import type { Admin, AdminLogin, ChangeAdminPassword } from "@/shared/schemas/admin";
import { lowerKey } from "@/shared/text";

interface Caller {
  requestId: string;
}

/** Signs an admin in with login ID and password (FR-021, API-035). */
export async function signInAdmin(
  { loginId, password }: AdminLogin,
  { requestId, deviceLabel }: Caller & { deviceLabel: string },
): Promise<{ admin: Admin; tokens: SessionTokens }> {
  await connectToDatabase();
  const account = await AdminUserModel.findOne({ loginIdLower: lowerKey(loginId) }).lean();
  const accountId = account ? String(account._id) : null;
  await verifyPassword({ accountType: "ADMIN", accountId, password, requestId });

  // Said only to someone who knows the password.
  if (!account?.active || accountId === null) {
    throw new AppError("ACCOUNT_DISABLED");
  }

  const tokens = await startSession("ADMIN", accountId, deviceLabel);
  await AdminUserModel.updateOne({ _id: accountId }, { $set: { lastSignInAt: new Date() } });
  await recordAudit({
    actor: { type: "ADMIN", id: accountId },
    action: "SIGNIN_OK",
    target: { type: "ADMIN", id: accountId },
    requestId,
  });
  return { admin: toAdmin(account), tokens };
}

/** Null when the account no longer exists. */
export async function findAdmin(id: string): Promise<Admin | null> {
  await connectToDatabase();
  const account = await AdminUserModel.findById(id).lean();
  return account && toAdmin(account);
}

function toAdmin(account: {
  _id: unknown;
  name: string;
  loginId: string;
  mustChangePassword: boolean;
}): Admin {
  const { _id, name, loginId, mustChangePassword } = account;
  return { id: String(_id), name, loginId, mustChangePassword };
}

/** Common passwords are easy to guess, however long they are (P-47). */
export async function assertUncommonPassword(password: string, field: string): Promise<void> {
  if (await isCommonPassword(password)) {
    throw new AppError("VALIDATION_ERROR", {
      fields: { [field]: "This password is too common. Choose another one" },
    });
  }
}

/** Changes the admin's own password and signs out their other devices (FR-021, API-039). */
export async function changeAdminPassword(
  { accountId, sessionId }: Identity,
  { currentPassword, newPassword }: ChangeAdminPassword,
  { requestId }: Caller,
): Promise<void> {
  await assertUncommonPassword(newPassword, "newPassword");
  await verifyPassword({ accountType: "ADMIN", accountId, password: currentPassword, requestId });

  await AdminUserModel.updateOne(
    { _id: accountId },
    { $set: { passwordHash: await hashPassword(newPassword), mustChangePassword: false } },
  );
  await endAllSessions("ADMIN", accountId, "PASSWORD_CHANGE", { keepSessionId: sessionId });
  await recordAudit({
    actor: { type: "ADMIN", id: accountId },
    action: "ADMIN_ACCOUNT_CHANGE",
    target: { type: "ADMIN", id: accountId },
    details: { change: "PASSWORD" },
    requestId,
  });
}
