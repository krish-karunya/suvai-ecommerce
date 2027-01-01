import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

import { AppError } from "@/server/errors";
import { findAdmin } from "@/server/services/admin-auth";
import type { Admin } from "@/shared/schemas/admin";

import { ACCESS_COOKIE } from "./cookies";
import { assertAccountUsable } from "./guards";
import { checkAccessToken } from "./tokens";

/**
 * The signed-in admin, for pages. Makes the same checks as `requireAdmin()` does for
 * endpoints, and sends everyone else to log in. Call it before reading any data.
 */
export const currentAdmin = cache(async (): Promise<Admin> => readAdmin(false));

/** Also accepts an admin who still has to replace a temporary password. */
export const currentAdminChangingPassword = cache(async (): Promise<Admin> => readAdmin(true));

async function readAdmin(allowPasswordChange: boolean): Promise<Admin> {
  const token = (await cookies()).get(ACCESS_COOKIE.ADMIN)?.value ?? "";
  const check = await checkAccessToken(token, "ADMIN");
  if (check.status !== "VALID") {
    redirect("/admin/login");
  }
  try {
    await assertAccountUsable(check.identity, { allowPasswordChange, checkSession: true });
  } catch (error) {
    if (error instanceof AppError) {
      redirect(error.code === "PASSWORD_CHANGE_REQUIRED" ? "/admin/password" : "/admin/login");
    }
    throw error;
  }
  return (await findAdmin(check.identity.accountId)) ?? redirect("/admin/login");
}
