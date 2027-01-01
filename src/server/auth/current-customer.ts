import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

import { AppError } from "@/server/errors";
import { CHANGE_PASSWORD_PATH } from "@/shared/paths";

import { ACCESS_COOKIE } from "./cookies";
import { assertAccountUsable } from "./guards";
import { checkAccessToken, type Identity } from "./tokens";

/**
 * The signed-in customer, for pages under /account. Makes the same checks as
 * `requireCustomer()` does for endpoints and sends everyone else to log in, which first
 * tries to renew an expired token. Call it before reading any data.
 */
export const currentCustomer = cache(async (page: string): Promise<Identity> => readCustomer(page, false));

/** Also accepts a customer who still has to replace a temporary password (FR-050). */
export const currentCustomerChangingPassword = cache(async (page: string): Promise<Identity> =>
  readCustomer(page, true),
);

async function readCustomer(page: string, allowPasswordChange: boolean): Promise<Identity> {
  const login = `/login?returnTo=${encodeURIComponent(page)}`;
  const token = (await cookies()).get(ACCESS_COOKIE.CUSTOMER)?.value ?? "";
  const check = await checkAccessToken(token, "CUSTOMER");
  if (check.status !== "VALID") {
    redirect(login);
  }
  try {
    await assertAccountUsable(check.identity, { allowPasswordChange, checkSession: true });
  } catch (error) {
    if (error instanceof AppError) {
      redirect(error.code === "PASSWORD_CHANGE_REQUIRED" ? CHANGE_PASSWORD_PATH : login);
    }
    throw error;
  }
  return check.identity;
}
