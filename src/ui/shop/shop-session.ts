"use client";

import { CHANGE_PASSWORD_PATH } from "@/shared/paths";
import { ApiError } from "@/ui/lib/api";
import { openFresh } from "@/ui/lib/open-fresh";

import { loginHref } from "./shop-nav";

/**
 * Sends the customer to log in, or to replace a temporary password, when that is why a
 * call failed (API §1.2). Returns whether it did.
 */
export function handleShopSignInError(error: unknown, page: string): boolean {
  if (!(error instanceof ApiError)) {
    return false;
  }
  if (error.code === "UNAUTHENTICATED" || error.code === "SESSION_ENDED") {
    openFresh(loginHref(page));
    return true;
  }
  if (error.code === "PASSWORD_CHANGE_REQUIRED") {
    openFresh(CHANGE_PASSWORD_PATH);
    return true;
  }
  return false;
}
