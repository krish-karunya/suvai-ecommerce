import { hashPassword } from "@/server/auth/passwords";
import { endAllSessions } from "@/server/auth/refresh";
import { connectToDatabase, inTransaction } from "@/server/db/connect";
import { AdminUserModel, type AdminUser } from "@/server/db/models/admin-user";
import { isDuplicateKeyError } from "@/server/describe-error";
import { AppError } from "@/server/errors";
import { MAX_ADMINS, type AdminAccount, type CreateAdmin } from "@/shared/schemas/admin";
import { createTemporaryPassword } from "@/shared/temporary-password";
import { lowerKey } from "@/shared/text";

import { assertUncommonPassword } from "./admin-auth";
import { recordAudit, type AuditEntry } from "./audit";

import type { ClientSession, Types } from "mongoose";

/** Who makes the change: a signed-in admin, or a setup command on the server. */
export interface AccountActor {
  adminId: string | null;
  requestId?: string;
}

type StoredAdmin = Pick<AdminUser, "name" | "loginId" | "active" | "mustChangePassword" | "lastSignInAt"> & {
  _id: Types.ObjectId;
  __v: number;
};

function toAccount(admin: StoredAdmin, actor: AccountActor): AdminAccount {
  return {
    id: String(admin._id),
    name: admin.name,
    loginId: admin.loginId,
    active: admin.active,
    isYou: String(admin._id) === actor.adminId,
    mustChangePassword: admin.mustChangePassword,
    lastSignInAt: admin.lastSignInAt?.toISOString() ?? null,
    version: admin.__v,
  };
}

/** Oldest first, so the owner comes first (API-040). */
export async function listAdmins(actor: AccountActor): Promise<AdminAccount[]> {
  await connectToDatabase();
  const admins = await AdminUserModel.find().sort({ createdAt: 1 }).lean();
  return admins.map((admin) => toAccount(admin, actor));
}

/**
 * Makes changes to admin accounts wait for each other, by writing to all of them (there
 * are at most five). Otherwise two admins could disable each other, or both add a fifth.
 */
async function lockAccounts(session: ClientSession): Promise<void> {
  await AdminUserModel.updateMany({}, { $set: { updatedAt: new Date() } }, { session });
}

function audit(
  actor: AccountActor,
  action: AuditEntry["action"],
  targetId: string,
  change: string,
  session: ClientSession,
): Promise<void> {
  const entry: AuditEntry = {
    actor: actor.adminId === null ? { type: "SYSTEM" } : { type: "ADMIN", id: actor.adminId },
    action,
    target: { type: "ADMIN", id: targetId },
    details: { change },
    ...(actor.requestId !== undefined && { requestId: actor.requestId }),
  };
  return recordAudit(entry, session);
}

/** Adds an admin with a temporary password (FR-022, API-041). */
export async function createAdmin(input: CreateAdmin, actor: AccountActor): Promise<AdminAccount> {
  await assertUncommonPassword(input.temporaryPassword, "temporaryPassword");
  const passwordHash = await hashPassword(input.temporaryPassword);
  try {
    return await inTransaction(async (session) => {
      await lockAccounts(session);
      if ((await AdminUserModel.countDocuments({}, { session })) >= MAX_ADMINS) {
        throw new AppError("ADMIN_LIMIT");
      }
      const admin = new AdminUserModel({ name: input.name, loginId: input.loginId, passwordHash });
      await admin.save({ session });
      await audit(actor, "ADMIN_ACCOUNT_CHANGE", String(admin._id), "CREATED", session);
      return toAccount(admin.toObject(), actor);
    });
  } catch (error) {
    if (isDuplicateKeyError(error)) {
      throw new AppError("DUPLICATE", {
        message: "This login ID is already used",
        fields: { loginId: "This login ID is already used" },
      });
    }
    throw error;
  }
}

/** Enables or disables an admin. Disabling signs them out everywhere (FR-022, API-042). */
export async function setAdminActive(
  id: string,
  { active, version }: { active: boolean; version: number },
  actor: AccountActor,
): Promise<AdminAccount> {
  return inTransaction(async (session) => {
    await lockAccounts(session);
    const admin = await AdminUserModel.findById(id).session(session);
    if (!admin) {
      throw new AppError("NOT_FOUND", { message: "This admin isn't here any more" });
    }
    if (admin.__v !== version) {
      throw new AppError("CONFLICT", { details: { current: toAccount(admin.toObject(), actor) } });
    }
    // Nobody can disable themselves, so whoever makes the change stays as an active admin.
    const actorIsActive =
      actor.adminId !== null &&
      (await AdminUserModel.exists({ _id: actor.adminId, active: true }).session(session)) !== null;
    if (!active && (id === actor.adminId || !actorIsActive)) {
      throw new AppError("LAST_ADMIN");
    }

    if (admin.active !== active) {
      admin.active = active;
      admin.increment();
      await admin.save({ session });
      await audit(actor, "ADMIN_ACCOUNT_CHANGE", id, active ? "ENABLED" : "DISABLED", session);
      if (!active) {
        await endAllSessions("ADMIN", id, "DISABLED", { session });
      }
    }
    return toAccount(admin.toObject(), actor);
  });
}

/**
 * Gives an admin a new temporary password, which is returned once and never stored
 * (FR-022, API-043). It ends their sessions and lifts a lock.
 */
export async function resetAdminPassword(
  target: { id: string } | { loginId: string },
  actor: AccountActor,
): Promise<string> {
  const temporaryPassword = createTemporaryPassword();
  const passwordHash = await hashPassword(temporaryPassword);

  await inTransaction(async (session) => {
    const filter = "id" in target ? { _id: target.id } : { loginIdLower: lowerKey(target.loginId) };
    const admin = await AdminUserModel.findOneAndUpdate(
      filter,
      { $set: { passwordHash, mustChangePassword: true, failedSignIns: 0 }, $unset: { lockedUntil: 1 } },
      { session },
    ).lean();
    if (!admin) {
      throw new AppError("NOT_FOUND", { message: "This admin isn't here any more" });
    }
    const id = String(admin._id);
    await endAllSessions("ADMIN", id, "RESET", { session });
    await audit(actor, "PASSWORD_RESET", id, "PASSWORD_RESET", session);
  });
  return temporaryPassword;
}
